import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

// A response to Page.navigate may arrive before or after the matching load.
// Never consult a node id from the previous document on the same tab.
export function makeNavigator(cdp,timeout=10000){
  const complete=new Set();
  const key=({frameId,loaderId})=>frameId+'/'+loaderId;
  function observe({method,params}){
    if(method==='Page.lifecycleEvent' && params.name==='load')complete.add(key(params));
  }
  async function navigate(url){
    complete.clear();
    const target=await cdp('Page.navigate',{url});
    assert.ok(!target.errorText && target.frameId && target.loaderId,'navigation failed '+url);
    const deadline=Date.now()+timeout;
    while(!complete.has(key(target))){
      if(Date.now()>=deadline)throw Error('navigation timeout '+url);
      await delay(10);
    }
  }
  return {observe,navigate};
}
export async function inspectDocument(cdp,url,check){
  for(let attempt=1;;attempt++){
    try{
      const {root}=await cdp('DOM.getDocument',{depth:0});
      assert.equal(root.documentURL,url,'unexpected document URL');
      return await check(root);
    }catch(e){
      if(attempt>=3||e.message!=='{"code":-32000,"message":"Could not find node with given id"}')throw e;
      await delay(30);
    }
  }
}

// A running process can precede both the port file and its first usable page.
export async function waitForPage(readPort,listTargets,timeout=30000){
  const deadline=Date.now()+timeout;
  let stage='port file';
  do{
    const match=/^(\d+)\r?\n\/devtools\/browser\/[^\s]+/.exec(readPort()??'');
    if(match){
      const port=Number(match[1]);
      assert.ok(port>0 && port<=65535,'invalid browser port');
      stage='page target';
      try{
        const targets=await listTargets(port);
        const page=targets.find(t=>t.type==='page' && t.webSocketDebuggerUrl);
        if(page){
          const url=new URL(page.webSocketDebuggerUrl);
          assert.ok(url.origin==='ws://127.0.0.1:'+port,'unexpected browser endpoint');
          return url.href;
        }
      }catch(e){
        if(!(e instanceof TypeError || e.name==='TimeoutError'))throw e;
        stage='browser listener';
      }
    }
    await delay(50);
  }while(Date.now()<deadline);
  throw Error('browser startup timeout waiting for '+stage);
}
