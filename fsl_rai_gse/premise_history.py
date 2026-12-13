"""P29: offline revalidation of fixed finite premise certificates."""
import argparse
import json
from pathlib import Path
from . import identity_history as h, premise_audit as pa
from .experiment import canonical, digest

VERSION = '3.0.0'


def contract_at(c, identity):
    return {'signed': {'identity': identity, 'claims': c['claims'], 'expected': c['expected']},
            'premises': c['premises'], 'conclusion': c['conclusion']}


def specification(c):
    if set(c) != {'history','claims','expected','premises','conclusion'}:
        raise ValueError('invalid history contract')
    list(h.states(c['history']))
    return pa.cc.specification(contract_at(c,c['history']['base']))


def classification(summary,k):
    if summary['full_status'] != 'supported':
        return 'not_applicable'
    return 'necessary' if k in summary['necessary'] else 'redundant'


def derive(c,history,direct=False):
    p,y = specification(c)
    snaps = history['snapshots']
    base = sorted(snaps[0]['identity']['worlds'],key=lambda w:w['groups'])
    groups = [w['groups'] for w in base]
    index = {h.key(g):i for i,g in enumerate(groups)}
    def truths(w):
        return {k for k,v in c['claims'].items() if pa.cc.q.evaluate(v,w)==c['expected'][k]}
    fixed = [truths(w) for w in base]
    out = []
    for i,s in enumerate(snaps):
        active = {index[h.key(w['groups'])]:w for w in s['identity']['worlds']}
        values = {j:truths(w) if direct else fixed[j] for j,w in active.items()}
        rows = []
        for subset in pa.ex.subsets(p):
            a = {j for j,t in values.items() if subset <= t}
            yes = {j for j in a if y in values[j]}
            rows.append(pa.cc.row(sorted(subset),yes,a-yes,len(active)))
        summary = pa.summarize(p,rows)
        changes = None
        if i:
            old = out[-1]
            changes = {'premises': {k:[classification(old['summary'],k),classification(summary,k)] for k in p},
                       'subsets': []}
            for u,v in zip(old['subsets'],rows):
                changes['subsets'].append({'ids':v['ids'], **{sign:{'entered':sorted(set(v[sign])-set(u[sign])),
                    'exited':sorted(set(u[sign])-set(v[sign]))} for sign in ('support','counterexamples')}})
        out.append({'version':i,'prefix_sha256':s['prefix_sha256'],'subsets':rows,'summary':summary,'change':changes})
    return {'groups':groups,'snapshots':out}


def analyze(c):
    specification(c)
    history = h.analyze(c['history'])
    result = {'contract_sha256':digest(c),'history':history,**derive(c,history)}
    if not check(c,result):
        raise ArithmeticError('invalid premise history')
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
    histories, audits = h.fixtures(), pa.fixtures()
    def c(history,audit):
        a = audits[audit]
        return {'history':history,'claims':a['signed']['claims'],'expected':a['signed']['expected'],
                'premises':a['premises'],'conclusion':a['conclusion']}
    extra = {'base':histories['switch_relation']['base'],'events':[
        {'id':'E1','op':'add','old':None,'kind':'different','pair':['A','P']},
        {'id':'E2','op':'add','old':None,'kind':'different','pair':['B','P']},
        {'id':'E3','op':'withdraw','old':'E1','kind':None,'pair':None},
        {'id':'E4','op':'withdraw','old':'E2','kind':None,'pair':None}]}
    return {'necessity_returns':c(histories['duplicate_identity'],'joint_support'),
            'redundancy_switch':c(histories['switch_relation'],'duplicate_threshold'),
            'shared_necessary_history':c(histories['transitive_revision'],'shared_necessary'),
            'fixed_empty':c(histories['fixed_empty'],'joint_support'),
            'counterexamples_return':c(extra,'joint_mixed')}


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
            raise ValueError('invalid premise history: '+k)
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
        print('PASS: five finite premise histories verified')
    else:
        raw = json.dumps(report(),sort_keys=True,ensure_ascii=False,indent=2,allow_nan=False)+'\n'
        if a.output:
            with a.output.open('x',encoding='utf-8',newline='\n') as f:
                f.write(raw)
        else:
            print(raw,end='')


if __name__ == '__main__':
    main()
