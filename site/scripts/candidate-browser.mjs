import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {buildCandidate,assertExact,candidateServer} from '../src/lib/candidate-site.mjs';
import {inspectDocument} from './browser-navigation.mjs';
import {readBundle} from './preview-http.mjs';

export async function exerciseCandidate({cdp,evaluate,press,navigate}){
  const built=buildCandidate(),files=readBundle('dist-beta');
  assertExact(built.files,files);
  const {server,origin}=await candidateServer(files);
  let checked=0,keyboard=0,search=0,screenshots=0,staticSearch=0;
  try{
    await cdp('Emulation.setScriptExecutionDisabled',{value:false});
    await cdp('Page.bringToFront');
    for(const width of [320,390,1280]){
      await cdp('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
      for(const p of built.model.routes){
        const url=origin+p.href;
        await navigate(url);
        let ready=false;
        for(let n=0;n<120;n++){
          if(await evaluate('location.href==='+JSON.stringify(url)+' && document.readyState==="complete"')){
            ready=true;break;
          }
          await delay(40);
        }
        assert.ok(ready,'candidate navigation timeout');
        const state=await evaluate(`(()=>{
          const lang=document.querySelector('a.lang');
          return {width:document.documentElement.scrollWidth,language:document.documentElement.lang,
            stylesheet:getComputedStyle(document.body).backgroundColor,other:lang.getAttribute('href'),
            title:document.querySelectorAll('h1').length,robots:document.querySelector('meta[name="robots"]').content,
            outgoing:performance.getEntriesByType('resource').filter(r=>new URL(r.name).origin!==location.origin).length};
        })()`);
        assert.ok(state.width<=width+1,'overflow '+width+' '+p.href);
        assert.equal(state.stylesheet,'rgb(246, 245, 240)');
        assert.equal(state.language,p.language);assert.equal(state.title,1);
        assert.equal(state.robots,'noindex, nofollow');assert.equal(state.outgoing,0);
        assert.equal(state.other,built.model.routes.find(r=>r.id===p.id && r.language!==p.language).href);
        if(p.id==='home' && p.language==='zh-Hant'){
          const groups=await evaluate(`(()=>{
            const title=document.querySelector('h1').firstChild;
            return ['人工超級智能','前沿研究'].map(phrase=>{
              const start=title.data.indexOf(phrase);
              if(start===-1)return false;
              const range=document.createRange();
              range.setStart(title,start);range.setEnd(title,start+phrase.length);
              return range.getClientRects().length===1;
            });
          })()`);
          assert.deepEqual(groups,[true,true],'broken title phrase at '+width);
        }
        checked++;
        if(width!==320 && ['home','search'].includes(p.id)){
          const shot=await cdp('Page.captureScreenshot',{format:'png'});
          const png=Buffer.from(shot.data,'base64');
          assert.equal(png.readUInt32BE(16),width);assert.equal(png.readUInt32BE(20),900);
          mkdirSync('candidate-browser',{recursive:true});
          writeFileSync('candidate-browser/'+p.id+'-'+p.language+'-'+width+'.png',png);
          screenshots++;
        }
        await press('Tab',9);
        assert.ok(await evaluate(`(()=>{
          const a=document.activeElement,b=a.getBoundingClientRect();
          return a.matches('.skip') && b.top>=0 && b.right<=innerWidth && getComputedStyle(a).outlineStyle!=='none';
        })()`),'candidate skip focus '+p.href);
        await press('Enter',13);
        for(let n=0;n<20 && !await evaluate('document.activeElement.id==="main-content"');n++)await delay(30);
        assert.ok(await evaluate('document.activeElement.id==="main-content" && location.hash==="#main-content"'));
        keyboard++;
        if(p.id==='search'){
          const counts=await evaluate(`(()=>{
            const field=document.querySelector('#query');
            if(field.getBoundingClientRect().width===0)return [];
            return ['',document.documentElement.lang==='en'?'recursive':'遞迴','rai-gse-00',''].map(value=>{
              field.value=value;field.dispatchEvent(new Event('input'));
              const results=document.querySelectorAll('#results li:not([hidden])');
              if(results.length===1 && !results[0].querySelector('p').textContent.toLowerCase().includes(value))return -1;
              return results.length;
            });
          })()`);
          assert.deepEqual(counts,[4,1,0,4]);search++;
        }
      }
    }
    await cdp('Emulation.setDeviceMetricsOverride',{width:320,height:800,deviceScaleFactor:1,mobile:false});
    await cdp('Emulation.setScriptExecutionDisabled',{value:true});
    for(const route of ['/search/','/zh/search/']){
      const url=origin+route+'?static=1';
      await navigate(url);
      await inspectDocument(cdp,url,async root=>{
        const query=selector=>cdp('DOM.querySelectorAll',{nodeId:root.nodeId,selector});
        assert.equal((await query('footer')).nodeIds.length,1);
        assert.equal((await query('#filter[hidden]')).nodeIds.length,1);
        const items=(await query('#results li a')).nodeIds;
        assert.equal(items.length,4);
        for(const nodeId of items){
          const {model}=await cdp('DOM.getBoxModel',{nodeId});
          assert.ok(model.height>0 && model.width>0);
        }
        assert.ok((await cdp('Page.getLayoutMetrics')).cssContentSize.width<=321);
      });
      staticSearch++;
    }
    console.log(JSON.stringify({stage:'P5B',status:'PASS',candidate_viewports:checked,keyboard,search,staticSearch,screenshots}));
  }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
}
