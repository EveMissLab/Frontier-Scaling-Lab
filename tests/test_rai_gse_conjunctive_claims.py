import copy
import unittest
from collections import Counter
from unittest.mock import patch
from fsl_rai_gse import conjunctive_claims as p
from fsl_rai_gse.experiment import digest


class TestConjunctiveClaims(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = p.report()
        cls.cases = cls.data['cases']

    def cert(self, k):
        return self.cases[k]['certificate']

    def test_counts(self):
        cs = [v['certificate'] for v in self.cases.values()]
        rows = [r for c in cs for r in c['queries']]
        self.assertEqual((len(cs), sum(len(c['joint']['groups']) for c in cs), len(rows)), (9, 32, 31))
        self.assertEqual(Counter(r['status'] for r in rows), {'supported': 10, 'refuted': 14, 'vacuous': 4, 'empty_family': 3})
        self.assertEqual((sum(len(r['support']) for r in rows), sum(len(r['counterexamples']) for r in rows)), (25, 20))

    def test_joint_support(self):
        c = self.cert('joint_support')
        self.assertTrue(c['summary']['each_single_refuted'])
        self.assertEqual([r['status'] for r in c['queries']], ['refuted', 'refuted', 'supported'])
        self.assertEqual([c['joint']['groups'][i] for i in c['queries'][-1]['support']], [[['A', 'B', 'P']]])

    def test_joint_counterexample(self):
        c = self.cert('joint_counterexample')
        self.assertEqual(c['queries'][-1]['support'], [])
        self.assertEqual([c['joint']['groups'][i] for i in c['queries'][-1]['counterexamples']], [[['A', 'B', 'P']]])

    def test_opposed_premises(self):
        s = self.cert('opposed_premises')['summary']
        self.assertTrue(s['each_possible'])
        self.assertFalse(s['pairwise_possible'])
        self.assertEqual(s['joint_status'], 'vacuous')

    def test_pairwise_trap(self):
        s = self.cert('pairwise_trap')['summary']
        self.assertTrue(s['each_possible'] and s['pairwise_possible'])
        self.assertFalse(s['joint_possible'])
        self.assertEqual(s['joint_status'], 'vacuous')

    def test_redundant_control(self):
        c = self.cert('redundant_control')
        self.assertEqual(c['queries'][0]['status'], 'supported')
        self.assertEqual(c['queries'][-1]['status'], 'supported')
        self.assertEqual(c['queries'][0]['support'], c['queries'][-1]['support'])

    def test_joint_mixed(self):
        r = self.cert('joint_mixed')['queries'][-1]
        self.assertEqual((len(r['support']), len(r['counterexamples']), r['status']), (1, 2, 'refuted'))

    def test_impossible_premise(self):
        s = self.cert('impossible_premise')['summary']
        self.assertFalse(s['each_possible'])
        self.assertEqual(s['joint_status'], 'vacuous')

    def test_universal_and_empty(self):
        self.assertTrue(all(r['status'] == 'supported' for r in self.cert('universal_control')['queries']))
        c = self.cert('empty_family')
        self.assertTrue(all(r['status'] == 'empty_family' for r in c['queries']))
        self.assertIsNone(c['summary']['joint_possible'])

    def test_exact_witness_cover(self):
        for v in self.cases.values():
            c = v['certificate']
            table = {tuple(s['ids']): set(s['world_indices']) for s in c['joint']['subsets']}
            y = set(c['joint']['domains'][v['contract']['conclusion']])
            for r in c['queries']:
                yes, no = set(r['support']), set(r['counterexamples'])
                self.assertFalse(yes & no)
                self.assertEqual(yes | no, table[tuple(r['ids'])])
                self.assertEqual(yes, table[tuple(r['ids'])] & y)

    def test_fixed_controls(self):
        for n in range(2, 6):
            ids = list('ABCDE'[:n])
            qs = p.queries(ids)
            self.assertEqual(len(qs), 3 if n == 2 else 2*n+1)
            self.assertEqual(qs[-1], tuple(ids))

    def test_no_generators(self):
        with patch('fsl_rai_gse.conjunctive_claims.derive', side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.joint_claims.analyze', side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.source_identity.partitions', side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.fiber.analyze', side_effect=RuntimeError('disabled')):
            self.assertTrue(p.verify(self.data))

    def test_tampered_witness_and_status(self):
        v = self.cases['joint_support']
        for k, x in [('support', []), ('counterexamples', [0]), ('status', 'vacuous')]:
            r = copy.deepcopy(v['certificate'])
            r['queries'][-1][k] = x
            self.assertFalse(p.check(v['contract'], r))

    def test_invalid_or_missing_query(self):
        v = self.cases['pairwise_trap']
        r = copy.deepcopy(v['certificate'])
        r['queries'].pop(0)
        self.assertFalse(p.check(v['contract'], r))
        for a in (['X'], ['X', 'X'], ['Y', 'X', 'Z'], ['X', 'Y', 'two']):
            with self.assertRaises(ValueError):
                p.specification(dict(v['contract'], premises=a))

    def test_anchor_and_substitution(self):
        self.assertTrue(p.verify(self.data, self.data['body_sha256']))
        with self.assertRaises(ValueError):
            p.verify(self.data, '0'*64)
        r = copy.deepcopy(self.data)
        r['cases']['joint_support']['contract']['signed']['expected']['Z'] = False
        r['body_sha256'] = digest({k: v for k, v in r.items() if k != 'body_sha256'})
        with self.assertRaises(ValueError):
            p.verify(r)


if __name__ == '__main__':
    unittest.main()
