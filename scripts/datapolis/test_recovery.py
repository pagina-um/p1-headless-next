import gzip, json, tempfile, unittest, zipfile, struct, shutil
from pathlib import Path
from recovery import validate, reconcile, aggregate

class Recovery(unittest.TestCase):
    def test_duplicates(self):
        row=dict(recipient_id="r",donor_id="d",year=2025,decision_date="2025-01-02",purpose="x",amount_cents=25)
        self.assertTrue(reconcile([row],[dict(row,source_row=20)])["unchanged"])
        diff=reconcile([row],[dict(row,source_row=j) for j in (20,21)])
        self.assertFalse(diff["unchanged"])
        self.assertEqual(diff["multiplicity_changes"][0]["source_rows"],[20,21])
        self.assertEqual(reconcile([row],[dict(row,amount_cents=40)])["missing_keys"],1)

    def test_sources(self):
        for kind,b in [("calendar",b"site-offline getTotalPages"),("excel",b""),("parliament",b"<html>"),("edition",b"{}")]:
            with self.assertRaises((ValueError,KeyError)):
                validate(b,kind)

    def test_missing_aggregate(self):
        with tempfile.TemporaryDirectory() as root:
            top=Path(root)
            (top/"dist/dados").mkdir(parents=True)
            (top/"dist/dados/indice.json").write_text('{"years":[2000]}')
            (top/"input").mkdir()
            with self.assertRaisesRegex(ValueError,"incomplete years"):
                aggregate(top,top/"input",top/"audit.zip",top.parent/"candidate")
