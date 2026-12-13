"""P23: fixed claims over finite, explicitly revised identity contracts."""
import argparse
import json
from pathlib import Path
from . import identity_history as h, identity_claims as q
from .experiment import canonical, digest

VERSION = '2.4.0'
STATUSES = ('all_true', 'mixed', 'all_false', 'empty_identity_family')


def specification(c):
    if set(c) != {'history', 'claims'}:
        raise ValueError('invalid contract')
    list(h.states(c['history']))
    return q.specification({'identity': c['history']['base'], 'claims': c['claims']})


def keys(worlds):
    return {h.key(w) for w in worlds}


def ordered(worlds):
    return [[list(g) for g in w] for w in sorted(worlds)]


def derive(claims, history):
    snaps = history['snapshots']
    baseline = q.derive(claims, snaps[0]['identity']['worlds'])
    domains = {k: {s: [] for s in STATUSES} for k in claims}
    records = []
    for i, snap in enumerate(snaps):
        now = h.world_keys(snap['identity'])
        current = q.derive(claims, snap['identity']['worlds'])
        entries = {}
        for k, base in baseline.items():
            yes, no = (keys(base[f'{p}_worlds']) & now for p in ('true','false'))
            expected = {'status': q.verdict(yes,no), 'true_worlds': ordered(yes), 'false_worlds': ordered(no)}
            if canonical(expected) != canonical(current[k]):
                raise ValueError('fixed-world truth changed')
            change = {}
            for p, present in [('true',yes),('false',no)]:
                old = keys(records[-1]['claims'][k][f'{p}_worlds']) if i else set()
                change[p] = {'entered': ordered(present-old) if i else [], 'exited': ordered(old-present)}
            rechecks = []
            for j, prior in enumerate(records):
                previous = prior['claims'][k]
                old_yes, old_no = (keys(previous[f'{p}_worlds']) for p in ('true','false'))
                rechecks.append({'from_version': j, 'retained_true': len(old_yes & yes),
                                 'retained_false': len(old_no & no), 'excluded_true': len(old_yes-yes),
                                 'excluded_false': len(old_no-no), 'new_true': len(yes-old_yes),
                                 'new_false': len(no-old_no), 'same_verdict': previous['status']==expected['status']})
            entries[k] = {**expected, 'change': change, 'historical_rechecks': rechecks}
            domains[k][expected['status']].append(i)
        records.append({'version': i, 'prefix_sha256': snap['prefix_sha256'], 'claims': entries})
    return {'snapshots': records, 'domains': domains}


def analyze(c):
    claims = specification(c)
    history = h.analyze(c['history'])
    result = {'contract_sha256': digest(c), 'history': history, **derive(claims,history)}
    if not check(c,result):
        raise ArithmeticError('claim history certificate failed')
    return result


def check(c,result):
    try:
        claims = specification(c)
        if set(result) != {'contract_sha256','history','snapshots','domains'} or result['contract_sha256'] != digest(c) or not h.check(c['history'],result['history']):
            return False
        return canonical({k:result[k] for k in ('snapshots','domains')}) == canonical(derive(claims,result['history']))
    except (ValueError,TypeError,KeyError,IndexError,AttributeError,ZeroDivisionError):
        return False


def fixtures():
    histories = h.fixtures()
    claims = q.fixtures()
    return {k: {'history':v,'claims':claims['joint_routes' if k=='fixed_distinction' else 'unknown_alternatives']['claims']}
            for k,v in histories.items()}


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
            raise ValueError('invalid claim history: '+k)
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
        print('PASS: five fixed claim histories verified')
    else:
        raw = json.dumps(report(),sort_keys=True,ensure_ascii=False,indent=2,allow_nan=False)+'\n'
        if a.output:
            with a.output.open('x',encoding='utf-8',newline='\n') as f:
                f.write(raw)
        else:
            print(raw,end='')


if __name__ == '__main__':
    main()
