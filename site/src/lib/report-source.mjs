import ledger from '../../news/reports.json' with {type:'json'};
import historyPins from '../../news/report-history-pins.json' with {type:'json'};
import {execFileSync} from 'node:child_process';
import {validateReportLedger,projectReportIndex} from './report-model.mjs';
import {buildReportArchive,projectReportArchive} from './report-archive.mjs';
export function resolveRegistry(commit,siteDir=process.cwd()){
  if(!/^[a-f0-9]{40}$/.test(commit))throw Error('registry commit must be a full Git SHA');
  const git=args=>execFileSync('git',['-C',siteDir,...args],{encoding:'utf8',maxBuffer:8*1024*1024});
  if(git(['rev-parse','--verify',commit+'^{commit}']).trim()!==commit)throw Error('registry commit mismatch');
  return JSON.parse(git(['show',commit+':site/news/registry.json']));
}
export function readReportLedger(){return structuredClone(ledger);}
export function buildReports(){
  // Reuse a single read of each immutable input within this reconstruction.
  const inputs=new Map();
  const reports=validateReportLedger(readReportLedger(),commit=>{
    if(!inputs.has(commit))inputs.set(commit,resolveRegistry(commit));
    return inputs.get(commit);
  });
  if(historyPins.schema_version!=='1.0.0'||historyPins.baseline_commit!=='1cb5771ddfe2ae791526eb44c8811fc5c03d80cd'||
     !Array.isArray(historyPins.reports)||historyPins.reports.length!==2)throw Error('invalid P4B history pins');
  for(const [i,pin] of historyPins.reports.entries()){
    if(reports[i]?.id!==pin.id||reports[i]?.report_sha256!==pin.sha256)throw Error('historical report digest changed: '+pin.id);
  }
  return reports;
}
export function buildReportIndex(){return projectReportIndex(buildReports());}
export function buildArchive(){return buildReportArchive(buildReports());}
export function buildArchiveIndex(){return projectReportArchive(buildArchive());}
export function buildReportPreview(){
  const reports=buildReports();
  return {reports:projectReportIndex(reports),archive:projectReportArchive(buildReportArchive(reports))};
}
