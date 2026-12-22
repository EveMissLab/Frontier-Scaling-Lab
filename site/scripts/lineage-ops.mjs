import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,readFileSync,writeFileSync,realpathSync,mkdirSync,rmSync} from 'node:fs';
import {basename,dirname,resolve,relative,isAbsolute,sep} from 'node:path';
import {compareGitHistory} from '../src/lib/governance-source.mjs';
import {deskModel} from '../src/lib/desk-model.mjs';
import {official} from '../src/lib/routing-source.mjs';

import {priorDesk,reviewHistory,previewChange} from '../src/lib/lineage-source.mjs';
import {transferDraft} from '../src/lib/lineage-model.mjs';
import {digest} from '../src/lib/news-registry.mjs';

function input(path,limit=1024*1024){
  const stat=lstatSync(path);
  assert.ok(stat.isFile()&&stat.size<=limit);
  return new TextDecoder('utf-8',{fatal:true}).decode(readFileSync(path)).replaceAll('\r\n','\n');
}
function checkOutput(path){
  const root=realpathSync('..'),dir=realpathSync(dirname(path));
  const name=basename(path);
  assert.ok(name&&name!=='.'&&name!=='..');
  const rel=relative(root,dir);
  assert.ok(isAbsolute(rel)||rel==='..'||rel.startsWith('..'+sep)||
    dir===resolve(root,'site','governance-work')||dir.startsWith(resolve(root,'site','governance-work')+sep));
}
try{
  const [command,...args]=process.argv.slice(2);
  const out=args.pop();
  checkOutput(out);
  const ctx=official();
  compareGitHistory(ctx.log,execFileSync('git',['rev-parse','--verify','HEAD'],{encoding:'utf8'}).trim());
  const report=reviewHistory(ctx);
  const write=(path,obj)=>{
    assert.ok(path.endsWith('.json'));
    writeFileSync(path,JSON.stringify(obj,null,2)+'\n',{flag:'wx',mode:0o600});
  };
  if(command==='report'&&!args.length)write(out,report);
  else if(command==='propose'&&args.length===3){
    const [slot,field,path]=args;
    const value=input(path,16384).replace(/\n$/,'');
    write(out,previewChange(ctx,slot,field,value));
  }else if(command==='migrate'&&args.length===1){
    const base=priorDesk(),raw=input(args[0],deskModel(base).limit);
    const result=transferDraft(deskModel,base,ctx.data,report,raw);
    const receipt={stage:'P5H',from_snapshot:report.from_snapshot,to_snapshot:report.to_snapshot,
      report_sha256:digest(report),from_draft:digest(JSON.parse(raw)),to_draft:digest(JSON.parse(result.text)),
      retained:result.retained,recheck:result.recheck,release_authorized:false};
    mkdirSync(out,{mode:0o700});
    try{
      write(resolve(out,'draft.json'),JSON.parse(result.text));
      write(resolve(out,'report.json'),report);
      write(resolve(out,'receipt.json'),receipt);
    }catch(e){rmSync(out,{recursive:true,force:true});throw e;}
  }else throw Error();
  console.log('Wrote a new private output. No changes to registrations, signatures, assignments or publication.');
}catch{
  console.error('No new result. Check history, pinned input, field, UTF-8 encoding and fresh private output path.');
  process.exitCode=1;
}
