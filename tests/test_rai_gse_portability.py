import copy
import itertools
import unittest
from fractions import Fraction as F
from unittest.mock import patch
from fsl_rai_gse.portability import analyze, check, fixtures, report, semantic, verify
from fsl_rai_gse.experiment import digest


class TestPortability(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = report()
        cls.cases = cls.data['cases']

    def cert(self, name):
        return self.cases[name]['certificate']

    def test_statuses(self):
        self.assertEqual([self.cert(n)['status'] for n in self.cases],
                         ['exact_transport', 'exact_transport', 'outer_bound_only', 'outer_bound_only',
                          'not_licensed', 'not_licensed', 'infeasibility_transport', 'fine_inconsistent', 'exact_transport'])

    def test_bounds(self):
        for n, expected in [('permutation', ('1/4', '7/4', '1/4', '7/4')),
                            ('split', ('1/4', '3/4', '1/4', '3/4')),
                            ('tightened_observation', ('1/4', '3/4', '1/2', '1/2')),
                            ('restricted_image', ('0', '2', '0', '1')),
                            ('target_loss', ('0', '0', '0', '1')),
                            ('observation_mismatch', ('0', '0', '1', '1')),
                            ('endpoint_only', ('0', '2', '0', '2'))]:
            c = self.cert(n)
            self.assertEqual(tuple(c[k][s]['value'] for k in ('coarse', 'fine') for s in ('lower', 'upper')), expected)

    def test_full_lift(self):
        self.assertEqual([n for n in self.cases if self.cert(n)['semantic']['full_lift_guaranteed']],
                         ['permutation', 'split', 'coarse_inconsistent'])

    def test_non_surjective_exact_endpoints(self):
        c = self.cert('endpoint_only')
        self.assertFalse(c['semantic']['surjective'])
        self.assertFalse(c['semantic']['full_lift_guaranteed'])
        self.assertEqual(c['status'], 'exact_transport')

    def test_target_loss(self):
        c = self.cert('target_loss')
        self.assertEqual(c['semantic']['target_mismatch'], [1, 3])
        self.assertEqual(c['semantic']['missing_observations'], [])

    def test_observation_mismatch(self):
        c = self.cert('observation_mismatch')
        self.assertEqual(c['semantic']['missing_observations'], [0])
        self.assertEqual(c['semantic']['target_mismatch'], [])

    def test_infeasible_not_vacuous_exact(self):
        self.assertEqual(self.cert('coarse_inconsistent')['fine']['status'], 'inconsistent')
        self.assertEqual(self.cert('fine_inconsistent')['coarse']['status'], 'interval')
        self.assertEqual(self.cert('fine_inconsistent')['fine']['status'], 'inconsistent')

    def test_direct_checks_without_solver(self):
        with patch('fsl_rai_gse.fiber.analyze', side_effect=RuntimeError('solver disabled')):
            self.assertTrue(verify(self.data))

    def test_exhaustive_maps(self):
        for m in itertools.product(range(3), repeat=3):
            c = {'target': [0, 1, 2], 'observations': []}
            f = {'target': list(m), 'observations': []}
            r = analyze(c, f, list(m))
            self.assertTrue(r['semantic']['licensed'])
            self.assertEqual(r['semantic']['full_lift_guaranteed'], len(set(m)) == 3)
            self.assertEqual(F(r['fine']['lower']['value']), min(m))
            self.assertEqual(F(r['fine']['upper']['value']), max(m))
            self.assertEqual(r['status'], 'exact_transport' if min(m) == 0 and max(m) == 2 else 'outer_bound_only')

    def test_conservative_checker_not_necessity(self):
        c = {'target': [0, 1], 'observations': [[[0, 1], 0, 1]]}
        f = {'target': [0, 1], 'observations': []}
        r = analyze(c, f, [0, 1])
        self.assertEqual(r['status'], 'not_licensed')
        self.assertEqual(r['coarse']['lower']['value'], r['fine']['lower']['value'])
        self.assertEqual(r['coarse']['upper']['value'], r['fine']['upper']['value'])

    def test_duplicate_exact_observation(self):
        c = {'target': [0, 1], 'observations': [[[0, 1], 0, 1]]}
        f = {'target': [0, 1], 'observations': c['observations'] * 2}
        self.assertTrue(semantic(c, f, [0, 1])['full_lift_guaranteed'])

    def test_reject_invalid_map(self):
        c, f, m = fixtures()[0][1:]
        for bad in ([0], [0, 1, 3], [False, 1, 2], [0, 1, -1]):
            with self.assertRaises(ValueError):
                semantic(c, f, bad)

    def test_forged_status_and_semantic(self):
        for field in ('status', 'semantic'):
            r = copy.deepcopy(self.data)
            cert = r['cases']['target_loss']['certificate']
            if field == 'status':
                cert[field] = 'exact_transport'
            else:
                cert[field]['licensed'] = True
            r['body_sha256'] = digest({k: v for k, v in r.items() if k != 'body_sha256'})
            with self.assertRaises(ValueError):
                verify(r)

    def test_tampered_endpoint(self):
        case = copy.deepcopy(self.cases['split'])
        case['certificate']['fine']['lower']['value'] = '0'
        self.assertFalse(check(case['coarse'], case['fine'], case['mapping'], case['certificate']))

    def test_contract_substitution(self):
        r = copy.deepcopy(self.data)
        r['cases']['split']['mapping'] = [1, 1, 0, 0]
        r['body_sha256'] = digest({k: v for k, v in r.items() if k != 'body_sha256'})
        with self.assertRaises(ValueError):
            verify(r)

    def test_anchor_and_missing_case(self):
        self.assertTrue(verify(self.data, self.data['body_sha256']))
        with self.assertRaises(ValueError):
            verify(self.data, '0' * 64)
        r = copy.deepcopy(self.data)
        del r['cases']['split']
        r['body_sha256'] = digest({k: v for k, v in r.items() if k != 'body_sha256'})
        with self.assertRaises(ValueError):
            verify(r)


if __name__ == '__main__':
    unittest.main()
