import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { validateLock, assessAudit } from '../src/lib/security-policy.mjs';

const release = process.argv.slice(2).includes('--release');
if (process.argv.slice(2).some(arg=>arg!=='--release')) throw Error('Unknown audit argument');
const dir='security-reports';
mkdirSync(dir,{recursive:true});
const receipt = {
  schema_version:'0.1.0', observed_at:new Date().toISOString(), node:process.version,
  registry:'https://registry.npmjs.org/', scope:'all locked dependencies including development and optional packages',
  policy:release?'release_zero_known':'preview_no_high_or_critical', status:'BLOCKED',
  dependency_release_gate:'BLOCKED', site_release_authorized:false,
};
const save = () => writeFileSync(dir+'/receipt.json',JSON.stringify(receipt,null,2)+'\n');
try {
  receipt.source_commit=execFileSync('git',['rev-parse','--verify','HEAD'],{encoding:'utf8'}).trim();
  receipt.workflow_run=process.env.GITHUB_RUN_ID??null;
  const pkg=JSON.parse(readFileSync('package.json','utf8'));
  const lockBytes=readFileSync('package-lock.json');
  receipt.lock_sha256=createHash('sha256').update(lockBytes).digest('hex');
  receipt.lock=validateLock(pkg,JSON.parse(lockBytes.toString('utf8')));
  const npm=process.env.npm_execpath;
  if (!npm) throw Error('Run through npm run security:check or npm run security:release');
  const version=spawnSync(process.execPath,[npm,'--version'],{encoding:'utf8',timeout:10000});
  if(version.error||version.status!==0)throw Error('npm version unavailable');
  receipt.npm=version.stdout.trim();
  const result=spawnSync(process.execPath,[npm,'audit','--package-lock-only','--json','--audit-level='+ (release?'info':'high'),'--registry=https://registry.npmjs.org/','--ignore-scripts'],{encoding:'utf8',timeout:120000,maxBuffer:16*1024*1024});
  receipt.npm_exit_code=result.status;
  if(result.error || result.signal)throw Error('npm audit execution failed or timed out');
  let audit;
  try { audit=JSON.parse(result.stdout); } catch { throw Error('npm audit did not return valid JSON'); }
  writeFileSync(dir+'/npm-audit.json',JSON.stringify(audit,null,2)+'\n');
  Object.assign(receipt,assessAudit(audit,result.status,{release}));
} catch (error) {
  receipt.status='BLOCKED';
  receipt.dependency_release_gate='BLOCKED';
  receipt.error=error instanceof Error ? error.message : 'Unknown audit error';
}
save();
console.log(JSON.stringify({status:receipt.status,policy:receipt.policy,dependency_release_gate:receipt.dependency_release_gate,counts:receipt.counts,lock_sha256:receipt.lock_sha256,lock:receipt.lock,error:receipt.error}));
if(receipt.status==='BLOCKED')process.exitCode=1;
