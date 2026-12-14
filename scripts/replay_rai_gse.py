"""Reconstruct the P00–P30 inputs consumed by the existing offline tests.

The default operation only verifies in a temporary directory. Use --restore-missing
in a disposable checkout to make the validated bytes available to the test suite.
No stored report, anchor, model or manuscript is edited.
"""
import argparse
import hashlib
import importlib
import json
import shutil
from pathlib import Path
from tempfile import TemporaryDirectory

from fsl_rai_gse import stage_audit, theorem_catalog

ORIGINALS = {0, 1, 4, 5}


def archive_name(i):
    suffix = "_full" if i >= 10 and i != 28 else ""
    return f"RAI_GSE_P{i:02}{suffix}.json"


def encode(value):
    return (json.dumps(value, ensure_ascii=False, sort_keys=True, indent=2,
                       allow_nan=False) + "\n").encode("utf-8")


def verify_bytes(i, raw, anchor):
    sha = hashlib.sha256(raw).hexdigest()
    if sha != anchor.get("full_report_sha256"):
        raise ValueError(f"P{i:02} byte digest mismatch")
    if i != 2 and (not anchor.get("body_sha256") or
                   json.loads(raw).get("body_sha256") != anchor["body_sha256"]):
        raise ValueError(f"P{i:02} body digest mismatch")
    return sha


def materialize(folder, reports, write=True):
    """Check the entire set before writing anything, then create missing files only."""
    if folder.is_symlink() or not folder.is_dir():
        raise ValueError("invalid validation directory")
    missing = []
    for i, raw in reports.items():
        path = folder / archive_name(i)
        if path.is_symlink() or (path.exists() and (not path.is_file() or path.read_bytes() != raw)):
            raise ValueError(f"conflicting archive at {path.name}")
        if not path.exists():
            missing.append(i)
    if not write:
        return []
    created = []
    try:
        for i in missing:
            path = folder / archive_name(i)
            with path.open("xb") as out:
                created.append(path)
                out.write(reports[i])
            if path.read_bytes() != reports[i]:
                raise ValueError(f"write check failed for {path.name}")
    except Exception:
        for path in created:
            path.unlink(missing_ok=True)
        raise
    return missing


def replay(root, restore=False):
    source = root / "validation"
    if source.is_symlink() or not source.is_dir():
        raise ValueError("invalid validation directory")
    if len(stage_audit.MODULES) != 30:
        raise ValueError("unexpected stage layout")
    reports, records = {}, []
    with TemporaryDirectory() as tmp:
        work = Path(tmp)
        folder = work / "validation"
        folder.mkdir()
        docs = root / "docs" / "dcq_oriit"
        dest = work / "docs" / "dcq_oriit"
        dest.mkdir(parents=True)
        for path in docs.glob("RAI_GSE_*.md"):
            shutil.copyfile(path, dest / path.name)
        for i in range(32):
            if i in ORIGINALS:
                raw = (source / archive_name(i)).read_bytes()
                sha = hashlib.sha256(raw).hexdigest()
            else:
                summary = f"RAI_GSE_P{i:02}_summary.json"
                anchor = (source / summary).read_bytes()
                (folder / summary).write_bytes(anchor)
                if i == 31:
                    value = theorem_catalog.report(work)  # Verifies the stage report too.
                elif i == 30:
                    value = stage_audit.report(work)  # Replays all 30 input archives.
                else:
                    module = importlib.import_module("fsl_rai_gse." + stage_audit.MODULES[i])
                    value = module.fixtures() if i == 2 else module.report()
                raw = encode(value)
                sha = verify_bytes(i, raw, json.loads(anchor))
                if i < 31:
                    reports[i] = raw
            if i < 31:
                (folder / archive_name(i)).write_bytes(raw)
            records.append({"phase": f"P{i:02}", "bytes": len(raw), "sha256": sha,
                            "origin": "tracked" if i in ORIGINALS else "replayed",
                            "summary_bound": i not in ORIGINALS})
    written = materialize(source, reports, write=restore)
    return {"schema_version": 1, "status": "PASS", "scope": "finite_fixture_replay",
            "tracked_inputs": len(ORIGINALS), "reconstructed_inputs": len(reports),
            "catalog_checked": True, "restored_missing": len(written), "reports": records,
            "scientific_certification": False, "external_reproduction_verified": False}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--restore-missing", action="store_true")
    parser.add_argument("--receipt", type=Path)
    args = parser.parse_args()
    result = replay(Path(__file__).resolve().parents[1], args.restore_missing)
    if args.receipt:
        with args.receipt.open("xb") as out:
            out.write(encode(result))
    print(json.dumps({k: v for k, v in result.items() if k != "reports"}, sort_keys=True))


if __name__ == "__main__":
    main()
