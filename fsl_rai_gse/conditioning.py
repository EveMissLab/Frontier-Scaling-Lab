"""P15: finite conditioning histories and revalidation of archived witnesses."""
import argparse
import json
from pathlib import Path
from . import fiber, model_family as mf
from .experiment import canonical, digest

VERSION = '1.6.0'
FIELDS = {'version', 'prefix_sha256', 'box', 'models', 'common', 'metrics',
          'newly_excluded', 'historical_witnesses'}


def specification(c):
    if set(c) != {'family', 'events'} or not isinstance(c['events'], list) or len(c['events']) > 4:
        raise ValueError('invalid conditioning contract')
    t, base, models = mf.specification(c['family'])
    extras = {k: v[len(base):] for k, v in models.items()}
    events, ids = c['events'], set()
    for e in events:
        if set(e) != {'id', 'observation'} or not isinstance(e['id'], str) or not e['id'].strip() or e['id'] in ids:
            raise ValueError('invalid or repeated observation ID')
        ids.add(e['id'])
        fiber.contract(t, [e['observation']])
    if len(base) + len(events) + sum(map(len, extras.values())) > 8:
        raise ValueError('combined observation limit exceeded')
    return t, base, extras, events


def constraints(base, extras, events, i):
    box = base + [e['observation'] for e in events[:i]]
    return box, {k: box + v for k, v in extras.items()}


def revalidate(events, previous, current):
    """Every prior branch endpoint, against all observations added since then."""
    records = []
    for j, snap in enumerate(previous):
        for k, cert in sorted(snap['models'].items()):
            if mf.interval(cert) is None:
                continue
            for side in ('lower', 'upper'):
                w = cert[side]
                p = list(map(fiber.rational, w['p']))
                failed = []
                for e in events[j:len(previous)]:
                    row, lo, hi = e['observation']
                    v = fiber.dot(list(map(fiber.rational, row)), p)
                    if not fiber.rational(lo) <= v <= fiber.rational(hi):
                        failed.append(e['id'])
                if not failed and (mf.interval(current[k]) is None or
                                   fiber.rational(w['value']) != fiber.rational(current[k][side]['value'])):
                    raise ValueError('retained optimum contradicts current certificate')
                records.append({'from_version': j, 'model': k, 'side': side,
                                'status': 'excluded' if failed else 'retained_extremum', 'failed_events': failed})
    return records


def derive(c, i, box, models, common, previous):
    metrics = mf.describe(box, models, common)
    excluded = set(metrics['excluded_inconsistent'])
    old = set(previous[-1]['metrics']['excluded_inconsistent']) if previous else set()
    if not old <= excluded:
        raise ValueError('cumulative conditioning cannot restore an excluded branch')
    if previous:
        before = [tuple(map(fiber.rational, x)) for x in previous[-1]['metrics']['union']]
        after = [tuple(map(fiber.rational, x)) for x in metrics['union']]
        if any(not any(a <= lo <= hi <= b for a, b in before) for lo, hi in after):
            raise ValueError('cumulative conditioning cannot enlarge target union')
    return {'version': i, 'prefix_sha256': digest([c['family'], c['events'][:i]]),
            'metrics': metrics, 'newly_excluded': sorted(excluded - old),
            'historical_witnesses': revalidate(c['events'], previous, models)}


def analyze(c):
    t, base, extras, events = specification(c)
    snaps = []
    for i in range(len(events) + 1):
        box, models = constraints(base, extras, events, i)
        b = fiber.analyze(t, box)
        certs = {k: fiber.analyze(t, obs) for k, obs in models.items()}
        common = (fiber.analyze(t, mf.common_observations(box, models, certs))
                  if any(mf.interval(v) is not None for v in certs.values()) else None)
        snaps.append({'box': b, 'models': certs, 'common': common, **derive(c, i, b, certs, common, snaps)})
    result = {'contract_sha256': digest(c), 'snapshots': snaps}
    if not check(c, result):
        raise ArithmeticError('conditioning certificate failed')
    return result


def check(c, result):
    """Directly verify each prefix and every archived endpoint; no solver calls."""
    try:
        t, base, extras, events = specification(c)
        if set(result) != {'contract_sha256', 'snapshots'} or result['contract_sha256'] != digest(c):
            return False
        snaps = result['snapshots']
        if not isinstance(snaps, list) or len(snaps) != len(events) + 1:
            return False
        for i, s in enumerate(snaps):
            box, models = constraints(base, extras, events, i)
            if set(s) != FIELDS or set(s['models']) != set(models) or not fiber.check_certificate(t, box, s['box']):
                return False
            certs = {k: s['models'][k] for k in models}
            if not all(fiber.check_certificate(t, obs, certs[k]) for k, obs in models.items()):
                return False
            common = s['common']
            if any(mf.interval(v) is not None for v in certs.values()):
                if not fiber.check_certificate(t, mf.common_observations(box, models, certs), common):
                    return False
            elif common is not None:
                return False
            expected = derive(c, i, s['box'], certs, common, snaps[:i])
            if canonical({k: s[k] for k in expected}) != canonical(expected):
                return False
        return True
    except (ValueError, TypeError, KeyError, IndexError, AttributeError, ZeroDivisionError):
        return False


def fixtures():
    f = mf.fixtures()
    base = f['disjoint']['base']
    x, y = [1, 0, 0], [0, 1, 0]
    def c(family, *events):
        return {'family': family, 'events': [{'id': i, 'observation': [row, lo, hi]} for i, row, lo, hi in events]}
    def family(**alternatives):
        return {'base': base, 'alternatives': alternatives}
    low, high = (f['disjoint']['alternatives'][k] for k in ('low', 'high'))
    left, right = (f['same_target_disjoint_worlds']['alternatives'][k] for k in ('left', 'right'))
    return {
        'disjoint_history': c(f['disjoint'], ('E1', y, 0, '1/4'), ('E2', y, '1/16', '1/16'), ('E3', y, '1/2', '1/2')),
        'consensus_expands': c(family(broad=left, narrow=right+[[[0,1],0,0]]), ('E1', x, 0, 0)),
        'gap_opens': c(family(low=low, high=high, middle=right), ('E1', x, 0, 0)),
        'same_target_new_world': c(family(broad=[]), ('E1', x, '1/4', '1/4')),
        'both_survive': c(f['common_or_opposite'], ('E1', x, '1/4', '1/4'), ('E2', x, '1/4', '1/4')),
        'initial_empty': c(f['one_empty'], ('E1', y, '1/4', '1/2')),
    }


def report():
    body = {'version': VERSION, 'evidence_level': 'finite_mathematical_fixture_only',
            'cases': {k: {'contract': c, 'certificate': analyze(c)} for k, c in fixtures().items()}}
    return {**body, 'body_sha256': digest(body)}


def verify(value, expected_sha256=None):
    if not isinstance(value, dict) or set(value) != {'version', 'evidence_level', 'cases', 'body_sha256'}:
        raise ValueError('invalid report schema')
    body = {k: v for k, v in value.items() if k != 'body_sha256'}
    expected = fixtures()
    if (value['version'] != VERSION or value['evidence_level'] != 'finite_mathematical_fixture_only'
            or value['body_sha256'] != digest(body) or (expected_sha256 is not None and value['body_sha256'] != expected_sha256)
            or set(value['cases']) != set(expected)):
        raise ValueError('report identity mismatch')
    for k, case in value['cases'].items():
        if set(case) != {'contract', 'certificate'} or canonical(case['contract']) != canonical(expected[k]) or not check(expected[k], case['certificate']):
            raise ValueError('invalid conditioning history: ' + k)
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
        print('PASS: six finite conditioning histories verified')
    else:
        raw = json.dumps(report(), sort_keys=True, ensure_ascii=False, indent=2, allow_nan=False) + '\n'
        if a.output:
            with a.output.open('x', encoding='utf-8', newline='\n') as f:
                f.write(raw)
        else:
            print(raw, end='')


if __name__ == '__main__':
    main()
