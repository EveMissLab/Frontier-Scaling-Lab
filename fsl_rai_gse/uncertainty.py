"""P02: offline interval and provenance audit for finite evidence fixtures."""
import argparse
import hashlib
import json
from pathlib import Path
from .experiment import canonical, digest
from .ledger import number, require

VERSION = "0.3.0"


def interval_verdict(lo, hi, op, t):
    require(lo <= hi, "inverted interval")
    if op == "ge":
        return "support" if lo >= t else "contrary" if hi < t else "indeterminate"
    if op == "le":
        return "support" if hi <= t else "contrary" if lo > t else "indeterminate"
    require(op == "eq", "invalid comparator")
    return "support" if lo == hi == t else "contrary" if not lo <= t <= hi else "indeterminate"


def combine(verdicts):
    v = set(verdicts)
    if {"support", "contrary"} <= v:
        return "conflict"
    if "conflict" in v:
        return "conflict"
    if "indeterminate" in v:
        return "indeterminate"
    if "support" in v:
        return "support"
    if "contrary" in v:
        return "contrary"
    return "untested"


def audit(protocol, submissions):
    require(set(protocol) == {"id", "metric", "unit", "op", "threshold", "groups", "min_groups"}, "protocol schema")
    for k in ("id", "metric", "unit"):
        require(isinstance(protocol[k], str) and protocol[k].strip(), "empty protocol field")
    require(protocol["op"] in {"ge", "le", "eq"}, "invalid comparator")
    threshold = number(protocol["threshold"])
    groups = protocol["groups"]
    require(isinstance(groups, list) and all(isinstance(g, str) and g.strip() for g in groups), "invalid groups")
    require(len(groups) == len(set(groups)), "duplicate group")
    n = protocol["min_groups"]
    require(type(n) is int and 2 <= n <= len(groups), "invalid replication threshold")
    fingerprint = digest(protocol)
    seen_runs, seen_hashes, observations = set(), set(), []
    by_group = {g: [] for g in groups}
    for s in submissions:
        require(set(s) == {"raw", "sha256"} and isinstance(s["raw"], str), "source schema")
        raw = s["raw"].encode("utf-8")
        h = hashlib.sha256(raw).hexdigest()
        require(h == s["sha256"], "source digest mismatch")
        require(h not in seen_hashes, "duplicate source bytes")
        p = json.loads(raw)
        require(isinstance(p, dict) and set(p) == {"run", "group", "protocol", "value", "error", "kind"}, "measurement schema")
        require(canonical(p) == raw, "noncanonical source bytes")
        require(p["protocol"] == fingerprint and p["group"] in by_group, "protocol or group mismatch")
        require(isinstance(p["run"], str) and p["run"].strip() and p["run"] not in seen_runs, "duplicate or invalid run ID")
        require(p["kind"] in {"synthetic", "external_unverified"}, "unrecognized provenance")
        x, e = number(p["value"]), number(p["error"])
        require(e >= 0, "negative error bound")
        lo, hi = x - e, x + e
        v = interval_verdict(lo, hi, protocol["op"], threshold)
        seen_runs.add(p["run"])
        seen_hashes.add(h)
        by_group[p["group"]].append(v)
        observations.append({"run": p["run"], "group": p["group"], "sha256": h,
                             "kind": p["kind"], "interval": [str(lo), str(hi)], "verdict": v})
    statuses = {g: combine(v) for g, v in by_group.items()}
    active = [s for s in statuses.values() if s != "untested"]
    overall = combine([o["verdict"] for o in observations])
    support = active.count("support")
    contrary = active.count("contrary")
    replication = ("declared_group_support" if overall == "support" and support >= n else
                   "declared_group_contrary" if overall == "contrary" and contrary >= n else
                   "not_established")
    return {"protocol_sha256": fingerprint, "observations": observations, "groups": statuses,
            "overall": overall, "replication": replication, "independence_verified": False,
            "provenance_authenticated": False}


def envelope(protocol, run, group, value, error, kind="synthetic"):
    raw = canonical(dict(run=run, group=group, protocol=digest(protocol), value=value, error=error, kind=kind))
    return {"raw": raw.decode("utf-8"), "sha256": hashlib.sha256(raw).hexdigest()}


def fixtures():
    cases = [
        ("A", [("a", "4/5", "1/20"), ("b", "9/10", "1/10")]),
        ("B", [("a", "4/5", "1/10")]),
        ("C", [("a", "4/5", "0"), ("b", "1/2", "0")]),
        ("D", [("a", "4/5", "0"), ("a", "9/10", "0")]),
        ("E", [("a", "1/2", "1/10"), ("b", "3/5", "1/10")]),
        ("F", [("a", "4/5", "0"), ("a", "1/2", "0"), ("b", "4/5", "0")]),
        ("G", []),
    ]
    result = []
    for case, rows in cases:
        p = dict(id=case, metric="synthetic_score", unit="fraction", op="ge", threshold="3/4", groups=["a", "b"], min_groups=2)
        s = [envelope(p, f"{case}-{i}", g, x, e) for i, (g, x, e) in enumerate(rows)]
        result.append(dict(protocol=p, submissions=s, result=audit(p, s)))
    return {"version": VERSION, "evidence_level": "synthetic_fixture_only", "cases": result}


def verify_report(report):
    # Fixed fixture replay, not authentication of arbitrary external observations.
    require(canonical(report) == canonical(fixtures()), "fixture replay mismatch")
    return True


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--output", type=Path)
    p.add_argument("--verify", type=Path)
    a = p.parse_args()
    if a.output and a.verify:
        p.error("choose one mode")
    if a.verify:
        verify_report(json.loads(a.verify.read_text(encoding="utf-8")))
        print("PASS: seven P02 fixture cases replayed")
    else:
        raw = json.dumps(fixtures(), ensure_ascii=False, sort_keys=True, indent=2, allow_nan=False) + "\n"
        if a.output:
            with a.output.open("x", encoding="utf-8", newline="\n") as f:
                f.write(raw)
        else:
            print(raw, end="")


if __name__ == "__main__":
    main()
