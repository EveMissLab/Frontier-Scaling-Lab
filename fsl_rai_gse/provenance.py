"""P19: fixed finite AND/OR provenance and conflict audit."""
import argparse
import json
from pathlib import Path
from . import exclusion as ex, fiber
from .experiment import canonical, digest

VERSION = '2.0.0'


def minimal(sets):
    unique = set(map(frozenset, sets))
    return ex.ordered(s for s in unique if not any(t < s for t in unique))


def specification(c):
    if set(c) != {'n', 'roots', 'derived', 'constraints'}:
        raise ValueError('invalid contract')
    n, roots, derived, records = (c[k] for k in ('n','roots','derived','constraints'))
    def valid_id(x):
        return isinstance(x, str) and bool(x.strip())
    if type(n) is not int or not 2 <= n <= 5 or not isinstance(roots,list) or not 1 <= len(roots) <= 6:
        raise ValueError('invalid finite dimensions')
    if not all(map(valid_id,roots)) or len(set(roots)) != len(roots):
        raise ValueError('invalid roots')
    known = set(roots)
    if not isinstance(derived,list) or len(derived) > 10:
        raise ValueError('invalid derived nodes')
    for node in derived:
        if set(node) != {'id','clauses'} or not valid_id(node['id']) or node['id'] in known:
            raise ValueError('invalid node identity')
        clauses = node['clauses']
        if not isinstance(clauses,list) or not 1 <= len(clauses) <= 4:
            raise ValueError('invalid alternatives')
        for clause in clauses:
            if not isinstance(clause,list) or not clause or not all(valid_id(x) and x in known for x in clause) or len(set(clause)) != len(clause):
                raise ValueError('invalid or forward dependency')
        known.add(node['id'])
    if not isinstance(records,dict) or len(records) > 6:
        raise ValueError('invalid constraint count')
    for k,v in records.items():
        if not valid_id(k) or set(v) != {'node','constraint'} or v['node'] not in known:
            raise ValueError('invalid constraint reference')
        fiber.contract([0]*n,[v['constraint']])
    return n,roots,derived,records


def conjunction(families):
    result = [[]]
    for family in families:
        result = minimal(set(a) | set(b) for a in result for b in family)
    return result


def support_families(roots, derived):
    out = {r:[[r]] for r in roots}
    for v in derived:
        out[v['id']] = minimal(s for clause in v['clauses'] for s in conjunction(out[k] for k in clause))
    return out


def activate(root_subset, derived):
    active = set(root_subset)
    for v in derived:
        if any(set(clause) <= active for clause in v['clauses']):
            active.add(v['id'])
    return active


def source_cores(records, supports, diagnosis):
    return minimal(s for core in diagnosis['cores']
                   for s in conjunction(supports[records[k]['node']] for k in core['ids']))


def audit_table(roots, derived, records, diagnosis):
    cores = [set(v['ids']) for v in diagnosis['cores']]
    table = []
    for s in ex.subsets(roots):
        nodes = activate(s,derived)
        kept = {k for k,v in records.items() if v['node'] in nodes}
        table.append({'roots':sorted(s),'nodes':sorted(nodes),'constraints':sorted(kept),
                      'inconsistent':any(q <= kept for q in cores)})
    return table


def analyze(c):
    n,roots,derived,records = specification(c)
    supports = support_families(roots,derived)
    diagnosis = ex.diagnose(n,[],{k:v['constraint'] for k,v in records.items()})
    cores = source_cores(records,supports,diagnosis)
    withdrawals = minimal(s for s in ex.subsets(roots) if all(s & set(q) for q in cores))
    result = {'contract_sha256':digest(c),'diagnosis':diagnosis,'supports':supports,
              'source_cores':cores,'source_withdrawals':withdrawals,
              'table':audit_table(roots,derived,records,diagnosis)}
    if not check(c,result):
        raise ArithmeticError('invalid provenance certificate')
    return result


def check(c, result):
    """Use independent forward activation and finite coverage, not the generators."""
    try:
        n,roots,derived,records = specification(c)
        if set(result) != {'contract_sha256','diagnosis','supports','source_cores','source_withdrawals','table'} or result['contract_sha256'] != digest(c):
            return False
        diag = result['diagnosis']
        if not ex.check_diagnosis(n,[],{k:v['constraint'] for k,v in records.items()},diag):
            return False
        table = audit_table(roots,derived,records,diag)
        expected = {k:minimal(s['roots'] for s in table if k in s['nodes'])
                    for k in roots+[v['id'] for v in derived]}
        cores = minimal(s['roots'] for s in table if s['inconsistent'])
        withdrawals = minimal(set(roots)-set(s['roots']) for s in table if not s['inconsistent'])
        return all(canonical(result[k]) == canonical(v) for k,v in
                   [('table',table),('supports',expected),('source_cores',cores),('source_withdrawals',withdrawals)])
    except (ValueError,TypeError,KeyError,IndexError,AttributeError,ZeroDivisionError):
        return False


def fixtures():
    def d(i,*clauses):
        return {'id':i,'clauses':[list(s) for s in clauses]}
    def c(roots,derived,low,high):
        records = {k:{'node':v,'constraint':[[1,0],bound,bound]}
                   for k,v,bound in [('L',low,0),('H',high,1)]}
        return {'n':2,'roots':roots,'derived':derived,'constraints':records}
    return {
        'shared_diamond':c(['S'],[d('A',['S']),d('B',['S']),d('C',['A','B'])],'A','C'),
        'alternative_support':c(['P','A','B'],[d('E',['A'],['B'])],'P','E'),
        'joint_support':c(['A','B','C'],[d('E',['A','B'],['C'])],'A','E'),
        'absorbed_support':c(['A','B'],[d('E',['A'],['A','B'])],'B','E'),
        'two_disjoint_routes':c(['A','B','C','D'],[d('E',['A','B'],['C','D'])],'E','E'),
        'compatible':{'n':2,'roots':['A','B'],'derived':[d('E',['A','B'])],
                      'constraints':{'L':{'node':'E','constraint':[[1,0],0,1]}}},
        'empty_constraints':{'n':2,'roots':['A'],'derived':[],'constraints':{}},
    }


def report():
    body = {'version':VERSION,'evidence_level':'finite_mathematical_fixture_only',
            'cases':{k:{'contract':c,'certificate':analyze(c)} for k,c in fixtures().items()}}
    return {**body,'body_sha256':digest(body)}


def verify(value, expected_sha256=None):
    if not isinstance(value,dict) or set(value) != {'version','evidence_level','cases','body_sha256'}:
        raise ValueError('invalid report schema')
    body = {k:v for k,v in value.items() if k != 'body_sha256'}
    expected = fixtures()
    if (value['version'] != VERSION or value['evidence_level'] != 'finite_mathematical_fixture_only'
            or digest(body) != value['body_sha256'] or (expected_sha256 is not None and expected_sha256 != value['body_sha256'])
            or set(value['cases']) != set(expected)):
        raise ValueError('report identity mismatch')
    for k,v in value['cases'].items():
        if set(v) != {'contract','certificate'} or canonical(v['contract']) != canonical(expected[k]) or not check(expected[k],v['certificate']):
            raise ValueError('invalid provenance certificate: '+k)
    return True


def main():
    p = argparse.ArgumentParser(description=__doc__)
    mode = p.add_mutually_exclusive_group()
    mode.add_argument('--output',type=Path)
    mode.add_argument('--verify',type=Path)
    p.add_argument('--expected-sha256')
    a = p.parse_args()
    if a.expected_sha256 and not a.verify:
        p.error('expected hash requires --verify')
    if a.verify:
        verify(json.loads(a.verify.read_text(encoding='utf-8')),a.expected_sha256)
        print('PASS: seven provenance contracts verified')
    else:
        raw = json.dumps(report(),sort_keys=True,ensure_ascii=False,indent=2,allow_nan=False)+'\n'
        if a.output:
            with a.output.open('x',encoding='utf-8',newline='\n') as f:
                f.write(raw)
        else:
            print(raw,end='')


if __name__ == '__main__':
    main()
