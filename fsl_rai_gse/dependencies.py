"""P08: fixed finite evidence DAG; every reuse requires direct verification."""
import argparse
import copy
import json
from pathlib import Path
from .experiment import canonical, digest
from . import fiber, conflicts

VERSION = '0.9.0'
SOURCE_IDS = ('X', 'Y', 'Z', 'NOTE')
TARGET = [0, 1, 1, 0]
SPECS = (
    ('BXY', 'bounds', ('X', 'Y'), fiber.VERSION),
    ('BXYZ', 'bounds', ('X', 'Y', 'Z'), fiber.VERSION),
    ('CXYZ', 'conflicts', ('X', 'Y', 'Z'), conflicts.VERSION),
    ('LOWER_XY', 'lower_ge_half', ('BXY',), VERSION),
    ('LOWER_XYZ', 'lower_ge_half', ('BXYZ',), VERSION),
    ('NO_CONFLICT', 'no_conflict', ('CXYZ',), VERSION),
)
GOOD = {'verified_new', 'verified_same_binding', 'verified_rebound'}


def check_candidate(kind, deps, sources, candidates, cert):
    """Fixed checks only, no arbitrary execution or certificate generation."""
    try:
        if kind == 'bounds':
            return fiber.check_certificate(TARGET, [sources[d]['value'] for d in deps], cert)
        if kind == 'conflicts':
            return conflicts.check_conflicts(4, {d: sources[d]['value'] for d in deps}, cert)
        parent = candidates[deps[0]]
        if kind == 'lower_ge_half':
            return (cert == {'threshold': '1/2'} and parent['status'] in {'point', 'interval'}
                    and fiber.rational(parent['lower']['value']) >= fiber.rational('1/2'))
        if kind == 'no_conflict':
            return cert == {'claim': 'no_conflict'} and parent['cores'] == []
        return False
    except (TypeError, ValueError, KeyError, IndexError, AttributeError, ZeroDivisionError):
        return False


def replay(inputs):
    if not isinstance(inputs, list) or not 1 <= len(inputs) <= 12:
        raise ValueError('finite replay limit: 1..12 snapshots')
    prior_sources, prior_nodes, seen = {}, {}, set()
    result = []
    for i, item in enumerate(inputs):
        if not isinstance(item, dict) or set(item) != {'sources', 'candidates'}:
            raise ValueError('invalid snapshot')
        sources, candidates = item['sources'], item['candidates']
        if set(sources) != set(SOURCE_IDS) or set(candidates) != {s[0] for s in SPECS}:
            raise ValueError('incomplete dependency contract')
        bindings = {}
        for key in SOURCE_IDS:
            s = sources[key]
            if set(s) != {'revision', 'value'} or type(s['revision']) is not int or s['revision'] < 1:
                raise ValueError('invalid source revision')
            if key == 'NOTE':
                if not isinstance(s['value'], str):
                    raise ValueError('invalid note')
            else:
                fiber.contract(TARGET, [s['value']])
            if key in prior_sources:
                old = prior_sources[key]
                if s['revision'] < old['revision'] or (s['revision'] == old['revision'] and canonical(s) != canonical(old)):
                    raise ValueError('source revision rollback or mutation')
            bindings[key] = digest([key, s])
        nodes = {}
        for key, kind, deps, checker in SPECS:
            cert = candidates[key]
            candidate_hash = digest(cert)
            binding = digest([VERSION, key, kind, checker, TARGET, [[d, bindings[d]] for d in deps], candidate_hash])
            blocked = [d for d in deps if d in nodes and nodes[d]['status'] not in GOOD]
            if blocked:
                status = 'blocked'
            elif not check_candidate(kind, deps, sources, candidates, cert):
                status = 'invalid'
            elif key in prior_nodes and prior_nodes[key]['binding'] == binding and prior_nodes[key]['status'] in GOOD:
                status = 'verified_same_binding'
            elif (key, candidate_hash) in seen:
                status = 'verified_rebound'
            else:
                status = 'verified_new'
            if status in GOOD:
                seen.add((key, candidate_hash))
            bindings[key] = binding
            nodes[key] = {'status': status, 'binding': binding, 'candidate_sha256': candidate_hash, 'blocked_by': blocked}
        result.append({'version': i, 'prefix_sha256': digest(inputs[:i + 1]),
                       'sources': {k: bindings[k] for k in SOURCE_IDS}, 'nodes': nodes})
        prior_sources, prior_nodes = sources, nodes
    return result


def fixtures():
    x, y, z = [[0, 1, 0, 1], 0, 0], [[0, 0, 1, 1], 1, 1], [TARGET[:], 0, 1]
    base = {'sources': {k: {'revision': 1, 'value': v} for k, v in zip(SOURCE_IDS, (x, y, z, 'initial'))},
            'candidates': {'BXY': fiber.analyze(TARGET, [x, y]), 'BXYZ': fiber.analyze(TARGET, [x, y, z]),
                           'CXYZ': conflicts.analyze_conflicts(4, {'X': x, 'Y': y, 'Z': z}),
                           'LOWER_XY': {'threshold': '1/2'}, 'LOWER_XYZ': {'threshold': '1/2'},
                           'NO_CONFLICT': {'claim': 'no_conflict'}}}
    out = [base]
    def step():
        out.append(copy.deepcopy(out[-1]))
        return out[-1]
    step()['sources']['NOTE'] = {'revision': 2, 'value': 'unrelated note revision'}
    step()['sources']['X']['revision'] = 2
    step()['sources']['Z'] = {'revision': 2, 'value': [TARGET[:], '1/2', 1]}
    current = step()
    current['sources']['Z'] = {'revision': 3, 'value': [TARGET[:], 0, 0]}
    current = step()
    obs = {k: current['sources'][k]['value'] for k in ('X', 'Y', 'Z')}
    current['candidates']['BXYZ'] = fiber.analyze(TARGET, list(obs.values()))
    current['candidates']['CXYZ'] = conflicts.analyze_conflicts(4, obs)
    current = step()
    current['sources']['Z'] = {'revision': 4, 'value': z}
    current['candidates'] = copy.deepcopy(base['candidates'])
    return out


def report():
    inputs = fixtures()
    body = {'version': VERSION, 'evidence_level': 'finite_mathematical_fixture_only',
            'inputs': inputs, 'snapshots': replay(inputs)}
    return {**body, 'body_sha256': digest(body)}


def verify(value, expected_sha256=None):
    """Rebuild status/bindings using only supplied certificates, not generators."""
    if not isinstance(value, dict) or set(value) != {'version', 'evidence_level', 'inputs', 'snapshots', 'body_sha256'}:
        raise ValueError('invalid report schema')
    body = {k: v for k, v in value.items() if k != 'body_sha256'}
    if (value['version'] != VERSION or value['evidence_level'] != 'finite_mathematical_fixture_only'
            or value['body_sha256'] != digest(body) or (expected_sha256 is not None and value['body_sha256'] != expected_sha256)
            or canonical(value['snapshots']) != canonical(replay(value['inputs']))):
        raise ValueError('dependency history verification failed')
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
        print('PASS: dependency history verified by direct checks')
    else:
        raw = json.dumps(report(), sort_keys=True, ensure_ascii=False, indent=2, allow_nan=False) + '\n'
        if a.output:
            with a.output.open('x', encoding='utf-8', newline='\n') as f:
                f.write(raw)
        else:
            print(raw, end='')


if __name__ == '__main__':
    main()
