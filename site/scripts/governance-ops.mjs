// Offline workbench. Requests contain no private material. Each output must be new.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,readFileSync,writeFileSync} from 'node:fs';
import {connectDossier,governanceReport,stageReturn,verifyPolicy,checkAnchor,compareGitHistory} from '../src/lib/governance-source.mjs';
import {makeRequest,syncLedger} from '../src/lib/review-governance.mjs';
import {readDossier,proposals} from '../src/lib/editorial-review.mjs';
import {registry} from '../src/lib/translation-catalog.mjs';
import ledger from '../review/governance.json' with {type:'json'};
import policy from '../review/reviewers.json' with {type:'json'};

function run(){
  const [command,...args]=process.argv.slice(2);
  const head=execFileSync('git',['rev-parse','--verify','HEAD'],{encoding:'utf8'}).trim();
  verifyPolicy(policy);checkAnchor(ledger);
  compareGitHistory(ledger,head);
  if(command==='status' && !args.length){
    const report=governanceReport(ledger,policy);
    for(const row of report.subjects){
      console.log(row.slot,'v'+row.revision,row.status,'| missing',row.missing.join(','),
        '| upstream',row.upstream.join(','));
    }
    console.log(report.decision,'| release BLOCKED');
    return;
  }
  const path=args.pop();
  assert.ok(path && path.endsWith('.json'),'provide a new JSON path');
  let result;
  if(command==='sync' && !args.length){
    result=syncLedger(ledger,connectDossier(readDossier(),proposals),policy);
    governanceReport(result,policy);
  }else if(command==='request' && args.length===4){
    const [slot,action,actor,evidence]=args;
    governanceReport(ledger,policy);
    if(action==='fidelity')assert.ok(registry.policy.approved_reviewers.includes(actor),'not enrolled for translation review');
    const request=makeRequest(ledger,policy,slot,action,actor,evidence);
    const current=connectDossier(readDossier(),proposals).find(i=>i.paper+'/'+i.language===slot);
    result={...request,subject:current,excerpt:proposals.find(e=>e.id===current.id),
      prior_events:ledger.events.filter(e=>e.slot===slot),release_authorized:false};
  }else if(command==='apply' && args.length===1){
    const input=lstatSync(args[0]);
    assert.ok(input.isFile() && input.size<=16384,'expected a small signed response');
    const bytes=readFileSync(args[0]);
    result=stageReturn(ledger,policy,JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
  }else throw Error('expected status, sync, request or apply');
  writeFileSync(path,JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600});
  console.log('Staged',command,'in a new file. No repository decisions or publication settings changed.');
}
try{run();}catch(e){
  // Avoid echoing any untrusted response or signature into the terminal.
  console.error('Review operation rejected. Check the current version, actor, action, evidence and new output path.',
    e.code==='EEXIST'?'Output exists.':'');
  process.exitCode=1;
}
