import {buildReports} from '../src/lib/report-source.mjs';
const [id,...extra]=process.argv.slice(2);
if(!id||extra.length)throw Error('Usage: npm run reports:inspect -- weekly-2026-w50-r1');
const report=buildReports().find(r=>r.id===id);
if(!report)throw Error('Unknown engineering draft');
console.log(JSON.stringify({output_kind:'unpublished_engineering_draft',...report},null,2));
