// Input comes from validateReportLedger. Only projectReportArchive feeds the public site.
import {digest} from './news-registry.mjs';
import {eventPlacement,instant,periodWindow} from './news-periods.mjs';
import {reportDigest,reportId} from './report-model.mjs';

const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const kinds=['weekly','monthly','quarterly','annual'];
const aggregateFields=['editions','periods','superseded_editions','latest_closed','latest_interim',
  'cross_period_comparisons','overlapping_windows','published_editions'];

function verified(r){
  assert(r.report_sha256===reportDigest(r),'archive report digest mismatch');
  assert(kinds.includes(r.kind)&&Number.isSafeInteger(r.edition)&&r.edition>=1&&
    r.id===reportId(r.kind,r.period_id,r.edition),'invalid archive identity');
  const w=periodWindow(r.kind,r.period_id);
  assert(digest(w)===digest(r.window)&&digest(w)===digest(r.selection.window)&&
    r.selection.as_of===r.as_of&&r.selection_sha256===digest(r.selection),'invalid archive selection');
  const cutoff=instant(r.as_of);
  assert(cutoff>=instant(w.start_at)&&instant(r.generated_at)>=cutoff&&
    r.coverage.timing===(cutoff>=instant(w.end_exclusive_at)?'closed_period':'interim_period'),'invalid archive timing');
  const facts=r.sections.facts,refs=r.selection.eligible_event_refs;
  assert(Array.isArray(facts)&&new Set(facts.map(f=>f.event_id)).size===facts.length,'duplicate selected event');
  assert(facts.length===refs.length&&facts.length===r.coverage.eligible_events&&facts.every((f,i)=>{
    const ref=refs[i],placement=eventPlacement(f,w);
    return placement.inside&&placement.basis===f.placement_basis&&f.placement_basis===ref.placement_basis&&
      f.event_id===ref.event_id&&f.revision===ref.revision&&f.revision_sha256===ref.revision_sha256&&
      digest(f.source_refs)===digest(ref.source_refs);
  }),'fact and selection mismatch');
  const state=r.review_state??r.status;
  assert(r.publication_approved===false&&r.published_at===null&&
    (facts.length===0?r.status==='blocked_no_eligible_events'&&state===r.status:
      r.status==='draft'&&['draft','approved','rejected','withdrawn'].includes(state)),'invalid archive review state');
  return r;
}

const identity=r=>({id:r.id,sha256:r.report_sha256,as_of:r.as_of});
function compareVerified(a,b){
  const left=new Map(a.sections.facts.map(f=>[f.event_id,f]));
  const right=new Map(b.sections.facts.map(f=>[f.event_id,f]));
  const shared=[...left.keys()].filter(id=>right.has(id)).sort(cmp);
  const same=[],changed=[];
  for(const event_id of shared){
    const l=left.get(event_id),r=right.get(event_id);
    if(l.revision_sha256===r.revision_sha256)same.push(event_id);
    else changed.push({event_id,left_revision:l.revision,left_sha256:l.revision_sha256,
      right_revision:r.revision,right_sha256:r.revision_sha256});
  }
  const start=Math.max(instant(a.window.start_at),instant(b.window.start_at));
  const end=Math.min(instant(a.window.end_exclusive_at),instant(b.window.end_exclusive_at));
  return {
    left:identity(a),right:identity(b),
    window_overlap:start<end?{start_at:new Date(start).toISOString(),end_exclusive_at:new Date(end).toISOString()}:null,
    same_cutoff:instant(a.as_of)===instant(b.as_of),same_registry:a.registry_sha256===b.registry_sha256,
    counts:{left:left.size,right:right.size,shared_event_ids:shared.length,
      distinct_event_ids:left.size+right.size-shared.length,same_revision:same.length,different_revision:changed.length},
    shared_same_revision:same,shared_different_revision:changed,
    left_only:[...left.keys()].filter(id=>!right.has(id)).sort(cmp),
    right_only:[...right.keys()].filter(id=>!left.has(id)).sort(cmp),
    limits:{not_a_capability_trend:true,absence_not_proof_of_no_event:true,revision_difference_not_necessarily_real_world_change:true}
  };
}
export function compareReportSnapshots(left,right){
  return compareVerified(verified(left),verified(right));
}

// Derive exact subperiod references from the long report's own cutoff. No short report
// is required. Ties on a calendar day use event ID order and imply no intraday ordering.
function calendarBreakdown(report){
  const yearly=report.kind==='annual',kind=yearly?'quarterly':'monthly';
  const year=report.period_id.slice(0,4),firstMonth=Number(report.window.start.slice(5,7));
  const cutoff=instant(report.as_of);
  const intervals=Array.from({length:yearly?4:3},(_,i)=>{
    const period_id=year+'-'+(yearly?'Q'+(i+1):String(firstMonth+i).padStart(2,'0'));
    const w=periodWindow(kind,period_id);
    const timing=cutoff<instant(w.start_at)?'future_period':
      cutoff<instant(w.end_exclusive_at)?'interim_period':'closed_period';
    const event_refs=report.sections.facts.filter(f=>eventPlacement(f,w).inside).map(f=>({
      event_id:f.event_id,revision:f.revision,revision_sha256:f.revision_sha256,
      calendar_day:f.occurred_at===null?f.occurred_on:new Date(instant(f.occurred_at)).toISOString().slice(0,10),
      placement_basis:f.placement_basis
    })).sort((a,b)=>cmp(a.calendar_day,b.calendar_day)||cmp(a.event_id,b.event_id));
    return {period_id,timing,event_refs};
  });
  assert(intervals.reduce((n,x)=>n+x.event_refs.length,0)===report.sections.facts.length,'incomplete calendar partition');
  return {edition_id:report.id,report_sha256:report.report_sha256,interval_kind:kind,intervals};
}

export function buildReportArchive(reports){
  const ids=new Set(),latest=new Map(),lineage=[];
  for(const r of reports){
    verified(r);
    assert(!ids.has(r.id),'duplicate archive identity');
    const key=r.kind+'/'+r.period_id,prev=latest.get(key);
    assert(prev?r.edition===prev.edition+1&&r.previous_edition_sha256===prev.report_sha256&&
      instant(r.as_of)>=instant(prev.as_of)&&instant(r.generated_at)>=instant(prev.generated_at)&&
      typeof r.correction_reason==='string'&&r.correction_reason.trim().length>0:
      r.edition===1&&r.previous_edition_sha256===null&&r.correction_reason===null,'invalid archive lineage');
    ids.add(r.id);latest.set(key,r);
    lineage.push({id:r.id,kind:r.kind,period_id:r.period_id,edition:r.edition,report_sha256:r.report_sha256,
      previous_id:prev?.id??null,previous_sha256:r.previous_edition_sha256,as_of:r.as_of,generated_at:r.generated_at,
      timing:r.coverage.timing,review_state:r.review_state??r.status,selected_events:r.sections.facts.length});
  }
  const current=[...latest.values()].sort((a,b)=>kinds.indexOf(a.kind)-kinds.indexOf(b.kind)||cmp(a.period_id,b.period_id));
  const comparisons=[];
  for(let i=0;i<current.length;i++){
    for(let j=i+1;j<current.length;j++){
      if(current[i].kind!==current[j].kind)comparisons.push(compareVerified(current[i],current[j]));
    }
  }
  const eventIds=new Set(),revisionIds=new Set();
  for(const r of current)for(const f of r.sections.facts){
    eventIds.add(f.event_id);
    revisionIds.add(f.event_id+'/'+f.revision_sha256);
  }
  const counts={
    editions:reports.length,periods:current.length,superseded_editions:reports.length-current.length,
    latest_closed:current.filter(r=>r.coverage.timing==='closed_period').length,
    latest_interim:current.filter(r=>r.coverage.timing==='interim_period').length,
    cross_period_comparisons:comparisons.length,overlapping_windows:comparisons.filter(c=>c.window_overlap!==null).length,
    selected_event_occurrences:current.reduce((n,r)=>n+r.sections.facts.length,0),
    distinct_selected_events:eventIds.size,distinct_selected_revisions:revisionIds.size,published_editions:0
  };
  const body={schema_version:'1.0.0',stage:'P4C',status:'internal_unpublished_archive',counts,lineage,
    latest_ids:current.map(r=>r.id),comparisons,
    calendar_breakdowns:current.filter(r=>['quarterly','annual'].includes(r.kind)).map(calendarBreakdown),
    limits:{publication_enabled:false,coverage:'selected_draft_snapshots_only',global_event_coverage:null,capability_score:null}};
  return {...body,archive_sha256:digest(body)};
}

export function projectReportArchive(archive){
  const {archive_sha256,...body}=archive;
  assert(digest(body)===archive_sha256,'archive digest mismatch');
  const counts=Object.fromEntries(aggregateFields.map(key=>[key,archive.counts[key]]));
  const latest=new Set(archive.latest_ids);
  assert(Object.values(counts).every(n=>Number.isSafeInteger(n)&&n>=0)&&counts.published_editions===0&&
    counts.editions===archive.lineage.length&&counts.periods===latest.size&&
    counts.latest_closed+counts.latest_interim===counts.periods&&counts.superseded_editions===counts.editions-counts.periods&&
    counts.cross_period_comparisons===archive.comparisons.length&&counts.overlapping_windows<=counts.cross_period_comparisons,
    'invalid archive aggregate');
  return {schema_version:'1.0.0',stage:'P4C',status:'aggregate_archive_preview',production_ready:false,counts,
    periods:kinds.map(kind=>({kind,editions:archive.lineage.filter(r=>r.kind===kind).length,
      latest_periods:archive.lineage.filter(r=>r.kind===kind&&latest.has(r.id)).length,published_editions:0})),
    limits:{edition_bodies_projected:false,event_references_projected:false,individual_report_hashes_projected:false,
      publication_enabled:false,global_event_coverage:null,capability_score:null}};
}
