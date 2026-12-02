// SPDX-License-Identifier: Apache-2.0
// Bounded read-only DCQ-ORIIT v0.2 observation audit. No network or model actions.
const counts = {"L":4,"O":6,"C":6,"D":12,"B":5,"S":7,"G":8,"P":6,"Y":8,"E":10,"A":8};
const roles = {"L":"gate","O":"classification","C":"measurement","D":"measurement","B":"classification","S":"condition","G":"classification","P":"condition","Y":"classification","E":"measurement","A":"measurement"};
const COMMON = ["scope","rights","provenance","evaluator_validity"];
const DEPTH = {"L0":["authorized_operation","operation_receipt"],"L1":["ai_research_contribution","controlled_research","result_receipt","followup_research"],"L2":["initial_research","verified_successor_gain","continuity","successor_contribution","matched_comparison","positive_research_effect","independent_review"],"L3":["meta_object","method_revision","positive_method_effect","cross_cycle_reliability","evaluator_bridge"]};
const TRACKS = ["claim_registry","product_comparison","research_lineage","evaluator_quality"];
const CLASSES = ["unobserved","provider_claim","provider_demo","user_experience","synthetic_fixture","recorded_observational","repeatable_test","independent_replication"];
const STATUS = ["pass","fail","unknown"];
const LIMITS = ["Read-only structural and recorded-assertion audit; no external factual verification, scientific certification, or model operations.","Single immutable snapshot only; revision chains and arbitrary scale bridges are unsupported.","Equal-weight finite binary case bounds only; no statistical inference, causal estimator, or dedicated estimators for all 36 measurement axes.","Recorded independence, rights, contamination, internal attribution and resource declarations require external review."];
function requiredGates(level){return [...COMMON,...(level==="L3"?DEPTH.L2:[]),...DEPTH[level]]}

function catalogCheck(c){
 if(c.schema_version!=="0.2"||!Array.isArray(c.entries)||c.entries.length!==80||Object.keys(c.dimensions).length!==11||Object.entries(counts).some(([k,v])=>c.dimensions[k]!==v)||!Array.isArray(c.source_manifest)||c.source_manifest.length!==10||new Set(c.source_manifest.map(s=>s.path)).size!==10)throw Error("catalog size/version/manifest");
 const expected=Object.entries(counts).flatMap(([d,n])=>Array.from({length:n},(_,i)=>d+(d==="L"?String(i):String(i+1).padStart(2,"0"))));
 const got=new Set(c.entries.map(x=>x.id));
 if(got.size!==80||expected.some(id=>!got.has(id)))throw Error("catalog IDs");
 const totals={classification:0,condition:0,measurement:0,gate:0};
 for(const x of c.entries){if(x.dimension!==x.id[0]||x.role!==roles[x.dimension]||x.value!==null||x.status!==({classification:"unclassified",condition:"not_assessed",measurement:"not_measured",gate:"not_assessed"}[x.role])||!x.label_zh||!x.applicability||!c.source_manifest.some(s=>s.path===x.source_path&&s.git_blob_sha===x.source_blob_sha))throw Error("catalog entry "+x.id);totals[x.role]++}
 for(const k of Object.keys(totals))if(totals[k]!==c.role_counts[k])throw Error("role count");
 return totals
}

function shape(s,v,p="$"){
 if(s.anyOf){if(!s.anyOf.some(x=>{try{shape(x,v,p);return true}catch{return false}}))throw Error(p+": anyOf");return}
 if(Object.hasOwn(s,"const")&&v!==s.const)throw Error(p+": const");
 if(s.enum&&!s.enum.includes(v))throw Error(p+": enum");
 if(s.type==="null"&&v!==null)throw Error(p+": null");
 if(s.type==="string"){if(typeof v!=="string"||v.length<(s.minLength??0)||v.length>(s.maxLength??Infinity)||(s.pattern&&!new RegExp(s.pattern).test(v)))throw Error(p+": string");}
 if(s.type==="integer"&&(!Number.isSafeInteger(v)||v<(s.minimum??-Infinity)||v>(s.maximum??Infinity)))throw Error(p+": integer");
 if(s.type==="array"){if(!Array.isArray(v)||v.length<(s.minItems??0)||v.length>(s.maxItems??Infinity))throw Error(p+": array");if(s.uniqueItems&&new Set(v.map(x=>JSON.stringify(x))).size!==v.length)throw Error(p+": duplicate item");v.forEach((x,i)=>shape(s.items,x,p+"["+i+"]"))}
 if(s.type==="object"){if(v===null||typeof v!=="object"||Array.isArray(v))throw Error(p+": object");for(const k of s.required??[])if(!Object.hasOwn(v,k))throw Error(p+": missing "+k);for(const k of Object.keys(v)){if(!Object.hasOwn(s.properties,k))throw Error(p+": unexpected "+k);shape(s.properties[k],v[k],p+"."+k)}}
}

function index(xs,key){const m=new Map();for(const x of xs){if(m.has(x[key]))throw Error("duplicate "+key+": "+x[key]);m.set(x[key],x)}return m}

function stamp(s){if(typeof s!=="string"||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString()!==s.replace("Z",".000Z"))throw Error("invalid UTC timestamp");return s}

function allStatus(a){if(!a.length)throw Error("empty gate set");return a.includes("fail")?"fail":a.includes("unknown")?"unknown":"pass"}

function sameSet(a,b){return a.length===b.length&&a.every(x=>b.includes(x))}

function audit(doc,sch,asOf,mode="strict_known_at_time"){
 const invalid=error=>({structure_status:"invalid",recorded_gate_status:null,review_readiness:"not_ready",scientific_certification:"not_performed",error:String(error.message??error),limitations:LIMITS});
 try{
  shape(sch,doc);stamp(asOf);if(!["strict_known_at_time","retrospective_reconstruction"].includes(mode))throw Error("mode");
  const s=doc.study;const kind=s.dataset_kind;const start=stamp(s.window_start),end=stamp(s.window_end);if(stamp(s.registered_at)>start||start>end)throw Error("study chronology");
  const fs=index(doc.frames,"frame_id"),es=index(doc.evidence,"evidence_id");index(doc.claims,"claim_id");
  const inWindow=x=>stamp(x)>=start&&x<=end;
  for(const f of fs.values()){
   const arms=index(f.arms,"arm_id");index(f.comparisons,"comparison_id");
   for(const c of f.comparisons){if(c.reference_arm===c.candidate_arm||!arms.has(c.reference_arm)||!arms.has(c.candidate_arm))throw Error("invalid comparison arms")}
  }
  function refs(ids,fid){return ids.map(i=>{const e=es.get(i);if(!e||e.frame_id!==fid)throw Error("unresolved/cross-frame evidence "+i);return e})}
  for(const e of es.values()){
   if(!fs.has(e.frame_id))throw Error("unknown evidence frame");
   if(kind==="synthetic"&&e.evidence_class!=="synthetic_fixture"&&e.evidence_class!=="unobserved"||kind==="recorded"&&e.evidence_class==="synthetic_fixture")throw Error("synthetic/recorded mixing");
   const ts=[e.occurred_at,e.available_at,e.recorded_at];ts.filter(x=>x!==null).forEach(stamp);
   if(ts[0]&&ts[1]&&ts[0]>ts[1]||ts[1]&&ts[2]&&ts[1]>ts[2]||ts[0]&&ts[2]&&ts[0]>ts[2])throw Error("evidence chronology");
   refs(e.depends_on,e.frame_id);
  }
  const visibleMemo=new Map(),visiting=new Set();
  function visible(e){
   if(visibleMemo.has(e.evidence_id))return visibleMemo.get(e.evidence_id);
   if(visiting.has(e.evidence_id))throw Error("cyclic evidence dependency");visiting.add(e.evidence_id);
   const parents=refs(e.depends_on,e.frame_id).map(visible);
   const own=!!(e.occurred_at&&e.available_at&&e.recorded_at&&e.occurred_at<=asOf&&e.available_at<=asOf&&(mode==="retrospective_reconstruction"||e.recorded_at<=asOf));
   const v=own&&parents.every(Boolean);visiting.delete(e.evidence_id);visibleMemo.set(e.evidence_id,v);return v;
  }
  for(const e of es.values())visible(e);
  function usable(e,token,independent=false,notBefore=null){
   if(!visible(e)||!e.supports.includes(token)||notBefore&&e.occurred_at<notBefore)return false;
   if(kind==="synthetic")return e.evidence_class==="synthetic_fixture";
   return (independent?["repeatable_test","independent_replication"]:["recorded_observational","repeatable_test","independent_replication"]).includes(e.evidence_class)&&!!(e.source_ref&&e.trial_ref&&e.artifact_sha256)&&(!independent||!!e.review_ref);
  }
  const observations=new Map();
  for(const o of doc.observations){
   const f=fs.get(o.frame_id);if(!f||!f.cases.includes(o.case_id)||!f.arms.some(a=>a.arm_id===o.arm_id)||!inWindow(o.observed_at))throw Error("observation outside frame/window");
   const key=[o.frame_id,o.arm_id,o.case_id].join(":");if(observations.has(key))throw Error("duplicate arm-case");
   const rr=refs(o.evidence_refs,o.frame_id);
   const outcome=o.observed_at<=asOf&&rr.some(e=>usable(e,"case:"+o.arm_id+":"+o.case_id,false,o.observed_at))?o.outcome:"unknown";
   observations.set(key,outcome);
  }
  const frames=[];const compMap=new Map();
  for(const f of fs.values()){
   const N=f.cases.length;
   const arms=f.arms.map(a=>{let q=0,r=0;for(const c of f.cases){const v=observations.get([f.frame_id,a.arm_id,c].join(":"));if(v==="qualified")q++;else if(v==="unqualified")r++;}return {arm_id:a.arm_id,qualified:q,unqualified:r,unknown:N-q-r,N,rate_bounds:{lower:[q,N],upper:[N-r,N]}}});
   const armMap=index(arms,"arm_id"),configs=index(f.arms,"arm_id");
   const comps=f.comparisons.map(c=>{
    const rr=refs(c.evidence_refs,f.frame_id),b=armMap.get(c.reference_arm),a=armMap.get(c.candidate_arm),bc=configs.get(b.arm_id),ac=configs.get(a.arm_id);
    const lower=a.qualified-b.qualified-b.unknown,upper=a.qualified+a.unknown-b.qualified;
    let eligibility="pass";const reasons=[];
    if(bc.evaluator_ref!==ac.evaluator_ref){eligibility="unknown";reasons.push("cross-version scale bridge unsupported")}
    const comparisonVisible=rr.some(e=>usable(e,"comparison:"+c.comparison_id,true));
    if(!comparisonVisible){eligibility="unknown";reasons.push("comparison receipt unavailable at cutoff or ineligible")}
    else if(c.contamination==="contaminated"||c.comparability==="fail"||[bc,ac].some(x=>x.actual_cost!==null&&x.actual_cost>f.budget_cap)){eligibility="fail";reasons.push("recorded contamination, incompatibility or budget violation")}
    else if(c.contamination!=="clean"||c.comparability!=="pass"||[bc,ac].some(x=>x.actual_cost===null)){eligibility="unknown";reasons.push("comparison cost or conditions incomplete")}
    const computed=eligibility==="pass"?{lower:[lower,N],upper:[upper,N]}:null;
    const numerical=eligibility!=="pass"?"unknown":lower*10000>=c.min_delta_bps*N?"pass":upper*10000<c.min_delta_bps*N?"fail":"unknown";
    const out={comparison_id:c.comparison_id,purpose:c.purpose,eligibility,reasons,delta_bounds:computed,numerical_condition:numerical,min_delta_bps:c.min_delta_bps};
    compMap.set(f.frame_id+":"+c.comparison_id,out);return out
   });
   const visibleRows=[...es.values()].filter(e=>e.frame_id===f.frame_id&&visible(e));
   const trials=new Set(visibleRows.filter(e=>e.evidence_class==="independent_replication"&&e.trial_ref&&e.review_ref&&e.source_ref&&e.artifact_sha256).map(e=>e.trial_ref));
   frames.push({frame_id:f.frame_id,track:f.track,arms,comparisons:comps,distinct_reported_replication_trial_refs:trials.size,independence_verified:false});
  }
  const claims=doc.claims.map(c=>{
   const f=fs.get(c.frame_id);if(!f||!c.object_ids.every(o=>f.target_objects.includes(o))||!sameSet(c.subject_scope,f.subject_scope))throw Error("claim/frame scope conflict");
   const req=requiredGates(c.depth),gr=index(c.gate_records,"gate_id");for(const g of gr.values()){if(!req.includes(g.gate_id))throw Error("unexpected gate");refs(g.evidence_refs,c.frame_id);}
   const high=c.depth==="L2"||c.depth==="L3";
   function comparison(ref,purpose){if(ref===null)return null;const x=compMap.get(c.frame_id+":"+ref);if(!x||x.purpose!==purpose)throw Error("comparison reference/purpose conflict");return x}
   const rc=comparison(c.research_comparison_id,"research_effect"),mc=comparison(c.method_comparison_id,"method_effect");
   if(rc&&mc){const a=f.comparisons.find(x=>x.comparison_id===c.research_comparison_id),b=f.comparisons.find(x=>x.comparison_id===c.method_comparison_id);if(sameSet([a.reference_arm,a.candidate_arm],[b.reference_arm,b.candidate_arm]))throw Error("research and method effects require distinct declared contrasts")}
   const statuses=req.map(g=>{
    const row=gr.get(g);let status="unknown";let reasons=[];
    if(row&&row.status!=="unknown"){const ev=refs(row.evidence_refs,c.frame_id);if(ev.some(e=>usable(e,"claim:"+c.claim_id+":gate:"+g,high||["evaluator_validity","independent_review"].includes(g))))status=row.status;else reasons.push("missing qualifying visible evidence")}
    if(high&&f.track!=="research_lineage"&&g==="scope"){status="unknown";reasons.push("not research lineage track")}
    if(high&&c.subject_scope.every(x=>x==="B05")&&g==="continuity"){status="unknown";reasons.push("external-only scope")}
    if(c.object_ids.some(x=>x==="O04"||x==="O05")&&g==="scope"&&(f.visibility!=="internal_documented"||!row||!refs(row.evidence_refs,c.frame_id).some(e=>usable(e,"claim:"+c.claim_id+":internal_attribution",true)))){status=status==="fail"?"fail":"unknown";reasons.push("internal attribution not identified")}
    if(g==="meta_object"&&!c.object_ids.includes("O06")){status="fail";reasons.push("O06 absent")}
    if(["matched_comparison","positive_research_effect","positive_method_effect","evaluator_bridge"].includes(g)){
     const x=g==="positive_method_effect"||g==="evaluator_bridge"?mc:rc;
     const condition=!x?"unknown":x.eligibility==="fail"?"fail":x.eligibility!=="pass"?"unknown":g==="positive_research_effect"||g==="positive_method_effect"?x.numerical_condition:"pass";
     status=allStatus([status,condition]);if(condition!=="pass")reasons.push("comparison condition "+condition)
    }
    return {gate_id:g,status,reasons};
   });
   const result=allStatus(statuses.map(x=>x.status));
   return {claim_id:c.claim_id,depth:c.depth,object_ids:c.object_ids,subject_scope:c.subject_scope,recorded_gate_status:result,review_readiness:kind==="synthetic"?"synthetic_only":result==="pass"?"ready_for_external_review":"not_ready",scientific_certification:"not_performed",gates:statuses};
  });
  return {structure_status:"valid",dataset_kind:kind,mode,as_of:asOf,late_recorded_evidence:mode==="retrospective_reconstruction"?[...es.values()].filter(e=>visible(e)&&e.recorded_at>asOf).map(e=>e.evidence_id):[],frames,claims,review_readiness:kind==="synthetic"?"synthetic_only":claims.length&&claims.every(c=>c.review_readiness==="ready_for_external_review")?"ready_for_external_review":"not_ready",scientific_certification:"not_performed",limitations:LIMITS};
 }catch(e){return invalid(e)}
}

export {audit,catalogCheck,requiredGates,DEPTH};
