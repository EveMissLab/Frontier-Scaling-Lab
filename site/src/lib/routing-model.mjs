// Embedded in the offline console and shared with the CLI. No network or signing capability.
export function exampleDirectory(creators){
  return {capacity:2,simulation:true,creators:structuredClone(creators),fidelity:['demo-language'],
    reviewers:[['demo-text-a','text'],['demo-text-b','text'],['demo-rights-a','rights'],
      ['demo-rights-b','rights'],['demo-language','fidelity'],['demo-editor','editor']].map(([id,role])=>({id,role}))};
}

export function routingModel(data,directory,desk){
  const roles={text:'text',rights:'rights',fidelity:'fidelity',recommend:'editor',
    withdraw:'editor',revoke:'rights',changes:'text',reopen:'editor'};
  const compare=(a,b)=>a<b?-1:a>b?1:0;
  const check=x=>{if(!x)throw Error('不適用的分派資料或處置');};
  const {capacity,reviewers,fidelity,creators,simulation}=directory;
  check(Number.isInteger(capacity)&&capacity>=1&&capacity<=data.rows.length*4);
  check(Array.isArray(reviewers)&&Array.isArray(fidelity)&&typeof simulation==='boolean');
  check(new Set(reviewers.map(r=>r.id)).size===reviewers.length);
  for(const r of reviewers){
    check(typeof r.id==='string'&&/^[a-z0-9][a-z0-9.-]{0,79}$/.test(r.id));
    check(['text','rights','fidelity','editor'].includes(r.role));
  }
  for(const r of data.rows)check(Array.isArray(creators[r.slot])&&creators[r.slot].length);

  function plan(draft){
    desk.validate(draft);
    const tasks=[],pool=[];
    function task(row,action,reason=null,requires=[]){
      const role=roles[action]||'editor';
      const t={slot:row.slot,revision:row.revision,tip_sha256:row.tip_sha256,action,role,actor:null,
        state:requires.length?'waiting':'escalated',reason,requires};
      tasks.push(t);
      if(reason||requires.length)return;
      const qualified=reviewers.filter(r=>r.role===role);
      const external=qualified.filter(r=>!creators[row.slot].includes(r.id));
      const ids=external.filter(r=>role!=='fidelity'||fidelity.includes(r.id)).map(r=>r.id);
      if(!ids.length)t.reason=!qualified.length?'vacancy':!external.length?'conflict':'independent';
      else pool.push({t,ids});
    }
    for(const [index,r] of data.rows.entries()){
      const v=draft.items[index];
      // A local exception suspends just this subject. Unreviewed actions never grant authority.
      if(v.mark==='escalate'||v.mark==='follow'){
        task(r,'resolve',r.status==='parent_hold'?'parent_hold':v.mark==='escalate'?'adjudicate':'supplement');continue;
      }
      const chosen=v.mark==='checked'?v.action:'';
      if(v.mark==='checked'&&(!chosen||!v.note.trim())){task(r,'resolve','incomplete');continue;}
      const closed=r.missing.includes('new_revision');
      const waiting=r.missing.filter(x=>x!=='recommend');
      if(chosen){
        const valid=closed ? chosen==='reopen':
          ['changes','withdraw'].includes(chosen)||
          (chosen==='revoke'&&!r.missing.includes('rights'))||
          (r.status==='pending'&&r.missing.includes(chosen)&&(chosen!=='recommend'||!waiting.length));
        if(!valid){task(r,'resolve','prerequisite');continue;}
        if(['changes','withdraw','revoke','reopen'].includes(chosen)){task(r,chosen);continue;}
      }
      if(closed||r.status==='parent_hold'){task(r,'resolve',closed?'closed':'parent_hold');continue;}
      for(const a of ['text','rights','fidelity','recommend']){
        if(!r.missing.includes(a))continue;
        if(a==='recommend'&&waiting.length)task(r,a,'dependencies',waiting);
        else task(r,a);
      }
    }
    // Capacitated bipartite matching. Try unused load first, then reroute an existing match
    // along an augmenting path. No eligible task is lost to a first-come greedy choice.
    const held=new Map(reviewers.map(r=>[r.id,[]]));
    function place(job,seen){
      const sorted=job.ids.slice().sort((a,b)=>held.get(a).length-held.get(b).length||compare(a,b));
      for(const id of sorted){
        if(seen.has(id))continue;
        seen.add(id);
        const list=held.get(id);
        if(list.length<capacity){list.push(job);return true;}
        for(let i=0;i<list.length;i++){
          if(place(list[i],seen)){list[i]=job;return true;}
        }
      }
      return false;
    }
    pool.sort((a,b)=>a.ids.length-b.ids.length||compare(a.t.slot,b.t.slot)||compare(a.t.action,b.t.action));
    for(const job of pool)if(!place(job,new Set()))job.t.reason='capacity';
    for(const [id,list] of held)for(const {t} of list){t.actor=id;t.state='assigned';}
    const counts={assigned:0,waiting:0,escalated:0},groups=new Map();
    for(const t of tasks){
      counts[t.state]++;
      if(t.state!=='escalated')continue;
      const key=t.role+'/'+t.reason;
      if(!groups.has(key))groups.set(key,{role:t.role,reason:t.reason,slots:[]});
      groups.get(key).slots.push(t.slot);
    }
    return {stage:'P5F',schema_version:1,snapshot_sha256:data.snapshot_sha256,capacity,simulation,
      counts,tasks,exceptions:[...groups.values()],release_authorized:false};
  }
  function resolve(draft,slot,outcome,reason){
    const next=structuredClone(desk.validate(draft)),v=next.items.find(i=>i.slot===slot);
    const outcomes={supplement:['follow','','退回補件'],resume:['open','','恢復審閱'],revise:['checked','changes','擬請退修']};
    check(v&&['escalate','follow'].includes(v.mark)&&typeof outcome==='string'&&Object.hasOwn(outcomes,outcome));
    check(typeof reason==='string'&&reason.trim()&&reason.length<=500);
    const [mark,action,label]=outcomes[outcome];
    v.note=(v.note?v.note+'\n':'')+'〔'+label+'〕'+reason.trim();
    v.mark=mark;v.action=action;
    return desk.validate(next);
  }
  return {plan,resolve};
}
