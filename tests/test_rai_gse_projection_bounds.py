import copy
import itertools
import unittest
from fractions import Fraction as F
from unittest.mock import patch
from fsl_rai_gse import projection_bounds as p
from fsl_rai_gse.experiment import digest


class TestProjectionBounds(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = p.report()
        cls.cases = cls.data['cases']

    def test_exact_ranges(self):
        expected = [('0','1'),('1/2','1'),('1','1'),('1/2','1/2'),('1/4','1/2'),
                    ('0','0'),('0','1'),('0','0'),('3/4','1')]
        self.assertEqual([(v['certificate']['bounds']['lower'],v['certificate']['bounds']['upper'])
                          for v in self.cases.values()],expected)

    def test_all_direct(self):
        for v in self.cases.values():
            self.assertTrue(p.check(v['contract'],v['certificate']))

    def test_singleton_overlap(self):
        b = self.cases['mixed_fibers']['certificate']['bounds']
        self.assertEqual((b['forced_overlap'],b['width']),('1/2','1/4'))

    def test_intermediate_values(self):
        for v in self.cases.values():
            c,r = v['contract'],v['certificate']
            m,a,b = p.specification(c)
            x = list(map(F,r['lower_witness']['p']))
            lo,hi = (list(map(F,r[k]['q'])) for k in ('lower_witness','upper_witness'))
            for j in range(9):
                t = F(j,8)
                y = [(1-t)*u+t*v for u,v in zip(lo,hi)]
                self.assertEqual(p.push(m,y,len(b)),b)
                self.assertTrue(F(r['bounds']['lower'])<=p.tv(x,y)<=F(r['bounds']['upper']))

    def test_exhaustive_half_grid(self):
        # All 15 canonical partitions of four labelled states; ten half-grid laws.
        maps = [m for m in itertools.product(range(4),repeat=4)
                if m[0]==0 and all(m[i]<=1+max(m[:i]) for i in range(1,4))]
        laws = [tuple(F(x,2) for x in v) for v in itertools.product(range(3),repeat=4) if sum(v)==2]
        self.assertEqual((len(maps),len(laws)),(15,10))
        for m in maps:
            k = max(m)+1
            extrema = {}
            for a,b in itertools.product(laws,repeat=2):
                key = tuple(p.push(m,a,k)),tuple(p.push(m,b,k))
                extrema.setdefault(key,[]).append(p.tv(a,b))
            for (a,b),values in extrema.items():
                r = p.bounds(m,a,b)
                self.assertEqual((F(r['lower']),F(r['upper'])),(min(values),max(values)))

    def test_full_linear_projection(self):
        for r in range(1,5):
            for k in range(r+1):
                m = [x%2**k for x in range(2**r)]
                a = [F(1,2**k)]*2**k
                b = p.bounds(m,a,a)
                self.assertEqual(b['upper'],'0' if k==r else '1')

    def test_no_generators(self):
        with patch('fsl_rai_gse.projection_bounds.witness',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.projection_bounds.bounds',side_effect=RuntimeError('disabled')):
            self.assertTrue(p.verify(self.data))

    def test_bad_bounds(self):
        v = self.cases['mixed_fibers']
        for key,value in [('upper','1'),('lower','0'),('width','0'),('forced_overlap','0')]:
            r = copy.deepcopy(v['certificate'])
            r['bounds'][key] = value
            self.assertFalse(p.check(v['contract'],r))

    def test_bad_witness(self):
        v = self.cases['same_projection']
        r = copy.deepcopy(v['certificate'])
        r['upper_witness']['q'] = r['upper_witness']['p']
        self.assertFalse(p.check(v['contract'],r))
        r = copy.deepcopy(v['certificate'])
        r['lower_witness']['q'] = ['1','0','0','0']
        self.assertFalse(p.check(v['contract'],r))

    def test_invalid_contract(self):
        c = p.fixtures()['same_projection']
        for bad in (dict(c,mapping=[]),dict(c,mapping=[0,2,2]),dict(c,mapping=[0,True]),
                    dict(c,a=[1,1]),dict(c,a=[0.5,0.5]),dict(c,b=['-1','2'])):
            with self.assertRaises(ValueError):
                p.specification(bad)

    def test_anchor(self):
        self.assertTrue(p.verify(self.data,self.data['body_sha256']))
        with self.assertRaises(ValueError):
            p.verify(self.data,'0'*64)

    def test_substituted_contract(self):
        r = copy.deepcopy(self.data)
        r['cases']['same_projection']['contract']['mapping'] = [0,0,1,1]
        r['body_sha256'] = digest({k:v for k,v in r.items() if k!='body_sha256'})
        with self.assertRaises(ValueError):
            p.verify(r)


if __name__ == '__main__':
    unittest.main()
