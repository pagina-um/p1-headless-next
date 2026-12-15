"""Prepare the cited public DataPolis edition. Run from the repository root.
First run node scripts/datapolis/collect-question-sources.cjs <scratch-dir>,
then python scripts/datapolis/prepare-questions.py <scratch-dir>.
"""
import gzip
from collections import Counter
import hashlib
import json
import re
import sys
import unicodedata
import tempfile
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone, timedelta, date
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, urljoin, quote
from urllib.request import urlopen

cache = Path(sys.argv[1])
dest = Path("data/datapolis-perguntas")
dest.mkdir(parents=True, exist_ok=True)
def raw(name):
    return json.loads((cache / (name + ".json")).read_text())
projects = {p["slug"]:p for p in raw("projectos")}
def origin(p):
    u = urlsplit(projects[p]["src"] or "https://corpus.paginaum.pt")
    return f"{u.scheme}://{u.netloc}"
def fetch(url, fmt="json"):
    file = cache / ("public-" + hashlib.sha256(url.encode()).hexdigest())
    if not file.exists():
        with urlopen(url, timeout=40) as response:
            b = response.read(50000001)
            if len(b)>50000000: raise ValueError(url)
        file.write_bytes(b)
    if fmt == "gzip":
        return json.loads(gzip.decompress(file.read_bytes()))
    text = file.read_text()
    return json.loads(text) if fmt == "json" else text
def api(p, path):
    return fetch(origin(p) + path)
def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode()
def packed_file(path, data):
    path.write_bytes(gzip.compress(encode(data), compresslevel=8, mtime=0))
def digest(value):
    return hashlib.sha256(encode(value)).hexdigest()[:14]
def english_number(value):
    return value if isinstance(value, (int,float)) and not isinstance(value,bool) else None
def public_url(v):
    return v if isinstance(v,str) and v.startswith("https://") else None
def join(v):
    return " · ".join(str(x) for x in v if x is not None) if isinstance(v,list) else v
def euro(cents):
    return cents/100 if english_number(cents) is not None else None
def col(label, kind="text", unit=None):
    return [label,kind,unit or ""]
def table(key,title,columns,rows,source,scope="",words=""):
    return dict(id=key,title=title,kind="table",columns=columns,rows=rows,source=source,note=scope,terms=words)
def series(key,title,unit,points,source,scope="",words=""):
    return dict(id=key,title=title,kind="series",unit=unit or "",rows=points,source=source,note=scope,terms=words)
def named(key):
    return "s-"+digest(key)
def public_report_links(text):
    class Links(HTMLParser):
        def __init__(self): super().__init__();self.rows={};self.url=None;self.parts=[]
        def handle_starttag(self,t,attrs):
            if t=="a":
                self.url=dict(attrs).get("href","");self.parts=[]
        def handle_data(self,t):
            if self.url:self.parts.append(t)
        def handle_endtag(self,t):
            if t=="a" and self.url:
                if self.url.startswith("/estudos/"):
                    val=" ".join(" ".join(self.parts).split())
                    if val:self.rows[self.url]=val
                self.url=None
    h=Links();h.feed(text);return [[s, "https://corpus.paginaum.pt"+u] for u,s in h.rows.items()]
def datasets(p):
    item=projects[p];base=origin(p);source=item["src"] or base
    out=[]
    if p not in ["casos-de-politica","natal-em-contas","corpus"]:
        feed=raw("fonte-"+p)
        if feed["partial"]:raise ValueError("Incomplete source "+p)
        for s in feed["series"]:
            if p in ["memoria-economica-portugal","atlas-demografico"]:continue
            key=named([s["key"],s["label"]])
            out.append(series(key,s["label"],s["unit"],s["points"],public_url(s.get("source")) or source,feed["scope"]))
        ev=feed["events"]
    if p=="memoria-economica-portugal":
        index=api(p,"/dados/mapa-series.json")
        groups=sorted(set(index.values()) | {"editorial-4","editorial-6"})
        def book(g): return api(p,"/dados/grupo-"+g+".json")
        aliases={"12518303":"crescimento real do PIB economia cresceu contracção recessão queda produto interno bruto", "12710856":"PIB real por habitante per capita crescimento", "12704650":"inflação taxa anual preços no consumidor","12711770":"taxa desemprego","p1-divida":"dívida em percentagem do PIB"}
        with ThreadPoolExecutor(5) as pool:
            for chunk in pool.map(book,groups):
                for key,s in chunk.items():
                    out.append(series("bp-"+key,s["n"],s["u"],[[str(t),v] for t,v in s["y"]],(base+"/salarios.html" if key.startswith("rmmg-") else base+"/tema-6.html?a=p1-divida#explorar" if key=="p1-divida" else base+"/serie.html?id="+quote(key)),"Séries Longas para a Economia Portuguesa · Banco de Portugal e INE",aliases.get(key,"")))
    if p=="atlas-demografico":
        ed=api(p,"/edicao/actual.json");directory="/edicoes/"+ed["versao"]+"/dados/"
        catalogue=api(p,directory+"catalogo.json")
        places={v["id"]:[v["name"],v["level"],v.get("district","")] for v in catalogue["places"]}
        for metric in catalogue["metrics"]:
            code=metric["id"]
            if not re.fullmatch(r"[a-zA-Z0-9_-]+",code):raise ValueError(code)
            obj=table("ine-"+code,metric["label"],[col("Território"),col("Nível territorial"),col("Distrito"),col("Ano","date"),col(metric["label"],"number",metric["unit"])],[],base+directory+"indicadores/"+code+".json",metric["definition"],metric["group"])
            obj["dynamic"]="demografia";out.append(obj)
        packed_file(dest/"territorios.json.gz",places)
    if p=="casos-de-politica":
        out.append(table("processos","Processos e actos do arquivo político",[col("Processo"),col("Data","date"),col("Tribunal"),col("Fase"),col("Situação"),col("Resumo"),col("Fonte","link")],[[v["title"],v.get("date") or str(v.get("year") or ""),v["court"],v["phase"],v["status"],v["summary"],"https://paginaum.pt/projecto/casos-de-politica/casos/"+quote(v["id"])] for v in raw("casos")],source,"Registos editoriais. Cada situação processual corresponde à data indicada.","política julgamento absolvição condenação partidos"))
    if p=="natal-em-contas":
        rows=[]
        for v in raw("natal"):
            rows.append([v["subject"],v["published"],v["buyer"],v["supplier"],join(v["places"]),v["category"],euro(v["amount"]),euro(v["seasonAmount"]),"https://paginaum.pt/projectos/natal-em-contas/contratos/"+quote(v["routeKey"])])
        out.append(table("contratos","Contratos de Natal e passagem de ano",[col("Objecto"),col("Publicação","date"),col("Adjudicante"),col("Adjudicatário"),col("Concelho"),col("Categoria"),col("Preço contratual","number","€"),col("Montante documentado da quadra","number","€"),col("Ficha","link")],rows,source,"O preço contratual pode abranger várias épocas. A parcela da quadra só tem valor quando está documentada.","compras festas câmaras municipais despesa contratação pública BASE fornecedores"))
    if p=="corpus":
        reports=public_report_links(fetch(base+"/","text"))
        if not reports:raise ValueError("No public CORPUS reports")
        out.append(table("estudos","Estudos publicados pelo CORPUS",[col("Estudo"),col("Relatório","link")],reports,base+"/#relatorios","Relatórios públicos. Os totais anuais de internamentos podem consultar-se no Atlas dos Internamentos.","investigação saúde estudos internamentos hospitalares"))
    if p=="pareceres-cada":
        out.append(table("pareceres","Pareceres da Comissão de Acesso aos Documentos Administrativos",[col("Referência"),col("Data","date"),col("Processo"),col("Entidade"),col("Matéria"),col("Sentido")],[[r[0],r[1],r[2],r[5],r[6],r[8]] for r in ev],source,"Índice dos pareceres. Um parecer pode abranger várias matérias.","CADA LADA acesso documentos queixas transparência"))
    if p=="deliberacoes-erc":
        out.append(table("decisoes","Deliberações da Entidade Reguladora para a Comunicação Social",[col("Deliberação"),col("Data","date"),col("Referência"),col("Órgãos"),col("Matéria"),col("Sentido")],[[r["titulo"],r["data"],r["ref"],join(r["ocs"]),join(r["topico"]),join(r["sentido"])] for r in ev],source,"Deliberações tal como classificadas no arquivo da ERC.","imprensa televisão rádio meios contra-ordenação"))
    if p=="caderno-parlamentar":
        index=api(p,"/data/index.json");edition=index["idp"]["edition"]
        rows=[]
        for v in index["deputies"]:
            a=v["activityCounts"]
            rows.append([v["name"],v["party"],v["district"]]+[a.get(k) for k in ["interventions","initiatives","questions","travel"]])
        note=f'XVII Legislatura · de {edition["start"]} a {edition["end"]}. Contagens de actividade da edição.'
        out.append(table("actividade","Actividade registada por deputado",[col("Deputado"),col("Grupo parlamentar"),col("Círculo"),col("Intervenções","number"),col("Iniciativas","number"),col("Perguntas","number"),col("Deslocações","number")],rows,base+"/data/index.json",note,"deputados parlamento quem falou plenário propostas"))
        out.append(table("perguntas","Perguntas parlamentares apresentadas",[col("Referência"),col("Data","date"),col("Autores")],[[r["ref"],r["date"],join([index["names"].get(str(k),str(k)) for k in r.get("members",[])])] for r in ev],base+"/data/idp/actos-questions.json",note))
    if p=="patrimonio-publico-doado":
        archive=api(p,"/data/arquivo.json")
        out.append(table("cedencias","Bens públicos cedidos ou doados",[col("Beneficiário"),col("Ano","date"),col("Doador"),col("Finalidade"),col("Valor","number","€")],[[r.get("recipient"),str(r["year"]),r.get("donor"),r.get("purpose"),euro(r.get("cents"))] for r in archive["records"]],source,"Cedências com valor declarado no arquivo.","imóveis terrenos doações municípios"))
    if p=="beneficios-fiscais-portugal":
        s=api(p,"/data/summary.json")
        out.append(table("maiores","Maiores beneficiários de benefícios fiscais por ano",[col("Beneficiário"),col("Ano","date"),col("Benefício líquido","number","€")],[[r[1],str(y),euro(r[2])] for y,v in s["stats"].items() for r in v["top"]],source,"Lista dos maiores beneficiários publicada em cada ano.","empresas incentivos fiscais ranking"))
    if p=="atlas-do-futebol":
        out.append(table("jogos","Resultados da competição principal do Atlas",[col("Jogo e resultado"),col("Data","date"),col("Golos","number"),col("Diferença de golos","number"),col("Fonte","link")],[[r["title"],r["date"],r["goals"],r["margin"],public_url(r.get("url"))] for r in ev],base+"/data/catalogo.pack","Jogos com resultado na época identificada pelo Atlas.","Benfica Sporting Porto futebol golos campeonato"))
    if p in ["sad-em-contas","atlas-associacoes-ambiente"]:
        out.append(table("documentos","Arquivo de "+("incidências e documentos das SAD" if p=="sad-em-contas" else "notícias sobre associações de ambiente"),[col("Título"),col("Data","date"),col("Entidade"),col("Fonte","link")],[[r.get("title"),r.get("date"),r.get("club") or join(r.get("orgs",[])),public_url(r.get("url"))] for r in ev],source))
    if p=="cinema-portugues-em-contas":
        out.append(table("estreias","Estreias de filmes portugueses",[col("Filme"),col("Data","date")],[[r["title"],r["date"]] for r in ev],source,"Filmes com data de estreia no arquivo.","estreou estreias documentário filmes cinema"))
    if p=="transparencia-dos-media":
        url=base+"/dados/pesquisa-global.json";v=fetch(url)
        out.append(table("orgaos","Entidades e serviços do Portal da Transparência dos Media",[col("Nome"),col("Classe"),col("Ficha","link")],[[x["nome"],x["classe"],public_url(x.get("url"))] for x in v["itens"]],url,"Registos que constam do índice público da ERC.","jornais rádio televisão imprensa proprietários"))
    if p=="escolas-em-contexto":
        url=base+"/data/catalogo.json";v=fetch(url)
        out.append(table("escolas","Estabelecimentos de ensino do catálogo",[col("Escola"),col("Concelho"),col("Natureza"),col("Ciclos")],[[r[0],r[1],r[2],join(r[3])] for r in v["escolas"].values()],url,"Catálogo de escolas de Portugal continental."))
    if p=="atlas-dos-cursos-superiores":
        yr=datetime.now(timezone.utc).year;url=base+f"/dados/percurso/{yr}.json";v=fetch(url)
        out.append(table("cursos","Oferta de cursos superiores",[col("Curso"),col("Instituição"),col("Unidade orgânica"),col("Regime"),col("Ensino"),col("Local"),col("Área")],[[r[3],r[5],r[2],r[6],r[7],r[8],r[16] if len(r)>16 else None] for r in v["rows"]],url,f"Oferta publicada na edição de {yr}.","licenciatura universidade politécnico ensino superior"))
    if p=="atlas-da-jurisprudencia":
        out.extend(case_law(p))
    if p=="observatorio-das-urgencias":
        out.append(emergency(p))
    if not out: raise ValueError("Missing evidence for "+p)
    return out
def case_law(p):
    meta = api(p, "/meta.json")
    topics = api(p, "/catalogo.json")
    link = "https://paginaum.pt" + projects[p]["href"]
    scope = "Decisões indexadas. A cobertura varia entre tribunais e anos."
    count = col("Decisões indexadas", "number", "decisões")
    years = {code: Counter() for code in meta["courts"]}
    reports, other = Counter(), Counter()
    for i, size in enumerate(meta["batches"]):
        rows = fetch(origin(p) + f"/dados/i{i}.bin", "gzip")
        if len(rows) != size:
            raise ValueError(f"Incomplete case law batch {i}")
        for row in rows:
            years[row[1]][str(row[0])[:4]] += 1
            if row[3]:
                reports[row[3]] += 1
            other.update(set(row[8] or []) - {row[3], 0})
    total = sum(years.values(), Counter())
    if sum(total.values()) != meta["total"]:
        raise ValueError("Incomplete case law coverage")
    yield series("decisoes", "Decisões indexadas por ano nos tribunais portugueses",
                 "decisões", sorted(total.items()), link, scope, "jurisprudência acórdãos")
    courts = []
    for code, name in meta["courts"].items():
        n, first, last, result, panel, excerpt = meta["stats"][code]
        if sum(years[code].values()) != n:
            raise ValueError("Incomplete court " + code)
        courts.append([name, code, n, result, panel])
        yield series("tribunal-" + code.lower(), "Decisões indexadas no " + name,
                     "decisões", sorted(years[code].items()), link, scope, "acórdãos " + code)
    yield table("tribunais", "Decisões por tribunal", [
        col("Tribunal"), col("Sigla"), count, col("Com desfecho", "number"),
        col("Com outros subscritores", "number")], courts, link, scope, "jurisprudência acórdãos")
    yield table("temas", "Decisões por tema de jurisprudência", [col("Tema"), col("Área"), count],
        [[t[0], topics["groups"][t[1]], t[2]] for t in topics["items"]], link,
        "Classificação automática por descritor ou excerto. Uma decisão pode ter vários temas.",
        "acórdãos temas assuntos")
    yield table("magistrados", "Participações de magistrados em decisões judiciais",
        [col("Magistrado"), col("Participações", "number"), col("Relatorias", "number"),
         col("Outras subscrições", "number")],
        [[name, reports[i]+other[i], reports[i], other[i]]
         for i, name in enumerate(meta["names"]) if i and name], link,
        "Contagens por nome, sujeitas a homónimos e a omissões nas fontes. A decisão do colectivo não exprime por si só o voto de cada juiz.",
        "juízes relatores relator acórdãos subscritores")

def emergency(p):
    # Reuse the Observatório's audited, published IRU v4 calculation, including missing-day rules.
    import subprocess
    base=origin(p);version=api(p,"/data/current.json")["version"]
    if not re.fullmatch(r"[a-f0-9]{20}",version):raise ValueError("Invalid urgency edition")
    prefix="/data/v/"+version+"/";core=api(p,prefix+"core.json")
    end=date.fromisoformat(core["reference"]);start=end-timedelta(days=13)
    months=sorted({(start+timedelta(days=k)).isoformat()[:7] for k in range(14)})
    observations=[r for m in months for r in api(p,prefix+"daily/"+m+".json") if start.isoformat()<=r[0]<=end.isoformat()]
    ref=api(p,"/iru-referencia-v4.json");module=fetch(base+"/iqau.mjs","text")
    if hashlib.sha256(module.encode()).hexdigest()!="58fdbc072f7319fc26177699d2611d50f6b6dd02bd53f046bceed2d81ee4f59c":
        raise ValueError("Review updated IRU method before importing")
    with tempfile.TemporaryDirectory() as tmp:
        tmp=Path(tmp)
        (tmp/"iqau.mjs").write_text(module)
        (tmp/"data.js").write_text("export function add(s,n){const d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}")
        (tmp/"package.json").write_text('{"type":"module"}')
        (tmp/"leitura.mjs").write_text("""import {hospitalDays,hospitalRankings} from './iqau.mjs';
import {readFileSync} from 'node:fs';const [c,o,r]=JSON.parse(readFileSync(0,'utf8'));
const rows=hospitalRankings(c,hospitalDays(c,o),c.reference,r);
console.log(JSON.stringify(rows.map(x=>[x.name,x.municipality,x.level,x.raw.amarelo,x.raw.laranja,x.score,x.visits,x.coverage.amarelo.measured,x.coverage.laranja.measured])));""")
        rows=json.loads(subprocess.run(["node",str(tmp/"leitura.mjs")],input=encode([core,observations,ref]),capture_output=True,check=True).stdout)
    return table("esperas","Tempos médios de espera por prioridade e hospital",[col("Hospital"),col("Concelho"),col("Classe"),col("Espera amarela","number","min"),col("Espera laranja","number","min"),col("Índice de resposta da urgência","number","pontos"),col("Episódios comunicados","number"),col("Dias medidos em amarelo","number","dias"),col("Dias medidos em laranja","number","dias")],rows,base+"/?edicao="+version+"#rankings?indice=iru&data="+str(end),f"De {start:%d/%m/%Y} a {end:%d/%m/%Y}. Médias diárias da janela do Observatório. A tabela identifica os dias medidos por prioridade. Valores ausentes ficam de fora da comparação.","urgências pulseira triagem amarela laranja espera primeira observação hospitais SNS último período quinzena")
def write_project(p):
    entries=datasets(p)
    ids=[e["id"] for e in entries]
    if len(set(ids))!=len(ids):
        unique={}
        for e in entries:
            if e["id"] in unique and unique[e["id"]]!=e:
                e["id"]+="-"+digest(e["rows"])
            unique[e["id"]]=e
        entries=list(unique.values())
    if not all(e["rows"] or e.get("dynamic") for e in entries):raise ValueError("Empty table in "+p)
    entries.sort(key=lambda e:e["id"])
    packed_file(dest/(p+".json.gz"),entries)
    compact=[]
    for e in entries:
        x={k:e[k] for k in ["id","kind","title","unit","columns","terms"] if k in e}
        x["project"]=p
        if e["kind"]=="table" and e["rows"]:
            text_cols=[i for i,c in enumerate(e["columns"]) if c[1]=="text"]
            tokens=set()
            for row in e["rows"]:
                for i in text_cols:
                    if row[i] and len(str(row[i]))<175:
                        tokens.update(re.findall("[a-z]{3,}",unicodedata.normalize("NFKD",str(row[i]).lower()).encode("ascii","ignore").decode()))
            x["entities"]=" ".join(sorted(tokens))

        if e["kind"]=="series":
            x["first"],x["last"]=str(e["rows"][0][0]),str(e["rows"][-1][0])
        compact.append(x)
    print(p,len(entries),flush=True)
    return (p,compact)
def main():
    with ThreadPoolExecutor(5) as pool:
        groups=dict(pool.map(write_project,sorted(projects)))
    edition=hashlib.sha256()
    for p in sorted(projects):
        edition.update((dest/(p+".json.gz")).read_bytes())
    edition.update((dest/"territorios.json.gz").read_bytes())
    manifest={"edition":edition.hexdigest()[:20],"date":datetime.now(timezone.utc).date().isoformat(),"projects":list(projects.values()),"entries":[x for p in groups for x in groups[p]]}
    packed_file(dest/"catalogo.json.gz",manifest)
    print("Public projects:",len(projects),"datasets:",len(manifest["entries"]),"edition:",manifest["edition"],flush=True)
if __name__=="__main__":main()
