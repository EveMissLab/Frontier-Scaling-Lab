import copy
import hashlib
import unittest
from fractions import Fraction as F
from fsl_rai_gse.uncertainty import audit, envelope, fixtures, interval_verdict, verify_report


class TestUncertainty(unittest.TestCase):
    def setUp(self):
        self.cases = fixtures()["cases"]
        self.p = self.cases[0]["protocol"]
        self.s = self.cases[0]["submissions"]

    def test_fixture_outcomes(self):
        self.assertEqual([c["result"]["overall"] for c in self.cases],
                         ["support", "indeterminate", "conflict", "support", "contrary", "conflict", "untested"])

    def test_group_replication(self):
        self.assertEqual([c["result"]["replication"] for c in self.cases],
                         ["declared_group_support", "not_established", "not_established", "not_established",
                          "declared_group_contrary", "not_established", "not_established"])

    def test_ge_boundary(self):
        self.assertEqual(interval_verdict(F(3, 4), F(1), "ge", F(3, 4)), "support")
        self.assertEqual(interval_verdict(F(0), F(3, 4), "ge", F(3, 4)), "indeterminate")

    def test_le_boundary(self):
        self.assertEqual(interval_verdict(F(0), F(3, 4), "le", F(3, 4)), "support")
        self.assertEqual(interval_verdict(F(3, 4), F(1), "le", F(3, 4)), "indeterminate")

    def test_eq_boundary(self):
        t = F(1, 2)
        self.assertEqual(interval_verdict(t, t, "eq", t), "support")
        self.assertEqual(interval_verdict(F(0), t, "eq", t), "indeterminate")
        self.assertEqual(interval_verdict(F(0), F(1, 4), "eq", t), "contrary")

    def test_exhaustive_interval_predicates(self):
        grid = [F(i, 4) for i in range(5)]
        ops = {"ge": lambda x, t: x >= t, "le": lambda x, t: x <= t, "eq": lambda x, t: x == t}
        for op, predicate in ops.items():
            for lo in grid:
                for hi in grid:
                    if lo > hi:
                        continue
                    for t in grid:
                        checks = [predicate(x, t) for x in grid if lo <= x <= hi]
                        expected = "support" if all(checks) else "contrary" if not any(checks) else "indeterminate"
                        self.assertEqual(interval_verdict(lo, hi, op, t), expected)

    def test_uncertainty_does_not_hide_conflict(self):
        s = [envelope(self.p, "x", "a", "1", "0"), envelope(self.p, "y", "a", "3/4", "1/4"),
             envelope(self.p, "z", "b", "0", "0")]
        result = audit(self.p, s)
        self.assertEqual(result["groups"]["a"], "indeterminate")
        self.assertEqual(result["overall"], "conflict")
        self.assertEqual(result["replication"], "not_established")

    def test_inverted(self):
        with self.assertRaises(ValueError):
            interval_verdict(F(1), F(0), "eq", F(0))

    def test_hash_tamper(self):
        s = copy.deepcopy(self.s)
        s[0]["raw"] += " "
        with self.assertRaises(ValueError):
            audit(self.p, s)

    def test_noncanonical_rehash(self):
        s = copy.deepcopy(self.s)
        s[0]["raw"] += " "
        s[0]["sha256"] = hashlib.sha256(s[0]["raw"].encode()).hexdigest()
        with self.assertRaises(ValueError):
            audit(self.p, s)

    def test_duplicate_source(self):
        with self.assertRaises(ValueError):
            audit(self.p, self.s + self.s[:1])

    def test_duplicate_run_cross_group(self):
        with self.assertRaises(ValueError):
            audit(self.p, self.s + [envelope(self.p, "A-0", "b", "1", "0")])

    def test_unknown_group(self):
        with self.assertRaises(ValueError):
            audit(self.p, [envelope(self.p, "x", "unknown", "1", "0")])

    def test_protocol_mismatch(self):
        with self.assertRaises(ValueError):
            audit(dict(self.p, threshold="1"), self.s)

    def test_negative_error(self):
        with self.assertRaises(ValueError):
            audit(self.p, [envelope(self.p, "x", "a", "1", "-1")])

    def test_bad_replication_threshold(self):
        with self.assertRaises(ValueError):
            audit(dict(self.p, min_groups=True), [])

    def test_external_not_authenticated(self):
        result = audit(self.p, [envelope(self.p, "x", "a", "1", "0", "external_unverified")])
        self.assertFalse(result["independence_verified"])
        self.assertFalse(result["provenance_authenticated"])
        self.assertEqual(result["observations"][0]["kind"], "external_unverified")

    def test_replay_and_derived_tamper(self):
        r = fixtures()
        self.assertTrue(verify_report(r))
        r["cases"][0]["result"]["independence_verified"] = True
        with self.assertRaises(ValueError):
            verify_report(r)


if __name__ == "__main__":
    unittest.main()
