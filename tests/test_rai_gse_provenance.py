import copy
import itertools
import unittest
from unittest.mock import patch
from fsl_rai_gse import provenance as p
from fsl_rai_gse.experiment import digest


class TestProvenance(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = p.report()
        cls.cases = cls.data['cases']

    def cert(self,k):
        return self.cases[k]['certificate']

    def test_shared_diamond(self):
        c = self.cert('shared_diamond')
        self.assertEqual(c['supports']['C'], [['S']])
        self.assertEqual(c['source_cores'], [['S']])
        self.assertEqual(c['source_withdrawals'], [['S']])

    def test_alternatives(self):
        c = self.cert('alternative_support')
        self.assertEqual(c['supports']['E'], [['A'],['B']])
        self.assertEqual(c['source_cores'], [['A','P'],['B','P']])
        self.assertEqual(c['source_withdrawals'], [['P'],['A','B']])

    def test_joint_support(self):
        c = self.cert('joint_support')
        self.assertEqual(c['supports']['E'], [['C'],['A','B']])
        self.assertEqual(c['source_cores'], [['A','B'],['A','C']])

    def test_absorption(self):
        self.assertEqual(self.cert('absorbed_support')['supports']['E'], [['A']])

    def test_disjoint_routes(self):
        c = self.cert('two_disjoint_routes')
        self.assertEqual(c['source_cores'], [['A','B'],['C','D']])
        self.assertEqual(c['source_withdrawals'], [['A','C'],['A','D'],['B','C'],['B','D']])

    def test_controls(self):
        for k in ('compatible','empty_constraints'):
            c = self.cert(k)
            self.assertEqual(c['source_cores'], [])
            self.assertEqual(c['source_withdrawals'], [[]])
            self.assertFalse(any(s['inconsistent'] for s in c['table']))

    def test_counts(self):
        certs = [v['certificate'] for v in self.cases.values()]
        self.assertEqual(sum(len(c['table']) for c in certs),44)
        self.assertEqual(sum(len(c['source_cores']) for c in certs),8)
        self.assertEqual(sum(len(c['source_withdrawals']) for c in certs),13)
        self.assertEqual(sum(s['inconsistent'] for c in certs for s in c['table']),15)

    def test_exhaustive_small_dags(self):
        # Every nonempty alternative family on two roots, then a second AND gate.
        clauses = [['A'],['B'],['A','B']]
        for mask in range(1,8):
            d = [{'id':'E','clauses':[v for i,v in enumerate(clauses) if mask >> i & 1]},
                 {'id':'F','clauses':[['E','A'],['B']]}]
            f = p.support_families(['A','B'],d)
            for s in p.ex.subsets(['A','B']):
                active = p.activate(s,d)
                for k,v in f.items():
                    self.assertEqual(k in active,any(set(q) <= s for q in v))

    def test_no_generators(self):
        with patch('fsl_rai_gse.fiber.analyze',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.provenance.support_families',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.provenance.source_cores',side_effect=RuntimeError('disabled')):
            self.assertTrue(p.verify(self.data))

    def test_each_subset_direct_solver(self):
        for v in self.cases.values():
            c,r = v['contract'],v['certificate']
            for s in r['table']:
                actual = p.fiber.analyze([0]*c['n'],[c['constraints'][k]['constraint'] for k in s['constraints']])
                self.assertEqual(actual['status']=='inconsistent',s['inconsistent'])

    def test_tampered_supports_and_cores(self):
        v = self.cases['alternative_support']
        for field in ('source_cores','source_withdrawals','table'):
            c = copy.deepcopy(v['certificate'])
            c[field].pop()
            self.assertFalse(p.check(v['contract'],c))
        c = copy.deepcopy(v['certificate'])
        c['supports']['E'].pop()
        self.assertFalse(p.check(v['contract'],c))

    def test_tampered_farkas(self):
        v = self.cases['shared_diamond']
        c = copy.deepcopy(v['certificate'])
        d = c['diagnosis']['cores'][0]['certificate']
        d['dual'] = ['0']*len(d['dual'])
        self.assertFalse(p.check(v['contract'],c))

    def test_invalid_graph(self):
        c = p.fixtures()['shared_diamond']
        for nodes in ([{'id':'A','clauses':[['A']]}], [{'id':'A','clauses':[['B']]},{'id':'B','clauses':[['A']]}],
                      [{'id':'S','clauses':[['S']]}], [{'id':'A','clauses':[[]]}], [{'id':'A','clauses':[['S','S']]}]):
            with self.assertRaises(ValueError):
                p.specification(dict(c,derived=nodes))

    def test_invalid_reference(self):
        c = p.fixtures()['compatible']
        for bad in (dict(c,roots=['A','A']),dict(c,n=True),dict(c,constraints={'L':{'node':'missing','constraint':[[1,0],0,1]}})):
            with self.assertRaises(ValueError):
                p.specification(bad)

    def test_anchor_and_contract(self):
        self.assertTrue(p.verify(self.data,self.data['body_sha256']))
        with self.assertRaises(ValueError):
            p.verify(self.data,'0'*64)
        v = copy.deepcopy(self.data)
        v['cases']['alternative_support']['contract']['derived'][0]['clauses'].pop()
        v['body_sha256'] = digest({k:x for k,x in v.items() if k!='body_sha256'})
        with self.assertRaises(ValueError):
            p.verify(v)


if __name__ == '__main__':
    unittest.main()
