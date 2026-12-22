// Chromium CDP smoke: no extra package or browser download.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import {readBundle,startPreview} from './preview-http.mjs';
import {checkPolicyFiles} from '../src/lib/beta-preflight.mjs';
import { mkdtempSync, readFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import {makeNavigator,inspectDocument,waitForPage} from './browser-navigation.mjs';
import { variants } from '../src/lib/site.mjs';
import { paperFor } from '../src/lib/reader-catalog.mjs';
const files=readBundle('dist');
const rules=checkPolicyFiles(files.get('_headers').toString(),files.get('robots.txt').toString());
const {server,origin}=await startPreview(files,rules);
const profile=mkdtempSync(join(tmpdir(),'asiright-chrome-'));
let chrome,ws;
try {
  chrome=spawn(process.env.CHROME_BIN||'google-chrome',['--headless=new','--hide-scrollbars','--no-sandbox','--disable-dev-shm-usage','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
  let launchError; chrome.on('error',e=>{launchError=e;});
  const portFile=join(profile,'DevToolsActivePort');
  const endpoint=await waitForPage(()=>{
    if(launchError)throw launchError;
    if(chrome.exitCode!==null || chrome.signalCode)throw Error('Chrome exited during startup: '+(chrome.signalCode??chrome.exitCode));
    try{return readFileSync(portFile,'utf8');}
    catch(e){if(e.code!=='ENOENT')throw e;return null;}
  },async port=>{
    const response=await fetch('http://127.0.0.1:'+port+'/json/list',{signal:AbortSignal.timeout(2000)});
    assert.ok(response.ok,'browser target list failed');
    return response.json();
  });
  ws=new WebSocket(endpoint);
  await new Promise((res,rej)=>{ws.addEventListener('open',res,{once:true});ws.addEventListener('error',rej,{once:true});});
  let id=0;const pending=new Map();
  ws.addEventListener('message',e=>{const m=JSON.parse(e.data);observe(m);if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result);}});
  const cdp=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;const timer=setTimeout(()=>{pending.delete(n);reject(Error('CDP timeout '+method));},10000);pending.set(n,{resolve,reject,timer});ws.send(JSON.stringify({id:n,method,params}));});
  const {navigate,observe}=makeNavigator(cdp);
  const evaluate=async expression=>(await cdp('Runtime.evaluate',{expression,returnByValue:true})).result.value;
  const press=async(key,virtual)=>{
    const params={key,code:key,windowsVirtualKeyCode:virtual,nativeVirtualKeyCode:virtual};
    await cdp('Input.dispatchKeyEvent',{...params,type:'keyDown',...(key==='Enter'?{text:'\r'}:{})});
    await cdp('Input.dispatchKeyEvent',{...params,type:'keyUp'});
  };
  let keyboardChecks=0,noScriptChecks=0;
  await cdp('Page.enable');
  await cdp('Page.setLifecycleEventsEnabled',{enabled:true});
  await cdp('Page.bringToFront');
  const verifyCjk=process.env.ASIRIGHT_CHECK_CJK==='1';
  if(verifyCjk){await cdp('DOM.enable');await cdp('CSS.enable');}
  let cjkChecks=0;
  const cjkFamilies=new Set();
  await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  const allVariants=variants();
  const nonPaperVariants=allVariants.filter(v=>v.route.kind!=='paper');
  const samplePaperIds=new Set(['rai-gse-00','rai-gse-06','fcrtgih-00','fsl-00-frontier-scaling-lab-v0-1','dcq-oriit-00','astt-00','sdieb-00','das-arl-00','drc-00']);
  const smokeVariants=[...nonPaperVariants,...allVariants.filter(v=>v.route.kind==='paper'&&samplePaperIds.has(v.route.paperId))];
  const widths=[390,1280];let checked=0,readerChecked=0,searchChecked=0,archiveChecked=0,observationChecked=0,evidenceChecked=0,indicatorChecked=0,historyChecked=0,newsChecked=0,reportChecked=0,reportArchiveChecked=0,screenshots=0;
  for(const width of widths){
    await cdp('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
    for(const item of smokeVariants){
      const url=origin+item.href;
      await navigate(url);
      let ready=false;
      for(let i=0;i<100;i++){
        if(await evaluate('location.href === '+JSON.stringify(url)+' && document.readyState === "complete"')){ready=true;break;}
        await delay(50);
      }
      assert.ok(ready,'load '+url);
      const state=await evaluate('({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,h1:document.querySelectorAll("h1").length,lang:document.documentElement.lang,main:!!document.querySelector("#main-content"),nav:document.querySelectorAll("nav a").length,css:getComputedStyle(document.body).backgroundColor})');
      assert.ok(state.scroll<=state.width+1,'horizontal overflow '+width+' '+item.href+' '+JSON.stringify(state));
      assert.equal(state.h1,1);assert.equal(state.lang,item.lang==='zh'?'zh-Hant':'en');assert.ok(state.main&&state.nav>=7);
      assert.equal(state.css,'rgb(245, 242, 234)','stylesheet loaded');
      const access=await evaluate(`(()=>{
        const named=el=>Boolean(el.textContent.trim()||el.getAttribute('aria-label')?.trim()||el.querySelector('img[alt]:not([alt=""])'));
        return {
          landmarks:document.querySelectorAll('main#main-content').length===1&&
            [...document.querySelectorAll('header nav')].every(n=>n.getAttribute('aria-label')?.trim()),
          alternatives:!document.querySelector('img:not([alt])'),
          naturalOrder:![...document.querySelectorAll('[tabindex]')].some(el=>el.tabIndex>0),
          links:[...document.querySelectorAll('a[href]')].every(named),
          reduced:matchMedia('(prefers-reduced-motion: reduce)').matches&&getComputedStyle(document.documentElement).scrollBehavior==='auto'
        };
      })()`);
      assert.deepEqual(access,{landmarks:true,alternatives:true,naturalOrder:true,links:true,reduced:true},item.href+' accessibility');
      checked++;
      // Test the first keyboard action on the untouched document, before interacting with widgets.
      await press('Tab',9);
      const skip=(await cdp('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`new Promise(resolve=>{
        requestAnimationFrame(()=>requestAnimationFrame(()=>{
          const link=document.activeElement,box=link.getBoundingClientRect(),style=getComputedStyle(link);
          resolve({skip:link.matches('a.skip[href="#main-content"]'),active:link.tagName,
            top:box.top,bottom:box.bottom,left:box.left,right:box.right,outline:style.outlineStyle,
            visible:box.width>0&&box.height>0&&box.top>=0&&box.bottom<=innerHeight&&box.left>=0&&box.right<=innerWidth&&
              style.visibility==='visible'&&style.opacity!=='0'&&document.elementFromPoint(box.left+2,box.top+2)===link});
        }));
      })`})).result.value;
      assert.ok(skip?.skip&&skip.visible&&skip.outline!=='none','first Tab '+url+' '+JSON.stringify(skip));
      await press('Enter',13);
      for(let i=0;i<20;i++){
        if(await evaluate('document.activeElement.id==="main-content"'))break;
        await delay(25);
      }
      assert.ok(await evaluate('document.activeElement.id==="main-content"&&location.hash==="#main-content"'),
        'skip link did not focus main '+url);
      keyboardChecks++;
      await evaluate('(()=>{document.activeElement.blur();history.replaceState(null,"",location.pathname);scrollTo(0,0)})()');

      if(item.route.kind==='paper'){
        const p=paperFor(item.route.paperId);
        const m=await evaluate('(()=>{const a=document.querySelector("article[data-paper-id]");const ms=[...a.querySelectorAll("math")];return {id:a.dataset.paperId,lang:a.lang,state:a.dataset.contentState,revision:a.dataset.translationRevision??null,count:ms.length,expected:Number(a.dataset.inlineMath)+Number(a.dataset.displayMath),visible:ms.every(m=>m.getBoundingClientRect().width>0&&m.getBoundingClientRect().height>0),toc:document.querySelectorAll(".reader-toc a").length}})()');
        assert.equal(m.id,p.id);assert.equal(m.lang,item.route.content_languages[item.lang]);assert.equal(m.state,item.route.translation_statuses[item.lang]);if(item.lang==='en'&&m.lang==='en')assert.ok(m.revision);else assert.equal(m.revision,null);assert.equal(m.count,m.expected);assert.ok(m.count>=0&&m.visible&&m.toc>0);
        readerChecked++;
      }
      if(item.route.slug==='search'){
        for(let i=0;i<100;i++){if(await evaluate('document.querySelector("#discovery-search")?.dataset.ready==="true"'))break;await delay(50);}
        const result=await evaluate('(()=>{const f=document.querySelector("#discovery-form"),q=f.elements.q,kind=f.elements.kind,lang=f.elements.language,series=f.elements.series,status=f.elements.status,visible=()=>[...document.querySelectorAll("[data-discovery-id]")].filter(x=>!x.hidden).map(x=>x.dataset.discoveryId),fire=()=>f.dispatchEvent(new Event("input",{bubbles:true}));if(document.querySelector("#discovery-controls").disabled)throw Error("Search not initialized");const initial=visible();q.value="Farkas";kind.value="manuscript";lang.value="en";fire();const english=visible();q.value="相容世界";lang.value="zh-Hant";fire();const chinese=visible();q.value="zz-no-match-zzz";fire();const empty=visible().length===0&&!document.querySelector("#discovery-empty").hidden;q.value="";kind.value="revision";lang.value="en";series.value="RAI-GSE";status.value="historical";fire();const history=visible();q.value="";kind.value="";lang.value="";series.value="";status.value="";fire();return {initial:initial.length,english,chinese,empty,history,restored:visible().length}})()');
        assert.equal(result.initial,403);assert.ok(result.english.includes('rai-gse-06-english'));assert.ok(result.chinese.includes('rai-gse-06-original'));assert.ok(result.empty);assert.deepEqual(result.history,['rai-gse-00-en-r1','rai-gse-06-en-r1']);assert.equal(result.restored,403);
        searchChecked++;
      }
      if(item.route.slug==='archive'){
        const archive=await evaluate('(()=>({series:document.querySelectorAll("#archive-series .research-card").length,timeline:document.querySelectorAll("#archive-timeline [data-archive-kind]").length,relations:document.querySelectorAll("#archive-relations article").length,historical:["rai-gse-00-en-r1","rai-gse-06-en-r1"].every(id=>!document.getElementById(id)?.querySelector("a[download]"))}))()');
        assert.deepEqual(archive,{series:8,timeline:264,relations:1,historical:true});archiveChecked++;
      }
      if(item.route.slug==='observatory'){
        const o=await evaluate('(()=>{const cards=[...document.querySelectorAll("[data-indicator-catalog]")];for(const c of cards)c.querySelector("details").open=true;return {catalogs:cards.length,nulls:[...document.querySelectorAll("[data-null-value]")].filter(e=>e.textContent.trim()==="null").length,assertions:document.querySelectorAll("[data-observation-class]").length,scenarios:document.querySelectorAll("[data-scenario-id]").length,sources:document.querySelectorAll("[data-observation-source]").length,overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth+1}})()');
        assert.deepEqual(o,{catalogs:2,nulls:92,assertions:7,scenarios:5,sources:9,overflow:false});
        observationChecked++;
      }
      if(item.route.slug==='experiments'){
        const e=await evaluate('({receipts:document.querySelectorAll("[data-evidence-receipt]").length,missing:document.querySelectorAll("[data-missing-receipt]").length})');
        assert.deepEqual(e,{receipts:3,missing:2});evidenceChecked++;
      }
      if(item.route.slug==='observatory/indicators'){
        for(let i=0;i<100;i++){if(await evaluate('document.querySelector("#indicator-explorer")?.dataset.ready==="true"'))break;await delay(50);}
        const result=await evaluate('(()=>{const f=document.querySelector("#indicator-form");if(document.querySelector("#indicator-controls").disabled)throw Error("Indicator explorer not initialized");const fire=()=>f.dispatchEvent(new Event("input",{bubbles:true})),visible=()=>[...document.querySelectorAll("[data-indicator-key]")].filter(x=>!x.hidden).length,denom=()=>document.querySelector("#indicator-denominator").textContent,frac=()=>document.querySelector("#indicator-available-fraction").textContent;const initial=visible();f.elements.catalog.value="DCQ-ORIIT";f.elements.role.value="measurement";fire();const dcq=visible();const d1=denom();f.elements.role.value="";f.elements.catalog.value="RRAO";fire();const rrao=visible();f.elements.catalog.value="";f.elements.status.value="not_measured";fire();const missing=visible();f.elements.status.value="";f.elements.q.value="ＲＴＡ－０１";fire();const query=visible();f.elements.q.value="no-such-indicator-xyz";fire();const empty=visible()===0&&denom()==="0"&&frac()==="—"&&!document.querySelector("#indicator-empty").hidden;f.elements.q.value="";fire();return {initial,dcq,d1,rrao,missing,query,empty,restored:visible(),groups:document.querySelectorAll("[data-group-id]").length,vendor:document.querySelectorAll("[data-vendor-value]").length,price:document.querySelectorAll("[data-price-card]").length,overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth+1}})()');
        assert.deepEqual(result,{initial:92,dcq:36,d1:'36',rrao:12,missing:48,query:1,empty:true,restored:92,groups:17,vendor:2,price:1,overflow:false});
        indicatorChecked++;
      }
      if(item.route.slug==='observatory/history'){
        for(let i=0;i<100;i++){if(await evaluate('document.querySelector("#history-explorer")?.dataset.ready==="true"'))break;await delay(50);}
        const result=await evaluate('(()=>{const f=document.querySelector("#history-form");if(document.querySelector("#history-controls").disabled)throw Error("History explorer not initialized");const fire=()=>f.dispatchEvent(new Event("input",{bubbles:true})),visible=()=>[...document.querySelectorAll("[data-history-event]")].filter(e=>!e.hidden).length,count=()=>document.querySelector("#history-count").textContent;const initial=visible();f.elements.cutoff.value="2025-12-31";fire();const captured=visible(),empty=!document.querySelector("#history-empty").hidden;f.elements.mode.value="retrospective";fire();const retrospective=visible(),late=!document.querySelector("#history-late-capture").hidden;f.elements.year.value="2024";fire();const year=visible();f.elements.year.value="";f.elements.provider.value="anthropic";f.elements.kind.value="api_price_quote";fire();const quotes=visible();f.elements.provider.value="";f.elements.kind.value="";f.elements.cutoff.value="2026-11-07";f.elements.mode.value="captured";fire();return {initial,captured,empty,retrospective,late,year,quotes,restored:visible(),count:count(),anchors:document.querySelectorAll("[data-history-anchor]").length,overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth+1}})()');
        assert.deepEqual(result,{initial:49,captured:0,empty:true,retrospective:29,late:true,year:9,quotes:2,restored:49,count:'49',anchors:5,overflow:false});
        historyChecked++;
      }
      if(item.route.slug==='news'){
        const n=await evaluate('(()=>{const get=k=>Number(document.querySelector("[data-news-count="+k+"]").textContent);return {candidate:get("candidate"),sources:get("sources"),publishers:get("publishers"),approved:get("approved"),editions:get("editions")}})()');
        assert.deepEqual(n,{candidate:5,sources:5,publishers:5,approved:0,editions:0});newsChecked++;
        const r=await evaluate('({drafts:Number(document.querySelector("[data-report-total-drafts]").textContent),blocked:Number(document.querySelector("[data-report-total-blocked]").textContent)})');assert.deepEqual(r,{drafts:4,blocked:4});reportChecked++;
      }
      if(item.route.kind==='period'){
        const n=await evaluate('({period:document.querySelector("[data-news-period]")?.dataset.newsPeriod,editions:Number(document.querySelector("[data-published-editions]")?.textContent)})');
        assert.deepEqual(n,{period:item.route.slug.split('/')[1],editions:0});newsChecked++;
        const r=await evaluate('({engine:document.querySelector("[data-report-engine]").dataset.reportEngine,drafts:Number(document.querySelector("[data-report-drafts]").textContent),blocked:Number(document.querySelector("[data-report-blocked]").textContent)})');assert.deepEqual(r,{engine:'true',drafts:1,blocked:1});reportChecked++;
      }
      if(['news','period'].includes(item.route.kind)){
        const a=await evaluate(`(()=>{
          const node=document.querySelector('#report-archive-summary');
          const counts=Object.fromEntries([...node.querySelectorAll('[data-archive-count]')].map(el=>[el.dataset.archiveCount,Number(el.textContent)]));
          const details=node.querySelector('details'),summary=details.querySelector('summary');
          summary.click();
          const expanded=details.open&&details.querySelector('p').getBoundingClientRect().height>0;
          const fits=document.documentElement.scrollWidth<=document.documentElement.clientWidth+1;
          const localized=summary.textContent.includes(document.documentElement.lang==='en'?'recurring event':'同一事件');
          summary.click();
          return {counts,expanded,fits,localized,collapsed:!details.open,path:node.querySelector('a').pathname};
        })()`);
        assert.deepEqual(a,{counts:{periods:4,closed:1,interim:3,pairs:6,overlap:6},expanded:true,fits:true,
          localized:true,collapsed:true,path:'/news/reports/archive/index.json'});
        reportArchiveChecked++;
        if(item.lang==='zh'){
          // A DOM string and a nonzero layout width can both pass with missing glyph boxes.
          const glyphs=await evaluate(`(()=>{
            const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
            const ctx=canvas.getContext('2d');
            const draw=char=>{ctx.clearRect(0,0,64,64);ctx.fillText(char,2,48);return canvas.toDataURL();};
            return ['#report-archive-summary h2','#report-archive-summary summary'].every(selector=>{
              ctx.font='40px '+getComputedStyle(document.querySelector(selector)).fontFamily;
              return new Set(['','典','藏','週','期'].map(draw)).size===5;
            });
          })()`);
          assert.ok(glyphs,'Chinese glyphs missing or indistinguishable: '+item.href);
          if(verifyCjk){
            await inspectDocument(cdp,await evaluate('location.href'),async root=>{
              for(const selector of ['#report-archive-summary h2','#report-archive-summary summary']){
                const {nodeId}=await cdp('DOM.querySelector',{nodeId:root.nodeId,selector});
                const {fonts}=await cdp('CSS.getPlatformFontsForNode',{nodeId});
                const actual=fonts.filter(f=>f.glyphCount>0&&/Noto.*CJK/i.test(f.familyName));
                assert.ok(actual.length,'Chinese font missing: '+item.href+' '+selector+' '+JSON.stringify(fonts));
                for(const font of actual)cjkFamilies.add(font.familyName);
              }
            });
          }
          cjkChecks++;
        }
      }
      if(!item.route.slug||item.route.kind==='paper'||['search','archive','observatory','experiments','observatory/indicators','observatory/history','news','news/weekly','news/monthly','news/quarterly','news/annual'].includes(item.route.slug)){
        const options={format:'png'};
        if(['news','period'].includes(item.route.kind)){
          // CDP captures the entire viewport, including the space otherwise used by a scrollbar.
          const size=await evaluate('({width:window.innerWidth,height:document.documentElement.scrollHeight})');
          assert.equal(size.width,width);
          options.captureBeyondViewport=true;
          options.clip={x:0,y:0,...size,scale:1};
        }
        const shot=await cdp('Page.captureScreenshot',options);
        const png=Buffer.from(shot.data,'base64');
        assert.equal(png.readUInt32BE(16),width,'unexpected PNG width for '+item.href);
        assert.equal(png.readUInt32BE(20),options.clip?.height??900,'unexpected PNG height for '+item.href);
        mkdirSync('browser-artifacts',{recursive:true});
        const {writeFileSync}=await import('node:fs');
        writeFileSync('browser-artifacts/'+(item.route.paperId??(item.route.slug||'home')).replaceAll('/','-')+'-'+item.lang+'-'+width+'.png',png);screenshots++;
      }

    }
  }
  // Exercise server-rendered fallback at a narrow viewport without running page scripts.
  await cdp('Emulation.setDeviceMetricsOverride',{width:320,height:800,deviceScaleFactor:1,mobile:false});
  await cdp('Emulation.setScriptExecutionDisabled',{value:true});
  for(const item of smokeVariants){
    const url=origin+item.href;
    await navigate(url);
    await inspectDocument(cdp,url,async root=>{
      const footer=await cdp('DOM.querySelector',{nodeId:root.nodeId,selector:'footer'});
      assert.ok(footer.nodeId,'missing static footer '+url);
      const main=await cdp('DOM.querySelector',{nodeId:root.nodeId,selector:'main#main-content h1'});
      assert.ok(main.nodeId,'missing static heading '+url);
      const {model}=await cdp('DOM.getBoxModel',{nodeId:main.nodeId});
      assert.ok(model.height>0&&model.width>0,'hidden fallback '+url);
      const metrics=await cdp('Page.getLayoutMetrics');
      assert.ok(metrics.cssContentSize.width<=321,'320px overflow '+url+' '+metrics.cssContentSize.width);
    });
    noScriptChecks++;
  }
  if(process.argv.includes('--with-candidate')){
    const {exerciseCandidate}=await import('./candidate-browser.mjs');
    await exerciseCandidate({cdp,evaluate,press,navigate});
    const {exerciseDesk}=await import('./desk-browser.mjs');
    await exerciseDesk({cdp,evaluate,press,navigate});
    const {exerciseRouting}=await import('./routing-browser.mjs');
    await exerciseRouting({cdp,navigate,press});
    const {exerciseDeadlines}=await import("./deadline-browser.mjs");
    await exerciseDeadlines({cdp,navigate,press});
    const {exerciseLineage}=await import("./lineage-browser.mjs");
    await exerciseLineage({cdp,navigate,press});
  }
  assert.equal(keyboardChecks,checked);
  assert.equal(noScriptChecks,smokeVariants.length);
  console.log(JSON.stringify({status:'PASS',page_viewport_checks:checked,keyboard_checks:keyboardChecks,no_script_320px_checks:noScriptChecks,reader_viewport_checks:readerChecked,search_interaction_checks:searchChecked,archive_viewport_checks:archiveChecked,observation_viewport_checks:observationChecked,evidence_viewport_checks:evidenceChecked,indicator_interaction_checks:indicatorChecked,history_interaction_checks:historyChecked,news_viewport_checks:newsChecked,report_viewport_checks:reportChecked,report_archive_interactions:reportArchiveChecked,cjk_viewport_checks:cjkChecks,cjk_platform_fonts:[...cjkFamilies].sort(),widths,reduced_motion:true,screenshots}));
} finally {
  if(ws)ws.close();
  if(chrome&&chrome.exitCode===null){chrome.kill();await delay(300);}
  server.close();
  try{rmSync(profile,{recursive:true,force:true});}catch{}
}
