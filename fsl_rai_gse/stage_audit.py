"""P30: offline replay of archived finite reports and recorded premise transitions."""
import argparse
import hashlib
import importlib
import json
import tempfile
from contextlib import closing
from pathlib import Path
from . import experiment, ledger
from .experiment import canonical, digest

VERSION = '3.1.0'
MODULES = ('experiment ledger uncertainty factorial phase identifiability fiber conflicts '
           'dependencies portability path_consistency compression robustness joint_error model_family '
           'conditioning revision exclusion layered provenance source_identity identity_history '
           'identity_claims claim_history joint_claims claim_relations relation_history '
           'conjunctive_claims premise_audit premise_history').split()


def require(ok, message):
    if not ok:
        raise ValueError(message)


def archive(root, i):
    name = f'RAI_GSE_P{i:02}'
    folder = Path(root) / 'validation'
    path = folder / (name + ('_full.json' if i >= 10 and i != 28 else '.json'))
    raw = path.read_bytes()
    value = json.loads(raw)
    sha = hashlib.sha256(raw).hexdigest()
    summary = None
    if i in (2, 3) or i >= 6:
        summary = json.loads((folder / (name + '_summary.json')).read_text(encoding='utf-8'))
        require(summary['full_report_sha256'] == sha, name + ': archive hash mismatch')
        if i != 2:
            require(summary['body_sha256'] == value['body_sha256'], name + ': body anchor mismatch')
    module = importlib.import_module('.' + MODULES[i], __package__)
    if i == 0:
        expected = {'version':experiment.VERSION,'checks':11,'evidence_level':'synthetic_fixture_only','records':experiment.make_records()}
        ok = experiment.verify(value['records']) and canonical(value) == canonical(expected)
    elif i == 1:
        with tempfile.TemporaryDirectory() as td, closing(ledger.Ledger(Path(td)/'ledger.db',create=True)) as db:
            ok = canonical(ledger.demo(db,folder/'RAI_GSE_P00.json')) == canonical(value)
    else:
        ok = (module.verify_report if i == 2 else module.verify)(value)
    require(ok is True, name + ': report verification failed')
    return {'phase':f'P{i:02}','module':MODULES[i],'report':path.name,'sha256':sha,
            'mode':'fixture_replay' if i < 8 else 'direct_certificate',
            'summary_bound':summary is not None}, value


def difference(old, new):
    """Explain changes only when both archived full antecedents are supported."""
    a, b = old['summary'], new['summary']
    result = {'before':a['full_status'],'after':b['full_status'],'entered':None,'exited':None}
    if a['full_status'] != 'supported' or b['full_status'] != 'supported':
        return result
    def explain(src, dst):
        previous = {tuple(s) for s in src['summary']['minimal_supported_sets']}
        current = {tuple(s) for s in dst['summary']['minimal_supported_sets']}
        rows = {tuple(r['ids']):r for r in src['subsets']}
        records = []
        for s in sorted(current-previous,key=lambda x:(len(x),x)):
            row = rows[s]
            smaller = sorted((list(t) for t in previous if set(t)<set(s)),key=lambda x:(len(x),x))
            if row['status'] == 'refuted':
                require(bool(row['counterexamples']), 'missing historical counterexample')
                require(not smaller, 'refuted subset contains a sufficient subset')
                reason = 'counterexamples'
            else:
                require(row['status']=='supported' and bool(smaller), 'missing minimality witness')
                reason = 'nonminimal'
            records.append({'ids':list(s),'other_version_reason':reason,
                            'counterexamples':row['counterexamples'],'smaller_sets':smaller})
        return records
    return {**result,'entered':explain(old,new),'exited':explain(new,old)}


def transitions(p29):
    out = {}
    for k,v in sorted(p29['cases'].items()):
        s = v['certificate']['snapshots']
        out[k] = [{'from':a['version'],'to':b['version'],**difference(a,b)} for a,b in zip(s,s[1:])]
    return out


def report(root):
    rows = []
    for i in range(len(MODULES)):
        entry, value = archive(root,i)
        rows.append(entry)
    body = {'version':VERSION,'evidence_level':'finite_mathematical_fixture_only',
            'archives':rows,'premise_transitions':transitions(value)}
    return {**body,'body_sha256':digest(body)}


def verify(value, root, expected_sha256=None):
    require(expected_sha256 is None or value['body_sha256']==expected_sha256, 'external anchor mismatch')
    require(canonical(value)==canonical(report(root)), 'stage audit mismatch')
    return True


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--root',type=Path,default=Path('.'))
    mode = p.add_mutually_exclusive_group()
    mode.add_argument('--output',type=Path)
    mode.add_argument('--verify',type=Path)
    a = p.parse_args()
    if a.verify:
        verify(json.loads(a.verify.read_text(encoding='utf-8')),a.root)
        print('PASS: 30 archived reports and recorded premise transitions')
    else:
        raw = json.dumps(report(a.root),sort_keys=True,ensure_ascii=False,indent=2,allow_nan=False)+'\n'
        if a.output:
            with a.output.open('x',encoding='utf-8',newline='\n') as f:
                f.write(raw)
        else:
            print(raw,end='')


if __name__ == '__main__':
    main()
