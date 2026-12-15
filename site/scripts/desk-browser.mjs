import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {snapshot} from '../src/lib/desk-source.mjs';
import {deskModel} from '../src/lib/desk-model.mjs';

export async function exerciseDesk({cdp,evaluate,press,navigate}){
  const dir='desk-browser',url=pathToFileURL(resolve('desk-output/Review.html')).href;
  mkdirSync(dir,{recursive:true});
  const data=snapshot(),model=deskModel(data);
  const run=async fn=>{
    const r=await cdp('Runtime.evaluate',{expression:'(async()=>{const get=id=>document.getElementById(id);'+fn+'})()',
      returnByValue:true,awaitPromise:true});
    assert.ok(!r.exceptionDetails,r.exceptionDetails?.exception?.description);
    return r.result.value;
  };
  await cdp('Emulation.setScriptExecutionDisabled',{value:false});
  await cdp('Page.bringToFront');
  await navigate(url);
  assert.ok(await evaluate('!document.getElementById("app").hidden && document.querySelectorAll(".entry").length===4'),'offline script failed');
  const widths=[320,390,768,1024,1280];
  const checkWidth=async width=>{
    const size=await run('await document.fonts.ready;return [innerWidth,document.documentElement.scrollWidth]');
    // Full-page width alone misses a list that extends underneath the comparing pane.
    const inside=await run(`
      const region=get("list").getBoundingClientRect();
      const nodes=[...document.querySelectorAll(".entry, .entry button, .entry .short, .entry .badge")];
      return nodes.length===16&&nodes.every(n=>{
        const r=n.getBoundingClientRect();
        return r.width>0&&r.left>=region.left-1&&r.right<=region.right+1;
      });
    `);
    assert.ok(inside,'queue content exceeds its column at '+width);
    assert.equal(size[0],width);
    assert.ok(size[1]<=width+1,'desk overflow '+size);
  };
  let screenshots=0;
  for(const width of widths){
    await cdp('Emulation.setDeviceMetricsOverride',{width,height:960,deviceScaleFactor:1,mobile:false});
    await run('get("history").open=true;window.scrollTo(0,0)');
    await checkWidth(width);
    await run('get("history").open=false');
    await checkWidth(width);
    if([390,1280].includes(width)){
      await delay(80);
      const height=await evaluate('document.documentElement.scrollHeight');
      const {data:png}=await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height,scale:1}});
      writeFileSync(resolve(dir,'review-'+width+'.png'),Buffer.from(png,'base64'));screenshots++;
    }
  }
  await press('Tab',9);
  assert.equal(await evaluate('document.activeElement.className'),'skip');
  await press('Enter',13);
  assert.equal(await evaluate('document.activeElement.id'),'review');
  assert.equal(await run('get("next").click();return get("target").textContent'),'英文摘要 · 審閱意見');
  const output=await run(String.raw`
    const change=(id,val,event='change')=>{
      const e=get(id);e.value=val;e.dispatchEvent(new Event(event,{bubbles:true}));
    };
    change('action','fidelity');change('note','<b>測試</b>','input');
    change('language','en');get('all').click();get('apply').click();
    const batch=document.querySelectorAll('.entry .follow').length;
    get('undo').click();
    const undone=document.querySelectorAll('.entry .follow').length;
    const retained=get('language').value;
    get('all').click();change('find','06','input');
    const clear=get('apply').disabled;
    get('all').click();change('batch','escalate');get('apply').click();
    get('reset').click();
    change('filter','escalate');
    const result=[...document.querySelectorAll('.entry strong')].map(e=>e.textContent);
    get('reset').click();
    change('find','__no_matches__','input');
    const empty=get('review').hidden;
    get('reset').click();
    const make=URL.createObjectURL.bind(URL);
    URL.createObjectURL=blob=>{window.savedBlob=blob;return make(blob);};
    document.addEventListener('click',e=>{if(e.target.download)e.preventDefault();},true);
    get('save').click();
    return {batch,undone,retained,clear,result,empty,text:await window.savedBlob.text()};
  `);
  const {text,...observed}=output;
  assert.deepEqual(observed,{batch:2,undone:0,retained:'en',clear:true,result:['RAI-GSE-06 · 英文'],empty:true});
  const draft=model.parse(text);
  assert.deepEqual(draft.items.map(i=>i.mark),['open','open','open','escalate']);
  assert.equal(draft.items[1].action,'fidelity');
  assert.equal(draft.items[1].note,'<b>測試</b>');
  const load=async value=>{
    await run(`
      const transfer=new DataTransfer();
      transfer.items.add(new File([${JSON.stringify(value)}],"sample.json",{type:"application/json"}));
      get("file").files=transfer.files;
      await get("file").onchange();
    `);
  };
  draft.items[0].note='<img id="injected">草稿一';
  await load(model.serialize(draft));
  assert.equal(await run('return get("note").value'),draft.items[0].note);
  assert.equal(await run('return !!get("injected")'),false);
  draft.items[0].note='bad';draft.items[1].revision++;
  await load(JSON.stringify(draft,null,2)+'\n');
  assert.equal(await run('return get("notice").className'),'error');
  assert.equal(await run('return get("note").value'),'<img id="injected">草稿一');
  const remote=await evaluate('performance.getEntriesByType("resource").filter(x=>/^https?:/.test(x.name)).length');
  assert.equal(remote,0);
  const report={stage:'P5E',status:'PASS',widths,screenshots,keyboard:true,batch:true,
    undo:true,filtered_selection:true,export_blob:true,import_file:true,stale_rejected:true,remote_resources:remote};
  writeFileSync(resolve(dir,'browser.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report));
}
