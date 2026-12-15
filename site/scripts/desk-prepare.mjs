import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,readFileSync,writeFileSync} from 'node:fs';
import {compareGitHistory} from '../src/lib/governance-source.mjs';
import {registry} from '../src/lib/translation-catalog.mjs';
import {snapshot,prepare} from '../src/lib/desk-source.mjs';
import {deskModel} from '../src/lib/desk-model.mjs';
import ledger from '../review/governance.json' with {type:'json'};
import policy from '../review/reviewers.json' with {type:'json'};

try{
  const [input,slot,actor,evidence,out,...rest]=process.argv.slice(2);
  assert.ok(!rest.length && out?.endsWith('.json'));
  compareGitHistory(ledger,execFileSync('git',['rev-parse','--verify','HEAD'],{encoding:'utf8'}).trim());
  const data=snapshot(),model=deskModel(data),stat=lstatSync(input);
  assert.ok(stat.isFile() && stat.size<=model.limit);
  const draft=model.parse(new TextDecoder('utf-8',{fatal:true}).decode(readFileSync(input)));
  const request=prepare(data,draft,slot,actor,evidence,ledger,policy,registry.policy.approved_reviewers);
  writeFileSync(out,JSON.stringify(request,null,2)+'\n',{mode:0o600,flag:'wx'});
  console.log('Unsigned P5D request created. No draft notes, signature or release authorization added.');
}catch{
  console.error('No request prepared. Verify draft version, checked mark, rationale, role, evidence, prerequisites and unused output path.');
  process.exitCode=1;
}
