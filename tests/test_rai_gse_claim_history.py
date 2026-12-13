import copy
import unittest
from collections import Counter
from unittest.mock import patch
from fsl_rai_gse import claim_history as p
from fsl_rai_gse.experiment import digest


class TestClaimHistory(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = p.report()
        cls.cases = cls.data['cases']

    def snaps(self,k):
        return self.cases[k]['certificate']['snapshots']

    def sequence(self,k,name):
        return [s['claims'][name]['status'] for s in self.snaps(k)]

    def test_counts(self):
        entries = [a for k in self.cases for s in self.snaps(k) for a in s['claims'].values()]
        self.assertEqual(len(entries),88)
        self.assertEqual(Counter(a['status'] for a in entries),{'all_true':14,'all_false':28,'mixed':30,'empty_identity_family':16})
        self.assertEqual(sum(len(a['true_worlds'])+len(a['false_worlds']) for a in entries),236)
        self.assertEqual(sum(len(a['historical_rechecks']) for a in entries),160)

    def test_switch_reversal(self):
        self.assertEqual(self.sequence('switch_relation','AB_same'),['mixed','all_true','all_false','mixed'])
        self.assertEqual(self.sequence('switch_relation','E_disjoint'),['mixed','all_false','all_true','mixed'])

    def test_restored_counterexamples(self):
        a = self.snaps('duplicate_identity')[-1]['claims']['AB_same']
        self.assertEqual(len(a['change']['false']['entered']),3)
        self.assertEqual(a['change']['true']['entered'],[])
        self.assertEqual(a['status'],'mixed')

    def test_transitive_empty_not_truth(self):
        s = self.snaps('transitive_revision')
        self.assertTrue(all(a['status']=='empty_identity_family' and not a['true_worlds'] and not a['false_worlds'] for a in s[3]['claims'].values()))
        self.assertEqual(s[4]['claims']['AB_same']['status'],'all_true')

    def test_fixed_empty(self):
        for s in self.snaps('fixed_empty'):
            self.assertTrue(all(a['status']=='empty_identity_family' for a in s['claims'].values()))

    def test_equal_verdict_not_equal_domain(self):
        s = self.snaps('transitive_revision')
        a = s[2]['claims']['AB_same']
        r = a['historical_rechecks'][1]
        self.assertTrue(r['same_verdict'])
        self.assertEqual((r['retained_true'],r['excluded_true']),(1,1))

    def test_change_counts(self):
        entries = [a for k in self.cases for s in self.snaps(k) for a in s['claims'].values()]
        counts = {(sign,op):sum(len(a['change'][sign][op]) for a in entries) for sign in ('true','false') for op in ('entered','exited')}
        self.assertEqual(counts,{('true','entered'):19,('true','exited'):38,('false','entered'):29,('false','exited'):50})

    def test_domains_partition_versions(self):
        for v in self.cases.values():
            r = v['certificate']
            for k,d in r['domains'].items():
                self.assertEqual(sorted(i for seq in d.values() for i in seq),list(range(len(r['snapshots']))))
                for status,seq in d.items():
                    self.assertTrue(all(r['snapshots'][i]['claims'][k]['status']==status for i in seq))

    def test_crosscheck_p22_every_snapshot(self):
        for v in self.cases.values():
            c = v['contract']
            for s,(contract,_) in zip(v['certificate']['snapshots'],p.h.states(c['history'])):
                direct = p.q.analyze({'identity':contract,'claims':c['claims']})['claims']
                self.assertEqual(direct,{k:{f:a[f] for f in ('status','true_worlds','false_worlds')} for k,a in s['claims'].items()})

    def test_all_prefixes(self):
        for v in self.cases.values():
            c = v['contract']
            for i,s in enumerate(v['certificate']['snapshots']):
                shorter = dict(c,history=dict(c['history'],events=c['history']['events'][:i]))
                self.assertEqual(p.analyze(shorter)['snapshots'][-1],s)

    def test_no_generators(self):
        with patch('fsl_rai_gse.identity_history.analyze',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.source_identity.analyze',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.source_identity.partitions',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.fiber.analyze',side_effect=RuntimeError('disabled')):
            self.assertTrue(p.verify(self.data))

    def test_forged_status_or_transition(self):
        v = self.cases['switch_relation']
        for k,x in [('status','all_true'),('change',{}),('historical_rechecks',[])]:
            r = copy.deepcopy(v['certificate'])
            r['snapshots'][2]['claims']['AB_same'][k] = x
            self.assertFalse(p.check(v['contract'],r))

    def test_missing_witness_or_domain(self):
        v = self.cases['duplicate_identity']
        r = copy.deepcopy(v['certificate'])
        r['snapshots'][0]['claims']['AB_same']['false_worlds'].pop()
        self.assertFalse(p.check(v['contract'],r))
        r = copy.deepcopy(v['certificate'])
        r['domains']['AB_same']['all_true'].pop()
        self.assertFalse(p.check(v['contract'],r))

    def test_invalid_claim_or_history(self):
        c = p.fixtures()['duplicate_identity']
        with self.assertRaises(ValueError):
            p.specification(dict(c,claims={'bad':{'kind':'same','pair':['A','missing']}}))
        with self.assertRaises(ValueError):
            p.specification(dict(c,history=dict(c['history'],events=c['history']['events'][2:])))

    def test_anchor_and_contract(self):
        self.assertTrue(p.verify(self.data,self.data['body_sha256']))
        with self.assertRaises(ValueError):
            p.verify(self.data,'0'*64)
        r = copy.deepcopy(self.data)
        r['cases']['switch_relation']['contract']['claims']['three_groups']['k'] = 2
        r['body_sha256'] = digest({k:v for k,v in r.items() if k!='body_sha256'})
        with self.assertRaises(ValueError):
            p.verify(r)


if __name__ == '__main__':
    unittest.main()
