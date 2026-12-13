"""P21: finite historical source-identity contract audit."""
import argparse
import json
from pathlib import Path
from . import source_identity as si
from .experiment import canonical, digest

VERSION = '2.2.0'


def states(c):
    if not isinstance(c, dict) or set(c) != {'base', 'events'}:
        raise ValueError('invalid history contract')
    base, events = c['base'], c['events']
    roots, _, _ = si.specification(base)
    if not isinstance(events, list) or len(events) > 8:
        raise ValueError('invalid history length')
    active, seen = {}, set()
    def current():
        out = {'graph': base['graph']}
        for kind in ('same', 'different'):
            pairs = {tuple(p) for p in base[kind]}
            pairs.update(tuple(e['pair']) for e in active.values() if e['kind'] == kind)
            out[kind] = [list(p) for p in sorted(pairs)]
        return out, dict(sorted(active.items()))
    yield current()
    for e in events:
        if not isinstance(e, dict) or set(e) != {'id', 'op', 'old', 'kind', 'pair'}:
            raise ValueError('invalid event schema')
        i, op, old, kind, pair = (e[k] for k in ('id','op','old','kind','pair'))
        if not isinstance(i,str) or not i.strip() or i in seen or op not in ('add','withdraw','replace'):
            raise ValueError('invalid event identity or operation')
        if op == 'add':
            if old is not None:
                raise ValueError('add must not reference prior evidence')
        elif not isinstance(old,str) or old not in active:
            raise ValueError('revision must reference active event')
        if op == 'withdraw':
            if kind is not None or pair is not None:
                raise ValueError('withdraw must not supply a relation')
        elif (kind not in ('same','different') or not isinstance(pair,list) or len(pair) != 2
              or not all(isinstance(x,str) and x in roots for x in pair) or pair[0] >= pair[1]):
            raise ValueError('invalid relation')
        if op != 'add':
            del active[old]
        if op != 'withdraw':
            active[i] = {'kind':kind,'pair':pair}
        seen.add(i)
        yield current()


def key(groups):
    return tuple(map(tuple, groups))


def world_keys(proof):
    return {key(w['groups']) for w in proof['worlds']}


def derive(c, i, active, proof, baseline, prior):
    now = world_keys(proof)
    universe = world_keys(baseline)
    old = world_keys(prior['identity']) if prior is not None else universe
    before = set(prior['active']) if prior is not None else set()
    ids = set(active)
    if not now <= universe:
        raise ValueError('world outside fixed background')
    checks = []
    for groups in sorted(universe):
        owner = {r:g[0] for g in groups for r in g}
        failed = [j for j,e in active.items() if (owner[e['pair'][0]] == owner[e['pair'][1]]) != (e['kind']=='same')]
        valid = not failed
        if valid != (groups in now):
            raise ValueError('world replay disagrees with identity certificate')
        checks.append({'groups':[list(g) for g in groups], 'failed_ids':failed,
                       'compatible':valid, 'regained':prior is not None and groups not in old and valid})
    if prior is None:
        mode, change = 'initial','initial'
    else:
        mode = 'added_only' if before < ids else 'removed_only' if ids < before else 'same_ids' if ids == before else 'mixed'
        change = 'equal' if old == now else 'expanded' if old < now else 'contracted' if now < old else 'incomparable'
        if mode in ('added_only','same_ids') and not now <= old:
            raise ValueError('invalid tightening')
        if mode in ('removed_only','same_ids') and not old <= now:
            raise ValueError('invalid relaxation')
    return {'version':i,'prefix_sha256':digest([c['base'],c['events'][:i]]),
            'active':list(active),'removed':sorted(before-ids),'added':sorted(ids-before),
            'mode':mode,'change':change,'eliminated':len(old-now),'restored':len(now-old),
            'world_checks':checks}


def analyze(c):
    snaps = []
    for i,(contract,active) in enumerate(states(c)):
        proof = si.analyze(contract)
        baseline = snaps[0]['identity'] if snaps else proof
        snaps.append({'identity':proof, **derive(c,i,active,proof,baseline,snaps[-1] if snaps else None)})
    result = {'contract_sha256':digest(c),'snapshots':snaps}
    if not check(c,result):
        raise ArithmeticError('invalid identity history')
    return result


def check(c,result):
    try:
        history = list(states(c))
        if set(result) != {'contract_sha256','snapshots'} or result['contract_sha256'] != digest(c):
            return False
        snaps = result['snapshots']
        if not isinstance(snaps,list) or len(snaps) != len(history):
            return False
        for i,(contract,active) in enumerate(history):
            s = snaps[i]
            if not si.check(contract,s['identity']):
                return False
            d = derive(c,i,active,s['identity'],snaps[0]['identity'],snaps[i-1] if i else None)
            if set(s) != set(d)|{'identity'} or canonical({k:s[k] for k in d}) != canonical(d):
                return False
        return True
    except (ValueError,TypeError,KeyError,IndexError,AttributeError,ZeroDivisionError):
        return False


def fixtures():
    f = si.fixtures()
    def e(i,op,old=None,kind=None,pair=None):
        return {'id':i,'op':op,'old':old,'kind':kind,'pair':pair}
    def c(base,*events):
        return {'base':f[base],'events':list(events)}
    return {
        'duplicate_identity':c('unknown_alternatives',e('E1','add',kind='same',pair=['A','B']),e('E2','add',kind='same',pair=['A','B']),e('E3','withdraw','E1'),e('E4','withdraw','E2')),
        'switch_relation':c('unknown_alternatives',e('E1','add',kind='same',pair=['A','B']),e('E2','replace','E1','different',['A','B']),e('E3','withdraw','E2')),
        'transitive_revision':c('unknown_alternatives',e('E1','add',kind='same',pair=['A','B']),e('E2','add',kind='same',pair=['B','P']),e('E3','add',kind='different',pair=['A','P']),e('E4','withdraw','E2'),e('E5','withdraw','E3')),
        'fixed_distinction':c('joint_routes',e('E1','add',kind='same',pair=['A','B']),e('E2','add',kind='same',pair=['C','D']),e('E3','withdraw','E1')),
        'fixed_empty':c('transitive_conflict',e('E1','add',kind='different',pair=['A','B']),e('E2','withdraw','E1')),
    }


def report():
    body = {'version':VERSION,'evidence_level':'finite_mathematical_fixture_only',
            'cases':{k:{'contract':c,'certificate':analyze(c)} for k,c in fixtures().items()}}
    return {**body,'body_sha256':digest(body)}


def verify(value,expected_sha256=None):
    if not isinstance(value,dict) or set(value) != {'version','evidence_level','cases','body_sha256'}:
        raise ValueError('invalid report schema')
    body = {k:v for k,v in value.items() if k!='body_sha256'}
    expected = fixtures()
    if (value['version'] != VERSION or value['evidence_level'] != 'finite_mathematical_fixture_only'
            or digest(body) != value['body_sha256'] or (expected_sha256 is not None and expected_sha256 != value['body_sha256'])
            or set(value['cases']) != set(expected)):
        raise ValueError('report identity mismatch')
    for k,v in value['cases'].items():
        if set(v) != {'contract','certificate'} or canonical(v['contract']) != canonical(expected[k]) or not check(expected[k],v['certificate']):
            raise ValueError('invalid identity history: '+k)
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
        print('PASS: five finite identity histories verified')
    else:
        raw = json.dumps(report(),sort_keys=True,ensure_ascii=False,indent=2,allow_nan=False)+'\n'
        if a.output:
            with a.output.open('x',encoding='utf-8',newline='\n') as f:
                f.write(raw)
        else:
            print(raw,end='')


if __name__ == '__main__':
    main()
