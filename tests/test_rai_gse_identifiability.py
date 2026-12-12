import itertools
import unittest
from fractions import Fraction as F
from fsl_rai_gse.identifiability import certificate, check_certificate, marginal_rows, cases, report, verify


class TestIdentifiability(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.result = report()
        cls.contracts = {name: (rows, target) for name, rows, _, target in cases()}

    def test_expected_ranks(self):
        self.assertEqual([c['certificate']['rank'] for c in self.result['cases'].values()], [7, 8, 7, 3, 4, 63])

    def test_expected_statuses(self):
        self.assertEqual([c['certificate']['status'] for c in self.result['cases'].values()],
                         ['not_identified', 'identified', 'identified', 'not_identified', 'identified', 'not_identified'])

    def test_substitution(self):
        for name, case in self.result['cases'].items():
            self.assertTrue(check_certificate(*self.contracts[name], case['certificate']))

    def test_maximal_witness_gap(self):
        for name in ('triangle_local', 'two_cycle_marginals', 'six_edge_proper_marginals'):
            c = self.result['cases'][name]['certificate']
            self.assertEqual(abs(F(c['target_gap'])), 1)
            self.assertTrue(all(not (F(p) and F(q)) for p, q in zip(c['p'], c['q'])))

    def test_duplicate_rows(self):
        a = certificate([[1, 1], [1, 0]], [0, 1])
        b = certificate([[1, 1], [1, 0], [1, 0]], [0, 1])
        self.assertEqual(a, b)

    def test_constant(self):
        a = certificate([[1, 1, 1]], [2, 2, 2])
        self.assertEqual(a['coefficients'], {'0': '2'})
        self.assertEqual(a['nullity'], 2)

    def test_rational_target(self):
        a = certificate([[1, 1], [1, 0]], [F(1, 3), F(2, 3)])
        self.assertTrue(check_certificate([[1, 1], [1, 0]], [F(1, 3), F(2, 3)], a))

    def test_all_two_state_binary_designs(self):
        rows = list(itertools.product((0, 1), repeat=2))
        for r, t in itertools.product(rows, repeat=2):
            c = certificate([[1, 1], r], t)
            self.assertEqual(c['status'], 'identified' if r[0] != r[1] or t[0] == t[1] else 'not_identified')

    def test_tamper_identified(self):
        c = certificate([[1, 1], [1, 0]], [0, 1])
        c['coefficients'] = {'0': '1'}
        self.assertFalse(check_certificate([[1, 1], [1, 0]], [0, 1], c))

    def test_tamper_witness(self):
        c = certificate([[1, 1]], [0, 1])
        c['target_gap'] = '0'
        self.assertFalse(check_certificate([[1, 1]], [0, 1], c))

    def test_invalid_contract(self):
        for rows, target in [([], [1]), ([[0]], [1]), ([[1, 1], [1]], [0, 1]), ([[1]], [])]:
            with self.assertRaises(ValueError):
                certificate(rows, target)
        for n, subsets in [(0, []), (7, []), (2, [(1, 0)]), (2, [(2,)])]:
            with self.assertRaises(ValueError):
                marginal_rows(n, subsets)

    def test_marginal_not_joint(self):
        a, _ = marginal_rows(2, [(0,), (1,)])
        b, _ = marginal_rows(2, [(0, 1)])
        self.assertEqual(certificate(a, [0, 1, 1, 0])['nullity'], 1)
        self.assertEqual(certificate(b, [0, 1, 1, 0])['nullity'], 0)

    def test_report_tamper(self):
        data = dict(self.result, body_sha256='0' * 64)
        with self.assertRaises(ValueError):
            verify(data)


if __name__ == '__main__':
    unittest.main()
