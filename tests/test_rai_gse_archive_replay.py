"""Negative controls for rebuilding summary-bound regression inputs."""
import hashlib
import json
import tempfile
import unittest
from pathlib import Path
from scripts.replay_rai_gse import archive_name, encode, materialize, verify_bytes


class TestArchiveReplay(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.folder = Path(self.temp.name)
        self.raw = encode({"version": "測試", "body_sha256": "a" * 64})
        self.anchor = {"full_report_sha256": hashlib.sha256(self.raw).hexdigest(),
                       "body_sha256": "a" * 64}

    def test_exact_utf8_bytes(self):
        self.assertIn("測試".encode(), self.raw)
        self.assertTrue(self.raw.endswith(b"\n"))
        self.assertEqual(verify_bytes(3, self.raw, self.anchor), self.anchor["full_report_sha256"])
        with self.assertRaisesRegex(ValueError, "byte digest"):
            verify_bytes(3, self.raw.rstrip(), self.anchor)

    def test_anchors(self):
        with self.assertRaisesRegex(ValueError, "body digest"):
            verify_bytes(30, self.raw, {**self.anchor, "body_sha256": "0" * 64})
        with self.assertRaisesRegex(ValueError, "byte digest"):
            verify_bytes(2, self.raw, {})
        # P02 has an exact file digest but no separate body digest.
        verify_bytes(2, self.raw, {"full_report_sha256": self.anchor["full_report_sha256"]})

    def test_paths_match_stage_reader(self):
        self.assertEqual(archive_name(2), "RAI_GSE_P02.json")
        self.assertEqual(archive_name(28), "RAI_GSE_P28.json")
        self.assertEqual(archive_name(30), "RAI_GSE_P30_full.json")

    def test_never_overwrite_conflicting_inputs(self):
        before = self.folder / archive_name(2)
        before.write_bytes(b"existing")
        with self.assertRaisesRegex(ValueError, "conflicting"):
            materialize(self.folder, {3: self.raw, 2: self.raw})
        self.assertEqual(before.read_bytes(), b"existing")
        self.assertFalse((self.folder / archive_name(3)).exists())

    def test_dry_run_checks_conflicts_without_writing(self):
        self.assertEqual(materialize(self.folder, {2: self.raw}, write=False), [])
        self.assertEqual(list(self.folder.iterdir()), [])
        (self.folder / archive_name(2)).write_bytes(b"mismatch")
        with self.assertRaisesRegex(ValueError, "conflicting"):
            materialize(self.folder, {2: self.raw}, write=False)

    def test_repeat_and_verify(self):
        self.assertEqual(materialize(self.folder, {2: self.raw}), [2])
        self.assertEqual(materialize(self.folder, {2: self.raw}), [])
        self.assertEqual(json.loads((self.folder / archive_name(2)).read_bytes())["version"], "測試")
