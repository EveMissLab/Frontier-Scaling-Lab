"""P03: exact, finite factorial contrast; fixed Boolean decoders, no training."""
import argparse
import itertools
import json
from fractions import Fraction as F
from pathlib import Path
from .experiment import canonical, digest

VERSION = '0.4.0'
FACTORS = 'CEAR'
TASKS = ('parity', 'copy')
CELLS = tuple(itertools.product((0, 1), repeat=4))
WORLD = tuple(itertools.product((0, 1), (0, 1), (0, 1), range(4)))


def observe(task, cell, world):
    if task not in TASKS or cell not in CELLS or world not in WORLD:
        raise ValueError('outside finite protocol')
    c, e, a, r = cell
    u, v, distractor, noise = world
    x = u ^ int(e == 1 and noise == 0)
    z = (v if r else distractor) if a else 0
    y = u ^ v if task == 'parity' else u
    prediction = x ^ z if c else x
    return x, z, y, prediction


def table(task):
    return {cell: F(sum(y == p for _, _, y, p in
                        (observe(task, cell, w) for w in WORLD)), len(WORLD))
            for cell in CELLS}


def contrast(scores, subset):
    # Average mixed finite difference over all other factors; not ANOVA coefficient.
    if not subset or len(set(subset)) != len(subset) or any(i not in range(4) for i in subset):
        raise ValueError('invalid factor subset')
    return sum(((-1) ** sum(1 - cell[i] for i in subset) * scores[cell]
                for cell in CELLS), F(0)) / (2 ** (4 - len(subset)))


def report():
    results = {}
    for task in TASKS:
        scores = table(task)
        results[task] = {
            'cells': [{'levels': ''.join(map(str, cell)), 'correct': int(scores[cell] * len(WORLD)),
                       'total': len(WORLD), 'accuracy': str(scores[cell])} for cell in CELLS],
            'contrasts': {''.join(FACTORS[i] for i in s): str(contrast(scores, s))
                          for k in range(1, 5) for s in itertools.combinations(range(4), k)},
            'conditional_clean_aligned_carrier_gain': str(scores[1, 0, 1, 1] - scores[0, 0, 1, 1]),
            'conditional_noisy_aligned_carrier_gain': str(scores[1, 1, 1, 1] - scores[0, 1, 1, 1]),
            'conditional_clean_relation_gain': str(scores[1, 0, 1, 1] - scores[1, 0, 1, 0]),
        }
    body = {'version': VERSION, 'evidence_level': 'synthetic_fixture_only',
            'factor_order': FACTORS, 'worlds_per_cell': len(WORLD),
            'factor_levels': {'C': ['copy decoder', 'parity decoder'], 'E': ['clean', '1/4 flip first bit'],
                              'A': ['second input masked', 'second input visible'],
                              'R': ['independent distractor', 'case-aligned second bit']},
            'results': results}
    return {**body, 'body_sha256': digest(body)}


def verify(value):
    if canonical(value) != canonical(report()):
        raise ValueError('fixed protocol replay mismatch')
    return True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--output', type=Path)
    mode.add_argument('--verify', type=Path)
    args = parser.parse_args()
    if args.verify:
        verify(json.loads(args.verify.read_text(encoding='utf-8')))
        print('PASS: 32 cells replayed')
    else:
        raw = json.dumps(report(), ensure_ascii=False, sort_keys=True, indent=2, allow_nan=False) + '\n'
        if args.output:
            with args.output.open('x', encoding='utf-8', newline='\n') as f:
                f.write(raw)
        else:
            print(raw, end='')


if __name__ == '__main__':
    main()
