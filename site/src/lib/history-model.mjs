// P3C: retrospective source assertions, not independent empirical observations.
import { dateOnly,httpsUrl } from './observation-policy.mjs';
const assert=(ok,message)=>{if(!ok)throw Error(message);};
const nonempty=s=>typeof s==='string'&&s.trim().length>0;
const id=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9-]*$/.test(s);
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const hex64=/^[a-f0-9]{64}$/;
const kinds=['model_announcement','model_update','agent_tool_release','api_price_quote','model_retirement','plan_policy'];
const providers=['anthropic','deepseek','google','openai','xai'];
const availability=['launched','limited_preview','preview','retired','rollout'];
const identifiers=['api_alias','dated_snapshot','named_family','product_route','tool'];
const channels=['private_preview','chat','api','research_tool','open_weights','coding_agent'];
const decimal=s=>typeof s==='string'&&/^\d+(?:\.\d+)?$/.test(s)&&Number.isFinite(Number(s));
const evidenceBoundary='repository_recorded_assertion_not_independently_rechecked';
function group(rows,key){
  const g=new Map();
  for(const r of rows){const k=key(r);g.set(k,(g.get(k)??0)+1);}
  return [...g].sort(([a],[b])=>cmp(a,b)).map(([id,count])=>({id,count}));
}
export function summarizeHistory(rows){
  return {event_count:rows.length,by_year:group(rows,e=>e.occurred_on.slice(0,4)),by_provider:group(rows,e=>e.provider),by_kind:group(rows,e=>e.kind),
    source_record_count:new Set(rows.map(e=>e.source_id)).size,price_quote_count:rows.filter(e=>e.price!==null).length,
    denominator_unit:'selected_catalog_event_records',global_event_coverage:null,capability_score:null};
}
export function filterHistory(events,{cutoff,mode='captured',provider='',kind='',year=''}){
  dateOnly(cutoff);
  assert(['captured','retrospective'].includes(mode),'invalid temporal mode');
  assert(!provider||providers.includes(provider),'unknown provider filter');
  assert(!kind||kinds.includes(kind),'unknown event kind filter');
  assert(!year||/^\d{4}$/.test(year),'unknown year filter');
  const rows=events.filter(e=>e.occurred_on<=cutoff&&
    (mode==='retrospective'||(e.published_on<=cutoff&&e.first_captured_on<=cutoff))&&
    (!provider||e.provider===provider)&&(!kind||e.kind===kind)&&(!year||e.occurred_on.startsWith(year+'-')));
  return {cutoff,mode,events:rows,summary:summarizeHistory(rows)};
}
function normalizePrice(p){
  assert(p.currency==='USD'&&p.unit==='per_million_tokens'&&p.billing_product==='api'&&p.validity==='point_quote','invalid price context');
  assert(decimal(p.uncached_input)&&decimal(p.output)&&(p.cached_input===null||decimal(p.cached_input)),'invalid price decimal');
  return {currency:p.currency,unit:p.unit,billing_product:p.billing_product,validity:'historical_point_quote_only',
    uncached_input:p.uncached_input,cached_input:p.cached_input,output:p.output,
    effective_until:null,current_price:false,continuous_series:false,matched_task_cost:false};
}
// Editorial crosswalk, not a cross-source corroboration or a deduplication heuristic.
// The free-access assertion adds context but is not counted as another event.
const anchorMap={
 'openai-gpt4o-announcement-2024-05-13':['2024-openai-gpt4o','same_event_same_source'],
 'openai-gpt4o-free-access-2024-05-13':['2024-openai-gpt4o','supplemental_same_source_context'],
 'anthropic-sonnet35-2024-06-21':['2024-anthropic-sonnet35','same_event_same_source'],
 'anthropic-sonnet35-launch-api-3-15-2024-06-21':['2024-anthropic-sonnet35-api-rate','same_event_same_source'],
 'openai-2026-10-23-gpt4o-original-shutdown':['2026-openai-gpt4o-2024-snapshot-shutdown','same_event_same_source']
};
export function buildHistoryModel(catalog,vintage,sourceFiles,sourceCommit){
  assert(catalog?.schema==='fsl/historical-release-catalog/v0.9'&&catalog.catalog_review_timezone==='Asia/Taipei','history source schema mismatch');
  assert(vintage?.schema==='fsl/vintage-catalog/0.8.3'&&vintage.calendar_timezone==='Asia/Taipei','vintage source schema mismatch');
  const cutoff=dateOnly(catalog.catalog_reviewed_on);
  assert(vintage.catalog_checked_on===cutoff,'source vintage mismatch');
  const sources=catalog.sources.map(s=>{
    assert(id(s.source_id)&&providers.includes(s.publisher)&&['dated_announcement','dated_change_log','dated_release_notes'].includes(s.document_kind)&&['article_date','dated_subsection'].includes(s.date_basis),'invalid source metadata');
    assert(dateOnly(s.published_on)<=dateOnly(s.first_captured_on)&&s.first_captured_on<=cutoff,'invalid source chronology');
    return {id:s.source_id,publisher:s.publisher,url:httpsUrl(s.url),published_on:s.published_on,first_captured_on:s.first_captured_on,
      document_kind:s.document_kind,date_basis:s.date_basis,date_precision:'day',external_rechecked:false,external_payload_sha256:null,
      evidence_boundary:evidenceBoundary};
  });
  const lookup=new Map(sources.map(s=>[s.id,s]));
  assert(lookup.size===sources.length,'duplicate source ID');
  const events=catalog.events.map(e=>{
    const s=lookup.get(e.source_id);
    assert(id(e.event_id)&&s&&e.provider===s.publisher&&kinds.includes(e.kind)&&identifiers.includes(e.identifier_kind)&&availability.includes(e.availability_at_event),'invalid event identity');
    assert(nonempty(e.model_key)&&nonempty(e.claim)&&nonempty(e.proof_limit)&&Array.isArray(e.channels)&&e.channels.length>0&&e.channels.every(c=>channels.includes(c))&&new Set(e.channels).size===e.channels.length,'invalid event context');
    assert(dateOnly(e.occurred_on)<=cutoff,'event after catalog cutoff');
    assert((e.kind==='api_price_quote')===Boolean(e.price),'price/event kind mismatch');
    return {id:e.event_id,source_id:s.id,provider:e.provider,model_key:e.model_key,identifier_kind:e.identifier_kind,kind:e.kind,
      occurred_on:e.occurred_on,published_on:s.published_on,first_captured_on:s.first_captured_on,date_precision:'day',effective_until:null,
      availability_at_event:e.availability_at_event,channels:[...e.channels],claim:e.claim,proof_limit:e.proof_limit,source_url:s.url,
      evidence_class:'recorded_public_assertion',external_rechecked:false,independently_measured:false,current_availability:null,price:e.price?normalizePrice(e.price):null};
  }).sort((a,b)=>cmp(b.occurred_on,a.occurred_on)||cmp(a.id,b.id));
  const byId=new Map(events.map(e=>[e.id,e]));assert(byId.size===events.length,'duplicate event ID');
  const anchors=vintage.assertions.map(a=>{
    const m=anchorMap[a.assertion_id],e=m&&byId.get(m[0]);
    assert(e&&a.source_grade==='provider_primary'&&a.evidence_status==='public_page_read_now'&&a.source_url===e.source_url,'anchor identity/source mismatch');
    assert(dateOnly(a.event_effective_on)===e.occurred_on&&dateOnly(a.published_on)===e.published_on&&dateOnly(a.first_captured_on)===e.first_captured_on&&a.effective_until===null,'anchor date mismatch');
    if(a.price)assert(e.price&&a.price.service==='api'&&a.price.input_usd_per_million===e.price.uncached_input&&a.price.output_usd_per_million===e.price.output,'anchor quote mismatch');
    else assert(a.kind!=='price_quote','anchor price missing');
    return {id:a.assertion_id,event_id:e.id,relation:m[1],kind:a.kind,subject_id:a.subject_id,occurred_on:a.event_effective_on,
      published_on:a.published_on,first_captured_on:a.first_captured_on,source_url:a.source_url,claim:a.claim_summary,
      independent_confirmation:false,counts_as_event:false,external_rechecked:false};
  });
  assert(anchors.length===Object.keys(anchorMap).length&&new Set(anchors.map(a=>a.id)).size===anchors.length,'anchor coverage mismatch');
  const model={schema_version:'1.0.0',stage:'P3C',status:'retrospective_history_preview',production_ready:false,
    source_commit:sourceCommit,source_files:sourceFiles,catalog_cutoff:cutoff,capture_calendar_timezone:'Asia/Taipei',
    date_contract:{occurred_on:'publisher calendar date of recorded event',published_on:'recorded source publication or dated subsection',first_captured_on:'FSL recorded first capture date',effective_until:'unknown unless explicitly supplied',cutoff_inclusive:true,
      captured:'event occurred and source published and captured by cutoff',retrospective:'event occurred by cutoff; later capture allowed and disclosed'},
    counts:{events:events.length,source_records:sources.length,distinct_source_urls:new Set(sources.map(s=>s.url)).size,anchors:anchors.length,price_quotes:events.filter(e=>e.price).length,
      external_sources_rechecked:0,independent_measurements:0},
    sources,events,anchors,summary:summarizeHistory(events),
    limits:{historical_coverage:'selected_catalog_only',external_source_content_verified:false,source_payload_hash_available:false,complete_year_coverage:false,availability_interpolated:false,price_interpolated:false,capability_trend_computed:false,news_editions_created:false}};
  return validateHistoryModel(model);
}
export function validateHistoryModel(model){
  assert(model?.schema_version==='1.0.0'&&model.stage==='P3C'&&model.production_ready===false&&model.counts.external_sources_rechecked===0&&model.counts.independent_measurements===0,'invalid history boundary');
  const cutoff=dateOnly(model.catalog_cutoff);
  assert(/^[a-f0-9]{40}$/.test(model.source_commit)&&model.source_files.length===2&&model.source_files.every(f=>hex64.test(f.sha256)&&/^[a-f0-9]{40}$/.test(f.git_blob_sha)&&f.external_rechecked===false),'invalid source pin');
  assert(model.limits.external_source_content_verified===false&&model.limits.source_payload_hash_available===false&&model.limits.complete_year_coverage===false&&model.limits.availability_interpolated===false&&model.limits.price_interpolated===false&&model.limits.capability_trend_computed===false&&model.limits.news_editions_created===false,'history boundary violation');
  const sources=new Map(model.sources.map(s=>[s.id,s]));
  assert(sources.size===model.sources.length,'duplicate source');
  for(const s of model.sources){
    assert(id(s.id)&&providers.includes(s.publisher)&&s.external_rechecked===false&&s.external_payload_sha256===null&&s.date_precision==='day'&&s.evidence_boundary===evidenceBoundary,'source verification boundary');
    assert(dateOnly(s.published_on)<=dateOnly(s.first_captured_on)&&s.first_captured_on<=cutoff,'source date order');
    httpsUrl(s.url);
  }
  const events=new Map(model.events.map(e=>[e.id,e]));
  assert(events.size===model.events.length,'duplicate event');
  for(const e of model.events){
    const s=sources.get(e.source_id);
    assert(s&&id(e.id)&&e.source_url===s.url&&e.provider===s.publisher&&e.published_on===s.published_on&&e.first_captured_on===s.first_captured_on,'event source binding');
    assert(dateOnly(e.occurred_on)<=cutoff&&e.date_precision==='day'&&e.effective_until===null&&e.current_availability===null&&e.external_rechecked===false&&e.independently_measured===false&&e.evidence_class==='recorded_public_assertion','event evidence boundary');
    assert(kinds.includes(e.kind)&&availability.includes(e.availability_at_event)&&identifiers.includes(e.identifier_kind)&&nonempty(e.claim)&&nonempty(e.proof_limit),'invalid event context');
    assert((e.kind==='api_price_quote')===(e.price!==null),'price kind mismatch');
    if(e.price){const p=e.price;assert(p.currency==='USD'&&p.unit==='per_million_tokens'&&p.billing_product==='api'&&p.validity==='historical_point_quote_only'&&decimal(p.uncached_input)&&decimal(p.output)&&(p.cached_input===null||decimal(p.cached_input))&&p.effective_until===null&&p.current_price===false&&p.continuous_series===false&&p.matched_task_cost===false,'price evidence boundary');}
  }
  assert(new Set(model.anchors.map(a=>a.id)).size===model.anchors.length,'duplicate anchor');
  for(const a of model.anchors){const e=events.get(a.event_id);assert(e&&anchorMap[a.id]?.[0]===a.event_id&&anchorMap[a.id]?.[1]===a.relation&&a.source_url===e.source_url&&a.occurred_on===e.occurred_on&&a.published_on===e.published_on&&a.first_captured_on===e.first_captured_on&&a.counts_as_event===false&&a.independent_confirmation===false&&a.external_rechecked===false,'anchor is not independent event or confirmation');}
  assert(model.counts.events===model.events.length&&model.counts.source_records===model.sources.length&&model.counts.distinct_source_urls===new Set(model.sources.map(s=>s.url)).size&&model.counts.anchors===model.anchors.length&&model.counts.price_quotes===model.events.filter(e=>e.price).length,'history count mismatch');
  assert(JSON.stringify(model.summary)===JSON.stringify(summarizeHistory(model.events)),'summary denominator mismatch');
  return model;
}
