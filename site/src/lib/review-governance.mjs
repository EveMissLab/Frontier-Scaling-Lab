// P5D decisions are scoped to a single ASIRight beta summary. No publication capability.
import assert from 'node:assert/strict';
import {createPublicKey,verify} from 'node:crypto';
import {digest} from './news-registry.mjs';
import {exact} from './candidate-selection.mjs';

const scope='ASIRight.org/beta/abstract/v1';
const role={text:'text',rights:'rights',fidelity:'fidelity',recommend:'editor',
  changes:'text',withdraw:'editor',revoke:'rights',reopen:'editor'};
const statementFields=['scope','slot','revision','binding_sha256','previous_sha256','policy_sha256',
  'action','actor','evidence_sha256'];
const sourceFields=['paper','id','language','commit','version','original_sha256','source_sha256',
  'excerpt_sha256','creators'];
const name=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const language=s=>s.language==='en';
const slot=s=>s.paper+'/'+s.language;
const parent=s=>s.paper+'/zh-Hant';
const revision=s=>Number(s.id.slice((s.paper+'-en-r').length));
const keys=['text','rights','fidelity','editor'];
const needs=s=>language(s)?['text','rights','fidelity']:['text','rights'];
const closed=s=>['withdraw','revoke','changes'].includes(s.status);
const signing=statement=>'ASIRight-P5D-Ed25519-v1\n'+digest(statement)+'\n';

function hex(s){
  assert.match(s,/^[a-f0-9]{64}$/);
  assert.notEqual(s,'0'.repeat(64));
}
function token(s){
  assert.equal(typeof s,'string');
  assert.match(s,/^[a-z0-9][a-z0-9.-]{0,79}$/);
}
function canonicalBytes(s){
  assert.equal(typeof s,'string');
  const b=Buffer.from(s,'base64');
  assert.equal(b.toString('base64'),s,'noncanonical base64');
  return b;
}
function keyring(policy){
  exact(policy,['schema_version','reviewers']);
  assert.equal(policy.schema_version,1);
  assert.ok(Array.isArray(policy.reviewers));
  const ring=new Map(),used=new Set();
  for(const r of policy.reviewers){
    exact(r,['id','role','public_key']);
    token(r.id);
    assert.ok(!ring.has(r.id) && keys.includes(r.role),'duplicate actor or unknown role');
    const der=canonicalBytes(r.public_key);
    const key=createPublicKey({key:der,type:'spki',format:'der'});
    assert.equal(key.asymmetricKeyType,'ed25519');
    assert.ok(key.export({type:'spki',format:'der'}).equals(der),'unexpected public key encoding');
    assert.ok(!used.has(r.public_key),'duplicate public key');
    used.add(r.public_key);
    ring.set(r.id,{key,role:r.role});
  }
  return ring;
}

function validateSource(s){
  exact(s,sourceFields);
  assert.match(s.paper,name);
  assert.ok(s.paper.length<=96 && ['zh-Hant','en'].includes(s.language));
  assert.match(s.commit,/^[0-9a-f]{40}$/);
  assert.match(s.version,/^[a-zA-Z0-9.-]{1,40}$/);
  for(const h of [s.original_sha256,s.source_sha256,s.excerpt_sha256])hex(h);
  assert.ok(Array.isArray(s.creators) && new Set(s.creators).size===s.creators.length);
  s.creators.forEach(token);
  if(language(s)){
    const n=revision(s);
    assert.ok(Number.isSafeInteger(n)&&n>0);
    assert.equal(s.id,s.paper+'-en-r'+n);
  }else{
    assert.equal(s.id,s.paper);
    assert.equal(s.original_sha256,s.source_sha256);
  }
}

function registration(states,subject){
  validateSource(subject);
  const id=slot(subject),prior=states.get(id);
  let parent_binding_sha256=null;
  if(language(subject)){
    const p=states.get(parent(subject));
    assert.ok(p,'orphan translation');
    for(const k of ['paper','commit','version','original_sha256'])assert.equal(subject[k],p.subject[k],'stale original');
    parent_binding_sha256=p.binding_sha256;
    if(prior){
      assert.ok(revision(subject)>=revision(prior.subject),'obsolete translation revision');
      if(subject.id===prior.subject.id){
        for(const k of ['original_sha256','source_sha256','version','commit'])
          assert.equal(subject[k],prior.subject[k],'new translation revision required');
      }
    }
  }
  if(prior && digest(prior.subject)===digest(subject) && prior.parent_binding_sha256===parent_binding_sha256)return null;
  return {scope,action:'register',slot:id,revision:(prior?.revision??0)+1,previous_sha256:prior?.tip??null,
    parent_binding_sha256,subject:structuredClone(subject)};
}

function hasParent(states,s){
  if(!language(s.subject))return true;
  const p=states.get(parent(s.subject));
  return p?.status==='recommended' && p.binding_sha256===s.parent_binding_sha256;
}

function statementFor(states,ring,policy,id,action,actor,evidence_sha256){
  assert.ok(typeof action==='string'&&Object.hasOwn(role,action),'unknown review action');
  const s=states.get(id),r=ring.get(actor);
  assert.ok(s && closed(s)===(action==='reopen'),'unknown or invalid review state');
  assert.ok(r && r.role===role[action],'actor lacks this role');
  assert.ok(!s.subject.creators.includes(actor),'self-review');
  hex(evidence_sha256);
  if(language(s.subject)){
    const p=states.get(parent(s.subject));
    assert.ok(p && p.binding_sha256===s.parent_binding_sha256,'translation needs a new binding');
  }
  if(action==='recommend'){
    assert.ok(s.status==='pending' && needs(s.subject).every(x=>s.decisions[x]) && hasParent(states,s),
      'missing prerequisite');
  }else if(action==='revoke'){
    assert.ok(s.decisions.rights,'nothing to revoke');
  }else if(!['withdraw','changes','reopen'].includes(action)){
    assert.ok(s.status==='pending' && needs(s.subject).includes(action) && !s.decisions[action],
      'duplicate or inapplicable decision');
  }
  return {scope,slot:id,revision:s.revision,binding_sha256:s.binding_sha256,previous_sha256:s.tip,
    policy_sha256:digest(policy),action,actor,evidence_sha256};
}

function shape(log){
  exact(log,['schema_version','events']);
  assert.equal(log.schema_version,1);
  assert.ok(Array.isArray(log.events));
}

export function checkHistory(previous,next){
  shape(previous);shape(next);
  assert.deepEqual(next.events.slice(0,previous.events.length),previous.events,'governance history changed');
}
export function replayLedger(log,policy){
  shape(log);
  const states=new Map(),ring=keyring(policy);
  for(const e of log.events){
    if(e.action==='register'){
      const expected=registration(states,e.subject);
      assert.ok(expected,'duplicate registration');
      assert.deepEqual(e,expected,'incorrect revision, parent or previous event');
      const tip=digest(e);
      states.set(e.slot,{subject:e.subject,revision:e.revision,binding_sha256:tip,tip,
        parent_binding_sha256:e.parent_binding_sha256,status:'pending',decisions:{}});
      continue;
    }
    exact(e,[...statementFields,'signature']);
    const {signature,...statement}=e;
    const expected=statementFor(states,ring,policy,e.slot,e.action,e.actor,e.evidence_sha256);
    assert.deepEqual(statement,expected,'wrong decision binding');
    const bytes=canonicalBytes(signature);
    assert.ok(bytes.length===64 && verify(null,Buffer.from(signing(expected)),ring.get(e.actor).key,bytes),
      'invalid reviewer signature');
    const s=states.get(e.slot);
    s.tip=digest(e);
    if(e.action==='reopen'){
      s.status='pending';
      s.revision++;
      s.binding_sha256=s.tip;
      s.decisions={};
      continue;
    }
    s.decisions[e.action]={actor:e.actor,evidence_sha256:e.evidence_sha256,event_sha256:s.tip};
    if(e.action==='recommend')s.status='recommended';
    if(['changes','withdraw','revoke'].includes(e.action))s.status=e.action;
  }
  return states;
}

export function makeRequest(log,policy,id,action,actor,evidence){
  const statement=statementFor(replayLedger(log,policy),keyring(policy),policy,id,action,actor,evidence);
  return {statement,signing_utf8:signing(statement)};
}

export function appendDecision(log,policy,signed){
  assert.notEqual(signed.action,'register');
  const next=structuredClone(log);
  next.events.push(structuredClone(signed));
  replayLedger(next,policy);
  return next;
}

export function syncLedger(log,items,policy){
  assert.ok(Array.isArray(items)&&items.length>0);
  const next=structuredClone(log),pending=new Map();
  let states=replayLedger(next,policy);
  for(const s of items){
    validateSource(s);
    assert.ok(!pending.has(slot(s)),'duplicate slot');
    pending.set(slot(s),s);
  }
  for(const id of states.keys())assert.ok(pending.has(id),'removal needs a recorded withdrawal, retain history');
  for(const s of items){
    assert.ok(pending.has(parent(s)) && pending.has(s.paper+'/en'),'missing bilingual partner');
  }
  for(const lang of ['zh-Hant','en']){
    for(const id of [...pending.keys()].sort()){
      const s=pending.get(id);
      if(s.language!==lang)continue;
      const e=registration(states,s);
      if(e)next.events.push(e);
    }
    states=replayLedger(next,policy);
  }
  return next;
}

export function projectQueue(log,items,policy){
  assert.deepEqual(syncLedger(log,items,policy),log,'register the new versions before making decisions');
  const states=replayLedger(log,policy);
  return [...states.entries()].map(([id,s])=>{
    const missing=needs(s.subject).filter(k=>!s.decisions[k]);
    if(!hasParent(states,s))missing.push('parent');
    if(closed(s))missing.push('new_revision');
    if(s.status!=='recommended')missing.push('recommend');
    const recommended=missing.length===0;
    return {slot:id,id:s.subject.id,revision:s.revision,binding_sha256:s.binding_sha256,excerpt_sha256:s.subject.excerpt_sha256,
      parent_binding_sha256:s.parent_binding_sha256,tip_sha256:s.tip,
      status:s.status==='recommended'&&!recommended?'parent_hold':s.status,
      decisions:structuredClone(s.decisions),missing,recommended};
  });
}
