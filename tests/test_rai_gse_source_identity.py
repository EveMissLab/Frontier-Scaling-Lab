import copy
import unittest
from unittest.mock import patch
from fsl_rai_gse import source_identity as si
from fsl_rai_gse.experiment import digest


class TestSourceIdentity(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = si.report()
        cls.cases = cls.data['cases']

    def cert(self,k):
        return self.cases[k]['certificate']

    def test_bell_numbers(self):
        for n,count in enumerate((1,2,5,15,52,203),1):
            self.assertEqual(len(list(si.partitions(list('ABCDEF')[:n]))),count)

    def test_world_counts(self):
        self.assertEqual([len(self.cert(k)['worlds']) for k in self.cases], [5,1,1,0,3,10,1,2])

    def test_unknown_not_distinct(self):
        c = self.cert('unknown_alternatives')
        self.assertEqual(c['summary']['group_count'],[1,3])
        self.assertTrue(all(r['status']=='unknown' for r in c['summary']['relations']))
        w = next(w for w in c['worlds'] if len(w['groups'])==1)
        self.assertEqual(w['cores'],[['A']])
        self.assertEqual(w['withdrawals'],[['A']])

    def test_known_same_and_distinct(self):
        a,b = (self.cert(k)['worlds'][0] for k in ('known_same','known_distinct'))
        self.assertEqual(a['groups'],[['A','B'],['P']])
        self.assertEqual(a['supports']['E'],[['A']])
        self.assertEqual(a['withdrawals'],[['A'],['P']])
        self.assertEqual(b['supports']['E'],[['A'],['B']])
        self.assertEqual(b['withdrawals'],[['P'],['A','B']])

    def test_inconsistent_identity_not_vacuous(self):
        c = self.cert('transitive_conflict')
        self.assertEqual(c['worlds'],[])
        self.assertEqual(c['summary'],{'status':'identity_inconsistent','group_count':None,'relations':None,'support_sizes':None})

    def test_partial_relation(self):
        r = self.cert('partial_distinct')['summary']['relations']
        self.assertEqual([v['status'] for v in r],['different','unknown','unknown'])

    def test_joint_support_range(self):
        c = self.cert('joint_routes')
        self.assertEqual(c['summary']['support_sizes']['E'],[1,2])
        self.assertEqual(c['summary']['group_count'],[2,4])

    def test_shared_root(self):
        self.assertEqual(self.cert('shared_root')['worlds'][0]['cores'],[['S']])

    def test_compatible_control(self):
        for w in self.cert('compatible_control')['worlds']:
            self.assertEqual(w['cores'],[])
            self.assertEqual(w['withdrawals'],[[]])
        self.assertEqual(self.cert('compatible_control')['summary']['support_sizes']['E'],[1,2])

    def test_generator_disabled(self):
        with patch('fsl_rai_gse.source_identity.partitions',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.source_identity.world',side_effect=RuntimeError('disabled')), patch('fsl_rai_gse.fiber.analyze',side_effect=RuntimeError('disabled')):
            self.assertTrue(si.verify(self.data))

    def test_omitted_duplicate_world(self):
        case = self.cases['unknown_alternatives']
        for op in (lambda w:w.pop(),lambda w:w.append(w[0])):
            r=copy.deepcopy(case['certificate'])
            op(r['worlds'])
            self.assertFalse(si.check(case['contract'],r))

    def test_tampered_world(self):
        case = self.cases['known_same']
        for key,val in [('groups',[['A'],['B'],['P']]),('cores',[]),('withdrawals',[[]]),('supports',{})]:
            r=copy.deepcopy(case['certificate'])
            r['worlds'][0][key]=val
            self.assertFalse(si.check(case['contract'],r))

    def test_tampered_summary(self):
        case=self.cases['transitive_conflict']
        r=copy.deepcopy(case['certificate'])
        r['summary']['group_count']=[0,0]
        self.assertFalse(si.check(case['contract'],r))

    def test_invalid_contract(self):
        c=si.fixtures()['unknown_alternatives']
        for pairs in ([['A','A']],[['P','A']],[['A','Z']],[['A','B'],['A','B']]):
            with self.assertRaises(ValueError):
                si.specification(dict(c,same=pairs))

    def test_report_anchor_and_contract(self):
        self.assertTrue(si.verify(self.data,self.data['body_sha256']))
        with self.assertRaises(ValueError):
            si.verify(self.data,'0'*64)
        r=copy.deepcopy(self.data)
        r['cases']['known_same']['contract']['same']=[]
        r['body_sha256']=digest({k:v for k,v in r.items() if k!='body_sha256'})
        with self.assertRaises(ValueError):
            si.verify(r)


if __name__ == '__main__':
    unittest.main()
