import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {deskModel} from '../src/lib/desk-model.mjs';
import {official} from '../src/lib/routing-source.mjs';

export async function exerciseLineage({cdp,navigate,press}){
  const dir='lineage-browser',ctx=official();
  mkdirSync(dir,{recursive:true});
  await navigate(pathToFileURL(resolve('desk-output/Review.html')).href+'?lineage=1');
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
      return {inside:[...document.querySelectorAll("#versions, .verDetail, #versionRows, .verRow, .vote, #versionCase, .changeset>div, .verEvent code")].every(n=>{
        if(!n.getClientRects().length)return true;const bounds=n.getBoundingClientRect();
        return bounds.width>0&&bounds.left>=-1&&bounds.right<=innerWidth+1&&n.scrollWidth<=n.clientWidth+1;
      }),width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth+1};
    `);
    assert.deepEqual(state,{inside:true,width,overflow:false},'P5H layout '+width);
  };
  const pick=async k=>run('get("versionCase").value="'+k+'";get("versionCase").onchange()');
  const votes=()=>run('return [...document.querySelectorAll(".vote")].map(n=>n.className.split(" ")[1])');
  await metrics(320);await run('get("versions").querySelector("summary").focus()');
  await press('Enter',13);
  assert.ok(await run('return get("versions").open&&get("versionSummary").textContent.includes("0 / 4")&&get("versionSave").disabled'));
  assert.deepEqual(await votes(),['pending','pending','pending']);
  await pick('title');
  assert.ok(await run('return get("versionTransfer").hidden&&get("versionJump").hidden&&document.querySelectorAll(".verRow.inspect").length===2'));
  assert.ok(await run('return document.querySelector("del").textContent.length>0&&document.querySelector("ins").textContent.length>0'));
  assert.deepEqual(await votes(),['retired','retired','retired']);
  for(const width of widths){
    await metrics(width);
    await run('document.activeElement.blur();window.scrollTo(0,0)');
    await view(width);
    if(width===390||width===1280){
      const height=await run('return Math.ceil(get("versions").getBoundingClientRect().bottom+8)');
      const {data}=await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height,scale:1}});
      writeFileSync(resolve(dir,'lineage-'+width+'.png'),Buffer.from(data,'base64'));
    }
  }
  await metrics(320);
  await run('get("versionRows").children[1].focus()');await press('Enter',13);
  assert.deepEqual(await votes(),Array(4).fill('retired'));
  await run('get("versionTrace").open=true;document.querySelectorAll(".verEvent").forEach(n=>n.open=true)');
  await view(320);
  assert.ok(await run('return document.querySelectorAll(".verEvent").length===11&&get("versionTrace").textContent.includes("證據 SHA-256")'));
  await run('document.querySelector(".toParent").click()');
  assert.ok(await run('return document.activeElement===get("versionRows").firstElementChild'));
  await pick('english');assert.deepEqual(await votes(),Array(4).fill('retired'));
  await run('get("versionRows").children[0].click()');assert.deepEqual(await votes(),Array(3).fill('retained'));
  await pick('withdraw');await run('get("versionRows").children[1].click()');
  assert.deepEqual(await votes(),['retained','retained','retained','suspended']);
  await pick('reopen');assert.ok(await run('return get("versionInfo").textContent.includes("v1 → v2")'));
  await pick('revert');assert.ok(await run('return get("versionInfo").textContent.includes("v1 → v3")&&!document.querySelector(".changeset")'));
  await pick('signed');assert.deepEqual(await votes(),Array(3).fill('added'));
  await pick('live');await view(320);
  const desk=deskModel(ctx.data),draft=desk.blank();
  Object.assign(draft.items[0],{mark:'checked',action:'text',note:'PRIVATE <tag>'});
  const raw=desk.serialize(draft);
  const upload=text=>run('const dt=new DataTransfer();dt.items.add(new File(['+JSON.stringify(text)+'],"past.json"));'+
    'get("versionFile").files=dt.files;await get("versionFile").onchange();return get("versionSave").disabled');
  assert.equal(await upload(raw),false);
  assert.equal(await upload(raw.replace(ctx.data.snapshot_sha256,'f'.repeat(64))),true);
  assert.equal(await upload(raw),false);await pick('title');await pick('live');
  assert.ok(await run('return get("versionSave").disabled'));
  assert.equal(await upload(raw),false);
  const exported=await run('const make=URL.createObjectURL.bind(URL);URL.createObjectURL=b=>{window.output=b;return make(b);};'+
    'document.addEventListener("click",e=>{if(e.target.download)e.preventDefault();},true);get("versionSave").click();return await window.output.text()');
  assert.deepEqual(desk.parse(exported),draft);
  assert.ok(await run('return get("note").value===""&&!document.body.textContent.includes("PRIVATE")&&get("versionSave").disabled'));
  await run('get("versionRows").children[1].click();get("versionJump").click()');
  assert.ok(await run('return get("target").textContent.includes("英文")'));
  const remote=await run('return performance.getEntriesByType("resource").filter(x=>/^https?:/.test(x.name)).length');
  assert.equal(remote,0);
  const report={stage:'P5H',status:'PASS',widths,screenshots:2,keyboard:true,scenarios:6,
    text_diff:true,linked_history:true,dependency_hold:true,rollback_rechecked:true,
    unchanged_draft:true,stale_refused:true,no_live_overwrite:true,simulation_isolated:true,remote_resources:remote};
  writeFileSync(resolve(dir,'browser.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report));
}
