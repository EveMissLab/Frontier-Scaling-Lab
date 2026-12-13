import copy
import itertools
import unittest
from unittest.mock import patch
from fsl_rai_gse.path_consistency import compose, analyze, check, fixtures, report, verify
from fsl_rai_gse.experiment import digest


class TestPaths(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = report()
        cls.cases = cls.data['cases']

    def c(self, name):
        return self.cases[name]['certificate']

    def test_all_cases(self):
        expected = [(True, 'equal', 'equal'), (False, 'different', 'equal'),
                    (False, 'equal', 'equal'), (True, 'equal', 'equal'),
                    (False, 'different', 'different'), (False, 'empty_source', 'empty_source'),
                    (True, 'equal', 'equal')]
        self.assertEqual([(c['pointwise_equal'], c['distribution_agreement'], c['target_agreement'])
                          for c in map(self.c, self.cases)], expected)

    def test_direct_certificates(self):
        for case in self.cases.values():
            self.assertTrue(check(*case['contract'], case['certificate']))

    def test_commuting_loss(self):
        for p in self.c('commuting_loss')['paths']:
            self.assertEqual(p['image_sizes'], [4, 2, 2])
            self.assertEqual(p['probe_loss_witness'], [0, 1])
            self.assertTrue(p['all_edges_licensed'])
            self.assertFalse(p['probe_factors'])

    def test_target_not_distribution(self):
        c = self.c('same_target_different_world')
        self.assertTrue(all(p['all_edges_licensed'] for p in c['paths']))
        self.assertEqual(c['difference_certificates'][0]['lower']['value'], '-1')
        self.assertEqual(c['difference_certificates'][0]['upper']['value'], '1')
        self.assertEqual(c['difference_certificates'][-1]['status'], 'point')

    def test_fiber_not_pointwise(self):
        c = self.c('fiber_equal')
        self.assertFalse(c['pointwise_equal'])
        for v in c['difference_certificates']:
            self.assertEqual((v['lower']['value'], v['upper']['value']), ('0', '0'))

    def test_intermediate_unlicensed(self):
        p = self.c('intermediate_mismatch')['paths'][0]
        self.assertEqual(p['edge_licenses'], [False, False])
        self.assertTrue(p['endpoint_licensed'])

    def test_reversible(self):
        for p in self.c('reversible')['paths']:
            self.assertTrue(p['probe_factors'])
            self.assertTrue(p['all_edges_licensed'])
            self.assertEqual(set(p['image_sizes']), {2})

    def test_target_mismatch(self):
        c = self.c('target_mismatch')
        self.assertFalse(c['paths'][1]['endpoint_licensed'])
        self.assertEqual(c['difference_certificates'][-1]['lower']['value'], '-1')

    def test_empty_not_vacuous(self):
        for v in self.c('empty_source')['difference_certificates']:
            self.assertEqual(v['status'], 'inconsistent')

    def test_composition_exhaustive(self):
        for a, b, c in itertools.product(itertools.product(range(3), repeat=3),
                                         itertools.product(range(2), repeat=3),
                                         itertools.product(range(2), repeat=2)):
            ab = compose(a, b)
            self.assertEqual(compose(ab, c), compose(a, compose(b, c)))
            self.assertLessEqual(len(set(ab)), len(set(a)))

    def test_reject_bad_maps(self):
        for a, b in [([], [0]), ([0], []), ([True], [0]), ([1], [0]), ([0], [-1])]:
            with self.assertRaises(ValueError):
                compose(a, b)
        name, s, d, l, r, p = fixtures()[0]
        with self.assertRaises(ValueError):
            analyze(s, d, l, r, p[:-1])

    def test_solver_disabled(self):
        with patch('fsl_rai_gse.fiber.analyze', side_effect=RuntimeError('solver disabled')):
            self.assertTrue(verify(self.data))

    def test_forged_claims(self):
        case = self.cases['commuting_loss']
        for field, value in [('pointwise_equal', False), ('distribution_agreement', 'different'),
                             ('target_agreement', 'different')]:
            c = copy.deepcopy(case['certificate'])
            c[field] = value
            self.assertFalse(check(*case['contract'], c))
        c = copy.deepcopy(case['certificate'])
        c['paths'][0]['probe_factors'] = True
        self.assertFalse(check(*case['contract'], c))

    def test_missing_or_tampered_certificate(self):
        case = self.cases['same_target_different_world']
        c = copy.deepcopy(case['certificate'])
        c['difference_certificates'].pop()
        self.assertFalse(check(*case['contract'], c))
        c = copy.deepcopy(case['certificate'])
        c['difference_certificates'][0]['upper']['value'] = '0'
        self.assertFalse(check(*case['contract'], c))

    def test_contract_substitution(self):
        v = copy.deepcopy(self.data)
        v['cases']['commuting_loss']['contract'][-1] = [0, 0, 1, 1]
        v['body_sha256'] = digest({k: x for k, x in v.items() if k != 'body_sha256'})
        with self.assertRaises(ValueError):
            verify(v)

    def test_report_anchor(self):
        self.assertTrue(verify(self.data, self.data['body_sha256']))
        with self.assertRaises(ValueError):
            verify(self.data, '0' * 64)


if __name__ == '__main__':
    unittest.main()
