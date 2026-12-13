import copy
import itertools
import unittest
from collections import Counter
from unittest.mock import patch
from fsl_rai_gse import premise_audit as p
from fsl_rai_gse.experiment import digest


class TestPremiseAudit(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = p.report()
        cls.cases = cls.data['cases']

    def cert(self,k):
        return self.cases[k]['certificate']

    def test_counts(self):
        certs = [v['certificate'] for v in self.cases.values()]
        rows = [r for c in certs for r in c['subsets']]
        self.assertEqual((len(certs),len(rows)),(11,52))
        self.assertEqual(Counter(r['status'] for r in rows),{'refuted':26,'supported':18,'vacuous':4,'empty_family':4})
        self.assertEqual((sum(len(r['support']) for r in rows),sum(len(r['counterexamples']) for r in rows)),(56,45))
        self.assertEqual(Counter(c['summary']['full_status'] for c in certs),{'supported':5,'refuted':2,'vacuous':3,'empty_family':1})

    def test_joint_necessity(self):
        s = self.cert('joint_support')['summary']
        self.assertEqual(s['necessary'],['X','Y'])
        self.assertEqual(s['minimal_supported_sets'],[['X','Y']])
        self.assertEqual(s['individually_redundant'],[])

    def test_individual_redundancy(self):
        s = self.cert('redundant_control')['summary']
        self.assertEqual(s['necessary'],['three'])
        self.assertEqual(s['individually_redundant'],['two'])
        self.assertEqual(s['minimal_supported_sets'],[['three']])

    def test_simultaneous_removal_trap(self):
        s = self.cert('duplicate_threshold')['summary']
        self.assertEqual(s['necessary'],[])
        self.assertEqual(s['individually_redundant'],['A','B'])
        self.assertEqual(s['minimal_supported_sets'],[['A'],['B']])
        self.assertEqual(s['remove_all_redundant_status'],'refuted')

    def test_shared_necessary(self):
        s = self.cert('shared_necessary')['summary']
        self.assertEqual(s['necessary'],['X'])
        self.assertEqual(s['individually_redundant'],['Y','Y2'])
        self.assertEqual(s['minimal_supported_sets'],[['X','Y'],['X','Y2']])
        self.assertEqual(s['remove_all_redundant_status'],'refuted')

    def test_universal_empty_premise(self):
        c = self.cert('universal_control')
        self.assertEqual(c['subsets'][0]['ids'],[])
        self.assertEqual(c['subsets'][0]['status'],'supported')
        self.assertEqual(c['summary']['minimal_supported_sets'],[[]])
        self.assertEqual(c['summary']['necessary'],[])

    def test_no_necessity_without_supported_full(self):
        for k in ('joint_counterexample','opposed_premises','pairwise_trap','joint_mixed','impossible_premise','empty_family'):
            s = self.cert(k)['summary']
            self.assertNotEqual(s['full_status'],'supported')
            self.assertTrue(all(v is None for k,v in s.items() if k!='full_status'))

    def test_crosscheck_p27(self):
        for k,c in p.cc.fixtures().items():
            old = p.cc.analyze(c)
            rows = {tuple(r['ids']):r for r in self.cert(k)['subsets']}
            self.assertTrue(all(rows[tuple(r['ids'])]==r for r in old['queries']))

    def test_all_256_truth_tables(self):
        # A table is any subset of the eight possible three-bit valuations.
        valuations = list(itertools.product((False,True),repeat=3))
        for mask in range(256):
            worlds = [v for i,v in enumerate(valuations) if mask>>i&1]
            rows = []
            for s in p.ex.subsets(['A','B']):
                a = [i for i,w in enumerate(worlds) if all(w['AB'.index(k)] for k in s)]
                yes = [i for i in a if worlds[i][2]]
                no = [i for i in a if not worlds[i][2]]
                rows.append(p.cc.row(sorted(s),yes,no,len(worlds)))
            summary = p.summarize(['A','B'],rows)
            if rows[-1]['status'] != 'supported':
                self.assertIsNone(summary['necessary'])
                continue
            supported = [set(r['ids']) for r in rows if r['status']=='supported']
            self.assertEqual(set(summary['necessary']),set.intersection(*supported))
            minimal = [s for s in supported if not any(t<s for t in supported)]
            self.assertEqual(summary['minimal_supported_sets'],p.ex.ordered(minimal))
            self.assertEqual(summary['remove_all_redundant_status'], 'supported' if set(summary['necessary']) in supported else 'refuted')

    def test_no_generators(self):
        with patch('fsl_rai_gse.joint_claims.analyze',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.source_identity.analyze',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.source_identity.partitions',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.fiber.analyze',side_effect=RuntimeError('disabled')):
            self.assertTrue(p.verify(self.data))

    def test_tampered_summary(self):
        v = self.cases['shared_necessary']
        for k,value in [('necessary',[]),('minimal_supported_sets',[['X']]),('individually_redundant',[]),('remove_all_redundant_status','supported')]:
            r = copy.deepcopy(v['certificate'])
            r['summary'][k] = value
            self.assertFalse(p.check(v['contract'],r))

    def test_missing_subset_or_witness(self):
        v = self.cases['joint_support']
        r = copy.deepcopy(v['certificate'])
        r['subsets'].pop(0)
        self.assertFalse(p.check(v['contract'],r))
        r = copy.deepcopy(v['certificate'])
        r['subsets'][-1]['support'].clear()
        self.assertFalse(p.check(v['contract'],r))

    def test_tampered_joint(self):
        v = self.cases['duplicate_threshold']
        r = copy.deepcopy(v['certificate'])
        r['joint']['domains']['A'] = []
        self.assertFalse(p.check(v['contract'],r))

    def test_invalid_contract(self):
        c = p.fixtures()['joint_support']
        for premises in (['X'],['Y','X'],['X','Z'],['X','X']):
            with self.assertRaises(ValueError):
                p.analyze(dict(c,premises=premises))

    def test_anchor_and_substitution(self):
        self.assertTrue(p.verify(self.data,self.data['body_sha256']))
        with self.assertRaises(ValueError):
            p.verify(self.data,'0'*64)
        r = copy.deepcopy(self.data)
        r['cases']['joint_support']['contract']['signed']['expected']['Z'] = False
        r['body_sha256'] = digest({k:v for k,v in r.items() if k!='body_sha256'})
        with self.assertRaises(ValueError):
            p.verify(r)


if __name__ == '__main__':
    unittest.main()
