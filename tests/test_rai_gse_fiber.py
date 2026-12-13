import copy
import itertools
import unittest
from fractions import Fraction as F
from fsl_rai_gse.fiber import analyze, cases, check_certificate, report, verify


class TestFiber(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = report()
        cls.contracts = {name: (t, obs) for name, t, obs in cases()}

    def test_exact_bounds(self):
        expected = {'balanced_marginals': ('0', '1'), 'boundary_point': ('1', '1'),
                    'bounded_error': ('1/2', '1'), 'joint_interval': ('3/8', '5/8'),
                    'constant_target': ('2', '2'), 'no_observation': ('0', '1'),
                    'relaxed_boundary': ('3/4', '1')}
        for name, (lo, hi) in expected.items():
            c = self.data['cases'][name]['certificate']
            self.assertEqual((c['lower']['value'], c['upper']['value']), (lo, hi))
            self.assertEqual(c['status'], 'point' if lo == hi else 'interval')

    def test_all_certificates(self):
        for name, case in self.data['cases'].items():
            self.assertTrue(check_certificate(*self.contracts[name], case['certificate']))

    def test_inconsistent(self):
        c = self.data['cases']['incompatible']['certificate']
        self.assertEqual(c['status'], 'inconsistent')
        self.assertTrue(check_certificate(*self.contracts['incompatible'], c))

    def test_two_state_intervals(self):
        grid = [F(i, 4) for i in range(5)]
        for lo, hi in itertools.combinations_with_replacement(grid, 2):
            c = analyze([0, 1], [([0, 1], lo, hi)])
            self.assertEqual((F(c['lower']['value']), F(c['upper']['value'])), (lo, hi))

    def test_relaxation_monotonicity(self):
        t = [0, 1, 1, 0]
        x, y = [0, 1, 0, 1], [0, 0, 1, 1]
        previous = F(1)
        for e in (F(0), F(1, 8), F(1, 4), F(1, 2)):
            c = analyze(t, [(x, 0, e), (y, 1-e, 1)])
            self.assertEqual(F(c['lower']['value']), 1-2*e)
            self.assertLessEqual(F(c['lower']['value']), previous)
            self.assertEqual(F(c['upper']['value']), 1)
            previous = F(c['lower']['value'])

    def test_negative_target(self):
        c = analyze([-3, 1], [([0, 1], '1/4', '1/2')])
        self.assertEqual((c['lower']['value'], c['upper']['value']), ('-2', '-1'))

    def test_redundant_constraints(self):
        r = ([0, 1], '1/4', '1/2')
        a, b = analyze([0, 1], [r]), analyze([0, 1], [r, r])
        self.assertEqual([a[k]['value'] for k in ('lower', 'upper')],
                         [b[k]['value'] for k in ('lower', 'upper')])

    def test_zero_row_inconsistent(self):
        c = analyze([0, 1], [([0, 0], 1, 2)])
        self.assertEqual(c['status'], 'inconsistent')

    def test_lower_dimensional_fiber(self):
        c = analyze([0, 1, 3], [([1, 0, 0], 0, 0)])
        self.assertEqual((c['lower']['value'], c['upper']['value']), ('1', '3'))

    def test_tamper_primal(self):
        name = 'bounded_error'
        c = copy.deepcopy(self.data['cases'][name]['certificate'])
        c['lower']['p'] = ['1', '0', '0', '0']
        self.assertFalse(check_certificate(*self.contracts[name], c))

    def test_tamper_dual(self):
        name = 'bounded_error'
        c = copy.deepcopy(self.data['cases'][name]['certificate'])
        c['lower']['dual'] = ['0'] * len(c['lower']['dual'])
        self.assertFalse(check_certificate(*self.contracts[name], c))

    def test_tamper_inconsistent(self):
        name = 'incompatible'
        c = copy.deepcopy(self.data['cases'][name]['certificate'])
        c['dual'] = ['0'] * len(c['dual'])
        self.assertFalse(check_certificate(*self.contracts[name], c))

    def test_tamper_status(self):
        name = 'bounded_error'
        c = copy.deepcopy(self.data['cases'][name]['certificate'])
        c['status'] = 'point'
        self.assertFalse(check_certificate(*self.contracts[name], c))

    def test_invalid_inputs(self):
        for t, o in [([1], []), ([0, 1.0], []), ([0, True], []),
                     ([0, 1], [([1], 0, 1)]), ([0, 1], [([0, 1], 1, 0)])]:
            with self.assertRaises(ValueError):
                analyze(t, o)

    def test_report_tamper(self):
        self.assertTrue(verify(self.data))
        with self.assertRaises(ValueError):
            verify(dict(self.data, body_sha256='0' * 64))


if __name__ == '__main__':
    unittest.main()
