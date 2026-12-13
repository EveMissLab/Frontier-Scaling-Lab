import copy
import itertools
import unittest
from unittest.mock import patch
from fsl_rai_gse import spectral_observation as p
from fsl_rai_gse.experiment import digest


class TestSpectralObservation(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = p.report()
        cls.cases = cls.data['cases']

    def cert(self,k):
        return self.cases[k]['certificate']

    def test_metrics(self):
        expected = [(4,4,3,'0','0','1'),(8,0,3,'1','1','1'),(1,3,0,'0','0','1'),
                    (4,4,2,'1/2','3/4','3/4'),(4,4,2,'1/2','3/4','1'),
                    (3,1,2,'1/2','1/2','3/4'),(1,0,0,'0','0','0')]
        fields = ('observation_rank','nullity','binary_span_rank','observed_peak_tv','projection_tv','actual_fixture_tv')
        for k,v in zip(self.cases,expected):
            self.assertEqual(tuple(self.cert(k)['metrics'][a] for a in fields),v)

    def test_binary_basis_not_complete(self):
        m = self.cert('coordinates_only')['metrics']
        self.assertEqual(m['binary_span_rank'],3)
        self.assertFalse(m['global_identification'])
        self.assertEqual(m['missing'],[3,5,6,7])
        self.assertEqual(m['max_equal_observation_tv'],'1')

    def test_same_observations_distinct_full_distance(self):
        a,b = (self.cert(k) for k in ('joint_projection','same_projection_hidden'))
        self.assertEqual(a['observations'],b['observations'])
        self.assertEqual(a['projected_laws'],b['projected_laws'])
        self.assertEqual(a['metrics']['certified_lower_tv'],b['metrics']['certified_lower_tv'])
        self.assertNotEqual(a['metrics']['actual_fixture_tv'],b['metrics']['actual_fixture_tv'])

    def test_full_spectrum(self):
        m = self.cert('full_spectrum')['metrics']
        self.assertTrue(m['global_identification'])
        self.assertEqual(m['max_equal_observation_tv'],'0')
        self.assertEqual(self.cert('full_spectrum')['hidden_witnesses'],[])

    def test_rank_zero(self):
        self.assertEqual(self.cert('rank_zero')['projected_laws'],[['1'],['1']])
        self.assertTrue(self.cert('rank_zero')['metrics']['global_identification'])

    def test_all_128_character_subsets(self):
        for k in range(8):
            for obs in itertools.combinations(range(1,8),k):
                c = dict(p.fixtures()['coordinates_only'],observed=list(obs),projection=[])
                r = p.analyze(c)
                self.assertEqual((r['metrics']['observation_rank'],r['metrics']['nullity']),(k+1,7-k))
                self.assertEqual(len(r['hidden_witnesses']),7-k)
                self.assertEqual(r['metrics']['max_equal_observation_tv'],'0' if k==7 else '1')

    def test_all_hidden_witnesses(self):
        self.assertEqual(sum(len(v['certificate']['hidden_witnesses']) for v in self.cases.values()),16)
        for v in self.cases.values():
            self.assertTrue(p.check(v['contract'],v['certificate']))

    def test_joint_characters_required(self):
        c = p.fixtures()['coordinates_only']
        with self.assertRaises(ValueError):
            p.analyze(dict(c,projection=[1,2]))
        with self.assertRaises(ValueError):
            p.analyze(dict(c,observed=[1,2,3],projection=[1,2,3]))

    def test_projection_order(self):
        c = p.fixtures()['joint_projection']
        a = p.analyze(c)
        b = p.analyze(dict(c,projection=[2,1]))
        self.assertEqual(a['metrics'],b['metrics'])
        self.assertEqual(a['observations'],b['observations'])

    def test_no_generators(self):
        with patch('fsl_rai_gse.phase_spectrum.transform',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.spectral_observation.witness',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.fiber.analyze',side_effect=RuntimeError('disabled')):
            self.assertTrue(p.verify(self.data))

    def test_tampered_metrics(self):
        v = self.cases['coordinates_only']
        for k,x in [('observation_rank',8),('global_identification',True),('certified_lower_tv','1')]:
            r = copy.deepcopy(v['certificate'])
            r['metrics'][k] = x
            self.assertFalse(p.check(v['contract'],r))

    def test_tampered_observation_projection(self):
        v = self.cases['joint_projection']
        r = copy.deepcopy(v['certificate'])
        r['observations'][0][1] = '1'
        self.assertFalse(p.check(v['contract'],r))
        r = copy.deepcopy(v['certificate'])
        r['projected_laws'][0][0] = '1'
        self.assertFalse(p.check(v['contract'],r))

    def test_tampered_or_missing_witness(self):
        v = self.cases['coordinates_only']
        r = copy.deepcopy(v['certificate'])
        r['hidden_witnesses'].pop()
        self.assertFalse(p.check(v['contract'],r))
        r = copy.deepcopy(v['certificate'])
        r['hidden_witnesses'][0]['q'] = r['hidden_witnesses'][0]['p']
        self.assertFalse(p.check(v['contract'],r))

    def test_invalid_contracts(self):
        c = p.fixtures()['coordinates_only']
        for bad in (dict(c,rank=True),dict(c,observed=[0,1]),dict(c,observed=[1,1]),dict(c,observed=[2,1]),dict(c,observed=[8]),dict(c,p=[1]*8),dict(c,projection=[True])):
            with self.assertRaises(ValueError):
                p.specification(bad)

    def test_anchor_and_substitution(self):
        self.assertTrue(p.verify(self.data,self.data['body_sha256']))
        with self.assertRaises(ValueError):
            p.verify(self.data,'0'*64)
        r = copy.deepcopy(self.data)
        r['cases']['coordinates_only']['contract']['observed'] = [1,2,3,4]
        r['body_sha256'] = digest({k:v for k,v in r.items() if k!='body_sha256'})
        with self.assertRaises(ValueError):
            p.verify(r)


if __name__ == '__main__':
    unittest.main()
