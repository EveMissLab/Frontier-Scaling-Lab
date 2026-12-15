import test from 'node:test';
import assert from 'node:assert/strict';
import {makeNavigator,inspectDocument,waitForPage} from '../scripts/browser-navigation.mjs';
const url='http://127.0.0.1/test/';
test('navigation accepts an early load for the exact document only',async()=>{
  const page=makeNavigator(async()=>{
    page.observe({method:'Page.lifecycleEvent',params:{frameId:'root',loaderId:'A',name:'load'}});
    return {frameId:'root',loaderId:'A'};
  });
  await page.navigate(url);
  const wrong=makeNavigator(async()=>{
    for(const [frameId,loaderId,name] of [['root','old','load'],['child','B','load'],['root','B','init']]){
      wrong.observe({method:'Page.lifecycleEvent',params:{frameId,loaderId,name}});
    }
    return {frameId:'root',loaderId:'B'};
  },10);
  await assert.rejects(wrong.navigate(url),/navigation timeout/);
});
test('a detached DOM node requires a fresh root and the complete assertion',async()=>{
  let n=0,checks=0;
  const cdp=async()=>({root:{documentURL:url,nodeId:++n}});
  const stale=Error('{"code":-32000,"message":"Could not find node with given id"}');
  await inspectDocument(cdp,url,async root=>{
    checks++;
    if(root.nodeId===1)throw stale;
    assert.equal(root.nodeId,2);
  });
  assert.equal(checks,2);
  await assert.rejects(inspectDocument(cdp,url,async()=>{throw stale;}),/Could not find node/);
});
test('a real assertion or incorrect URL never becomes a successful check',async()=>{
  let checks=0;
  const cdp=async()=>({root:{documentURL:url}});
  await assert.rejects(inspectDocument(cdp,url,async()=>{checks++;assert.fail('layout mismatch');}),/layout mismatch/);
  assert.equal(checks,1);
  await assert.rejects(inspectDocument(cdp,url+'wrong',async()=>{}),/document URL/);
});
test('browser readiness waits for a complete port, listener and page target',async()=>{
  const ports=[null,'','14560\n','14560\n/devtools/browser/test'];
  let requests=0;
  const result=await waitForPage(()=>ports.shift()??(ports.length?'':'14560\n/devtools/browser/test'),async port=>{
    assert.equal(port,14560);
    requests++;
    if(requests===1)throw TypeError('listener not up');
    if(requests===2)return [];
    return [{type:'page',webSocketDebuggerUrl:'ws://127.0.0.1:14560/devtools/page/id'}];
  },1000);
  assert.equal(result,'ws://127.0.0.1:14560/devtools/page/id');
  assert.equal(requests,3);
});
test('browser process failure and launch timeout surface before any page checks',async()=>{
  await assert.rejects(waitForPage(()=>{throw Error('exited');},async()=>[]),/exited/);
  await assert.rejects(waitForPage(()=>'',async()=>[],10),/browser startup timeout/);
});
