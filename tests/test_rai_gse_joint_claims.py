import copy
import itertools
import unittest
from unittest.mock import patch
from fsl_rai_gse import joint_claims as p
from fsl_rai_gse.experiment import digest


class TestJointClaims(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = p.report()
        cls.cases = cls.data['cases']

    def cert(self,k):
        return self.cases[k]['certificate']

    def test_pairwise_trap(self):
        c = self.cert('pairwise_trap')
        self.assertEqual(c['summary']['minimal_incompatible'],[['X','Y','Z']])
        self.assertEqual(c['summary']['maximal_compatible'],[['X','Y'],['X','Z'],['Y','Z']])
        self.assertTrue(c['summary']['each_possible'])
        self.assertTrue(c['summary']['pairwise_possible'])
        self.assertFalse(c['summary']['joint_possible'])
        self.assertTrue(all(len(r['world_indices']) == 1 for r in c['subsets'] if len(r['ids']) == 2))

    def test_joint_witness(self):
        c = self.cert('joint_witness')
        self.assertEqual(c['summary']['status'],'mixed')
        self.assertEqual(c['groups'][c['subsets'][-1]['world_indices'][0]],[['A','B','P']])
        self.assertFalse(c['summary']['joint_universal'])

    def test_complementary(self):
        c = self.cert('complementary')
        self.assertEqual(c['summary']['minimal_incompatible'],[['X','not_X']])
        self.assertTrue(c['summary']['each_possible'])
        self.assertFalse(c['summary']['pairwise_possible'])
        self.assertEqual(sorted(c['domains']['X']+c['domains']['not_X']),list(range(5)))

    def test_impossible_literal(self):
        s = self.cert('impossible_literal')['summary']
        self.assertEqual(s['minimal_incompatible'],[['three']])
        self.assertFalse(s['each_possible'])

    def test_universal(self):
        s = self.cert('universal')['summary']
        self.assertEqual(s['status'],'all_true')
        self.assertTrue(s['joint_universal'])
        self.assertEqual(s['minimal_incompatible'],[])

    def test_empty_family(self):
        c = self.cert('empty_family')
        self.assertEqual(c['summary']['status'],'empty_identity_family')
        self.assertTrue(all(v is None for k,v in c['summary'].items() if k != 'status'))
        self.assertTrue(all(not r['world_indices'] for r in c['subsets']))

    def test_route_tradeoff(self):
        self.assertEqual(self.cert('route_tradeoff')['summary']['minimal_incompatible'],[['X','two']])

    def test_all_counts(self):
        cs = [v['certificate'] for v in self.cases.values()]
        self.assertEqual(sum(len(c['groups']) for c in cs),27)
        self.assertEqual(sum(len(c['domains']) for c in cs),18)
        self.assertEqual(sum(len(c['subsets']) for c in cs),44)
        self.assertEqual(sum(len(r['world_indices']) for c in cs for r in c['subsets']),68)

    def test_all_coverage(self):
        for v in self.cases.values():
            c = v['certificate']
            if not c['groups']:
                continue
            s = c['summary']
            for row in c['subsets']:
                ids = set(row['ids'])
                self.assertEqual(bool(row['world_indices']),any(ids <= set(m) for m in s['maximal_compatible']))
                self.assertEqual(not row['world_indices'],any(set(k) <= ids for k in s['minimal_incompatible']))

    def test_all_signed_triples(self):
        c = p.fixtures()['pairwise_trap']
        for values in itertools.product((False,True),repeat=3):
            r = p.analyze(dict(c,expected=dict(zip(('X','Y','Z'),values))))
            self.assertEqual(r['summary']['joint_possible'],sum(values)!=2)

    def test_no_generators(self):
        with patch('fsl_rai_gse.joint_claims.derive',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.source_identity.analyze',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.source_identity.partitions',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.fiber.analyze',side_effect=RuntimeError('disabled')):
            self.assertTrue(p.verify(self.data))

    def test_forged_joint_or_core(self):
        v = self.cases['pairwise_trap']
        for key,val in [('joint_possible',True),('minimal_incompatible',[]),('maximal_compatible',[['X','Y','Z']])]:
            r = copy.deepcopy(v['certificate'])
            r['summary'][key] = val
            self.assertFalse(p.check(v['contract'],r))

    def test_missing_subset_or_domain(self):
        v = self.cases['pairwise_trap']
        r = copy.deepcopy(v['certificate'])
        r['subsets'].pop()
        self.assertFalse(p.check(v['contract'],r))
        r = copy.deepcopy(v['certificate'])
        r['domains']['X'].pop()
        self.assertFalse(p.check(v['contract'],r))

    def test_forged_world_index(self):
        v = self.cases['pairwise_trap']
        r = copy.deepcopy(v['certificate'])
        r['subsets'][-1]['world_indices'] = [0]
        self.assertFalse(p.check(v['contract'],r))

    def test_invalid_contract(self):
        c = p.fixtures()['pairwise_trap']
        for expected in ({'X':True},{'X':1,'Y':True,'Z':False},{'X':True,'Y':True,'Z':None}):
            with self.assertRaises(ValueError):
                p.specification(dict(c,expected=expected))

    def test_anchor_and_substitution(self):
        self.assertTrue(p.verify(self.data,self.data['body_sha256']))
        with self.assertRaises(ValueError):
            p.verify(self.data,'0'*64)
        r = copy.deepcopy(self.data)
        r['cases']['pairwise_trap']['contract']['expected']['Z'] = True
        r['body_sha256'] = digest({k:v for k,v in r.items() if k!='body_sha256'})
        with self.assertRaises(ValueError):
            p.verify(r)


if __name__ == '__main__':
    unittest.main()
