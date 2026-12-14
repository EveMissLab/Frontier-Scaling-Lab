// Build/server-only editorial ledger. Public projection never contains unapproved candidates.
import {createHash} from 'node:crypto';
import {captureUpperBound,eventPlacement,instant,periodWindow,validDay} from './news-periods.mjs';
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const id=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9-]*$/.test(s);
const str=s=>typeof s==='string'&&s.trim().length>0&&s.length<=4000;
const categories=['model_release','model_update','science_research','hardware_compute','benchmark_methodology','open_source','autonomous_systems','industry','safety_policy'];
const ep=['reported','primary_source_reported','disputed','unknown'];
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
const canonical=x=>Array.isArray(x)?'['+x.map(canonical).join(',')+']':x!==null&&typeof x==='object'?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}':JSON.stringify(x);
export const digest=x=>sha(canonical(x));
const sourceDigest=s=>digest(s);
export function revisionDigest(event,revision,sources){
  const byId=new Map(sources.map(s=>[s.id,s]));
  return digest({event_id:event.id,category:event.category,entity_refs:event.entity_refs,subject:event.subject,revision,source_digests:revision.source_refs.map(s=>{assert(byId.has(s),'orphan source');return sourceDigest(byId.get(s));})});
}
function url(s){assert(typeof s==='string','source URL required');const u=new URL(s);assert(u.protocol==='https:'&&!u.username&&!u.password&&!u.hash,'invalid source URL');return u.href;}
function dates(day,at,precision){assert((day===null||validDay(day))&&(at===null||typeof at==='string'),'invalid date fields');if(at!==null)instant(at);assert(precision==='unknown'?day===null&&at===null:precision==='day'?day!==null&&at===null:precision==='instant'&&at!==null,'date precision mismatch');}
function unique(list,fn,msg){assert(new Set(list.map(fn)).size===list.length,msg);}
function localized(x){return x&&str(x.en)&&str(x.zh);}
function validateSource(s){
  assert(id(s.id)&&str(s.publisher)&&s.attribution===s.publisher&&['primary_announcement','research_publication','independent_reporting','official_policy'].includes(s.source_class),'invalid source identity');
  url(s.url);assert(str(s.document_kind)&&['day','instant','unknown'].includes(s.date_precision),'invalid source metadata');dates(s.published_on,s.published_at,s.date_precision);
  assert(validDay(s.retrieved_on)&&validDay(s.last_inspected_on)&&s.last_inspected_on>=s.retrieved_on&&['Asia/Taipei','UTC'].includes(s.retrieval_calendar),'invalid source capture date');
  assert(s.published_on===null||s.published_on<=s.retrieved_on,'publication after retrieval');
  captureUpperBound(s);
  assert(s.inspection_method==='web_source_text_read'&&s.external_payload_sha256===null&&s.raw_payload_retained===false&&s.redistribution_rights==='not_granted_by_registry','unsupported source verification or rights claim');
  return s;
}
function reviewState(event,revision,registry,asOf=Infinity){
  const hash=revisionDigest(event,revision,registry.sources),events=event.review_events.filter(x=>x.revision===revision.revision&&instant(x.at)<=asOf);
  let state='candidate';
  for(const e of events){assert(e.binding_sha256===hash,'review digest mismatch');state=e.action==='approve'?'approved':e.action==='withdraw'?'withdrawn':'rejected';}
  return {state,revision_sha256:hash};
}
export function validateNewsRegistry(registry){
  assert(registry?.schema_version==='1.0.0'&&registry.registry_id==='asiright-news'&&validDay(registry.coverage_started_on)&&registry.capture_calendar==='Asia/Taipei'&&registry.period_timezone==='UTC'&&registry.publication_approved===false,'invalid registry boundary');
  assert(Array.isArray(registry.sources)&&Array.isArray(registry.events)&&Array.isArray(registry.reviewers)&&Array.isArray(registry.editions)&&registry.editions.length===0,'P4A has no editions');
  assert(registry.historical_reference?.relationship==='separate_retrospective_catalog_not_news'&&registry.historical_reference.imported_events===0,'historical backfill prohibited');
  unique(registry.reviewers,x=>x,'duplicate reviewer');assert(registry.reviewers.every(str),'invalid reviewer');
  unique(registry.sources,s=>s.id,'duplicate source ID');unique(registry.sources,s=>url(s.url)+'|'+s.published_on+'|'+s.retrieved_on,'duplicate source capture');
  const sources=new Map(registry.sources.map(s=>[s.id,validateSource(s)]));
  unique(registry.events,e=>e.id,'duplicate event ID');
  unique(registry.events,e=>[e.category,e.subject.trim().toLowerCase(),e.entity_refs.map(x=>x.toLowerCase()).sort().join('|'),e.revisions[0]?.occurred_on].join('|'),'duplicate event identity');
  for(const e of registry.events){
    assert(id(e.id)&&categories.includes(e.category)&&str(e.subject)&&Array.isArray(e.entity_refs)&&e.entity_refs.length>0&&e.entity_refs.every(str),'invalid event identity');
    assert(Array.isArray(e.revisions)&&e.revisions.length>0&&Array.isArray(e.review_events),'missing revision ledger');
    for(const [i,r] of e.revisions.entries()){
      assert(r.revision===i+1&&r.previous_revision===(i?i:null)&&(i?str(r.correction_reason):r.correction_reason===null),'invalid correction chain');
      assert(localized(r.title)&&localized(r.summary)&&str(r.evidence_limit)&&str(r.author)&&validDay(r.created_on)&&r.created_on>=registry.coverage_started_on,'invalid editorial content');
      assert(!i||r.created_on>=e.revisions[i-1].created_on,'revision chronology');
      dates(r.occurred_on,r.occurred_at,r.date_precision);
      assert(['publisher_dated_announcement','explicit_event_timestamp','unknown'].includes(r.event_date_basis)&&((r.date_precision==='unknown')===(r.event_date_basis==='unknown'))&&(r.date_precision!=='instant'||r.event_date_basis==='explicit_event_timestamp')&&(r.date_precision!=='day'||r.event_date_basis==='publisher_dated_announcement'),'invalid event placement basis');
      assert((r.first_published_on===null||validDay(r.first_published_on))&&(r.first_published_at===null||typeof r.first_published_at==='string'),'invalid publication date');if(r.first_published_at!==null)instant(r.first_published_at);
      assert(r.first_published_on===null||r.first_published_on<=r.created_on,'publication chronology');
      assert(ep.includes(r.epistemic_status)&&r.independent_confirmation===false&&r.translation_reviewed===false&&r.origin==='current_candidate_capture'&&(r.editorial_analysis===null||localized(r.editorial_analysis)),'unsupported editorial or evidence promotion');
      assert(Array.isArray(r.source_refs)&&r.source_refs.length>0&&r.source_refs.every(x=>sources.has(x)),'orphan source');unique(r.source_refs,x=>x,'duplicate source reference');
      assert(r.source_refs.every(x=>sources.get(x).retrieved_on<=r.created_on),'source capture after revision');
      const pubs=r.source_refs.map(x=>sources.get(x).published_on).filter(Boolean).sort();
      assert(r.first_published_on===(pubs[0]??null),'first publication must be earliest cited dated source');
      assert(r.epistemic_status!=='primary_source_reported'||r.source_refs.some(x=>sources.get(x).source_class==='primary_announcement'||sources.get(x).source_class==='research_publication'||sources.get(x).source_class==='official_policy'),'primary source missing');
      assert(Array.isArray(r.claim_refs)&&r.claim_refs.length>0&&r.claim_refs.every(x=>r.source_refs.includes(x.source_id)&&x.scope==='announcement_claim_only'),'unbound claim');
    }
    unique(e.review_events,x=>x.id,'duplicate review event');
    let last=-Infinity;const states=new Map();
    for(const v of e.review_events){
      const r=e.revisions[v.revision-1],t=instant(v.at);
      assert(r&&id(v.id)&&registry.reviewers.includes(v.actor)&&v.actor!==r.author&&str(v.reason)&&t>=last,'unauthorized or unordered review');
      assert(v.binding_sha256===revisionDigest(e,r,registry.sources),'review digest mismatch');
      assert(t>=Date.parse(r.created_on+'T00:00:00+08:00')&&r.source_refs.every(s=>captureUpperBound(sources.get(s))<=t),'review before available source evidence');
      const previous=states.get(r.revision)??'candidate';
      assert((previous==='candidate'&&['approve','reject'].includes(v.action))||(previous==='approved'&&v.action==='withdraw'),'invalid review transition');
      states.set(r.revision,v.action==='approve'?'approved':v.action==='reject'?'rejected':'withdrawn');last=t;
    }
  }
  return registry;
}
export function assertAppendOnlyNews(previous,next){
  validateNewsRegistry(previous);validateNewsRegistry(next);
  for(const k of ['schema_version','registry_id','coverage_started_on','capture_calendar','period_timezone','historical_reference'])assert(digest(previous[k])===digest(next[k]),'registry identity changed');
  for(const s of previous.sources){const n=next.sources.find(x=>x.id===s.id);assert(n&&digest(n)===digest(s),'historical source changed');}
  for(const e of previous.events){
    const n=next.events.find(x=>x.id===e.id);assert(n,'event removed');
    for(const k of ['id','category','subject','entity_refs'])assert(digest(e[k])===digest(n[k]),'event identity changed');
    assert(n.revisions.length>=e.revisions.length&&digest(n.revisions.slice(0,e.revisions.length))===digest(e.revisions),'historical revision changed');
    assert(n.review_events.length>=e.review_events.length&&digest(n.review_events.slice(0,e.review_events.length))===digest(e.review_events),'historical review changed');
  }
  return true;
}
export function selectNewsWindow(registry,{kind,id:periodId,as_of}){
  validateNewsRegistry(registry);
  const w=periodWindow(kind,periodId),cutoff=instant(as_of),sourceById=new Map(registry.sources.map(s=>[s.id,s]));
  const included=[],excluded={not_yet_available:0,not_approved:0,unknown_event_date:0,future_occurrence:0,outside_period:0};
  for(const e of registry.events){
    // Conservative day-resolution revision availability; do not select a later edit at earlier as-of.
    const r=e.revisions.filter(r=>Date.parse(r.created_on+'T00:00:00+08:00')+86400000<=cutoff&&r.source_refs.every(x=>captureUpperBound(sourceById.get(x))<=cutoff)).at(-1);
    if(!r){excluded.not_yet_available++;continue;}
    const placement=eventPlacement(r,w);
    if(placement.basis==='unknown_event_date'){excluded.unknown_event_date++;continue;}
    if((r.occurred_at!==null&&instant(r.occurred_at)>cutoff)||(r.occurred_at===null&&r.occurred_on>new Date(cutoff).toISOString().slice(0,10))){excluded.future_occurrence++;continue;}
    if(!placement.inside){excluded.outside_period++;continue;}
    const review=reviewState(e,r,registry,cutoff);
    if(review.state!=='approved'){excluded.not_approved++;continue;}
    included.push({event_id:e.id,revision:r.revision,revision_sha256:review.revision_sha256,source_refs:[...r.source_refs],placement_basis:placement.basis});
  }
  return {window:w,as_of,eligible_event_refs:included.sort((a,b)=>a.event_id<b.event_id?-1:a.event_id>b.event_id?1:0),excluded,publication_approved:false};
}
export function projectNews(registry){
  validateNewsRegistry(registry);
  const events=registry.events.map(e=>({event:e,revision:e.revisions.at(-1),review:reviewState(e,e.revisions.at(-1),registry)}));
  const approved=events.filter(x=>x.review.state==='approved');
  // P4A only exposes aggregates. Candidate text and source URLs do not enter dist.
  return {schema_version:'1.0.0',stage:'P4A',status:'editorial_registry_preview',production_ready:false,coverage_started_on:registry.coverage_started_on,
    period_timezone:'UTC',counts:{candidate_events:events.filter(x=>x.review.state==='candidate').length,source_captures:registry.sources.length,publishers:new Set(registry.sources.map(x=>x.publisher)).size,revisions:events.reduce((n,x)=>n+x.event.revisions.length,0),approved_events:approved.length,published_editions:0,imported_historical_events:0},
    periods:['weekly','monthly','quarterly','annual'].map(kind=>({kind,published_editions:0,latest_edition:null,status:'not_published'})),events:[],editions:[],
    historical_reference:registry.historical_reference,limits:{candidate_contents_projected:false,live_collection_enabled:false,external_payloads_archived:false,independent_confirmation:false,publication_approved:false}};
}
