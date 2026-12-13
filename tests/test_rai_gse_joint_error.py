import copy
import unittest
from fractions import Fraction as F
from unittest.mock import patch
from fsl_rai_gse.joint_error import analyze, check, fixtures, report, specification, verify
from fsl_rai_gse.experiment import digest


class TestJointError(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = report()
        cls.cases = cls.data['cases']

    def metrics(self, k):
        return self.cases[k]['certificate']['metrics']

    def test_exact_ranges(self):
        expected = {
            'box_only': (['0','1/2'], ['0','1/2']),
            'common_shift': (['0','1/2'], ['1/4','1/4']),
            'partial_common': (['0','1/2'], ['3/16','5/16']),
            'opposite_shift': (['0','1/2'], ['0','1/2']),
            'common_level': (['7/32','9/32'], ['7/32','9/32']),
            'opposite_sum': (['1/2','5/8'], ['9/16','9/16']),
            'rescaled_common': (['0','1/2'], ['1/4','1/4']),
            'repeated_bias': (['3/8','5/8'], ['3/8','5/8']),
            'joint_inconsistent': (['1/4','1/2'], None),
            'box_inconsistent': (None, None),
        }
        for k, (b,j) in expected.items():
            m = self.metrics(k)
            self.assertEqual((m['box_range'],m['joint_range']), (b,j))

    def test_status_counts(self):
        from collections import Counter
        self.assertEqual(Counter(self.metrics(k)['relation'] for k in self.cases),
                         {'equal_target_range':4, 'strictly_narrower':4,
                          'joint_inconsistent':1, 'both_inconsistent':1})

    def test_common_diff_constraint(self):
        t, box, joint = specification(fixtures()['common_shift'])
        self.assertEqual(joint[-1], ([F(0), F(-1,4), F(0)], F(-1,16), F(-1,16)))
        self.assertEqual(joint[:-1], box)

    def test_partial_relaxation(self):
        c = fixtures()['common_shift']
        for d in (F(0),F(1,128),F(1,64),F(1,32),F(1,16)):
            m = analyze(dict(c,joint=[[[1,-1],str(-d),str(d)]]))['metrics']
            self.assertEqual(list(map(F,m['joint_range'])), [F(1,4)-4*d,F(1,4)+4*d])

    def test_opposite_target_dependence(self):
        self.assertEqual(self.metrics('opposite_shift')['joint_width'],'1/2')
        self.assertEqual(self.metrics('opposite_sum')['joint_width'],'0')

    def test_scaled_units(self):
        self.assertEqual(self.metrics('common_shift'),self.metrics('rescaled_common'))

    def test_repeated_common_bias(self):
        c = fixtures()['repeated_bias']
        self.assertEqual(analyze(dict(c,rows=c['rows'][:1],centers=c['centers'][:1],errors=c['errors'][:1],joint=[]))['metrics'],
                         self.metrics('repeated_bias'))

    def test_inconsistent_cases(self):
        self.assertEqual(self.cases['joint_inconsistent']['certificate']['joint']['status'],'inconsistent')
        self.assertEqual(self.cases['box_inconsistent']['certificate']['box']['status'],'inconsistent')

    def test_all_certificates(self):
        for v in self.cases.values():
            self.assertTrue(check(v['contract'],v['certificate']))

    def test_solver_disabled(self):
        with patch('fsl_rai_gse.fiber.analyze', side_effect=RuntimeError('disabled')):
            self.assertTrue(verify(self.data))

    def test_tampered_metric(self):
        v = self.cases['common_shift']
        c = copy.deepcopy(v['certificate'])
        c['metrics']['joint_width'] = '1/2'
        self.assertFalse(check(v['contract'],c))

    def test_tampered_endpoint(self):
        v = self.cases['common_shift']
        c = copy.deepcopy(v['certificate'])
        c['joint']['upper']['value'] = '1/2'
        self.assertFalse(check(v['contract'],c))

    def test_tampered_farkas(self):
        v = self.cases['joint_inconsistent']
        c = copy.deepcopy(v['certificate'])
        c['joint']['dual'] = ['0']*len(c['joint']['dual'])
        self.assertFalse(check(v['contract'],c))

    def test_bad_contracts(self):
        c = fixtures()['common_shift']
        for bad in (dict(c,errors=['-1','0']),dict(c,errors=[0.1,0]),dict(c,centers=[]),
                    dict(c,joint=[[[1],0,0]]),dict(c,joint=[[[1,-1],1,0]]),
                    dict(c,joint=c['joint']*7),dict(c,rows=[[1,0,0]])):
            with self.assertRaises(ValueError):
                specification(bad)

    def test_contract_substitution(self):
        v = copy.deepcopy(self.data)
        v['cases']['common_shift']['contract']['joint'] = []
        v['body_sha256'] = digest({k:x for k,x in v.items() if k!='body_sha256'})
        with self.assertRaises(ValueError):
            verify(v)

    def test_anchor_and_missing_case(self):
        self.assertTrue(verify(self.data,self.data['body_sha256']))
        with self.assertRaises(ValueError):
            verify(self.data,'0'*64)
        v = copy.deepcopy(self.data)
        del v['cases']['box_inconsistent']
        v['body_sha256'] = digest({k:x for k,x in v.items() if k!='body_sha256'})
        with self.assertRaises(ValueError):
            verify(v)


if __name__ == '__main__':
    unittest.main()
