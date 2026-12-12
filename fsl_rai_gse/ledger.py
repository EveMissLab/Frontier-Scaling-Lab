"""P01: local, finite research-evidence ledger. No autonomous model changes."""
import argparse
import hashlib
import json
import operator
import re
import sqlite3
from contextlib import closing
from fractions import Fraction
from pathlib import Path
from . import experiment

VERSION = "0.2.0"
ZERO = "0" * 64
OPS = {"ge": operator.ge, "le": operator.le, "eq": operator.eq}
FIELDS = {
    "hypothesis": {"id", "claim"},
    "plan": {"id", "hypothesis", "domain", "condition", "metric", "unit", "op", "threshold"},
    "observation": {"id", "plan", "value", "reason", "source", "source_sha256", "kind"},
}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def number(s):
    require(isinstance(s, str) and len(s) <= 128, "expected rational string")
    q = Fraction(s)
    require(str(q) == s, "noncanonical rational")
    return q


def replay(events):
    hypotheses, plans, counts, ids = {}, {}, {}, set()
    for event in events:
        kind, p = event["kind"], event["payload"]
        require(kind in FIELDS and isinstance(p, dict) and set(p) == FIELDS[kind], "invalid event schema")
        require(all(isinstance(v, str) and len(v) <= 4096 for v in p.values()), "invalid field")
        require(all(v.strip() for k, v in p.items() if k not in {"value", "reason"}), "empty field")
        require(p["id"] not in ids, "duplicate ID")
        ids.add(p["id"])
        if kind == "hypothesis":
            hypotheses[p["id"]] = p["claim"]
        elif kind == "plan":
            require(p["hypothesis"] in hypotheses and p["op"] in OPS, "invalid plan reference/operator")
            number(p["threshold"])
            plans[p["id"]] = p
            counts[p["id"]] = dict(support=0, contrary=0, indeterminate=0)
        else:
            require(p["plan"] in plans, "observation precedes plan")
            require(p["kind"] in {"synthetic", "external_unverified"}, "unknown evidence kind")
            require(re.fullmatch(r"[0-9a-f]{64}", p["source_sha256"]) is not None, "invalid source digest")
            require(bool(p["value"]) != bool(p["reason"].strip()), "provide value or uncertainty reason")
            plan = plans[p["plan"]]
            verdict = "indeterminate" if not p["value"] else (
                "support" if OPS[plan["op"]](number(p["value"]), number(plan["threshold"])) else "contrary")
            counts[p["plan"]][verdict] += 1
    result = {}
    for i, plan in plans.items():
        c = counts[i]
        status = ("conflict" if c["support"] and c["contrary"] else "support" if c["support"] else
                  "contrary" if c["contrary"] else "indeterminate" if c["indeterminate"] else "untested")
        result[i] = {"plan": plan, "counts": c, "status": status}
    return {"hypotheses": hypotheses, "plans": result,
            "unplanned": sorted(set(hypotheses) - {p["hypothesis"] for p in plans.values()})}


class Ledger:
    def __init__(self, path, create=False, readonly=False):
        path = Path(path).resolve()
        require(not (create and readonly), "invalid open mode")
        if create:
            path.open("xb").close()
        self.db = sqlite3.connect(path.as_uri() + ("?mode=ro" if readonly else "?mode=rw"), uri=True)
        if create:
            self.db.execute("CREATE TABLE events(seq INTEGER PRIMARY KEY, body TEXT NOT NULL, sha TEXT NOT NULL)")
            self.db.commit()

    def close(self):
        self.db.close()

    def read(self):
        events, previous = [], ZERO
        for i, (seq, raw, sha) in enumerate(self.db.execute("SELECT seq, body, sha FROM events ORDER BY seq")):
            event = json.loads(raw)
            require(set(event) == {"version", "sequence", "previous", "kind", "payload"}, "invalid envelope")
            require(seq == i and type(event["sequence"]) is int and event["sequence"] == i and
                    event["version"] == VERSION and event["previous"] == previous and
                    experiment.canonical(event).decode("utf-8") == raw and experiment.digest(event) == sha,
                    "broken evidence chain")
            events.append(event)
            previous = sha
        return events, {"count": len(events), "head": previous}

    def snapshot(self, expected=None):
        events, anchor = self.read()
        require(expected is None or anchor == expected, "anchor mismatch")
        return {"version": VERSION, "anchor": anchor, **replay(events)}

    def append(self, kind, payload):
        with self.db:
            self.db.execute("BEGIN IMMEDIATE")
            events, anchor = self.read()
            event = {"version": VERSION, "sequence": anchor["count"], "previous": anchor["head"],
                     "kind": kind, "payload": payload}
            replay(events + [event])
            raw = experiment.canonical(event).decode("utf-8")
            self.db.execute("INSERT INTO events VALUES (?, ?, ?)", (anchor["count"], raw, experiment.digest(event)))
        return experiment.digest(event)


def demo(ledger, p00):
    raw = Path(p00).read_bytes()
    report = json.loads(raw)
    expected = {"version": experiment.VERSION, "checks": 11, "evidence_level": "synthetic_fixture_only",
                "records": experiment.make_records()}
    require(experiment.canonical(report) == experiment.canonical(expected), "invalid P00 report")
    source_hash = hashlib.sha256(raw).hexdigest()
    by_id = {r["observation"]["id"]: r["observation"] for r in report["records"]}
    for i, claim in [("H01", "Measurement jump depends on measurement map"),
                     ("H02", "Joint XOR observation is perfectly predictive"),
                     ("H03", "Identity is perfectly predictive within domain"),
                     ("H04", "Independent target has above-chance joint prediction"),
                     ("H05", "Fabricated replay controls"), ("H06", "Unplanned candidate")]:
        ledger.append("hypothesis", {"id": i, "claim": claim})
    fixtures = [
        ("P01", "H01", "ramp", "continuous", "le", "1/8", by_id["E01"]["continuous_jump"], "E01/continuous_jump"),
        ("P02", "H01", "ramp", "binary", "eq", "1", by_id["E01"]["binary_jump"], "E01/binary_jump"),
        ("P03", "H02", "XOR", "joint observation", "eq", "1", by_id["E02"]["scores_00_10_01_11"][3], "E02/joint"),
        ("P04", "H03", "domain=0", "identity", "eq", "1", by_id["E03"]["domain_scores"]["identity"][0], "E03/identity/0"),
        ("P05", "H03", "domain=1", "identity", "eq", "1", by_id["E03"]["domain_scores"]["identity"][1], "E03/identity/1"),
        ("P06", "H04", "independent", "joint observation", "ge", "3/4", by_id["E04"]["joint_score"], "E04/joint_score"),
        ("P07", "H05", "fabricated", "conflict control", "eq", "1", None, None),
        ("P08", "H05", "fabricated", "uncertainty control", "eq", "1", None, None),
        ("P09", "H05", "fabricated", "untested control", "eq", "1", None, None),
    ]
    # Register all plans before appending observations in this import. P00 is retrospective.
    for i, h, domain, cond, op, threshold, value, ref in fixtures:
        ledger.append("plan", dict(id=i, hypothesis=h, domain=domain, condition=cond,
                                  metric="max_jump" if h == "H01" else "accuracy", unit="fraction", op=op, threshold=threshold))
    for i, h, domain, cond, op, threshold, value, ref in fixtures:
        if ref:
            ledger.append("observation", dict(id="O" + i[1:], plan=i, value=value, reason="",
                         source="RAI_GSE_P00.json#" + ref, source_sha256=source_hash, kind="synthetic"))
    for i, plan, value, reason in [("O07a", "P07", "1", ""), ("O07b", "P07", "0", ""),
                                    ("O08", "P08", "", "fabricated missing measurement")]:
        fixture = dict(id=i, plan=plan, value=value, reason=reason)
        ledger.append("observation", dict(**fixture, source="P01 fabricated control:" + i,
                     source_sha256=experiment.digest(fixture), kind="synthetic"))
    return ledger.snapshot()


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("mode", choices=["demo", "verify"])
    p.add_argument("--db", required=True)
    p.add_argument("--p00")
    p.add_argument("--expected", help="prior snapshot JSON; checks count/head")
    args = p.parse_args()
    if args.mode == "demo":
        if not args.p00 or args.expected:
            p.error("demo requires --p00 and a new --db")
        with closing(Ledger(args.db, create=True)) as ledger:
            result = demo(ledger, args.p00)
    else:
        if args.p00:
            p.error("verify does not take --p00")
        anchor = json.loads(Path(args.expected).read_text(encoding="utf-8"))["anchor"] if args.expected else None
        with closing(Ledger(args.db, readonly=True)) as ledger:
            result = ledger.snapshot(anchor)
    print(json.dumps(result, ensure_ascii=False, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
