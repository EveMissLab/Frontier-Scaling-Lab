import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {deskModel} from '../src/lib/desk-model.mjs';
import {official,schedule} from '../src/lib/routing-source.mjs';

export async function exerciseRouting({cdp,navigate,press}){
  const dir='routing-browser',ctx=official();
  mkdirSync(dir,{recursive:true});
  await navigate(pathToFileURL(resolve('desk-output/Review.html')).href+'?routing=1');
  const run=async fn=>{
    const r=await cdp('Runtime.evaluate',{expression:'(async()=>{const get=id=>document.getElementById(id);'+fn+'})()',
      returnByValue:true,awaitPromise:true});
    assert.ok(!r.exceptionDetails,r.exceptionDetails?.exception?.description);
    return r.result.value;
  };
  const stats=()=>run(String.raw`
    const n=key=>document.querySelectorAll(key).length;
    return [n('.task.assigned'),n('.task.escalated'),n('.task.waiting'),n('#issues span')];
  `);
  const widths=[320,390,768,1024,1280];
  const metrics=width=>cdp('Emulation.setDeviceMetricsOverride',{width,height:960,deviceScaleFactor:1,mobile:false});
  const view=async width=>{
    const state=await run(`
      await document.fonts.ready;
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      return {inside:[...document.querySelectorAll("#flow, #tasks, .taskCard, .task")].every(n=>{
        const bounds=n.getBoundingClientRect();
        return bounds.width>0&&bounds.left>=-1&&bounds.right<=innerWidth+1&&n.scrollWidth<=n.clientWidth+1;
      }),width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth+1};
    `);
    assert.deepEqual(state,{inside:true,width,overflow:false},'P5F layout '+width);
  };
  await run('get("flow").querySelector("summary").focus()');
  await press('Enter',13);
  assert.ok(await run('return get("flow").open'));
  for(const width of widths){
    await metrics(width);
    await run('window.scrollTo(0,0)');
    await view(width);
    assert.deepEqual(await stats(),[0,10,4,3]);
    if(width===1280||width===390){
      const height=await run('return Math.ceil(get("flow").getBoundingClientRect().bottom+8)');
      const {data}=await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height,scale:1}});
      writeFileSync(resolve(dir,'routing-'+width+'.png'),Buffer.from(data,'base64'));
    }
    await run('get("sample").click()');await view(width);
    assert.deepEqual(await stats(),[10,0,4,0]);
    await run('get("sample").click()');
  }
  await metrics(320);
  await run(`
    document.querySelectorAll(".taskCard button")[1].click();
    get("note").value="fixture";
    get("note").dispatchEvent(new Event("input"));
    get("mark").value="escalate";get("mark").dispatchEvent(new Event("change"));
    get("decide").click();get("confirmDecision").click();
  `);
  assert.deepEqual(await stats(),[0,8,3,4]);
  assert.ok(await run(`
    const dialog=get('decision');
    return dialog.open && get("decisionError").textContent.length>0 &&
      get("caseName").textContent.includes("英文") && dialog.scrollWidth<=dialog.clientWidth+1;
  `));
  await press('Escape',27);
  await run('await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  assert.ok(await run('return !get("decision").open && get("note").value==="fixture"'));
  for(const [outcome,mark] of [['supplement','follow'],['resume','open']]){
    await run(`
      get("decide").click();get("outcome").value="${outcome}";get("rationale").value="review fixture";
      get("confirmDecision").click();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    `);
    assert.equal(await run('return get("mark").value'),mark);
  }
  assert.deepEqual(await stats(),[0,10,4,3]);
  const text=await run(`
    const make=URL.createObjectURL.bind(URL);
    URL.createObjectURL=blob=>{window.output=blob;return make(blob);};
    document.addEventListener("click",e=>{if(e.target.download)e.preventDefault();},true);
    get("sample").click();get("save").click();return await window.output.text();
  `);
  const draft=deskModel(ctx.data).parse(text);
  assert.match(draft.items[1].note,/fixture[\s\S]*退回補件[\s\S]*恢復審閱/);
  assert.doesNotMatch(text,/demo-|simulation|actor/);
  assert.deepEqual(schedule(ctx,draft).counts,{assigned:0,waiting:4,escalated:10});
  const remote=await run('return performance.getEntriesByType("resource").filter(x=>/^https?:/.test(x.name)).length');
  assert.equal(remote,0);
  const report={stage:'P5F',status:'PASS',widths,screenshots:2,keyboard:true,no_reason_rejected:true,cancel:true,
    supplement:true,resume:true,reroute:true,draft_compatible:true,simulation_isolated:true,remote_resources:remote};
  writeFileSync(resolve(dir,'browser.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report));
}
