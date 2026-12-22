import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {digest} from './news-registry.mjs';
import {registry,translationFor} from './translation-catalog.mjs';
import {paperFor} from './reader-catalog.mjs';
import {proposals,prepareBatch,readDossier} from './editorial-review.mjs';
import {exact,readCandidates} from './candidate-selection.mjs';
import {appendDecision,checkHistory,projectQueue,syncLedger} from './review-governance.mjs';

// Enrollment is an explicit, separately reviewed maintainer policy change.
const roster='5ff0012ac45c5955b01582e268aa070d2ca44c91c9461a411bdaaaa35e1122dd';
const genesis='36c5fca76853e417b50c35395942526808d049ed23d369a4472e723f497ca304';
export function verifyPolicy(policy){
  assert.equal(digest(policy),roster,'unrecognized reviewer roster');
}
export function checkAnchor(log){
  assert.equal(digest(log.events.slice(0,4)),genesis,'P5D registrations changed');
}

export function connectDossier(d,items){
  assert.equal(d.stage,'P5C');
  assert.equal(d.release_authorized,false);
  assert.equal(d.production_ready,false);
  assert.equal(d.batch_sha256,digest(items));
  assert.equal(d.entries.length,items.length);
  assert.equal(d.sources.length*2,items.length);
  assert.equal(new Set(d.sources.map(s=>s.id)).size,d.sources.length);
  assert.equal(new Set(d.entries.map(e=>e.id)).size,d.entries.length);
  return items.map((item,i)=>{
    const entry=d.entries[i],en=item.language==='en',id=en?items[i-1].id:item.id;
    const source=d.sources.find(s=>s.id===id);
    const paper=paperFor(id),t=translationFor(paper);
    assert.ok(source && t?.preview_eligible && t.source_current);
    assert.equal(source.state,t.state);
    assert.equal(source.revision,t.record.revision);
    assert.equal(source.version,paper.version);
    assert.equal(source.commit,t.record.source.commit);
    assert.equal(entry.id,item.id);
    assert.equal(entry.language,item.language);
    assert.equal(entry.id,en?t.record.id:paper.id);
    assert.equal(entry.source_sha256,en?t.record.translation.sha256:paper.source_sha256);
    assert.equal(entry.source_sha256,item.source_sha256);
    assert.equal(entry.excerpt_sha256,digest(item));
    assert.equal(entry.parent_excerpt_sha256,en?digest(items[i-1]):null);
    const creators=['chatgpt']; // Source of these P5C abstracts. No reviewer identity is inferred.
    if(en)creators.push(t.record.translation.author.toLowerCase());
    return {paper:id,id:item.id,language:item.language,commit:source.commit,version:source.version,
      original_sha256:paper.source_sha256,source_sha256:entry.source_sha256,
      excerpt_sha256:entry.excerpt_sha256,creators:[...new Set(creators)]};
  });
}

// Typed summary pins are advisory. Never construct approved source rows from this log.
export function eligiblePins(queue,dossier,items,rows){
  if(dossier.decision!=='ELIGIBLE_FOR_SCOPE_REVIEW' ||
     dossier.entries.some(e=>e.blockers.length) || queue.length!==items.length)return [];
  const sources=connectDossier(dossier,items);
  for(const item of sources){
    const q=queue.find(x=>x.slot===item.paper+'/'+item.language);
    if(!q || !q.recommended || q.status!=='recommended' || q.missing.length ||
       q.id!==item.id || q.excerpt_sha256!==item.excerpt_sha256)return [];
  }
  return prepareBatch(items,rows);
}

export function checkFidelityRoster(events,allowed){
  for(const e of events){
    if(e.action==='fidelity')assert.ok(allowed.includes(e.actor),'independent translator reviewer required');
  }
}

export function governanceReport(log,policy){
  verifyPolicy(policy);checkAnchor(log);
  checkFidelityRoster(log.events,registry.policy.approved_reviewers);
  const dossier=readDossier();
  const items=connectDossier(dossier,proposals);
  const queue=projectQueue(log,items,policy);
  const pins=eligiblePins(queue,dossier,proposals,readCandidates());
  const subjects=queue.map(q=>{
    const item=items.find(i=>i.id===q.id);
    const upstream=dossier.entries.find(e=>e.id===q.id).blockers;
    const unassigned=q.missing.filter(step=>['text','rights','fidelity','recommend'].includes(step) &&
      !policy.reviewers.some(r=>r.role===(step==='recommend'?'editor':step) && !item.creators.includes(r.id) &&
        (step!=='fidelity'||registry.policy.approved_reviewers.includes(r.id))));
    return {...q,source_sha256:item.source_sha256,version:item.version,upstream,unassigned};
  });
  return {stage:'P5D',schema_version:1,batch_sha256:dossier.batch_sha256,dossier_sha256:digest(dossier),
    ledger_sha256:digest(log),policy_sha256:digest(policy),subjects,eligible_pins:pins,
    decision:pins.length?'ELIGIBLE_FOR_SCOPE_REVIEW':'HOLD',release_authorized:false,production_ready:false};
}

export function stageReturn(log,policy,response){
  const report=governanceReport(log,policy);
  exact(response,['statement','signature']);
  const s=response.statement;
  assert.ok(!Object.hasOwn(s,'signature'),'duplicate signature');
  assert.ok(report.subjects.some(q=>q.slot===s.slot),'unknown subject');
  if(s.action==='fidelity')assert.ok(registry.policy.approved_reviewers.includes(s.actor),'not a translation reviewer');
  const next=appendDecision(log,policy,{...s,signature:response.signature});
  const staged=syncLedger(next,connectDossier(readDossier(),proposals),policy);
  governanceReport(staged,policy);
  return staged;
}

function previousLog(commit){
  const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:8*1024*1024,timeout:15000});
  const path='site/review/governance.json';
  assert.equal(git('rev-parse','--verify',commit+'^{commit}').trim(),commit);
  const row=git('ls-tree','--full-tree',commit,'--',path);
  if(!row){
    const propRow=git('ls-tree','--full-tree',commit,'--','site/review/proposals.json');
    if(!propRow){
      const siteRow=git('ls-tree','--full-tree',commit,'--','site');
      assert.equal(siteRow.trim(),'','missing governance log in existing site tree');
      return {schema_version:1,events:[]};
    }
    const source=git('show',commit+':site/review/proposals.json');
    assert.equal(digest(JSON.parse(source)),'2c9d45d62340962ffa454d9db482d567744d9a5451c34e924f164aa2a362aae7');
    return {schema_version:1,events:[]};
  }
  assert.match(row,/^100644 blob [0-9a-f]{40}\t/);
  return JSON.parse(git('show',commit+':'+path));
}

export function compareGitHistory(log,commit,read=previousLog){
  assert.match(commit,/^[0-9a-f]{40}$/);
  assert.notEqual(commit,'0'.repeat(40));
  const old=read(commit);
  checkHistory(old,log);
  return old.events.length;
}
