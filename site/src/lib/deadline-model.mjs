// Shared, offline, unsigned coordination. The only source of eligible assignees is P5F.
// All dates inside the protocol are UTC milliseconds. No host locale, timers or storage here.
export function deadlineModel(data,directory,desk,routingModel){
  const router=routingModel(data,directory,desk);
  const defaults=Object.freeze({hours:48,warn:6,grace:24});
  const H=3600000,limit=524288;
  const format='ASIRight/P5G/work/1';
  const check=(ok,msg='協作檔格式、版本或時點不符')=>{if(!ok)throw Error(msg);};
  const exact=(o,keys)=>check(o&&typeof o==='object'&&!Array.isArray(o)&&
    Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k)));
  const time=t=>check(Number.isSafeInteger(t)&&t>=Date.UTC(2000,0,1)&&t<Date.UTC(2200,0,1));
  const taipei=t=>new Date(t+8*H).toISOString().slice(0,16).replace('T',' ');
  const compare=(a,b)=>a.key<b.key?-1:a.key>b.key?1:a.seq-b.seq;
  const keyOf=t=>t.slot+'#'+t.action;
  const validText=x=>typeof x==='string'&&x.length<=500&&
    !/[\x00-\x08\x0b-\x1f\x7f-\x9f\ud800-\udfff\u202a-\u202e\u2066-\u2069]/u.test(x);
  function policy(l){
    exact(l,['hours','warn','grace']);
    check(Object.values(l).every(Number.isSafeInteger));
    check(l.hours>=1&&l.hours<=720&&l.warn>=0&&l.warn<l.hours&&l.grace>=1&&l.grace<=168);
  }
  // Keep just the P5F inputs needed to reconstruct eligibility. No manuscript or private notes.
  function choices(d){
    return desk.validate(d).items.map(v=>[v.mark,v.mark==='checked'?v.action:'',
      v.mark==='checked'&&v.note.trim()?1:0]);
  }
  function route(vector){
    const d=desk.blank();
    check(Array.isArray(vector)&&vector.length===d.items.length);
    for(const [i,entry] of vector.entries()){
      check(Array.isArray(entry)&&entry.length===3);
      const [mark,action,reason]=entry;
      check([0,1].includes(reason)&&(mark==='checked'||(!action&&!reason)));
      Object.assign(d.items[i],{mark,action,note:reason?'x':''});
    }
    return router.plan(d);
  }
  const allocation=p=>JSON.stringify(p.tasks.filter(t=>t.actor).map(t=>[keyOf(t),t.actor]));
  function advance(s,now,l){
    if(!s.actor)return;
    check(s.last<=now);
    s.elapsed+=now-s.last;s.last=now;
    const next=s.elapsed>=(l.hours+l.grace)*H?2:s.elapsed>=l.hours*H?1:0;
    // Each threshold fires once, even on resume or a late wakeup. No demotion on a later tick.
    if(next>s.level){
      s.level=next;
      if(next===2)s.lane='final';
      else if(s.lane!=='final')s.lane='editor';
    }
  }
  function change(states,plan,at,l){
    const owners=new Map(plan.tasks.filter(t=>t.actor).map(t=>[keyOf(t),t]));
    for(const s of states.values()){
      advance(s,at,l);
      if(!owners.has(s.key)){s.actor=null;s.last=at;}
    }
    for(const [key,t] of owners){
      let s=states.get(key);
      if(!s){
        s={key,slot:t.slot,action:t.action,role:t.role,since:at,elapsed:0,history:[],level:0};
        states.set(key,s);
      }
      const actor='reviewer/'+t.actor;
      if(actor!==s.actor){
        if(!['editor','final'].includes(s.lane))s.lane=actor;
        s.actor=actor;s.accepted=false;
      }
      s.last=at;
    }
  }
  function event(s,e,l){
    check(s?.actor&&e.seq===s.history.length+1);
    advance(s,e.at,l);
    check(e.from===s.lane&&validText(e.reason));
    if(e.verb==='accept'){
      check(e.from===s.actor&&!s.accepted&&e.reason==='');s.accepted=true;
    }else{
      check(e.reason.trim().length>0,'請填寫交接理由');
      if(e.verb==='forward'){
        check(e.from!=='final');s.lane=e.from===s.actor?'editor':'final';
      }else if(e.verb==='return'){
        check(e.from!==s.actor);s.lane=s.actor;s.accepted=false;
      }else check(e.verb==='note');
    }
    s.history.push({...e});
  }
  function replay(w,now){
    time(now);
    exact(w,['format','batch','simulation','snapshot_sha256','limits','periods','events']);
    check(w.format===format&&w.simulation===directory.simulation&&w.snapshot_sha256===data.snapshot_sha256);
    check(typeof w.batch==='string'&&/^[a-f0-9]{32}$/.test(w.batch));
    policy(w.limits);
    check(Array.isArray(w.periods)&&w.periods.length>0&&w.periods.length<=128);
    check(Array.isArray(w.events)&&w.events.length<=256);
    const states=new Map(),byPeriod=w.periods.map(()=>[]);
    let previous;
    for(const e of w.events){
      exact(e,['key','seq','period','at','from','verb','reason']);
      check(typeof e.key==='string'&&Number.isSafeInteger(e.period)&&e.period>=0&&e.period<byPeriod.length);
      check(Number.isSafeInteger(e.seq)&&(!previous||compare(previous,e)<0));
      time(e.at);previous=e;byPeriod[e.period].push(e);
    }
    let lastPlan,lastAt=0;
    for(const [i,p] of w.periods.entries()){
      exact(p,['at','choices']);time(p.at);check(lastAt<=p.at&&p.at<=now);
      const plan=route(p.choices);
      check(i===0?plan.counts.assigned>0:allocation(plan)!==allocation(lastPlan));
      change(states,plan,p.at,w.limits);
      const end=i+1<w.periods.length?w.periods[i+1].at:now;
      lastAt=p.at;
      for(const e of byPeriod[i]){
        check(e.at>=p.at&&e.at<=end);
        event(states.get(e.key),e,w.limits);lastAt=Math.max(lastAt,e.at);
      }
      lastPlan=plan;
    }
    for(const s of states.values())advance(s,now,w.limits);
    return {states,lastPlan,lastAt};
  }
  function inspect(w,d,now){
    time(now);
    const plan=router.plan(d);
    const counts={ready:0,warning:0,editor:0,final:0,paused:0};
    const items=[];
    if(w){
      const {states,lastPlan}=replay(w,now);
      check(allocation(plan)===allocation(lastPlan),'分派有變，請核對工作草稿與計時批次');
      for(const s of states.values()){
        const active=!!s.actor,l=w.limits;
        const due=active?now+l.hours*H-s.elapsed:null;
        const status=!active?'paused':['editor','final'].includes(s.lane)?s.lane:
          s.elapsed>=(l.hours-l.warn)*H?'warning':'ready';
        counts[status]++;
        items.push({...s,lane:active?s.lane:null,status,due,final_at:active?due+l.grace*H:null,overdue:active&&now>=due});
      }
    }
    return {stage:'P5G',simulation:directory.simulation,snapshot_sha256:data.snapshot_sha256,
      as_of:now,batch:w?.batch??null,limits:w?.limits??defaults,counts,overdue:items.filter(i=>i.overdue).length,
      unassigned:plan.counts.escalated,waiting:plan.counts.waiting,unstarted:w?0:plan.counts.assigned,
      items,release_authorized:false};
  }
  const text=w=>JSON.stringify(w,null,2)+'\n';
  function validate(w,d,now){
    inspect(w,d,now);
    check(new TextEncoder().encode(text(w)).length<=limit,'協作批次已達容量上限');
    return w;
  }
  function start(d,now,batch,limits=defaults){
    return validate({format,batch,simulation:directory.simulation,snapshot_sha256:data.snapshot_sha256,
      limits:{...limits},periods:[{at:now,choices:choices(d)}],events:[]},d,now);
  }
  function sync(w,d,now){
    const {lastPlan}=replay(w,now),out=structuredClone(w);
    if(allocation(lastPlan)!==allocation(router.plan(d)))out.periods.push({at:now,choices:choices(d)});
    return validate(out,d,now);
  }
  function act(w,d,key,from,verb,reason,at){
    const row=inspect(w,d,at).items.find(x=>x.key===key);
    check(row?.actor);
    const next=structuredClone(w);
    next.events.push({key,seq:row.history.length+1,period:w.periods.length-1,at,from,verb,reason});
    next.events.sort(compare);
    return validate(next,d,at);
  }
  function merge(a,b,d,now){
    validate(a,d,now);validate(b,d,now);
    const {events:ea,...base}=a,{events:eb,...other}=b;
    check(text(base)===text(other),'批次、計時設定或分派歷程不一致');
    const seen=new Map();
    for(const e of [...ea,...eb]){
      const id=e.key+'/'+e.seq;
      check(!seen.has(id)||text(seen.get(id))===text(e),'協作紀錄衝突，請核對 '+e.key);
      seen.set(id,e);
    }
    return validate(structuredClone({...base,events:[...seen.values()].sort(compare)}),d,now);
  }
  const serialize=(w,d,now)=>text(validate(w,d,now));
  function parse(raw,d,now){
    check(typeof raw==='string'&&new TextEncoder().encode(raw).length<=limit);
    const lf=raw.replaceAll('\r\n','\n'),w=JSON.parse(lf);
    check(serialize(w,d,now)===lf);
    return w;
  }
  return {defaults,limit,inspect,start,sync,act,merge,serialize,parse,taipei};
}
