// This module has no access to the inventory, draft registries or preview output.
import {labels} from '../../release/candidate/copy.mjs';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  .replaceAll('"','&quot;').replaceAll("'",'&#39;');
const number=n=>String(n+1).padStart(2,'0');
const anchor=(p,active=false)=>`<a href="${esc(p.href)}"${active?' aria-current="page"':''}>${esc(p.nav)}</a>`;

function orbitalMark(){
  const ring=Array.from({length:12},(_,i)=>
    `<ellipse rx="158" ry="72" stroke="#c2cfef" stroke-opacity="${i%3===0?'.90':'.45'}" transform="rotate(${i*15})"/>`).join('');
  return `<svg class="art" viewBox="-201 -201 402 402" aria-hidden="true" fill="none">
    <circle r="201" fill="#1b2350"/><circle r="182" stroke="#9daacd" stroke-dasharray="1 7"/>
    ${ring}<circle r="14" fill="#fffefb"/><circle cx="0" cy="-158" r="7" fill="#8be1ce"/>
    <circle cx="112" cy="112" r="5" fill="#e6c985"/></svg>`;
}

export function renderPage(page,pages,records){
  const lang=page.language,l=lang==='en'?labels.en:labels.zh;
  const local=pages.filter(p=>p.language===lang);
  const home=local.find(p=>p.id==='home');
  const other=pages.find(p=>p.language!==lang && p.id===page.id)??pages.find(p=>p.language!==lang && p.id==='home');
  const review=page.edition==='review',en=lang==='en';
  const status=review?(en?'Editorial draft · Unpublished':'編輯送審稿・尚未發布'):l.status;
  const shelf=review && page.id==='research'?'<div class="wrap content"><span class="spec">'+
    (en?'RESEARCH NOTES · FOR REVIEW':'研究摘要・待審閱')+'</span><ul>'+local.filter(p=>p.draft).map(p=>
      `<li><span class="number">${esc(p.code)}</span><div><h2><a href="${esc(p.href)}">${esc(p.title)}</a></h2><p>${esc(p.lead)}</p></div></li>`).join('')+'</ul></div>':'';
  const nav=local.filter(p=>p.id!=='home' && !p.draft).map(p=>anchor(p,p.id===page.id)).join('');
  const sections=page.sections.map(([title,body],i)=>
    `<article><span class="number">${number(i)} /</span><div><h2>${esc(title)}</h2><p>${esc(body)}</p></div></article>`).join('');
  const cover=page.id==='home';
  const actions=cover?`<div class="links">${anchor(local.find(p=>p.id==='research'))}${anchor(local.find(p=>p.id==='methodology'))}</div>`:'';
  const search=page.id==='search';
  const list=search?records.filter(x=>x.language===lang).map((r,i)=>
    `<li data-passages="${esc(JSON.stringify(r.passages))}"><span class="number">${number(i)} /</span><div><h2><a href="${esc(r.href)}">${esc(r.title)}</a></h2><p>${esc(r.passages[0])}</p></div></li>`).join(''):'';
  return `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>${esc(page.title)} · ASIRight.org</title>
<link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="/candidate.css">
${search?'<script defer src="/search.js"></script>':''}</head><body>
<a href="#main-content" class="skip">${l.skip}</a>
<header><div class="wrap"><a class="brand" href="${home.href}"><img src="/favicon.svg" width="32" height="32" alt="">ASIRight.org</a>
<nav aria-label="${l.nav}">${nav}</nav><a class="lang" href="${other.href}" lang="${other.language}">${l.other}</a></div></header>
<main id="main-content" tabindex="-1"${review?' data-edition="review"':''}>
<div class="hero"><div class="wrap${cover?' cover':''}"><div><span class="spec">EVEMISSLAB　/　${status}</span>
<h1>${esc(page.title)}</h1><p class="lead">${esc(page.lead)}</p>${actions}</div>${cover?orbitalMark():''}</div></div>
${shelf}<div class="wrap content">${sections}${search?`<div hidden id="filter"><label for="query">${l.find}</label>
<input type="search" autocomplete="off" id="query" aria-controls="results"><p role="status">${l.matches} <span id="matches"></span></p></div>
<p id="empty" hidden>${l.none}</p><ul id="results">${list}</ul>`:''}</div>
</main><footer><div class="wrap"><span>EveMissLab · ASIRight.org</span><a href="/ai/manifest.json">${l.index}</a>
<a href="https://agiright.org/" rel="noreferrer">${l.sister}</a></div></footer></body></html>\n`;
}

export const notFound=`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>404 · ASIRight.org</title><link rel="stylesheet" href="/candidate.css"></head>
<body><main class="wrap content"><span class="spec">ASIRight.org / 404</span><h1>Page not found</h1><p lang="zh-Hant">找不到這個頁面。</p>
<div class="links"><a href="/">Home</a><a href="/zh/" lang="zh-Hant">繁中首頁</a></div></main></body></html>\n`;
