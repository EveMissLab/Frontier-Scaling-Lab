import copy
import unittest
from collections import Counter
from unittest.mock import patch
from fsl_rai_gse import relation_history as p
from fsl_rai_gse.experiment import digest


class TestRelationHistory(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = p.report()
        cls.cases = cls.data['cases']

    def snaps(self,k):
        return self.cases[k]['certificate']['snapshots']

    def pair(self,k,i,a,b):
        return next(x for x in self.snaps(k)[i]['pairs'] if x['pair']==[a,b])

    def test_counts(self):
        snaps = [s for k in self.cases for s in self.snaps(k)]
        pairs = [x for s in snaps for x in s['pairs']]
        self.assertEqual((len(snaps),len(pairs),sum(sum(map(len,x['cells'].values())) for x in pairs)),(22,120,303))
        self.assertEqual(Counter(x['summary'][d] for x in pairs for d in ('forward','reverse')),{'refuted':101,'supported':52,'empty_family':48,'vacuous':39})
        self.assertEqual(Counter(x['summary']['equivalence'] for x in pairs),{'refuted':78,'supported':16,'empty_family':24,'empty_domains':2})

    def test_counterexample_removal_and_return(self):
        seq = [self.pair('duplicate_identity',i,'same','two') for i in range(5)]
        self.assertEqual([x['summary']['reverse'] for x in seq],['refuted','supported','supported','supported','refuted'])
        self.assertEqual(seq[1]['change']['01']['exited'],seq[4]['change']['01']['entered'])
        self.assertTrue(seq[1]['cells']['11'])

    def test_vacuity_not_support(self):
        seq = [self.pair('switch_relation',i,'three','two') for i in range(4)]
        self.assertEqual([x['summary']['forward'] for x in seq],['supported','vacuous','supported','supported'])
        self.assertFalse(seq[1]['cells']['10'] or seq[1]['cells']['11'])

    def test_equivalence_empty_domains(self):
        seq = [self.pair('switch_relation',i,'not_disjoint','same') for i in range(4)]
        self.assertEqual([x['summary']['equivalence'] for x in seq],['supported','supported','empty_domains','supported'])
        self.assertTrue(seq[2]['cells']['00'])

    def test_empty_families(self):
        for s in [*self.snaps('fixed_empty'),self.snaps('transitive_revision')[3]]:
            for x in s['pairs']:
                self.assertEqual(x['summary'],{'forward':'empty_family','reverse':'empty_family','equivalence':'empty_family','joint_possible':None})
                self.assertFalse(any(x['cells'].values()))

    def test_transition_counts(self):
        counts = Counter((a['summary'][d],b['summary'][d]) for k in self.cases for s,t in zip(self.snaps(k),self.snaps(k)[1:]) for a,b in zip(s['pairs'],t['pairs']) for d in ('forward','reverse'))
        self.assertEqual(sum(counts.values()),186)
        self.assertEqual([counts[k] for k in [('refuted','supported'),('supported','refuted'),('refuted','vacuous'),('supported','vacuous')]],[8,7,13,7])

    def test_stable_cells_and_changes(self):
        for v in self.cases.values():
            c = v['certificate']
            for i,s in enumerate(c['snapshots']):
                active = {p.h.key(w['groups']) for w in c['history']['snapshots'][i]['identity']['worlds']}
                for j,x in enumerate(s['pairs']):
                    self.assertEqual(sorted(a for v in x['cells'].values() for a in v),[k for k,g in enumerate(c['groups']) if p.h.key(g) in active])
                    for k,ids in x['cells'].items():
                        self.assertTrue(set(ids)<=set(c['snapshots'][0]['pairs'][j]['cells'][k]))
                        if i:
                            change = x['change'][k]
                            old = set(c['snapshots'][i-1]['pairs'][j]['cells'][k])
                            self.assertEqual(set(ids),old-set(change['exited']) | set(change['entered']))
                            self.assertEqual(set(change['retained']),old & set(ids))

    def test_crosscheck_p25(self):
        for v in self.cases.values():
            c = v['contract']
            for s,(identity,_) in zip(v['certificate']['snapshots'],p.h.states(c['history'])):
                fresh = p.r.analyze({'identity':identity,'claims':c['claims'],'expected':c['expected']})
                remap = [v['certificate']['groups'].index(g) for g in fresh['joint']['groups']]
                for a,b in zip(s['pairs'],fresh['pairs']):
                    self.assertEqual(a['summary'],b['summary'])
                    self.assertEqual(a['cells'],{k:sorted(remap[i] for i in ids) for k,ids in b['cells'].items()})

    def test_all_prefixes(self):
        for v in self.cases.values():
            c = v['contract']
            for i,s in enumerate(v['certificate']['snapshots']):
                shorter = dict(c,history=dict(c['history'],events=c['history']['events'][:i]))
                self.assertEqual(p.analyze(shorter)['snapshots'][-1],s)

    def test_no_generators(self):
        with patch('fsl_rai_gse.identity_history.analyze',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.source_identity.analyze',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.source_identity.partitions',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.fiber.analyze',side_effect=RuntimeError('disabled')):
            self.assertTrue(p.verify(self.data))

    def test_tampered_summary(self):
        v = self.cases['switch_relation']
        c = copy.deepcopy(v['certificate'])
        c['snapshots'][2]['pairs'][0]['summary']['equivalence'] = 'supported'
        self.assertFalse(p.check(v['contract'],c))

    def test_tampered_change(self):
        v = self.cases['duplicate_identity']
        c = copy.deepcopy(v['certificate'])
        c['snapshots'][-1]['pairs'][0]['change']['00']['entered'] = []
        self.assertFalse(p.check(v['contract'],c))

    def test_missing_pair_or_world(self):
        v = self.cases['switch_relation']
        c = copy.deepcopy(v['certificate'])
        c['snapshots'][0]['pairs'].pop()
        self.assertFalse(p.check(v['contract'],c))
        c = copy.deepcopy(v['certificate'])
        c['groups'].pop()
        self.assertFalse(p.check(v['contract'],c))

    def test_invalid_contract(self):
        c = p.fixtures()['switch_relation']
        with self.assertRaises(ValueError):
            p.specification(dict(c,expected=dict(c['expected'],two=1)))
        with self.assertRaises(ValueError):
            p.specification(dict(c,claims={'same':c['claims']['same']},expected={'same':True}))

    def test_anchor_and_substitution(self):
        self.assertTrue(p.verify(self.data,self.data['body_sha256']))
        with self.assertRaises(ValueError):
            p.verify(self.data,'0'*64)
        c = copy.deepcopy(self.data)
        c['cases']['switch_relation']['contract']['expected']['same'] = False
        c['body_sha256'] = digest({k:v for k,v in c.items() if k!='body_sha256'})
        with self.assertRaises(ValueError):
            p.verify(c)


if __name__ == '__main__':
    unittest.main()
