"""P28: necessity and redundancy audit of fixed finite signed premises."""
import argparse
import json
from pathlib import Path
from . import conjunctive_claims as cc, exclusion as ex
from .experiment import canonical, digest

VERSION = '2.9.0'


def summarize(p, rows):
    table = {tuple(r['ids']): r['status'] for r in rows}
    status = table[tuple(p)]
    result = {'full_status': status, 'necessary': None, 'individually_redundant': None,
              'minimal_supported_sets': None, 'remove_all_redundant_status': None}
    if status != 'supported':
        return result
    # Full antecedent has a witness, so every subset has a witness.
    if any(v not in ('supported', 'refuted') for v in table.values()):
        raise ValueError('inconsistent feasible antecedent family')
    necessary = [k for k in p if table[tuple(j for j in p if j != k)] == 'refuted']
    redundant = sorted(set(p)-set(necessary))
    valid = [frozenset(s) for s,v in table.items() if v == 'supported']
    minimal = [s for s in valid if not any(t < s for t in valid)]
    if set(necessary) != set.intersection(*(set(s) for s in minimal)):
        raise ValueError('necessity certificate mismatch')
    return {'full_status': status, 'necessary': necessary, 'individually_redundant': redundant,
            'minimal_supported_sets': ex.ordered(minimal),
            'remove_all_redundant_status': table[tuple(necessary)]}


def derive(c, proof, direct=False):
    p,y = cc.specification(c)
    names = ex.subsets(p)
    worlds = sorted(proof['identity']['worlds'], key=lambda w:w['groups'])
    universe = set(range(len(worlds)))
    domains = {k:set(v) for k,v in proof['domains'].items()}
    if direct:
        signed = c['signed']
        truths = [{k for k,v in signed['claims'].items() if cc.q.evaluate(v,w) == signed['expected'][k]}
                  for w in worlds]
    rows = []
    for s in names:
        if direct:
            a = {i for i,truth in enumerate(truths) if s <= truth}
            support = {i for i in a if y in truths[i]}
        else:
            a = set(universe)
            for k in s:
                a &= domains[k]
            support = a & domains[y]
        rows.append(cc.row(sorted(s), support, a-support, len(worlds)))
    return {'subsets': rows, 'summary': summarize(p,rows)}


def analyze(c):
    cc.specification(c)
    proof = cc.jc.analyze(c['signed'])
    result = {'contract_sha256':digest(c), 'joint':proof, **derive(c,proof)}
    if not check(c,result):
        raise ArithmeticError('premise audit failed')
    return result


def check(c,result):
    try:
        cc.specification(c)
        if (set(result) != {'contract_sha256','joint','subsets','summary'}
                or result['contract_sha256'] != digest(c) or not cc.jc.check(c['signed'],result['joint'])):
            return False
        return canonical({k:result[k] for k in ('subsets','summary')}) == canonical(derive(c,result['joint'],direct=True))
    except (ValueError,TypeError,KeyError,IndexError,AttributeError,ZeroDivisionError):
        return False


def fixtures():
    f = cc.fixtures()
    original = f['joint_support']['signed']
    same = original['claims']
    identity = original['identity']
    def case(claims,expected,p,y):
        return {'signed':{'identity':identity,'claims':claims,'expected':expected},'premises':sorted(p),'conclusion':y}
    three = {'kind':'groups_at_least','k':3}
    f['duplicate_threshold'] = case({'A':three,'B':three,'Z':same['X']},
                                    {'A':True,'B':True,'Z':False},['A','B'],'Z')
    f['shared_necessary'] = case({**same,'Y2':same['Y']},{'X':True,'Y':True,'Y2':True,'Z':True},['X','Y','Y2'],'Z')
    return f


def report():
    body = {'version':VERSION,'evidence_level':'finite_mathematical_fixture_only',
            'cases':{k:{'contract':c,'certificate':analyze(c)} for k,c in fixtures().items()}}
    return {**body,'body_sha256':digest(body)}


def verify(value,expected_sha256=None):
    if not isinstance(value,dict) or set(value) != {'version','evidence_level','cases','body_sha256'}:
        raise ValueError('invalid report')
    body = {k:v for k,v in value.items() if k!='body_sha256'}
    expected = fixtures()
    if (value['version'] != VERSION or value['evidence_level'] != 'finite_mathematical_fixture_only'
            or digest(body) != value['body_sha256'] or (expected_sha256 is not None and expected_sha256 != value['body_sha256'])
            or set(value['cases']) != set(expected)):
        raise ValueError('report identity mismatch')
    for k,v in value['cases'].items():
        if set(v) != {'contract','certificate'} or canonical(v['contract']) != canonical(expected[k]) or not check(expected[k],v['certificate']):
            raise ValueError('invalid premise certificate: '+k)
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
        print('PASS: eleven fixed premise audits verified')
    else:
        raw = json.dumps(report(),sort_keys=True,ensure_ascii=False,indent=2,allow_nan=False)+'\n'
        if a.output:
            with a.output.open('x',encoding='utf-8',newline='\n') as f:
                f.write(raw)
        else:
            print(raw,end='')


if __name__ == '__main__':
    main()
