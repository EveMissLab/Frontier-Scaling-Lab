import copy
import unittest
from unittest.mock import patch
from fsl_rai_gse.conflicts import analyze_conflicts, check_conflicts, check_history, fixtures, history, report, states, verify


class TestConflicts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = report()
        cls.h = cls.data['history']
        cls.active = list(states(4, fixtures()))

    def test_history_cores(self):
        self.assertEqual([[c['ids'] for c in s['analysis']['cores']] for s in self.h['snapshots']],
                         [[], [], [], [['X', 'Y', 'Z']], [['W', 'Z'], ['X', 'Y', 'Z']], [], [['W', 'X2', 'Y']]])

    def test_history_maxima(self):
        self.assertEqual([len(s['analysis']['maximal_compatible']) for s in self.h['snapshots']], [1, 1, 1, 3, 3, 1, 3])

    def test_independent_verifier(self):
        with patch('fsl_rai_gse.conflicts.analyze', side_effect=RuntimeError('solver disabled')):
            self.assertTrue(check_history(self.h))

    def test_retained_prefix(self):
        for i, snapshot in enumerate(self.h['snapshots']):
            self.assertEqual(history(4, fixtures()[:i])['snapshots'][-1], snapshot)
        self.assertNotIn('Z', self.active[-1])
        self.assertEqual(self.h['events'][2]['id'], 'Z')

    def test_empty(self):
        c = analyze_conflicts(2, {})
        self.assertEqual(c['cores'], [])
        self.assertEqual(c['maximal_compatible'][0]['ids'], [])

    def test_singleton_core(self):
        c = analyze_conflicts(2, {'A': [[0, 0], 1, 1], 'B': [[0, 1], 0, 1]})
        self.assertEqual([x['ids'] for x in c['cores']], [['A']])
        self.assertEqual([x['ids'] for x in c['maximal_compatible']], [['B']])

    def test_duplicate_evidence_separate_ids(self):
        r = {'A': [[0, 1], 0, 0], 'B': [[0, 1], 0, 0], 'C': [[0, 1], 1, 1]}
        c = analyze_conflicts(2, r)
        self.assertEqual([x['ids'] for x in c['cores']], [['A', 'C'], ['B', 'C']])

    def test_omitted_core(self):
        c = copy.deepcopy(self.h['snapshots'][4]['analysis'])
        c['cores'].pop()
        self.assertFalse(check_conflicts(4, self.active[4], c))

    def test_omitted_maximum(self):
        c = copy.deepcopy(self.h['snapshots'][4]['analysis'])
        c['maximal_compatible'].pop()
        self.assertFalse(check_conflicts(4, self.active[4], c))

    def test_duplicate_core(self):
        c = copy.deepcopy(self.h['snapshots'][4]['analysis'])
        c['cores'].append(c['cores'][0])
        self.assertFalse(check_conflicts(4, self.active[4], c))

    def test_tampered_dual(self):
        c = copy.deepcopy(self.h['snapshots'][4]['analysis'])
        d = c['cores'][0]['certificate']['dual']
        c['cores'][0]['certificate']['dual'] = ['0'] * len(d)
        self.assertFalse(check_conflicts(4, self.active[4], c))

    def test_tampered_prefix(self):
        h = copy.deepcopy(self.h)
        h['events'][2]['observation'][1] = 0
        self.assertFalse(check_history(h))

    def test_inactive_replacement_and_reused_id(self):
        e = fixtures()
        for extra in [{'id': 'Z', 'replaces': None, 'observation': [[0] * 4, 0, 0]},
                      {'id': 'Z3', 'replaces': 'Z', 'observation': [[0] * 4, 0, 0]}]:
            with self.assertRaises(ValueError):
                list(states(4, e + [extra]))

    def test_invalid_contract(self):
        for n, r in [(1, {}), (2, {'': [[0, 1], 0, 1]}), (2, {'A': [[0, 1], 1, 0]}),
                     (2, {str(i): [[0, 1], 0, 1] for i in range(7)})]:
            with self.assertRaises(ValueError):
                analyze_conflicts(n, r)

    def test_report_replay(self):
        self.assertTrue(verify(self.data))
        with self.assertRaises(ValueError):
            verify(dict(self.data, body_sha256='0' * 64))


if __name__ == '__main__':
    unittest.main()
