"""P07: finite conflict cores, maximal compatible sets, historical replay."""
import argparse
import itertools
import json
from pathlib import Path
from .experiment import canonical, digest
from .fiber import analyze, check_certificate, contract

VERSION = '0.8.0'


def subsets(ids):
    return [frozenset(s) for k in range(len(ids) + 1) for s in itertools.combinations(ids, k)]


def normalized(n, records):
    if type(n) is not int or not 2 <= n <= 5 or not isinstance(records, dict) or len(records) > 6:
        raise ValueError('finite limit: 2..5 states, up to 6 active records')
    if any(not isinstance(i, str) or not i.strip() for i in records):
        raise ValueError('invalid evidence ID')
    ids = sorted(records)
    contract([0] * n, [records[i] for i in ids])
    return ids


def analyze_conflicts(n, records):
    ids = normalized(n, records)
    feasible, cores = {}, {}
    for s in subsets(ids):
        if any(c <= s for c in cores):
            continue
        c = analyze([0] * n, [records[i] for i in sorted(s)])
        if c['status'] == 'inconsistent':
            cores[s] = c
        else:
            feasible[s] = c
    maxima = {s: c for s, c in feasible.items() if not any(s < q for q in feasible)}
    def items(mapping):
        return [{'ids': sorted(s), 'certificate': mapping[s]} for s in sorted(mapping, key=lambda s: (len(s), sorted(s)))]
    result = {'contract_sha256': digest([n, records]), 'cores': items(cores), 'maximal_compatible': items(maxima)}
    if not check_conflicts(n, records, result):
        raise ArithmeticError('invalid generated conflict certificate')
    return result


def check_conflicts(n, records, result):
    """Verify both antichains and complete coverage; no calls to a solver."""
    try:
        ids = normalized(n, records)
        full = frozenset(ids)
        if set(result) != {'contract_sha256', 'cores', 'maximal_compatible'} or result['contract_sha256'] != digest([n, records]):
            return False
        families = []
        for key, inconsistent in [('cores', True), ('maximal_compatible', False)]:
            family = []
            for item in result[key]:
                s = frozenset(item['ids'])
                c = item['certificate']
                if set(item) != {'ids', 'certificate'} or sorted(s) != item['ids'] or not s <= full:
                    return False
                if (c['status'] == 'inconsistent') != inconsistent:
                    return False
                if not check_certificate([0] * n, [records[i] for i in sorted(s)], c):
                    return False
                if any(s <= q or q <= s for q in family):
                    return False
                family.append(s)
            families.append(family)
        cores, maxima = families
        if not maxima:
            return False
        # Exact partition of the Boolean subset lattice by monotonicity.
        for s in subsets(ids):
            if any(c <= s for c in cores) == any(s <= m for m in maxima):
                return False
        return True
    except (ValueError, TypeError, KeyError, IndexError, ZeroDivisionError, AttributeError):
        return False


def states(n, events):
    """Reconstruct active contracts from immutable add/replace events."""
    if not isinstance(events, list) or len(events) > 12:
        raise ValueError('finite replay limit: 12 events')
    archive, active = {}, {}
    normalized(n, active)
    yield dict(active)
    for e in events:
        if not isinstance(e, dict) or set(e) != {'id', 'replaces', 'observation'}:
            raise ValueError('invalid revision event')
        i, old = e['id'], e['replaces']
        if not isinstance(i, str) or not i.strip() or i in archive:
            raise ValueError('invalid or reused revision ID')
        if old is not None:
            if not isinstance(old, str) or old not in active:
                raise ValueError('revision must replace an active record')
            del active[old]
        archive[i] = e['observation']
        active[i] = archive[i]
        normalized(n, active)
        yield dict(active)


def history(n, events):
    snapshots = [{'version': i, 'prefix_sha256': digest(events[:i]), 'active': sorted(a),
                  'analysis': analyze_conflicts(n, a)} for i, a in enumerate(states(n, events))]
    return {'n': n, 'events': events, 'snapshots': snapshots}


def check_history(h):
    try:
        if set(h) != {'n', 'events', 'snapshots'} or len(h['snapshots']) != len(h['events']) + 1:
            return False
        for i, a in enumerate(states(h['n'], h['events'])):
            s = h['snapshots'][i]
            if (set(s) != {'version', 'prefix_sha256', 'active', 'analysis'} or type(s['version']) is not int
                    or s['version'] != i or s['prefix_sha256'] != digest(h['events'][:i])
                    or s['active'] != sorted(a) or not check_conflicts(h['n'], a, s['analysis'])):
                return False
        return True
    except (ValueError, TypeError, KeyError, IndexError, ZeroDivisionError, AttributeError):
        return False


def fixtures():
    x, y, z = [0, 1, 0, 1], [0, 0, 1, 1], [0, 1, 1, 0]
    return [{'id': i, 'replaces': old, 'observation': [row, lo, hi]} for i, old, row, lo, hi in [
        ('X', None, x, 0, 0), ('Y', None, y, 0, 0), ('Z', None, z, '1/2', 1),
        ('W', None, z, 0, 0), ('Z2', 'Z', z, 0, 1), ('X2', 'X', x, 1, 1)]]


def report():
    body = {'version': VERSION, 'evidence_level': 'finite_mathematical_fixture_only', 'history': history(4, fixtures())}
    return {**body, 'body_sha256': digest(body)}


def verify(value):
    if canonical(value) != canonical(report()) or not check_history(value['history']):
        raise ValueError('fixed conflict history replay mismatch')
    return True


def main():
    p = argparse.ArgumentParser(description=__doc__)
    mode = p.add_mutually_exclusive_group()
    mode.add_argument('--output', type=Path)
    mode.add_argument('--verify', type=Path)
    a = p.parse_args()
    if a.verify:
        verify(json.loads(a.verify.read_text(encoding='utf-8')))
        print('PASS: conflict history and certificates replayed')
    else:
        raw = json.dumps(report(), ensure_ascii=False, sort_keys=True, indent=2, allow_nan=False) + '\n'
        if a.output:
            with a.output.open('x', encoding='utf-8', newline='\n') as f:
                f.write(raw)
        else:
            print(raw, end='')


if __name__ == '__main__':
    main()
