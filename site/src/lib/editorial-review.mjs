// P5C. A proposal binds text for comparison. It supplies no reviewer, rights or approval.
import assert from 'node:assert/strict';
import proposals from '../../review/proposals.json' with {type:'json'};
import {readPaper} from './reader-source.mjs';
import {translationFor,registry} from './translation-catalog.mjs';
import {readTranslationRevision} from './translation-bytes.mjs';
import {digest} from './news-registry.mjs';
import {sha} from './beta-preflight.mjs';
import {exact,readCandidates,selectItems} from './candidate-selection.mjs';

export {proposals};
const batch='2c9d45d62340962ffa454d9db482d567744d9a5451c34e924f164aa2a362aae7';
const pairs=['rai-gse-00','rai-gse-06'];
const fields=['id','kind','language','title','summary','attribution','source_sha256'];
function validateItems(items){
  assert.ok(Array.isArray(items) && items.length===pairs.length*2,'incomplete bilingual batch');
  for(const [i,e] of items.entries()){
    exact(e,fields);
    const en=i%2===1,id=pairs[Math.floor(i/2)];
    assert.equal(e.id,id+(en?'-en-r2':''));
    assert.equal(e.kind,en?'translation':'research');
    assert.equal(e.language,en?'en':'zh-Hant');
    assert.match(e.source_sha256,/^[0-9a-f]{64}$/);
    for(const [key,max] of [['title',200],['summary',1500],['attribution',300]]){
      const s=e[key];
      assert.ok(typeof s==='string' && s.trim()===s && s.length>0 && s.length<=max &&
        !/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(s),'invalid review text');
    }
  }
  assert.equal(digest(items),batch,'proposal text or order changed');
}

export function verifyPreviewSources(items,original=readPaper,translation=readTranslationRevision){
  validateItems(items);
  return pairs.map((id,i)=>{
    const zh=items[2*i],en=items[2*i+1],{paper,bytes}=original(id);
    assert.equal(paper.id,id);
    assert.equal(paper.source_sha256,zh.source_sha256);
    assert.equal(sha(bytes),zh.source_sha256,'original bytes changed');
    const current=translationFor(paper);
    assert.ok(current?.preview_eligible && current.source_current,'stale or withdrawn translation');
    const t=current.record;
    assert.equal(t.id,en.id);
    assert.equal(t.source.commit,paper.source_commit);
    assert.equal(t.source.sha256,zh.source_sha256);
    assert.equal(t.translation.sha256,en.source_sha256);
    assert.equal(sha(translation(t).bytes),en.source_sha256,'translation bytes changed');
    return {id,version:paper.version,commit:paper.source_commit,revision:t.revision,state:current.state,
      independent_reviewer_available:registry.policy.approved_reviewers.some(r=>r!==t.translation.author)};
  });
}

function matchingRow(items,i,rows){
  const e=items[i],matches=rows.filter(r=>r.id===e.id);
  assert.equal(matches.length,1);
  const row=matches[0];
  assert.equal(row.kind,e.kind);
  assert.equal(row.current,true);
  assert.equal(row.sha256,e.source_sha256);
  assert.deepEqual(row.parents,e.kind==='translation'?
    [{id:items[i-1].id,sha256:items[i-1].source_sha256}]:[],'wrong original for translation');
  return row;
}

const pinsFor=items=>items.map(e=>({id:e.id,sha256:digest(e)}));

// Only a fully eligible batch can yield selection pins for a future upstream handoff.
// Never assign approval flags to source records, nor persist pins to the public scope.
export function prepareBatch(items=proposals,rows=readCandidates()){
  verifyPreviewSources(items);
  for(const i of items.keys())matchingRow(items,i,rows);
  const pins=pinsFor(items);
  assert.deepEqual(selectItems(rows,pins),items,'upstream excerpts differ from the proposed batch');
  return pins;
}

export function readDossier(items=proposals){
  const sources=verifyPreviewSources(items);
  const rows=readCandidates();
  const entries=items.map((e,i)=>{
    const origin=sources[Math.floor(i/2)];
    const row=matchingRow(items,i,rows),en=e.kind==='translation';
    const blockers=[];
    if(row.state!=='approved'||!row.approved)blockers.push('publication_decision');
    if(!row.rights)blockers.push('item_rights');
    if(!row.excerpt || row.reviewed_sha256!==digest(e) || digest(row.excerpt)!==digest(e))blockers.push('exact_excerpt_review');
    if(en){
      if(!origin.independent_reviewer_available && origin.state!=='reviewed')blockers.push('independent_reviewer_unassigned');
      if(origin.state!=='reviewed')blockers.push('translation_fidelity');
      const parent=rows.find(r=>r.id===origin.id);
      if(!parent.approved||!parent.rights||parent.state!=='approved'||parent.reviewed_sha256!==digest(items[i-1])||
         !parent.excerpt||digest(parent.excerpt)!==digest(items[i-1]))blockers.push('parent_excerpt');
    }
    return {id:e.id,language:e.language,source_sha256:e.source_sha256,excerpt_sha256:digest(e),
      parent_excerpt_sha256:en?digest(items[i-1]):null,blockers};
  });
  const hold=entries.some(e=>e.blockers.length);
  if(hold)assert.throws(()=>selectItems(rows,pinsFor(items)),assert.AssertionError);
  else prepareBatch(items,rows);
  return {stage:'P5C',schema_version:1,batch_sha256:batch,decision:hold?'HOLD':'ELIGIBLE_FOR_SCOPE_REVIEW',
    release_authorized:false,production_ready:false,sources,entries,pins:pinsFor(items)};
}
