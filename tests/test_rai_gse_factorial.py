import itertools
import unittest
from collections import Counter
from fractions import Fraction as F
from fsl_rai_gse.factorial import CELLS, WORLD, TASKS, contrast, observe, report, table, verify


class TestFactorial(unittest.TestCase):
    def test_full_design(self):
        self.assertEqual(len(CELLS), 16)
        self.assertEqual(len(WORLD), 32)
        self.assertEqual(len(report()['results']), 2)

    def test_all_parity_cells(self):
        for c, e, a, r in CELLS:
            expected = 1 - F(e, 4) if c and a and r else F(1, 2)
            self.assertEqual(table('parity')[c, e, a, r], expected)

    def test_all_copy_cells(self):
        for c, e, a, r in CELLS:
            expected = F(1, 2) if c and a else 1 - F(e, 4)
            self.assertEqual(table('copy')[c, e, a, r], expected)

    def test_mask_blocks_relation(self):
        for t, c, e, w in itertools.product(TASKS, (0, 1), (0, 1), WORLD):
            self.assertEqual(observe(t, (c, e, 0, 0), w), observe(t, (c, e, 0, 1), w))

    def test_relation_marginals(self):
        for e in (0, 1):
            distributions = [Counter(observe('parity', (1, e, 1, r), w)[:2] for w in WORLD) for r in (0, 1)]
            self.assertEqual(distributions[0], distributions[1])
            self.assertEqual(set(distributions[0].values()), {8})

    def test_task_reversal(self):
        p, q = table('parity'), table('copy')
        self.assertEqual(p[1, 0, 1, 1] - p[0, 0, 1, 1], F(1, 2))
        self.assertEqual(q[1, 0, 1, 1] - q[0, 0, 1, 1], -F(1, 2))

    def test_noise(self):
        p = table('parity')
        self.assertEqual(p[1, 1, 1, 1] - p[1, 0, 1, 1], -F(1, 4))

    def test_full_contrasts(self):
        self.assertEqual(contrast(table('parity'), (0, 2, 3)), F(3, 8))
        self.assertEqual(contrast(table('parity'), (0, 1, 2, 3)), -F(1, 4))
        self.assertEqual(contrast(table('copy'), (0, 2, 3)), 0)

    def test_contrast_constant(self):
        for k in range(1, 5):
            for s in itertools.combinations(range(4), k):
                self.assertEqual(contrast({c: F(2, 3) for c in CELLS}, s), 0)

    def test_bad_protocol(self):
        with self.assertRaises(ValueError):
            observe('unknown', CELLS[0], WORLD[0])
        with self.assertRaises(ValueError):
            contrast(table('copy'), (0, 0))

    def test_replay_tamper(self):
        data = report()
        self.assertTrue(verify(data))
        data['results']['copy']['cells'][0]['correct'] = 0
        with self.assertRaises(ValueError):
            verify(data)


if __name__ == '__main__':
    unittest.main()
