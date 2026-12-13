"""P34: fixed finite phase comparison contracts and information-loss witnesses."""
import argparse
import json
from fractions import Fraction as F
from pathlib import Path
from . import phase, phase_spectrum as ps, fiber
from .experiment import canonical, digest

VERSION = '3.5.0'


def specification(c):
    if set(c) != {'left','right','target_rank'} or type(c['target_rank']) is not int or not 0 <= c['target_rank'] <= 4:
        raise ValueError('invalid comparison contract')
    k = c['target_rank']
    out = []
    for side in ('left','right'):
        s = c[side]
        if set(s) != {'vertices','edges','law','rows'}:
            raise ValueError('invalid graph contract')
        n = s['vertices']
        if type(n) is not int or not 1 <= n <= 16 or not isinstance(s['edges'],list) or len(s['edges']) > 24:
            raise ValueError('invalid graph size')
        cycles = phase.basis(n,tuple(map(tuple,s['edges'])))
        r = len(cycles)
        if not k <= r <= 4:
            raise ValueError('invalid quotient dimension')
        law = list(map(fiber.rational,s['law']))
        if len(law) != 1<<r or min(law)<0 or sum(law)!=1:
            raise ValueError('invalid quotient law')
        rows = s['rows']
        if not isinstance(rows,list) or len(rows)!=k or any(type(a) is not int or not 0<a<1<<r for a in rows):
            raise ValueError('invalid map rows')
        mapping = [sum(ps.parity(a & x)<<j for j,a in enumerate(rows)) for x in range(1<<r)]
        if len(set(mapping)) != 1<<k:
            raise ValueError('map must be surjective')
        out.append((cycles,law,mapping,rows))
    return out


def tv(p,q):
    return sum((abs(a-b) for a,b in zip(p,q)),F(0))/2


def push(law,mapping,k):
    out = [F(0)]*(1<<k)
    for x,y in enumerate(mapping):
        out[y] += law[x]
    return out


def pull(rows,u):
    a = 0
    for j,row in enumerate(rows):
        if u>>j & 1:
            a ^= row
    return a


def describe(c,laws,maps,projected):
    a,b = c['left'],c['right']
    comparable = a['vertices']==b['vertices'] and a['edges']==b['edges'] and a['rows']==b['rows']
    loss = None
    if comparable:
        d = [x-y for x,y in zip(*laws)]
        fibers = [[i for i,z in enumerate(maps[0]) if z==j] for j in range(1<<c['target_rank'])]
        cancellation = [(sum(abs(d[i]) for i in f)-abs(sum(d[i] for i in f)))/2 for f in fibers]
        mixed = [j for j,f in enumerate(fibers) if any(d[i]>0 for i in f) and any(d[i]<0 for i in f)]
        gap = tv(*laws)-tv(*projected)
        if gap != sum(cancellation) or (gap==0) != (not mixed):
            raise ValueError('contraction identity failed')
        loss = {'source_tv':str(tv(*laws)),'loss':str(gap),'fiber_losses':list(map(str,cancellation)),'mixed_fibers':mixed}
    return {'comparison_tv':str(tv(*projected)), 'common_map_loss':loss}


def analyze(c):
    specs = specification(c)
    k = c['target_rank']
    laws,maps = [[s[i] for s in specs] for i in (1,2)]
    projected = [push(p,m,k) for p,m in zip(laws,maps)]
    result = {'contract_sha256':digest(c),'cycle_bases':[list(s[0]) for s in specs], 'maps':maps,
              'projected_laws':[list(map(str,p)) for p in projected], 'metrics':describe(c,laws,maps,projected)}
    if not check(c,result):
        raise ArithmeticError('invalid comparison certificate')
    return result


def check(c,result):
    """Independent character-pullback inversion, then exact fiber cancellation."""
    try:
        specs = specification(c)
        k = c['target_rank']
        if set(result) != {'contract_sha256','cycle_bases','maps','projected_laws','metrics'} or result['contract_sha256']!=digest(c):
            return False
        laws,maps = [[s[i] for s in specs] for i in (1,2)]
        if canonical(result['cycle_bases'])!=canonical([list(s[0]) for s in specs]) or canonical(result['maps'])!=canonical(maps):
            return False
        projected = []
        for _,law,_,rows in specs:
            coeff = [sum(v*(-1)**ps.parity(pull(rows,u)&x) for x,v in enumerate(law)) for u in range(1<<k)]
            projected.append([sum(v*(-1)**ps.parity(u&y) for u,v in enumerate(coeff))/(1<<k) for y in range(1<<k)])
        return (canonical(result['projected_laws'])==canonical([list(map(str,p)) for p in projected])
                and canonical(result['metrics'])==canonical(describe(c,laws,maps,projected)))
    except (ValueError,TypeError,KeyError,IndexError,AttributeError,ZeroDivisionError):
        return False


def fixtures():
    tri = (3,phase.TRIANGLE)
    square = (4,((0,1),(1,2),(2,3),(0,3)))
    bow = (5,phase.BOWTIE)
    two = (6,phase.TRIANGLE+((3,4),(3,5),(4,5)))
    def side(g,law,rows):
        return {'vertices':g[0],'edges':list(map(list,g[1])),'law':law,'rows':rows}
    def c(g,h,p,q,a,b):
        return {'left':side(g,p,a),'right':side(h,q,b),'target_rank':len(a)}
    even,odd = ['1/2',0,0,'1/2'],[0,'1/2','1/2',0]
    point = [0,1,0,0]
    return {'triangle_square_equal':c(tri,square,[0,1],[0,1],[1],[1]),
            'triangle_square_different':c(tri,square,[1,0],[0,1],[1],[1]),
            'identity_alignment':c(bow,two,point,point,[1,2],[1,2]),
            'swapped_alignment':c(bow,two,point,point,[1,2],[2,1]),
            'hidden_projection':c(bow,bow,even,odd,[1],[1]),
            'visible_projection':c(bow,bow,even,odd,[3],[3]),
            'cross_rank':c(bow,tri,even,[0,1],[3],[1]),
            'zero_quotient':c(bow,bow,even,odd,[],[])}


def report():
    body = {'version':VERSION,'evidence_level':'finite_mathematical_fixture_only',
            'cases':{k:{'contract':c,'certificate':analyze(c)} for k,c in fixtures().items()}}
    return {**body,'body_sha256':digest(body)}


def verify(value,expected_sha256=None):
    if not isinstance(value,dict) or set(value)!={'version','evidence_level','cases','body_sha256'}:
        raise ValueError('invalid report')
    body = {k:v for k,v in value.items() if k!='body_sha256'}
    f = fixtures()
    if (value['version']!=VERSION or value['evidence_level']!='finite_mathematical_fixture_only' or digest(body)!=value['body_sha256']
            or (expected_sha256 is not None and expected_sha256!=value['body_sha256']) or set(value['cases'])!=set(f)):
        raise ValueError('report identity mismatch')
    for k,v in value['cases'].items():
        if set(v)!={'contract','certificate'} or canonical(v['contract'])!=canonical(f[k]) or not check(f[k],v['certificate']):
            raise ValueError('invalid comparison certificate: '+k)
    return True


def main():
    p = argparse.ArgumentParser(description=__doc__)
    mode = p.add_mutually_exclusive_group()
    mode.add_argument('--output',type=Path)
    mode.add_argument('--verify',type=Path)
    a = p.parse_args()
    if a.verify:
        verify(json.loads(a.verify.read_text(encoding='utf-8')))
        print('PASS: eight finite comparison contracts verified')
    else:
        raw = json.dumps(report(),sort_keys=True,ensure_ascii=False,indent=2,allow_nan=False)+'\n'
        if a.output:
            with a.output.open('x',encoding='utf-8',newline='\n') as f:
                f.write(raw)
        else:
            print(raw,end='')


if __name__ == '__main__':
    main()
