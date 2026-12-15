// Server-only adapter. Source registries and their approval limits stay authoritative.
import assert from 'node:assert/strict';
import inventory from '../../inventory/catalog.json' with {type:'json'};
import {papers} from './reader-catalog.mjs';
import {registry,translationFor} from './translation-catalog.mjs';
import {readNewsRegistry} from './news-source.mjs';
import {digest,revisionDigest} from './news-registry.mjs';
import {buildReports,readReportLedger} from './report-source.mjs';

const hash=/^[0-9a-f]{64}$/;
export function exact(value,fields){
  assert.ok(value && Object.getPrototypeOf(value)===Object.prototype,'expected record');
  assert.deepEqual(Object.keys(value).sort(),[...fields].sort(),'unexpected fields');
}
function uniqueIndex(rows){
  assert.ok(Array.isArray(rows));
  const map=new Map(rows.map(row=>[row.id,row]));
  assert.equal(map.size,rows.length,'duplicate identity');
  return map;
}
function validateRef(ref){
  exact(ref,['id','sha256']);
  assert.match(ref.id,/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert.match(ref.sha256,hash);
}
function validateExcerpt(row,pin){
  assert.ok(row && row.approved===true && row.current===true && row.rights===true &&
    row.state==='approved' && ['research','translation','event','report'].includes(row.kind),'ineligible selection');
  const e=row.excerpt;
  exact(e,['id','kind','language','title','summary','attribution','source_sha256']);
  assert.equal(e.id,row.id);
  assert.equal(e.kind,row.kind);
  assert.match(e.source_sha256,hash);
  assert.equal(e.source_sha256,row.sha256,'source changed');
  assert.ok(['en','zh-Hant'].includes(e.language));
  for(const [k,max] of [['title',200],['summary',1500],['attribution',300]]){
    assert.ok(typeof e[k]==='string' && e[k].trim() && e[k].length<=max && !/[\x00-\x1f]/.test(e[k]));
  }
  assert.equal(digest(e),row.reviewed_sha256,'excerpt review changed');
  assert.equal(row.reviewed_sha256,pin.sha256,'selection changed');
}
export function selectItems(rows,pins){
  const candidates=uniqueIndex(rows),selected=uniqueIndex(pins);
  return pins.map(pin=>{
    validateRef(pin);
    const row=candidates.get(pin.id);
    validateExcerpt(row,pin);
    const refs=uniqueIndex(row.parents);
    if(row.kind==='translation'){
      assert.equal(refs.size,1);
      assert.equal(row.excerpt.language,'en');
    }else if(row.kind==='report')assert.ok(refs.size>0,'empty report');
    else assert.equal(refs.size,0);
    for(const ref of refs.values()){
      validateRef(ref);
      const parent=candidates.get(ref.id);
      assert.ok(selected.has(ref.id) && parent?.sha256===ref.sha256,'missing or stale dependency');
      assert.equal(parent.kind,row.kind==='translation'?'research':'event');
    }
    // No other source fields are carried into the renderer.
    return structuredClone(row.excerpt);
  });
}

// A scope file can narrow a publisher's decision. It cannot supply the text,
// review or rights. Existing preview-only sources have no approved excerpts.
export function readCandidates(){
  const readers=new Map(papers.map(p=>[p.id,p]));
  const news=readNewsRegistry(),reports=buildReports(),ledger=readReportLedger();
  function record(r,kind,sha256,state,approved,current,parents=[]){
    return {id:r.id,kind,sha256,state,approved,current,parents,
      rights:r.rights?.item_review==='approved',excerpt:r.beta_excerpt??null,
      reviewed_sha256:r.reviewed_excerpt_sha256??null};
  }
  return [
    ...inventory.records.map(r=>{
      const p=readers.get(r.id);
      return record(r,r.kind==='research_candidate'?'research':'support',r.source.source_sha256,
        r.publication_status,r.approved_for_site===true && (!p || p.production_approved===true),
        !p || p.source_sha256===r.source.source_sha256);
    }),
    ...registry.records.map(t=>{
      const p=readers.get(t.paper_id),active=p && translationFor(p);
      const reviewed=active?.state==='reviewed';
      return record(t,'translation',t.translation.sha256,reviewed?'approved':active?.state,
        t.production_approved===true && registry.policy.publication_approved===true,
        active?.record.id===t.id && active.source_current===true,[{id:t.paper_id,sha256:t.source.sha256}]);
    }),
    ...news.events.map(e=>{
      const r=e.revisions.at(-1),review=e.review_events.filter(x=>x.revision===r.revision).at(-1);
      const sha256=revisionDigest(e,r,news.sources);
      return record(e,'event',sha256,review?.action==='approve'?'approved':'held',
        news.publication_approved===true && r.translation_reviewed===true,review?.binding_sha256===sha256);
    }),
    ...reports.map(r=>record(r,'report',r.report_sha256,r.review_state,
      r.publication_approved===true && ledger.publication_enabled===true,
      !reports.some(other=>other.kind===r.kind && other.period_id===r.period_id && other.edition>r.edition),
      r.sections.facts.map(f=>({id:f.event_id,sha256:f.revision_sha256}))))
  ];
}
