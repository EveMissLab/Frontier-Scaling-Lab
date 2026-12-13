"""P27: fixed conjunctive implication certificates on finite identity worlds."""
import argparse
import itertools
import json
from pathlib import Path
from . import joint_claims as jc, identity_claims as q
from .experiment import canonical, digest

VERSION = '2.8.0'


def specification(c):
    if not isinstance(c, dict) or set(c) != {'signed', 'premises', 'conclusion'}:
        raise ValueError('invalid contract')
    names = jc.specification(c['signed'])
    p, y = c['premises'], c['conclusion']
    if (not isinstance(p, list) or not 2 <= len(p) <= 5
            or not all(isinstance(k, str) and k in names for k in p)
            or p != sorted(set(p)) or not isinstance(y, str) or y not in names
            or y in p or set(p + [y]) != set(names)):
        raise ValueError('invalid fixed premise/conclusion assignment')
    return p, y


def queries(p):
    # Only the given conjunction, singleton controls and one-deletion controls.
    return sorted({tuple(p), *((k,) for k in p),
                   *(tuple(k for k in p if k != j) for j in p)}, key=lambda s: (len(s), s))


def row(ids, support, counterexamples, n):
    status = ('empty_family' if not n else 'refuted' if counterexamples
              else 'supported' if support else 'vacuous')
    return {'ids': list(ids), 'support': sorted(support),
            'counterexamples': sorted(counterexamples), 'status': status}


def summarize(p, proof, rows):
    if not proof['groups']:
        return {'each_possible': None, 'pairwise_possible': None, 'joint_possible': None,
                'joint_status': 'empty_family', 'each_single_refuted': None}
    table = {tuple(s['ids']): s['world_indices'] for s in proof['subsets']}
    return {'each_possible': all(table[(k,)] for k in p),
            'pairwise_possible': all(table[s] for s in itertools.combinations(p, 2)),
            'joint_possible': bool(table[tuple(p)]), 'joint_status': rows[-1]['status'],
            'each_single_refuted': all(r['status'] == 'refuted' for r in rows if len(r['ids']) == 1)}


def derive(c, proof):
    p, y = specification(c)
    domains = {k: set(v) for k, v in proof['domains'].items()}
    rows = []
    for ids in queries(p):
        antecedent = set.intersection(*(domains[k] for k in ids))
        rows.append(row(ids, antecedent & domains[y], antecedent - domains[y], len(proof['groups'])))
    return {'queries': rows, 'summary': summarize(p, proof, rows)}


def analyze(c):
    specification(c)
    proof = jc.analyze(c['signed'])
    result = {'contract_sha256': digest(c), 'joint': proof, **derive(c, proof)}
    if not check(c, result):
        raise ArithmeticError('conjunctive certificate failed')
    return result


def check(c, result):
    """Re-evaluate specified predicates on every certified world, without solving."""
    try:
        p, y = specification(c)
        if (set(result) != {'contract_sha256', 'joint', 'queries', 'summary'}
                or result['contract_sha256'] != digest(c) or not jc.check(c['signed'], result['joint'])):
            return False
        proof = result['joint']
        worlds = sorted(proof['identity']['worlds'], key=lambda w: w['groups'])
        signed = c['signed']
        rows = []
        for ids in queries(p):
            yes, no = [], []
            for i, w in enumerate(worlds):
                if all(q.evaluate(signed['claims'][k], w) == signed['expected'][k] for k in ids):
                    (yes if q.evaluate(signed['claims'][y], w) == signed['expected'][y] else no).append(i)
            rows.append(row(ids, yes, no, len(worlds)))
        return canonical([result['queries'], result['summary']]) == canonical([rows, summarize(p, proof, rows)])
    except (ValueError, TypeError, KeyError, IndexError, AttributeError, ZeroDivisionError):
        return False


def fixtures():
    f = jc.fixtures()
    same = f['joint_witness']['claims']
    two, three = ({'kind': 'groups_at_least', 'k': k} for k in (2, 3))
    def c(base, claims, expected, premises, conclusion):
        return {'signed': {'identity': f[base]['identity'], 'claims': claims, 'expected': expected},
                'premises': sorted(premises), 'conclusion': conclusion}
    return {
        'joint_support': c('joint_witness', same, {'X': True, 'Y': True, 'Z': True}, ['X', 'Y'], 'Z'),
        'joint_counterexample': c('joint_witness', same, {'X': True, 'Y': True, 'Z': False}, ['X', 'Y'], 'Z'),
        'opposed_premises': c('complementary', {'X': same['X'], 'not_X': same['X'], 'three': three},
                             {'X': True, 'not_X': False, 'three': True}, ['X', 'not_X'], 'three'),
        'pairwise_trap': c('pairwise_trap', {**same, 'two': two},
                           {'X': True, 'Y': True, 'Z': False, 'two': True}, ['X', 'Y', 'Z'], 'two'),
        'redundant_control': c('joint_witness', {'X': same['X'], 'two': two, 'three': three},
                               {'X': False, 'two': True, 'three': True}, ['two', 'three'], 'X'),
        'joint_mixed': c('joint_witness', {'X': same['X'], 'two': two, 'three': three},
                         {'X': False, 'two': True, 'three': True}, ['X', 'two'], 'three'),
        'impossible_premise': c('impossible_literal', {'X': same['X'], 'two': two, 'three': three},
                                {'X': True, 'two': True, 'three': True}, ['X', 'three'], 'two'),
        'universal_control': c('universal', {'X': same['X'], 'two': two, 'three': three},
                               {'X': False, 'two': True, 'three': True}, ['X', 'two'], 'three'),
        'empty_family': c('empty_family', same, {'X': True, 'Y': True, 'Z': True}, ['X', 'Y'], 'Z'),
    }


def report():
    body = {'version': VERSION, 'evidence_level': 'finite_mathematical_fixture_only',
            'cases': {k: {'contract': c, 'certificate': analyze(c)} for k, c in fixtures().items()}}
    return {**body, 'body_sha256': digest(body)}


def verify(value, expected_sha256=None):
    if not isinstance(value, dict) or set(value) != {'version', 'evidence_level', 'cases', 'body_sha256'}:
        raise ValueError('invalid report')
    body = {k: v for k, v in value.items() if k != 'body_sha256'}
    expected = fixtures()
    if (value['version'] != VERSION or value['evidence_level'] != 'finite_mathematical_fixture_only'
            or digest(body) != value['body_sha256'] or (expected_sha256 is not None and value['body_sha256'] != expected_sha256)
            or set(value['cases']) != set(expected)):
        raise ValueError('report identity mismatch')
    for k, v in value['cases'].items():
        if set(v) != {'contract', 'certificate'} or canonical(v['contract']) != canonical(expected[k]) or not check(expected[k], v['certificate']):
            raise ValueError('invalid conjunctive certificate: ' + k)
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
        print('PASS: nine fixed conjunctive implication certificates verified')
    else:
        raw = json.dumps(report(), sort_keys=True, ensure_ascii=False, indent=2, allow_nan=False) + '\n'
        if a.output:
            with a.output.open('x', encoding='utf-8', newline='\n') as f:
                f.write(raw)
        else:
            print(raw, end='')


if __name__ == '__main__':
    main()
