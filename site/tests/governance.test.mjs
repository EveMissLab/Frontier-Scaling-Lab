import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {digest} from '../src/lib/news-registry.mjs';
import {syncLedger,replayLedger,makeRequest,appendDecision,checkHistory,projectQueue} from '../src/lib/review-governance.mjs';

const actors=['writer','reader','licensor','translator','reviewer','editor'];
const keys=new Map(actors.map(name=>[name,generateKeyPairSync('ed25519')]));
const policy={schema_version:1,reviewers:actors.map((id,i)=>({
  id,role:['text','text','rights','fidelity','fidelity','editor'][i],
  public_key:keys.get(id).publicKey.export({format:'der',type:'spki'}).toString('base64')
}))};
const who={text:'reader',rights:'licensor',fidelity:'reviewer',recommend:'editor',
  withdraw:'editor',revoke:'licensor',changes:'reader'};
const pair=(paper,revision=2)=>{
  const source={paper,commit:'1'.repeat(40),version:'v0.1',original_sha256:digest(paper)};
  const base={...source,language:'zh-Hant',id:paper,source_sha256:source.original_sha256,
    excerpt_sha256:digest(paper+' zh'),creators:['writer']};
  return [base,{...base,id:paper+'-en-r'+revision,language:'en',source_sha256:digest(paper+revision),
    excerpt_sha256:digest(paper+' en'),creators:['writer','translator']}];
};
const all=[...pair('paper-a'),...pair('paper-b')];
const blank={schema_version:1,events:[]};
const registered=syncLedger(blank,all,policy);
const zh='paper-a/zh-Hant',en='paper-a/en';
const state=(log,slot)=>replayLedger(log,policy).get(slot);
function signed(log,slot,action,actor=who[action]){
  const r=makeRequest(log,policy,slot,action,actor,digest(slot+action));
  return {...r.statement,signature:sign(null,Buffer.from(r.signing_utf8),keys.get(actor).privateKey).toString('base64')};
}
const act=(log,slot,action,actor)=>appendDecision(log,policy,signed(log,slot,action,actor));
function finish(start,slot){
  let log=act(start,slot,'text');
  log=act(log,slot,'rights');
  if(slot.endsWith('/en'))log=act(log,slot,'fidelity');
  return act(log,slot,'recommend');
}

test('registration is deterministic, unprivileged and independent of source order',()=>{
  assert.deepEqual(syncLedger(blank,[...all].reverse(),policy),registered);
  assert.deepEqual(syncLedger(registered,all,policy),registered);
  assert.equal(blank.events.length,0);
  assert.equal(registered.events.length,4);
  const queue=projectQueue(registered,all,policy);
  assert.ok(queue.every(x=>x.status==='pending'&&!x.recommended));
  assert.deepEqual(queue.find(x=>x.slot===en).missing,['text','rights','fidelity','parent','recommend']);
});
test('one additional paper needs no new special cases, unrelated reviews survive',()=>{
  const closed=finish(finish(registered,zh),en);
  const next=syncLedger(closed,[...all,...pair('paper-c')],policy);
  assert.equal(next.events.length,closed.events.length+2);
  assert.deepEqual(state(next,zh),state(closed,zh));
  assert.ok(projectQueue(next,[...all,...pair('paper-c')],policy).find(x=>x.slot===en).recommended);
});
test('a recommendation needs every decision plus a recommended parent for English',()=>{
  assert.throws(()=>act(registered,zh,'recommend'));
  const pre=act(act(registered,en,'text'),en,'rights');
  assert.throws(()=>act(pre,en,'recommend'));
  const translated=act(pre,en,'fidelity');
  assert.throws(()=>act(translated,en,'recommend'));
  const done=act(finish(translated,zh),en,'recommend');
  assert.equal(state(done,en).status,'recommended');
  assert.throws(()=>act(done,en,'text'));
  assert.throws(()=>act(done,en,'recommend'));
});
test('proposed actors cannot extend the trust policy, self-review or sign for another role',()=>{
  for(const args of [[zh,'text','writer'],[en,'fidelity','translator'],[zh,'text','editor'],
    [zh,'fidelity','reviewer'],[zh,'rights','unknown'],[zh,'approve','editor']])
    assert.throws(()=>act(registered,...args));
  assert.throws(()=>makeRequest(registered,policy,zh,'rights','licensor',''));
  assert.throws(()=>makeRequest(registered,policy,zh,'rights','licensor','0'.repeat(64)));
  const ok=signed(registered,zh,'text');
  assert.throws(()=>appendDecision(registered,{schema_version:1,reviewers:[]},ok));
});
for(const [name,change] of Object.entries({
  'evidence substitution':e=>e.evidence_sha256=digest('other'),
  'actor substitution':e=>e.actor='writer',
  'changed domain':e=>e.scope='full-text',
  'changed decision':e=>e.action='rights',
  'changed paper':e=>e.slot='paper-b/zh-Hant',
  'changed version':e=>e.revision++,
  'changed binding':e=>e.binding_sha256=digest('new'),
  'changed history':e=>e.previous_sha256='1'.repeat(64),
  'changed policy':e=>e.policy_sha256='1'.repeat(64),
  'unrecognized metadata':e=>e.production_approved=true,
  'missing signature':e=>delete e.signature,
  'bad signature bytes':e=>e.signature=Buffer.alloc(64).toString('base64'),
  'noncanonical signature':e=>e.signature+='\n'
}))test('signature rejects '+name,()=>{
  const event=signed(registered,zh,'text');change(event);
  assert.throws(()=>appendDecision(registered,policy,event));
});
test('even an allowed signature cannot override the required role or sequence',()=>{
  const req=makeRequest(registered,policy,zh,'text','reader',digest('proof'));
  const event={...req.statement,action:'recommend'};
  const bytes=req.signing_utf8.replace(digest(req.statement),digest(event));
  assert.throws(()=>appendDecision(registered,policy,{...event,
    signature:sign(null,Buffer.from(bytes),keys.get('reader').privateKey).toString('base64')}));
});
test('replay and parallel decisions on the same tip fail, unrelated slots commute',()=>{
  const e=signed(registered,zh,'text'),f=signed(registered,zh,'rights');
  const next=appendDecision(registered,policy,e);
  assert.throws(()=>appendDecision(next,policy,e));
  assert.throws(()=>appendDecision(next,policy,f));
  const other=act(registered,'paper-b/zh-Hant','text');
  assert.equal(appendDecision(other,policy,e).events.length,6);
});
for(const end of ['withdraw','revoke','changes'])test(end+' closes a reviewed original and stops the translation',()=>{
  const prior=finish(finish(registered,zh),en);
  const log=act(prior,zh,end);
  const q=projectQueue(log,all,policy);
  assert.equal(q.find(e=>e.slot===zh).recommended,false);
  assert.equal(q.find(e=>e.slot===en).recommended,false);
  assert.ok(q.find(e=>e.slot===en).missing.includes('parent'));
  assert.throws(()=>act(log,zh,'text'));
  assert.deepEqual(syncLedger(log,all,policy),log);
});
test('changed Chinese summary starts fresh versions in both languages, reverting never revives approval',()=>{
  const old=finish(finish(registered,zh),en),items=structuredClone(all);
  items[0].excerpt_sha256=digest('edit');
  assert.throws(()=>projectQueue(old,items,policy));
  const changed=syncLedger(old,items,policy);
  for(const key of [zh,en]){
    assert.equal(state(changed,key).revision,2);
    assert.equal(state(changed,key).status,'pending');
  }
  assert.equal(state(changed,'paper-b/en').revision,1);
  const restored=syncLedger(changed,all,policy);
  assert.equal(state(restored,en).revision,3);
  assert.ok(projectQueue(restored,all,policy).every(i=>!i.recommended));
});
test('current r3 supersedes only the English review and r2 cannot be re-registered',()=>{
  const done=finish(finish(registered,zh),en),items=[...pair('paper-a',3),...all.slice(2)];
  const next=syncLedger(done,items,policy);
  assert.equal(state(next,en).revision,2);
  assert.equal(state(next,zh).status,'recommended');
  assert.throws(()=>syncLedger(next,all,policy));
});
test('updated original bytes refresh both slots and stale translations are refused',()=>{
  const items=structuredClone(all);
  items[0].original_sha256=items[0].source_sha256=digest('revised original');
  assert.throws(()=>syncLedger(registered,items,policy));
  items[1].original_sha256=items[0].original_sha256;
  items[1].id='paper-a-en-r3';items[1].source_sha256=digest('updated translation');
  const next=syncLedger(registered,items,policy);
  assert.equal(next.events.length,6);
});
test('history cannot be removed, altered, reordered, forked, or supplied as magic approvals',()=>{
  const previous=act(registered,zh,'text');
  const next=act(previous,en,'text');
  checkHistory(previous,next);
  for(const change of [x=>x.events.splice(0,1),x=>x.events.reverse(),x=>x.events[0].subject.id='fake',
    x=>x.events.at(-2).evidence_sha256=digest('new'),x=>x.events[0].approved=true]){
    const bad=structuredClone(next);change(bad);assert.throws(()=>checkHistory(previous,bad));
  }
  assert.throws(()=>checkHistory(previous,registered));
  assert.throws(()=>replayLedger({...registered,approved:true},policy));
});
test('missing, duplicate, orphan, mislabeled and cross-paper inputs cannot be synchronized',()=>{
  for(const input of [all.slice(0,2),[...all,all[1]],[all[1]],[...all.slice(0,3)],
    [{...all[0],language:'en'},...all.slice(1)],[all[0],{...all[1],paper:'paper-b'},...all.slice(2)]]){
    assert.throws(()=>syncLedger(registered,input,policy));
  }
});
test('reviewer IDs and Ed25519 keys are unique and constrained',()=>{
  for(const change of [x=>x.push({...x[0],id:'alt'}),x=>x[1].id=x[2].id,
    x=>x[0].role='admin',x=>x[1].public_key='unknown',x=>x[2].private_key='x']){
    const p=structuredClone(policy);change(p.reviewers);
    assert.throws(()=>replayLedger(registered,p));
  }
});

test('reopening an unchanged withdrawal needs an editor, fresh decisions and a new English binding',()=>{
  const prior=finish(finish(registered,zh),en);
  assert.throws(()=>act(prior,zh,'reopen','editor'));
  const closed=act(prior,zh,'withdraw');
  assert.throws(()=>act(closed,zh,'reopen','reader'));
  const event=signed(closed,zh,'reopen','editor');
  const reopened=appendDecision(closed,policy,event);
  assert.throws(()=>appendDecision(reopened,policy,event));
  assert.throws(()=>projectQueue(reopened,all,policy));
  const next=syncLedger(reopened,all,policy);
  for(const slot of [zh,en]){
    const s=state(next,slot);
    assert.equal(s.revision,2);
    assert.deepEqual(s.decisions,{});
    assert.equal(s.status,'pending');
  }
});
test('changing a translation byte without a new translation revision never inherits review',()=>{
  const edited=structuredClone(all);
  edited[1].source_sha256=digest('changed r2');
  assert.throws(()=>syncLedger(registered,edited,policy),/new translation revision/);
});
test('a reviewer roster update cannot silently replay a signature from a previous policy',()=>{
  const decided=act(registered,zh,'rights');
  const different=structuredClone(policy);
  different.reviewers.pop();
  assert.throws(()=>replayLedger(decided,different),/wrong decision binding/);
});
