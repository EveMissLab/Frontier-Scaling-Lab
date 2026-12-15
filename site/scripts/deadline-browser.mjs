import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {deskModel} from '../src/lib/desk-model.mjs';
import {deadlineModel} from '../src/lib/deadline-model.mjs';
import {routingModel,exampleDirectory} from '../src/lib/routing-model.mjs';
import {official} from '../src/lib/routing-source.mjs';

export async function exerciseDeadlines({cdp,navigate,press}){
  const dir='deadline-browser',ctx=official();
  mkdirSync(dir,{recursive:true});
  await navigate(pathToFileURL(resolve('desk-output/Review.html')).href+'?deadlines=1');
  const run=async fn=>{
    const r=await cdp('Runtime.evaluate',{expression:'(async()=>{const get=id=>document.getElementById(id);'+fn+'})()',
      returnByValue:true,awaitPromise:true});
    assert.ok(!r.exceptionDetails,r.exceptionDetails?.exception?.description);
    return r.result.value;
  };
  const widths=[320,390,768,1024,1280];
  const metrics=width=>cdp('Emulation.setDeviceMetricsOverride',{width,height:960,deviceScaleFactor:1,mobile:false});
  const view=async width=>{
    const state=await run(`
      await document.fonts.ready;
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      return {inside:[...document.querySelectorAll("#timing, #timeList, .clockRow, #clockTools, #timeStats")].every(n=>{
        const bounds=n.getBoundingClientRect();
        return bounds.width>0&&bounds.left>=-1&&bounds.right<=innerWidth+1&&n.scrollWidth<=n.clientWidth+1;
      }),width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth+1};
    `);
    assert.deepEqual(state,{inside:true,width,overflow:false},'P5G layout '+width);
  };
  const stats=()=>run('return [...get("timeStats").querySelectorAll("b")].map(n=>Number(n.textContent))');
  const count=()=>run('return document.querySelectorAll(".clockRow").length');
  const filter=(id,value)=>run('get("'+id+'").value="'+value+'";get("'+id+'").onchange()');
  const step=h=>run('document.querySelector("[data-hour=\''+h+'\']").click()');
  await metrics(320);
  await run('get("timing").querySelector("summary").focus()');
  await press('Enter',13);
  assert.ok(await run('return get("timing").open&&get("timeStart").disabled&&get("timeOpen").hidden'));
  assert.deepEqual(await stats(),[0,0,0,0,0]);
  await run('get("timeMode").click()');
  assert.deepEqual(await stats(),[10,0,0,0,0]);
  await filter('timeRole','fidelity');assert.equal(await count(),2);await filter('timeRole','');
  await run('document.querySelector(".clockRow button").focus()');
  await press('Enter',13);
  assert.ok(await run('return get("handoff").open&&get("handoffJump").hidden&&get("handoffVerb").value==="accept"'));
  await run('get("handoffApply").click()');
  assert.ok(await run('return !get("handoff").open&&get("timeList").textContent.includes("已接手")'));
  await step(42);assert.deepEqual(await stats(),[0,10,0,0,0]);
  await run('get("timeLate").click()');assert.equal(await count(),0);
  await step(48);assert.deepEqual(await stats(),[0,0,10,0,0]);
  await filter('timeWho','editor');assert.equal(await count(),10);
  for(const width of widths){
    await metrics(width);await run('document.activeElement.blur();window.scrollTo(0,0)');await view(width);
    if(width===390||width===1280){
      const height=await run('return Math.ceil(get("timing").getBoundingClientRect().bottom+8)');
      const {data}=await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height,scale:1}});
      writeFileSync(resolve(dir,'deadline-'+width+'.png'),Buffer.from(data,'base64'));
    }
  }
  await metrics(320);
  assert.ok(await run('document.querySelector(".clockRow button").click();get("handoffVerb").value="return";'+
    'get("handoffApply").click();const d=get("handoff");return d.open&&get("handoffError").textContent.length>0&&d.scrollWidth<=d.clientWidth+1'));
  await run('get("handoffReason").value="fixture";get("handoffApply").click()');
  assert.equal(await count(),9);await filter('timeWho','');assert.equal(await count(),10);
  assert.deepEqual(await stats(),[0,1,9,0,0]);
  await step(72);assert.deepEqual(await stats(),[0,0,0,10,0]);
  const raw=await run('const make=URL.createObjectURL.bind(URL);URL.createObjectURL=b=>{window.output=b;return make(b);};'+
    'document.addEventListener("click",e=>{if(e.target.download)e.preventDefault();},true);get("timeSave").click();return await window.output.text()');
  const desk=deskModel(ctx.data),m=deadlineModel(ctx.data,exampleDirectory(ctx.directory.creators),desk,routingModel);
  const work=m.parse(raw,desk.blank(),Date.parse('2026-12-18T01:00:00Z'));
  assert.deepEqual(work.events.map(e=>e.verb),['accept','return']);
  const load=()=>run('const dt=new DataTransfer();dt.items.add(new File([window.output],"trial.json"));'+
    'get("timeFile").files=dt.files;await get("timeFile").onchange();return get("timeMessage").textContent');
  assert.match(await load(),/合併完成/);
  await run('get("timeMode").click()');
  assert.match(await load(),/未載入/);assert.equal(await count(),0);
  assert.ok(await run('return get("timeStart").disabled&&get("timeSave").disabled&&get("timeOpen").hidden'));
  const remote=await run('return performance.getEntriesByType("resource").filter(x=>/^https?:/.test(x.name)).length');
  assert.equal(remote,0);
  const report={stage:'P5G',status:'PASS',widths,screenshots:2,keyboard:true,mode_isolation:true,filters:true,
    accept:true,warning:true,editor:true,reason_required:true,return_overdue:true,final:true,file_roundtrip:true,remote_resources:remote};
  writeFileSync(resolve(dir,'browser.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report));
}
