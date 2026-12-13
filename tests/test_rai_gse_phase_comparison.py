import copy
import itertools
import unittest
from fractions import Fraction as F
from unittest.mock import patch
from fsl_rai_gse import phase_comparison as p


class TestPhaseComparison(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = p.report()
        cls.cases = cls.data['cases']

    def metrics(self,k):
        return self.cases[k]['certificate']['metrics']

    def test_fixed_distances(self):
        self.assertEqual([self.metrics(k)['comparison_tv'] for k in self.cases],['0','1','0','1','0','1','1','0'])

    def test_cross_topology_not_canonical(self):
        a,b = [self.cases[k] for k in ('identity_alignment','swapped_alignment')]
        self.assertEqual(a['contract']['left'],b['contract']['left'])
        self.assertEqual(a['contract']['right']['law'],b['contract']['right']['law'])
        self.assertNotEqual(a['certificate']['metrics'],b['certificate']['metrics'])
        self.assertIsNone(a['certificate']['metrics']['common_map_loss'])

    def test_hidden_and_visible(self):
        a,b = [self.metrics(k)['common_map_loss'] for k in ('hidden_projection','visible_projection')]
        self.assertEqual(a,{'source_tv':'1','loss':'1','fiber_losses':['1/2','1/2'],'mixed_fibers':[0,1]})
        self.assertEqual(b,{'source_tv':'1','loss':'0','fiber_losses':['0','0'],'mixed_fibers':[]})

    def test_zero_projection(self):
        self.assertEqual(self.metrics('zero_quotient')['common_map_loss']['loss'],'1')

    def test_cross_rank(self):
        v = self.cases['cross_rank']['certificate']
        self.assertEqual(list(map(len,v['cycle_bases'])),[2,1])
        self.assertEqual(v['projected_laws'],[['1','0'],['0','1']])

    def test_all_half_grid_pairs_and_maps(self):
        laws = [[F(x,2) for x in a] for a in itertools.product(range(3),repeat=4) if sum(a)==2]
        for a,b in itertools.product(laws,repeat=2):
            for rows in ([],[1],[2],[3],[1,2],[2,1]):
                c = copy.deepcopy(p.fixtures()['hidden_projection'])
                c['target_rank'] = len(rows)
                for key,law in zip(('left','right'),(a,b)):
                    c[key]['law'],c[key]['rows'] = list(map(str,law)),rows
                r = p.analyze(c)['metrics']
                self.assertLessEqual(F(r['comparison_tv']),p.tv(a,b))
                self.assertEqual(r['common_map_loss']['loss']=='0',not r['common_map_loss']['mixed_fibers'])

    def test_no_generator(self):
        with patch('fsl_rai_gse.phase_comparison.push',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.phase_spectrum.transform',side_effect=RuntimeError('disabled')):
            self.assertTrue(p.verify(self.data))

    def test_tamper(self):
        v = self.cases['hidden_projection']
        for k,val in [('maps',[]),('cycle_bases',[]),('projected_laws',[]),('metrics',{})]:
            r = copy.deepcopy(v['certificate'])
            r[k] = val
            self.assertFalse(p.check(v['contract'],r))

    def test_invalid_map(self):
        c = copy.deepcopy(p.fixtures()['identity_alignment'])
        c['right']['rows'] = [1,1]
        with self.assertRaises(ValueError):
            p.analyze(c)

    def test_anchor(self):
        self.assertTrue(p.verify(self.data,self.data['body_sha256']))
        with self.assertRaises(ValueError):
            p.verify(self.data,'0'*64)


if __name__ == '__main__':
    unittest.main()
