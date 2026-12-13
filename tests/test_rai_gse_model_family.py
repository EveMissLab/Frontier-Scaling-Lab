import copy
import unittest
from unittest.mock import patch
from fsl_rai_gse.model_family import analyze, check, fixtures, report, specification, verify
from fsl_rai_gse.experiment import digest


class TestModelFamily(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = report()
        cls.cases = cls.data['cases']

    def m(self, name):
        return self.cases[name]['certificate']['metrics']

    def test_disjoint_and_gap(self):
        m = self.m('disjoint')
        self.assertEqual(m['union'], [['0','1/8'],['3/8','1/2']])
        self.assertEqual(m['envelope'], ['0','1/2'])
        self.assertEqual(m['gaps'], [['1/8','3/8']])
        self.assertIsNone(m['shared_target'])

    def test_overlap_and_touch(self):
        for name, shared in [('overlap',['1/8','3/8']),('touching',['1/4','1/4'])]:
            m = self.m(name)
            self.assertEqual(m['union'], [['0','1/2']])
            self.assertEqual(m['gaps'], [])
            self.assertEqual(m['shared_target'], shared)
            self.assertEqual(m['shared_world_target'], shared)

    def test_shared_values_not_shared_worlds(self):
        for name, shared in [('same_target_disjoint_worlds',['0','1/2']),('same_point_disjoint_worlds',['1/4','1/4'])]:
            m = self.m(name)
            self.assertEqual(m['shared_target'], shared)
            self.assertIsNone(m['shared_world_target'])
            self.assertEqual(self.cases[name]['certificate']['common']['status'], 'inconsistent')

    def test_one_inconsistent(self):
        m = self.m('one_empty')
        self.assertEqual(m['excluded_inconsistent'], ['impossible'])
        self.assertEqual(m['union'], [['0','1/8']])
        self.assertEqual(m['shared_world_target'], ['0','1/8'])

    def test_all_inconsistent_no_vacuity(self):
        m = self.m('all_empty')
        self.assertEqual(m['union'], [])
        self.assertIsNone(m['envelope'])
        self.assertIsNone(m['shared_target'])
        self.assertIsNone(self.cases['all_empty']['certificate']['common'])

    def test_box_fallback_explicit_only(self):
        m = self.m('fallback_box')
        self.assertEqual(m['union'], [m['box']])
        self.assertEqual(m['gaps'], [])
        self.assertNotEqual(self.m('disjoint')['union'], [m['box']])

    def test_conditional_exact_not_family_exact(self):
        m = self.m('common_or_opposite')
        self.assertEqual(m['alternatives']['common'], ['1/4','1/4'])
        self.assertEqual(m['union'], [['0','1/2']])
        self.assertEqual(m['shared_target'], ['1/4','1/4'])

    def test_order_invariance(self):
        c = fixtures()['disjoint']
        rev = dict(c, alternatives=dict(reversed(list(c['alternatives'].items()))))
        self.assertEqual(analyze(c), analyze(rev))

    def test_add_alternative_monotonicity(self):
        c = fixtures()['disjoint']
        one = dict(c, alternatives={'low':c['alternatives']['low']})
        self.assertEqual(analyze(one)['metrics']['union'], [['0','1/8']])
        self.assertEqual(analyze(c)['metrics']['union'][0], ['0','1/8'])

    def test_all_direct_checks(self):
        for v in self.cases.values():
            self.assertTrue(check(v['contract'], v['certificate']))

    def test_solver_disabled(self):
        with patch('fsl_rai_gse.fiber.analyze', side_effect=RuntimeError('disabled')):
            self.assertTrue(verify(self.data))

    def test_forged_union_or_consensus(self):
        v = self.cases['disjoint']
        for key, fake in [('union',[['0','1/2']]),('shared_target',['1/8','3/8']),('gaps',[])]:
            c = copy.deepcopy(v['certificate'])
            c['metrics'][key] = fake
            self.assertFalse(check(v['contract'], c))

    def test_missing_branch(self):
        v = self.cases['disjoint']
        c = copy.deepcopy(v['certificate'])
        del c['models']['high']
        self.assertFalse(check(v['contract'], c))

    def test_forged_common_world(self):
        v = self.cases['same_point_disjoint_worlds']
        c = copy.deepcopy(v['certificate'])
        c['common'] = c['models']['left']
        self.assertFalse(check(v['contract'], c))

    def test_bad_contract(self):
        c = fixtures()['disjoint']
        for bad in [dict(c,alternatives={}),dict(c,alternatives={'':[]}),dict(c,alternatives={'x':[[[1],0,0]]}),
                    dict(c,alternatives={'x':c['alternatives']['low']*4,'y':c['alternatives']['high']*4})]:
            with self.assertRaises(ValueError):
                specification(bad)

    def test_contract_substitution_and_anchor(self):
        self.assertTrue(verify(self.data,self.data['body_sha256']))
        with self.assertRaises(ValueError):
            verify(self.data,'0'*64)
        r = copy.deepcopy(self.data)
        r['cases']['disjoint']['contract']['alternatives']['low'] = []
        r['body_sha256'] = digest({k:v for k,v in r.items() if k!='body_sha256'})
        with self.assertRaises(ValueError):
            verify(r)


if __name__ == '__main__':
    unittest.main()
