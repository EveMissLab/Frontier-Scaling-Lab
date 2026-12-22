// Loopback-only rehearsal of this project's static preview contract.
import {createServer} from 'node:http';
import {readFileSync,readdirSync,lstatSync} from 'node:fs';
import {join,extname} from 'node:path';
import {responseHeaders} from '../src/lib/beta-preflight.mjs';

export function readBundle(root){
  const files=new Map();
  function visit(path){
    const full=join(root,path),entry=lstatSync(full);
    if(entry.isSymbolicLink())throw Error('symlink in build output');
    if(entry.isDirectory()){
      for(const name of readdirSync(full).sort())visit(path?path+'/'+name:name);
    }else if(entry.isFile())files.set(path,readFileSync(full));
    else throw Error('unexpected file in build output');
  }
  visit('');
  return files;
}
const mime={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8',
  '.txt':'text/plain; charset=utf-8','.xml':'application/xml; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml',
  '.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.otf':'font/otf'};

export async function startPreview(files,rules){
  const server=createServer((req,res)=>{
    const path=req.url.split('?')[0];
    const headers=responseHeaders(rules,path);
    if(!['GET','HEAD'].includes(req.method)){
      res.writeHead(405,{...headers,allow:'GET, HEAD'}).end();return;
    }
    const file=path.slice(1)+(path.endsWith('/')?'index.html':'');
    const found=path.startsWith('/')&&file!=='_headers'&&file!=='404.html'&&files.has(file);
    const key=found?file:'404.html',data=files.get(key);
    const type=mime[extname(key)]??'application/octet-stream';
    res.writeHead(found?200:404,{'content-type':type,'content-length':data.length,
      ...(found?headers:responseHeaders(rules,'/'))});
    res.end(req.method==='HEAD'?undefined:data);
  });
  await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok));
  return {server,origin:'http://127.0.0.1:'+server.address().port};
}
