import assert from 'node:assert/strict';
import {digest} from './news-registry.mjs';
import {proposals,readDossier} from './editorial-review.mjs';
import {connectDossier,governanceReport} from './governance-source.mjs';
import {makeRequest} from './review-governance.mjs';
import {registry} from './translation-catalog.mjs';
import {readTranslationRevision} from './translation-bytes.mjs';
import {deskModel} from './desk-model.mjs';
import ledger from '../../review/governance.json' with {type:'json'};
import policy from '../../review/reviewers.json' with {type:'json'};

// Identify the changed span, retaining any unchanged lines inside that span.
export function translationChange(current){
  const old=registry.records.find(r=>r.id===current.previous_revision);
  assert.ok(old && old.paper_id===current.paper_id && old.revision+1===current.revision);
  assert.equal(old.source.sha256,current.source.sha256);
  const lines=r=>readTranslationRevision(r).text.split('\n');
  const before=lines(old),after=lines(current);
  let start=0,tail=0;
  while(start<before.length&&before[start]===after[start])start++;
  while(tail<Math.min(before.length,after.length)-start && before.at(-tail-1)===after.at(-tail-1))tail++;
  const removed=before.slice(start,before.length-tail),added=after.slice(start,after.length-tail);
  // This console only embeds the verified r2 notice. A new change needs a fresh scope review.
  assert.deepEqual(removed,[]);assert.equal(added.length,2);assert.equal(added[1],'');
  assert.ok(added[0].startsWith('> **AI-assisted English translation draft')&&added[0].includes(current.source.sha256));
  return {paper:current.paper_id,from:old.revision,to:current.revision,line:start+1,removed,added,
    old_sha256:old.translation.sha256,new_sha256:current.translation.sha256};
}

export function snapshot(log=ledger){
  const q=governanceReport(log,policy);
  assert.equal(q.decision,'HOLD');assert.equal(q.release_authorized,false);
  const rows=proposals.map(excerpt=>{
    const row=q.subjects.find(s=>s.id===excerpt.id);
    assert.equal(row.excerpt_sha256,digest(excerpt));
    const {slot,id,revision,binding_sha256,excerpt_sha256,parent_binding_sha256,tip_sha256,status,missing,
      source_sha256,version,upstream,unassigned}=row;
    return {slot,id,revision,binding_sha256,excerpt_sha256,parent_binding_sha256,tip_sha256,status,missing,
      source_sha256,version,upstream,unassigned,language:excerpt.language,paper:slot.split('/')[0],excerpt};
  });
  const changes=rows.filter(r=>r.language==='en').map(r=>
    translationChange(registry.records.find(t=>t.id===r.id)));
  const {batch_sha256,dossier_sha256,ledger_sha256,policy_sha256}=q;
  const data={stage:'P5E',schema_version:1,batch_sha256,dossier_sha256,ledger_sha256,policy_sha256,
    queue_sha256:digest(q),reviewers:policy.reviewers.length,release_authorized:false,rows,changes};
  return {...data,snapshot_sha256:digest(data)};
}

// The CLI always passes the freshly pinned snapshot, ledger and policy. No note is evidence.
export function prepare(data,draft,slot,actor,evidence,log,roster,translationReviewers){
  assert.equal(data.ledger_sha256,digest(log));assert.equal(data.policy_sha256,digest(roster));
  const item=deskModel(data).validate(draft).items.find(i=>i.slot===slot);
  assert.ok(item && item.mark==='checked' && item.note.trim() && item.action);
  if(item.action==='fidelity')assert.ok(translationReviewers.includes(actor));
  const request=makeRequest(log,roster,slot,item.action,actor,evidence);
  const s=request.statement;
  assert.equal(item.binding_sha256,s.binding_sha256);assert.equal(item.tip_sha256,s.previous_sha256);
  assert.equal(item.revision,s.revision);
  const dossier=readDossier();
  assert.equal(data.dossier_sha256,digest(dossier));
  const subject=connectDossier(dossier,proposals).find(i=>i.paper+'/'+i.language===slot);
  assert.equal(item.id,subject.id);assert.equal(item.excerpt_sha256,subject.excerpt_sha256);
  return {...request,subject,excerpt:proposals.find(e=>e.id===subject.id),
    prior_events:log.events.filter(e=>e.slot===slot),release_authorized:false};
}
