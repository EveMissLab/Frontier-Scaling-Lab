import ledger from '../../news/reports.json' with {type:'json'};
import {execFileSync} from 'node:child_process';
import {validateReportLedger,projectReportIndex} from './report-model.mjs';
export function resolveRegistry(commit,siteDir=process.cwd()){
  if(!/^[a-f0-9]{40}$/.test(commit))throw Error('registry commit must be a full Git SHA');
  const git=args=>execFileSync('git',['-C',siteDir,...args],{encoding:'utf8',maxBuffer:8*1024*1024});
  if(git(['rev-parse','--verify',commit+'^{commit}']).trim()!==commit)throw Error('registry commit mismatch');
  return JSON.parse(git(['show',commit+':site/news/registry.json']));
}
export function readReportLedger(){return structuredClone(ledger);}
export function buildReports(){return validateReportLedger(readReportLedger(),resolveRegistry);}
export function buildReportIndex(){return projectReportIndex(buildReports());}
