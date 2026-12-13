import copy
import unittest
from collections import Counter
from unittest.mock import patch
from fsl_rai_gse import exclusion as ex, revision
from fsl_rai_gse.experiment import digest


class TestExclusion(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = ex.report()
        cls.cases = cls.data['cases']

    def snaps(self, k):
        return self.cases[k]['certificate']['snapshots']

    def model(self, k, i, name='broad'):
        return self.snaps(k)[i]['models'][name]

    def test_overlap_complete_cores_and_repairs(self):
        d = self.model('overlapping_cores',4)
        self.assertEqual([v['ids'] for v in d['cores']], [['W','Z'],['X','Y','Z']])
        self.assertEqual([v['ids'] for v in d['maxima']], [['X','Z'],['Y','Z'],['W','X','Y']])
        self.assertEqual(d['minimal_withdrawals'], [['Z'],['W','X'],['W','Y']])

    def test_overlap_transition(self):
        s = self.snaps('overlapping_cores')
        self.assertEqual(s[5]['removed'], ['W'])
        self.assertEqual(s[5]['transitions']['broad']['unhit_prior_cores'], [['X','Y','Z']])
        self.assertEqual(s[6]['transitions']['broad']['outcome'], 'restored')
        self.assertEqual([c['ids'] for c in s[7]['models']['broad']['cores']], [['X2','Y','Z']])

    def test_replacement_creates_new_core(self):
        s = self.snaps('replacement_new_core')
        self.assertEqual(s[2]['removed'], ['E1'])
        self.assertEqual(s[2]['added'], ['E2'])
        self.assertTrue(s[2]['transitions']['broad']['prior_remainder_compatible'])
        self.assertEqual(s[2]['transitions']['broad']['outcome'], 'still_excluded')
        self.assertEqual([v['ids'] for v in s[2]['models']['broad']['cores']], [['E2']])

    def test_permanent_background(self):
        for s in self.snaps('permanent_background'):
            d = s['models']['impossible']
            self.assertEqual([v['ids'] for v in d['cores']], [[]])
            self.assertEqual(d['maxima'], [])
            self.assertEqual(d['minimal_withdrawals'], [])
        self.assertEqual(self.snaps('permanent_background')[-1]['transitions']['impossible']['unhit_prior_cores'], [[]])

    def test_duplicate_evidence(self):
        d = self.model('duplicate_support',2,'high')
        self.assertEqual([v['ids'] for v in d['cores']], [['E1'],['E2']])
        self.assertEqual(d['minimal_withdrawals'], [['E1','E2']])
        self.assertEqual(self.model('duplicate_support',3,'high')['minimal_withdrawals'], [['E2']])
        self.assertEqual(self.snaps('duplicate_support')[4]['transitions']['high']['outcome'], 'restored')

    def test_compatible_empty_withdrawal(self):
        d = self.model('relax_extremum',1)
        self.assertEqual(d['cores'], [])
        self.assertEqual(d['minimal_withdrawals'], [[]])
        self.assertEqual([m['ids'] for m in d['maxima']], [['E1']])

    def test_all_minimal_hitting_sets(self):
        for case in self.cases.values():
            for s in case['certificate']['snapshots']:
                for d in s['models'].values():
                    cores = [set(e['ids']) for e in d['cores']]
                    hits = [r for r in ex.subsets(s['active']) if all(r & c for c in cores)]
                    minimal = [r for r in hits if not any(q < r for q in hits)]
                    self.assertEqual(d['minimal_withdrawals'], ex.ordered(minimal))

    def test_all_transitions_against_p16(self):
        for k,c in revision.fixtures().items():
            p16 = revision.analyze(c)['snapshots']
            for a,b in zip(p16,self.snaps(k)):
                self.assertEqual(a['active'],b['active'])
                self.assertEqual(a['restored_models'], sorted(k for k,v in b['transitions'].items() if v['outcome']=='restored'))
                self.assertEqual(a['metrics']['excluded_inconsistent'], sorted(k for k,v in b['models'].items() if v['cores']))

    def test_counts(self):
        snaps = [s for c in self.cases.values() for s in c['certificate']['snapshots']]
        models = [d for s in snaps for d in s['models'].values()]
        self.assertEqual((len(snaps),len(models),sum(len(d['cores']) for d in models),sum(len(d['maxima']) for d in models)), (31,45,19,50))
        self.assertEqual(sum(2**len(s['active'])*len(s['models']) for s in snaps),111)
        self.assertEqual(Counter(v['outcome'] for s in snaps for v in s['transitions'].values()),
                         {'initial_compatible':9,'initial_excluded':1,'still_compatible':12,'still_excluded':7,'newly_excluded':9,'restored':7})

    def test_direct_and_solver_disabled(self):
        with patch('fsl_rai_gse.fiber.analyze', side_effect=RuntimeError('solver disabled')):
            self.assertTrue(ex.verify(self.data))

    def test_prefixes(self):
        for case in self.cases.values():
            c = case['contract']
            for i,s in enumerate(case['certificate']['snapshots']):
                self.assertEqual(ex.analyze(dict(c,events=c['events'][:i]))['snapshots'][-1],s)

    def test_omitted_core_maximum_and_withdrawal(self):
        case = self.cases['overlapping_cores']
        for key in ('cores','maxima','minimal_withdrawals'):
            c = copy.deepcopy(case['certificate'])
            c['snapshots'][4]['models']['broad'][key].pop()
            self.assertFalse(ex.check(case['contract'],c))

    def test_forged_transition(self):
        case = self.cases['replacement_new_core']
        for key,val in [('outcome','restored'),('prior_remainder_compatible',False),('unhit_prior_cores',[['E1']])]:
            c = copy.deepcopy(case['certificate'])
            c['snapshots'][2]['transitions']['broad'][key] = val
            self.assertFalse(ex.check(case['contract'],c))

    def test_tampered_dual_and_feasible_witness(self):
        case = self.cases['overlapping_cores']
        c = copy.deepcopy(case['certificate'])
        d = c['snapshots'][4]['models']['broad']['cores'][0]['certificate']
        d['dual'] = ['0']*len(d['dual'])
        self.assertFalse(ex.check(case['contract'],c))
        c = copy.deepcopy(case['certificate'])
        c['snapshots'][4]['models']['broad']['maxima'][0]['certificate']['lower']['p'] = ['0','0','0']
        self.assertFalse(ex.check(case['contract'],c))

    def test_invalid_history_and_missing_model(self):
        case = self.cases['restore_and_switch']
        c = copy.deepcopy(case['certificate'])
        del c['snapshots'][1]['models']['high']
        self.assertFalse(ex.check(case['contract'],c))
        c = copy.deepcopy(case['contract'])
        c['events'].append(c['events'][0])
        with self.assertRaises(ValueError):
            ex.analyze(c)

    def test_anchor_and_report_contract(self):
        self.assertTrue(ex.verify(self.data,self.data['body_sha256']))
        with self.assertRaises(ValueError):
            ex.verify(self.data,'0'*64)
        c = copy.deepcopy(self.data)
        c['cases']['overlapping_cores']['contract']['events'].reverse()
        c['body_sha256'] = digest({k:v for k,v in c.items() if k != 'body_sha256'})
        with self.assertRaises(ValueError):
            ex.verify(c)


if __name__ == '__main__':
    unittest.main()
