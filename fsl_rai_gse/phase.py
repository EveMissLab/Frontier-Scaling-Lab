"""P04: finite Z2 phase graph observations; no AI training or control."""
import argparse
import json
from collections import Counter
from fractions import Fraction as F
from pathlib import Path
from .experiment import canonical, digest

VERSION = '0.5.0'
TRIANGLE = ((0, 1), (0, 2), (1, 2))
BOWTIE = TRIANGLE + ((0, 3), (0, 4), (3, 4))


def graph(n, edges):
    if type(n) is not int or n < 1:
        raise ValueError('invalid vertex count')
    edges = tuple(edges)
    if any(not isinstance(e, tuple) or len(e) != 2 or
           any(type(v) is not int for v in e) or not 0 <= e[0] < e[1] < n for e in edges):
        raise ValueError('invalid undirected edge')
    if len(set(edges)) != len(edges):
        raise ValueError('duplicate edge')
    return edges


def mask(x, bits):
    if type(x) is not int or not 0 <= x < (1 << bits):
        raise ValueError('invalid binary mask')
    return x


def basis(n, edges):
    """Fundamental cycles as edge masks in the supplied edge order."""
    edges = graph(n, edges)
    adj = [[] for _ in range(n)]
    cycles = []
    for i, (u, v) in enumerate(edges):
        stack, seen, path = [(u, 0)], {u}, None
        while stack:
            node, trace = stack.pop()
            if node == v:
                path = trace
                break
            for other, j in adj[node]:
                if other not in seen:
                    seen.add(other)
                    stack.append((other, trace | (1 << j)))
        if path is None:
            adj[u].append((v, i))
            adj[v].append((u, i))
        else:
            cycles.append(path | (1 << i))
    return tuple(cycles)


def signature(n, edges, phase):
    edges = graph(n, edges)
    mask(phase, len(edges))
    return tuple((phase & c).bit_count() % 2 for c in basis(n, edges))


def gauge(n, edges, phase, vertex_phase):
    edges = graph(n, edges)
    mask(phase, len(edges))
    mask(vertex_phase, n)
    for i, (u, v) in enumerate(edges):
        phase ^= (((vertex_phase >> u) ^ (vertex_phase >> v)) & 1) << i
    return phase


def project(phase, indices):
    return tuple((phase >> i) & 1 for i in indices)


def law(states, observe):
    counts = Counter(observe(s) for s in states)
    total = sum(counts.values())
    if not total:
        raise ValueError('empty ensemble')
    return {k: F(v, total) for k, v in counts.items()}


def tv(p, q):
    if any(v < 0 for v in list(p.values()) + list(q.values())) or sum(p.values()) != 1 or sum(q.values()) != 1:
        raise ValueError('invalid probability law')
    return sum((abs(p.get(k, 0) - q.get(k, 0)) for k in p.keys() | q.keys()), F(0)) / 2


def compare(p, q, observe):
    return str(tv(law(p, observe), law(q, observe)))


def report():
    tri = {k: [p for p in range(8) if signature(3, TRIANGLE, p) == (k,)] for k in (0, 1)}
    pair = {k: [p for p in range(64) if (sum(signature(5, BOWTIE, p)) % 2) == k] for k in (0, 1)}
    p, q = tri[0], tri[1]
    a, b = pair[0], pair[1]
    body = {
        'version': VERSION, 'evidence_level': 'finite_mathematical_fixture_only',
        'triangle': {'states': [p, q], 'basis_masks': list(basis(3, TRIANGLE)),
                     'single_edge_tv': [compare(p, q, lambda s: project(s, (i,))) for i in range(3)],
                     'two_edge_tv': [compare(p, q, lambda s: project(s, ij)) for ij in ((0, 1), (0, 2), (1, 2))],
                     'cycle_tv': compare(p, q, lambda s: signature(3, TRIANGLE, s))},
        'two_cycles': {'states': [a, b], 'basis_masks': list(basis(5, BOWTIE)),
                       'single_cycle_tv': [compare(a, b, lambda s: (signature(5, BOWTIE, s)[i],)) for i in range(2)],
                       'single_edge_tv': [compare(a, b, lambda s: project(s, (i,))) for i in range(6)],
                       'joint_cycle_tv': compare(a, b, lambda s: signature(5, BOWTIE, s)),
                       'changed_basis_tv': compare(a, b, lambda s: (signature(5, BOWTIE, s)[0], sum(signature(5, BOWTIE, s)) % 2))},
        'tree': {'basis_masks': list(basis(3, ((0, 1), (1, 2)))),
                 'cycle_tv': compare([0], [3], lambda s: signature(3, ((0, 1), (1, 2)), s))},
        'gauge_checks': {'triangle': sum(signature(3, TRIANGLE, gauge(3, TRIANGLE, p, g)) == signature(3, TRIANGLE, p) for p in range(8) for g in range(8)),
                         'two_cycles': sum(signature(5, BOWTIE, gauge(5, BOWTIE, p, g)) == signature(5, BOWTIE, p) for p in range(64) for g in range(32))},
    }
    return {**body, 'body_sha256': digest(body)}


def verify(value):
    if canonical(value) != canonical(report()):
        raise ValueError('fixed phase report mismatch')
    return True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--output', type=Path)
    mode.add_argument('--verify', type=Path)
    args = parser.parse_args()
    if args.verify:
        verify(json.loads(args.verify.read_text(encoding='utf-8')))
        print('PASS: P04 finite phase fixtures replayed')
    else:
        raw = json.dumps(report(), sort_keys=True, ensure_ascii=False, indent=2, allow_nan=False) + '\n'
        if args.output:
            with args.output.open('x', encoding='utf-8', newline='\n') as f:
                f.write(raw)
        else:
            print(raw, end='')


if __name__ == '__main__':
    main()
