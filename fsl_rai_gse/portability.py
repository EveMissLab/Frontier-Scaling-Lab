"""P09: finite deterministic semantic maps and exact bound transfer audit."""
import argparse
import json
from pathlib import Path
from . import fiber
from .experiment import canonical, digest

VERSION = '1.0.0'


def semantic(coarse, fine, mapping):
    """Check explicit sufficient conditions, not every possible implication."""
    for model in (coarse, fine):
        if set(model) != {'target', 'observations'}:
            raise ValueError('invalid model schema')
        fiber.contract(model['target'], model['observations'])
    tc, tf = (tuple(map(fiber.rational, m['target'])) for m in (coarse, fine))
    if not isinstance(mapping, list) or len(mapping) != len(tf) or any(
            type(i) is not int or not 0 <= i < len(tc) for i in mapping):
        raise ValueError('invalid fine-to-coarse map')
    def normalize(obs):
        a, lo, hi = obs
        return tuple(map(fiber.rational, a)), fiber.rational(lo), fiber.rational(hi)
    cobs = [normalize(o) for o in coarse['observations']]
    fobs = [normalize(o) for o in fine['observations']]
    pulled = [(tuple(a[i] for i in mapping), lo, hi) for a, lo, hi in cobs]
    matches = [[j for j, (b, u, v) in enumerate(fobs) if a == b and lo <= u <= v <= hi]
               for a, lo, hi in pulled]
    bad_target = [i for i, x in enumerate(tf) if x != tc[mapping[i]]]
    missing = [i for i, js in enumerate(matches) if not js]
    surjective = set(mapping) == set(range(len(tc)))
    licensed = not bad_target and not missing
    return {'target_mismatch': bad_target, 'observation_matches': matches,
            'missing_observations': missing, 'surjective': surjective,
            'licensed': licensed,
            'full_lift_guaranteed': licensed and surjective and all(o in pulled for o in fobs)}


def classify(sem, c, f):
    if not sem['licensed']:
        return 'not_licensed'
    if c['status'] == 'inconsistent':
        if f['status'] != 'inconsistent':
            raise ValueError('violated inclusion')
        return 'infeasibility_transport'
    if f['status'] == 'inconsistent':
        return 'fine_inconsistent'
    cl, cu, fl, fu = [fiber.rational(x[k]['value']) for x in (c, f) for k in ('lower', 'upper')]
    if not cl <= fl <= fu <= cu:
        raise ValueError('violated bound inclusion')
    if (cl, cu) == (fl, fu):
        return 'exact_transport'
    if sem['full_lift_guaranteed']:
        raise ValueError('violated full lift')
    return 'outer_bound_only'


def check(coarse, fine, mapping, cert):
    """Verify source and destination certificates and semantic obligations directly."""
    try:
        if set(cert) != {'contract_sha256', 'semantic', 'coarse', 'fine', 'status'}:
            return False
        sem = semantic(coarse, fine, mapping)
        if cert['contract_sha256'] != digest([coarse, fine, mapping]) or cert['semantic'] != sem:
            return False
        for key, model in [('coarse', coarse), ('fine', fine)]:
            if not fiber.check_certificate(model['target'], model['observations'], cert[key]):
                return False
        status = classify(sem, cert['coarse'], cert['fine'])
        if sem['full_lift_guaranteed'] and status == 'fine_inconsistent':
            return False
        return cert['status'] == status
    except (ValueError, TypeError, KeyError, IndexError, AttributeError, ZeroDivisionError):
        return False


def analyze(coarse, fine, mapping):
    sem = semantic(coarse, fine, mapping)
    c, f = (fiber.analyze(m['target'], m['observations']) for m in (coarse, fine))
    result = {'contract_sha256': digest([coarse, fine, mapping]), 'semantic': sem,
              'coarse': c, 'fine': f, 'status': classify(sem, c, f)}
    if not check(coarse, fine, mapping, result):
        raise ArithmeticError('certificate validation failed')
    return result


def fixtures():
    def model(t, *obs):
        return {'target': t, 'observations': list(obs)}
    c = model([0, 1], [[0, 1], '1/4', '3/4'])
    f = model([0, 0, 1, 1], [[0, 0, 1, 1], '1/4', '3/4'])
    split = [0, 0, 1, 1]
    c0 = model([0, 1], [[0, 1], 0, 0])
    c3 = model([0, 1, 2])
    impossible = model([0, 1], [[0, 1], 0, 0], [[0, 1], 1, 1])
    fine_impossible = model([0, 0, 1, 1], [[0, 0, 1, 1], 0, 0], [[0, 0, 1, 1], 1, 1])
    return [
        ('permutation', model([0, 1, 2], [[0, 1, 0], '1/4', '1/4']),
         model([2, 0, 1], [[0, 0, 1], '1/4', '1/4']), [2, 0, 1]),
        ('split', c, f, split),
        ('tightened_observation', c, model([0, 0, 1, 1], [[0, 0, 1, 1], '1/2', '1/2']), split),
        ('restricted_image', c3, model([0, 1]), [0, 1]),
        ('target_loss', c0, model([0, 1, 1, 0], [[0, 0, 1, 1], 0, 0]), split),
        ('observation_mismatch', c0, model([0, 0, 1, 1], [[0, 0, 1, 1], 1, 1]), split),
        ('coarse_inconsistent', impossible, fine_impossible, split),
        ('fine_inconsistent', model([0, 1]), fine_impossible, split),
        ('endpoint_only', c3, model([0, 2]), [0, 2]),
    ]


def report():
    cases = {name: {'coarse': c, 'fine': f, 'mapping': m, 'certificate': analyze(c, f, m)}
             for name, c, f, m in fixtures()}
    body = {'version': VERSION, 'evidence_level': 'finite_mathematical_fixture_only', 'cases': cases}
    return {**body, 'body_sha256': digest(body)}


def verify(value, expected_sha256=None):
    if set(value) != {'version', 'evidence_level', 'cases', 'body_sha256'}:
        raise ValueError('invalid report schema')
    body = {k: v for k, v in value.items() if k != 'body_sha256'}
    contracts = {n: (c, f, m) for n, c, f, m in fixtures()}
    if (value['version'] != VERSION or value['evidence_level'] != 'finite_mathematical_fixture_only'
            or digest(body) != value['body_sha256']
            or (expected_sha256 is not None and value['body_sha256'] != expected_sha256)
            or set(value['cases']) != set(contracts)):
        raise ValueError('report identity mismatch')
    for n, case in value['cases'].items():
        c, f, m = contracts[n]
        if (set(case) != {'coarse', 'fine', 'mapping', 'certificate'}
                or canonical([case['coarse'], case['fine'], case['mapping']]) != canonical([c, f, m])
                or not check(c, f, m, case['certificate'])):
            raise ValueError('invalid portability certificate: ' + n)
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
        print('PASS: nine semantic-map certificates verified')
    else:
        raw = json.dumps(report(), sort_keys=True, ensure_ascii=False, indent=2, allow_nan=False) + '\n'
        if a.output:
            with a.output.open('x', encoding='utf-8', newline='\n') as f:
                f.write(raw)
        else:
            print(raw, end='')


if __name__ == '__main__':
    main()
