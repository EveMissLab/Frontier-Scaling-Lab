"""P14: finite error-model alternatives and exact target-set certificates."""
import argparse
import json
from pathlib import Path
from . import fiber, joint_error
from .experiment import canonical, digest

VERSION = '1.5.0'


def specification(c):
    if set(c) != {'base', 'alternatives'} or set(c['base']) != {'rows', 'centers', 'errors', 'target'}:
        raise ValueError('invalid family contract')
    alternatives = c['alternatives']
    if not isinstance(alternatives, dict) or not 1 <= len(alternatives) <= 6:
        raise ValueError('expected 1..6 named alternatives')
    t, box, _ = joint_error.specification(dict(c['base'], joint=[]))
    models = {}
    for name, constraints in sorted(alternatives.items()):
        if not isinstance(name, str) or not name.strip() or not isinstance(constraints, list):
            raise ValueError('invalid alternative')
        _, _, obs = joint_error.specification(dict(c['base'], joint=constraints))
        models[name] = obs
    if len(box) + sum(len(v)-len(box) for v in models.values()) > 8:
        raise ValueError('combined observation limit exceeded')
    return t, box, models


def interval(cert):
    if cert['status'] == 'inconsistent':
        return None
    return tuple(fiber.rational(cert[k]['value']) for k in ('lower', 'upper'))


def common_observations(box, models, certs):
    return box + [r for k in models if interval(certs[k]) is not None for r in models[k][len(box):]]


def describe(box, certs, common):
    bounds = {k: interval(v) for k, v in certs.items()}
    valid = [v for v in bounds.values() if v is not None]
    def strings(v):
        return None if v is None else list(map(str, v))
    result = {'box': strings(interval(box)), 'alternatives': {k: strings(v) for k,v in bounds.items()},
              'excluded_inconsistent': [k for k,v in bounds.items() if v is None],
              'union': [], 'envelope': None, 'gaps': [], 'shared_target': None, 'shared_world_target': None}
    if not valid:
        if common is not None:
            raise ValueError('no surviving alternative')
        return result
    if common is None or interval(box) is None:
        raise ValueError('missing common-world certificate')
    merged = []
    for lo, hi in sorted(valid):
        if merged and lo <= merged[-1][1]:
            merged[-1] = (merged[-1][0], max(merged[-1][1], hi))
        else:
            merged.append((lo, hi))
    lo, hi = max(v[0] for v in valid), min(v[1] for v in valid)
    shared = (lo, hi) if lo <= hi else None
    world = interval(common)
    if world is not None and (shared is None or not shared[0] <= world[0] <= world[1] <= shared[1]):
        raise ValueError('common-world projection violates inclusion')
    result.update(union=[strings(v) for v in merged], envelope=strings((merged[0][0], merged[-1][1])),
                  gaps=[strings((a[1], b[0])) for a,b in zip(merged, merged[1:])],
                  shared_target=strings(shared), shared_world_target=strings(world))
    return result


def analyze(c):
    t, box, models = specification(c)
    b = fiber.analyze(t, box)
    certs = {k: fiber.analyze(t, obs) for k,obs in models.items()}
    common = fiber.analyze(t, common_observations(box, models, certs)) if any(interval(v) is not None for v in certs.values()) else None
    result = {'contract_sha256': digest(c), 'box': b, 'models': certs, 'common': common, 'metrics': describe(b, certs, common)}
    if not check(c, result):
        raise ArithmeticError('internal family certificate failure')
    return result


def check(c, result):
    try:
        t, box, models = specification(c)
        if set(result) != {'contract_sha256', 'box', 'models', 'common', 'metrics'} or result['contract_sha256'] != digest(c):
            return False
        certs = result['models']
        if set(certs) != set(models) or not fiber.check_certificate(t, box, result['box']):
            return False
        if not all(fiber.check_certificate(t, obs, certs[k]) for k,obs in models.items()):
            return False
        common = result['common']
        if any(interval(v) is not None for v in certs.values()):
            if not fiber.check_certificate(t, common_observations(box, models, certs), common):
                return False
        elif common is not None:
            return False
        ordered = {k: certs[k] for k in models}
        return canonical(result['metrics']) == canonical(describe(result['box'], ordered, common))
    except (ValueError, TypeError, KeyError, IndexError, AttributeError, ZeroDivisionError):
        return False


def fixtures():
    base = {'rows': [[1,0,0],[0,1,0]], 'centers': ['1/4','1/4'], 'errors': ['1/4','1/4'], 'target': [0,1,0]}
    low, high = [[[0,1], '-1/4','-1/8']], [[[0,1], '1/8','1/4']]
    left, right = [[[1,0], '-1/4','-1/4']], [[[1,0], '1/4','1/4']]
    zero = [[0,1],0,0]
    impossible = [[[0,1],1,1]]
    def c(**models):
        return {'base': base, 'alternatives': models}
    coupled = joint_error.fixtures()['common_shift']
    return {
        'disjoint': c(low=low, high=high),
        'overlap': c(low=[[[0,1],'-1/4','1/8']], high=[[[0,1],'-1/8','1/4']]),
        'touching': c(low=[[[0,1],'-1/4',0]], high=[[[0,1],0,'1/4']]),
        'same_target_disjoint_worlds': c(left=left, right=right),
        'same_point_disjoint_worlds': c(left=left+[zero], right=right+[zero]),
        'one_empty': c(low=low, impossible=impossible),
        'all_empty': c(first=impossible, second=[[[0,1],-1,-1]]),
        'fallback_box': c(low=low, high=high, unconstrained=[]),
        'common_or_opposite': {'base': {k:v for k,v in coupled.items() if k != 'joint'},
                               'alternatives': {'common': coupled['joint'], 'opposite': [[[1,1],0,0]]}},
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
    for k,case in value['cases'].items():
        if set(case) != {'contract','certificate'} or canonical(case['contract']) != canonical(expected[k]) or not check(expected[k], case['certificate']):
            raise ValueError('invalid family certificate: ' + k)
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
        print('PASS: nine finite model-family certificates verified')
    else:
        raw = json.dumps(report(), sort_keys=True, ensure_ascii=False, indent=2, allow_nan=False) + '\n'
        if a.output:
            with a.output.open('x', encoding='utf-8', newline='\n') as f:
                f.write(raw)
        else:
            print(raw, end='')


if __name__ == '__main__':
    main()
