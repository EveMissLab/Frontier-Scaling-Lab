import copy
import itertools
import unittest
from fractions import Fraction as F
from unittest.mock import patch
from fsl_rai_gse import phase_spectrum as p, phase
from fsl_rai_gse.experiment import digest


class TestPhaseSpectrum(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = p.report()
        cls.cases = cls.data['cases']

    def cert(self,k):
        return self.cases[k]['certificate']

    def test_exact_metrics(self):
        expected = {'hidden_pair':('1','1','0','1'), 'hidden_triple':('1','1','0','1'),
                    'uniform_point':('3/4','1/2','1/2','1/2'), 'half_uniform':('1/2','1/2','1/2','1/2'),
                    'reversed_pair':('1','1','0','1'), 'equal_laws':('0','0','0','0'), 'tree_quotient':('0','0','0','0')}
        for k,v in expected.items():
            a,b = self.cert(k)['metrics']
            self.assertEqual((a['tv'],a['max_parity_tv'],a['coordinate_max_tv'],b['coordinate_max_tv']),v)

    def test_hidden_proper_marginals(self):
        for k in ('hidden_pair','hidden_triple'):
            c = self.cases[k]['contract']
            r,a,b,_ = p.specification(c)
            for mask in range(1,(1<<r)-1):
                for y in range(1<<r):
                    self.assertEqual(sum(v for x,v in enumerate(a) if x&mask==y),sum(v for x,v in enumerate(b) if x&mask==y))

    def test_p04_graph_quotient(self):
        edges = phase.BOWTIE
        laws = []
        for k in (0,1):
            states = [s for s in range(64) if sum(phase.signature(5,edges,s))%2==k]
            law = phase.law(states,lambda s:sum(x<<j for j,x in enumerate(phase.signature(5,edges,s))))
            laws.append([str(law.get(x,0)) for x in range(4)])
        c = self.cases['hidden_pair']['contract']
        self.assertEqual(laws,[c['p'],c['q']])

    def test_all_gl3(self):
        c = self.cases['hidden_triple']['contract']
        valid = 0
        visible = 0
        for basis in itertools.product(range(1,8),repeat=3):
            try:
                p.specification(dict(c,basis=list(basis)))
            except ValueError:
                continue
            valid += 1
            a,b = p.analyze(dict(c,basis=list(basis)))['metrics']
            self.assertEqual(a['absolute_spectrum'],b['absolute_spectrum'])
            self.assertEqual(a['tv'],b['tv'])
            visible += b['coordinate_max_tv']=='1'
        self.assertEqual((valid,visible),(168,72))

    def test_every_parity_observation(self):
        for case in self.cases.values():
            r,a,b,_ = p.specification(case['contract'])
            s = case['certificate']['spectra'][0]
            for mask in range(1,1<<r):
                x = sum(v for i,v in enumerate(a) if p.parity(i&mask))
                y = sum(v for i,v in enumerate(b) if p.parity(i&mask))
                self.assertEqual(abs(x-y),abs(F(s[mask]))/2)

    def test_peak_does_not_determine_tv(self):
        a,b = [self.cert(k)['metrics'][0] for k in ('uniform_point','half_uniform')]
        self.assertEqual(a['max_parity_tv'],b['max_parity_tv'])
        self.assertNotEqual(a['tv'],b['tv'])

    def test_signed_spectrum_not_absolute(self):
        a,b = [self.cert(k) for k in ('hidden_pair','reversed_pair')]
        self.assertEqual(a['metrics'],b['metrics'])
        self.assertEqual(list(map(F,a['spectra'][0])),[-F(x) for x in b['spectra'][0]])

    def test_rank_zero_and_equal(self):
        for k in ('equal_laws','tree_quotient'):
            self.assertTrue(all(F(x)==0 for x in self.cert(k)['spectra'][0]))
            self.assertEqual(self.cert(k)['metrics'][0]['tv'],'0')

    def test_point_pairs(self):
        for x,y in itertools.product(range(8),repeat=2):
            c = {'rank':3,'p':[int(i==x) for i in range(8)],'q':[int(i==y) for i in range(8)],'basis':[1,3,7]}
            a = p.analyze(c)['metrics'][0]
            self.assertEqual(a['tv'],str(int(x!=y)))
            self.assertEqual(a['max_parity_tv'],a['tv'])

    def test_no_generator(self):
        with patch('fsl_rai_gse.phase_spectrum.transform',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.phase_spectrum.analyze',side_effect=RuntimeError('disabled')):
            self.assertTrue(p.verify(self.data))

    def test_tampered_spectrum(self):
        c = copy.deepcopy(self.cert('hidden_pair'))
        c['spectra'][0][3] = '0'
        self.assertFalse(p.check(self.cases['hidden_pair']['contract'],c))

    def test_tampered_metric_or_permutation(self):
        v = self.cases['hidden_pair']
        c = copy.deepcopy(v['certificate'])
        c['metrics'][0]['coordinate_max_tv'] = '1'
        self.assertFalse(p.check(v['contract'],c))
        c = copy.deepcopy(v['certificate'])
        c['permutation'].reverse()
        self.assertFalse(p.check(v['contract'],c))

    def test_invalid_contract(self):
        c = self.cases['hidden_pair']['contract']
        for bad in (dict(c,rank=True),dict(c,basis=[1,1]),dict(c,basis=[1,4]),dict(c,p=[1,1,0,0]),dict(c,p=[-1,2,0,0]),dict(c,p=[0.5,0,0,'1/2'])):
            with self.assertRaises(ValueError):
                p.specification(bad)

    def test_contract_substitution(self):
        v = copy.deepcopy(self.data)
        v['cases']['hidden_pair']['contract']['basis'] = [1,2]
        v['body_sha256'] = digest({k:x for k,x in v.items() if k!='body_sha256'})
        with self.assertRaises(ValueError):
            p.verify(v)

    def test_anchor_and_coverage(self):
        self.assertTrue(p.verify(self.data,self.data['body_sha256']))
        with self.assertRaises(ValueError):
            p.verify(self.data,'0'*64)
        v = copy.deepcopy(self.data)
        del v['cases']['tree_quotient']
        v['body_sha256'] = digest({k:x for k,x in v.items() if k!='body_sha256'})
        with self.assertRaises(ValueError):
            p.verify(v)


if __name__ == '__main__':
    unittest.main()
