"""P11: finite multi-target observation and compression certificates."""
import argparse
import itertools
import json
from fractions import Fraction as F
from pathlib import Path
from .experiment import canonical, digest
from .fiber import rational, solve_square
from .identifiability import certificate, check_certificate, dot

VERSION = '1.2.0'
SCOPES = ('targets', 'compressed', 'with_side')


def rank_proof(rows):
    """Produce lower-rank minor and upper-rank nullspace witnesses."""
    n = len(rows[0])
    basis = {}
    for i, row in enumerate(rows):
        v = list(map(F, row))
        for j in sorted(basis):
            b, _ = basis[j]
            v = [x - v[j] * y for x, y in zip(v, b)]
        p = next((j for j, x in enumerate(v) if x), None)
        if p is not None:
            basis[p] = ([x / v[p] for x in v], i)
    piv = sorted(basis)
    selected = [basis[j][1] for j in piv]
    minor = [[rows[i][j] for j in piv] for i in selected]
    inverse_columns = [solve_square(minor, [int(i == j) for i in range(len(piv))]) for j in range(len(piv))]
    free = sorted(set(range(n)) - set(piv))
    kernel = []
    for j in free:
        v = [F(int(i == j)) for i in range(n)]
        for p in reversed(piv):
            v[p] = -dot(basis[p][0], v)
        kernel.append(list(map(str, v)))
    return {'rank': len(piv), 'rows': selected, 'columns': piv,
            'inverse_columns': [list(map(str, v)) for v in inverse_columns],
            'free': free, 'kernel': kernel}


def check_rank(rows, proof):
    try:
        n = len(rows[0])
        if set(proof) != {'rank', 'rows', 'columns', 'inverse_columns', 'free', 'kernel'}:
            return False
        r, a, b, free = (proof[k] for k in ('rank', 'rows', 'columns', 'free'))
        if (type(r) is not int or not 1 <= r <= n or len(a) != r or len(b) != r
                or any(type(i) is not int for i in a+b+free)
                or len(set(a)) != r or not all(0 <= i < len(rows) for i in a)
                or len(set(b)) != r or not all(0 <= i < n for i in b)
                or free != sorted(set(range(n)) - set(b))):
            return False
        inv = [list(map(rational, v)) for v in proof['inverse_columns']]
        minor = [[rows[i][j] for j in b] for i in a]
        if len(inv) != r or any(len(v) != r for v in inv):
            return False
        if any(dot(row, col) != int(i == j) for i, row in enumerate(minor) for j, col in enumerate(inv)):
            return False
        ker = [list(map(rational, v)) for v in proof['kernel']]
        return (len(ker) == n-r and all(len(v) == n for v in ker)
                and all(v[j] == int(i == k) for i, v in enumerate(ker) for k, j in enumerate(free))
                and all(dot(row, v) == 0 for row in rows for v in ker))
    except (ValueError, TypeError, KeyError, IndexError, ZeroDivisionError, AttributeError):
        return False


def specification(contract):
    if set(contract) != {'mapping', 'targets', 'side', 'probes'}:
        raise ValueError('invalid contract fields')
    m = contract['mapping']
    n = len(m)
    if (not isinstance(m, list) or not 2 <= n <= 8 or any(type(j) is not int or not 0 <= j < n for j in m)
            or set(m) != set(range(max(m)+1))):
        raise ValueError('invalid finite map')
    def matrix(key, limit):
        v = contract[key]
        if not isinstance(v, list) or len(v) > limit or any(not isinstance(row, list) or len(row) != n for row in v):
            raise ValueError('invalid matrix: ' + key)
        return [list(map(rational, row)) for row in v]
    targets, side, probes = matrix('targets', 128), matrix('side', 16), matrix('probes', 16)
    if not probes:
        raise ValueError('at least one probe required')
    compressed = [[F(1)] * n] + [[F(int(i == j)) for i in m] for j in range(max(m)+1)]
    rows = {'targets': [[F(1)] * n] + targets, 'compressed': compressed, 'with_side': compressed + side}
    # Structural factorization witnesses; no assumptions about a particular source distribution.
    loss = [next(([i, j] for i, j in itertools.combinations(range(n), 2) if m[i] == m[j] and t[i] != t[j]), None)
            for t in targets]
    return rows, probes, loss


def analyze(contract):
    rows, probes, loss = specification(contract)
    scopes = {key: {'rank_proof': rank_proof(rows[key]),
                    'probes': [certificate(rows[key], t) for t in probes]} for key in SCOPES}
    result = {'contract_sha256': digest(contract), 'target_losses': loss, 'scopes': scopes}
    if not check(contract, result):
        raise ArithmeticError('compression certificate failed')
    return result


def check(contract, result):
    """Direct minor, kernel and P05 substitution; no certificate generators."""
    try:
        rows, probes, loss = specification(contract)
        if (set(result) != {'contract_sha256', 'target_losses', 'scopes'} or result['contract_sha256'] != digest(contract)
                or canonical(result['target_losses']) != canonical(loss) or set(result['scopes']) != set(SCOPES)):
            return False
        for key in SCOPES:
            scope = result['scopes'][key]
            proof, certs = scope['rank_proof'], scope['probes']
            if set(scope) != {'rank_proof', 'probes'} or not check_rank(rows[key], proof) or len(certs) != len(probes):
                return False
            r = proof['rank']
            for t, c in zip(probes, certs):
                fields = {'rank', 'nullity', 'status'} | ({'coefficients'} if c['status'] == 'identified' else {'p', 'q', 'target_gap'})
                if set(c) != fields or c['rank'] != r or c['nullity'] != len(t)-r or not check_certificate(rows[key], t, c):
                    return False
        return True
    except (ValueError, TypeError, KeyError, IndexError, ZeroDivisionError, AttributeError):
        return False


def fixtures():
    a, b, ab = [0, 0, 1, 1], [0, 1, 0, 1], [0, 0, 0, 1]
    probes = [a, b, ab]
    redundant = [[k, k, 2*k+1, 2*k+1] for k in range(100)]
    complete = [probes[k % 3] for k in range(100)]
    def c(m, targets, side=()):
        return {'mapping': m, 'targets': targets, 'side': list(side), 'probes': probes}
    return {
        'redundant_100': c([0, 0, 1, 1], redundant),
        'one_side': c([0, 0, 1, 1], [a], [b]),
        'full_side': c([0, 0, 1, 1], [a], [b, ab]),
        'lost_declared_target': c([0, 0, 1, 1], [a, b]),
        'complete_100': c([0, 1, 2, 3], complete),
        'collapse': c([0, 0, 0, 0], [[1]*4]),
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
            or digest(body) != value['body_sha256'] or (expected_sha256 is not None and expected_sha256 != value['body_sha256'])
            or set(value['cases']) != set(expected)):
        raise ValueError('report identity mismatch')
    for name, case in value['cases'].items():
        if (set(case) != {'contract', 'certificate'} or canonical(case['contract']) != canonical(expected[name])
                or not check(expected[name], case['certificate'])):
            raise ValueError('invalid compression certificate: ' + name)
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
        print('PASS: six compression fixtures and direct certificates verified')
    else:
        raw = json.dumps(report(), sort_keys=True, ensure_ascii=False, indent=2, allow_nan=False) + '\n'
        if a.output:
            with a.output.open('x', encoding='utf-8', newline='\n') as f:
                f.write(raw)
        else:
            print(raw, end='')


if __name__ == '__main__':
    main()
