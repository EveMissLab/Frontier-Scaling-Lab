"""P33: exact finite Walsh observation audit and hidden-direction witnesses."""
import argparse
import json
from fractions import Fraction as F
from pathlib import Path
from . import fiber, phase_spectrum as ps
from .experiment import canonical, digest

VERSION = '3.4.0'


def chi(a, x):
    return (-1)**ps.parity(a & x)


def span(rows):
    out = [0]
    for a in rows:
        out += [a ^ b for b in out]
    return out


def specification(c):
    if set(c) != {'rank','p','q','observed','projection'}:
        raise ValueError('invalid observation contract')
    r = c['rank']
    if type(r) is not int or not 0 <= r <= 4:
        raise ValueError('invalid finite rank')
    _, p, q, _ = ps.specification({'rank':r,'p':c['p'],'q':c['q'],'basis':[1<<j for j in range(r)]})
    n = len(p)
    obs, basis = c['observed'], c['projection']
    for seq in (obs,basis):
        if not isinstance(seq,list) or any(type(a) is not int or not 0 < a < n for a in seq) or len(set(seq)) != len(seq):
            raise ValueError('invalid characters')
    if obs != sorted(obs) or len(basis) > r:
        raise ValueError('invalid ordering or projection size')
    labels = span(basis)
    if len(set(labels)) != len(labels) or not set(labels) <= {0,*obs}:
        raise ValueError('projection requires independent rows and all joint characters')
    return p,q,obs,labels


def tv(p,q):
    return sum((abs(a-b) for a,b in zip(p,q)),F(0))/2


def witness(n,a):
    return {'character':a,'p':[str(F(1+chi(a,x),n)) for x in range(n)],
            'q':[str(F(1-chi(a,x),n)) for x in range(n)]}


def metrics(p,q,obs,projected,sp,sq):
    n = len(p)
    missing = sorted(set(range(1,n))-set(obs))
    peak = max((abs(sp[a]-sq[a])/2 for a in obs),default=F(0))
    lower = tv(*projected)
    distance = tv(p,q)
    if not 0 <= lower <= distance <= 1 or not 0 <= peak <= distance:
        raise ValueError('invalid TV bounds')
    return {'observation_rank':1+len(obs),'nullity':len(missing),'binary_span_rank':len(set(span(obs))).bit_length()-1,
            'missing':missing,'global_identification':not missing,
            'max_equal_observation_tv':'1' if missing else '0',
            'observed_peak_tv':str(peak),'projection_tv':str(lower),'certified_lower_tv':str(max(peak,lower)),
            'actual_fixture_tv':str(distance)}


def analyze(c):
    p,q,obs,labels = specification(c)
    sp,sq = ps.transform(p),ps.transform(q)
    projected = [ [v/len(labels) for v in ps.transform([s[a] for a in labels])] for s in (sp,sq)]
    m = metrics(p,q,obs,projected,sp,sq)
    result = {'contract_sha256':digest(c),'observations':[[a,str(sp[a]),str(sq[a])] for a in obs],
              'projected_laws':[list(map(str,v)) for v in projected], 'metrics':m,
              'hidden_witnesses':[witness(len(p),a) for a in m['missing']]}
    if not check(c,result):
        raise ArithmeticError('invalid spectral observation certificate')
    return result


def check(c,result):
    """Check orthogonality, direct marginals and every hidden-direction witness."""
    try:
        p,q,obs,labels = specification(c)
        n = len(p)
        if set(result) != {'contract_sha256','observations','projected_laws','metrics','hidden_witnesses'} or result['contract_sha256'] != digest(c):
            return False
        chars = [[chi(a,x) for x in range(n)] for a in range(n)]
        if any(sum(x*y for x,y in zip(a,b)) != n*int(i==j) for i,a in enumerate(chars) for j,b in enumerate(chars)):
            return False
        sp,sq = [[fiber.dot(row,v) for row in chars] for v in (p,q)]
        if canonical(result['observations']) != canonical([[a,str(sp[a]),str(sq[a])] for a in obs]):
            return False
        projected = [[F(0)]*len(labels) for _ in (p,q)]
        for x in range(n):
            y = sum(ps.parity(a & x)<<j for j,a in enumerate(c['projection']))
            for v,d in zip((p,q),projected):
                d[y] += v[x]
        if canonical(result['projected_laws']) != canonical([list(map(str,v)) for v in projected]):
            return False
        m = metrics(p,q,obs,projected,sp,sq)
        if canonical(result['metrics']) != canonical(m):
            return False
        ws = result['hidden_witnesses']
        if [w['character'] for w in ws] != m['missing']:
            return False
        for w in ws:
            if set(w) != {'character','p','q'}:
                return False
            a = w['character']
            u,v = [list(map(fiber.rational,w[k])) for k in ('p','q')]
            if len(u)!=n or len(v)!=n or min(u+v)<0 or sum(u)!=1 or sum(v)!=1 or tv(u,v)!=1:
                return False
            delta = [i-j for i,j in zip(u,v)]
            if any(fiber.dot(row,delta)!=2*int(b==a) for b,row in enumerate(chars)):
                return False
        return True
    except (ValueError,TypeError,KeyError,IndexError,AttributeError,ZeroDivisionError):
        return False


def fixtures():
    f = ps.fixtures()
    def c(r,p,q,obs,basis):
        return {'rank':r,'p':p,'q':q,'observed':obs,'projection':basis}
    hidden = f['hidden_triple']
    return {'coordinates_only':c(3,hidden['p'],hidden['q'],[1,2,4],[1]),
            'full_spectrum':c(3,hidden['p'],hidden['q'],list(range(1,8)),[1,2,4]),
            'no_observations':c(2,f['hidden_pair']['p'],f['hidden_pair']['q'],[],[]),
            'joint_projection':c(3,['1/8']*8,[0,0,0,'1/2',0,0,0,'1/2'],[1,2,3],[1,2]),
            'same_projection_hidden':c(3,['1/4']*4+[0]*4,[0]*7+[1],[1,2,3],[1,2]),
            'nonclosed_observations':c(2,f['uniform_point']['p'],f['uniform_point']['q'],[1,2],[1]),
            'rank_zero':c(0,[1],[1],[],[])}


def report():
    body = {'version':VERSION,'evidence_level':'finite_mathematical_fixture_only',
            'cases':{k:{'contract':c,'certificate':analyze(c)} for k,c in fixtures().items()}}
    return {**body,'body_sha256':digest(body)}


def verify(value,expected_sha256=None):
    if not isinstance(value,dict) or set(value) != {'version','evidence_level','cases','body_sha256'}:
        raise ValueError('invalid report')
    body = {k:v for k,v in value.items() if k!='body_sha256'}
    f = fixtures()
    if (value['version']!=VERSION or value['evidence_level']!='finite_mathematical_fixture_only'
            or digest(body)!=value['body_sha256'] or (expected_sha256 is not None and expected_sha256!=value['body_sha256']) or set(value['cases'])!=set(f)):
        raise ValueError('report identity mismatch')
    for k,v in value['cases'].items():
        if set(v)!={'contract','certificate'} or canonical(v['contract'])!=canonical(f[k]) or not check(f[k],v['certificate']):
            raise ValueError('invalid spectral observation certificate: '+k)
    return True


def main():
    p = argparse.ArgumentParser(description=__doc__)
    mode = p.add_mutually_exclusive_group()
    mode.add_argument('--output',type=Path)
    mode.add_argument('--verify',type=Path)
    a = p.parse_args()
    if a.verify:
        verify(json.loads(a.verify.read_text(encoding='utf-8')))
        print('PASS: seven finite spectral observation contracts verified')
    else:
        raw = json.dumps(report(),sort_keys=True,ensure_ascii=False,indent=2,allow_nan=False)+'\n'
        if a.output:
            with a.output.open('x',encoding='utf-8',newline='\n') as f:
                f.write(raw)
        else:
            print(raw,end='')


if __name__ == '__main__':
    main()
