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
export function buildReports(){const reports=validateReportLedger(readReportLedger(),resolveRegistry);for(const pin of historyPins.reports){if(reports.find(r=>r.id===pin.id)?.report_sha256!==pin.sha256)throw Error('historical report digest changed: '+pin.id);}return reports;}
export function buildReportIndex(){return projectReportIndex(buildReports());}

export function buildArchive(){return buildReportArchive(buildReports());}
export function buildArchiveIndex(){return projectReportArchive(buildArchive());}
