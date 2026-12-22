import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {manifest} from '../src/lib/site.mjs';
import {readerIndex,papers} from '../src/lib/reader-catalog.mjs';
import {translationIndex} from '../src/lib/translation-catalog.mjs';
import {buildReportPreview} from '../src/lib/report-source.mjs';
import {checkPolicyFiles,checkWorker,decision,endpointPaths,evaluateAudit,publicResources,
  rehearse,sha,verifyBundle} from '../src/lib/beta-preflight.mjs';
import {readBundle,startPreview} from './preview-http.mjs';

const args=process.argv.slice(2);
if(args.length>1||(args.length===1&&args[0]!=='--require-release'))throw Error('Unknown preflight argument');
const read=p=>readFileSync(p,'utf8'),json=p=>JSON.parse(read(p));
const resultDir='beta-receipts';
mkdirSync(resultDir,{recursive:true});
assert.ok(lstatSync(resultDir).isDirectory(),'expected a regular receipt directory');
for(const name of ['manifest','preflight','contract'])rmSync(resultDir+'/'+name+'.json',{force:true});
const checkout=execFileSync('git',['rev-parse','--verify','HEAD'],{encoding:'utf8'}).trim();
const model=manifest(),files=readBundle('dist'),resources=publicResources(model);
const bundle=verifyBundle(files,model);
const get=path=>JSON.parse(files.get(path).toString('utf8'));
const rules=checkPolicyFiles(files.get('_headers').toString(),files.get('robots.txt').toString());
checkWorker(json('wrangler.jsonc'));
assert.equal(model.stage,'P6');
assert.equal(model.production_ready,false);
assert.equal(model.status,'live_open_research_library');
assert.equal(model.intended_origin,'https://asiright.org');
assert.equal(model.sister_site,'https://agiright.org');
assert.deepEqual(get('ai/manifest.json'),model);
assert.deepEqual(get('.well-known/agent-map.json').action_endpoints,[]);
const receipt=json('security-reports/receipt.json');
assert.equal(receipt.workflow_run,process.env.GITHUB_RUN_ID??null,'audit run mismatch');
const security=evaluateAudit({pkg:json('package.json'),lockBytes:readFileSync('package-lock.json'),
  raw:json('security-reports/npm-audit.json'),receipt,commit:checkout});
const plan=json('release/cutover-plan.json');
const simulation=rehearse(plan,[...resources,'/missing-page/','/zh/missing-page/']);
const reader=get('papers/index.json'),translations=get('translations/index.json');
const {reports,archive}=buildReportPreview();
assert.deepEqual(reader,readerIndex());
assert.deepEqual(translations,translationIndex(papers));
assert.deepEqual(get('news/reports/index.json'),reports);
assert.deepEqual(get('news/reports/archive/index.json'),archive);
assert.equal(reports.publication_enabled,false);
assert.equal(reports.counts.published_editions,0);
assert.equal(get('news/index.json').counts.approved_events,0);
const historical=get('observatory/index.json');
assert.equal(historical.missing_receipts.length,historical.counts.missing_full_receipts);
const content={
  drafts:translations.records.filter(r=>r.state!=='reviewed'||r.production_approved!==true).length,
  unapproved:reader.records.filter(r=>r.production_approved!==true).length,
  unpublished:reports.counts.draft_editions-reports.counts.published_editions,
  historical_missing:historical.missing_receipts.length
};
const absent=['/missing-page/','/zh/missing-page/','/_headers','/.env','/news/registry.json',
  '/news/reports.json','/beta-receipts/preflight.json','/security-reports/receipt.json','/feed.xml','/sitemap-index.xml'];
const {server,origin}=await startPreview(files,rules);
let checked=0;
try{
  for(const path of [...resources,...absent]){
    const missing=absent.includes(path);
    const key=missing?'404.html':path.slice(1)+(path.endsWith('/')?'index.html':'');
    const expected=files.get(key);
    const mime=key.endsWith('.html')?'text/html':key.endsWith('.json')?'application/json':'text/plain';
    for(const method of ['GET','HEAD']){
      const response=await fetch(origin+path+'?check=preview',{method,redirect:'error',signal:AbortSignal.timeout(10000)});
      assert.equal(response.status,missing?404:200,path);
      assert.equal(response.headers.get('content-type').split(';')[0],mime);
      assert.equal(response.headers.get('x-robots-tag'),key.endsWith('.md')?'noindex, nofollow':null);
      assert.equal(response.headers.get('x-content-type-options'),'nosniff');
      assert.equal(response.headers.get('content-disposition'),key.endsWith('.md')?'attachment':null);
      assert.equal(Number(response.headers.get('content-length')),expected.length);
      const delivered=Buffer.from(await response.arrayBuffer());
      assert.ok(method==='HEAD'?delivered.length===0:delivered.equals(expected),'response byte mismatch '+path);
      checked++;
    }
    if(mime==='text/html')assert.match(expected.toString('utf8'),missing?/<meta\s+name="robots"\s+content="noindex, nofollow"/: /<meta\s+name="robots"\s+content="index, follow"/);
  }
}finally{await new Promise(done=>server.close(done));}

const contract={stage:'P5A',schema_version:1,source_commit:checkout,workflow_run:receipt.workflow_run,
  preview:'PASS',security,simulation,...decision(security,content),
  http:{scope:'loopback_only',pages:model.routes.length,machine_paths:endpointPaths(model).length,
    markdown_downloads:resources.filter(x=>x.endsWith('.md')).length,not_found:absent.length,requests:checked},
  publication_switch:false,domain_mutations:0};
const report={...contract,bundle_sha256:bundle.sha256,file_count:bundle.manifest.length,
  audit_observed_at:receipt.observed_at,scope:'static_preview_and_offline_rehearsal_only'};
for(const [name,data] of Object.entries({manifest:bundle.manifest,contract,preflight:report})){
  writeFileSync(resultDir+'/'+name+'.json',JSON.stringify(data,null,2)+'\n',{flag:'wx'});
}
console.log(JSON.stringify(report));
if(args.includes('--require-release')&&!report.release_authorized)process.exitCode=2;
