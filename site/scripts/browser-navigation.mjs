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
