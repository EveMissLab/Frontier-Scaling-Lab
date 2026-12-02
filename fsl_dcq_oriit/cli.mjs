// SPDX-License-Identifier: Apache-2.0
import {readFileSync,statSync} from 'node:fs';
import {audit,catalogCheck} from './audit.mjs';
const MAX=8*1024*1024;
function read(p){const st=statSync(p);if(!st.isFile()||st.size>MAX)throw Error("input must be a regular file <=8 MiB");const b=readFileSync(p);if(b.length>MAX)throw Error("input too large");return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(b))}
try {
 const args=process.argv.slice(2),catalog=read(new URL('../data/dcq_oriit_indicator_catalog_v0.2.json',import.meta.url));
 const totals=catalogCheck(catalog);
 if(args.length===1&&args[0]==='catalog'){console.log(JSON.stringify({catalog,totals},null,2))}
 else if(args[0]==='audit'&&(args.length===5||args.length===7)&&args[1]==='--file'&&args[3]==='--as-of'&&(args.length===5||args[5]==='--mode')){
  const schema=read(new URL('../data/dcq_oriit_observation_schema_v0.2.json',import.meta.url));
  const result=audit(read(args[2]),schema,args[4],args[6]??'strict_known_at_time');
  console.log(JSON.stringify(result,null,2));if(result.structure_status!=='valid')process.exitCode=2;
 } else throw Error("usage: node fsl_dcq_oriit/cli.mjs catalog | audit --file PATH --as-of UTC [--mode MODE]");
} catch(e){console.error(JSON.stringify({structure_status:'invalid',scientific_certification:'not_performed',error:String(e.message??e)}));process.exitCode=2}
