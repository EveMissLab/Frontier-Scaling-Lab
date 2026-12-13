"""P26: fixed finite relation histories and counterexample revalidation."""
import argparse
import itertools
import json
from pathlib import Path
from . import identity_history as h, claim_relations as r, identity_claims as q
from .experiment import canonical, digest

VERSION = '2.7.0'


def specification(c):
    if set(c) != {'history','claims','expected'}:
        raise ValueError('invalid contract')
    list(h.states(c['history']))
    names = r.jc.specification({'identity':c['history']['base'],'claims':c['claims'],'expected':c['expected']})
    if len(names) < 2:
        raise ValueError('at least two fixed claims required')
    return list(itertools.combinations(names,2))


def bits(c,pair,w):
    return ''.join(str(int(q.evaluate(c['claims'][k],w)==c['expected'][k])) for k in pair)


def transition(old,new):
    return {k:{'entered':sorted(set(new[k])-set(old[k])),
               'exited':sorted(set(old[k])-set(new[k])),
               'retained':sorted(set(old[k]) & set(new[k]))} for k in r.CELLS}


def derive(c,history,direct=False):
    pairs = specification(c)
    snaps = history['snapshots']
    base = sorted(snaps[0]['identity']['worlds'],key=lambda w:w['groups'])
    groups = [w['groups'] for w in base]
    index = {h.key(g):i for i,g in enumerate(groups)}
    fixed = [{k:[i for i,w in enumerate(base) if bits(c,pair,w)==k] for k in r.CELLS} for pair in pairs]
    out = []
    for i,s in enumerate(snaps):
        worlds = s['identity']['worlds']
        active = {index[h.key(w['groups'])] for w in worlds}
        records = []
        for j,pair in enumerate(pairs):
            if direct:
                cells = {k:[] for k in r.CELLS}
                for w in worlds:
                    cells[bits(c,pair,w)].append(index[h.key(w['groups'])])
                cells = {k:sorted(v) for k,v in cells.items()}
            else:
                cells = {k:sorted(set(v)&active) for k,v in fixed[j].items()}
            summary = r.summarize(cells)
            changes = None if i==0 else transition(out[-1]['pairs'][j]['cells'],cells)
            records.append({'pair':list(pair),'cells':cells,'summary':summary,'change':changes})
        out.append({'version':i,'prefix_sha256':s['prefix_sha256'],'pairs':records})
    return {'groups':groups,'snapshots':out}


def analyze(c):
    specification(c)
    history = h.analyze(c['history'])
    result = {'contract_sha256':digest(c),'history':history,**derive(c,history)}
    if not check(c,result):
        raise ArithmeticError('invalid relation history')
    return result


def check(c,result):
    try:
        specification(c)
        if set(result) != {'contract_sha256','history','groups','snapshots'} or result['contract_sha256'] != digest(c) or not h.check(c['history'],result['history']):
            return False
        return canonical({k:result[k] for k in ('groups','snapshots')}) == canonical(derive(c,result['history'],direct=True))
    except (ValueError,TypeError,KeyError,IndexError,AttributeError,ZeroDivisionError):
        return False


def fixtures():
    common = {'same':{'kind':'same','pair':['A','B']},'not_disjoint':{'kind':'disjoint_supports','node':'E'},
              'three':{'kind':'groups_at_least','k':3},'two':{'kind':'groups_at_least','k':2}}
    routes = {'same':common['same'],'requires_two':{'kind':'support_at_least','node':'E','k':2},
              'disjoint':common['not_disjoint']}
    return {k:{'history':v,'claims':routes if k=='fixed_distinction' else common,
               'expected':{j:j!='not_disjoint' for j in (routes if k=='fixed_distinction' else common)}}
            for k,v in h.fixtures().items()}


def report():
    body = {'version':VERSION,'evidence_level':'finite_mathematical_fixture_only','cases':{k:{'contract':c,'certificate':analyze(c)} for k,c in fixtures().items()}}
    return {**body,'body_sha256':digest(body)}


def verify(value,expected_sha256=None):
    if not isinstance(value,dict) or set(value) != {'version','evidence_level','cases','body_sha256'}:
        raise ValueError('invalid report')
    body = {k:v for k,v in value.items() if k!='body_sha256'}
    expected = fixtures()
    if (value['version'] != VERSION or value['evidence_level'] != 'finite_mathematical_fixture_only' or digest(body) != value['body_sha256'] or (expected_sha256 is not None and value['body_sha256'] != expected_sha256) or set(value['cases']) != set(expected)):
        raise ValueError('report identity mismatch')
    for k,v in value['cases'].items():
        if set(v) != {'contract','certificate'} or canonical(v['contract']) != canonical(expected[k]) or not check(expected[k],v['certificate']):
            raise ValueError('invalid relation history: '+k)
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
        print('PASS: five finite relation histories verified')
    else:
        raw = json.dumps(report(),sort_keys=True,ensure_ascii=False,indent=2,allow_nan=False)+'\n'
        if a.output:
            with a.output.open('x',encoding='utf-8',newline='\n') as f:
                f.write(raw)
        else:
            print(raw,end='')


if __name__ == '__main__':
    main()
