import copy
import itertools
import unittest
from unittest.mock import patch
from fsl_rai_gse.compression import analyze, check, check_rank, fixtures, rank_proof, report, specification, verify
from fsl_rai_gse.experiment import digest


class TestCompression(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = report()
        cls.cases = cls.data['cases']

    def cert(self, name):
        return self.cases[name]['certificate']

    def test_ranks(self):
        for name, expected in zip(self.cases, [(2,2,2), (2,2,3), (2,2,4), (3,2,2), (4,4,4), (1,1,1)]):
            self.assertEqual(tuple(v['rank_proof']['rank'] for v in self.cert(name)['scopes'].values()), expected)

    def test_100_redundant(self):
        c = self.cert('redundant_100')
        self.assertEqual(c['target_losses'], [None]*100)
        self.assertEqual(c['scopes']['targets']['rank_proof']['rank'], 2)
        self.assertEqual(c['scopes']['compressed']['probes'][1]['status'], 'not_identified')

    def test_equal_count_different_rank(self):
        c = self.cert('complete_100')
        self.assertEqual(c['target_losses'], [None]*100)
        self.assertEqual(c['scopes']['targets']['rank_proof']['rank'], 4)

    def test_partial_side_information(self):
        s = self.cert('one_side')['scopes']['with_side']
        self.assertEqual([c['status'] for c in s['probes']], ['identified', 'identified', 'not_identified'])

    def test_full_side_information(self):
        s = self.cert('full_side')['scopes']['with_side']
        self.assertEqual([c['status'] for c in s['probes']], ['identified']*3)
        self.assertEqual(s['rank_proof']['kernel'], [])

    def test_lost_declared_target(self):
        c = self.cert('lost_declared_target')
        self.assertEqual(c['target_losses'], [None, [0,1]])
        self.assertEqual(c['scopes']['targets']['rank_proof']['rank'], 3)

    def test_all_direct(self):
        for case in self.cases.values():
            self.assertTrue(check(case['contract'], case['certificate']))

    def test_generators_disabled(self):
        with patch('fsl_rai_gse.compression.certificate', side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.compression.rank_proof', side_effect=RuntimeError('disabled')):
            self.assertTrue(verify(self.data))

    def test_exhaustive_binary_maps(self):
        for m in itertools.product(range(2), repeat=4):
            if set(m) == {1}:
                continue
            c = {'mapping': list(m), 'targets': [list(m)], 'side': [], 'probes': [[0,1,0,1]]}
            r = analyze(c)
            self.assertEqual(r['scopes']['compressed']['rank_proof']['rank'], len(set(m)))
            self.assertEqual(r['target_losses'], [None])

    def test_rank_proof_redundancy(self):
        rows = [[1,1,1],[0,1,0],[0,2,0],[1,0,1]]
        p = rank_proof(rows)
        self.assertEqual(p['rank'], 2)
        self.assertTrue(check_rank(rows, p))

    def test_tampered_rank(self):
        case = self.cases['redundant_100']
        r = copy.deepcopy(case['certificate'])
        r['scopes']['compressed']['rank_proof']['rank'] = 4
        self.assertFalse(check(case['contract'], r))

    def test_tampered_inverse(self):
        case = self.cases['redundant_100']
        r = copy.deepcopy(case['certificate'])
        r['scopes']['compressed']['rank_proof']['inverse_columns'][0][0] = '99'
        self.assertFalse(check(case['contract'], r))

    def test_tampered_kernel(self):
        case = self.cases['redundant_100']
        r = copy.deepcopy(case['certificate'])
        r['scopes']['compressed']['rank_proof']['kernel'][0] = ['0']*4
        self.assertFalse(check(case['contract'], r))

    def test_tampered_probe(self):
        case = self.cases['one_side']
        r = copy.deepcopy(case['certificate'])
        r['scopes']['with_side']['probes'][2]['target_gap'] = '0'
        self.assertFalse(check(case['contract'], r))

    def test_omitted_target_loss(self):
        case = self.cases['lost_declared_target']
        r = copy.deepcopy(case['certificate'])
        r['target_losses'][1] = None
        self.assertFalse(check(case['contract'], r))

    def test_bad_contract(self):
        c = fixtures()['one_side']
        for bad in [dict(c, mapping=[0,0,2,2]), dict(c, mapping=[0,False,1,1]), dict(c, probes=[]), dict(c, side=[[0]])]:
            with self.assertRaises(ValueError):
                specification(bad)

    def test_report_anchor(self):
        self.assertTrue(verify(self.data, self.data['body_sha256']))
        with self.assertRaises(ValueError):
            verify(self.data, '0'*64)
        r = copy.deepcopy(self.data)
        del r['cases']['collapse']
        r['body_sha256'] = digest({k: v for k, v in r.items() if k != 'body_sha256'})
        with self.assertRaises(ValueError):
            verify(r)


if __name__ == '__main__':
    unittest.main()
