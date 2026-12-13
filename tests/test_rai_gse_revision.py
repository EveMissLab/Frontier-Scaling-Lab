import copy
import unittest
from collections import Counter
from unittest.mock import patch
from fsl_rai_gse.revision import analyze, check, fixtures, relation, report, states, verify
from fsl_rai_gse.experiment import digest


class TestRevision(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = report()
        cls.cases = cls.data['cases']

    def snaps(self, k):
        return self.cases[k]['certificate']['snapshots']

    def test_restore_switch(self):
        s = self.snaps('restore_and_switch')
        self.assertEqual([v['restored_models'] for v in s], [[], [], ['high'], [], ['low'], ['high']])
        self.assertEqual([v['newly_excluded'] for v in s], [[], ['high'], [], ['low'], ['high'], []])
        self.assertEqual([v['union_change'] for v in s], ['initial','contracted','expanded','contracted','incomparable','expanded'])
        self.assertEqual(s[4]['metrics']['union'], [['1/16','1/16']])
        self.assertEqual(s[0]['metrics'], s[-1]['metrics'])

    def test_relax_nonextremum(self):
        s = self.snaps('relax_extremum')
        self.assertEqual(s[1]['metrics']['union'], [['1/4','1/4']])
        self.assertEqual(s[2]['metrics']['union'], [['0','1/2']])
        self.assertEqual(Counter(w['status'] for w in s[2]['witnesses']), {'extremum':2,'feasible_nonextremum':2})
        self.assertEqual(sum(w['regained'] for w in s[2]['witnesses']), 2)

    def test_duplicate_support(self):
        s = self.snaps('duplicate_support')
        self.assertEqual(s[2]['metrics'], s[3]['metrics'])
        self.assertEqual(s[3]['active'], ['E2'])
        self.assertEqual(s[3]['restored_models'], [])
        self.assertEqual(s[4]['restored_models'], ['high'])
        self.assertTrue(all(w['failed_active_ids'] == ['E2'] for w in s[3]['witnesses'] if w['status'] == 'excluded'))

    def test_permanent_background(self):
        s = self.snaps('permanent_background')
        self.assertEqual(s[0]['newly_excluded'], ['impossible'])
        self.assertEqual(s[1]['metrics']['union'], [])
        self.assertEqual(s[2]['restored_models'], ['low'])
        self.assertEqual(s[2]['metrics']['excluded_inconsistent'], ['impossible'])

    def test_correct_inconsistent(self):
        s = self.snaps('correct_inconsistent')
        self.assertEqual(s[1]['box']['status'], 'inconsistent')
        self.assertEqual(s[2]['restored_models'], ['broad'])
        self.assertEqual(s[2]['metrics']['union'], [['1/4','1/4']])
        self.assertEqual(s[2]['active'], ['E2'])

    def test_relation_with_gaps_and_empty(self):
        full = [['0','1']]
        gap = [['0','1/4'],['3/4','1']]
        self.assertEqual(relation(full,gap), 'contracted')
        self.assertEqual(relation(gap,full), 'expanded')
        self.assertEqual(relation(gap,[['1/2','1/2']]), 'incomparable')
        self.assertEqual(relation([],full), 'expanded')
        self.assertEqual(relation([],[]), 'equal')

    def test_counts(self):
        counts, witnesses, regained, restored, snapshots = Counter(), Counter(), 0, 0, 0
        for k in self.cases:
            for s in self.snaps(k):
                snapshots += 1
                counts.update(v['status'] for v in [s['box'],*s['models'].values(),s['common']] if v is not None)
                witnesses.update(w['status'] for w in s['witnesses'])
                regained += sum(w['regained'] for w in s['witnesses'])
                restored += len(s['restored_models'])
        self.assertEqual((snapshots,regained,restored), (20,20,6))
        self.assertEqual(counts, {'interval':46,'point':9,'inconsistent':17})
        self.assertEqual(witnesses, {'extremum':50,'excluded':34,'feasible_nonextremum':4})

    def test_archive_and_prefixes(self):
        for case in self.cases.values():
            c = case['contract']
            for i,s in enumerate(case['certificate']['snapshots']):
                self.assertEqual(analyze(dict(c,events=c['events'][:i]))['snapshots'][-1],s)
        c = self.cases['restore_and_switch']['contract']
        self.assertEqual(len(c['events']),5)
        self.assertEqual(c['events'][0]['id'],'E1')
        self.assertEqual(self.snaps('restore_and_switch')[-1]['active'],[])

    def test_direct_checks(self):
        for case in self.cases.values():
            self.assertTrue(check(case['contract'],case['certificate']))

    def test_solver_disabled(self):
        with patch('fsl_rai_gse.fiber.analyze',side_effect=RuntimeError('disabled')):
            self.assertTrue(verify(self.data))

    def test_forged_restoration_and_union(self):
        v = self.cases['restore_and_switch']
        for key,val in [('restored_models',[]),('union_change','contracted'),('active',['E1']),('prefix_sha256','0'*64)]:
            c = copy.deepcopy(v['certificate'])
            c['snapshots'][2][key] = val
            self.assertFalse(check(v['contract'],c))

    def test_forged_witness(self):
        v = self.cases['relax_extremum']
        for key,val in [('status','excluded'),('regained',False),('failed_active_ids',['E1'])]:
            c = copy.deepcopy(v['certificate'])
            w = next(w for w in c['snapshots'][2]['witnesses'] if w['regained'])
            w[key] = val
            self.assertFalse(check(v['contract'],c))

    def test_missing_history_or_model(self):
        v = self.cases['restore_and_switch']
        c = copy.deepcopy(v['certificate'])
        c['snapshots'].pop()
        self.assertFalse(check(v['contract'],c))
        c = copy.deepcopy(v['certificate'])
        del c['snapshots'][1]['models']['high']
        self.assertFalse(check(v['contract'],c))

    def test_tampered_dual(self):
        v = self.cases['restore_and_switch']
        c = copy.deepcopy(v['certificate'])
        d = c['snapshots'][1]['models']['high']['dual']
        c['snapshots'][1]['models']['high']['dual'] = ['0']*len(d)
        self.assertFalse(check(v['contract'],c))

    def test_invalid_events(self):
        c = fixtures()['restore_and_switch']
        first,second = c['events'][:2]
        for seq in ([second], [first,first], [first,dict(second,observation=first['observation'])],
                    [first,dict(first,id='E9',old='E1')], [first,second,dict(second,id='E9')],
                    [dict(first,op='unknown')], [dict(first,id='')], [first]*9):
            with self.assertRaises(ValueError):
                list(states(dict(c,events=seq)))

    def test_report_anchor_and_order(self):
        self.assertTrue(verify(self.data,self.data['body_sha256']))
        with self.assertRaises(ValueError):
            verify(self.data,'0'*64)
        r = copy.deepcopy(self.data)
        r['cases']['restore_and_switch']['contract']['events'].reverse()
        r['body_sha256'] = digest({k:v for k,v in r.items() if k!='body_sha256'})
        with self.assertRaises(ValueError):
            verify(r)


if __name__ == '__main__':
    unittest.main()
