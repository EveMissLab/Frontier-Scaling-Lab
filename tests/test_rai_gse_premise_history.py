import copy
import unittest
from collections import Counter
from unittest.mock import patch
from fsl_rai_gse import premise_history as p
from fsl_rai_gse.experiment import digest


class TestPremiseHistory(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = p.report()
        cls.cases = cls.data['cases']

    def snaps(self,k):
        return self.cases[k]['certificate']['snapshots']

    def test_counts(self):
        snaps = [s for k in self.cases for s in self.snaps(k)]
        rows = [r for s in snaps for r in s['subsets']]
        self.assertEqual((len(snaps),len(rows)),(23,116))
        self.assertEqual(Counter(s['summary']['full_status'] for s in snaps),{'supported':13,'refuted':4,'empty_family':4,'vacuous':2})
        self.assertEqual(Counter(r['status'] for r in rows),{'refuted':44,'supported':43,'empty_family':20,'vacuous':9})
        self.assertEqual((sum(len(r['support']) for r in rows),sum(len(r['counterexamples']) for r in rows)),(93,71))

    def test_necessity_returns(self):
        s = self.snaps('necessity_returns')
        self.assertEqual([x['summary']['necessary'] for x in s],[['X','Y'],['Y'],['Y'],['Y'],['X','Y']])
        self.assertEqual(s[1]['change']['premises']['X'],['necessary','redundant'])
        self.assertEqual(s[4]['change']['premises']['X'],['redundant','necessary'])

    def test_redundancy_switch(self):
        s = self.snaps('redundancy_switch')
        self.assertEqual([x['summary']['full_status'] for x in s],['supported','vacuous','supported','supported'])
        self.assertEqual([x['summary']['minimal_supported_sets'] for x in s],[[['A'],['B']],None,[[]],[['A'],['B']]])

    def test_shared_necessary(self):
        s = self.snaps('shared_necessary_history')
        self.assertEqual([x['summary']['full_status'] for x in s],['supported','supported','supported','empty_family','vacuous','supported'])
        self.assertEqual(s[0]['summary']['minimal_supported_sets'],[['X','Y'],['X','Y2']])
        self.assertEqual(s[1]['summary']['minimal_supported_sets'],[['Y'],['Y2']])
        self.assertEqual(s[2]['summary']['minimal_supported_sets'],[[]])
        self.assertEqual(s[5]['summary']['minimal_supported_sets'],[['Y'],['Y2']])

    def test_counterexamples_return(self):
        s = self.snaps('counterexamples_return')
        self.assertEqual([x['summary']['full_status'] for x in s],['refuted','refuted','supported','refuted','refuted'])
        self.assertEqual(s[2]['summary']['necessary'],['X'])
        self.assertTrue(s[2]['change']['subsets'][-1]['counterexamples']['exited'])
        self.assertTrue(s[3]['change']['subsets'][-1]['counterexamples']['entered'])

    def test_not_applicable(self):
        for k in self.cases:
            for s in self.snaps(k):
                if s['summary']['full_status'] != 'supported':
                    self.assertTrue(all(v is None for k,v in s['summary'].items() if k!='full_status'))
        self.assertTrue(all(s['summary']['full_status']=='empty_family' for s in self.snaps('fixed_empty')))

    def test_transition_counts(self):
        snaps = [s for k in self.cases for s in self.snaps(k) if s['change'] is not None]
        t = Counter(tuple(v) for s in snaps for v in s['change']['premises'].values())
        self.assertEqual((sum(t.values()),t['necessary','redundant'],t['redundant','necessary']),(41,2,1))
        self.assertEqual([sum(len(r[sign][op]) for s in snaps for r in s['change']['subsets']) for sign in ('support','counterexamples') for op in ('entered','exited')],[15,16,16,21])

    def test_restriction_necessity_monotonicity(self):
        for v in self.cases.values():
            c = v['certificate']
            for a,b,sa,sb in zip(c['snapshots'],c['snapshots'][1:],c['history']['snapshots'],c['history']['snapshots'][1:]):
                if a['summary']['full_status']==b['summary']['full_status']=='supported':
                    na,nb = (set(s['summary']['necessary']) for s in (a,b))
                    wa,wb = (p.h.world_keys(s['identity']) for s in (sa,sb))
                    if wb <= wa:
                        self.assertTrue(nb <= na)
                    if wa <= wb:
                        self.assertTrue(na <= nb)

    def test_crosscheck_p28(self):
        for v in self.cases.values():
            c,r = v['contract'],v['certificate']
            for s,(identity,_) in zip(r['snapshots'],p.h.states(c['history'])):
                fresh = p.pa.analyze(p.contract_at(c,identity))
                remap = [r['groups'].index(g) for g in fresh['joint']['groups']]
                self.assertEqual(s['summary'],fresh['summary'])
                for a,b in zip(s['subsets'],fresh['subsets']):
                    self.assertEqual(a,{**b,**{k:sorted(remap[i] for i in b[k]) for k in ('support','counterexamples')}})

    def test_prefixes(self):
        for v in self.cases.values():
            c = v['contract']
            for i,s in enumerate(v['certificate']['snapshots']):
                shorter = dict(c,history=dict(c['history'],events=c['history']['events'][:i]))
                self.assertEqual(p.analyze(shorter)['snapshots'][-1],s)

    def test_no_generators(self):
        with patch('fsl_rai_gse.identity_history.analyze',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.source_identity.analyze',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.source_identity.partitions',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.fiber.analyze',side_effect=RuntimeError('disabled')):
            self.assertTrue(p.verify(self.data))

    def test_forged_summary(self):
        v = self.cases['necessity_returns']
        r = copy.deepcopy(v['certificate'])
        r['snapshots'][1]['summary']['necessary'] = ['X','Y']
        self.assertFalse(p.check(v['contract'],r))

    def test_forged_transition_and_witness(self):
        v = self.cases['necessity_returns']
        r = copy.deepcopy(v['certificate'])
        r['snapshots'][1]['change']['premises']['X'] = ['necessary','necessary']
        self.assertFalse(p.check(v['contract'],r))
        r = copy.deepcopy(v['certificate'])
        r['snapshots'][0]['subsets'][-1]['support'] = []
        self.assertFalse(p.check(v['contract'],r))

    def test_invalid_contract(self):
        c = p.fixtures()['necessity_returns']
        with self.assertRaises(ValueError):
            p.specification(dict(c,expected=dict(c['expected'],X=1)))
        with self.assertRaises(ValueError):
            p.specification(dict(c,history=dict(c['history'],events=c['history']['events'][2:])))

    def test_anchor_and_substitution(self):
        self.assertTrue(p.verify(self.data,self.data['body_sha256']))
        with self.assertRaises(ValueError):
            p.verify(self.data,'0'*64)
        r = copy.deepcopy(self.data)
        r['cases']['necessity_returns']['contract']['expected']['X'] = False
        r['body_sha256'] = digest({k:v for k,v in r.items() if k!='body_sha256'})
        with self.assertRaises(ValueError):
            p.verify(r)


if __name__ == '__main__':
    unittest.main()
