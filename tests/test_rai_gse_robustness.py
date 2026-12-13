import copy
import unittest
from fractions import Fraction as F
from unittest.mock import patch
from fsl_rai_gse.robustness import analyze, check, fixtures, report, verify, specification
from fsl_rai_gse.experiment import digest


class TestRobustness(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = report()
        cls.cases = cls.data['cases']

    def cert(self, name):
        return self.cases[name]['certificate']

    def test_exact_ranges(self):
        expected = {'well': ['15/64','17/64'], 'moderate': ['3/16','5/16'], 'near': ['0','1/2'],
                    'very_near': ['0','97/128'], 'singular': ['0','97/128'], 'exact_near': ['1/4','1/4'],
                    'asymmetric': ['1/8','3/8'], 'rescaled': ['0','1/2'], 'singular_visible': ['31/128','33/128']}
        for k, v in expected.items():
            self.assertEqual(self.cert(k)['metrics']['range'], v)

    def test_rank_not_robustness(self):
        for k, gain in [('well','2'), ('moderate','8'), ('near','32'), ('very_near','128')]:
            r = self.cert(k)
            self.assertEqual(r['rank_proof']['rank'], 3)
            self.assertEqual(r['metrics']['coefficient_l1'], gain)
        self.assertEqual(self.cert('singular')['rank_proof']['rank'], 2)

    def test_singular_visible_target(self):
        r = self.cert('singular_visible')
        self.assertEqual(r['rank_proof']['rank'], 2)
        self.assertEqual(r['identification']['status'], 'identified')
        self.assertEqual(r['metrics']['linear_error_bound'], '1/128')
        self.assertIsNone(self.cert('singular')['metrics']['linear_error_bound'])

    def test_exact_noise_control(self):
        r = self.cert('exact_near')['metrics']
        self.assertEqual((r['coefficient_l1'],r['linear_error_bound'],r['width']), ('128','0','0'))

    def test_scaled_units(self):
        a,b = (self.cert(k)['metrics'] for k in ('near','rescaled'))
        self.assertNotEqual(a['coefficient_l1'], b['coefficient_l1'])
        for k in ('range','linear_error_bound','minimax_absolute_error'):
            self.assertEqual(a[k],b[k])

    def test_asymmetric_noise(self):
        self.assertEqual(self.cert('asymmetric')['metrics']['linear_error_bound'], '1/8')

    def test_minimax_endpoints(self):
        for case in self.cases.values():
            m = case['certificate']['metrics']
            lo,hi = map(F,m['range'])
            midpoint = F(m['minimax_estimate'])
            radius = F(m['minimax_absolute_error'])
            self.assertEqual(midpoint-lo, radius)
            self.assertEqual(hi-midpoint, radius)
            for guess in (lo-1, lo, midpoint, hi, hi+1):
                self.assertGreaterEqual(max(abs(guess-lo),abs(guess-hi)), radius)

    def test_linear_bound_and_saturation(self):
        for k in ('well','moderate','near','asymmetric','rescaled','singular_visible'):
            m = self.cert(k)['metrics']
            self.assertEqual(F(m['width']), 2*F(m['linear_error_bound']))
        m = self.cert('very_near')['metrics']
        self.assertLess(F(m['width']), 2*F(m['linear_error_bound']))

    def test_error_monotonicity(self):
        c = fixtures()['near']
        prev = None
        for e in ('0','1/256','1/128','1/64'):
            r = analyze(dict(c, errors=[e,e]))['metrics']
            lo,hi = map(F,r['range'])
            if prev is not None:
                self.assertLessEqual(lo,prev[0])
                self.assertGreaterEqual(hi,prev[1])
            prev = (lo,hi)

    def test_all_direct_certificates(self):
        for case in self.cases.values():
            self.assertTrue(check(case['contract'],case['certificate']))

    def test_generators_disabled(self):
        with patch('fsl_rai_gse.fiber.analyze',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.identifiability.certificate',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.compression.rank_proof',side_effect=RuntimeError('disabled')):
            self.assertTrue(verify(self.data))

    def test_tampered_metrics(self):
        case = self.cases['near']
        for k,v in [('width','0'),('linear_error_bound','0'),('range',['1/4','1/4']),('minimax_absolute_error','0')]:
            c = copy.deepcopy(case['certificate'])
            c['metrics'][k] = v
            self.assertFalse(check(case['contract'],c))

    def test_tampered_rank(self):
        case = self.cases['singular']
        c = copy.deepcopy(case['certificate'])
        c['rank_proof']['rank'] = 3
        self.assertFalse(check(case['contract'],c))

    def test_tampered_identification(self):
        case = self.cases['near']
        c = copy.deepcopy(case['certificate'])
        c['identification']['coefficients']['1'] = '0'
        self.assertFalse(check(case['contract'],c))

    def test_noncanonical_coefficient_key(self):
        case = self.cases['near']
        c = copy.deepcopy(case['certificate'])
        coeff = c['identification']['coefficients']
        coeff['01'] = coeff.pop('1')
        self.assertFalse(check(case['contract'],c))

    def test_tampered_endpoint(self):
        case = self.cases['near']
        c = copy.deepcopy(case['certificate'])
        c['bounds']['lower']['value'] = '1/4'
        self.assertFalse(check(case['contract'],c))

    def test_invalid_contract(self):
        c = fixtures()['near']
        for bad in (dict(c, errors=['-1','0']),dict(c, reference=[1,1,1]),dict(c,rows=[[1,0,0]]),dict(c,target=[1]),dict(c,errors=[0.1,0])):
            with self.assertRaises(ValueError):
                specification(bad)

    def test_report_anchor_and_contract(self):
        self.assertTrue(verify(self.data,self.data['body_sha256']))
        with self.assertRaises(ValueError):
            verify(self.data,'0'*64)
        r = copy.deepcopy(self.data)
        r['cases']['near']['contract']['errors'] = ['0','0']
        r['body_sha256'] = digest({k:v for k,v in r.items() if k != 'body_sha256'})
        with self.assertRaises(ValueError):
            verify(r)


if __name__ == '__main__':
    unittest.main()
