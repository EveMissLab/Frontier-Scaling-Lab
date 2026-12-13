"""P18: finite layered constraints and declared-source conflict certificates."""
import argparse
import json
from pathlib import Path
from . import fiber, exclusion as ex
from .experiment import canonical, digest

VERSION = '1.9.0'
LAYERS = ('common', 'model', 'observation')


def specification(c):
    if set(c) != {'n', 'common', 'models', 'observations'} or not isinstance(c['models'], dict) or not 1 <= len(c['models']) <= 6:
        raise ValueError('invalid family')
    n = c['n']
    if type(n) is not int or not 2 <= n <= 5:
        raise ValueError('invalid state count')
    seen = set()
    def records(seq, layer):
        if not isinstance(seq, list):
            raise ValueError('invalid layer records')
        out = {}
        for v in seq:
            if set(v) != {'id', 'source', 'constraint'} or any(not isinstance(v[k], str) or not v[k].strip() for k in ('id', 'source')) or v['id'] in seen:
                raise ValueError('invalid or duplicate constraint ID')
            fiber.contract([0]*n, [v['constraint']])
            seen.add(v['id'])
            out[v['id']] = {**v, 'layer': layer}
        return out
    common = records(c['common'], 'common')
    obs = records(c['observations'], 'observation')
    models = {}
    for k, seq in c['models'].items():
        if not isinstance(k, str) or not k.strip():
            raise ValueError('invalid model ID')
        models[k] = {**common, **records(seq, 'model'), **obs}
        if len(models[k]) > 8:
            raise ValueError('too many constraints')
    return n, models


def minimal(sets):
    unique = set(map(frozenset, sets))
    return ex.ordered(s for s in unique if not any(t < s for t in unique))


def derive(records, full):
    cores = [set(v['ids']) for v in full['cores']]
    active = {k for k,v in records.items() if v['layer'] == 'observation'}
    prefix = set()
    stages = {}
    for layer in LAYERS:
        prefix.update(k for k,v in records.items() if v['layer'] == layer)
        stages[layer] = 'inconsistent' if any(s <= prefix for s in cores) else 'compatible'
    first = next((k for k in LAYERS if stages[k] == 'inconsistent'), None)
    grouped = minimal({records[k]['source'] for k in s} for s in cores)
    sources = {v['source'] for v in records.values()}
    hits = [s for s in ex.subsets(sources) if all(s & set(g) for g in grouped)]
    return {'stages': stages, 'first_conflict_layer': first,
            'relative_observation_cores': minimal(s & active for s in cores),
            'source_cores': grouped, 'source_withdrawal_sets': minimal(hits),
            'core_layers': [sorted({records[k]['layer'] for k in s}) for s in cores]}


def analyze(c):
    n, models = specification(c)
    result = {'contract_sha256': digest(c), 'models': {}}
    for name, records in models.items():
        active = {k:v['constraint'] for k,v in records.items() if v['layer'] == 'observation'}
        background = [records[k]['constraint'] for k in sorted(set(records)-set(active))]
        full = ex.diagnose(n, [], {k:v['constraint'] for k,v in records.items()})
        relative = ex.diagnose(n, background, active)
        result['models'][name] = {'full': full, 'relative': relative, 'interpretation': derive(records, full)}
    if not check(c, result):
        raise ArithmeticError('layered certificate failed')
    return result


def check(c, result):
    """Direct certificate checks and exact projections; no solver calls."""
    try:
        n, models = specification(c)
        if set(result) != {'contract_sha256', 'models'} or result['contract_sha256'] != digest(c) or set(result['models']) != set(models):
            return False
        for name, records in models.items():
            m = result['models'][name]
            active = {k:v['constraint'] for k,v in records.items() if v['layer'] == 'observation'}
            background = [records[k]['constraint'] for k in sorted(set(records)-set(active))]
            if (set(m) != {'full','relative','interpretation'}
                    or not ex.check_diagnosis(n, [], {k:v['constraint'] for k,v in records.items()}, m['full'])
                    or not ex.check_diagnosis(n, background, active, m['relative'])):
                return False
            d = derive(records, m['full'])
            if canonical(d) != canonical(m['interpretation']) or d['relative_observation_cores'] != [v['ids'] for v in m['relative']['cores']]:
                return False
            # Check every declared source subset directly against full core coverage.
            for s in ex.subsets({v['source'] for v in records.values()}):
                keep = {k for k,v in records.items() if v['source'] in s}
                if any(set(v['ids']) <= keep for v in m['full']['cores']) != any(set(g) <= s for g in d['source_cores']):
                    return False
        return True
    except (ValueError, TypeError, KeyError, IndexError, AttributeError, ZeroDivisionError):
        return False


def fixtures():
    x,y,z = [1,0,0],[0,1,0],[1,1,0]
    def r(i, source, row, lo, hi):
        return {'id':i,'source':source,'constraint':[row,lo,hi]}
    def c(common, models, obs):
        return {'n':3,'common':common,'models':models,'observations':obs}
    a = r('C','prior',x,0,0)
    return {
        'common_conflict': c([a,r('D','other_prior',x,1,1)],{'broad':[]},[r('E','instrument',x,0,0)]),
        'model_conflict': c([a],{'strict':[r('M','model',x,1,1)],'broad':[]},[r('E','instrument',x,0,0)]),
        'mixed_conflict': c([a],{'strict':[r('M','model',y,0,0)],'broad':[]},[r('E','instrument',z,'1/2',1)]),
        'duplicate_source': c([a],{'broad':[]},[r('E1','instrument',x,1,1),r('E2','instrument',x,1,1)]),
        'cross_layer_source': c([r('C','shared',x,0,0)],{'strict':[r('M','shared',x,1,1)]},[r('E','instrument',x,0,0)]),
        'observation_conflict': c([],{'broad':[]},[r('E1','instrument1',x,0,0),r('E2','instrument2',x,1,1)]),
        'empty_contract': c([],{'broad':[]},[]),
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
            raise ValueError('invalid layered certificate: '+k)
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
        print('PASS: seven layered conflict families verified')
    else:
        raw = json.dumps(report(),sort_keys=True,ensure_ascii=False,indent=2,allow_nan=False)+'\n'
        if a.output:
            with a.output.open('x',encoding='utf-8',newline='\n') as f:
                f.write(raw)
        else:
            print(raw,end='')


if __name__ == '__main__':
    main()
