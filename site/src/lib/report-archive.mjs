// Internal archive compares immutable report snapshots, never adds overlapping edition counts.
import {digest} from './news-registry.mjs';
import {instant} from './news-periods.mjs';
import {reportDigest} from './report-model.mjs';
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const kinds=['weekly','monthly','quarterly','annual'];
function verified(report){
 const {review_state,...body}=report;
 assert(body.report_sha256===reportDigest(body),'archive report digest mismatch');
 assert(Array.isArray(body.sections.facts)&&new Set(body.sections.facts.map(f=>f.event_id)).size===body.sections.facts.length,'duplicate selected event');
 return body;
}
export function compareReportSnapshots(left,right){
 const a=verified(left),b=verified(right);
 const l=new Map(a.sections.facts.map(f=>[f.event_id,f])),r=new Map(b.sections.facts.map(f=>[f.event_id,f]));
 const shared=[...l.keys()].filter(id=>r.has(id)).sort(cmp);
 const same=shared.filter(id=>l.get(id).revision_sha256===r.get(id).revision_sha256);
 const changed=shared.filter(id=>l.get(id).revision_sha256!==r.get(id).revision_sha256).map(event_id=>({event_id,left_revision:l.get(event_id).revision,left_sha256:l.get(event_id).revision_sha256,right_revision:r.get(event_id).revision,right_sha256:r.get(event_id).revision_sha256}));
 const start=Math.max(instant(a.window.start_at),instant(b.window.start_at)),end=Math.min(instant(a.window.end_exclusive_at),instant(b.window.end_exclusive_at));
 return {left:{id:a.id,sha256:a.report_sha256,as_of:a.as_of},right:{id:b.id,sha256:b.report_sha256,as_of:b.as_of},
   window_overlap:start<end?{start_at:new Date(start).toISOString(),end_exclusive_at:new Date(end).toISOString()}:null,
   same_cutoff:instant(a.as_of)===instant(b.as_of),same_registry:a.registry_sha256===b.registry_sha256,
   counts:{left:l.size,right:r.size,shared_event_ids:shared.length,distinct_event_ids:l.size+r.size-shared.length,same_revision:same.length,different_revision:changed.length},
   shared_same_revision:same,shared_different_revision:changed,left_only:[...l.keys()].filter(id=>!r.has(id)).sort(cmp),right_only:[...r.keys()].filter(id=>!l.has(id)).sort(cmp),
   limits:{not_a_capability_trend:true,absence_not_proof_of_no_event:true,revision_difference_not_necessarily_real_world_change:true}};
}
export function buildReportArchive(reports){
 const byId=new Map(),latest=new Map(),lineage=[];
 for(const r of reports){
   verified(r);assert(kinds.includes(r.kind)&&!byId.has(r.id),'invalid archive identity');
   const key=r.kind+'/'+r.period_id,prev=latest.get(key);
   assert(prev?r.edition===prev.edition+1&&r.previous_edition_sha256===prev.report_sha256:r.edition===1&&r.previous_edition_sha256===null,'invalid archive lineage');
   byId.set(r.id,r);latest.set(key,r);
   lineage.push({id:r.id,kind:r.kind,period_id:r.period_id,edition:r.edition,report_sha256:r.report_sha256,previous_id:prev?.id??null,previous_sha256:r.previous_edition_sha256,as_of:r.as_of,generated_at:r.generated_at,timing:r.coverage.timing,review_state:r.review_state??r.status,selected_events:r.sections.facts.length});
 }
 const current=[...latest.values()].sort((a,b)=>kinds.indexOf(a.kind)-kinds.indexOf(b.kind)||cmp(a.period_id,b.period_id));
 const comparisons=[];
 for(let i=0;i<current.length;i++)for(let j=i+1;j<current.length;j++)if(current[i].kind!==current[j].kind)comparisons.push(compareReportSnapshots(current[i],current[j]));
 const eventIds=new Set(),revisionIds=new Set();
 for(const r of current)for(const f of r.sections.facts){eventIds.add(f.event_id);revisionIds.add(f.event_id+'/'+f.revision_sha256);}
 const counts={editions:reports.length,periods:current.length,superseded_editions:reports.length-current.length,latest_closed:current.filter(r=>r.coverage.timing==='closed_period').length,latest_interim:current.filter(r=>r.coverage.timing==='interim_period').length,
   cross_period_comparisons:comparisons.length,overlapping_windows:comparisons.filter(c=>c.window_overlap!==null).length,
   selected_event_occurrences:current.reduce((n,r)=>n+r.sections.facts.length,0),distinct_selected_events:eventIds.size,distinct_selected_revisions:revisionIds.size,published_editions:0};
 const body={schema_version:'1.0.0',stage:'P4C',status:'internal_unpublished_archive',counts,lineage,latest_ids:current.map(r=>r.id),comparisons,limits:{publication_enabled:false,coverage:'selected_draft_snapshots_only',global_event_coverage:null,capability_score:null}};
 return {...body,archive_sha256:digest(body)};
}
export function projectReportArchive(archive){
 const {archive_sha256,...body}=archive;assert(digest(body)===archive_sha256,'archive digest mismatch');
 return {schema_version:'1.0.0',stage:'P4C',status:'aggregate_archive_preview',production_ready:false,
   counts:{editions:archive.counts.editions,periods:archive.counts.periods,superseded_editions:archive.counts.superseded_editions,latest_closed:archive.counts.latest_closed,latest_interim:archive.counts.latest_interim,cross_period_comparisons:archive.counts.cross_period_comparisons,overlapping_windows:archive.counts.overlapping_windows,published_editions:0},
   periods:kinds.map(kind=>({kind,editions:archive.lineage.filter(r=>r.kind===kind).length,latest_periods:archive.lineage.filter(r=>r.kind===kind&&archive.latest_ids.includes(r.id)).length,published_editions:0})),
   limits:{edition_bodies_projected:false,event_references_projected:false,individual_report_hashes_projected:false,publication_enabled:false,global_event_coverage:null,capability_score:null}};
}
