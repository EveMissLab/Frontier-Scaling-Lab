"""P17: relative conflict cores and revision explanations for fixed finite models."""
import argparse
import itertools
import json
from pathlib import Path
from . import fiber, revision
from .experiment import canonical, digest

VERSION = '1.8.0'


def subsets(ids):
    return [frozenset(s) for k in range(len(ids)+1) for s in itertools.combinations(sorted(ids), k)]


def ordered(sets):
    return sorted((sorted(s) for s in sets), key=lambda s: (len(s), s))


def observations(background, active, s):
    return background + [active[i] for i in sorted(s)]


def diagnose(n, background, active):
    cores, feasible = {}, {}
    for s in subsets(active):
        if any(c <= s for c in cores):
            continue
        cert = fiber.analyze([0]*n, observations(background, active, s))
        (cores if cert['status'] == 'inconsistent' else feasible)[s] = cert
    maxima = {s: cert for s, cert in feasible.items() if not any(s < q for q in feasible)}
    def entries(family):
        return [{'ids': s, 'certificate': family[frozenset(s)]} for s in ordered(family)]
    result = {'cores': entries(cores), 'maxima': entries(maxima),
              'minimal_withdrawals': ordered(set(active)-s for s in maxima)}
    if not check_diagnosis(n, background, active, result):
        raise ArithmeticError('invalid relative conflict certificate')
    return result


def check_diagnosis(n, background, active, result):
    """Direct certificates plus complete Boolean lattice coverage; no solving."""
    try:
        if set(result) != {'cores', 'maxima', 'minimal_withdrawals'}:
            return False
        full = frozenset(active)
        fiber.contract([0]*n, observations(background, active, full))
        families = []
        for key, inconsistent in [('cores', True), ('maxima', False)]:
            family = []
            for entry in result[key]:
                s = frozenset(entry['ids'])
                cert = entry['certificate']
                if (set(entry) != {'ids','certificate'} or sorted(s) != entry['ids'] or not s <= full
                        or (cert['status'] == 'inconsistent') != inconsistent
                        or not fiber.check_certificate([0]*n, observations(background, active, s), cert)
                        or any(s <= q or q <= s for q in family)):
                    return False
                family.append(s)
            if [e['ids'] for e in result[key]] != ordered(family):
                return False
            families.append(family)
        cores, maxima = families
        if any(any(c <= s for c in cores) == any(s <= m for m in maxima) for s in subsets(full)):
            return False
        return canonical(result['minimal_withdrawals']) == canonical(ordered(full-m for m in maxima))
    except (ValueError, TypeError, KeyError, IndexError, AttributeError, ZeroDivisionError):
        return False


def transition(old, new, removed):
    current = bool(new['cores'])
    if old is None:
        return {'outcome': 'initial_excluded' if current else 'initial_compatible',
                'unhit_prior_cores': None, 'prior_remainder_compatible': None}
    previous = bool(old['cores'])
    unhit = [e['ids'] for e in old['cores'] if not set(e['ids']) & removed]
    if unhit and not current:
        raise ValueError('unhit old core cannot disappear')
    outcome = ('still_excluded' if current else 'restored') if previous else ('newly_excluded' if current else 'still_compatible')
    return {'outcome': outcome, 'unhit_prior_cores': unhit, 'prior_remainder_compatible': not unhit}


def derive(c, i, active, models, prior):
    previous = set(prior['active']) if prior is not None else set()
    removed, added = previous-set(active), set(active)-previous
    return {'version': i, 'prefix_sha256': digest([c['family'], c['events'][:i]]),
            'active': sorted(active), 'removed': sorted(removed), 'added': sorted(added),
            'transitions': {k: transition(prior['models'][k] if prior is not None else None, v, removed)
                            for k,v in models.items()}}


def analyze(c):
    snaps = []
    for i, (t, base, extras, active) in enumerate(revision.states(c)):
        models = {k: diagnose(len(t), base+v, active) for k,v in extras.items()}
        snaps.append({'models': models, **derive(c, i, active, models, snaps[-1] if snaps else None)})
    result = {'contract_sha256': digest(c), 'snapshots': snaps}
    if not check(c, result):
        raise ArithmeticError('invalid exclusion history')
    return result


def check(c, result):
    try:
        history = list(revision.states(c))
        if set(result) != {'contract_sha256','snapshots'} or result['contract_sha256'] != digest(c):
            return False
        snaps = result['snapshots']
        if not isinstance(snaps, list) or len(snaps) != len(history):
            return False
        for i, (t, base, extras, active) in enumerate(history):
            s = snaps[i]
            models = s['models']
            if set(models) != set(extras) or not all(check_diagnosis(len(t), base+v, active, models[k]) for k,v in extras.items()):
                return False
            d = derive(c, i, active, models, snaps[i-1] if i else None)
            if set(s) != set(d) | {'models'} or canonical({k:s[k] for k in d}) != canonical(d):
                return False
        return True
    except (ValueError, TypeError, KeyError, IndexError, AttributeError, ZeroDivisionError):
        return False


def fixtures():
    f = revision.fixtures()
    base = {'rows': [[1,0,0],[0,1,0]], 'centers': ['1/2','1/2'], 'errors': ['1/2','1/2'], 'target': [0,1,0]}
    def e(i, op, old=None, obs=None):
        return {'id':i,'op':op,'old':old,'observation':obs}
    x,y,z = [1,0,0],[0,1,0],[1,1,0]
    f['overlapping_cores'] = {'family': {'base':base,'alternatives':{'broad':[]}}, 'events': [
        e('X','add',obs=[x,0,0]), e('Y','add',obs=[y,0,0]), e('Z','add',obs=[z,'1/2',1]),
        e('W','add',obs=[z,0,0]), e('R1','withdraw','W'), e('R2','withdraw','X'), e('X2','add',obs=[x,0,0])]}
    f['replacement_new_core'] = {'family':f['correct_inconsistent']['family'], 'events': [
        e('E1','add',obs=[y,1,1]), e('E2','replace','E1',[y,'3/4','3/4'])]}
    return f


def report():
    body = {'version':VERSION, 'evidence_level':'finite_mathematical_fixture_only',
            'cases':{k:{'contract':c,'certificate':analyze(c)} for k,c in fixtures().items()}}
    return {**body,'body_sha256':digest(body)}


def verify(value, expected_sha256=None):
    if not isinstance(value, dict) or set(value) != {'version','evidence_level','cases','body_sha256'}:
        raise ValueError('invalid report schema')
    body = {k:v for k,v in value.items() if k != 'body_sha256'}
    expected = fixtures()
    if (value['version'] != VERSION or value['evidence_level'] != 'finite_mathematical_fixture_only'
            or digest(body) != value['body_sha256'] or (expected_sha256 is not None and expected_sha256 != value['body_sha256'])
            or set(value['cases']) != set(expected)):
        raise ValueError('report identity mismatch')
    for k,case in value['cases'].items():
        if set(case) != {'contract','certificate'} or canonical(case['contract']) != canonical(expected[k]) or not check(expected[k],case['certificate']):
            raise ValueError('invalid exclusion history: '+k)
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
        print('PASS: seven relative exclusion histories verified')
    else:
        raw = json.dumps(report(),sort_keys=True,ensure_ascii=False,indent=2,allow_nan=False)+'\n'
        if a.output:
            with a.output.open('x',encoding='utf-8',newline='\n') as f:
                f.write(raw)
        else:
            print(raw,end='')


if __name__ == '__main__':
    main()
