"""P13: exact finite joint residual constraints and independent certificate checks."""
import argparse
import json
from pathlib import Path
from . import fiber
from .experiment import canonical, digest

VERSION = '1.4.0'


def specification(c):
    if set(c) != {'rows', 'centers', 'errors', 'joint', 'target'}:
        raise ValueError('invalid contract fields')
    t, y, e = [list(map(fiber.rational, c[k])) for k in ('target', 'centers', 'errors')]
    n, m = len(t), len(y)
    if not 2 <= n <= 5 or not 1 <= m <= 8 or len(e) != m or min(e) < 0:
        raise ValueError('invalid dimensions or errors')
    rows = [list(map(fiber.rational, r)) for r in c['rows']]
    if len(rows) != m or any(len(r) != n for r in rows) or m + len(c['joint']) > 8:
        raise ValueError('invalid observation dimensions or finite limit')
    box = [(r, a-d, a+d) for r, a, d in zip(rows, y, e)]
    joint = []
    for w, lo, hi in c['joint']:
        w = list(map(fiber.rational, w))
        lo, hi = fiber.rational(lo), fiber.rational(hi)
        if len(w) != m or lo > hi:
            raise ValueError('invalid joint residual constraint')
        row = [fiber.dot(w, col) for col in zip(*rows)]
        center = fiber.dot(w, y)
        joint.append((row, lo+center, hi+center))
    return t, box, box + joint


def describe(box, joint):
    def bounds(c):
        if c['status'] == 'inconsistent':
            return None
        return [c[k]['value'] for k in ('lower', 'upper')]
    b, j = bounds(box), bounds(joint)
    if b is None:
        if j is not None:
            raise ValueError('joint cannot restore feasibility')
        status = 'both_inconsistent'
    elif j is None:
        status = 'joint_inconsistent'
    else:
        bl, bu, jl, ju = map(fiber.rational, b+j)
        if not bl <= jl <= ju <= bu:
            raise ValueError('violated inclusion')
        status = 'equal_target_range' if (bl, bu) == (jl, ju) else 'strictly_narrower'
    def width(v):
        return None if v is None else str(fiber.rational(v[1])-fiber.rational(v[0]))
    return {'box_range': b, 'joint_range': j, 'box_width': width(b),
            'joint_width': width(j), 'relation': status}


def analyze(c):
    t, box, joint = specification(c)
    b, j = fiber.analyze(t, box), fiber.analyze(t, joint)
    result = {'contract_sha256': digest(c), 'box': b, 'joint': j, 'metrics': describe(b, j)}
    if not check(c, result):
        raise ArithmeticError('internal joint-error certificate failed')
    return result


def check(c, result):
    try:
        t, box, joint = specification(c)
        if set(result) != {'contract_sha256', 'box', 'joint', 'metrics'} or result['contract_sha256'] != digest(c):
            return False
        b, j = result['box'], result['joint']
        return (fiber.check_certificate(t, box, b) and fiber.check_certificate(t, joint, j)
                and canonical(result['metrics']) == canonical(describe(b, j)))
    except (TypeError, ValueError, KeyError, IndexError, ZeroDivisionError, AttributeError):
        return False


def fixtures():
    def c(joint, target=(0, 1, 0), scale=1):
        return {'rows': [[1, 0, 0], [scale, str(fiber.rational('1/4')*scale), 0]],
                'centers': ['1/4', str(fiber.rational('5/16')*scale)],
                'errors': ['1/32', str(fiber.rational('1/32')*scale)],
                'joint': joint, 'target': list(target)}
    def duplicate(count, centers, error, joint):
        return {'rows': [[1, 0]]*count, 'centers': centers, 'errors': [error]*count,
                'joint': joint, 'target': [1, 0]}
    return {
        'box_only': c([]),
        'common_shift': c([[[1, -1], 0, 0]]),
        'partial_common': c([[[1, -1], '-1/64', '1/64']]),
        'opposite_shift': c([[[1, 1], 0, 0]]),
        'common_level': c([[[1, -1], 0, 0]], target=(1, 0, 0)),
        'opposite_sum': c([[[1, 1], 0, 0]], target=(2, '1/4', 0)),
        'rescaled_common': c([[[4, -1], 0, 0]], scale=4),
        'repeated_bias': duplicate(4, ['1/2']*4, '1/8', [[[1, -1, 0, 0], 0, 0], [[0, 1, -1, 0], 0, 0], [[0, 0, 1, -1], 0, 0]]),
        'joint_inconsistent': duplicate(2, ['1/4', '1/2'], '1/4', [[[1, -1], 0, 0]]),
        'box_inconsistent': duplicate(2, [0, 1], '1/8', [[[1, -1], 0, 0]]),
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
        if (set(case) != {'contract', 'certificate'} or canonical(case['contract']) != canonical(expected[k])
                or not check(expected[k], case['certificate'])):
            raise ValueError('invalid joint-error certificate: ' + k)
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
        print('PASS: ten joint-error contracts verified')
    else:
        raw = json.dumps(report(), sort_keys=True, ensure_ascii=False, indent=2, allow_nan=False) + '\n'
        if a.output:
            with a.output.open('x', encoding='utf-8', newline='\n') as f:
                f.write(raw)
        else:
            print(raw, end='')


if __name__ == '__main__':
    main()
