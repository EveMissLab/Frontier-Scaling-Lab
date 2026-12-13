"""P20: finite source-identity ambiguity and declared evidence audit."""
import argparse
import itertools
import json
from pathlib import Path
from . import provenance as pv
from .experiment import canonical, digest

VERSION = '2.1.0'


def specification(c):
    if not isinstance(c, dict) or set(c) != {'graph', 'same', 'different'}:
        raise ValueError('invalid identity contract')
    _, roots, derived, records = pv.specification(c['graph'])
    roots = sorted(roots)
    for key in ('same', 'different'):
        pairs = c[key]
        if not isinstance(pairs, list) or any(not isinstance(p, list) or len(p) != 2 or
                not all(isinstance(x, str) and x in roots for x in p) or p[0] >= p[1] for p in pairs):
            raise ValueError('invalid canonical identity pair')
        if len({tuple(p) for p in pairs}) != len(pairs):
            raise ValueError('duplicate relation')
    return roots, derived, records


def partitions(roots):
    if not roots:
        yield []
        return
    for p in partitions(roots[:-1]):
        for j in range(len(p)):
            yield [g + [roots[-1]] if i == j else g[:] for i,g in enumerate(p)]
        yield p + [[roots[-1]]]


def admissible(c, p):
    g = {r:b[0] for b in p for r in b}
    return all(g[a] == g[b] for a,b in c['same']) and all(g[a] != g[b] for a,b in c['different'])


def world(c, proof, p):
    owner = {r:b[0] for b in p for r in b}
    names = [b[0] for b in p]
    def project(family):
        return pv.minimal({owner[r] for r in s} for s in family)
    supports = {k:project(v) for k,v in proof['supports'].items()}
    cores = project(proof['source_cores'])
    withdrawals = pv.minimal(s for s in pv.ex.subsets(names) if all(s & set(q) for q in cores))
    return {'groups':p, 'supports':supports, 'cores':cores, 'withdrawals':withdrawals}


def summarize(roots, worlds):
    if not worlds:
        return {'status':'identity_inconsistent','group_count':None,'relations':None,'support_sizes':None}
    relations = []
    for a,b in itertools.combinations(roots,2):
        same = [any(a in g and b in g for g in w['groups']) for w in worlds]
        relations.append({'pair':[a,b], 'status':'same' if all(same) else 'different' if not any(same) else 'unknown'})
    counts = [len(w['groups']) for w in worlds]
    sizes = {k:[min(len(s) for w in worlds for s in w['supports'][k]),
                max(min(map(len,w['supports'][k])) for w in worlds)] for k in worlds[0]['supports']}
    return {'status':'compatible_identity_family','group_count':[min(counts),max(counts)],
            'relations':relations,'support_sizes':sizes}


def analyze(c):
    roots, _, _ = specification(c)
    proof = pv.analyze(c['graph'])
    worlds = [world(c,proof,p) for p in partitions(roots) if admissible(c,p)]
    result = {'contract_sha256':digest(c),'provenance':proof,'worlds':worlds,'summary':summarize(roots,worlds)}
    if not check(c,result):
        raise ArithmeticError('identity certificate failed')
    return result


def check(c, result):
    """Independent restricted-growth enumeration and direct group-subset replay."""
    try:
        roots, derived, records = specification(c)
        if set(result) != {'contract_sha256','provenance','worlds','summary'} or result['contract_sha256'] != digest(c):
            return False
        proof = result['provenance']
        if not pv.check(c['graph'],proof):
            return False
        expected = set()
        for labels in itertools.product(range(len(roots)),repeat=len(roots)):
            if labels[0] != 0 or any(labels[i] > 1+max(labels[:i]) for i in range(1,len(labels))):
                continue
            groups = [[r for r,x in zip(roots,labels) if x == j] for j in range(max(labels)+1)]
            if admissible(c,groups):
                expected.add(tuple(map(tuple,groups)))
        seen = set()
        constraint_cores = [set(e['ids']) for e in proof['diagnosis']['cores']]
        for w in result['worlds']:
            if set(w) != {'groups','supports','cores','withdrawals'}:
                return False
            groups = w['groups']
            key = tuple(map(tuple,groups))
            if key not in expected or key in seen:
                return False
            seen.add(key)
            names = {g[0] for g in groups}
            table = []
            for q in pv.ex.subsets(names):
                kept = {r for g in groups if g[0] in q for r in g}
                nodes = pv.activate(kept,derived)
                active = {a for a,v in records.items() if v['node'] in nodes}
                table.append((q,nodes,any(k <= active for k in constraint_cores)))
            support = {k:pv.minimal(q for q,n,_ in table if k in n) for k in roots+[v['id'] for v in derived]}
            cores = pv.minimal(q for q,_,bad in table if bad)
            withdrawals = pv.minimal(names-q for q,_,bad in table if not bad)
            if canonical([w['supports'],w['cores'],w['withdrawals']]) != canonical([support,cores,withdrawals]):
                return False
        return seen == expected and canonical(result['summary']) == canonical(summarize(roots,result['worlds']))
    except (ValueError,TypeError,KeyError,IndexError,AttributeError,ZeroDivisionError):
        return False


def fixtures():
    graphs = pv.fixtures()
    def c(name,same=(),different=()):
        return {'graph':graphs[name],'same':list(same),'different':list(different)}
    return {
        'unknown_alternatives':c('alternative_support'),
        'known_same':c('alternative_support',[['A','B']],[['A','P']]),
        'known_distinct':c('alternative_support',different=[['A','B'],['A','P'],['B','P']]),
        'transitive_conflict':c('alternative_support',[['A','B'],['B','P']],[['A','P']]),
        'partial_distinct':c('alternative_support',different=[['A','B']]),
        'joint_routes':c('two_disjoint_routes',different=[['A','C']]),
        'shared_root':c('shared_diamond'),
        'compatible_control':c('compatible'),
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
            raise ValueError('invalid identity certificate: '+k)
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
        print('PASS: eight identity-family contracts verified')
    else:
        raw = json.dumps(report(),sort_keys=True,ensure_ascii=False,indent=2,allow_nan=False)+'\n'
        if a.output:
            with a.output.open('x',encoding='utf-8',newline='\n') as f:
                f.write(raw)
        else:
            print(raw,end='')


if __name__ == '__main__':
    main()
