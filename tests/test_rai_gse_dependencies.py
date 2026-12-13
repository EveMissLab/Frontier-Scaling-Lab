import copy
import unittest
from collections import Counter
from unittest.mock import patch
from fsl_rai_gse.dependencies import GOOD, fixtures, replay, report, verify
from fsl_rai_gse.experiment import digest


class TestDependencies(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = report()
        cls.inputs = cls.data['inputs']
        cls.snaps = cls.data['snapshots']

    def state(self, v, key):
        return self.snaps[v]['nodes'][key]['status']

    def test_counts(self):
        self.assertEqual(Counter(n['status'] for s in self.snaps for n in s['nodes'].values()),
                         {'verified_new': 8, 'verified_same_binding': 14, 'verified_rebound': 12,
                          'invalid': 5, 'blocked': 3})

    def test_unrelated_revision(self):
        self.assertNotEqual(self.snaps[0]['sources']['NOTE'], self.snaps[1]['sources']['NOTE'])
        for k, v in self.snaps[1]['nodes'].items():
            self.assertEqual(v['status'], 'verified_same_binding')
            self.assertEqual(v['binding'], self.snaps[0]['nodes'][k]['binding'])

    def test_metadata_revision(self):
        self.assertEqual(self.inputs[1]['sources']['X']['value'], self.inputs[2]['sources']['X']['value'])
        for k, v in self.snaps[2]['nodes'].items():
            self.assertEqual(v['status'], 'verified_rebound')
            self.assertNotEqual(v['binding'], self.snaps[1]['nodes'][k]['binding'])

    def test_changed_contract_selective_reuse(self):
        self.assertEqual(self.state(3, 'BXYZ'), 'verified_rebound')
        self.assertEqual(self.state(3, 'CXYZ'), 'invalid')
        self.assertEqual(self.state(3, 'LOWER_XYZ'), 'verified_rebound')
        self.assertEqual(self.state(3, 'NO_CONFLICT'), 'blocked')

    def test_transitive_block(self):
        self.assertEqual(self.state(4, 'BXYZ'), 'invalid')
        self.assertEqual(self.state(4, 'LOWER_XYZ'), 'blocked')
        self.assertEqual(self.snaps[4]['nodes']['LOWER_XYZ']['blocked_by'], ['BXYZ'])
        self.assertEqual(self.snaps[4]['nodes']['NO_CONFLICT']['blocked_by'], ['CXYZ'])

    def test_valid_inconsistency_not_valid_claim(self):
        self.assertEqual(self.state(5, 'BXYZ'), 'verified_new')
        self.assertEqual(self.inputs[5]['candidates']['BXYZ']['status'], 'inconsistent')
        self.assertEqual(self.state(5, 'CXYZ'), 'verified_new')
        self.assertEqual([c['ids'] for c in self.inputs[5]['candidates']['CXYZ']['cores']], [['X', 'Y', 'Z']])
        self.assertEqual(self.state(5, 'LOWER_XYZ'), 'invalid')
        self.assertEqual(self.state(5, 'NO_CONFLICT'), 'invalid')

    def test_explicit_archive_reactivation(self):
        for k in ('BXYZ', 'CXYZ', 'LOWER_XYZ', 'NO_CONFLICT'):
            self.assertEqual(self.state(6, k), 'verified_rebound')
            self.assertEqual(self.snaps[6]['nodes'][k]['candidate_sha256'], self.snaps[0]['nodes'][k]['candidate_sha256'])
            self.assertNotEqual(self.snaps[6]['nodes'][k]['binding'], self.snaps[0]['nodes'][k]['binding'])

    def test_unaffected_branch(self):
        for v in range(3, 7):
            for k in ('BXY', 'LOWER_XY'):
                self.assertEqual(self.state(v, k), 'verified_same_binding')
                self.assertEqual(self.snaps[v]['nodes'][k]['binding'], self.snaps[2]['nodes'][k]['binding'])

    def test_no_solver_needed(self):
        with patch('fsl_rai_gse.fiber.analyze', side_effect=RuntimeError('solver disabled')), patch('fsl_rai_gse.conflicts.analyze_conflicts', side_effect=RuntimeError('solver disabled')):
            self.assertTrue(verify(self.data))

    def test_identical_binding_not_cached_trust(self):
        from fsl_rai_gse import fiber
        with patch('fsl_rai_gse.dependencies.fiber.check_certificate', wraps=fiber.check_certificate) as checker:
            replay(self.inputs[:2])
            self.assertGreaterEqual(checker.call_count, 4)
        with patch('fsl_rai_gse.dependencies.check_candidate', return_value=False):
            for s in replay(self.inputs[:2]):
                self.assertFalse(any(n['status'] in GOOD for n in s['nodes'].values()))

    def test_prefix_replay(self):
        for i, s in enumerate(self.snaps):
            self.assertEqual(replay(self.inputs[:i + 1])[-1], s)

    def test_revision_mutation_and_rollback(self):
        for replacement in ({'revision': 1, 'value': [[0, 1, 0, 1], 1, 1]},
                            {'revision': 0, 'value': [[0, 1, 0, 1], 0, 0]}):
            data = copy.deepcopy(self.inputs[:2])
            data[1]['sources']['X'] = replacement
            with self.assertRaises(ValueError):
                replay(data)
        data = copy.deepcopy(self.inputs[:4])
        data[3]['sources']['X']['revision'] = 1
        with self.assertRaises(ValueError):
            replay(data)

    def test_incomplete_contract(self):
        for field, key in [('sources', 'X'), ('candidates', 'BXY')]:
            data = copy.deepcopy(self.inputs[:1])
            del data[0][field][key]
            with self.assertRaises(ValueError):
                replay(data)

    def test_forged_derived_status(self):
        data = copy.deepcopy(self.data)
        data['snapshots'][4]['nodes']['LOWER_XYZ']['status'] = 'verified_new'
        data['body_sha256'] = digest({k: v for k, v in data.items() if k != 'body_sha256'})
        with self.assertRaises(ValueError):
            verify(data)

    def test_truncation_with_external_anchor(self):
        data = copy.deepcopy(self.data)
        data['inputs'].pop()
        data['snapshots'].pop()
        data['body_sha256'] = digest({k: v for k, v in data.items() if k != 'body_sha256'})
        self.assertTrue(verify(data))
        with self.assertRaises(ValueError):
            verify(data, self.data['body_sha256'])

    def test_tampered_candidate_rejected(self):
        data = copy.deepcopy(self.inputs[:2])
        data[1]['candidates']['BXY']['upper']['value'] = '0'
        s = replay(data)[1]['nodes']
        self.assertEqual(s['BXY']['status'], 'invalid')
        self.assertEqual(s['LOWER_XY']['status'], 'blocked')


if __name__ == '__main__':
    unittest.main()
