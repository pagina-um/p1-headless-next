#!/usr/bin/env python3
"""DATAPOLIS portable publication receipt. Standard library only.

Run inside the original authorised updater, never against a new parallel database.
The updater must already have validated and published its own data. This module
does not publish the data, run a collector or infer that a source was checked.
See --help. The receipt contains only authorised public edition metadata.
"""
import argparse
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import tempfile
import unittest
import urllib.error
import urllib.parse
import urllib.request
from zoneinfo import ZoneInfo

UTC = dt.timezone.utc
LISBON = ZoneInfo("Europe/Lisbon")
SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*\Z")
HASH = re.compile(r"[a-f0-9]{64}\Z")
VERSION = re.compile(r"[A-Za-z0-9._-]{1,128}\Z")
SOURCE_ID = re.compile(r"[A-Za-z0-9._-]{1,128}\Z")
STAMP = re.compile(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)\Z")
MAX_RECEIPT_BYTES = 256 * 1024


def fail(message):
    raise ValueError(message)


def timestamp(value, label, now):
    if not isinstance(value, str) or not STAMP.fullmatch(value):
        fail("Invalid timestamp: " + label)
    try:
        t = dt.datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        fail("Invalid calendar timestamp: " + label)
    if t.utcoffset() is None or t > now:
        fail("Future or timezone-free timestamp: " + label)
    return t


def civil(t):
    return t.astimezone(LISBON).date()


def positive_or_zero_int(value, label):
    if type(value) is not int or value < 0 or value > 2**53 - 1:
        fail("Invalid integer: " + label)
    return value


def file_hash(path):
    h = hashlib.sha256()
    with Path(path).open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def safe_public_url(value):
    try:
        u = urllib.parse.urlsplit(value)
        host = u.hostname or ""
        allowed = host in {"paginaum.pt", "www.paginaum.pt"} or host.endswith(".pav-1969.chatgpt.site")
        if not allowed or u.scheme != "https" or u.port is not None or u.username or u.password or u.query or u.fragment:
            fail("Unapproved public evidence URL")
    except (ValueError, TypeError):
        fail("Unapproved public evidence URL")
    return value


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def read_public_evidence(url):
    url = safe_public_url(url)
    opener = urllib.request.build_opener(NoRedirect())
    try:
        with opener.open(urllib.request.Request(url, headers={
            "Accept": "application/json",
            "Cache-Control": "no-cache",
            "User-Agent": "DATAPOLIS-edition-receipt/1",
        }), timeout=20) as response:
            if response.status != 200 or "json" not in response.headers.get("Content-Type", "").lower():
                fail("Public evidence is not JSON")
            body = response.read(MAX_RECEIPT_BYTES + 1)
    except (OSError, urllib.error.URLError, urllib.error.HTTPError):
        fail("Public evidence could not be read; do not issue a receipt")
    if len(body) > MAX_RECEIPT_BYTES:
        fail("Public evidence too large")
    try:
        evidence = json.loads(body)
    except (ValueError, UnicodeError):
        fail("Invalid public evidence JSON")
    return evidence


def make_receipt(report, edition_sha, evidence, previous=None, now=None):
    """Pure validation; no network, clock fabrication, or writes."""
    now = now or dt.datetime.now(UTC)
    if not isinstance(report, dict) or not isinstance(evidence, dict):
        fail("Expected structured updater report and public evidence")
    slug = report.get("slug")
    if not isinstance(slug, str) or not SLUG.fullmatch(slug) or slug == "corpus":
        fail("Invalid or independent project slug")
    if report.get("metadataDisclosureAuthorized") is not True:
        fail("Publication of edition metadata must be authorised")
    version = report.get("version")
    if not isinstance(version, str) or not VERSION.fullmatch(version):
        fail("Invalid immutable edition version")
    if not isinstance(edition_sha, str) or not HASH.fullmatch(edition_sha):
        fail("Invalid edition digest")
    count = positive_or_zero_int(report.get("recordCount"), "recordCount")
    cutoff = report.get("dataCutoff")
    try:
        if not isinstance(cutoff, str) or dt.date.fromisoformat(cutoff).isoformat() != cutoff:
            fail("Invalid data cutoff")
        cutoff_date = dt.date.fromisoformat(cutoff)
    except (ValueError, TypeError):
        fail("Invalid data cutoff")
    checked = timestamp(report.get("sourceCheckedAt"), "sourceCheckedAt", now)
    validated = timestamp(report.get("validatedAt"), "validatedAt", now)
    published = timestamp(report.get("publishedAt"), "publishedAt", now)
    if cutoff_date > civil(checked) or validated > published:
        fail("Invalid cutoff or publication order")
    if civil(checked) != civil(now):
        fail("Source review must have occurred today in Lisbon")
    if report.get("validationPassed") is not True:
        fail("The original project's validation must pass")
    if report.get("sourceResult") not in {"changed", "unchanged"}:
        fail("Unknown source result")
    changed = report["sourceResult"] == "changed"
    raw = report.get("sources")
    if not isinstance(raw, list) or not raw:
        fail("Missing source review")
    sources = []
    ids = set()
    for entry in raw:
        if not isinstance(entry, dict):
            fail("Invalid source review")
        key = entry.get("id")
        if not isinstance(key, str) or not SOURCE_ID.fullmatch(key) or key in ids:
            fail("Missing, invalid or duplicated source identifier")
        ids.add(key)
        t = timestamp(entry.get("checkedAt"), "source checkedAt", now)
        if entry.get("status") != "ok" or t > checked or civil(t) != civil(checked):
            fail("Incomplete, stale or out-of-order source review")
        sources.append({"id": key, "checkedAt": entry["checkedAt"], "status": "ok"})
    if evidence.get("editionEvidenceVersion") != 1 or evidence.get("slug") != slug:
        fail("Public evidence does not identify this edition")
    if (evidence.get("version") != version or evidence.get("sha256") != edition_sha
            or positive_or_zero_int(evidence.get("recordCount"), "public count") != count
            or evidence.get("editionDate") != cutoff):
        fail("Published evidence differs from the validated edition")
    if previous is not None:
        if not isinstance(previous, dict) or previous.get("schemaVersion") != 1 or previous.get("slug") != slug:
            fail("Previous receipt does not identify this project")
        old_checked = timestamp(previous.get("sourceCheckedAt"), "previous sourceCheckedAt", now)
        if checked < old_checked:
            fail("Source review timestamp regressed")
        old_cutoff = previous.get("dataCutoff")
        if not isinstance(old_cutoff, str) or not re.fullmatch(r"\d{4}-\d\d-\d\d", old_cutoff) or cutoff < old_cutoff:
            fail("Data cutoff regressed")
    if changed:
        if civil(published) != civil(checked) or validated < checked:
            fail("New edition was not validated and published after today's source review")
        if previous is not None and (previous.get("version") == version or previous.get("sha256") == edition_sha):
            fail("Changed edition must have a new version and digest")
    else:
        if previous is None:
            fail("Unchanged source needs a previously verified receipt")
        for field in ("version", "recordCount", "dataCutoff", "validatedAt", "publishedAt"):
            if report.get(field) != previous.get(field):
                fail("Unchanged edition altered previously certified metadata")
        if edition_sha != previous.get("sha256"):
            fail("Unchanged edition altered its bytes")
    return {
        "schemaVersion": 1,
        "slug": slug,
        "version": version,
        "sha256": edition_sha,
        "recordCount": count,
        "dataCutoff": cutoff,
        "sourceCheckedAt": report["sourceCheckedAt"],
        "publishedAt": report["publishedAt"],
        "validatedAt": report["validatedAt"],
        "validationPassed": True,
        "sourceResult": report["sourceResult"],
        "sources": sources,
    }


def load_json(path):
    p = Path(path)
    if p.stat().st_size > MAX_RECEIPT_BYTES:
        fail("Local receipt/report too large")
    return json.loads(p.read_text(encoding="utf-8"))


def write_atomic(path, payload):
    """Replace only the metadata file, after every check succeeds."""
    path = Path(path)
    if path.is_symlink() or (path.exists() and not path.is_file()):
        fail("Output is not a regular receipt file")
    data = json.dumps(payload, ensure_ascii=False, indent=2, sort_keys=True) + "\n"
    if path.exists() and path.read_text(encoding="utf-8") == data:
        return
    fd, name = tempfile.mkstemp(prefix=".datapolis-receipt-", dir=path.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
        os.chmod(name, 0o644)
        os.replace(name, path)
    finally:
        if os.path.exists(name):
            os.unlink(name)


class Tests(unittest.TestCase):
    def setUp(self):
        self.now = dt.datetime(2026, 12, 14, 23, 50, tzinfo=UTC)
        self.sha = "a" * 64
        self.report = {
            "slug": "example", "metadataDisclosureAuthorized": True,
            "version": "edition-2", "recordCount": 13, "dataCutoff": "2026-12-13",
            "sourceCheckedAt": "2026-12-14T20:00:00Z",
            "validatedAt": "2026-12-14T20:05:00Z",
            "publishedAt": "2026-12-14T20:10:00Z",
            "validationPassed": True, "sourceResult": "changed",
            "sources": [{"id": "official", "checkedAt": "2026-12-14T19:58:00Z", "status": "ok", "private": "do not export"}],
            "private": "do not export",
        }
        self.evidence = {
            "editionEvidenceVersion": 1, "slug": "example",
            "version": "edition-2", "recordCount": 13, "sha256": self.sha,
            "editionDate": "2026-12-13",
        }

    def build(self, changes=None, evidence=None, previous=None):
        return make_receipt({**self.report, **(changes or {})}, self.sha,
                            self.evidence if evidence is None else evidence, previous, self.now)

    def test_receipt(self):
        m = self.build()
        self.assertEqual(m["sha256"], self.sha)
        self.assertEqual(m["recordCount"], 13)
        self.assertNotIn("private", m)
        self.assertNotIn("private", m["sources"][0])

    def test_invalid_inputs(self):
        cases = [
            {"slug": "corpus"}, {"metadataDisclosureAuthorized": False},
            {"recordCount": True}, {"recordCount": -1},
            {"validationPassed": False}, {"dataCutoff": "2026-02-31"},
            {"sourceCheckedAt": "2026-12-13T20:00:00Z"},
            {"publishedAt": "2026-12-15T00:01:00Z"},
            {"publishedAt": "2026-12-14T19:00:00Z"},
            {"validatedAt": "2026-12-14T19:59:00Z"},
            {"sources": []},
            {"sources": [{"id": "official", "checkedAt": "2026-12-14T19:58:00Z", "status": "unavailable"}]},
            {"sources": self.report["sources"] * 2},
            {"sourceResult": "unchanged"},
        ]
        for c in cases:
            with self.subTest(c=c), self.assertRaises(ValueError):
                self.build(c)

    def test_readback_mismatch(self):
        for k, v in (("sha256", "b"*64), ("recordCount", 14),
                     ("version", "wrong"), ("editionDate", "2026-12-12"),
                     ("slug", "other")):
            with self.subTest(field=k), self.assertRaises(ValueError):
                self.build(evidence={**self.evidence, k: v})

    def test_unchanged(self):
        previous = self.build()
        m = self.build({"sourceResult": "unchanged",
                        "sourceCheckedAt": "2026-12-14T21:00:00Z"}, previous=previous)
        self.assertEqual(m["publishedAt"], previous["publishedAt"])
        with self.assertRaises(ValueError):
            self.build(previous=previous)
        with self.assertRaises(ValueError):
            self.build({"sourceResult": "unchanged", "publishedAt": "2026-12-14T21:00:00Z"}, previous=previous)

    def test_summer_civil_day(self):
        self.assertEqual(civil(dt.datetime(2026, 7, 14, 23, 0, tzinfo=UTC)), dt.date(2026, 7, 15))

    def test_no_external_destination(self):
        for url in ("http://paginaum.pt", "https://corpus.paginaum.pt", "https://paginaum.pt@other.example",
                    "https://paginaum.pt/endpoint?key=abc", "https://other.example"):
            with self.assertRaises(ValueError):
                safe_public_url(url)
        self.assertEqual(safe_public_url("https://paginaum.pt/projecto/exemplo/edicao-publica"),
                         "https://paginaum.pt/projecto/exemplo/edicao-publica")

    def test_atomic_metadata_file(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "manifest.json"
            m = self.build()
            write_atomic(p, m)
            self.assertEqual(load_json(p), m)
            write_atomic(p, m)
            self.assertEqual(load_json(p), m)
            self.assertEqual(len(list(Path(d).iterdir())), 1)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--report", help="Private JSON from the existing trusted updater")
    parser.add_argument("--edition-file", help="Exact locally validated public edition bytes, or canonical hash index bytes")
    parser.add_argument("--evidence-url", help="Canonical public, read-only JSON edition evidence endpoint")
    parser.add_argument("--previous", help="Previously verified local receipt, mandatory for unchanged")
    parser.add_argument("--output", help="Staged metadata file path; original host publishes it using its existing mechanism")
    args = parser.parse_args()
    if args.self_test:
        suite = unittest.defaultTestLoader.loadTestsFromTestCase(Tests)
        return 0 if unittest.TextTestRunner(verbosity=2).run(suite).wasSuccessful() else 1
    if not all((args.report, args.edition_file, args.evidence_url, args.output)):
        parser.error("Use --self-test or provide --report, --edition-file, --evidence-url, --output")
    try:
        report = load_json(args.report)
        previous = load_json(args.previous) if args.previous else None
        output = Path(args.output)
        inputs = [Path(args.report), Path(args.edition_file)] + ([Path(args.previous)] if args.previous else [])
        if any(output.resolve() == p.resolve() for p in inputs):
            fail("Output must be a distinct staging receipt")
        if output.exists():
            fail("Output already exists; use a new staging path")
        if report.get("slug") == "corpus" or report.get("metadataDisclosureAuthorized") is not True:
            fail("No authorised receipt scope")
        digest = file_hash(args.edition_file)
        evidence = read_public_evidence(args.evidence_url)
        manifest = make_receipt(report, digest, evidence, previous)
        write_atomic(output, manifest)
        print("Validated metadata receipt staged; the original updater must publish and reread it.")
        return 0
    except (ValueError, OSError, TypeError, AttributeError) as e:
        print("Receipt refused; previous edition remains untouched.", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
