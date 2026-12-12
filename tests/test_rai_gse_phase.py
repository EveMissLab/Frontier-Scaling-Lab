import itertools
import unittest
from fractions import Fraction as F
from fsl_rai_gse.phase import TRIANGLE, BOWTIE, basis, signature, gauge, law, tv, report, verify, project


class TestPhase(unittest.TestCase):
    def test_cycle_rank(self):
        self.assertEqual(basis(3, TRIANGLE), (7,))
        self.assertEqual(basis(5, BOWTIE), (7, 56))
        self.assertEqual(basis(6, TRIANGLE + ((3, 4),)), (7,))
        self.assertEqual(basis(3, ((0, 1), (1, 2))), ())

    def test_all_gauge_transformations(self):
        self.assertEqual(report()['gauge_checks'], {'triangle': 64, 'two_cycles': 2048})

    def test_complete_gauge_invariant(self):
        for n, edges in ((3, TRIANGLE), (5, BOWTIE), (6, TRIANGLE + ((3, 4),))):
            for p in range(1 << len(edges)):
                orbit = {gauge(n, edges, p, g) for g in range(1 << n)}
                same = {q for q in range(1 << len(edges)) if signature(n, edges, p) == signature(n, edges, q)}
                self.assertEqual(orbit, same)

    def test_triangle_hidden_difference(self):
        t = report()['triangle']
        self.assertEqual(t['single_edge_tv'], ['0'] * 3)
        self.assertEqual(t['two_edge_tv'], ['0'] * 3)
        self.assertEqual(t['cycle_tv'], '1')

    def test_two_cycle_hidden_difference(self):
        t = report()['two_cycles']
        self.assertEqual(t['single_edge_tv'], ['0'] * 6)
        self.assertEqual(t['single_cycle_tv'], ['0'] * 2)
        self.assertEqual(t['joint_cycle_tv'], '1')

    def test_all_proper_edge_subsets(self):
        a, b = report()['two_cycles']['states']
        for m in range(1, 63):
            indices = tuple(i for i in range(6) if m >> i & 1)
            self.assertEqual(tv(law(a, lambda s: project(s, indices)), law(b, lambda s: project(s, indices))), 0)
        self.assertEqual(tv(law(a, lambda s: s), law(b, lambda s: s)), 1)

    def test_basis_change(self):
        t = report()['two_cycles']
        self.assertEqual(t['joint_cycle_tv'], t['changed_basis_tv'])
        states = list(range(64))
        old = {signature(5, BOWTIE, p) for p in states}
        new = {(x, x ^ y) for x, y in old}
        self.assertEqual({(x, x ^ z) for x, z in new}, old)
        for p in states:
            x, y = signature(5, BOWTIE, p)
            self.assertEqual((p & 63).bit_count() % 2, x ^ y)

    def test_edge_reordering(self):
        for p in range(64):
            rev = sum(((p >> i) & 1) << (5 - i) for i in range(6))
            self.assertEqual(signature(5, BOWTIE, p), signature(5, BOWTIE[::-1], rev)[::-1])

    def test_subdivision(self):
        edges = ((0, 3), (1, 3), (0, 2), (1, 2))
        for p, g in itertools.product(range(8), range(2)):
            split = g | ((((p & 1) ^ g)) << 1) | ((p >> 1) << 2)
            self.assertEqual(signature(3, TRIANGLE, p), signature(4, edges, split))

    def test_tree_negative_control(self):
        self.assertEqual(report()['tree']['cycle_tv'], '0')
        self.assertEqual({gauge(3, ((0, 1), (1, 2)), 0, g) for g in range(8)}, set(range(4)))

    def test_tv_contraction(self):
        # All nonempty subsets of four outcomes; exact empirical laws.
        sets = [[i for i in range(4) if m >> i & 1] for m in range(1, 16)]
        for a, b in itertools.product(sets, repeat=2):
            p, q = law(a, lambda x: x), law(b, lambda x: x)
            for f in (lambda x: x & 1, lambda x: x >> 1, lambda x: 0):
                self.assertLessEqual(tv(law(a, f), law(b, f)), tv(p, q))

    def test_tv_fraction(self):
        self.assertEqual(tv({0: F(1, 3), 1: F(2, 3)}, {0: F(2, 3), 1: F(1, 3)}), F(1, 3))
        self.assertEqual(tv({0: F(1)}, {0: F(1)}), 0)

    def test_invalid_inputs(self):
        for n, edges in ((0, ()), (3, ((0, 0),)), (3, ((0, 3),)), (3, ((0, 1), (0, 1)))):
            with self.assertRaises(ValueError):
                basis(n, edges)
        with self.assertRaises(ValueError):
            signature(3, TRIANGLE, 8)
        with self.assertRaises(ValueError):
            gauge(3, TRIANGLE, 0, -1)
        with self.assertRaises(ValueError):
            law([], lambda x: x)
        with self.assertRaises(ValueError):
            tv({0: F(1, 2)}, {0: F(1)})

    def test_replay(self):
        r = report()
        self.assertTrue(verify(r))
        r['triangle']['cycle_tv'] = '0'
        with self.assertRaises(ValueError):
            verify(r)


if __name__ == '__main__':
    unittest.main()
