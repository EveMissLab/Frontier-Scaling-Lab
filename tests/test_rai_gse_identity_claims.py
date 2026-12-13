import copy
import itertools
import unittest
from collections import Counter
from unittest.mock import patch
from fsl_rai_gse import identity_claims as p, provenance as pv
from fsl_rai_gse.experiment import digest


class TestIdentityClaims(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = p.report()
        cls.cases = cls.data['cases']

    def claim(self,k,name):
        return self.cases[k]['certificate']['claims'][name]

    def test_counts(self):
        claims = [x for v in self.cases.values() for x in v['certificate']['claims'].values()]
        self.assertEqual(Counter(x['status'] for x in claims),{'mixed':12,'all_true':5,'all_false':8,'empty_identity_family':4})
        self.assertEqual(sum(len(x['true_worlds'])+len(x['false_worlds']) for x in claims),88)

    def test_unknown(self):
        for name,count in [('AB_same',2),('E_disjoint',3),('three_groups',1),('without_A',2)]:
            c = self.claim('unknown_alternatives',name)
            self.assertEqual((c['status'],len(c['true_worlds']),len(c['false_worlds'])),('mixed',count,5-count))

    def test_known_same(self):
        self.assertEqual(self.claim('known_same','AB_same')['status'],'all_true')
        self.assertEqual(self.claim('known_same','E_disjoint')['status'],'all_false')
        self.assertEqual(self.claim('known_same','without_A')['status'],'all_false')

    def test_known_distinct(self):
        self.assertEqual(self.claim('known_distinct','AB_same')['status'],'all_false')
        self.assertEqual(self.claim('known_distinct','E_disjoint')['status'],'all_true')
        self.assertEqual(self.claim('known_distinct','without_A')['status'],'all_true')

    def test_partial_distinct(self):
        self.assertEqual(self.claim('partial_distinct','E_disjoint')['status'],'all_true')
        self.assertEqual(self.claim('partial_distinct','three_groups')['status'],'mixed')

    def test_empty_not_vacuous(self):
        for c in self.cases['transitive_conflict']['certificate']['claims'].values():
            self.assertEqual(c,{'status':'empty_identity_family','true_worlds':[],'false_worlds':[]})

    def test_joint_routes(self):
        for name,count in [('AB_same',3),('E_disjoint',4),('E_requires_two',5),('without_A',7)]:
            self.assertEqual(len(self.claim('joint_routes',name)['true_worlds']),count)

    def test_compatible_control(self):
        self.assertEqual(self.claim('compatible_control','full_conflict')['status'],'all_false')
        self.assertEqual(self.claim('compatible_control','E_requires_two')['status'],'mixed')

    def test_direct_activation_and_solver(self):
        for v in self.cases.values():
            c,r = v['contract'],v['certificate']
            graph = c['identity']['graph']
            for w in r['identity']['worlds']:
                groups = w['groups']
                for q in c['claims'].values():
                    if q['kind']=='conflict_without':
                        kept = {x for g in groups if set(g).isdisjoint(q['roots']) for x in g}
                        nodes = pv.activate(kept,graph['derived'])
                        obs = [v['constraint'] for v in graph['constraints'].values() if v['node'] in nodes]
                        expected = pv.fiber.analyze([0]*graph['n'],obs)['status']=='inconsistent'
                    elif q['kind'] in ('support_at_least','disjoint_supports'):
                        valid = []
                        for s in pv.ex.subsets(range(len(groups))):
                            nodes = pv.activate({x for j in s for x in groups[j]},graph['derived'])
                            if q['node'] in nodes:
                                valid.append(s)
                        expected = min(map(len,valid))>=q['k'] if q['kind']=='support_at_least' else any(a.isdisjoint(b) for a,b in itertools.combinations(valid,2))
                    elif q['kind']=='same':
                        expected = {x:i for i,g in enumerate(groups) for x in g}[q['pair'][0]] == {x:i for i,g in enumerate(groups) for x in g}[q['pair'][1]]
                    else:
                        expected = len({g[0] for g in groups})>=q['k']
                    self.assertEqual(p.evaluate(q,w),expected)

    def test_partition_coverage(self):
        for v in self.cases.values():
            r = v['certificate']
            worlds = sorted(w['groups'] for w in r['identity']['worlds'])
            for c in r['claims'].values():
                self.assertEqual(sorted(c['true_worlds']+c['false_worlds']),worlds)

    def test_no_generators(self):
        with patch('fsl_rai_gse.source_identity.analyze',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.source_identity.partitions',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.fiber.analyze',side_effect=RuntimeError('disabled')):
            self.assertTrue(p.verify(self.data))

    def test_forged_claims(self):
        v = self.cases['unknown_alternatives']
        for field,value in [('status','all_true'),('false_worlds',[]),('true_worlds',[])]:
            r = copy.deepcopy(v['certificate'])
            r['claims']['AB_same'][field] = value
            self.assertFalse(p.check(v['contract'],r))

    def test_missing_world_or_claim(self):
        v = self.cases['unknown_alternatives']
        r = copy.deepcopy(v['certificate'])
        r['identity']['worlds'].pop()
        self.assertFalse(p.check(v['contract'],r))
        r = copy.deepcopy(v['certificate'])
        del r['claims']['AB_same']
        self.assertFalse(p.check(v['contract'],r))

    def test_invalid_claims(self):
        c = p.fixtures()['unknown_alternatives']
        for q in ({'kind':'same','pair':['B','A']},{'kind':'groups_at_least','k':True},{'kind':'support_at_least','node':'missing','k':1},{'kind':'conflict_without','roots':['A','A']},{'kind':'unknown'}):
            with self.assertRaises(ValueError):
                p.specification(dict(c,claims={'bad':q}))

    def test_report_substitution(self):
        r = copy.deepcopy(self.data)
        r['cases']['unknown_alternatives']['contract']['claims']['three_groups']['k'] = 2
        r['body_sha256'] = digest({k:v for k,v in r.items() if k!='body_sha256'})
        with self.assertRaises(ValueError):
            p.verify(r)


if __name__ == '__main__':
    unittest.main()
