// SDIEB-09: replay trusted, pinned research artifacts only.
"use strict";
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const PINS=["2b17a48d3b0cc923433b5e5aaf9bcf621f5b2ba8","c5fc1d218d23172003192420294764ea5203c515","02c91b821843fcd379af14a80b000fdab0b968c3","c599239292ffc188ada9ed8d45a93f86b8c50a1b","ddcb0b2f548b11f915f3e259a30a5137c158e46f","b26f82495ea20e12939ac1c7754ae5c6d5862da0","de06b59ac89098bdd4525c0f4d3af65ea833dd30","2f3ce262d277a0066772e9ff466b0b764481a290","fd58ede38529c6329f04b6b6e9d171e7d318f045"];
const EXPECTED=[1811,13354,26683,80902,8918,8001,12619,10115,2691];
function eq(a,b){if(a!==b)throw Error("ASSERT "+String(a)+" != "+String(b))}

function block(s){return s.match(/```javascript\n([\s\S]*?)\n```/)[1]}

function mod(s,names){return Function(block(s).replace(/console\.log\(tests\(\)\);(?:\nconsole\.log\(JSON\.stringify\(summary\(\)\)\);)?\s*$/,"return {"+names.join(",")+"};"))()}

function nat(x,max){return Number.isSafeInteger(x)&&x>=0&&x<=max}

function dense(x,n){return Array.isArray(x)&&x.length===n&&Array.from({length:n},(_,i)=>Object.prototype.hasOwnProperty.call(x,i)).every(Boolean)}

function residual(cap,low){
 if(!dense(cap,6)||!dense(low,6)||!cap.every(x=>nat(x,8))||!low.every(x=>nat(x,8)))return {status:"UNKNOWN_OR_INVALID"};
 if(low.some((x,i)=>x>cap[i]))return {status:"BLOCKED"};
 return {status:"KNOWN",available:cap.map((x,i)=>x-low[i])};
}

function id(x){return typeof x==="string"&&/^[a-z][a-z0-9-]{0,63}$/.test(x)}

function guardedHandoff(handoff,g,r,now,grantId,receiptId){
 if(!id(grantId))return "UNKNOWN_OR_INVALID";
 if(!r||receiptId!==grantId)return handoff(g,null,now);
 return handoff(g,r,now);
}

function assessClaim(e){
 // Flags represent externally adjudicated empirical evidence, not an automatic test of reality.
 if(!e||typeof e!=="object"||Array.isArray(e)||Object.keys(e).length!==3||!["EMPIRICAL","SYNTHETIC","THEORETICAL","MISSING"].includes(e.origin)||!["P","F","U"].includes(e.scope)||!["P","F","U"].includes(e.result))return "INVALID";
 if(e.origin!=="EMPIRICAL"||e.scope!=="P"||e.result==="U")return "UNRESOLVED";
 return e.result==="P"?"SUPPORTED_IN_SCOPE":"COUNTEREVIDENCE_IN_SCOPE";
}

function conjunction(states){
 const opts=["SUPPORTED_IN_SCOPE","COUNTEREVIDENCE_IN_SCOPE","UNRESOLVED"];
 if(!Array.isArray(states)||states.length===0||states.length>12||!dense(states,states.length)||!states.every(s=>opts.includes(s)))return "INVALID";
 return states.includes("COUNTEREVIDENCE_IN_SCOPE")?"CONJUNCTION_FAILS_IN_SCOPE":states.every(s=>s==="SUPPORTED_IN_SCOPE")?"CONJUNCTION_SUPPORTED_IN_SCOPE":"UNRESOLVED";
}

function audit(sources){
 eq(sources.length,9);
 const replay=[];let summary;
 for(let i=0;i<9;i++){
   const c=sources[i],p=c.replace(/```[\s\S]*?```/g,"").replace(/^(?: {4}|\t).*$/gm,"");
   eq(!/[\u0000\uFFFD\r]/.test(c)&&c.endsWith("\n"),true);
   eq(!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(c),true);
   eq(p.split("\n").filter(l=>l==="$$").length%2,0);
   eq(p.split("\n").every(l=>l==="$$"||(l.match(/(?<!\\)\$/g)||[]).length%2===0)&&!/\\[\[\]()]/.test(p),true);
   const out=[];Function("console",block(c))({log:x=>out.push(x)});
   eq(out.length,i===8?2:1);const n=Object.values(out[0]).reduce((a,b)=>a+b,0);
   eq(n,EXPECTED[i]);replay.push({round:i,checks:out[0],total:n});
   if(i===8)summary=JSON.parse(out[1]);
 }
 const a=mod(sources[1],["necessity","choose"]),v5=mod(sources[5],["assess"]),b=mod(sources[6],["solve","fixture"]),c=mod(sources[7],["solve","fixture","handoff"]),d=mod(sources[8],["bridge","step","initial","row"]);
 const cross=d.bridge(sources.slice(0,8));eq(JSON.stringify(cross),JSON.stringify({demand:26,capital:26,finance:12,reservation:36}));
 const x1={necessity:a.necessity("P","P"),choice:a.choose({state:"P",price:2,value:10},{state:"P",price:8,value:20},20).choice};eq(x1.necessity,"LOW_SUFFICIENT");eq(x1.choice,"HIGH");
 const q={...b.fixture("a"),lowTime:2,highTime:2,deadline:4},v=b.solve([q],Array(6).fill(1),Array(6).fill(1),20);eq(v.code,"C");
 const x=c.fixture();x.nodes=x.nodes.map(n=>({...n,power:1}));x.holds=[{node:"a",epoch:1,lo:2,hi:4}];x.jobs=[{...x.jobs[0],run:1,cleanup:1,deadline:2}];x.power=Array(6).fill(1);x.budget=20;
 const y=c.solve(x),combined=v.lowReserved.map((n,i)=>n+y.power[i]);eq(y.jobs,1);eq(combined.some((n,i)=>n>x.power[i]),true);
 const fixed=c.solve({...x,power:residual(x.power,v.lowReserved).available});
 eq(fixed.status,"KNOWN");eq(fixed.jobs,0);eq(fixed.power.every((n,i)=>n+v.lowReserved[i]<=x.power[i]),true);
 const x2={low:v.lowReserved,backfillPower:y.power,combined,capacity:x.power,guardedPower:fixed.power,unguardedJobs:y.jobs,guardedJobs:fixed.jobs};
 const grant={node:"a",epoch:2,job:"j",start:0,cutoff:4},receipt={node:"a",epoch:2,job:"j",at:2,proof:"P",kind:"READY_FOR_HIGH"};
 const old=c.handoff(grant,receipt,2),newSame=c.handoff({...grant},receipt,2),rejected=guardedHandoff(c.handoff,grant,receipt,4,"grant-b","grant-a");
 eq(old,"READY_HIGH");eq(newSame,"READY_HIGH");eq(rejected,"QUARANTINE");eq(guardedHandoff(c.handoff,grant,receipt,2,"grant-a","grant-a"),"READY_HIGH");
 const x3={old,newSame,guardedMismatch:rejected};
 const r=d.step(d.initial(),d.row({reserve:1,demandO:20}),"DUAL",20,35);
 eq(r.status,"FUNDED");eq(r.unmetH,13);eq(r.soldH,0);eq(r.saving,10);
 const x4={financial:r.status,unmetH:r.unmetH,soldH:r.soldH,plannedSaving:r.saving,cash:r.projectedCash};
 const z=d.step(d.initial(),d.row({fitL:"U",fitF:"F"}),"DUAL",20,35);eq(z.unknownO,true);eq(z.soldO,0);
 const x5={unknownO:z.unknownO,soldO:z.soldO,eligibleO:z.eligibleO};
 const menu=[{cf:[80,90,100],terminal:100,bp:1000},{cf:[130,150,160],terminal:300,bp:1000}];
 const before=v5.assess(650,menu),after=v5.assess(650,[...menu,{cf:[250,250,250],terminal:300,bp:1000}]);eq(before.status,"ABOVE_SCENARIOS");eq(after.status,"WITHIN_SCENARIO_ENVELOPE");
 const x6={before:before.status,after:after.status};
 const counts={residual:0,grant:0,claim:0,conjunction:0,invalid:0};
 for(let cap=0;cap<=8;cap++)for(let l=0;l<=8;l++)for(let t=0;t<6;t++){
   const C=Array(6).fill(8),L=Array(6).fill(0);C[t]=cap;L[t]=l;const got=residual(C,L);
   eq(got.status,l>cap?"BLOCKED":"KNOWN");if(l<=cap){eq(got.available[t],cap-l);eq(got.available.every((n,i)=>n+L[i]===C[i]),true)}counts.residual++;
 }
 for(const gi of ["grant-a","grant-b"])for(const ri of ["grant-a","grant-b"])for(const now of [1,2,3,4,5,6])for(const at of [0,1,2,3,4,5,6])for(const proof of ["P","F","U"]){
   const out=guardedHandoff(c.handoff,grant,{...receipt,at,proof},now,gi,ri);
   const accept=gi===ri&&at<=now&&now<=4&&proof==="P";
   eq(out,accept?"READY_HIGH":now<4?"WAIT_OR_STOPPING":"QUARANTINE");counts.grant++;
 }
 for(const origin of ["EMPIRICAL","SYNTHETIC","THEORETICAL","MISSING"])for(const scope of ["P","F","U"])for(const result of ["P","F","U"]){
   eq(assessClaim({origin,scope,result}),origin==="EMPIRICAL"&&scope==="P"&&result!=="U"?(result==="P"?"SUPPORTED_IN_SCOPE":"COUNTEREVIDENCE_IN_SCOPE"):"UNRESOLVED");counts.claim++;
 }
 const states=["SUPPORTED_IN_SCOPE","COUNTEREVIDENCE_IN_SCOPE","UNRESOLVED"];
 for(const a of states)for(const b of states)for(const c of states)for(const d of states){
   const xs=[a,b,c,d];eq(conjunction(xs),xs.some(x=>x===states[1])?"CONJUNCTION_FAILS_IN_SCOPE":xs.every(x=>x===states[0])?"CONJUNCTION_SUPPORTED_IN_SCOPE":"UNRESOLVED");counts.conjunction++;
 }
 for(const a of [[null,[]],[Array(6),Array(6).fill(0)],[Array(6).fill(8),[0,0,0,0,0,-1]]]){eq(residual(...a).status,"UNKNOWN_OR_INVALID");counts.invalid++}
 eq(guardedHandoff(c.handoff,grant,receipt,2,null,"grant-a"),"UNKNOWN_OR_INVALID");counts.invalid++;
 eq(assessClaim({origin:"SYNTHETIC",scope:true,result:"P"}),"INVALID");counts.invalid++;
 eq(conjunction([]),"INVALID");counts.invalid++;
 eq(conjunction(Array(1)),"INVALID");counts.invalid++;
 return {parentSourceCount:9,replay,replayTotal:replay.reduce((s,v)=>s+v.total,0),cross,crossTotal:Object.values(cross).reduce((s,v)=>s+v,0),probes:{x1,x2,x3,x4,x5,x6},guardChecks:counts,guardTotal:Object.values(counts).reduce((s,v)=>s+v,0),summary};
}
const root=process.argv[2]||path.join(__dirname,"..");
const sources=PINS.map((p,i)=>{const b=fs.readFileSync(path.join(root,"SDIEB-0"+i+".md"));eq(crypto.createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex"),p);return new TextDecoder("utf-8",{fatal:true}).decode(b)});
console.log(JSON.stringify(audit(sources),null,2));
