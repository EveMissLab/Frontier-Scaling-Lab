"""P06: small exact compatibility polytopes and independently checkable bounds."""
import argparse
import itertools
import json
from fractions import Fraction as F
from pathlib import Path
from .experiment import canonical, digest

VERSION = '0.7.0'


def rational(x):
    if type(x) not in (int, str, F):
        raise ValueError('exact rational required')
    return F(x)


def dot(a, b):
    return sum((x * y for x, y in zip(a, b)), F(0))


def contract(target, observations):
    t = tuple(map(rational, target))
    n = len(t)
    if not 2 <= n <= 5 or len(observations) > 8:
        raise ValueError('finite fixture limit: 2..5 states, at most 8 observations')
    d = n - 1
    # Eliminate p[-1] = 1 - sum(x); G x <= h.
    G = [tuple(F(-int(i == j)) for j in range(d)) for i in range(d)] + [(F(1),) * d]
    h = [F(0)] * d + [F(1)]
    for row, lo, hi in observations:
        a = tuple(map(rational, row))
        lo, hi = rational(lo), rational(hi)
        if len(a) != n or lo > hi:
            raise ValueError('invalid observation interval')
        r = tuple(v - a[-1] for v in a[:-1])
        G += [r, tuple(-v for v in r)]
        h += [hi - a[-1], a[-1] - lo]
    return t, G, h


def solve_square(A, b):
    M = [list(map(F, row)) + [F(y)] for row, y in zip(A, b)]
    n = len(M)
    for j in range(n):
        pivot = next((i for i in range(j, n) if M[i][j]), None)
        if pivot is None:
            return None
        M[j], M[pivot] = M[pivot], M[j]
        k = M[j][j]
        M[j] = [v / k for v in M[j]]
        for i in range(n):
            if i != j and M[i][j]:
                k = M[i][j]
                M[i] = [a - k * b for a, b in zip(M[i], M[j])]
    return tuple(row[-1] for row in M)


def multipliers(G, indices, rhs, normalize=False):
    d = len(G[0])
    A = [[G[i][j] for i in indices] for j in range(d)]
    if normalize:
        A.append([F(1)] * len(indices))
    weights = solve_square(A, rhs)
    if weights is None or min(weights) < 0:
        return None
    return tuple(dict(zip(indices, weights)).get(i, F(0)) for i in range(len(G)))


def bound_witness(G, h, x, c, offset):
    active = [i for i, (g, z) in enumerate(zip(G, h)) if dot(g, x) == z]
    for idx in itertools.combinations(active, len(x)):
        lam = multipliers(G, idx, c)
        if lam is not None:
            return {'value': str(offset + dot(c, x)), 'p': list(map(str, (*x, 1 - sum(x)))),
                    'dual': list(map(str, lam))}
    raise ArithmeticError('missing optimum dual')


def analyze(target, observations):
    t, G, h = contract(target, observations)
    d = len(t) - 1
    c = tuple(v - t[-1] for v in t[:-1])
    vertices = set()
    for idx in itertools.combinations(range(len(G)), d):
        x = solve_square([G[i] for i in idx], [h[i] for i in idx])
        if x is not None and all(dot(g, x) <= z for g, z in zip(G, h)):
            vertices.add(x)
    if not vertices:
        for idx in itertools.combinations(range(len(G)), d + 1):
            lam = multipliers(G, idx, [F(0)] * d + [F(1)], normalize=True)
            if lam is not None and dot(h, lam) < 0:
                result = {'status': 'inconsistent', 'dual': list(map(str, lam))}
                break
        else:
            raise ArithmeticError('missing inconsistency dual')
    else:
        low = min(vertices, key=lambda x: (dot(c, x), x))
        high = min(vertices, key=lambda x: (-dot(c, x), x))
        lower = bound_witness(G, h, low, tuple(-v for v in c), -t[-1])
        lower['value'] = str(-F(lower['value']))
        upper = bound_witness(G, h, high, c, t[-1])
        result = {'status': 'point' if lower['value'] == upper['value'] else 'interval',
                  'lower': lower, 'upper': upper}
    if not check_certificate(target, observations, result):
        raise ArithmeticError('internal certificate failure')
    return result


def check_certificate(target, observations, cert):
    """Direct primal/dual substitution, without vertex enumeration or solving."""
    try:
        t, G, h = contract(target, observations)
        d = len(t) - 1
        c = tuple(v - t[-1] for v in t[:-1])

        def dual(raw, rhs):
            lam = tuple(map(rational, raw))
            if len(lam) != len(G) or min(lam) < 0:
                raise ValueError('invalid dual')
            if any(dot(lam, [g[j] for g in G]) != rhs[j] for j in range(d)):
                raise ValueError('dual equation mismatch')
            return lam

        if cert['status'] == 'inconsistent':
            return set(cert) == {'status', 'dual'} and dot(h, dual(cert['dual'], [0] * d)) < 0
        if set(cert) != {'status', 'lower', 'upper'}:
            return False
        for name, sign in [('lower', -1), ('upper', 1)]:
            w = cert[name]
            if set(w) != {'value', 'p', 'dual'}:
                return False
            p = tuple(map(rational, w['p']))
            value = rational(w['value'])
            if len(p) != len(t) or min(p) < 0 or sum(p) != 1 or dot(t, p) != value:
                return False
            if any(dot(g, p[:-1]) > z for g, z in zip(G, h)):
                return False
            lam = dual(w['dual'], [sign * v for v in c])
            if dot(h, lam) + sign * t[-1] != sign * value:
                return False
        lo, hi = (rational(cert[k]['value']) for k in ('lower', 'upper'))
        return lo <= hi and cert['status'] == ('point' if lo == hi else 'interval')
    except (ValueError, TypeError, KeyError, IndexError, ZeroDivisionError):
        return False


def cases():
    x, y, z = [0, 1, 0, 1], [0, 0, 1, 1], [0, 1, 1, 0]
    return [
        ('balanced_marginals', z, [(x, '1/2', '1/2'), (y, '1/2', '1/2')]),
        ('boundary_point', z, [(x, 0, 0), (y, 1, 1)]),
        ('bounded_error', z, [(x, 0, '1/4'), (y, '3/4', 1)]),
        ('joint_interval', z, [(x, '1/2', '1/2'), (y, '1/2', '1/2'), (z, '3/8', '5/8')]),
        ('incompatible', z, [(x, 0, 0), (y, 0, 0), (z, '1/2', 1)]),
        ('constant_target', [2, 2, 2, 2], []),
        ('no_observation', z, []),
        ('relaxed_boundary', z, [(x, 0, '1/8'), (y, '7/8', 1)]),
    ]


def report():
    results = {name: {'target': t, 'observations': obs, 'certificate': analyze(t, obs)}
               for name, t, obs in cases()}
    body = {'version': VERSION, 'evidence_level': 'finite_mathematical_fixture_only', 'cases': results}
    return {**body, 'body_sha256': digest(body)}


def verify(value):
    if canonical(value) != canonical(report()):
        raise ValueError('fixed fiber report mismatch')
    return True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--output', type=Path)
    mode.add_argument('--verify', type=Path)
    args = parser.parse_args()
    if args.verify:
        verify(json.loads(args.verify.read_text(encoding='utf-8')))
        print('PASS: eight compatibility-fiber certificates replayed')
    else:
        raw = json.dumps(report(), sort_keys=True, ensure_ascii=False, indent=2, allow_nan=False) + '\n'
        if args.output:
            with args.output.open('x', encoding='utf-8', newline='\n') as f:
                f.write(raw)
        else:
            print(raw, end='')


if __name__ == '__main__':
    main()
