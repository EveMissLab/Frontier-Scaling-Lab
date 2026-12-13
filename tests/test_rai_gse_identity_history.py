import copy
import unittest
from collections import Counter
from unittest.mock import patch
from fsl_rai_gse import identity_history as h
from fsl_rai_gse.experiment import digest


class TestIdentityHistory(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = h.report()
        cls.cases = cls.data['cases']

    def snaps(self,k):
        return self.cases[k]['certificate']['snapshots']

    def test_counts(self):
        s = [s for v in self.cases.values() for s in v['certificate']['snapshots']]
        self.assertEqual((len(s),sum(len(x['world_checks']) for x in s),sum(len(x['identity']['worlds']) for x in s)),(22,115,59))
        self.assertEqual((sum(x['eliminated'] for x in s),sum(x['restored'] for x in s)),(22,12))
        self.assertEqual(Counter(x['change'] for x in s),{'initial':5,'contracted':7,'equal':4,'expanded':5,'incomparable':1})

    def test_duplicate_identity(self):
        s = self.snaps('duplicate_identity')
        self.assertEqual([len(x['identity']['worlds']) for x in s],[5,2,2,2,5])
        self.assertEqual(s[2]['identity'],s[3]['identity'])
        for w in s[2]['world_checks']:
            if not w['compatible']:
                self.assertEqual(w['failed_ids'],['E1','E2'])
        for w in s[3]['world_checks']:
            if not w['compatible']:
                self.assertEqual(w['failed_ids'],['E2'])
        self.assertEqual(s[4]['restored'],3)

    def test_switch_disjoint(self):
        s = self.snaps('switch_relation')
        self.assertEqual(s[2]['change'],'incomparable')
        self.assertFalse(h.world_keys(s[1]['identity']) & h.world_keys(s[2]['identity']))
        self.assertEqual((s[2]['eliminated'],s[2]['restored']),(2,3))
        self.assertEqual(s[0]['identity'],s[3]['identity'])

    def test_transitive_revision(self):
        s = self.snaps('transitive_revision')
        self.assertEqual([len(x['identity']['worlds']) for x in s],[5,2,1,0,1,2])
        self.assertEqual(s[3]['identity']['summary']['status'],'identity_inconsistent')
        self.assertIsNone(s[3]['identity']['summary']['relations'])
        self.assertEqual(s[4]['restored'],1)
        self.assertEqual(s[5]['restored'],1)

    def test_fixed_distinction(self):
        s = self.snaps('fixed_distinction')
        self.assertEqual([len(x['identity']['worlds']) for x in s],[10,3,1,3])
        for snap in s:
            for w in snap['world_checks']:
                self.assertFalse(any('A' in g and 'C' in g for g in w['groups']))

    def test_fixed_empty(self):
        for s in self.snaps('fixed_empty'):
            self.assertEqual(s['world_checks'],[])
            self.assertEqual(s['identity']['worlds'],[])
            self.assertEqual(s['restored'],0)

    def test_numeric_provenance_fixed(self):
        for name in self.cases:
            s = self.snaps(name)
            self.assertTrue(all(x['identity']['provenance']==s[0]['identity']['provenance'] for x in s))

    def test_every_prefix(self):
        for v in self.cases.values():
            c = v['contract']
            for i,s in enumerate(v['certificate']['snapshots']):
                self.assertEqual(h.analyze(dict(c,events=c['events'][:i]))['snapshots'][-1],s)

    def test_direct_without_generators(self):
        with patch('fsl_rai_gse.source_identity.analyze',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.source_identity.partitions',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.fiber.analyze',side_effect=RuntimeError('disabled')):
            self.assertTrue(h.verify(self.data))

    def test_forged_transition(self):
        v = self.cases['switch_relation']
        for k,x in [('change','equal'),('restored',0),('active',['E1']),('prefix_sha256','0'*64)]:
            c = copy.deepcopy(v['certificate'])
            c['snapshots'][2][k] = x
            self.assertFalse(h.check(v['contract'],c))

    def test_forged_world_checks(self):
        v = self.cases['duplicate_identity']
        for k,x in [('failed_ids',[]),('compatible',True)]:
            c = copy.deepcopy(v['certificate'])
            w = next(w for w in c['snapshots'][2]['world_checks'] if not w['compatible'])
            w[k] = x
            self.assertFalse(h.check(v['contract'],c))
        c = copy.deepcopy(v['certificate'])
        w = next(w for w in c['snapshots'][4]['world_checks'] if w['regained'])
        w['regained'] = False
        self.assertFalse(h.check(v['contract'],c))

    def test_omission(self):
        v = self.cases['switch_relation']
        for field in ('world_checks','identity','snapshots'):
            c = copy.deepcopy(v['certificate'])
            if field == 'snapshots':
                c['snapshots'].pop()
            elif field == 'identity':
                c['snapshots'][2]['identity']['worlds'].pop()
            else:
                c['snapshots'][2][field].pop()
            self.assertFalse(h.check(v['contract'],c))

    def test_invalid_events(self):
        c = h.fixtures()['duplicate_identity']
        a,b,d = c['events'][:3]
        for events in ([d],[a,a],[dict(a,pair=['B','A'])],[dict(a,pair=['A','A'])],
                       [dict(a,kind='unknown')],[dict(a,old='E0')],[a,b,dict(d,pair=['A','B'])],
                       [a,b,d,dict(d,id='E9')],[a]*9):
            with self.assertRaises(ValueError):
                list(h.states(dict(c,events=events)))

    def test_report_anchor(self):
        self.assertTrue(h.verify(self.data,self.data['body_sha256']))
        with self.assertRaises(ValueError):
            h.verify(self.data,'0'*64)

    def test_contract_substitution(self):
        r = copy.deepcopy(self.data)
        r['cases']['switch_relation']['contract']['events'][0]['pair'] = ['A','P']
        r['body_sha256'] = digest({k:v for k,v in r.items() if k!='body_sha256'})
        with self.assertRaises(ValueError):
            h.verify(r)


if __name__ == '__main__':
    unittest.main()
