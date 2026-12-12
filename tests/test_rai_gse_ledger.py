import json
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from fsl_rai_gse.ledger import Ledger, demo

P00 = Path(__file__).resolve().parents[1] / "validation/RAI_GSE_P00.json"


class TestLedger(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path = Path(self.tmp.name) / "ledger.sqlite"
        self.ledger = Ledger(self.path, create=True)
        self.addCleanup(self.ledger.close)

    def test_reopen_and_five_states(self):
        first = demo(self.ledger, P00)
        with closing(Ledger(self.path, readonly=True)) as other:
            self.assertEqual(first, other.snapshot(first["anchor"]))
        self.assertEqual(first["anchor"]["count"], 24)
        self.assertEqual(first["unplanned"], ["H06"])
        self.assertEqual([first["plans"][f"P{i:02}"]["status"] for i in range(1, 10)],
                         ["support", "support", "support", "support", "contrary", "contrary",
                          "conflict", "indeterminate", "untested"])

    def test_second_round(self):
        first = demo(self.ledger, P00)
        prefix, _ = self.ledger.read()
        with closing(Ledger(self.path)) as other:
            other.append("observation", dict(id="O10", plan="P09", value="0", reason="",
                         source="P01 fabricated round two", source_sha256="b" * 64, kind="synthetic"))
            second = other.snapshot()
            self.assertEqual(second["anchor"]["count"], 25)
            self.assertEqual(second["plans"]["P09"]["status"], "contrary")
            self.assertEqual(other.read()[0][:24], prefix)
            with self.assertRaises(ValueError):
                other.snapshot(first["anchor"])

    def test_ambiguous_measurement(self):
        demo(self.ledger, P00)
        before = self.ledger.snapshot()
        with self.assertRaises(ValueError):
            self.ledger.append("observation", dict(id="O10", plan="P09", value="1", reason="uncertain",
                               source="fixture", source_sha256="a" * 64, kind="synthetic"))
        self.assertEqual(before, self.ledger.snapshot())

    def test_duplicate_rollback(self):
        p = dict(id="h", claim="claim")
        self.ledger.append("hypothesis", p)
        before = self.ledger.snapshot()
        with self.assertRaises(ValueError):
            self.ledger.append("hypothesis", p)
        self.assertEqual(before, self.ledger.snapshot())

    def test_orphan_observation(self):
        with self.assertRaises(ValueError):
            self.ledger.append("observation", dict(id="o", plan="missing", value="1", reason="",
                               source="fixture", source_sha256="a" * 64, kind="synthetic"))
        self.assertEqual(self.ledger.snapshot()["anchor"]["count"], 0)

    def test_noncanonical_threshold(self):
        self.ledger.append("hypothesis", dict(id="h", claim="claim"))
        with self.assertRaises(ValueError):
            self.ledger.append("plan", dict(id="p", hypothesis="h", domain="d", condition="c", metric="m",
                               unit="fraction", op="eq", threshold="2/2"))

    def test_tamper(self):
        demo(self.ledger, P00)
        with sqlite3.connect(self.path) as db:
            db.execute("UPDATE events SET sha=? WHERE seq=1", ("a" * 64,))
        with self.assertRaises(ValueError):
            self.ledger.snapshot()

    def test_truncation_with_anchor(self):
        first = demo(self.ledger, P00)
        with sqlite3.connect(self.path) as db:
            db.execute("DELETE FROM events WHERE seq=23")
        self.assertEqual(self.ledger.snapshot()["anchor"]["count"], 23)
        with self.assertRaises(ValueError):
            self.ledger.snapshot(first["anchor"])

    def test_no_overwrite(self):
        with self.assertRaises(FileExistsError):
            Ledger(self.path, create=True)

    def test_readonly(self):
        with closing(Ledger(self.path, readonly=True)) as other:
            with self.assertRaises(sqlite3.OperationalError):
                other.append("hypothesis", dict(id="h", claim="claim"))

    def test_p00_tamper(self):
        bad = Path(self.tmp.name) / "bad.json"
        data = json.loads(P00.read_text(encoding="utf-8"))
        data["checks"] = 0
        bad.write_text(json.dumps(data), encoding="utf-8")
        with self.assertRaises(ValueError):
            demo(self.ledger, bad)
        self.assertEqual(self.ledger.snapshot()["anchor"]["count"], 0)


if __name__ == "__main__":
    unittest.main()
