import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,readdirSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {assessAudit,validateLock} from '../src/lib/security-policy.mjs';
import {checkWorker, checkPolicyFiles, checkArtifact, evaluateAudit, rehearse, decision,
  responseHeaders, verifyBundle, endpointPaths} from '../src/lib/beta-preflight.mjs';
import {manifest} from '../src/lib/site.mjs';
import {startPreview} from '../scripts/preview-http.mjs';
import plan from '../release/cutover-plan.json' with {type:'json'};

const read=p=>readFileSync(p,'utf8');
const config=JSON.parse(read('wrangler.jsonc')),headers=read('public/_headers'),robots=read('public/robots.txt');
const model=manifest(),paths=model.routes.map(r=>r.href);
const sha=b=>createHash('sha256').update(b).digest('hex');
const commit='1'.repeat(40);
function audit(n=0){
  const pkg=JSON.parse(read('package.json')),lockBytes=readFileSync('package-lock.json');
  const counts={info:0,low:0,moderate:n,high:0,critical:0,total:n};
  const raw={auditReportVersion:2,metadata:{vulnerabilities:counts},
    vulnerabilities:n?{sample:{name:'sample',severity:'moderate',isDirect:false,range:'*',via:[]}}:{}};
  const receipt={schema_version:'0.1.0',source_commit:commit,registry:'https://registry.npmjs.org/',
    observed_at:'2026-12-14T23:00:00.000Z',
    site_release_authorized:false,npm_exit_code:0,lock_sha256:sha(lockBytes),lock:validateLock(pkg,JSON.parse(lockBytes)),
    ...assessAudit(raw,0)};
  return {pkg,lockBytes,raw,receipt,commit};
}

test('preflight covers every bilingual route, every machine endpoint and no actions',()=>{
  assert.equal(paths.length,292);assert.equal(new Set(endpointPaths(model)).size,14);
  assert.ok(endpointPaths(model).includes('/news/reports/archive/index.json'));
  assert.throws(()=>endpointPaths({...model,news_index:'https://elsewhere.invalid/'}));
  assert.throws(()=>endpointPaths({...model,report_index:model.report_archive}));
});
test('worker preview rejects any extra host binding, preview URL switch or wrong asset tree',()=>{
  checkWorker(config);
  for(const patch of [{routes:[]},{route:'*'},{workers_dev:true},{preview_urls:true},{name:'agiright'},
    {assets:{...config.assets,directory:'..'}},{assets:{...config.assets,not_found_handling:'single-page-application'}}]){
    assert.throws(()=>checkWorker({...config,...patch}));
  }
});
test('every raw download retains noindex, attachment and nosniff headers',()=>{
  const rules=checkPolicyFiles(headers,robots);
  for(const p of ['/papers/rai-gse-00/source.md','/papers/rai-gse-06/translations/en/r2.md']){
    const h=responseHeaders(rules,p);
    assert.equal(h['content-disposition'],'attachment');assert.equal(h['x-content-type-options'],'nosniff');
    assert.equal(h['x-robots-tag'],'noindex, nofollow');
  }
  assert.equal(responseHeaders(rules,'/news/')['content-disposition'],undefined);
  assert.equal(responseHeaders(rules,'/news/')['x-robots-tag'],undefined);
});
test('a permissive override or an additional crawler policy fails even if the old text remains',()=>{
  for(const bad of [headers+'\n/*\n  X-Robots-Tag: noindex, nofollow\n',headers.replace('attachment','inline'),
    headers.replace('nosniff','off'),headers+'\n/news/*\n  Access-Control-Allow-Origin: *\n']){
    assert.throws(()=>checkPolicyFiles(bad,robots));
  }
  assert.throws(()=>checkPolicyFiles(headers,robots+'\nDisallow: /news/'));
});
test('site output scans include hidden files, source maps, unsafe types and credential markers',()=>{
  checkArtifact('_astro/file.abc.js',Buffer.from('const ok=true;'));
  for(const path of ['debug.map','_astro/script.js.map','assets/.env','tmp/private.sql','_worker.js','pages/../.git/config']){
    assert.throws(()=>checkArtifact(path,Buffer.from('test')));
  }
  const marker='-----BEGIN '+'PRIVATE KEY-----';
  assert.throws(()=>checkArtifact('_astro/a.js',Buffer.from(marker)),e=>!e.message.includes(marker));
  assert.throws(()=>checkArtifact('index.html',Buffer.from([0xff,0xfe])));
});
test('preview residuals are recomputed from the raw audit and block release',()=>{
  const security=evaluateAudit(audit(1));
  assert.equal(security.preview,'PASS_WITH_RESIDUAL');assert.equal(security.release,'BLOCKED');
  assert.equal(evaluateAudit(audit()).release,'PASS');
});
test('missing or invalid audit timestamps cannot become evidence',()=>{
  for(const stamp of [undefined,null,'2026-04-31T00:00:00.000Z','not a date']){
    const a=audit();a.receipt.observed_at=stamp;
    assert.throws(()=>evaluateAudit(a),/audit timestamp/);
  }
});
test('a failed retry clears prior preview receipts before reading the build',()=>{
  const cwd=mkdtempSync(join(process.cwd(),'.beta-retry-'));
  try{
    const dir=join(cwd,'beta-receipts');
    mkdirSync(dir);
    for(const name of ['manifest','contract','preflight'])writeFileSync(join(dir,name+'.json'),'{"preview":"PASS"}');
    const result=spawnSync(process.execPath,[resolve('scripts/beta-preflight.mjs')],{cwd,encoding:'utf8'});
    assert.equal(result.status,1);
    assert.match(result.stderr,/ENOENT.*dist/);
    assert.deepEqual(readdirSync(dir),[]);
  }finally{rmSync(cwd,{recursive:true,force:true});}
});
test('a stale lock, wrong checkout, edited severity or falsely promoted review cannot pass',()=>{
  for(const patch of [{lock_sha256:'0'.repeat(64)},{source_commit:'0'.repeat(40)},
    {status:'PASS'},{site_release_authorized:true},{dependency_release_gate:'PASS'},{packages:[]},{npm_exit_code:1}]){
    const a=audit(1);Object.assign(a.receipt,patch);assert.throws(()=>evaluateAudit(a));
  }
  const b=audit(1);b.raw.metadata.vulnerabilities.moderate=0;
  assert.throws(()=>evaluateAudit(b));
});
test('apex and www preserve all paths and query strings through cutover and rollback',()=>{
  const proof=rehearse(plan,paths);
  assert.equal(proof.cases,584);assert.equal(proof.rollback_matches,true);assert.equal(proof.live_verified,false);
  assert.equal(proof.candidate_one_hop,292);
});
test('duplicate ownership, self redirects, altered rollback or extra sister hosts are rejected',()=>{
  for(const mutate of [
    p=>p.candidate.push(p.candidate[0]),p=>p.candidate[0].redirect='www.asiright.org',
    p=>p.candidate[1].redirect='www.asiright.org',p=>p.rollback[0].owner='asiright-site',
    p=>p.before[1].host='www.agiright.org',p=>p.preserve.pop(),p=>p.mode='live',
    p=>p.candidate[1].redirect='evil.invalid',p=>p.candidate[0].owner='sister_alias'
  ]){const p=structuredClone(plan);mutate(p);assert.throws(()=>rehearse(p,paths));}
  for(const x of ['//example.invalid/','/../escape','https://example.invalid','/with#fragment'])assert.throws(()=>rehearse(plan,[x]));
});
test('a clean dependency result cannot promote a preflight build to public beta',()=>{
  const input={drafts:2,unapproved:2,unpublished:4,historical_missing:2};
  const a=decision(evaluateAudit(audit()),input);
  assert.equal(a.production_ready,false);assert.equal(a.release_authorized,false);
  assert.equal(a.release,'BLOCKED');assert.ok(a.blockers.includes('OPERATOR_APPROVAL_PENDING'));
  assert.ok(!a.blockers.includes('DEPENDENCY_RESIDUALS'));
  assert.ok(decision(evaluateAudit(audit(1)),input).blockers.includes('DEPENDENCY_RESIDUALS'));
  assert.throws(()=>decision(evaluateAudit(audit()),{...input,drafts:-1}));
});
test('files missing from the expected public set cannot disappear silently',()=>{
  assert.throws(()=>verifyBundle(new Map(),model),/missing/);
});
test('loopback HTTP serves real attachment, 404 and HEAD semantics without serving controls',async()=>{
  const files=new Map([['index.html',Buffer.from('ok')],['404.html',Buffer.from('fallback')],
    ['papers/rai-gse-00/source.md',Buffer.from('source')],['_headers',Buffer.from(headers)]]);
  const {server,origin}=await startPreview(files,checkPolicyFiles(headers,robots));
  try{
    const ok=await fetch(origin+'/?a=1');assert.equal(ok.status,200);assert.equal(await ok.text(),'ok');
    const md=await fetch(origin+'/papers/rai-gse-00/source.md',{method:'HEAD'});
    assert.equal(md.headers.get('content-disposition'),'attachment');assert.equal(await md.text(),'');
    for(const path of ['/_headers','/no-such-resource/','/.env','/news/reports.json']){
      const r=await fetch(origin+path);assert.equal(r.status,404);assert.equal(await r.text(),'fallback');
      assert.equal(r.headers.get('x-robots-tag'),null);
      assert.equal(r.headers.get('x-content-type-options'),'nosniff');
    }
    assert.equal((await fetch(origin+'/',{method:'POST'})).status,405);
  }finally{await new Promise(resolve=>server.close(resolve));}
});
