import copy
import itertools
import unittest
from collections import defaultdict
from fractions import Fraction as F
from unittest.mock import patch
from fsl_rai_gse import joint_projection_bounds as p
from fsl_rai_gse.experiment import digest


class TestJointProjectionBounds(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = p.report()
        cls.cases = cls.data['cases']

    def test_ranges(self):
        expected = [['0','1'],['0','1/5'],['1/10','2/5'],['4/5','9/10'],
                    ['1','1'],['1/2','1'],['0','0'],['1/4','1/4'],None]
        self.assertEqual([v['certificate']['bounds'] for v in self.cases.values()],expected)

    def test_direct_checks(self):
        for v in self.cases.values():
            self.assertTrue(p.check(v['contract'],v['certificate']))

    def test_all_quarter_grid_marginals(self):
        laws = [tuple(F(x,4) for x in v) for v in itertools.product(range(5),repeat=4) if sum(v)==4]
        groups = defaultdict(list)
        for v in laws:
            groups[v[0]+v[1],v[0]+v[2]].append(v)
        self.assertEqual((len(laws),len(groups)),(35,25))
        for (a,b),u in groups.items():
            for (c,d),v in groups.items():
                contract = {'p':{'a':str(a),'b':str(b),'parity':[0,1]},
                            'q':{'a':str(c),'b':str(d),'parity':[0,1]}}
                distances = [sum(abs(i-j) for i,j in zip(x,y))/2 for x,y in itertools.product(u,v)]
                self.assertEqual(list(map(F,p.analyze(contract)['bounds'])),[min(distances),max(distances)])

    def test_balanced_parity_grid(self):
        vals = [F(i,4) for i in range(5)]
        intervals = list(itertools.combinations_with_replacement(vals,2))
        for (l,u),(L,U) in itertools.product(intervals,repeat=2):
            c = {'p':{'a':'1/2','b':'1/2','parity':list(map(str,(l,u)))},
                 'q':{'a':'1/2','b':'1/2','parity':list(map(str,(L,U)))}}
            self.assertEqual(list(map(F,p.analyze(c)['bounds'])),[max(F(0),l-U,L-u),max(u-L,U-l)])

    def test_swap(self):
        for c in p.fixtures().values():
            self.assertEqual(p.analyze(c)['bounds'],p.analyze({'p':c['q'],'q':c['p']})['bounds'])

    def test_interpolation(self):
        for v in self.cases.values():
            r = v['certificate']
            if r['status']=='inconsistent':
                continue
            lo,hi = map(F,r['bounds'])
            for j in range(9):
                s = F(j,8)
                a,b = [tuple((1-s)*F(x)+s*F(y) for x,y in zip(r['witnesses']['lower'][k],r['witnesses']['upper'][k])) for k in ('p','q')]
                self.assertTrue(lo<=sum(abs(x-y) for x,y in zip(a,b))/2<=hi)

    def test_no_generators(self):
        with patch('fsl_rai_gse.joint_projection_bounds.witness',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.joint_projection_bounds.distance',side_effect=RuntimeError('disabled')):
            self.assertTrue(p.verify(self.data))

    def test_bad_bounds(self):
        v = self.cases['biased_equal']
        for k,x in [('bounds',['0','1']),('status','point'),('difference_interval',['0','0']),('parameter_intervals',[])]:
            r = copy.deepcopy(v['certificate'])
            r[k] = x
            self.assertFalse(p.check(v['contract'],r))

    def test_bad_witness(self):
        v = self.cases['balanced']
        r = copy.deepcopy(v['certificate'])
        r['witnesses']['upper']['q'] = r['witnesses']['upper']['p']
        self.assertFalse(p.check(v['contract'],r))

    def test_inconsistent_not_interval(self):
        v = self.cases['incompatible_parity']
        r = copy.deepcopy(v['certificate'])
        r['bounds'] = ['0','1']
        self.assertFalse(p.check(v['contract'],r))

    def test_bad_contracts(self):
        for bad in ({'a':True,'b':0,'parity':[0,1]},{'a':0.5,'b':0,'parity':[0,1]},
                    {'a':2,'b':0,'parity':[0,1]},{'a':0,'b':0,'parity':[1,0]}):
            with self.assertRaises(ValueError):
                p.analyze({'p':bad,'q':p.fixtures()['balanced']['q']})

    def test_report_anchor_and_substitution(self):
        self.assertTrue(p.verify(self.data,self.data['body_sha256']))
        with self.assertRaises(ValueError):
            p.verify(self.data,'0'*64)
        r = copy.deepcopy(self.data)
        r['cases']['balanced']['contract']['p']['a'] = 0
        r['body_sha256'] = digest({k:v for k,v in r.items() if k!='body_sha256'})
        with self.assertRaises(ValueError):
            p.verify(r)


if __name__ == '__main__':
    unittest.main()
