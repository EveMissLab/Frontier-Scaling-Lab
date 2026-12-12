"""P05: exact finite observational identifiability and constructive certificates."""
import argparse
import itertools
import json
from fractions import Fraction as F
from pathlib import Path
from .experiment import canonical, digest

VERSION = '0.6.0'


def dot(a, b):
    return sum((x * y for x, y in zip(a, b)), F(0))


def marginal_rows(n, subsets):
    """Separate marginals, not their joint law. Row 0 is normalization."""
    if type(n) is not int or not 1 <= n <= 6:
        raise ValueError('fixture supports 1..6 bits')
    states = range(1 << n)
    rows = [[1] * len(states)]
    labels = ['normalization']
    for s in subsets:
        s = tuple(s)
        if not s or tuple(sorted(set(s))) != s or any(type(i) is not int or not 0 <= i < n for i in s):
            raise ValueError('invalid subset')
        for pattern in itertools.product((0, 1), repeat=len(s)):
            rows.append([int(tuple((x >> i) & 1 for i in s) == pattern) for x in states])
            labels.append(f'{s}={pattern}')
    return rows, labels


def reduce_row(row, basis):
    v, used = list(map(F, row)), {}
    for p in sorted(basis):
        if not v[p]:
            continue
        b, source = basis[p]
        k = v[p]
        v = [x - k * y for x, y in zip(v, b)]
        for i, c in source.items():
            used[i] = used.get(i, F(0)) + k * c
    return v, {i: c for i, c in used.items() if c}


def certificate(rows, target):
    n = len(target)
    if not n or not rows or any(len(r) != n for r in rows) or list(rows[0]) != [1] * n:
        raise ValueError('normalization row and consistent dimensions required')
    basis = {}
    for i, row in enumerate(rows):
        v, used = reduce_row(row, basis)
        p = next((j for j, x in enumerate(v) if x), None)
        if p is None:
            continue
        scale = v[p]
        source = {k: -c / scale for k, c in used.items()}
        source[i] = 1 / scale
        basis[p] = ([x / scale for x in v], source)
    rem, used = reduce_row(target, basis)
    result = {'rank': len(basis), 'nullity': n - len(basis)}
    if not any(rem):
        result.update(status='identified', coefficients={str(i): str(c) for i, c in sorted(used.items())})
    else:
        # Back-substitute on the kernel. Normalization implies equal signed masses.
        j = next(i for i, x in enumerate(rem) if x)
        v = [F(int(i == j)) for i in range(n)]
        for p in sorted(basis, reverse=True):
            v[p] = -dot(basis[p][0], v)
        mass = sum(max(x, 0) for x in v)
        if not mass:
            raise ValueError('zero witness mass')
        p = [max(x, 0) / mass for x in v]
        q = [max(-x, 0) / mass for x in v]
        result.update(status='not_identified', p=list(map(str, p)), q=list(map(str, q)),
                      target_gap=str(dot(target, p) - dot(target, q)))
    if not check_certificate(rows, target, result):
        raise ValueError('internal certificate failed')
    return result


def check_certificate(rows, target, cert):
    """Check the conclusion by direct substitution, independently of elimination.

    Rank/nullity are diagnostic fields, not certified by this checker.
    """
    try:
        n = len(target)
        if not n or not rows or list(rows[0]) != [1] * n or any(len(r) != n for r in rows):
            return False
        if cert['status'] == 'identified':
            c = {int(i): F(v) for i, v in cert['coefficients'].items()}
            return all(0 <= i < len(rows) for i in c) and all(
                sum((v * rows[i][j] for i, v in c.items()), F(0)) == target[j] for j in range(n))
        if cert['status'] != 'not_identified':
            return False
        p, q = ([F(v) for v in cert[k]] for k in ('p', 'q'))
        gap = dot(target, p) - dot(target, q)
        return (len(p) == len(q) == n and min(p + q) >= 0 and sum(p) == sum(q) == 1
                and all(dot(r, p) == dot(r, q) for r in rows)
                and gap != 0 and gap == F(cert['target_gap']))
    except (KeyError, TypeError, ValueError, ZeroDivisionError):
        return False


def cases():
    for name, n, subs, joint, first in [
        ('triangle_local', 3, [(0, 1), (0, 2), (1, 2)], False, False),
        ('triangle_target_visible', 3, [(0, 1), (0, 2), (1, 2)], True, False),
        ('triangle_first_bit', 3, [(0, 1), (0, 2), (1, 2)], False, True),
        ('two_cycle_marginals', 2, [(0,), (1,)], False, False),
        ('two_cycle_joint', 2, [(0, 1)], False, False),
        ('six_edge_proper_marginals', 6, [s for k in range(1, 6) for s in itertools.combinations(range(6), k)], False, False),
    ]:
        rows, labels = marginal_rows(n, subs)
        target = [(x & 1) if first else x.bit_count() % 2 for x in range(1 << n)]
        if joint:
            rows.append(target[:])
            labels.append('parity observable')
        yield name, rows, labels, target


def report():
    results = {}
    for name, rows, labels, target in cases():
        cert = certificate(rows, target)
        results[name] = {'states': len(target), 'rows': len(rows), 'contract_sha256': digest([rows, labels, target]), 'certificate': cert}
    body = {'version': VERSION, 'evidence_level': 'finite_mathematical_fixture_only', 'cases': results}
    return {**body, 'body_sha256': digest(body)}


def verify(value):
    if canonical(value) != canonical(report()):
        raise ValueError('fixed identifiability report mismatch')
    return True


def main():
    p = argparse.ArgumentParser(description=__doc__)
    mode = p.add_mutually_exclusive_group()
    mode.add_argument('--output', type=Path)
    mode.add_argument('--verify', type=Path)
    a = p.parse_args()
    if a.verify:
        verify(json.loads(a.verify.read_text(encoding='utf-8')))
        print('PASS: six finite identifiability certificates replayed')
    else:
        raw = json.dumps(report(), ensure_ascii=False, sort_keys=True, indent=2, allow_nan=False) + '\n'
        if a.output:
            with a.output.open('x', encoding='utf-8', newline='\n') as f:
                f.write(raw)
        else:
            print(raw, end='')


if __name__ == '__main__':
    main()
