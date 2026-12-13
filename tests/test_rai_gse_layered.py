import copy
import unittest
from unittest.mock import patch
from fsl_rai_gse import layered as p
from fsl_rai_gse.experiment import digest


class TestLayered(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = p.report()
        cls.cases = cls.data['cases']

    def model(self, name, model='broad'):
        return self.cases[name]['certificate']['models'][model]

    def test_first_conflict_layers(self):
        expected = {'common_conflict':'common','model_conflict':'model','mixed_conflict':'observation',
                    'duplicate_source':'observation','cross_layer_source':'model','observation_conflict':'observation','empty_contract':None}
        for k,v in expected.items():
            name = 'strict' if k in ('model_conflict','mixed_conflict','cross_layer_source') else 'broad'
            self.assertEqual(self.model(k,name)['interpretation']['first_conflict_layer'],v)

    def test_common_background(self):
        m = self.model('common_conflict')
        self.assertEqual(m['relative']['cores'][0]['ids'],[])
        self.assertEqual(m['relative']['minimal_withdrawals'],[])
        self.assertEqual([v['ids'] for v in m['full']['cores']],[['C','D'],['D','E']])

    def test_model_control(self):
        self.assertEqual(self.model('model_conflict')['full']['cores'],[])
        m = self.model('model_conflict','strict')
        self.assertEqual(m['interpretation']['stages'],{'common':'compatible','model':'inconsistent','observation':'inconsistent'})
        self.assertEqual(m['interpretation']['relative_observation_cores'],[[]])

    def test_mixed_core(self):
        m = self.model('mixed_conflict','strict')
        self.assertEqual([v['ids'] for v in m['full']['cores']],[['C','E','M']])
        self.assertEqual(m['interpretation']['core_layers'],[['common','model','observation']])
        self.assertEqual(m['relative']['minimal_withdrawals'],[['E']])
        self.assertEqual(self.model('mixed_conflict')['full']['cores'],[])

    def test_duplicate_source(self):
        m = self.model('duplicate_source')
        self.assertEqual(m['interpretation']['relative_observation_cores'],[['E1'],['E2']])
        self.assertEqual(m['relative']['minimal_withdrawals'],[['E1','E2']])
        self.assertEqual(m['interpretation']['source_cores'],[['instrument','prior']])
        self.assertEqual(m['interpretation']['source_withdrawal_sets'],[['instrument'],['prior']])

    def test_cross_layer_source(self):
        m = self.model('cross_layer_source','strict')
        self.assertEqual(m['interpretation']['source_cores'],[['shared']])
        self.assertEqual(m['interpretation']['source_withdrawal_sets'],[['shared']])
        self.assertEqual(m['relative']['minimal_withdrawals'],[])

    def test_observation_only(self):
        m = self.model('observation_conflict')
        self.assertEqual(m['interpretation']['relative_observation_cores'],[['E1','E2']])
        self.assertEqual(m['interpretation']['source_withdrawal_sets'],[['instrument1'],['instrument2']])

    def test_empty_contract(self):
        m = self.model('empty_contract')
        self.assertEqual(m['interpretation']['source_cores'],[])
        self.assertEqual(m['interpretation']['source_withdrawal_sets'],[[]])

    def test_direct_without_solver(self):
        with patch('fsl_rai_gse.fiber.analyze',side_effect=RuntimeError('disabled')):
            self.assertTrue(p.verify(self.data))

    def test_projection_counts(self):
        models = [m for v in self.cases.values() for m in v['certificate']['models'].values()]
        self.assertEqual(len(models),9)
        self.assertEqual(sum(len(m[s][k]) for m in models for s in ('full','relative') for k in ('cores','maxima')),40)

    def test_tampered_layer_interpretation(self):
        v = self.cases['mixed_conflict']
        for field,val in [('first_conflict_layer','common'),('core_layers',[['observation']]),('relative_observation_cores',[])]:
            c = copy.deepcopy(v['certificate'])
            c['models']['strict']['interpretation'][field] = val
            self.assertFalse(p.check(v['contract'],c))

    def test_tampered_sources(self):
        v = self.cases['duplicate_source']
        for field,val in [('source_cores',[]),('source_withdrawal_sets',[[]])]:
            c = copy.deepcopy(v['certificate'])
            c['models']['broad']['interpretation'][field] = val
            self.assertFalse(p.check(v['contract'],c))

    def test_missing_core_or_model(self):
        v = self.cases['model_conflict']
        c = copy.deepcopy(v['certificate'])
        del c['models']['broad']
        self.assertFalse(p.check(v['contract'],c))
        c = copy.deepcopy(v['certificate'])
        c['models']['strict']['full']['cores'].pop()
        self.assertFalse(p.check(v['contract'],c))

    def test_invalid_contract(self):
        c = p.fixtures()['mixed_conflict']
        for bad in (dict(c,n=True),dict(c,models={}),dict(c,observations=c['common']),dict(c,observations=[dict(c['observations'][0],source='')])):
            with self.assertRaises(ValueError):
                p.specification(bad)

    def test_anchor_and_contract(self):
        self.assertTrue(p.verify(self.data,self.data['body_sha256']))
        with self.assertRaises(ValueError):
            p.verify(self.data,'0'*64)
        r = copy.deepcopy(self.data)
        r['cases']['duplicate_source']['contract']['observations'][0]['source'] = 'changed'
        r['body_sha256'] = digest({k:v for k,v in r.items() if k!='body_sha256'})
        with self.assertRaises(ValueError):
            p.verify(r)


if __name__ == '__main__':
    unittest.main()
