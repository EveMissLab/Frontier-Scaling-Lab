"""P37: exact bounded arrangement replay for finite linear-observation TV."""
import argparse
import itertools
import json
import math
from fractions import Fraction as F
from pathlib import Path
from .fiber import rational, dot, solve_square
from .experiment import canonical, digest

VERSION = '3.8.0'
MAX_BASES = 20000


def affine(n, equalities):
    """RREF: p = origin + matrix * free coordinates, or inconsistent."""
    a = [list(row) + [b] for row, b in equalities]
    pivots = []
    for j in range(n):
        k = len(pivots)
        i = next((i for i in range(k, len(a)) if a[i][j]), None)
        if i is None:
            continue
        a[k], a[i] = a[i], a[k]
        z = a[k][j]
        a[k] = [x / z for x in a[k]]
        for i in range(len(a)):
            if i != k:
                z = a[i][j]
                a[i] = [x - z*y for x, y in zip(a[i], a[k])]
        pivots.append(j)
    if any(not any(row[:-1]) and row[-1] for row in a):
        return None
    free = [j for j in range(n) if j not in pivots]
    origin = [F(0)]*n
    matrix = [[F(int(i == j)) for j in free] for i in range(n)]
    for i, j in enumerate(pivots):
        origin[j] = a[i][-1]
        matrix[j] = [-a[i][k] for k in free]
    return origin, matrix, len(free)


def specification(c):
    if not isinstance(c, dict) or set(c) != {'n','p','q'} or type(c['n']) is not int or not 2 <= c['n'] <= 5:
        raise ValueError('invalid finite contract')
    n = c['n']
    out = []
    for side in ('p','q'):
        rows = c[side]
        if not isinstance(rows,list) or len(rows)>4:
            raise ValueError('at most four observations per law')
        obs = []
        for row,lo,hi in rows:
            row = list(map(rational,row))
            lo,hi = rational(lo),rational(hi)
            if len(row)!=n or lo>hi:
                raise ValueError('invalid observation')
            obs.append((row,lo,hi))
        out.append(obs)
    return n,*out


def reduce_law(n, obs):
    equalities = [([F(1)]*n,F(1))] + [(r,l) for r,l,u in obs if l==u]
    model = affine(n,equalities)
    if model is None:
        return None
    origin,matrix,d = model
    inequalities = [(tuple(-x for x in row),v) for row,v in zip(matrix,origin)]
    for row,l,u in obs:
        if l==u:
            continue
        v = dot(row,origin)
        g = tuple(dot(row,col) for col in zip(*matrix))
        inequalities.extend([(g,u-v),(tuple(-x for x in g),v-l)])
    return origin,matrix,d,inequalities


def recover(model,x):
    origin,matrix,_,_ = model
    return [v+dot(row,x) for v,row in zip(origin,matrix)]


def hyperplane(g,h):
    pivot = next((x for x in g if x),None)
    return None if pivot is None else (tuple(x/pivot for x in g),h/pivot)


def arrangement(c):
    n,po,qo = specification(c)
    p,q = reduce_law(n,po),reduce_law(n,qo)
    if p is None or q is None:
        return {'status':'inconsistent','reason':'equality_conflict','dimension':None,'bases':0,'candidates':0,'bounds':None,'witnesses':None}
    dp,dq = p[2],q[2]
    d = dp+dq
    if d>4:
        raise ValueError('combined affine dimension exceeds four')
    constraints = [(g+(F(0),)*dq,h) for g,h in p[3]] + [((F(0),)*dp+g,h) for g,h in q[3]]
    if any(not any(g) and h<0 for g,h in constraints):
        return {'status':'inconsistent','reason':'constant_conflict','dimension':d,'bases':0,'candidates':0,'bounds':None,'witnesses':None}
    planes = {z for g,h in constraints if (z:=hyperplane(g,h)) is not None}
    for i in range(n):
        g = tuple(p[1][i])+tuple(-v for v in q[1][i])
        z = hyperplane(g,q[0][i]-p[0][i])
        if z is not None:
            planes.add(z)
    planes = sorted(planes)
    count = math.comb(len(planes),d) if len(planes)>=d else 0
    if count>MAX_BASES:
        raise ValueError('finite arrangement budget exceeded')
    points = set()
    for subset in itertools.combinations(planes,d):
        x = solve_square([g for g,h in subset],[h for g,h in subset])
        if x is not None and all(dot(g,x)<=h for g,h in constraints):
            points.add(x)
    if not points:
        return {'status':'inconsistent','reason':'empty_polytope','dimension':d,'bases':count,'candidates':0,'bounds':None,'witnesses':None}
    def value(x):
        return sum((abs(a-b) for a,b in zip(recover(p,x[:dp]),recover(q,x[dp:]))),F(0))/2
    lo = min(points,key=lambda x:(value(x),x))
    hi = min(points,key=lambda x:(-value(x),x))
    a,b = value(lo),value(hi)
    def w(x):
        return {'p':list(map(str,recover(p,x[:dp]))),'q':list(map(str,recover(q,x[dp:])))}
    return {'status':'point' if a==b else 'interval','reason':None,'dimension':d,'bases':count,
            'candidates':len(points),'bounds':list(map(str,(a,b))),'witnesses':{'lower':w(lo),'upper':w(hi)}}


def check_witnesses(c,result):
    """Direct endpoint feasibility and distance; not a proof of sharpness alone."""
    n,p,q = specification(c)
    for side,expected in zip(('lower','upper'),result['bounds']):
        w = result['witnesses'][side]
        if set(w)!={'p','q'}:
            return False
        laws = []
        for key,obs in (('p',p),('q',q)):
            v = list(map(rational,w[key]))
            if len(v)!=n or min(v)<0 or sum(v)!=1 or any(not l<=dot(row,v)<=u for row,l,u in obs):
                return False
            laws.append(v)
        if sum(abs(a-b) for a,b in zip(*laws))/2!=rational(expected):
            return False
    return True


def analyze(c):
    result = arrangement(c)
    if result['bounds'] is not None and not check_witnesses(c,result):
        raise ArithmeticError('invalid endpoint witness')
    return {'contract_sha256':digest(c),**result}


def check(c,result):
    """Complete exact replay plus direct verification of endpoint witnesses."""
    try:
        expected = arrangement(c)
        return (set(result)==set(expected)|{'contract_sha256'} and result['contract_sha256']==digest(c)
                and canonical({k:result[k] for k in expected})==canonical(expected)
                and (result['bounds'] is None or check_witnesses(c,result)))
    except (ValueError,TypeError,KeyError,IndexError,AttributeError,ZeroDivisionError):
        return False


def fixtures():
    def c(n,p,q):
        return {'n':n,'p':p,'q':q}
    def eq(row,v):
        return [row,v,v]
    x,y = [1,1,0,0],[1,0,1,0]
    half = [eq(x,'1/2'),eq(y,'1/2')]
    biased = [eq(x,'9/10'),eq(y,'9/10')]
    fixed = [eq([1,0,0],'1/2'),eq([0,1,0],'1/3')]
    mean = [0,1,2]
    five = [eq([1,0,0,0,0],'1/2'),eq([0,1,0,0,0],'1/4'),eq([0,0,1,0,0],0)]
    return {
        'balanced':c(4,half,half),
        'biased':c(4,biased,biased),
        'parity_interval':c(4,half+[[[0,1,1,0],0,'1/4']],half+[[[0,1,1,0],'3/4',1]]),
        'unobserved':c(3,[],[]),
        'fixed_first':c(3,[eq([1,0,0],'1/2')],[eq([1,0,0],'1/2')]),
        'weighted_mean':c(3,[eq(mean,'1/2')],[eq(mean,'3/2')]),
        'interior_minimum':c(3,fixed,[eq(mean,1)]),
        'five_states':c(5,five,five),
        'interval_conflict':c(3,[[[1,0,0],'3/4',1],[[0,1,0],'3/4',1]],fixed),
        'equality_conflict':c(3,[eq(mean,0),eq(mean,1)],fixed),
        'zero_dimension':c(3,fixed,fixed),
    }


def report():
    body = {'version':VERSION,'evidence_level':'finite_mathematical_fixture_only',
            'verification':'complete_exact_arrangement_replay','cases':{k:{'contract':c,'certificate':analyze(c)} for k,c in fixtures().items()}}
    return {**body,'body_sha256':digest(body)}


def verify(value,expected_sha256=None):
    if not isinstance(value,dict) or set(value)!={'version','evidence_level','verification','cases','body_sha256'}:
        raise ValueError('invalid report')
    body = {k:v for k,v in value.items() if k!='body_sha256'}
    f = fixtures()
    if (value['version']!=VERSION or value['evidence_level']!='finite_mathematical_fixture_only'
            or value['verification']!='complete_exact_arrangement_replay' or digest(body)!=value['body_sha256']
            or (expected_sha256 is not None and value['body_sha256']!=expected_sha256) or set(value['cases'])!=set(f)):
        raise ValueError('report identity mismatch')
    for k,v in value['cases'].items():
        if set(v)!={'contract','certificate'} or canonical(v['contract'])!=canonical(f[k]) or not check(f[k],v['certificate']):
            raise ValueError('invalid arrangement report: '+k)
    return True


def main():
    p = argparse.ArgumentParser(description=__doc__)
    mode = p.add_mutually_exclusive_group()
    mode.add_argument('--output',type=Path)
    mode.add_argument('--verify',type=Path)
    a = p.parse_args()
    if a.verify:
        verify(json.loads(a.verify.read_text(encoding='utf-8')))
        print('PASS: eleven finite linear-observation TV contracts replayed')
    else:
        raw = json.dumps(report(),sort_keys=True,ensure_ascii=False,indent=2,allow_nan=False)+'\n'
        if a.output:
            with a.output.open('x',encoding='utf-8',newline='\n') as f:
                f.write(raw)
        else:
            print(raw,end='')


if __name__=='__main__':
    main()
