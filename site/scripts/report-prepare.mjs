import {readFileSync} from 'node:fs';
import {resolveRegistry} from '../src/lib/report-source.mjs';
import {makeReport} from '../src/lib/report-model.mjs';
const [path,...extra]=process.argv.slice(2);
if(!path||extra.length)throw Error('Usage: npm run reports:prepare -- path/to/spec.json');
const spec=JSON.parse(readFileSync(path,'utf8'));
const report=makeReport(resolveRegistry(spec.registry_commit),spec);
console.log(JSON.stringify({output_kind:'unpublished_ledger_entry_proposal',entry:{spec,expected_registry_sha256:report.registry_sha256,selection_snapshot:report.selection},report},null,2));
