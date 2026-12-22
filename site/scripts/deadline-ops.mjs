import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {lstatSync,readFileSync,writeFileSync,realpathSync} from 'node:fs';
import {dirname,relative,isAbsolute,sep,resolve} from 'node:path';
import {compareGitHistory} from '../src/lib/governance-source.mjs';
import {deskModel} from '../src/lib/desk-model.mjs';
import {routingModel} from '../src/lib/routing-model.mjs';
import {official} from '../src/lib/routing-source.mjs';
import {deadlineModel} from '../src/lib/deadline-model.mjs';

function read(p,limit){
  const stat=lstatSync(p);
  assert.ok(stat.isFile()&&stat.size<=limit);
  return new TextDecoder('utf-8',{fatal:true}).decode(readFileSync(p));
}
try{
  const [command,path,...args]=process.argv.slice(2);
  const output=args.pop(),stamp=args.pop();
  assert.ok(output.endsWith('.json'));
  const root=realpathSync('..'),dir=realpathSync(dirname(output)),r=relative(root,dir);
  const work=resolve(root,'site','governance-work');
  assert.ok(isAbsolute(r)||r==='..'||r.startsWith('..'+sep)||dir===work||dir.startsWith(work+sep));
  const now=stamp==='now'?Date.now():Date.parse(stamp);
  if(stamp!=='now')assert.equal(new Date(now).toISOString(),stamp);
  const ctx=official();
  compareGitHistory(ctx.log,execFileSync('git',['rev-parse','--verify','HEAD'],{encoding:'utf8'}).trim());
  const desk=deskModel(ctx.data),d=desk.parse(read(path,desk.limit));
  const m=deadlineModel(ctx.data,ctx.directory,desk,routingModel);
  const load=name=>m.parse(read(name,m.limit),d,now);
  let content;
  if(command==='status'&&args.length===1){
    const report=m.inspect(args[0]==='-'?null:load(args[0]),d,now);
    // Keep the role queue useful without copying free-text handoff notes into reports.
    report.items=report.items.map(({history,...row})=>({...row,event_count:history.length}));
    content=JSON.stringify(report,null,2)+'\n';
  }else if(command==='start'&&!args.length){
    content=m.serialize(m.start(d,now,randomBytes(16).toString('hex')),d,now);
  }else if(command==='merge'&&args.length===2){
    content=m.serialize(m.merge(load(args[0]),load(args[1]),d,now),d,now);
  }else throw Error();
  writeFileSync(output,content,{flag:'wx',mode:0o600});
  console.log('New offline record written. No signatures, policy changes, notifications or publication.');
}catch{
  console.error('Coordination refused. Check roles, assignment, draft, time, file versions, conflicts and unused private output.');
  process.exitCode=1;
}
