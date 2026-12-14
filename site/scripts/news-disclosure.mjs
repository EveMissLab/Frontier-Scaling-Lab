import assert from 'node:assert/strict';
const occurrences=(body,value)=>body.split(value).length-1;

// A publisher's rolling changelog can also be cited by the pinned research corpus.
// Account for the exact serialized model and visible historical links, nowhere else.
export function assertNewsSourceIsolation(rel,body,sources,history){
  const page=rel==='observatory/history/index.html'||rel==='zh/observatory/history/index.html';
  const json=rel==='observatory/history/index.json';
  const model=page||json?JSON.stringify(history):'';
  const embedded=page?body.match(/<section\b[^>]*\bid="history-explorer"[^>]*\bdata-model="([^"]*)"/)?.[1]??'':'';
  for(const {id,url} of sources){
    assert.ok(!body.includes(id),'candidate source ID leaked: '+rel);
    const modelCount=occurrences(model,url);
    const links=page?history.events.filter(e=>e.source_url===url).length:0;
    assert.equal(occurrences(body,url),modelCount+links,'unexpected candidate source URL: '+rel);
    if(page){
      assert.equal(occurrences(embedded,url),modelCount,'historical model URL mismatch: '+rel);
      assert.equal(occurrences(body,'href="'+url+'"'),links,'historical link mismatch: '+rel);
    }
  }
}
