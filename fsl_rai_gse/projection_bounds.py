"""P35: sharp finite TV bounds for two fixed pushforward laws."""
import argparse
import json
from fractions import Fraction as F
from pathlib import Path
from .fiber import rational
from .experiment import canonical, digest

VERSION = '3.6.0'


def law(values, size):
    if not isinstance(values,list) or len(values)!=size:
        raise ValueError('invalid law dimension')
    p = list(map(rational,values))
    if any(x<0 for x in p) or sum(p)!=1:
        raise ValueError('invalid probability law')
    return p


def specification(c):
    if set(c)!={'mapping','a','b'}:
        raise ValueError('invalid projection contract')
    m = c['mapping']
    if not isinstance(m,list) or not 1<=len(m)<=16 or any(type(j) is not int or not 0<=j<len(m) for j in m):
        raise ValueError('invalid finite mapping')
    k = max(m)+1
    if set(m)!=set(range(k)):
        raise ValueError('mapping must be surjective onto consecutive labels')
    return m,law(c['a'],k),law(c['b'],k)


def tv(p,q):
    return sum((abs(x-y) for x,y in zip(p,q)),F(0))/2


def push(m,p,k):
    return [sum((p[i] for i,j in enumerate(m) if j==z),F(0)) for z in range(k)]


def bounds(m,a,b):
    counts = [m.count(z) for z in range(len(a))]
    shared = [min(x,y) for x,y in zip(a,b)]
    forced = sum((v for v,n in zip(shared,counts) if n==1),F(0))
    return {'fiber_sizes':counts,'lower':str(tv(a,b)),'upper':str(1-forced),
            'forced_overlap':str(forced),'width':str(sum((v for v,n in zip(shared,counts) if n>1),F(0)))}


def witness(m,a,b,upper):
    p,q = [F(0)]*len(m),[F(0)]*len(m)
    for z,(x,y) in enumerate(zip(a,b)):
        ids = [i for i,j in enumerate(m) if j==z]
        p[ids[0]] = x
        q[ids[-1] if upper else ids[0]] = y
    return {'p':list(map(str,p)),'q':list(map(str,q))}


def analyze(c):
    m,a,b = specification(c)
    result = {'contract_sha256':digest(c),'bounds':bounds(m,a,b),
              'lower_witness':witness(m,a,b,False),'upper_witness':witness(m,a,b,True)}
    if not check(c,result):
        raise ArithmeticError('invalid projection bounds')
    return result


def check(c,result):
    """Direct overlap bounds and attained endpoints, without generating witnesses."""
    try:
        m,a,b = specification(c)
        if set(result)!={'contract_sha256','bounds','lower_witness','upper_witness'} or result['contract_sha256']!=digest(c):
            return False
        k = len(a)
        sizes = [sum(j==z for j in m) for z in range(k)]
        overlap = sum((min(x,y) for x,y in zip(a,b)),F(0))
        forced = sum((min(a[z],b[z]) for z in range(k) if sizes[z]==1),F(0))
        expected = {'fiber_sizes':sizes,'lower':str(1-overlap),'upper':str(1-forced),
                    'forced_overlap':str(forced),'width':str(overlap-forced)}
        if canonical(result['bounds'])!=canonical(expected):
            return False
        for side in ('lower','upper'):
            w = result[side+'_witness']
            if set(w)!={'p','q'}:
                return False
            p,q = law(w['p'],len(m)),law(w['q'],len(m))
            if push(m,p,k)!=a or push(m,q,k)!=b or tv(p,q)!=rational(expected[side]):
                return False
        return True
    except (ValueError,TypeError,KeyError,IndexError,AttributeError,ZeroDivisionError):
        return False


def fixtures():
    def c(m,a,b):
        return {'mapping':m,'a':a,'b':b}
    half = ['1/2','1/2']
    return {
        'same_projection':c([0,1,0,1],half,half),
        'partial_overlap':c([0,1,0,1],['3/4','1/4'],['1/4','3/4']),
        'disjoint_projection':c([0,1,0,1],[1,0],[0,1]),
        'bijective':c([0,1],['3/4','1/4'],['1/4','3/4']),
        'mixed_fibers':c([0,0,1],['1/4','3/4'],half),
        'singleton_forced':c([0,0,1],[0,1],[0,1]),
        'collapsed':c([0,0,0,0],[1],[1]),
        'rank_zero':c([0],[1],[1]),
        'p33_projection':c([0,1,2,3]*2,['1/4']*4,[0,0,0,1]),
    }


def report():
    body = {'version':VERSION,'evidence_level':'finite_mathematical_fixture_only',
            'cases':{k:{'contract':c,'certificate':analyze(c)} for k,c in fixtures().items()}}
    return {**body,'body_sha256':digest(body)}


def verify(value,expected_sha256=None):
    if not isinstance(value,dict) or set(value)!={'version','evidence_level','cases','body_sha256'}:
        raise ValueError('invalid report')
    body = {k:v for k,v in value.items() if k!='body_sha256'}
    f = fixtures()
    if value['version']!=VERSION or value['evidence_level']!='finite_mathematical_fixture_only' or digest(body)!=value['body_sha256'] or (expected_sha256 is not None and expected_sha256!=value['body_sha256']) or set(value['cases'])!=set(f):
        raise ValueError('report identity mismatch')
    for k,v in value['cases'].items():
        if set(v)!={'contract','certificate'} or canonical(v['contract'])!=canonical(f[k]) or not check(f[k],v['certificate']):
            raise ValueError('invalid projection certificate: '+k)
    return True


def main():
    p = argparse.ArgumentParser(description=__doc__)
    mode = p.add_mutually_exclusive_group()
    mode.add_argument('--output',type=Path)
    mode.add_argument('--verify',type=Path)
    a = p.parse_args()
    if a.verify:
        verify(json.loads(a.verify.read_text(encoding='utf-8')))
        print('PASS: nine fixed projection contracts verified')
    else:
        raw = json.dumps(report(),sort_keys=True,ensure_ascii=False,indent=2,allow_nan=False)+'\n'
        if a.output:
            with a.output.open('x',encoding='utf-8',newline='\n') as f:
                f.write(raw)
        else:
            print(raw,end='')


if __name__ == '__main__':
    main()
