import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,readFileSync,writeFileSync,realpathSync} from 'node:fs';
import {basename,dirname,resolve,relative,isAbsolute,sep} from 'node:path';
import {compareGitHistory} from '../src/lib/governance-source.mjs';
import {deskModel} from '../src/lib/desk-model.mjs';
import {official,schedule,issue,receive,saveResult} from '../src/lib/routing-source.mjs';

function input(path,limit=1024*1024){
  const stat=lstatSync(path);
  assert.ok(stat.isFile()&&stat.size<=limit);
  return new TextDecoder('utf-8',{fatal:true}).decode(readFileSync(path)).replaceAll('\r\n','\n');
}
function read(path){
  const text=input(path),obj=JSON.parse(text);
  assert.equal(JSON.stringify(obj,null,2)+'\n',text);
  return obj;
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
  const [command,file,...args]=process.argv.slice(2);
  const out=args.pop();
  checkOutput(out);
  const ctx=official();
  compareGitHistory(ctx.log,execFileSync('git',['rev-parse','--verify','HEAD'],{encoding:'utf8'}).trim());
  const model=deskModel(ctx.data),draft=model.parse(input(file,model.limit));
  const write=obj=>{
    assert.ok(out.endsWith('.json'));
    writeFileSync(out,JSON.stringify(obj,null,2)+'\n',{flag:'wx',mode:0o600});
  };
  if(command==='plan'&&args.length===0)write(schedule(ctx,draft));
  else if(command==='request'&&args.length===2)write(issue(ctx,draft,...args));
  else if(command==='apply'&&args.length===2)saveResult(out,receive(ctx,draft,read(args[0]),read(args[1])));
  else throw Error();
  console.log('Created offline review output. The tracked ledger, policy and publication settings are unchanged.');
}catch{
  console.error('Routing refused. Check the draft, assignment, current signed response and fresh private output path.');
  process.exitCode=1;
}
