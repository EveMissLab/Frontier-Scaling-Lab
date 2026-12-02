// SPDX-License-Identifier: Apache-2.0
import {readFileSync} from 'node:fs';
import {audit,catalogCheck,requiredGates,DEPTH} from './audit.mjs';
function fixture(){
 const start="2026-12-03T01:00:00Z",end="2026-12-03T02:00:00Z",ts="2026-12-03T01:30:00Z";
 const f={frame_id:"f1",track:"research_lineage",subject_ref:"SYNTHETIC",boundary_ref:"boundary-v1",subject_scope:["B02"],target_objects:["O01","O06"],scope:"synthetic bounded research case",task_contract_ref:"tasks-v1",budget_contract_ref:"cost-v1",visibility:"black_box",cases:Array.from({length:10},(_,i)=>"c"+i),arms:[{arm_id:"b",configuration_ref:"old",evaluator_ref:"v1",actual_cost:10},{arm_id:"c",configuration_ref:"new",evaluator_ref:"v1",actual_cost:10}],cost_unit:"synthetic units",budget_cap:20,comparisons:[{comparison_id:"r",purpose:"research_effect",reference_arm:"b",candidate_arm:"c",min_delta_bps:1000,contamination:"clean",comparability:"pass",evidence_refs:["e1"]}]};
 const e={evidence_id:"e1",frame_id:"f1",evidence_class:"synthetic_fixture",occurred_at:ts,available_at:ts,recorded_at:ts,source_ref:null,trial_ref:null,artifact_sha256:null,review_ref:null,depends_on:[],supports:[...requiredGates("L3").map(g=>"claim:q1:gate:"+g),"comparison:r",...f.arms.flatMap(a=>f.cases.map(c=>"case:"+a.arm_id+":"+c))]};
 const observations=f.arms.flatMap(a=>f.cases.map((c,i)=>({frame_id:"f1",arm_id:a.arm_id,case_id:c,observed_at:ts,outcome:i<(a.arm_id==="b"?6:9)?"qualified":"unqualified",evidence_refs:["e1"],reason:"synthetic"})));
 const claim={claim_id:"q1",frame_id:"f1",depth:"L2",object_ids:["O01"],subject_scope:["B02"],research_comparison_id:"r",method_comparison_id:null,gate_records:requiredGates("L2").map(g=>({gate_id:g,status:"pass",evidence_refs:["e1"],reason:"synthetic"}))};
 return {schema_version:"0.2",study:{study_id:"s1",dataset_kind:"synthetic",preregistration_ref:"synthetic prereg",source_revision:"v0.2",registered_at:start,window_start:start,window_end:end},frames:[f],evidence:[e],observations,claims:[claim]};
}
function addMethodContrast(d){
 const f=d.frames[0],c=d.claims[0],e=d.evidence[0];
 c.depth="L3";c.object_ids=["O01","O06"];c.method_comparison_id="m";
 c.gate_records=requiredGates("L3").map(g=>({gate_id:g,status:"pass",evidence_refs:["e1"],reason:"synthetic"}));
 for(const [oldId,newId] of [["b","mb"],["c","mc"]]){
  f.arms.push({...f.arms.find(a=>a.arm_id===oldId),arm_id:newId,configuration_ref:"method-"+newId});
  const observations=d.observations.filter(o=>o.arm_id===oldId).map(o=>({...o,arm_id:newId}));d.observations.push(...observations);
  e.supports.push(...f.cases.map(x=>"case:"+newId+":"+x));
 }
 f.comparisons.push({...f.comparisons[0],comparison_id:"m",purpose:"method_effect",reference_arm:"mb",candidate_arm:"mc"});
 e.supports.push("comparison:m");
}
function runTests(sch,cat){
 const cut="2026-12-03T02:00:00Z", results=[];
 const check=(name,fn)=>{if(!fn())throw Error("TEST FAILED "+name);results.push(name)};
 const run=(change,mode="strict_known_at_time",asOf=cut)=>{const d=fixture();change?.(d);return audit(d,sch,asOf,mode)};
 const gate=r=>r.claims?.[0]?.recorded_gate_status;
 const comp=r=>r.frames?.[0]?.comparisons?.[0];
 check("catalog-80",()=>JSON.stringify(catalogCheck(cat))===JSON.stringify({classification:27,condition:13,measurement:36,gate:4}));
 check("Q09-01",()=>gate(run(d=>d.claims[0].gate_records=d.claims[0].gate_records.filter(x=>x.gate_id!=="successor_contribution")))==="unknown");
 check("Q09-02",()=>{const r=run(d=>{addMethodContrast(d);d.claims[0].gate_records=d.claims[0].gate_records.filter(g=>g.gate_id!=="initial_research")});return r.frames[0].comparisons[1].numerical_condition==="pass"&&gate(r)==="unknown"});
 check("Q09-03",()=>run(d=>d.claims[0].gate_records[0].status="not_applicable").structure_status==="invalid"&&gate(run(d=>d.claims[0].gate_records=[]))==="unknown");
 check("Q09-04",()=>{const r=run(d=>d.frames[0].arms[1].evaluator_ref="v2");return comp(r).delta_bounds===null&&gate(r)!=="pass"});
 check("Q09-05",()=>gate(run(d=>{d.frames[0].subject_scope=["B05"];d.claims[0].subject_scope=["B05"]}))!=="pass"&&run(d=>d.claims[0].subject_scope=["B01"]).structure_status==="invalid");
 check("Q09-06",()=>run(d=>d.study.dataset_kind="recorded").structure_status==="invalid");
 check("Q09-07",()=>{const r=run(d=>{d.study.dataset_kind="recorded";Object.assign(d.evidence[0],{evidence_class:"independent_replication",source_ref:"source1",trial_ref:"trial1",review_ref:"review",artifact_sha256:"a".repeat(64)});d.evidence.push({...d.evidence[0],evidence_id:"e2"});});return r.frames[0].distinct_reported_replication_trial_refs===1&&!r.frames[0].independence_verified});
 check("Q09-08",()=>gate(run(d=>{d.frames[0].target_objects.push("O05");d.claims[0].object_ids=["O05"];d.evidence[0].supports=["coverage"]}))!=="pass");
 check("Q09-09",()=>{const r=run(d=>{d.observations=d.observations.filter(o=>!(o.arm_id==="b"&&o.case_id==="c9"))});const b=r.frames[0].arms[0];return b.N===10&&b.unqualified===3&&b.unknown===1});
 check("Q09-10",()=>{const change=d=>d.evidence[0].recorded_at="2026-12-03T03:00:00Z";const a=run(change),b=run(change,"retrospective_reconstruction");return gate(a)==="unknown"&&gate(b)==="pass"&&b.late_recorded_evidence.includes("e1")});
 check("Q09-11",()=>{const r=run(d=>{d.observations=d.observations.filter(o=>!(o.arm_id==="b"&&o.case_id==="c9")&&!(o.arm_id==="c"&&["c7","c8"].includes(o.case_id)))});const c=comp(r);return c.delta_bounds.lower[0]===0&&c.delta_bounds.upper[0]===3&&c.numerical_condition==="unknown"&&gate(r)==="unknown"});
 check("Q09-12",()=>{const r=run();return gate(r)==="pass"&&r.review_readiness==="synthetic_only"&&r.scientific_certification==="not_performed"});
 check("duplicate observation",()=>run(d=>d.observations.push(d.observations[0])).structure_status==="invalid");
 check("unresolved evidence",()=>run(d=>d.observations[0].evidence_refs=["absent"]).structure_status==="invalid");
 check("cycle",()=>run(d=>d.evidence[0].depends_on=["e1"]).structure_status==="invalid");
 check("unknown source class cannot pass",()=>gate(run(d=>{d.study.dataset_kind="recorded";d.evidence[0].evidence_class="provider_claim"}))==="unknown");
 check("contamination",()=>gate(run(d=>d.frames[0].comparisons[0].contamination="contaminated"))==="fail");
 check("budget violation",()=>gate(run(d=>d.frames[0].arms[0].actual_cost=21))==="fail");
 check("invalid UTC calendar date",()=>run(d=>d.evidence[0].occurred_at="2026-02-30T01:00:00Z").structure_status==="invalid");
 check("wrong evidence purpose",()=>gate(run(d=>d.evidence[0].supports=["claim:q1:gate:scope"]))==="unknown");
 check("future observation ignored",()=>gate(run(d=>{},"strict_known_at_time","2026-12-03T01:15:00Z"))==="unknown");
 check("revision chains rejected",()=>run(d=>d.supersedes="old").structure_status==="invalid");
 check("nonfinite input",()=>run(d=>d.frames[0].budget_cap=Infinity).structure_status==="invalid");
 check("missing O06",()=>gate(run(d=>{d.claims[0].depth="L3";d.claims[0].gate_records=requiredGates("L3").map(g=>({gate_id:g,status:"pass",evidence_refs:["e1"],reason:"synthetic"}))}))==="fail");
 check("cutoff does not leak later comparison failure",()=>{const r=run(d=>{d.frames[0].comparisons[0].contamination="contaminated";d.evidence[0].recorded_at="2026-12-03T03:00:00Z"});return comp(r).eligibility==="unknown"&&gate(r)==="unknown"});
 check("claim-specific receipt",()=>gate(run(d=>d.claims[0].claim_id="other"))==="unknown");
 check("L3 complete synthetic distinct contrast",()=>gate(run(addMethodContrast))==="pass");
 check("L3 duplicate contrast rejected",()=>run(d=>{addMethodContrast(d);Object.assign(d.frames[0].comparisons[1],{reference_arm:"b",candidate_arm:"c"})}).structure_status==="invalid");
 return results;
}
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const result=runTests(read('../data/dcq_oriit_observation_schema_v0.2.json'),read('../data/dcq_oriit_indicator_catalog_v0.2.json'));
console.log(JSON.stringify({synthetic:true,passed:result.length,tests:result},null,2));
