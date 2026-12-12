"""RAI-GSE P00: deterministic finite evidence fixtures; no model training or deployment."""
import argparse
import hashlib
import itertools
import json
from fractions import Fraction
from pathlib import Path

VERSION = "0.1.0"


def canonical(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode("utf-8")


def digest(value):
    return hashlib.sha256(canonical(value)).hexdigest()


def accuracy(pairs):
    pairs = list(pairs)
    return Fraction(sum(p == y for p, y in pairs), len(pairs))


def max_jump(values):
    return max(abs(b - a) for a, b in zip(values, values[1:]))


def experiments():
    # E01: identical observations, different measurement maps.
    ramp = [Fraction(i, 8) for i in range(9)]
    threshold = [int(x >= Fraction(1, 2)) for x in ramp]
    yield {"id": "E01", "scope": "synthetic_metric_fixture", "observations": [str(x) for x in ramp],
           "binary": threshold, "continuous_jump": str(max_jump(ramp)),
           "binary_jump": str(max_jump(threshold)), "finding": "metric_discontinuity_not_latent_jump"}
    # E02: identical local observations; only access to the second bit varies.
    rows = [(a, b, a ^ b) for a, b in itertools.product(range(2), repeat=2)]
    scores = [accuracy((0, y) for a, b, y in rows), accuracy((a, y) for a, b, y in rows),
              accuracy((b, y) for a, b, y in rows), accuracy((a ^ b, y) for a, b, y in rows)]
    yield {"id": "E02", "scope": "finite_boolean_fixture", "rows": rows, "scores_00_10_01_11": [str(x) for x in scores],
           "interaction": str(scores[3] - scores[2] - scores[1] + scores[0]),
           "finding": "joint_information_not_individual_improvement"}
    # E03: two mutually exclusive predictors have distinct validity domains.
    rows = [(d, x, x ^ d) for d, x in itertools.product(range(2), repeat=2)]
    scores = {name: [str(accuracy((predict(x), y) for d, x, y in rows if d == domain)) for domain in range(2)]
              for name, predict in [("identity", lambda x: x), ("negation", lambda x: 1 - x)]}
    yield {"id": "E03", "scope": "finite_domain_fixture", "rows": rows, "domain_scores": scores,
           "finding": "domain_conditioned_validity_not_universal_truth"}
    # E04: negative control: target is independent of both input bits.
    rows = list(itertools.product(range(2), repeat=3))
    score = accuracy((a ^ b, y) for a, b, y in rows)
    yield {"id": "E04", "scope": "finite_null_fixture", "rows": rows, "joint_score": str(score),
           "finding": "no_joint_gain_under_independence"}


def make_records():
    records = []
    previous = "0" * 64
    for observation in experiments():
        body = {"version": VERSION, "sequence": len(records), "previous": previous, "observation": observation}
        previous = digest(body)
        records.append({**body, "sha256": previous})
    return records


def verify(records):
    previous = "0" * 64
    for i, record in enumerate(records):
        if not isinstance(record, dict) or set(record) != {"version", "sequence", "previous", "observation", "sha256"}:
            return False
        body = {k: v for k, v in record.items() if k != "sha256"}
        if (body["version"] != VERSION or type(body["sequence"]) is not int or body["sequence"] != i
                or body["previous"] != previous or digest(body) != record["sha256"]):
            return False
        previous = record["sha256"]
    # Completeness for this fixture only; chain alone cannot authenticate an external ledger.
    return canonical(records) == canonical(make_records())


def self_test():
    r = make_records()
    o = [x["observation"] for x in r]
    assert o[0]["continuous_jump"] == "1/8"
    assert o[0]["binary_jump"] == "1"
    assert o[1]["scores_00_10_01_11"] == ["1/2", "1/2", "1/2", "1"]
    assert o[1]["interaction"] == "1/2"
    assert o[2]["domain_scores"] == {"identity": ["1", "0"], "negation": ["0", "1"]}
    assert o[3]["joint_score"] == "1/2"
    assert verify(r)
    assert verify(json.loads(canonical(r)))
    assert not verify(r[:-1])
    assert not verify(list(reversed(r)))
    changed = json.loads(canonical(r))
    changed[0]["observation"]["finding"] = "unsubstantiated_asi_claim"
    assert not verify(changed)
    return 11


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--verify", type=Path, help="verify an existing fixture report")
    p.add_argument("--output", type=Path, help="create a new report; never overwrite")
    args = p.parse_args()
    if args.verify and args.output:
        p.error("choose one mode")
    if not __debug__:
        p.error("assertion-disabled mode is not an accepted validation run")
    checks = self_test()
    if args.verify:
        report = json.loads(args.verify.read_text(encoding="utf-8"))
        if not isinstance(report, dict) or set(report) != {"version", "checks", "evidence_level", "records"} or report["version"] != VERSION or report["checks"] != checks or report["evidence_level"] != "synthetic_fixture_only" or not verify(report["records"]):
            p.error("report verification failed")
        print("PASS: 11 checks; 4 fixture records verified")
        return
    report = {"version": VERSION, "checks": checks, "evidence_level": "synthetic_fixture_only", "records": make_records()}
    output = json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False) + "\n"
    if args.output:
        with args.output.open("x", encoding="utf-8", newline="\n") as f:
            f.write(output)
    else:
        print(output, end="")


if __name__ == "__main__":
    main()
