"""P36: sharp TV intervals for fixed binary marginals and optional parity bounds."""
import argparse
import json
from fractions import Fraction as F
from pathlib import Path
from .fiber import rational
from .experiment import canonical, digest

VERSION = '3.7.0'


def specification(c):
    if set(c) != {'p', 'q'}:
        raise ValueError('invalid contract')
    out = []
    for k in ('p', 'q'):
        v = c[k]
        if set(v) != {'a', 'b', 'parity'}:
            raise ValueError('invalid marginal contract')
        a, b = rational(v['a']), rational(v['b'])
        e = v['parity']
        if not isinstance(e, list) or len(e) != 2:
            raise ValueError('invalid parity bounds')
        l, u = map(rational, e)
        if not (0 <= a <= 1 and 0 <= b <= 1 and 0 <= l <= u <= 1):
            raise ValueError('probability outside [0,1]')
        lo = max(F(0), a+b-1, (a+b-u)/2)
        hi = min(a, b, (a+b-l)/2)
        out.append((a,b,lo,hi))
    return out


def law(a,b,x):
    return [x,a-x,b-x,1-a-b+x]


def distance(d,A,B):
    return sum((abs(d-r) for r in (0,A,B,A+B)),F(0))/2


def witness(p,q,d):
    a,b,l,u = p
    c,e,L,U = q
    x = max(l,L+d)
    y = x-d
    if not l <= x <= u or not L <= y <= U:
        raise ValueError('unattainable difference')
    return {'p':list(map(str,law(a,b,x))), 'q':list(map(str,law(c,e,y)))}


def analyze(c):
    p,q = specification(c)
    a,b,l,u = p
    e,f,L,U = q
    result = {'contract_sha256':digest(c), 'parameter_intervals':[[str(l),str(u)],[str(L),str(U)]]}
    if l>u or L>U:
        result.update(status='inconsistent', difference_interval=None, bounds=None, witnesses=None)
    else:
        A,B = a-e,b-f
        low,high = l-U,u-L
        roots = sorted([F(0),A,B,A+B])
        dmin = max(low,min(high,roots[1]))
        dmax = max((low,high),key=lambda d:(distance(d,A,B),-d))
        lo,hi = distance(dmin,A,B),distance(dmax,A,B)
        result.update(status='point' if lo==hi else 'interval',difference_interval=list(map(str,(low,high))),
                      bounds=list(map(str,(lo,hi))),witnesses={k:witness(p,q,d) for k,d in [('lower',dmin),('upper',dmax)]})
    if not check(c,result):
        raise ArithmeticError('invalid joint projection certificate')
    return result


def check(c,result):
    """Recompute finite breakpoints; verify both attained endpoints directly."""
    try:
        p,q = specification(c)
        a,b,l,u = p
        e,f,L,U = q
        if set(result)!={'contract_sha256','parameter_intervals','status','difference_interval','bounds','witnesses'} or result['contract_sha256']!=digest(c):
            return False
        if result['parameter_intervals']!=[[str(l),str(u)],[str(L),str(U)]]:
            return False
        if l>u or L>U:
            return result['status']=='inconsistent' and all(result[k] is None for k in ('difference_interval','bounds','witnesses'))
        low,high = l-U,u-L
        A,B = a-e,b-f
        if result['difference_interval']!=list(map(str,(low,high))):
            return False
        points = {low,high}|{r for r in (F(0),A,B,A+B) if low<=r<=high}
        def direct(d):
            return sum(map(abs,(d,A-d,B-d,d-A-B)),F(0))/2
        lo,hi = min(map(direct,points)),max(map(direct,points))
        if result['bounds']!=list(map(str,(lo,hi))) or result['status']!=('point' if lo==hi else 'interval') or set(result['witnesses'])!={'lower','upper'}:
            return False
        for side,value in [('lower',lo),('upper',hi)]:
            w = result['witnesses'][side]
            if set(w)!={'p','q'}:
                return False
            laws = []
            for k in ('p','q'):
                v = list(map(rational,w[k]))
                spec = c[k]
                if len(v)!=4 or min(v)<0 or sum(v)!=1 or v[0]+v[1]!=rational(spec['a']) or v[0]+v[2]!=rational(spec['b']):
                    return False
                if not rational(spec['parity'][0])<=v[1]+v[2]<=rational(spec['parity'][1]):
                    return False
                laws.append(v)
            if sum((abs(x-y) for x,y in zip(*laws)),F(0))/2!=value:
                return False
        return True
    except (ValueError,TypeError,KeyError,IndexError,AttributeError,ZeroDivisionError):
        return False


def fixtures():
    def s(a,b,parity=(0,1)):
        return {'a':a,'b':b,'parity':list(parity)}
    def c(p,q):
        return {'p':p,'q':q}
    balanced=s('1/2','1/2')
    biased=s('9/10','9/10')
    return {'balanced':c(balanced,balanced),'biased_equal':c(biased,biased),
            'different_bias':c(biased,s('4/5','4/5')),
            'opposite_bias':c(biased,s('1/10','1/10')),
            'parity_exact':c(s('1/2','1/2',(0,0)),s('1/2','1/2',(1,1))),
            'parity_interval':c(s('1/2','1/2',(0,'1/4')),s('1/2','1/2',('3/4',1))),
            'identical_parity':c(s('1/2','1/2',('1/2','1/2')),s('1/2','1/2',('1/2','1/2'))),
            'boundary':c(s(1,'1/2'),s(1,'1/4')),
            'incompatible_parity':c(s('9/10','9/10',('1/2',1)),balanced)}


def report():
    body={'version':VERSION,'evidence_level':'finite_mathematical_fixture_only',
          'cases':{k:{'contract':c,'certificate':analyze(c)} for k,c in fixtures().items()}}
    return {**body,'body_sha256':digest(body)}


def verify(value,expected_sha256=None):
    if not isinstance(value,dict) or set(value)!={'version','evidence_level','cases','body_sha256'}:
        raise ValueError('invalid report')
    body={k:v for k,v in value.items() if k!='body_sha256'}
    f=fixtures()
    if value['version']!=VERSION or value['evidence_level']!='finite_mathematical_fixture_only' or digest(body)!=value['body_sha256'] or (expected_sha256 is not None and expected_sha256!=value['body_sha256']) or set(value['cases'])!=set(f):
        raise ValueError('report identity mismatch')
    for k,v in value['cases'].items():
        if set(v)!={'contract','certificate'} or canonical(v['contract'])!=canonical(f[k]) or not check(f[k],v['certificate']):
            raise ValueError('invalid joint projection certificate: '+k)
    return True


def main():
    p=argparse.ArgumentParser(description=__doc__)
    mode=p.add_mutually_exclusive_group()
    mode.add_argument('--output',type=Path)
    mode.add_argument('--verify',type=Path)
    a=p.parse_args()
    if a.verify:
        verify(json.loads(a.verify.read_text(encoding='utf-8')))
        print('PASS: nine fixed binary-marginal contracts')
    else:
        raw=json.dumps(report(),sort_keys=True,ensure_ascii=False,indent=2,allow_nan=False)+'\n'
        if a.output:
            with a.output.open('x',encoding='utf-8',newline='\n') as f:
                f.write(raw)
        else:
            print(raw,end='')


if __name__=='__main__':
    main()
