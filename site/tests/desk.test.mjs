import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,generateKeyPairSync,sign} from 'node:crypto';
import {mkdtempSync,writeFileSync,readFileSync,existsSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {Script} from 'node:vm';
import {deskModel} from '../src/lib/desk-model.mjs';
import {snapshot,prepare,translationChange} from '../src/lib/desk-source.mjs';
import {deskHtml} from '../src/lib/desk-render.mjs';
import {digest} from '../src/lib/news-registry.mjs';
import {proposals} from '../src/lib/editorial-review.mjs';
import {registry} from '../src/lib/translation-catalog.mjs';
import {appendDecision} from '../src/lib/review-governance.mjs';
import ledger from '../review/governance.json' with {type:'json'};
import policy from '../review/reviewers.json' with {type:'json'};

const data=snapshot(), model=deskModel(data), fresh=model.blank;
const zh=data.rows[0].slot,en=data.rows[1].slot;
const bytes=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
test('P5E reads four current excerpts in bilingual pairs without making decisions',()=>{
  assert.deepEqual(data.rows.map(r=>r.excerpt),proposals);
  assert.deepEqual(data.rows.map(r=>r.language),['zh-Hant','en','zh-Hant','en']);
  assert.equal(data.policy_sha256,digest(policy));
  assert.equal(data.ledger_sha256,digest(ledger));
  assert.equal(data.release_authorized,false);
  assert.equal(data.reviewers,0);
  assert.ok(data.rows.every(r=>r.status==='pending'&&r.unassigned.length&&r.upstream.length));
  assert.deepEqual(data,snapshot());
});
test('verified English r2 inserted one source statement and a blank line in each manuscript',()=>{
  assert.equal(data.changes.length,2);
  for(const [i,c] of data.changes.entries()){
    assert.deepEqual([c.from,c.to,c.line,c.added.length,c.removed.length],[1,2,3,2,0]);
    assert.ok(c.added[0].includes(proposals[i*2].source_sha256));
    assert.equal(c.added[1],'');
    assert.equal(c.new_sha256,proposals[2*i+1].source_sha256);
  }
});
test('do not compare an unrelated English revision',()=>{
  const r=registry.records.find(x=>x.id===proposals[1].id);
  assert.throws(()=>translationChange({...r,previous_revision:'rai-gse-06-en-r1'}));
});
test('draft round trip preserves Traditional Chinese notes and issue states',()=>{
  const draft=fresh();
  draft.items[0].note='測試用意見\n請核對 1/8 及 1/2。';
  draft.items[1].mark='escalate';
  draft.items[1].action='fidelity';
  assert.deepEqual(model.parse(model.serialize(draft)),draft);
  assert.deepEqual(model.parse(model.serialize(draft).replaceAll('\n','\r\n')),draft);
  assert.notEqual(fresh().items[0].note,draft.items[0].note);
});
test('batch changes only selected marks and leaves notes and individual decisions intact',()=>{
  const d=fresh();d.items[0].note='私下核對';d.items[0].action='changes';
  const after=model.mark(d,[zh,en],'follow');
  assert.deepEqual(after.items.map(i=>i.mark),['follow','follow','open','open']);
  assert.deepEqual(after.items[0],{...d.items[0],mark:'follow'});
  assert.equal(d.items[0].mark,'open');
  for(const ids of [[],[zh,zh],[zh,'ghost']])assert.throws(()=>model.mark(d,ids,'checked'));
  assert.throws(()=>model.mark(d,[zh],'recommend'));
});
for(const [name,mutate] of Object.entries({
  'unknown key':d=>d.approved=true,'invented signature':d=>d.items[0].signature='claim',
  'old batch':d=>d.batch_sha256=digest('stale'),'changed dossier':d=>d.dossier_sha256=digest('new'),
  'changed ledger':d=>d.ledger_sha256=digest('x'),'changed policy':d=>d.policy_sha256=digest('x'),
  'changed model':d=>d.snapshot_sha256=digest('x'),'wrong parent':d=>d.items[1].parent_binding_sha256=null,
  'changed revision':d=>d.items[0].revision++,'old binding':d=>d.items[0].binding_sha256=digest('y'),
  'old tip':d=>d.items[0].tip_sha256=digest('z'),'switched text':d=>d.items[0].excerpt_sha256=digest('x'),
  'duplicate slot':d=>d.items[0]=d.items[1],'omission':d=>d.items.pop(),'reorder':d=>d.items.reverse(),
  'wrong mark':d=>d.items[2].mark='approved','unknown action':d=>d.items[1].action='publish',
  'prototype action':d=>d.items[0].action='toString','Chinese fidelity':d=>d.items[0].action='fidelity',
  'long note':d=>d.items[0].note='a'.repeat(2001),'bidi':d=>d.items[0].note='x\u202e',
  'unpaired surrogate':d=>d.items[0].note='x\ud800','array note':d=>d.items[0].note=[],
  'injected key':d=>Object.defineProperty(d.items[2],'__proto__',{enumerable:true,value:{}}),
})){
  test('reject entire draft on '+name,()=>{
    const d=fresh();mutate(d);
    assert.throws(()=>model.parse(bytes(d).toString()));
  });
}
test('reject duplicate JSON names, overlarge files and malformed documents',()=>{
  const s=model.serialize(fresh());
  for(const text of [s.replace('"note": ""','"note": "a", "note": ""'),'null','[',' '.repeat(70000)+s])
    assert.throws(()=>model.parse(text));
});
test('HTML uses a pinned script, no external resources and text-only note display',()=>{
  const html=deskHtml(data);
  assert.equal(html,deskHtml(snapshot()));
  const lower=html.toLowerCase();
  assert.equal(lower.split('<script').length-1,1);
  assert.equal(lower.split('</script').length-1,1);
  const openTag='<script>',closeTag='</script>';
  const start=html.indexOf(openTag),end=html.indexOf(closeTag,start+openTag.length);
  assert.ok(start>=0&&end>start);
  const inlineScript=html.slice(start+openTag.length,end);
  new Script(inlineScript);
  const sha=createHash('sha256').update(inlineScript).digest('base64');
  assert.ok(html.includes("script-src 'sha256-"+sha+"'"));
  assert.match(html,/default-src 'none'/);assert.match(html,/connect-src 'none'/);
  assert.doesNotMatch(html,/innerHTML|outerHTML|insertAdjacentHTML|document\.write|localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest|private_key|public_key|<script src/i);
  const fake=structuredClone(data);fake.rows[0].excerpt.summary='</script><script>alert(1)</script>';
  assert.equal(deskHtml(fake).toLowerCase().split('<script').length-1,1);
});
const evidence=digest('separate evidence');
test('real empty policy and incomplete or held actions cannot produce requests',()=>{
  const draft=fresh();const item=draft.items[0];
  for(const action of ['','text','rights','changes','recommend','withdraw','reopen','revoke']){
    item.action=action;item.note='test';
    assert.throws(()=>prepare(data,draft,zh,'reader',evidence,ledger,policy,[]));
  }
});
test('simulated reviewer receives exactly one unsigned P5D request, no notes or signatures',()=>{
  const {publicKey,privateKey}=generateKeyPairSync('ed25519');
  const actors={schema_version:1,reviewers:[{id:'reader',role:'text',public_key:publicKey.export({type:'spki',format:'der'}).toString('base64')}]};
  const s={...data,policy_sha256:digest(actors)};
  const draft=deskModel(s).blank(),row=draft.items[0];
  const attempt=()=>prepare(s,draft,zh,'reader',evidence,ledger,actors,[]);
  row.action='text';
  assert.throws(attempt);
  row.note='PRIVATE NOTE';row.mark='checked';
  const r=attempt();
  assert.equal(r.statement.slot,zh);assert.equal(r.statement.evidence_sha256,evidence);
  assert.deepEqual(r.excerpt,proposals[0]);assert.equal(r.release_authorized,false);
  assert.doesNotMatch(JSON.stringify(r),/PRIVATE NOTE|signature|private_key/);
  const signature=sign(null,Buffer.from(r.signing_utf8),privateKey).toString('base64');
  const next=appendDecision(ledger,actors,{...r.statement,signature});
  assert.equal(next.events.length,5);assert.equal(ledger.events.length,4);
  assert.throws(()=>prepare(s,draft,zh,'reader',evidence,next,actors,[]));
  assert.throws(()=>prepare(s,draft,zh,'reader','0'.repeat(64),ledger,actors,[]));
  row.mark='escalate';assert.throws(attempt);
  row.mark='checked';row.action='recommend';assert.throws(attempt);
  row.action='';assert.throws(attempt);
});
test('translation request needs a second enrollment in the translation registry',()=>{
  const {publicKey}=generateKeyPairSync('ed25519');
  const actors={schema_version:1,reviewers:[{id:'translator',role:'fidelity',public_key:publicKey.export({type:'spki',format:'der'}).toString('base64')}]};
  const s={...data,policy_sha256:digest(actors)};
  const d=deskModel(s).blank();
  Object.assign(d.items[1],{note:'test',action:'fidelity',mark:'checked'});
  const request=allow=>prepare(s,d,en,'translator',evidence,ledger,actors,allow);
  assert.throws(()=>request([]));assert.equal(request(['translator']).statement.action,'fidelity');
});
test('CLI never overwrites an output, leaks notes, accepts invalid UTF-8 or registers actors',()=>{
  const dir=mkdtempSync(join(tmpdir(),'asiright-desk-'));
  try{
    const input=join(dir,'draft.json'),out=join(dir,'out.json'),draft=fresh();
    Object.assign(draft.items[0],{note:'PRIVATE NOTE',mark:'checked',action:'text'});
    for(const b of [bytes(draft),Buffer.alloc(66000),Buffer.from([0xff])]){
      writeFileSync(input,b);
      const r=spawnSync(process.execPath,['scripts/desk-prepare.mjs',input,zh,'reader',evidence,out],{encoding:'utf8'});
      assert.equal(r.status,1);assert.doesNotMatch(r.stdout+r.stderr,/PRIVATE NOTE/);
      assert.equal(existsSync(out),false);
    }
    writeFileSync(input,bytes(draft));writeFileSync(out,'retain');
    const r=spawnSync(process.execPath,['scripts/desk-prepare.mjs',input,zh,'reader',evidence,out]);
    assert.equal(r.status,1);assert.equal(readFileSync(out,'utf8'),'retain');
  }finally{rmSync(dir,{recursive:true,force:true});}
});
