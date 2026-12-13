"""P10: finite fixed-map composition, path agreement and information-loss certificates."""
import argparse
import itertools
import json
from pathlib import Path
from . import fiber, portability
from .experiment import canonical, digest

VERSION = '1.1.0'


def compose(first, second):
    if (not first or not second or any(type(i) is not int or not 0 <= i < len(second) for i in first)
            or any(type(i) is not int or i < 0 for i in second)):
        raise ValueError('invalid composition')
    return [second[i] for i in first]


def path_info(models, maps, probe):
    if not 1 <= len(maps) <= 4 or len(models) != len(maps) + 1:
        raise ValueError('invalid finite path length')
    current = list(range(len(models[0]['target'])))
    sizes, edges = [len(current)], []
    for src, dst, mapping in zip(models, models[1:], maps):
        edges.append(portability.semantic(dst, src, mapping)['licensed'])
        current = compose(current, mapping)
        sizes.append(len(set(current)))
    hidden = tuple(map(fiber.rational, probe))
    if len(hidden) != len(current):
        raise ValueError('invalid probe dimension')
    collision = next(([i, j] for i, j in itertools.combinations(range(len(current)), 2)
                      if current[i] == current[j] and hidden[i] != hidden[j]), None)
    return {'composite': current, 'image_sizes': sizes, 'edge_licenses': edges,
            'all_edges_licensed': all(edges),
            'endpoint_licensed': portability.semantic(models[-1], models[0], current)['licensed'],
            'probe_loss_witness': collision, 'probe_factors': collision is None}


def specification(source, destination, left, right, probe):
    paths = []
    for p in (left, right):
        if set(p) != {'middle', 'maps'}:
            raise ValueError('invalid path schema')
        paths.append(path_info([source, *p['middle'], destination], p['maps'], probe))
    a, b = (p['composite'] for p in paths)
    # Differences of pushforward coordinates, followed by target expectation.
    rows = [[int(x == j) - int(y == j) for x, y in zip(a, b)] for j in range(len(destination['target']))]
    t = tuple(map(fiber.rational, destination['target']))
    rows.append([str(t[x] - t[y]) for x, y in zip(a, b)])
    return paths, rows


def agreement(certs):
    empty = [c['status'] == 'inconsistent' for c in certs]
    if any(empty):
        if not all(empty):
            raise ValueError('inconsistent source feasibility results')
        return 'empty_source', 'empty_source'
    zero = [fiber.rational(c['lower']['value']) == fiber.rational(c['upper']['value']) == 0 for c in certs]
    return ('equal' if all(zero[:-1]) else 'different', 'equal' if zero[-1] else 'different')


def analyze(source, destination, left, right, probe):
    args = [source, destination, left, right, probe]
    paths, rows = specification(*args)
    certs = [fiber.analyze(row, source['observations']) for row in rows]
    distribution, target = agreement(certs)
    return {'contract_sha256': digest(args), 'paths': paths,
            'pointwise_equal': paths[0]['composite'] == paths[1]['composite'],
            'distribution_agreement': distribution, 'target_agreement': target, 'difference_certificates': certs}


def check(source, destination, left, right, probe, result):
    try:
        args = [source, destination, left, right, probe]
        paths, rows = specification(*args)
        if (set(result) != {'contract_sha256', 'paths', 'pointwise_equal', 'distribution_agreement',
                           'target_agreement', 'difference_certificates'}
                or result['contract_sha256'] != digest(args) or canonical(result['paths']) != canonical(paths)
                or result['pointwise_equal'] is not (paths[0]['composite'] == paths[1]['composite'])):
            return False
        certs = result['difference_certificates']
        if len(certs) != len(rows) or not all(fiber.check_certificate(r, source['observations'], c) for r, c in zip(rows, certs)):
            return False
        return agreement(certs) == (result['distribution_agreement'], result['target_agreement'])
    except (ValueError, TypeError, KeyError, IndexError, AttributeError, ZeroDivisionError):
        return False


def fixtures():
    def model(t, *obs):
        return {'target': t, 'observations': list(obs)}
    def path(m, *maps):
        return {'middle': m, 'maps': list(maps)}
    s, d = model([0, 0, 1, 1]), model([0, 1])
    a, b = path([d], [0, 0, 1, 1], [0, 1]), path([model([1, 0])], [1, 1, 0, 0], [1, 0])
    t = model([0, 0, 1])
    l, r = path([t], [0, 1, 2, 2], [0, 1, 2]), path([], [1, 0, 2, 2])
    ident = path([], [0, 1])
    return [
        ('commuting_loss', s, d, a, b, [0, 1, 0, 1]),
        ('same_target_different_world', s, t, l, r, [0, 1, 0, 1]),
        ('fiber_equal', model([0, 0, 1, 1], [[1, -1, 0, 0], 0, 0]), t, l, r, [0, 1, 0, 1]),
        ('intermediate_mismatch', d, d, path([model([1, 0])], [0, 1], [0, 1]), ident, [0, 1]),
        ('target_mismatch', d, d, ident, path([], [1, 0]), [0, 1]),
        ('empty_source', model([0, 1], [[0, 0], 1, 1]), d, ident, path([], [1, 0]), [0, 1]),
        ('reversible', d, d, path([model([1, 0])], [1, 0], [1, 0]), ident, [0, 1]),
    ]


def report():
    cases = {name: {'contract': args, 'certificate': analyze(*args)} for name, *args in fixtures()}
    body = {'version': VERSION, 'evidence_level': 'finite_mathematical_fixture_only', 'cases': cases}
    return {**body, 'body_sha256': digest(body)}


def verify(value, expected_sha256=None):
    if set(value) != {'version', 'evidence_level', 'cases', 'body_sha256'}:
        raise ValueError('invalid report schema')
    body = {k: v for k, v in value.items() if k != 'body_sha256'}
    contracts = {name: args for name, *args in fixtures()}
    if (value['version'] != VERSION or value['evidence_level'] != 'finite_mathematical_fixture_only'
            or digest(body) != value['body_sha256'] or (expected_sha256 is not None and expected_sha256 != value['body_sha256'])
            or set(contracts) != set(value['cases'])):
        raise ValueError('report identity mismatch')
    for name, case in value['cases'].items():
        if (set(case) != {'contract', 'certificate'} or canonical(case['contract']) != canonical(contracts[name])
                or not check(*contracts[name], case['certificate'])):
            raise ValueError('invalid path certificate: ' + name)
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
        print('PASS: seven path consistency certificates verified')
    else:
        raw = json.dumps(report(), sort_keys=True, ensure_ascii=False, indent=2, allow_nan=False) + '\n'
        if a.output:
            with a.output.open('x', encoding='utf-8', newline='\n') as f:
                f.write(raw)
        else:
            print(raw, end='')


if __name__ == '__main__':
    main()
