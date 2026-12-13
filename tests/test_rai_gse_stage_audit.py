import copy
import json
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from fsl_rai_gse import stage_audit as p
from fsl_rai_gse.experiment import digest


class TestStageAudit(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root = Path(__file__).resolve().parents[1]
        cls.data = p.report(cls.root)
        cls.changes = cls.data['premise_transitions']

    def test_all_archives(self):
        a = self.data['archives']
        self.assertEqual([x['phase'] for x in a],[f'P{i:02}' for i in range(30)])
        self.assertEqual(sum(x['summary_bound'] for x in a),26)
        self.assertEqual([x['mode'] for x in a],['fixture_replay']*8+['direct_certificate']*22)

    def test_unbound_legacy(self):
        self.assertEqual([a['phase'] for a in self.data['archives'] if not a['summary_bound']],['P00','P01','P04','P05'])

    def test_legacy_replay_is_readonly(self):
        path = self.root/'validation'/'RAI_GSE_P00.json'
        original = path.read_bytes()
        self.assertEqual(p.archive(self.root,1)[0]['mode'],'fixture_replay')
        self.assertEqual(path.read_bytes(),original)

    def test_direct_certificate_without_generator(self):
        with patch('fsl_rai_gse.premise_history.analyze',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.fiber.analyze',side_effect=RuntimeError('disabled')):
            self.assertEqual(p.archive(self.root,29)[0]['mode'],'direct_certificate')

    def test_summary_hash_rejection(self):
        with tempfile.TemporaryDirectory() as d:
            folder = Path(d)/'validation'
            folder.mkdir()
            for n in ('RAI_GSE_P29_full.json','RAI_GSE_P29_summary.json'):
                shutil.copyfile(self.root/'validation'/n,folder/n)
            f = folder/'RAI_GSE_P29_full.json'
            f.write_bytes(f.read_bytes()+b' ')
            with self.assertRaises(ValueError):
                p.archive(d,29)

    def test_body_anchor_rejection(self):
        with tempfile.TemporaryDirectory() as d:
            folder = Path(d)/'validation'
            folder.mkdir()
            for n in ('RAI_GSE_P29_full.json','RAI_GSE_P29_summary.json'):
                shutil.copyfile(self.root/'validation'/n,folder/n)
            f = folder/'RAI_GSE_P29_summary.json'
            s = json.loads(f.read_text())
            s['body_sha256'] = '0'*64
            f.write_text(json.dumps(s))
            with self.assertRaises(ValueError):
                p.archive(d,29)

    def test_counts(self):
        t = [x for v in self.changes.values() for x in v]
        self.assertEqual((len(t),sum(x['entered'] is not None for x in t)),(18,7))
        self.assertEqual(sum(len(x[d] or []) for x in t for d in ('entered','exited')),14)

    def test_necessity_return(self):
        s = self.changes['necessity_returns']
        self.assertEqual(s[0]['entered'],[{'ids':['Y'],'other_version_reason':'counterexamples','counterexamples':[1],'smaller_sets':[]}])
        self.assertEqual(s[0]['exited'],[{'ids':['X','Y'],'other_version_reason':'nonminimal','counterexamples':[],'smaller_sets':[['Y']]}])
        self.assertEqual(s[-1]['entered'],s[0]['exited'])
        self.assertEqual(s[-1]['exited'],s[0]['entered'])

    def test_nonapplicable_not_empty(self):
        self.assertTrue(all(x['entered'] is None and x['exited'] is None for x in self.changes['fixed_empty']))
        self.assertEqual(self.changes['necessity_returns'][1]['entered'],[])

    def test_empty_premise(self):
        x = self.changes['redundancy_switch'][-1]
        self.assertEqual(x['exited'][0]['ids'],[])
        self.assertEqual(x['entered'][0]['smaller_sets'],[[]])

    def test_verify_and_tamper(self):
        self.assertTrue(p.verify(self.data,self.root,self.data['body_sha256']))
        r = copy.deepcopy(self.data)
        r['premise_transitions']['necessity_returns'][0]['entered'][0]['counterexamples'] = []
        r['body_sha256'] = digest({k:v for k,v in r.items() if k!='body_sha256'})
        with self.assertRaises(ValueError):
            p.verify(r,self.root)

    def test_external_anchor(self):
        with self.assertRaises(ValueError):
            p.verify(self.data,self.root,'0'*64)


if __name__ == '__main__':
    unittest.main()
