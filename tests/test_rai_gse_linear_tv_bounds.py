import copy
import itertools
import unittest
from collections import defaultdict
from fractions import Fraction as F
from unittest.mock import patch
from fsl_rai_gse import linear_tv_bounds as p, joint_projection_bounds as b
from fsl_rai_gse.experiment import digest


class TestLinearTVBounds(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = p.report()
        cls.cases = cls.data['cases']

    def test_ranges(self):
        expected = {'balanced':['0','1'],'biased':['0','1/5'],'parity_interval':['1/2','1'],
                    'unobserved':['0','1'],'fixed_first':['0','1/2'],'weighted_mean':['1/2','3/4'],
                    'interior_minimum':['1/6','2/3'],'five_states':['0','1/4'],
                    'interval_conflict':None,'equality_conflict':None,'zero_dimension':['0','0']}
        self.assertEqual({k:v['certificate']['bounds'] for k,v in self.cases.items()},expected)

    def test_counts(self):
        cs = [v['certificate'] for v in self.cases.values()]
        self.assertEqual((len(cs),sum(v['bounds'] is not None for v in cs)),(11,9))
        self.assertEqual((sum(v['bases'] for v in cs),sum(v['candidates'] for v in cs)),(284,38))

    def test_all_replays(self):
        for v in self.cases.values():
            self.assertTrue(p.check(v['contract'],v['certificate']))

    def test_interior_minimum(self):
        r = self.cases['interior_minimum']['certificate']
        self.assertEqual(r['witnesses']['lower']['q'],['1/3']*3)
        self.assertEqual(r['bounds'][0],'1/6')
        fixed = [F(1,2),F(1,3),F(1,6)]
        endpoint_values = [sum(abs(x-y) for x,y in zip(fixed,q))/2 for q in ([0,1,0],[F(1,2),0,F(1,2)])]
        self.assertTrue(all(x>F(r['bounds'][0]) for x in endpoint_values))

    def test_p36_crosscheck(self):
        def rows(c):
            return [[[1,1,0,0],c['a'],c['a']],[[1,0,1,0],c['b'],c['b']],[[0,1,1,0],*c['parity']]]
        for c in b.fixtures().values():
            r = p.analyze({'n':4,'p':rows(c['p']),'q':rows(c['q'])})
            self.assertEqual(r['bounds'],b.analyze(c)['bounds'])

    def test_three_state_grid(self):
        laws = [tuple(F(x,4) for x in v) for v in itertools.product(range(5),repeat=3) if sum(v)==4]
        groups = defaultdict(list)
        for v in laws:
            groups[v[0]].append(v)
        self.assertEqual((len(laws),len(groups)),(15,5))
        for a,u in groups.items():
            for c,v in groups.items():
                result = p.analyze({'n':3,'p':[[[1,0,0],str(a),str(a)]], 'q':[[[1,0,0],str(c),str(c)]]})
                ds = [sum(abs(x-y) for x,y in zip(i,j))/2 for i,j in itertools.product(u,v)]
                self.assertEqual(list(map(F,result['bounds'])),[min(ds),max(ds)])

    def test_swap_and_relabel(self):
        for v in self.cases.values():
            c = v['contract']
            self.assertEqual(p.analyze(dict(c,p=c['q'],q=c['p']))['bounds'],v['certificate']['bounds'])
            def permute(rows):
                return [[r[::-1],l,u] for r,l,u in rows]
            self.assertEqual(p.analyze(dict(c,p=permute(c['p']),q=permute(c['q'])))['bounds'],v['certificate']['bounds'])

    def test_redundant_equality_and_constant(self):
        c = p.fixtures()['weighted_mean']
        self.assertEqual(p.analyze(dict(c,p=c['p']*2))['bounds'],['1/2','3/4'])
        c = dict(c,p=c['p']+[[[1,1,1],0,'1/2']])
        self.assertEqual(p.analyze(c)['reason'],'constant_conflict')

    def test_implicit_lower_dimension(self):
        c = {'n':3,'p':[[[1,0,0],'1/2',1],[[0,1,0],'1/2',1]],
             'q':[[[1,0,0],'1/2','1/2'],[[0,1,0],'1/2','1/2']]}
        self.assertEqual(p.analyze(c)['bounds'],['0','0'])

    def test_witness_check_without_enumeration(self):
        with patch('fsl_rai_gse.linear_tv_bounds.arrangement',side_effect=RuntimeError('disabled')):
            for v in self.cases.values():
                if v['certificate']['bounds'] is not None:
                    self.assertTrue(p.check_witnesses(v['contract'],v['certificate']))

    def test_tampered_result(self):
        v = self.cases['biased']
        for k,x in [('bounds',['0','1']),('bases',0),('candidates',0),('status','point')]:
            r = copy.deepcopy(v['certificate']); r[k] = x
            self.assertFalse(p.check(v['contract'],r))
        r = copy.deepcopy(v['certificate']); r['witnesses']['upper']['p'] = ['0']*4
        self.assertFalse(p.check(v['contract'],r))

    def test_inconsistent_not_zero(self):
        for k in ('interval_conflict','equality_conflict'):
            v = self.cases[k]
            r = copy.deepcopy(v['certificate']); r['bounds'] = ['0','0']
            self.assertFalse(p.check(v['contract'],r))

    def test_limits(self):
        for c in ({'n':True,'p':[],'q':[]},{'n':4,'p':[],'q':[]},
                  {'n':2,'p':[[[1,0],0.5,1]],'q':[]},
                  {'n':2,'p':[[[1,0],1,0]],'q':[]}):
            with self.assertRaises(ValueError):
                p.analyze(c)
        with patch('fsl_rai_gse.linear_tv_bounds.MAX_BASES',1):
            with self.assertRaises(ValueError):
                p.analyze(p.fixtures()['unobserved'])

    def test_anchor_and_substitution(self):
        self.assertTrue(p.verify(self.data,self.data['body_sha256']))
        with self.assertRaises(ValueError):
            p.verify(self.data,'0'*64)
        r = copy.deepcopy(self.data)
        r['cases']['weighted_mean']['contract']['p'][0][1] = 0
        r['body_sha256'] = digest({k:v for k,v in r.items() if k!='body_sha256'})
        with self.assertRaises(ValueError):
            p.verify(r)


if __name__ == '__main__':
    unittest.main()
