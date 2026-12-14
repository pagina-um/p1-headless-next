"""Private, read-only recovery checks. Never commits a candidate or issues receipts."""
import argparse
import collections
import csv
import gzip
import hashlib
import io
import json
from pathlib import Path
import subprocess
import sys
import time
import urllib.request
import urllib.error
import urllib.parse
import zipfile


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def validate(raw, kind):
    require(raw and len(raw) <= 128 * 1024**2, "empty or oversized response")
    if kind == "excel":
        if raw.startswith(bytes.fromhex("d0cf11e0a1b11ae1")):
            require(len(raw) >= 4096, "short XLS")
        else:
            with zipfile.ZipFile(io.BytesIO(raw)) as z:
                require("xl/workbook.xml" in z.namelist(), "missing workbook")
    elif kind == "calendar":
        require(b"getTotalPages" in raw and b"site-offline" not in raw, "calendar unavailable")
    else:
        obj = json.loads(raw.decode("utf-8-sig"))
        if kind == "parliament":
            require(obj["DetalheLegislatura"]["sigla"] == "XVII" and obj["SessoesLegislativas"], "wrong legislature")
        else:
            require(obj["editionEvidenceVersion"] == 1 and obj["recordCount"] > 0 and
                    obj["sha256"] == obj["version"] and len(bytes.fromhex(obj["sha256"])) == 32, "invalid edition")


def retrieve(kind, urls, destination):
    # Only public HTTPS URLs explicitly selected by the operator. No authentication.
    hosts = {"excel": ("ine.pt", "dges.gov.pt", "iesuperior.pt", "dados.gov.pt"),
             "calendar": ("centroderesultados-as-prd.azurewebsites.net", "fpf.pt"),
             "parliament": ("parlamento.pt",), "edition": ("paginaum.pt",)}
    def allowed(url):
        u = urllib.parse.urlsplit(url)
        return u.scheme == "https" and not u.username and not u.password and u.port in (None,443) and any(
            u.hostname == h or (u.hostname or "").endswith("."+h) for h in hosts[kind])
    class Redirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, req, fp, code, msg, headers, newurl):
            require(allowed(newurl), "unexpected redirect")
            return super().redirect_request(req, fp, code, msg, headers, newurl)
    require(all(map(allowed,urls)), "unapproved source")
    opener = urllib.request.build_opener(Redirect())
    for delay in (0, 10, 40):
        time.sleep(delay)
        for url in urls:
            try:
                with opener.open(url, timeout=35) as res:
                    require(res.status == 200,"incomplete response")
                    raw = res.read(128 * 1024**2 + 1)
                validate(raw, kind)
            except urllib.error.HTTPError as error:
                print("HTTP",error.code, file=sys.stderr)
                if error.code in (401,403,429):
                    raise SystemExit("Deferred to next cycle")
                continue
            except (OSError,ValueError,TypeError,KeyError,zipfile.BadZipFile) as error:
                print(type(error).__name__, file=sys.stderr)
                continue
            with destination.open("xb") as f:
                f.write(raw)
            return {"sha256":hashlib.sha256(raw).hexdigest(),"bytes":len(raw),"url":url}
    raise SystemExit("Source incomplete")


def reconcile(old, fresh):
    # Both files are private JSON arrays of normalized official rows.
    # Row positions are not payment IDs. Never merge or sum ambiguous payments.
    def key(row):
        require(isinstance(row.get("amount_cents"), int) and row.get("recipient_id") and row.get("donor_id")
                and row.get("year") and "decision_date" in row and "purpose" in row, "missing fields")
        return json.dumps({k:v for k,v in row.items() if k != "source_row"}, sort_keys=True)
    previous = collections.Counter(map(key,old))
    current = collections.Counter(map(key,fresh))
    require(previous and current,"empty input")
    return {"added_keys":len(current.keys()-previous.keys()),"missing_keys":len(previous.keys()-current.keys()),
            "multiplicity_changes":[{"before":previous[k],"after":current[k],
             "source_rows":[r.get("source_row") for r in fresh if key(r)==k]}
             for k in sorted(current.keys() & previous.keys()) if current[k]!=previous[k]],
            "unchanged":current==previous}


def aggregate(site, folder, audit, output):
    # Receive a previously authorised, aggregate-only export outside the checkout.
    # Only use the aggregate tables and pass the native writer a minimal audit ZIP.
    import tempfile
    import shutil
    import datetime
    files=list(folder.iterdir())
    require(all(f.is_file() and not f.is_symlink() for f in files) and not audit.is_symlink(),"unexpected input")
    years=sorted(int(f.stem) for f in files if f.suffix==".keys")
    old=json.loads((site/"dist/dados/indice.json").read_bytes())
    require(years and years==list(range(2000,max(years)+1)) and years[:len(old["years"])]==old["years"] and
            max(years)<=datetime.date.today().year, "incomplete years")
    allowed={"units.json","labels.json"}|{str(y)+suffix for y in years for suffix in (".keys",".bin.gz")}
    require(allowed=={f.name for f in files},"aggregate files only")
    for year in years:
        with gzip.open(folder/f"{year}.bin.gz") as stream:
            size=sum(len(buf) for buf in iter(lambda:stream.read(1024*1024),b""))
        require(size>0 and size%56==0,"invalid aggregate width")
    name="corpus/results/annual_institution_production_validity.csv"
    with zipfile.ZipFile(audit) as z:
        require(z.namelist()==[name] and z.getinfo(name).file_size<32*1024**2,"single aggregate audit required")
        audit_data=z.read(name)
        rows=csv.DictReader(io.StringIO(audit_data.decode("utf-8-sig")))
        require(set(rows.fieldnames or [])=={"production","institution","validity","year","count"},"invalid audit columns")
        require({int(row["year"]) for row in rows if row["production"]=="INT"}==set(years),"incomplete audit")
    require(not output.exists() and not output.resolve().is_relative_to(site.resolve()),"use a new external directory")
    with tempfile.TemporaryDirectory() as tmp:
        tmp=Path(tmp)
        script=(site/"scripts/publicar_dados.py").read_text()
        marker="YEARS=list(range(2000,2025))"
        require(script.count(marker)==1 and not sys.flags.optimize,"writer needs review")
        stride="a[:,1]*25+(year-2000)"
        require(script.count(stride)==1,"unknown block format")
        script=script.replace(marker,"YEARS="+repr(years)).replace(stride,"a[:,1]*len(YEARS)+(year-2000)")
        (tmp/"writer.py").write_text(script)
        # Native writer also produces intermediate files. Keep originals immutable.
        shutil.copytree(folder,tmp/"work")
        units=json.loads((tmp/"work/units.json").read_bytes())
        require((len(units)+1)*len(years)<=65536,"unit-year index overflow")
        shutil.copyfile(site/"scripts/catalogo.py",tmp/"catalogo.py")
        with zipfile.ZipFile(tmp/"audit.zip","w") as z:
            z.writestr(name,audit_data)
        subprocess.run([sys.executable,str(tmp/"writer.py"),str(tmp/"work"),str(tmp/"audit.zip"),str(tmp/"data")],cwd=tmp,check=True)
        candidate=json.loads((tmp/"data/indice.json").read_bytes())
        require(candidate["years"]==years and candidate["nCodes"]>=old["nCodes"],"coverage decreased")
        require(candidate["units"][:len(old["units"])]==old["units"],"review unit changes")
        replacements={"dados.js":("unit*25+year-2000","unit*atlas.years.length+year-2000"),
                      "atlas.js":(",2024,",",atlas.years.at(-1),")}
        for fn,(before,after) in replacements.items():
            text=(site/"dist"/fn).read_text()
            require(before in text or after in text,"unknown client format")
            (tmp/fn).write_text(text.replace(before,after))
        shutil.copytree(tmp/"data",output/"dados")
        for fn in replacements:
            shutil.copyfile(tmp/fn,output/fn)
    return {"candidate":True,"years":years,"published":False}


if __name__=="__main__":
    p=argparse.ArgumentParser()
    sub=p.add_subparsers(dest="action",required=True)
    q=sub.add_parser("fetch")
    q.add_argument("kind",choices=["excel","calendar","parliament","edition"])
    q.add_argument("destination",type=Path)
    q.add_argument("urls",nargs="+")
    q=sub.add_parser("aggregate")
    for k in ("site","folder","audit","output"):
        q.add_argument(k,type=Path)
    q=sub.add_parser("reconcile")
    q.add_argument("old",type=Path)
    q.add_argument("new",type=Path)
    a=p.parse_args()
    if a.action=="aggregate":
        result=aggregate(a.site,a.folder,a.audit,a.output)
    elif a.action=="fetch":
        result=retrieve(a.kind,a.urls,a.destination)
    else:
        result=reconcile(json.loads(a.old.read_bytes()),json.loads(a.new.read_bytes()))
    print(json.dumps(result))
    if a.action=="reconcile" and not result["unchanged"]:
        sys.exit(2)
