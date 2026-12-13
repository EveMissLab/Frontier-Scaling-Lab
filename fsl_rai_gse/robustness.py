"""P12: exact finite observation-error audit, with direct certificates."""
import argparse
import json
from fractions import Fraction as F
from pathlib import Path
from . import fiber, identifiability, compression
from .experiment import canonical, digest

VERSION = '1.3.0'


def specification(c):
    if set(c) != {'rows', 'reference', 'errors', 'target'}:
        raise ValueError('invalid observation contract')
    p, t, e = (list(map(fiber.rational, c[k])) for k in ('reference', 'target', 'errors'))
    n = len(p)
    if not 2 <= n <= 5 or len(t) != n or min(p) < 0 or sum(p) != 1:
        raise ValueError('invalid reference or target')
    rows = [list(map(fiber.rational, r)) for r in c['rows']]
    if len(rows) != n-1 or len(e) != len(rows) or any(len(r) != n for r in rows) or min(e) < 0:
        raise ValueError('invalid rows or error bounds')
    centers = [fiber.dot(r, p) for r in rows]
    obs = [(r, y-d, y+d) for r, y, d in zip(rows, centers, e)]
    return [[F(1)]*n] + rows, t, p, e, centers, obs


def metrics(rows, t, p, e, centers, identification, bounds):
    if bounds['status'] == 'inconsistent':
        raise ValueError('reference is a feasible witness')
    lo, hi = (fiber.rational(bounds[k]['value']) for k in ('lower', 'upper'))
    ref = fiber.dot(t, p)
    result = {'center': list(map(str, centers)), 'reference_target': str(ref),
              'range': [str(lo), str(hi)], 'width': str(hi-lo),
              'minimax_absolute_error': str((hi-lo)/2), 'minimax_estimate': str((hi+lo)/2),
              'linear_error_bound': None, 'coefficient_l1': None}
    if identification['status'] == 'identified':
        c = [fiber.rational(identification['coefficients'].get(str(i), '0')) for i in range(len(rows))]
        gain = sum(abs(x) for x in c[1:])
        bound = sum(abs(x)*d for x, d in zip(c[1:], e))
        if lo < ref-bound or hi > ref+bound:
            raise ValueError('violated linear bound')
        result.update(linear_error_bound=str(bound), coefficient_l1=str(gain))
    return result


def analyze(c):
    rows, t, p, e, centers, obs = specification(c)
    rank = compression.rank_proof(rows)
    ident = identifiability.certificate(rows, t)
    bounds = fiber.analyze(t, obs)
    result = {'contract_sha256': digest(c), 'rank_proof': rank, 'identification': ident,
              'bounds': bounds, 'metrics': metrics(rows, t, p, e, centers, ident, bounds)}
    if not check(c, result):
        raise ArithmeticError('internal robustness certificate failed')
    return result


def check(c, result):
    """Direct substitution of rank, identifiability and exact interval certificates."""
    try:
        rows, t, p, e, centers, obs = specification(c)
        if set(result) != {'contract_sha256', 'rank_proof', 'identification', 'bounds', 'metrics'} or result['contract_sha256'] != digest(c):
            return False
        rank, ident, bounds = (result[k] for k in ('rank_proof', 'identification', 'bounds'))
        if not compression.check_rank(rows, rank) or not identifiability.check_certificate(rows, t, ident):
            return False
        fields = {'rank', 'nullity', 'status'} | ({'coefficients'} if ident['status'] == 'identified' else {'p', 'q', 'target_gap'})
        if set(ident) != fields or type(ident['rank']) is not int or type(ident['nullity']) is not int or ident['rank'] != rank['rank'] or ident['nullity'] != len(t)-rank['rank']:
            return False
        if ident['status'] == 'identified' and any(k != str(int(k)) for k in ident['coefficients']):
            return False
        if not fiber.check_certificate(t, obs, bounds):
            return False
        return canonical(result['metrics']) == canonical(metrics(rows, t, p, e, centers, ident, bounds))
    except (ValueError, TypeError, KeyError, IndexError, ZeroDivisionError, AttributeError):
        return False


def fixtures():
    def c(delta, e0='1/128', e1='1/128', scale=1, target=(0,1,0)):
        return {'rows': [[1,0,0], [scale, str(F(delta)*scale), 0]],
                'reference': ['1/4','1/4','1/2'], 'errors': [e0, str(F(e1)*scale)], 'target': list(target)}
    return {'well': c(1), 'moderate': c('1/4'), 'near': c('1/16'), 'very_near': c('1/64'),
            'singular': c(0), 'exact_near': c('1/64', '0', '0'),
            'asymmetric': c('1/16', '0'), 'rescaled': c('1/16', scale=4),
            'singular_visible': c(0, target=(1,0,0))}


def report():
    body = {'version': VERSION, 'evidence_level': 'finite_mathematical_fixture_only',
            'cases': {k: {'contract': c, 'certificate': analyze(c)} for k, c in fixtures().items()}}
    return {**body, 'body_sha256': digest(body)}


def verify(value, expected_sha256=None):
    if not isinstance(value, dict) or set(value) != {'version','evidence_level','cases','body_sha256'}:
        raise ValueError('invalid report schema')
    body = {k: v for k,v in value.items() if k != 'body_sha256'}
    expected = fixtures()
    if (value['version'] != VERSION or value['evidence_level'] != 'finite_mathematical_fixture_only'
            or value['body_sha256'] != digest(body) or (expected_sha256 is not None and value['body_sha256'] != expected_sha256)
            or set(value['cases']) != set(expected)):
        raise ValueError('report identity mismatch')
    for k, c in value['cases'].items():
        if set(c) != {'contract','certificate'} or canonical(c['contract']) != canonical(expected[k]) or not check(expected[k], c['certificate']):
            raise ValueError('invalid robustness certificate: ' + k)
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
        print('PASS: nine observation-error certificates verified')
    else:
        raw = json.dumps(report(), sort_keys=True, ensure_ascii=False, indent=2, allow_nan=False) + '\n'
        if a.output:
            with a.output.open('x', encoding='utf-8', newline='\n') as f:
                f.write(raw)
        else:
            print(raw, end='')


if __name__ == '__main__':
    main()
