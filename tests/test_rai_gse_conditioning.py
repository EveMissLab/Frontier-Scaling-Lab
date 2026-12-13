import copy
import unittest
from collections import Counter
from unittest.mock import patch
from fsl_rai_gse.conditioning import analyze, check, fixtures, report, specification, verify
from fsl_rai_gse.experiment import digest


class TestConditioning(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = report()
        cls.cases = cls.data['cases']

    def snaps(self, name):
        return self.cases[name]['certificate']['snapshots']

    def test_disjoint_history(self):
        s = self.snaps('disjoint_history')
        self.assertEqual([v['metrics']['union'] for v in s],
                         [[['0','1/8'],['3/8','1/2']],[['0','1/8']],[['1/16','1/16']],[]])
        self.assertEqual([v['newly_excluded'] for v in s], [[],['high'],[],['low']])
        self.assertEqual(s[-1]['box']['status'], 'inconsistent')

    def test_consensus_expands(self):
        a,b = [v['metrics'] for v in self.snaps('consensus_expands')]
        self.assertEqual(a['union'], b['union'])
        self.assertEqual(a['shared_target'], ['1/4','1/4'])
        self.assertEqual(b['shared_target'], ['0','1/2'])
        self.assertIsNone(a['shared_world_target'])
        self.assertEqual(b['shared_world_target'], ['0','1/2'])

    def test_gap_with_unchanged_envelope(self):
        a,b = [v['metrics'] for v in self.snaps('gap_opens')]
        self.assertEqual(a['envelope'], b['envelope'])
        self.assertEqual(a['gaps'], [])
        self.assertEqual(b['gaps'], [['1/8','3/8']])

    def test_same_range_replaces_witnesses(self):
        a,b = self.snaps('same_target_new_world')
        self.assertEqual(a['metrics']['union'], b['metrics']['union'])
        self.assertEqual(b['newly_excluded'], [])
        self.assertEqual([w['status'] for w in b['historical_witnesses']], ['excluded']*2)
        self.assertTrue(all(w['failed_events'] == ['E1'] for w in b['historical_witnesses']))

    def test_both_survive_and_repeated_observation(self):
        s = self.snaps('both_survive')
        self.assertEqual([v['newly_excluded'] for v in s], [[],[],[]])
        self.assertEqual(s[1]['metrics']['union'], [['1/4','1/4']])
        self.assertEqual(s[1]['metrics'], s[2]['metrics'])
        self.assertEqual(Counter(w['status'] for w in s[2]['historical_witnesses']),
                         {'retained_extremum':4, 'excluded':4})

    def test_initial_and_later_inconsistency(self):
        a,b = self.snaps('initial_empty')
        self.assertEqual(a['newly_excluded'], ['impossible'])
        self.assertEqual(b['newly_excluded'], ['low'])
        self.assertEqual(set(b['models']), {'low','impossible'})
        self.assertEqual(b['metrics']['union'], [])
        self.assertIsNone(b['common'])
        self.assertNotEqual(b['box']['status'], 'inconsistent')

    def test_all_counts(self):
        counts, witnesses = Counter(), Counter()
        for name in self.cases:
            for s in self.snaps(name):
                counts.update(v['status'] for v in [s['box'],*s['models'].values(),s['common']] if v is not None)
                witnesses.update(w['status'] for w in s['historical_witnesses'])
        self.assertEqual(counts, {'interval':32,'point':12,'inconsistent':14})
        self.assertEqual(witnesses, {'excluded':32,'retained_extremum':12})

    def test_prefix_replay(self):
        for case in self.cases.values():
            c = case['contract']
            for i,s in enumerate(case['certificate']['snapshots']):
                self.assertEqual(analyze(dict(c,events=c['events'][:i]))['snapshots'][-1], s)

    def test_all_direct_checks(self):
        for case in self.cases.values():
            self.assertTrue(check(case['contract'],case['certificate']))

    def test_solver_disabled(self):
        with patch('fsl_rai_gse.fiber.analyze', side_effect=RuntimeError('solver disabled')):
            self.assertTrue(verify(self.data))

    def test_forged_history_witness(self):
        case = self.cases['same_target_new_world']
        for field,val in [('status','retained_extremum'),('failed_events',[]),('from_version',1)]:
            r = copy.deepcopy(case['certificate'])
            r['snapshots'][1]['historical_witnesses'][0][field] = val
            self.assertFalse(check(case['contract'],r))

    def test_forged_union_or_exclusion(self):
        case = self.cases['gap_opens']
        r = copy.deepcopy(case['certificate'])
        r['snapshots'][1]['metrics']['union'] = [['0','1/2']]
        self.assertFalse(check(case['contract'],r))
        r = copy.deepcopy(case['certificate'])
        r['snapshots'][1]['newly_excluded'] = []
        self.assertFalse(check(case['contract'],r))

    def test_missing_snapshot_or_branch(self):
        case = self.cases['disjoint_history']
        r = copy.deepcopy(case['certificate'])
        r['snapshots'].pop()
        self.assertFalse(check(case['contract'],r))
        r = copy.deepcopy(case['certificate'])
        del r['snapshots'][1]['models']['high']
        self.assertFalse(check(case['contract'],r))

    def test_tampered_certificate_and_prefix(self):
        case = self.cases['disjoint_history']
        r = copy.deepcopy(case['certificate'])
        d = r['snapshots'][1]['models']['high']['dual']
        r['snapshots'][1]['models']['high']['dual'] = ['0']*len(d)
        self.assertFalse(check(case['contract'],r))
        r = copy.deepcopy(case['certificate'])
        r['snapshots'][1]['prefix_sha256'] = '0'*64
        self.assertFalse(check(case['contract'],r))

    def test_bad_contracts(self):
        c = fixtures()['disjoint_history']
        e = c['events'][0]
        for events in ([e,e], [dict(e,id='')], [dict(e,observation=[[0,1],0,1])],
                       [dict(e,observation=[[0,1,0],1,0])], [e]*5):
            with self.assertRaises(ValueError):
                specification(dict(c,events=events))
        c = fixtures()['consensus_expands']
        with self.assertRaises(ValueError):
            specification(dict(c,events=[dict(c['events'][0],id=str(i)) for i in range(4)]))

    def test_report_anchor_and_contract(self):
        self.assertTrue(verify(self.data,self.data['body_sha256']))
        with self.assertRaises(ValueError):
            verify(self.data,'0'*64)
        r = copy.deepcopy(self.data)
        r['cases']['disjoint_history']['contract']['events'].reverse()
        r['body_sha256'] = digest({k:v for k,v in r.items() if k != 'body_sha256'})
        with self.assertRaises(ValueError):
            verify(r)


if __name__ == '__main__':
    unittest.main()
