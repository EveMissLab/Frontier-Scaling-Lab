"""P25: fixed finite signed claim relations and counterexample audit."""
import argparse
import itertools
import json
from pathlib import Path
from . import joint_claims as jc, identity_claims as q
from .experiment import canonical, digest

VERSION = '2.6.0'
CELLS = ('00','01','10','11')


def summarize(cells):
    n = sum(map(len,cells.values()))
    if not n:
        return {'forward':'empty_family','reverse':'empty_family','equivalence':'empty_family','joint_possible':None}
    def implication(a,b):
        return 'refuted' if cells[a] else 'supported' if cells[b] else 'vacuous'
    f,r = implication('10','11'),implication('01','11')
    eq = 'refuted' if cells['10'] or cells['01'] else 'supported' if cells['11'] else 'empty_domains'
    return {'forward':f,'reverse':r,'equivalence':eq,'joint_possible':bool(cells['11'])}


def derive(c, proof):
    names = jc.specification(c)
    universe = set(range(len(proof['groups'])))
    pairs = []
    for a,b in itertools.combinations(names,2):
        x,y = (set(proof['domains'][k]) for k in (a,b))
        cells = {'00':sorted(universe-(x|y)), '01':sorted(y-x), '10':sorted(x-y), '11':sorted(x&y)}
        pairs.append({'pair':[a,b],'cells':cells,'summary':summarize(cells)})
    return pairs


def analyze(c):
    proof = jc.analyze(c)
    result = {'contract_sha256':digest(c),'joint':proof,'pairs':derive(c,proof)}
    if not check(c,result):
        raise ArithmeticError('relation audit failed')
    return result


def check(c,result):
    """Verify P24, then independently reconstruct truth cells by world evaluation."""
    try:
        names = jc.specification(c)
        if set(result) != {'contract_sha256','joint','pairs'} or result['contract_sha256'] != digest(c) or not jc.check(c,result['joint']):
            return False
        worlds = sorted(result['joint']['identity']['worlds'],key=lambda w:w['groups'])
        expected = []
        for a,b in itertools.combinations(names,2):
            cells = {k:[] for k in CELLS}
            for i,w in enumerate(worlds):
                bits = ''.join(str(int(q.evaluate(c['claims'][k],w)==c['expected'][k])) for k in (a,b))
                cells[bits].append(i)
            expected.append({'pair':[a,b],'cells':cells,'summary':summarize(cells)})
        return canonical(result['pairs']) == canonical(expected)
    except (ValueError,TypeError,KeyError,IndexError,AttributeError,ZeroDivisionError):
        return False


def fixtures():
    f = jc.fixtures()
    identity = f['pairwise_trap']['identity']
    f['threshold_chain'] = {'identity':identity,'claims':{'two':{'kind':'groups_at_least','k':2},'three':{'kind':'groups_at_least','k':3}},'expected':{'two':True,'three':True}}
    f['empty_domains'] = {'identity':f['universal']['identity'],'claims':{'X':{'kind':'same','pair':['A','B']},'Y':{'kind':'same','pair':['A','P']}},'expected':{'X':True,'Y':True}}
    return f


def report():
    body = {'version':VERSION,'evidence_level':'finite_mathematical_fixture_only','cases':{k:{'contract':c,'certificate':analyze(c)} for k,c in fixtures().items()}}
    return {**body,'body_sha256':digest(body)}


def verify(value,expected_sha256=None):
    if not isinstance(value,dict) or set(value) != {'version','evidence_level','cases','body_sha256'}:
        raise ValueError('invalid report')
    body = {k:v for k,v in value.items() if k!='body_sha256'}
    expected = fixtures()
    if (value['version'] != VERSION or value['evidence_level'] != 'finite_mathematical_fixture_only' or digest(body) != value['body_sha256'] or (expected_sha256 is not None and expected_sha256 != value['body_sha256']) or set(value['cases']) != set(expected)):
        raise ValueError('report identity mismatch')
    for k,v in value['cases'].items():
        if set(v) != {'contract','certificate'} or canonical(v['contract']) != canonical(expected[k]) or not check(expected[k],v['certificate']):
            raise ValueError('invalid relation certificate: '+k)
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
        print('PASS: nine fixed relation families verified')
    else:
        raw = json.dumps(report(),sort_keys=True,ensure_ascii=False,indent=2,allow_nan=False)+'\n'
        if a.output:
            with a.output.open('x',encoding='utf-8',newline='\n') as f:
                f.write(raw)
        else:
            print(raw,end='')


if __name__ == '__main__':
    main()
