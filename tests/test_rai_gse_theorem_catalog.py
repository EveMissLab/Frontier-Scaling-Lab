import copy
import shutil
import tempfile
import unittest
from collections import Counter
from pathlib import Path
from fsl_rai_gse import theorem_catalog as p


class TestTheoremCatalog(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root = Path(__file__).resolve().parents[1]
        cls.data = p.report(cls.root)
        cls.doc = cls.root/'docs/dcq_oriit'/p.CATALOG

    def test_coverage(self):
        self.assertEqual([e['phase'] for e in self.data['entries']],[f'P{i:02}' for i in range(31)])

    def test_types(self):
        self.assertEqual(Counter(e['kind'] for e in self.data['entries']),{'F':4,'D':27})
        self.assertFalse(self.data['proof_checker'])
        self.assertFalse(self.data['external_reproduction_verified'])

    def test_modes(self):
        self.assertEqual(Counter(e['report_mode'] for e in self.data['entries']),
                         {'fixture_replay':8,'direct_certificate':22,'stage_replay':1})

    def test_source_hashes(self):
        for e in self.data['entries']:
            self.assertEqual(e['source_sha256'],p.sha((self.root/e['source']).read_bytes()))

    def test_catalog_hash(self):
        self.assertEqual(self.data['catalog_sha256'],p.sha(self.doc.read_bytes()))

    def test_missing_entry(self):
        raw = self.doc.read_text(encoding='utf-8')
        raw = '\n'.join(x for x in raw.splitlines() if not x.startswith('| P05 |'))
        with self.assertRaises(ValueError):
            p.entries(raw)

    def test_bad_section(self):
        with tempfile.TemporaryDirectory() as d:
            folder = Path(d)/'docs/dcq_oriit'
            shutil.copytree(self.doc.parent,folder)
            doc = folder/p.CATALOG
            doc.write_text(doc.read_text(encoding='utf-8').replace('| P05 | D | 2,3 |','| P05 | D | 99 |'),encoding='utf-8')
            with self.assertRaises(ValueError):
                p.index(Path(d))

    def test_ambiguous_source(self):
        with tempfile.TemporaryDirectory() as d:
            folder = Path(d)/'docs/dcq_oriit'
            shutil.copytree(self.doc.parent,folder)
            (folder/'RAI_GSE_05_duplicate.md').write_text('duplicate',encoding='utf-8')
            with self.assertRaises(ValueError):
                p.index(Path(d))

    def test_tampered_report(self):
        x = copy.deepcopy(self.data)
        x['entries'][5]['source_sha256'] = '0'*64
        with self.assertRaises(ValueError):
            p.verify(x,self.root)

    def test_anchor(self):
        with self.assertRaises(ValueError):
            p.verify(self.data,self.root,'0'*64)
        self.assertTrue(p.verify(self.data,self.root,self.data['body_sha256']))


if __name__ == '__main__':
    unittest.main()
