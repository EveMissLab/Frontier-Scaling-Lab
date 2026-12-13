import copy
import itertools
import unittest
from collections import Counter
from unittest.mock import patch
from fsl_rai_gse import claim_relations as p
from fsl_rai_gse.experiment import digest


class TestClaimRelations(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = p.report()
        cls.cases = cls.data['cases']

    def pairs(self,k):
        return self.cases[k]['certificate']['pairs']

    def test_counts(self):
        pairs = [a for k in self.cases for a in self.pairs(k)]
        self.assertEqual(len(pairs),17)
        self.assertEqual(sum(sum(map(len,a['cells'].values())) for a in pairs),55)
        self.assertEqual(Counter(a['summary'][d] for a in pairs for d in ('forward','reverse')),{'refuted':18,'supported':7,'empty_family':6,'vacuous':3})
        self.assertEqual(Counter(a['summary']['equivalence'] for a in pairs),{'refuted':10,'supported':3,'empty_family':3,'empty_domains':1})

    def test_joint_not_implication(self):
        for a in self.pairs('joint_witness'):
            self.assertEqual(a['summary'],{'forward':'refuted','reverse':'refuted','equivalence':'refuted','joint_possible':True})
            self.assertEqual([len(a['cells'][k]) for k in p.CELLS],[2,1,1,1])

    def test_strict_implication(self):
        a = self.pairs('threshold_chain')[0]
        self.assertEqual(a['pair'],['three','two'])
        self.assertEqual([len(a['cells'][k]) for k in p.CELLS],[1,3,0,1])
        self.assertEqual((a['summary']['forward'],a['summary']['reverse']),('supported','refuted'))

    def test_vacuous_direction(self):
        a = self.pairs('impossible_literal')[0]
        self.assertEqual((a['summary']['forward'],a['summary']['reverse']),('refuted','vacuous'))

    def test_empty_domains_not_empty_family(self):
        a = self.pairs('empty_domains')[0]
        self.assertEqual(a['summary'],{'forward':'vacuous','reverse':'vacuous','equivalence':'empty_domains','joint_possible':False})
        for a in self.pairs('empty_family'):
            self.assertEqual(a['summary']['equivalence'],'empty_family')
            self.assertIsNone(a['summary']['joint_possible'])

    def test_equivalence_supported(self):
        for a in self.pairs('universal'):
            self.assertEqual(a['summary']['equivalence'],'supported')
        c = p.fixtures()['pairwise_trap']
        c = dict(c,claims={'X':{'kind':'same','pair':['A','B']},'Y':{'kind':'disjoint_supports','node':'E'}},expected={'X':True,'Y':False})
        a = p.analyze(c)['pairs'][0]
        self.assertEqual(a['summary']['equivalence'],'supported')
        self.assertTrue(a['cells']['00'])
        self.assertTrue(a['cells']['11'])

    def test_complementary(self):
        a = self.pairs('complementary')[0]
        self.assertFalse(a['cells']['00'] or a['cells']['11'])
        self.assertEqual(a['summary']['forward'],'refuted')
        self.assertEqual(a['summary']['reverse'],'refuted')

    def test_all_truth_cell_patterns(self):
        for bits in itertools.product((False,True),repeat=4):
            cells = {k:[i] if b else [] for i,(k,b) in enumerate(zip(p.CELLS,bits))}
            s = p.summarize(cells)
            if not any(bits):
                self.assertEqual(s['forward'],'empty_family')
                continue
            self.assertEqual(s['forward']!='refuted',not bits[2])
            self.assertEqual(s['reverse']!='refuted',not bits[1])
            self.assertEqual(s['equivalence']!='refuted',not(bits[1] or bits[2]))
            self.assertEqual(s['joint_possible'],bits[3])

    def test_complete_cells(self):
        for v in self.cases.values():
            c = v['certificate']
            for a in c['pairs']:
                self.assertEqual(sorted(i for v in a['cells'].values() for i in v),list(range(len(c['joint']['groups']))))
                x,y = (set(c['joint']['domains'][k]) for k in a['pair'])
                self.assertEqual(a['summary']['forward']=='refuted',not x <= y)

    def test_no_generators(self):
        with patch('fsl_rai_gse.claim_relations.derive',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.joint_claims.analyze',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.source_identity.analyze',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.fiber.analyze',side_effect=RuntimeError('disabled')):
            self.assertTrue(p.verify(self.data))

    def test_forged_verdict(self):
        v = self.cases['threshold_chain']
        r = copy.deepcopy(v['certificate'])
        r['pairs'][0]['summary']['reverse'] = 'supported'
        self.assertFalse(p.check(v['contract'],r))

    def test_missing_pair_or_witness(self):
        v = self.cases['joint_witness']
        r = copy.deepcopy(v['certificate'])
        r['pairs'].pop()
        self.assertFalse(p.check(v['contract'],r))
        r = copy.deepcopy(v['certificate'])
        r['pairs'][0]['cells']['10'].pop()
        self.assertFalse(p.check(v['contract'],r))

    def test_forged_domain(self):
        v = self.cases['joint_witness']
        r = copy.deepcopy(v['certificate'])
        r['joint']['domains']['X'] = []
        self.assertFalse(p.check(v['contract'],r))

    def test_invalid_signed_contract(self):
        c = p.fixtures()['threshold_chain']
        with self.assertRaises(ValueError):
            p.analyze(dict(c,expected={'two':1,'three':True}))

    def test_anchor_and_substitution(self):
        self.assertTrue(p.verify(self.data,self.data['body_sha256']))
        with self.assertRaises(ValueError):
            p.verify(self.data,'0'*64)
        r = copy.deepcopy(self.data)
        r['cases']['threshold_chain']['contract']['expected']['two'] = False
        r['body_sha256'] = digest({k:v for k,v in r.items() if k!='body_sha256'})
        with self.assertRaises(ValueError):
            p.verify(r)


if __name__ == '__main__':
    unittest.main()
