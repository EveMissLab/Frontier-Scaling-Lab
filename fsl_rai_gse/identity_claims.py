"""P22: fixed finite cross-identity claim audit (no identity inference)."""
import argparse
import itertools
import json
from pathlib import Path
from . import source_identity as si
from .experiment import canonical, digest

VERSION = '2.3.0'


def specification(c):
    if set(c) != {'identity', 'claims'}:
        raise ValueError('invalid contract')
    roots, derived, _ = si.specification(c['identity'])
    nodes = set(roots) | {v['id'] for v in derived}
    claims = c['claims']
    if not isinstance(claims, dict) or not 1 <= len(claims) <= 16:
        raise ValueError('invalid claim family')
    for name, q in claims.items():
        if not isinstance(name, str) or not name.strip() or not isinstance(q, dict):
            raise ValueError('invalid claim')
        kind = q.get('kind')
        if kind == 'same':
            if set(q) != {'kind','pair'} or not isinstance(q['pair'],list) or len(q['pair']) != 2 or not all(x in roots for x in q['pair']) or q['pair'][0] >= q['pair'][1]:
                raise ValueError('invalid pair')
        elif kind in ('groups_at_least','support_at_least'):
            fields = {'kind','k'} | ({'node'} if kind == 'support_at_least' else set())
            if set(q) != fields or type(q['k']) is not int or not 1 <= q['k'] <= len(roots) or (kind == 'support_at_least' and q['node'] not in nodes):
                raise ValueError('invalid threshold')
        elif kind == 'disjoint_supports':
            if set(q) != {'kind','node'} or q['node'] not in nodes:
                raise ValueError('invalid support node')
        elif kind == 'conflict_without':
            if set(q) != {'kind','roots'} or not isinstance(q['roots'],list) or q['roots'] != sorted(set(q['roots'])) or not set(q['roots']) <= set(roots):
                raise ValueError('invalid omitted labels')
        else:
            raise ValueError('unknown claim kind')
    return claims


def evaluate(q,w):
    kind = q['kind']
    groups = w['groups']
    if kind == 'same':
        return any(set(q['pair']) <= set(g) for g in groups)
    if kind == 'groups_at_least':
        return len(groups) >= q['k']
    if kind == 'support_at_least':
        return min(map(len,w['supports'][q['node']])) >= q['k']
    if kind == 'disjoint_supports':
        return any(set(a).isdisjoint(b) for a,b in itertools.combinations(w['supports'][q['node']],2))
    remaining = {g[0] for g in groups if set(g).isdisjoint(q['roots'])}
    return any(set(s) <= remaining for s in w['cores'])


def verdict(yes,no):
    return 'empty_identity_family' if not yes and not no else 'mixed' if yes and no else 'all_true' if yes else 'all_false'


def derive(claims,worlds):
    out = {}
    for name,q in sorted(claims.items()):
        yes,no = [],[]
        for w in sorted(worlds,key=lambda w:w['groups']):
            (yes if evaluate(q,w) else no).append(w['groups'])
        out[name] = {'status':verdict(yes,no),'true_worlds':yes,'false_worlds':no}
    return out


def analyze(c):
    claims = specification(c)
    proof = si.analyze(c['identity'])
    return {'contract_sha256':digest(c),'identity':proof,'claims':derive(claims,proof['worlds'])}


def check(c,result):
    try:
        claims = specification(c)
        if set(result) != {'contract_sha256','identity','claims'} or result['contract_sha256'] != digest(c) or not si.check(c['identity'],result['identity']):
            return False
        return canonical(result['claims']) == canonical(derive(claims,result['identity']['worlds']))
    except (ValueError,TypeError,KeyError,IndexError,AttributeError,ZeroDivisionError):
        return False


def fixtures():
    f = si.fixtures()
    def q(kind,**kw):
        return {'kind':kind,**kw}
    common = {'AB_same':q('same',pair=['A','B']), 'three_groups':q('groups_at_least',k=3),
              'E_disjoint':q('disjoint_supports',node='E'), 'without_A':q('conflict_without',roots=['A'])}
    out = {k:{'identity':f[k],'claims':common} for k in ('unknown_alternatives','known_same','known_distinct','transitive_conflict','partial_distinct')}
    out['joint_routes'] = {'identity':f['joint_routes'],'claims':{'AB_same':common['AB_same'],'E_disjoint':common['E_disjoint'],
        'E_requires_two':q('support_at_least',node='E',k=2),'without_A':common['without_A']}}
    out['shared_root'] = {'identity':f['shared_root'],'claims':{'C_disjoint':q('disjoint_supports',node='C'), 'without_S':q('conflict_without',roots=['S'])}}
    out['compatible_control'] = {'identity':f['compatible_control'],'claims':{'AB_same':common['AB_same'], 'E_requires_two':q('support_at_least',node='E',k=2),'full_conflict':q('conflict_without',roots=[])}}
    return out


def report():
    body = {'version':VERSION,'evidence_level':'finite_mathematical_fixture_only','cases':{k:{'contract':c,'certificate':analyze(c)} for k,c in fixtures().items()}}
    return {**body,'body_sha256':digest(body)}


def verify(value):
    if set(value) != {'version','evidence_level','cases','body_sha256'} or value['version'] != VERSION or value['evidence_level'] != 'finite_mathematical_fixture_only' or digest({k:v for k,v in value.items() if k!='body_sha256'}) != value['body_sha256']:
        raise ValueError('invalid report')
    expected = fixtures()
    if set(value['cases']) != set(expected):
        raise ValueError('incomplete report')
    for k,v in value['cases'].items():
        if set(v) != {'contract','certificate'} or canonical(v['contract']) != canonical(expected[k]) or not check(expected[k],v['certificate']):
            raise ValueError('invalid claim certificate: '+k)
    return True


def main():
    p = argparse.ArgumentParser(description=__doc__)
    mode = p.add_mutually_exclusive_group()
    mode.add_argument('--output',type=Path)
    mode.add_argument('--verify',type=Path)
    a = p.parse_args()
    if a.verify:
        verify(json.loads(a.verify.read_text(encoding='utf-8')))
        print('PASS: eight fixed identity claim families verified')
    else:
        raw = json.dumps(report(),sort_keys=True,ensure_ascii=False,indent=2,allow_nan=False)+'\n'
        if a.output:
            with a.output.open('x',encoding='utf-8',newline='\n') as f:
                f.write(raw)
        else:
            print(raw,end='')


if __name__ == '__main__':
    main()
