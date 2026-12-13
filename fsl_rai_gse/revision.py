"""P16: explicit evidence revisions and direct finite history certificates."""
import argparse
import json
from pathlib import Path
from . import fiber, model_family as mf
from .experiment import canonical, digest

VERSION = '1.7.0'


def states(c):
    if set(c) != {'family', 'events'} or not isinstance(c['events'], list) or len(c['events']) > 8:
        raise ValueError('invalid revision contract')
    t, base, models = mf.specification(c['family'])
    extras = {k: v[len(base):] for k, v in models.items()}
    active, seen = {}, set()
    yield t, base, extras, dict(active)
    for e in c['events']:
        if not isinstance(e, dict) or set(e) != {'id', 'op', 'old', 'observation'}:
            raise ValueError('invalid event schema')
        i, op, old, obs = (e[k] for k in ('id', 'op', 'old', 'observation'))
        if not isinstance(i, str) or not i.strip() or i in seen or op not in ('add', 'withdraw', 'replace'):
            raise ValueError('invalid or reused event ID/operator')
        if op == 'add':
            if old is not None:
                raise ValueError('add cannot replace an observation')
        elif not isinstance(old, str) or old not in active:
            raise ValueError('revision must reference active evidence')
        if op == 'withdraw':
            if obs is not None:
                raise ValueError('withdraw cannot add an observation')
        else:
            fiber.contract(t, [obs])
        if op != 'add':
            del active[old]
        if op != 'withdraw':
            active[i] = obs
        seen.add(i)
        if len(base) + len(active) + sum(map(len, extras.values())) > 8:
            raise ValueError('active observation limit exceeded')
        yield t, base, extras, dict(sorted(active.items()))


def constraints(base, extras, active):
    box = base + list(active.values())
    return box, {k: box + v for k, v in extras.items()}


def subset(a, b):
    aa = [tuple(map(fiber.rational, x)) for x in a]
    bb = [tuple(map(fiber.rational, x)) for x in b]
    return all(any(l <= x <= y <= u for l, u in bb) for x, y in aa)


def relation(a, b):
    ab, ba = subset(a, b), subset(b, a)
    return 'equal' if ab and ba else 'expanded' if ab else 'contracted' if ba else 'incomparable'


def witnesses(active, prior, current):
    result = []
    last = {(w['from_version'], w['model'], w['side']): w['status']
            for w in prior[-1]['witnesses']} if prior else {}
    for j, s in enumerate(prior):
        for k, cert in sorted(s['models'].items()):
            if mf.interval(cert) is None:
                continue
            for side in ('lower', 'upper'):
                w = cert[side]
                p = list(map(fiber.rational, w['p']))
                failed = []
                for i, (row, lo, hi) in active.items():
                    v = fiber.dot(list(map(fiber.rational, row)), p)
                    if not fiber.rational(lo) <= v <= fiber.rational(hi):
                        failed.append(i)
                if failed:
                    status = 'excluded'
                else:
                    if mf.interval(current[k]) is None:
                        raise ValueError('feasible witness contradicts infeasibility')
                    status = ('extremum' if fiber.rational(w['value']) == fiber.rational(current[k][side]['value'])
                              else 'feasible_nonextremum')
                result.append({'from_version': j, 'model': k, 'side': side, 'status': status,
                               'failed_active_ids': failed,
                               'regained': status != 'excluded' and last.get((j, k, side)) == 'excluded'})
    return result


def derive(c, i, active, box, models, common, prior):
    metrics = mf.describe(box, models, common)
    excluded = set(metrics['excluded_inconsistent'])
    old = set(prior[-1]['metrics']['excluded_inconsistent']) if prior else set()
    before = set(prior[-1]['active']) if prior else set()
    now = set(active)
    mode = ('initial' if not prior else 'same_ids' if before == now else
            'added_only' if before < now else 'removed_only' if now < before else 'mixed')
    change = relation(prior[-1]['metrics']['union'], metrics['union']) if prior else 'initial'
    if mode in ('added_only', 'same_ids') and (old - excluded or change not in ('equal', 'contracted')):
        raise ValueError('violated tightening monotonicity')
    if mode in ('removed_only', 'same_ids') and (excluded - old or change not in ('equal', 'expanded')):
        raise ValueError('violated relaxation monotonicity')
    return {'version': i, 'prefix_sha256': digest([c['family'], c['events'][:i]]), 'active': list(active),
            'mode': mode, 'union_change': change, 'metrics': metrics, 'newly_excluded': sorted(excluded-old),
            'restored_models': sorted(old-excluded), 'witnesses': witnesses(active, prior, models)}


def analyze(c):
    snaps = []
    for i, (t, base, extras, active) in enumerate(states(c)):
        box, obs = constraints(base, extras, active)
        b = fiber.analyze(t, box)
        models = {k: fiber.analyze(t, v) for k, v in obs.items()}
        common = (fiber.analyze(t, mf.common_observations(box, obs, models))
                  if any(mf.interval(v) is not None for v in models.values()) else None)
        snaps.append({'box': b, 'models': models, 'common': common, **derive(c, i, active, b, models, common, snaps)})
    result = {'contract_sha256': digest(c), 'snapshots': snaps}
    if not check(c, result):
        raise ArithmeticError('revision history certificate failed')
    return result


def check(c, result):
    try:
        history = list(states(c))
        if set(result) != {'contract_sha256', 'snapshots'} or result['contract_sha256'] != digest(c):
            return False
        snaps = result['snapshots']
        if not isinstance(snaps, list) or len(snaps) != len(history):
            return False
        for i, (t, base, extras, active) in enumerate(history):
            s = snaps[i]
            box, obs = constraints(base, extras, active)
            if set(s['models']) != set(obs) or not fiber.check_certificate(t, box, s['box']):
                return False
            models = {k: s['models'][k] for k in obs}
            if not all(fiber.check_certificate(t, v, models[k]) for k, v in obs.items()):
                return False
            common = s['common']
            if any(mf.interval(v) is not None for v in models.values()):
                if not fiber.check_certificate(t, mf.common_observations(box, obs, models), common):
                    return False
            elif common is not None:
                return False
            d = derive(c, i, active, s['box'], models, common, snaps[:i])
            if set(s) != set(d) | {'box', 'models', 'common'} or canonical({k: s[k] for k in d}) != canonical(d):
                return False
        return True
    except (ValueError, TypeError, KeyError, IndexError, AttributeError, ZeroDivisionError):
        return False


def fixtures():
    f = mf.fixtures()
    y = [0, 1, 0]
    broad = {'base': f['disjoint']['base'], 'alternatives': {'broad': []}}
    def e(i, op, old=None, obs=None):
        return {'id': i, 'op': op, 'old': old, 'observation': obs}
    def c(family, *events):
        return {'family': family, 'events': list(events)}
    low, high, point = [y, 0, '1/4'], [y, '3/8', '1/2'], [y, '1/4', '1/4']
    return {
        'restore_and_switch': c(f['disjoint'], e('E1','add',obs=low), e('E2','withdraw','E1'),
                                e('E3','add',obs=high), e('E4','replace','E3',[y,'1/16','1/16']), e('E5','withdraw','E4')),
        'relax_extremum': c(broad, e('E1','add',obs=point), e('E2','withdraw','E1')),
        'duplicate_support': c(f['disjoint'], e('E1','add',obs=low), e('E2','add',obs=low),
                               e('E3','withdraw','E1'), e('E4','withdraw','E2')),
        'permanent_background': c(f['one_empty'], e('E1','add',obs=high), e('E2','withdraw','E1')),
        'correct_inconsistent': c(broad, e('E1','add',obs=[y,1,1]), e('E2','replace','E1',point)),
    }


def report():
    body = {'version': VERSION, 'evidence_level': 'finite_mathematical_fixture_only',
            'cases': {k: {'contract': c, 'certificate': analyze(c)} for k,c in fixtures().items()}}
    return {**body, 'body_sha256': digest(body)}


def verify(value, expected_sha256=None):
    if not isinstance(value, dict) or set(value) != {'version','evidence_level','cases','body_sha256'}:
        raise ValueError('invalid report schema')
    body = {k:v for k,v in value.items() if k != 'body_sha256'}
    expected = fixtures()
    if (value['version'] != VERSION or value['evidence_level'] != 'finite_mathematical_fixture_only'
            or digest(body) != value['body_sha256'] or (expected_sha256 is not None and expected_sha256 != value['body_sha256'])
            or set(value['cases']) != set(expected)):
        raise ValueError('report identity mismatch')
    for k, case in value['cases'].items():
        if set(case) != {'contract','certificate'} or canonical(case['contract']) != canonical(expected[k]) or not check(expected[k], case['certificate']):
            raise ValueError('invalid revision history: ' + k)
    return True


def main():
    p = argparse.ArgumentParser(description=__doc__)
    mode = p.add_mutually_exclusive_group()
    mode.add_argument('--output', type=Path)
    mode.add_argument('--verify', type=Path)
    p.add_argument('--expected-sha256')
    a = p.parse_args()
    if a.expected_sha256 and not a.verify:
        p.error('expected hash requires --verify')
    if a.verify:
        verify(json.loads(a.verify.read_text(encoding='utf-8')), a.expected_sha256)
        print('PASS: five evidence revision histories verified')
    else:
        raw = json.dumps(report(), sort_keys=True, ensure_ascii=False, indent=2, allow_nan=False) + '\n'
        if a.output:
            with a.output.open('x', encoding='utf-8', newline='\n') as f:
                f.write(raw)
        else:
            print(raw, end='')


if __name__ == '__main__':
    main()
