"""P32: exact finite Z2 phase-law spectra, invariants and counterexamples."""
import argparse
import json
from fractions import Fraction as F
from pathlib import Path
from . import fiber
from .experiment import canonical, digest

VERSION = '3.3.0'


def parity(x):
    return x.bit_count() % 2


def specification(c):
    if set(c) != {'rank','p','q','basis'}:
        raise ValueError('invalid phase-law contract')
    r = c['rank']
    if type(r) is not int or not 0 <= r <= 4:
        raise ValueError('invalid finite rank')
    n = 1 << r
    laws = []
    for k in ('p','q'):
        if not isinstance(c[k],list) or len(c[k]) != n:
            raise ValueError('invalid law length')
        p = list(map(fiber.rational,c[k]))
        if min(p)<0 or sum(p)!=1:
            raise ValueError('invalid probability law')
        laws.append(p)
    rows = c['basis']
    if not isinstance(rows,list) or len(rows)!=r or any(type(a) is not int or not 0<a<n for a in rows):
        raise ValueError('invalid basis rows')
    mapping = [sum(parity(a & x)<<j for j,a in enumerate(rows)) for x in range(n)]
    if len(set(mapping)) != n:
        raise ValueError('noninvertible basis')
    return r,*laws,mapping


def transform(delta):
    """Exact Walsh transform of a signed law difference."""
    out = list(delta)
    width = 1
    while width < len(out):
        for start in range(0,len(out),2*width):
            for j in range(start,start+width):
                a,b = out[j],out[j+width]
                out[j],out[j+width] = a+b,a-b
        width *= 2
    return out


def metrics(r,delta,spectrum):
    tv = sum(map(abs,delta),F(0))/2
    contrasts = [abs(v)/2 for v in spectrum[1:]]
    peak = max(contrasts,default=F(0))
    coordinate = max((abs(spectrum[1<<j])/2 for j in range(r)),default=F(0))
    upper = sum(contrasts,F(0))
    if not peak<=tv<=upper or spectrum[0]!=0:
        raise ValueError('invalid distance bound')
    return {'tv':str(tv),'max_parity_tv':str(peak),'coordinate_max_tv':str(coordinate),
            'sum_parity_tv':str(upper),'absolute_spectrum':sorted(map(str,contrasts),key=F)}


def analyze(c):
    r,p,q,m = specification(c)
    delta = [a-b for a,b in zip(p,q)]
    changed = [F(0)]*len(delta)
    for i,j in enumerate(m):
        changed[j] = delta[i]
    spectra = [transform(d) for d in (delta,changed)]
    result = {'contract_sha256':digest(c),'permutation':m,
              'spectra':[list(map(str,s)) for s in spectra],
              'metrics':[metrics(r,d,s) for d,s in zip((delta,changed),spectra)]}
    if not check(c,result):
        raise ArithmeticError('phase certificate failed')
    return result


def check(c,result):
    """Direct parity sums and inverse transform; no fast transform or generator."""
    try:
        r,p,q,m = specification(c)
        if set(result)!={'contract_sha256','permutation','spectra','metrics'} or result['contract_sha256']!=digest(c) or result['permutation']!=m:
            return False
        n = len(p)
        delta = [a-b for a,b in zip(p,q)]
        changed = [delta[m.index(i)] for i in range(n)]
        if len(result['spectra'])!=2 or len(result['metrics'])!=2:
            return False
        for d,s,reported in zip((delta,changed),result['spectra'],result['metrics']):
            if len(s)!=n:
                return False
            s = list(map(fiber.rational,s))
            if any(s[a]!=sum(((-1)**parity(a&x)*d[x] for x in range(n)),F(0)) for a in range(n)):
                return False
            if any(d[x]!=sum(((-1)**parity(a&x)*s[a] for a in range(n)),F(0))/n for x in range(n)):
                return False
            if canonical(reported)!=canonical(metrics(r,d,s)):
                return False
        a,b = result['metrics']
        return all(a[k]==b[k] for k in a if k!='coordinate_max_tv')
    except (ValueError,TypeError,KeyError,IndexError,AttributeError,ZeroDivisionError):
        return False


def fixtures():
    def c(r,p,q,b):
        return {'rank':r,'p':p,'q':q,'basis':b}
    def parity_law(r,k):
        return [str(F(int(parity(x)==k),1<<(r-1))) for x in range(1<<r)]
    uniform = ['1/4']*4
    return {'hidden_pair':c(2,parity_law(2,0),parity_law(2,1),[1,3]),
            'hidden_triple':c(3,parity_law(3,0),parity_law(3,1),[1,2,7]),
            'uniform_point':c(2,uniform,[0,0,0,1],[1,3]),
            'half_uniform':c(2,['1/2','1/2',0,0],uniform,[2,3]),
            'reversed_pair':c(2,parity_law(2,1),parity_law(2,0),[1,3]),
            'equal_laws':c(2,uniform,uniform,[2,3]),
            'tree_quotient':c(0,[1],[1],[])}


def report():
    body = {'version':VERSION,'evidence_level':'finite_mathematical_fixture_only',
            'cases':{k:{'contract':c,'certificate':analyze(c)} for k,c in fixtures().items()}}
    return {**body,'body_sha256':digest(body)}


def verify(value,expected_sha256=None):
    if not isinstance(value,dict) or set(value)!={'version','evidence_level','cases','body_sha256'}:
        raise ValueError('invalid report')
    body = {k:v for k,v in value.items() if k!='body_sha256'}
    f = fixtures()
    if (value['version']!=VERSION or value['evidence_level']!='finite_mathematical_fixture_only'
            or digest(body)!=value['body_sha256'] or (expected_sha256 is not None and expected_sha256!=value['body_sha256']) or set(value['cases'])!=set(f)):
        raise ValueError('report identity mismatch')
    for k,v in value['cases'].items():
        if set(v)!={'contract','certificate'} or canonical(v['contract'])!=canonical(f[k]) or not check(f[k],v['certificate']):
            raise ValueError('invalid phase certificate: '+k)
    return True


def main():
    p = argparse.ArgumentParser(description=__doc__)
    mode = p.add_mutually_exclusive_group()
    mode.add_argument('--output',type=Path)
    mode.add_argument('--verify',type=Path)
    a = p.parse_args()
    if a.verify:
        verify(json.loads(a.verify.read_text(encoding='utf-8')))
        print('PASS: seven finite phase spectra verified')
    else:
        raw = json.dumps(report(),sort_keys=True,ensure_ascii=False,indent=2,allow_nan=False)+'\n'
        if a.output:
            with a.output.open('x',encoding='utf-8',newline='\n') as f:
                f.write(raw)
        else:
            print(raw,end='')


if __name__ == '__main__':
    main()
