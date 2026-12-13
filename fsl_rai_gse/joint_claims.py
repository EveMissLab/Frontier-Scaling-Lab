"""P24: fixed finite signed claims and joint validity certificates."""
import argparse
import json
from pathlib import Path
from . import identity_claims as q, source_identity as si, exclusion as ex
from .experiment import canonical, digest

VERSION = '2.5.0'


def specification(c):
    if set(c) != {'identity', 'claims', 'expected'}:
        raise ValueError('invalid contract')
    claims = q.specification({'identity': c['identity'], 'claims': c['claims']})
    expected = c['expected']
    if not 1 <= len(claims) <= 6 or not isinstance(expected, dict) or set(expected) != set(claims) or any(type(v) is not bool for v in expected.values()):
        raise ValueError('invalid signed claims')
    return sorted(claims)


def summarize(names, groups, rows):
    feasible = [frozenset(r['ids']) for r in rows if r['world_indices']]
    infeasible = [frozenset(r['ids']) for r in rows if not r['world_indices']]
    if not groups:
        return {'status': 'empty_identity_family', 'each_possible': None, 'pairwise_possible': None,
                'joint_possible': None, 'joint_universal': None, 'minimal_incompatible': None, 'maximal_compatible': None}
    joint = next(r['world_indices'] for r in rows if r['ids'] == names)
    each = all(frozenset([i]) in feasible for i in names)
    pairs = all(s in feasible for s in ex.subsets(names) if len(s) == 2)
    return {'status': q.verdict(joint, set(range(len(groups)))-set(joint)),
            'each_possible': each, 'pairwise_possible': pairs, 'joint_possible': bool(joint),
            'joint_universal': len(joint) == len(groups),
            'minimal_incompatible': ex.ordered(s for s in infeasible if not any(t < s for t in infeasible)),
            'maximal_compatible': ex.ordered(s for s in feasible if not any(s < t for t in feasible))}


def derive(c, identity):
    names = specification(c)
    worlds = sorted(identity['worlds'], key=lambda w: w['groups'])
    groups = [w['groups'] for w in worlds]
    domains = {k: {i for i,w in enumerate(worlds) if q.evaluate(c['claims'][k],w) == c['expected'][k]} for k in names}
    rows = []
    for s in ex.subsets(names):
        common = set(range(len(groups)))
        for k in s:
            common &= domains[k]
        rows.append({'ids': sorted(s), 'world_indices': sorted(common)})
    return {'groups': groups, 'domains': {k:sorted(v) for k,v in domains.items()},
            'subsets': rows, 'summary': summarize(names,groups,rows)}


def analyze(c):
    specification(c)
    identity = si.analyze(c['identity'])
    result = {'contract_sha256':digest(c),'identity':identity, **derive(c,identity)}
    if not check(c,result):
        raise ArithmeticError('invalid joint claim certificate')
    return result


def check(c,result):
    """Rebuild all conjunctions by direct world evaluation, not intersections."""
    try:
        names = specification(c)
        if set(result) != {'contract_sha256','identity','groups','domains','subsets','summary'} or result['contract_sha256'] != digest(c) or not si.check(c['identity'],result['identity']):
            return False
        worlds = sorted(result['identity']['worlds'],key=lambda w:w['groups'])
        groups = [w['groups'] for w in worlds]
        satisfied = [{k for k in names if q.evaluate(c['claims'][k],w) == c['expected'][k]} for w in worlds]
        rows = [{'ids':sorted(s),'world_indices':[i for i,a in enumerate(satisfied) if s <= a]} for s in ex.subsets(names)]
        domains = {k:[i for i,a in enumerate(satisfied) if k in a] for k in names}
        return canonical({k:result[k] for k in ('groups','domains','subsets','summary')}) == canonical({'groups':groups,'domains':domains,'subsets':rows,'summary':summarize(names,groups,rows)})
    except (ValueError,TypeError,KeyError,IndexError,AttributeError,ZeroDivisionError):
        return False


def fixtures():
    f = si.fixtures()
    def same(a,b):
        return {'kind':'same','pair':[a,b]}
    ab,bp,ap = same('A','B'),same('B','P'),same('A','P')
    three = {'kind':'groups_at_least','k':3}
    disjoint = {'kind':'disjoint_supports','node':'E'}
    def c(base,claims,expected):
        return {'identity':f[base],'claims':claims,'expected':expected}
    triple = {'X':ab,'Y':bp,'Z':ap}
    return {
        'pairwise_trap':c('unknown_alternatives',triple,{'X':True,'Y':True,'Z':False}),
        'joint_witness':c('unknown_alternatives',triple,{'X':True,'Y':True,'Z':True}),
        'complementary':c('unknown_alternatives',{'X':ab,'not_X':ab},{'X':True,'not_X':False}),
        'impossible_literal':c('known_same',{'X':ab,'three':three},{'X':True,'three':True}),
        'universal':c('known_distinct',{'X':ab,'three':three,'E_disjoint':disjoint},{'X':False,'three':True,'E_disjoint':True}),
        'empty_family':c('transitive_conflict',triple,{'X':True,'Y':True,'Z':False}),
        'route_tradeoff':c('joint_routes',{'X':ab,'two':{'kind':'support_at_least','node':'E','k':2}},{'X':True,'two':True}),
    }


def report():
    body = {'version':VERSION,'evidence_level':'finite_mathematical_fixture_only','cases':{k:{'contract':c,'certificate':analyze(c)} for k,c in fixtures().items()}}
    return {**body,'body_sha256':digest(body)}


def verify(value,expected_sha256=None):
    if not isinstance(value,dict) or set(value) != {'version','evidence_level','cases','body_sha256'} or value['version'] != VERSION or value['evidence_level'] != 'finite_mathematical_fixture_only' or digest({k:v for k,v in value.items() if k!='body_sha256'}) != value['body_sha256'] or (expected_sha256 is not None and value['body_sha256'] != expected_sha256):
        raise ValueError('invalid report')
    expected = fixtures()
    if set(value['cases']) != set(expected):
        raise ValueError('incomplete report')
    for k,v in value['cases'].items():
        if set(v) != {'contract','certificate'} or canonical(v['contract']) != canonical(expected[k]) or not check(expected[k],v['certificate']):
            raise ValueError('invalid joint claim certificate: '+k)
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
        print('PASS: seven fixed joint claim families verified')
    else:
        raw = json.dumps(report(),sort_keys=True,ensure_ascii=False,indent=2,allow_nan=False)+'\n'
        if a.output:
            with a.output.open('x',encoding='utf-8',newline='\n') as f:
                f.write(raw)
        else:
            print(raw,end='')


if __name__ == '__main__':
    main()
