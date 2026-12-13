"""P31: curated document index and offline archive integrity audit, not proof checking."""
import argparse
import hashlib
import json
import re
from pathlib import Path
from . import stage_audit as stage
from .experiment import canonical, digest

VERSION = '3.2.0'
CATALOG = 'RAI_GSE_31_Theorem_Catalog_and_Evidence_Boundaries_v3.2_2026-12-14.md'


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def entries(text):
    if text.count('<!-- catalog:start -->') != 1 or text.count('<!-- catalog:end -->') != 1:
        raise ValueError('invalid catalog delimiters')
    lines = text.split('<!-- catalog:start -->')[1].split('<!-- catalog:end -->')[0].strip().splitlines()[2:]
    result = []
    for line in lines:
        cells = [x.strip() for x in line.strip().strip('|').split('|')]
        if len(cells) != 6 or not all(cells) or cells[1] not in ('D','F'):
            raise ValueError('invalid curated entry')
        sections = [int(x) for x in cells[2].split(',')]
        if sections != sorted(set(sections)) or min(sections) < 1:
            raise ValueError('invalid section list')
        result.append(dict(zip(('phase','kind','sections','premises','result','boundary'),
                               [cells[0],cells[1],sections,*cells[3:]])))
    if [r['phase'] for r in result] != [f'P{i:02}' for i in range(31)]:
        raise ValueError('incomplete phase index')
    return result


def index(root):
    folder = Path(root) / 'docs' / 'dcq_oriit'
    raw = (folder/CATALOG).read_bytes()
    result = entries(raw.decode('utf-8'))
    for entry in result:
        i = int(entry['phase'][1:])
        paths = sorted(folder.glob(f'RAI_GSE_{i:02}_*.md'))
        if len(paths) != 1:
            raise ValueError('missing or ambiguous source: '+entry['phase'])
        source = paths[0].read_bytes()
        sections = {int(x) for x in re.findall(r'^## (\d+)\.',source.decode('utf-8'),re.M)}
        if not set(entry['sections']) <= sections:
            raise ValueError('missing cited section')
        entry.update(source=paths[0].relative_to(root).as_posix(),source_sha256=sha(source),
                     report_mode='fixture_replay' if i<8 else 'direct_certificate' if i<30 else 'stage_replay')
    return {'catalog_sha256':sha(raw),'entries':result}


def report(root):
    root = Path(root)
    data = index(root)
    raw = (root/'validation/RAI_GSE_P30_full.json').read_bytes()
    prior = json.loads(raw)
    anchor = json.loads((root/'validation/RAI_GSE_P30_summary.json').read_bytes())
    if anchor['full_report_sha256'] != sha(raw) or anchor['body_sha256'] != prior['body_sha256']:
        raise ValueError('P30 archive anchor mismatch')
    stage.verify(prior,root)
    body = {'version':VERSION,'evidence_level':'curated_finite_mathematical_index',
            'proof_checker':False,'external_reproduction_verified':False,
            'p30_report_sha256':sha(raw),**data}
    return {**body,'body_sha256':digest(body)}


def verify(value,root,expected_sha256=None):
    if expected_sha256 is not None and value.get('body_sha256') != expected_sha256:
        raise ValueError('external anchor mismatch')
    if canonical(value) != canonical(report(root)):
        raise ValueError('catalog or archive mismatch')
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
        print('PASS: 31 curated source entries and P30 archive verified')
    else:
        raw = json.dumps(report(a.root),sort_keys=True,ensure_ascii=False,indent=2,allow_nan=False)+'\n'
        if a.output:
            with a.output.open('x',encoding='utf-8',newline='\n') as f:
                f.write(raw)
        else:
            print(raw,end='')


if __name__ == '__main__':
    main()
