// Offline policy checks for the P5A preview. No production switch or provider API.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {assessAudit,validateLock} from './security-policy.mjs';
import {papers} from './reader-catalog.mjs';
import {translationFor} from './translation-catalog.mjs';

export const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const downloads=papers.flatMap(p=>{const t=translationFor(p);return t?.preview_eligible?[p.download_url,t.record.download_url]:[p.download_url];});
const endpointKeys=['research_inventory','paper_reader','translation_registry','research_search',
  'research_archive','observation_index','indicator_index','history_index','news_index','report_index','report_archive'];

function validatePath(path){
  assert.ok(typeof path==='string'&&/^\/(?!\/)[-.a-z0-9_/]*$/.test(path)&&
    !path.includes('//')&&!path.split('/').some(p=>p==='.'||p==='..'),'invalid public path');
  return path;
}
export function endpointPaths(model){
  const paths=['/llms.txt','/.well-known/agent-map.json','/ai/manifest.json',...endpointKeys.map(k=>model[k])];
  paths.forEach(validatePath);
  assert.equal(new Set(paths).size,paths.length,'duplicate endpoint');
  return paths;
}
export function publicResources(model){
  return [...model.routes.map(r=>validatePath(r.href)),...endpointPaths(model),...downloads];
}
export function checkWorker(config){
  assert.deepEqual(config,{
    $schema:'node_modules/wrangler/config-schema.json',name:'asiright-site',compatibility_date:'2026-12-14',
    assets:{directory:'./dist',not_found_handling:'404-page'},workers_dev:false,preview_urls:false
  },'unexpected preview worker binding or publishing change');
}

const globalHeaders={'x-content-type-options':'nosniff',
  'referrer-policy':'strict-origin-when-cross-origin'};
const attachmentHeaders={'content-type':'text/plain; charset=utf-8','content-disposition':'attachment',
  'x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow'};
export function checkPolicyFiles(text,robots){
  assert.deepEqual(robots.split(/\r?\n/).map(s=>s.trim()).filter(s=>s&&!s.startsWith('#')),
    ['User-agent: *','Allow: /','Sitemap: https://asiright.org/sitemap.xml'],'crawler policy must match live public indexing contract');
  const rules=new Map();
  let current;
  for(const line of text.split(/\r?\n/)){
    if(!line.trim()||line.trim().startsWith('#'))continue;
    if(line.startsWith('/')){
      assert.ok(!rules.has(line),'duplicate header rule');
      current={};rules.set(line,current);
    }else{
      const match=/^\s+([a-zA-Z-]+):\s*(.+?)\s*$/.exec(line);
      assert.ok(current&&match,'unexpected header directive');
      const key=match[1].toLowerCase();
      assert.ok(!Object.hasOwn(current,key),'duplicate header');
      current[key]=match[2];
    }
  }
  const expected=new Map([['/*',globalHeaders],['/papers/*/source.md',attachmentHeaders],
    ['/papers/*/translations/en/*.md',attachmentHeaders]]);
  assert.deepEqual(rules,expected,'preview header policy changed');
  return rules;
}
export function responseHeaders(rules,path){
  const key=/^\/papers\/[^/]+\/source\.md$/.test(path)?'/papers/*/source.md'
    :/^\/papers\/[^/]+\/translations\/en\/[^/]+\.md$/.test(path)?'/papers/*/translations/en/*.md':path;
  return {...rules.get('/*'),...rules.get(key)};
}

const font=/^_astro\/[\w.-]+\.(?:woff2?|ttf|otf)$/;
const asset=/^_astro\/[\w.-]+\.(?:css|js)$/;
const credentialMarkers=[
  /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/,
  /\b(?:gh[pousr]_[a-zA-Z0-9]{32,}|github_pat_[a-zA-Z0-9_]{40,}|sk-(?:proj-)?[a-zA-Z0-9_-]{32,})\b/,
  /\b(?:CLOUDFLARE_API_TOKEN|OPENAI_API_KEY|AWS_SECRET_ACCESS_KEY|GITHUB_TOKEN)\s*[:=]\s*["']?[^\s"'<>]{12,}/i
];
export function checkArtifact(path,bytes){
  if(!/^(?:[a-zA-Z0-9_\-.]+\/)*[a-zA-Z0-9_\-.]+$/.test(path)||
     path.split('/').some(p=>p.startsWith('.')&&p!=='.well-known')||
     !(font.test(path)||asset.test(path)||path==='_headers'||path==='favicon.svg'||path==='og-card.svg'||/\.(?:html|json|txt|md|xml)$/.test(path))){
    throw Error('unexpected build file type or location');
  }
  const payload=font.test(path)?bytes.toString('latin1'):new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  if(credentialMarkers.some(pattern=>pattern.test(payload)))throw Error('possible credential material in generated output');
}
export function verifyBundle(files,model){
  const expected=new Set(['404.html','_headers','robots.txt','favicon.svg','og-card.svg','sitemap.xml',...publicResources(model).map(p=>
    p.slice(1)+(p.endsWith('/')?'index.html':''))]);
  for(const path of expected)assert.ok(files.has(path),'missing public resource '+path);
  const manifest=[];
  for(const [path,bytes] of files){
    assert.ok(expected.has(path)||asset.test(path)||font.test(path),'unlisted public resource');
    checkArtifact(path,bytes);
    manifest.push({path,bytes:bytes.length,sha256:sha(bytes)});
  }
  manifest.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
  return {manifest,sha256:sha(JSON.stringify(manifest))};
}

export function evaluateAudit({pkg,lockBytes,receipt,raw,commit}){
  assert.match(commit,/^[a-f0-9]{40}$/);
  assert.equal(receipt.source_commit,commit,'dependency receipt belongs to another checkout');
  assert.equal(receipt.schema_version,'0.1.0');
  assert.ok(typeof receipt.observed_at==='string'&&Number.isFinite(Date.parse(receipt.observed_at))&&
    new Date(receipt.observed_at).toISOString()===receipt.observed_at,'invalid audit timestamp');
  assert.equal(receipt.registry,'https://registry.npmjs.org/');
  assert.equal(receipt.site_release_authorized,false);
  assert.equal(receipt.npm_exit_code,0);
  assert.equal(receipt.lock_sha256,sha(lockBytes),'wrong dependency lock bytes');
  assert.deepEqual(receipt.lock,validateLock(pkg,JSON.parse(lockBytes)));
  const preview=assessAudit(raw,receipt.npm_exit_code);
  assert.notEqual(preview.status,'BLOCKED','preview audit failed');
  for(const [key,value] of Object.entries(preview))assert.deepEqual(receipt[key],value,'audit mismatch '+key);
  const strict=assessAudit(raw,receipt.npm_exit_code,{release:true});
  return {preview:preview.status,release:strict.status,counts:preview.counts,lock_sha256:receipt.lock_sha256};
}

const apex='asiright.org',www='www.asiright.org',sister='agiright.org';
function resolveRoute(entries,host,path){
  const seen=new Set();
  let at=new URL('https://'+host+path);
  while(at.hostname!==sister){
    assert.ok(!seen.has(at.hostname),'redirect loop');seen.add(at.hostname);
    const rule=entries.find(e=>e.host===at.hostname);
    assert.ok(rule,'unknown host');
    if(rule.redirect===null)break;
    assert.ok([apex,www,sister].includes(rule.redirect),'unknown redirect');
    at.hostname=rule.redirect;
  }
  return at.href;
}
export function rehearse(plan,paths){
  assert.equal(plan.schema_version,1);assert.equal(plan.mode,'offline_rehearsal_only');
  assert.equal(plan.baseline_source,'P0_documented_assumption_unverified');
  assert.deepEqual(plan.preserve,[sister,'www.agiright.org']);
  assert.deepEqual(plan.rollback,plan.before,'rollback must restore both aliases exactly');
  for(const [phase,owner] of [['before','sister_alias'],['candidate','asiright-site']]){
    const rules=plan[phase];
    assert.deepEqual(rules.map(r=>r.host).sort(),[apex,www],'one owner required for each host');
    for(const rule of rules){
      assert.equal(rule.owner,owner);
      assert.deepEqual(Object.keys(rule).sort(),['host','owner','redirect']);
    }
  }
  assert.ok(paths.length>0);
  let cases=0,redirects=0;
  for(const path of paths){
    const suffix=validatePath(path)+'?preview=1&lang=zh%2DHant';
    for(const host of [apex,www]){
      const before=resolveRoute(plan.before,host,suffix);
      assert.equal(before,'https://'+sister+suffix);
      assert.equal(resolveRoute(plan.candidate,host,suffix),'https://'+apex+suffix);
      assert.equal(resolveRoute(plan.rollback,host,suffix),before);
      if(host===www)redirects++;
      cases++;
    }
  }
  return {mode:plan.mode,cases,candidate_one_hop:redirects,rollback_matches:true,
    live_verified:false,plan_sha256:sha(JSON.stringify(plan))};
}

export function decision(security,content){
  assert.deepEqual(Object.keys(content).sort(),['drafts','historical_missing','unapproved','unpublished']);
  for(const n of Object.values(content))assert.ok(Number.isSafeInteger(n)&&n>=0,'invalid editorial count');
  assert.ok(['BLOCKED','PASS'].includes(security.release));
  // This rehearsal cannot consume an approval, release an asset or change routes.
  const blockers=['PREVIEW_ONLY','HOST_BINDINGS_AND_TLS_UNVERIFIED','LIVE_ROLLBACK_UNVERIFIED','OPERATOR_APPROVAL_PENDING'];
  if(security.release!=='PASS')blockers.push('DEPENDENCY_RESIDUALS');
  if(content.unapproved)blockers.push('MANUSCRIPT_APPROVAL_PENDING');
  if(content.drafts)blockers.push('TRANSLATION_REVIEW_PENDING');
  return {release:'BLOCKED',production_ready:false,release_authorized:false,blockers,
    content,live_actions:[],requires_separate_release_review:true};
}
