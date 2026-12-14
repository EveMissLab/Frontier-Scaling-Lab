// Report content is reconstructed from an immutable registry snapshot, not the latest news.
import {digest,selectNewsWindow,validateNewsRegistry} from './news-registry.mjs';
import {instant,periodWindow} from './news-periods.mjs';
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const gitSha=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const str=s=>typeof s==='string'&&s.trim().length>0&&s.length<=4000;
const pair=x=>x&&str(x.en)&&str(x.zh);
export const reportId=(kind,id,n)=>kind+'-'+id.toLowerCase()+'-r'+n;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
// Review decisions refer to the immutable edition hash and can arrive later.
export function reportDigest(report){
  const {report_sha256,review_state,...body}=report;
  return digest(body);
}
export function makeReport(registry,spec){
  validateNewsRegistry(registry);
  assert(['weekly','monthly','quarterly','annual'].includes(spec.kind),'unsupported report period');
  assert(Number.isSafeInteger(spec.edition)&&spec.edition>=1&&str(spec.author)&&gitSha(spec.registry_commit),'invalid edition identity');
  assert(spec.edition===1?spec.previous_edition_sha256===null&&spec.correction_reason===null:hex(spec.previous_edition_sha256)&&str(spec.correction_reason),'invalid predecessor');
  const asOf=instant(spec.as_of),generated=instant(spec.generated_at);
  assert(generated>=asOf,'generated before selection cutoff');
  const w=periodWindow(spec.kind,spec.period_id);
  assert(asOf>=instant(w.start_at),'cutoff before period start');
  const selection=selectNewsWindow(registry,{kind:spec.kind,id:spec.period_id,as_of:spec.as_of});
  const lookup=new Map(registry.events.map(e=>[e.id,e])),sourceById=new Map(registry.sources.map(s=>[s.id,s]));
  const facts=selection.eligible_event_refs.map(ref=>{
    const e=lookup.get(ref.event_id),r=e.revisions[ref.revision-1];
    return {event_id:e.id,revision:ref.revision,revision_sha256:ref.revision_sha256,category:e.category,entity_refs:e.entity_refs,occurred_on:r.occurred_on,occurred_at:r.occurred_at,
      date_precision:r.date_precision,placement_basis:ref.placement_basis,epistemic_status:r.epistemic_status,title:r.title,summary:r.summary,
      evidence_limit:r.evidence_limit,source_refs:[...ref.source_refs],independent_confirmation:false,translation_reviewed:false};
  });
  const sourceIds=[...new Set(facts.flatMap(f=>f.source_refs))].sort(cmp);
  const sources=sourceIds.map(id=>{const s=sourceById.get(id);return {source_id:id,source_sha256:digest(s),publisher:s.publisher,url:s.url,
    published_on:s.published_on,published_at:s.published_at,retrieved_on:s.retrieved_on,retrieved_at:s.retrieved_at,retrieval_calendar:s.retrieval_calendar,
    external_payload_sha256:null,redistribution_rights:s.redistribution_rights};});
  const categories=[...new Set(facts.map(f=>f.category))].sort(cmp).map(category=>({category,count:facts.filter(f=>f.category===category).length}));
  const timing=asOf>=instant(w.end_exclusive_at)?'closed_period':'interim_period';
  const coverage={capture_started_on:registry.coverage_started_on,window_start:w.start,window_end_exclusive:w.end_exclusive,as_of:spec.as_of,
    timing,capture_started_after_window:registry.coverage_started_on>=w.end_exclusive,capture_started_inside_window:registry.coverage_started_on>=w.start&&registry.coverage_started_on<w.end_exclusive,
    completeness:'selected_registry_only',independent_global_coverage:false,eligible_events:facts.length,exclusions:selection.excluded};
  // Editorial interpretation must cite exact selected revisions. It is never generated
  // from counts alone and remains separate from source-reported facts.
  const analysis=spec.analysis;
  assert(Array.isArray(analysis),'analysis must be explicit');
  for(const a of analysis){
    assert(pair(a.text)&&Array.isArray(a.event_refs)&&a.event_refs.length>0&&['technical_interpretation','comparison','open_question','trend_hypothesis','research_agenda'].includes(a.kind),'invalid analysis section');
    assert(new Set(a.event_refs.map(x=>x.event_id)).size===a.event_refs.length,'duplicate analysis reference');
    for(const ref of a.event_refs)assert(facts.some(f=>f.event_id===ref.event_id&&f.revision===ref.revision&&f.revision_sha256===ref.revision_sha256),'analysis cites unselected revision');
    if(a.kind==='comparison')assert(spec.kind!=='weekly'&&a.event_refs.length>=2,'comparison needs two selected events in monthly or longer periods');
    if(a.kind==='trend_hypothesis')assert(['quarterly','annual'].includes(spec.kind)&&a.event_refs.length>=2,'trend hypothesis requires two selected long-period events');
    if(a.kind==='research_agenda')assert(spec.kind==='annual','research agenda requires annual scope');
  }
  const noFacts=facts.length===0;
  const periodNames={weekly:'週報',monthly:'月報',quarterly:'季報',annual:'年報'};
  const title={en:'AI frontier '+spec.kind+' report — '+spec.period_id,zh:'AI 前沿'+periodNames[spec.kind]+' — '+spec.period_id};
  const body={schema_version:'1.0.0',id:reportId(spec.kind,spec.period_id,spec.edition),kind:spec.kind,period_id:spec.period_id,edition:spec.edition,
    previous_edition_sha256:spec.previous_edition_sha256,correction_reason:spec.correction_reason,author:spec.author,
    generated_at:spec.generated_at,as_of:spec.as_of,window:w,registry_commit:spec.registry_commit,registry_sha256:digest(registry),selection,selection_sha256:digest(selection),coverage,
    title,sections:{facts,sources,category_counts:categories,editorial_analysis:analysis,
      notice:noFacts?{en:'No eligible approved events at this cutoff; this does not establish that no events occurred.',zh:'此截止日沒有符合條件的核准事件，不表示沒有事件發生。'}:{en:'Selected source-reported facts; analysis is separate and not an independent benchmark verification.',zh:'選定的來源陳述；編輯分析另列，不代表獨立基準驗證。'}},
    evidence_scope:'editorial_draft_not_independent_verification',status:noFacts?'blocked_no_eligible_events':'draft',publication_approved:false,published_at:null};
  return {...body,report_sha256:digest(body)};
}
export function validateReportLedger(ledger,resolveRegistry){
  assert(ledger?.schema_version==='1.0.0'&&ledger.registry_id==='asiright-report-ledger'&&ledger.publication_enabled===false&&Array.isArray(ledger.reviewers)&&Array.isArray(ledger.editions)&&Array.isArray(ledger.review_events),'invalid report ledger');
  assert(ledger.reviewers.every(str)&&new Set(ledger.reviewers).size===ledger.reviewers.length,'duplicate or invalid report reviewer');
  const reports=[],byId=new Map(),latest=new Map();
  for(const entry of ledger.editions){
    const r=makeReport(resolveRegistry(entry.spec.registry_commit),entry.spec);
    assert(hex(entry.expected_registry_sha256)&&entry.expected_registry_sha256===r.registry_sha256,'registry digest mismatch');
    assert(digest(entry.selection_snapshot)===r.selection_sha256,'selection snapshot mismatch');
    assert(!byId.has(r.id),'duplicate edition');
    const key=r.kind+'/'+r.period_id,prior=latest.get(key);
    assert(prior?r.edition===prior.edition+1&&r.previous_edition_sha256===prior.report_sha256&&instant(r.generated_at)>=instant(prior.generated_at)&&instant(r.as_of)>=instant(prior.as_of):r.edition===1,'broken edition chain');
    byId.set(r.id,r);latest.set(key,r);reports.push(r);
  }
  const states=new Map(),reviewIds=new Set();let last=-Infinity;
  for(const e of ledger.review_events){
    const r=byId.get(e.edition_id),at=instant(e.at);
    assert(r&&str(e.id)&&!reviewIds.has(e.id)&&str(e.reason)&&ledger.reviewers.includes(e.actor)&&e.actor!==r.author&&at>=last&&at>=instant(r.generated_at),'unauthorized or unordered edition review');
    assert(e.binding_sha256===r.report_sha256,'report review digest mismatch');
    const state=states.get(r.id)??r.status;
    assert((state==='draft'&&['approve','reject'].includes(e.action))||(state==='approved'&&e.action==='withdraw'),'invalid report review transition');
    states.set(r.id,e.action==='approve'?'approved':e.action==='reject'?'rejected':'withdrawn');reviewIds.add(e.id);last=at;
  }
  return reports.map(r=>({...r,review_state:states.get(r.id)??r.status}));
}
export function assertAppendOnlyReports(previous,next,resolveRegistry){
  validateReportLedger(previous,resolveRegistry);validateReportLedger(next,resolveRegistry);
  for(const k of ['schema_version','registry_id','publication_enabled'])assert(previous[k]===next[k],'report ledger identity changed');
  for(const k of ['editions','review_events'])assert(next[k].length>=previous[k].length&&digest(next[k].slice(0,previous[k].length))===digest(previous[k]),'report history changed: '+k);
  return true;
}
export function projectReportIndex(reports){
  return {schema_version:'1.0.0',stage:'P4C',status:'four_period_edition_engine_preview',production_ready:false,
    periods:['weekly','monthly','quarterly','annual'].map(kind=>({kind,engine_ready:true,drafts:reports.filter(r=>r.kind===kind).length,
      blocked:reports.filter(r=>r.kind===kind&&r.review_state==='blocked_no_eligible_events').length,reviewed:reports.filter(r=>r.kind===kind&&r.review_state==='approved').length,published:0})),
    counts:{draft_editions:reports.length,blocked_editions:reports.filter(r=>r.review_state==='blocked_no_eligible_events').length,approved_editions:reports.filter(r=>r.review_state==='approved').length,published_editions:0},
    // Deliberately omit unpublished draft bodies, source references and event identities.
    editions:[],publication_enabled:false,automatic_generation_enabled:false};
}
