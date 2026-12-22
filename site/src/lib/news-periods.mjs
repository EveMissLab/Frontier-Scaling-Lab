// UTC calendar windows [start,end); publisher date labels are not precise instants.
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const DAY=86400000;
const pad=n=>String(n).padStart(2,'0');
const day=ms=>new Date(ms).toISOString().slice(0,10);
export function validDay(s){
  return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&s.slice(0,4)>='1900'&&s.slice(0,4)<='9998'&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&day(Date.parse(s+'T00:00:00Z'))===s;
}
const midnight=s=>{assert(validDay(s),'invalid calendar day');return Date.parse(s+'T00:00:00Z');};
export function instant(s){
  assert(typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/.test(s)&&validDay(s.slice(0,10))&&Number.isFinite(Date.parse(s)),'invalid offset timestamp');
  return Date.parse(s);
}
export function periodWindow(kind,id){
  let start,end,m,y;
  if(kind==='weekly'){
    m=/^(\d{4})-W(0[1-9]|[1-4]\d|5[0-3])$/.exec(id);assert(m,'invalid ISO week ID');y=Number(m[1]);
    const jan4=midnight(m[1]+'-01-04'),monday=jan4-((new Date(jan4).getUTCDay()+6)%7)*DAY;
    start=monday+(Number(m[2])-1)*7*DAY;end=start+7*DAY;
    assert(new Date(start+3*DAY).getUTCFullYear()===y,'nonexistent ISO week');
  }else if(kind==='monthly'){
    m=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(id);assert(m,'invalid month ID');y=Number(m[1]);start=midnight(id+'-01');end=Date.UTC(y,Number(m[2]),1);
  }else if(kind==='quarterly'){
    m=/^(\d{4})-Q([1-4])$/.exec(id);assert(m,'invalid quarter ID');y=Number(m[1]);const month=Number(m[2])*3-2;start=midnight(m[1]+'-'+pad(month)+'-01');end=Date.UTC(y,month+2,1);
  }else if(kind==='annual'){
    assert(/^\d{4}$/.test(id),'invalid annual ID');y=Number(id);start=midnight(id+'-01-01');end=Date.UTC(y+1,0,1);
  }else throw Error('unknown period kind');
  return {kind,id,timezone:'UTC',start:day(start),end_exclusive:day(end),start_at:new Date(start).toISOString(),end_exclusive_at:new Date(end).toISOString()};
}
// A date-only retrieval is eligible only once its entire local calendar day has elapsed.
// P4A accepts modern Taiwan (fixed UTC+08) or UTC capture calendars.
export function captureUpperBound(source){
  if(source.retrieved_at!==null)return instant(source.retrieved_at);
  assert(validDay(source.retrieved_on)&&['Asia/Taipei','UTC'].includes(source.retrieval_calendar),'unknown capture calendar');
  return midnight(source.retrieved_on)+DAY-(source.retrieval_calendar==='Asia/Taipei'?8*3600000:0);
}
export function eventPlacement(revision,window){
  if(revision.occurred_at!==null){const t=instant(revision.occurred_at);return {inside:t>=instant(window.start_at)&&t<instant(window.end_exclusive_at),basis:'utc_instant'};}
  if(revision.occurred_on===null)return {inside:false,basis:'unknown_event_date'};
  assert(validDay(revision.occurred_on),'invalid event date');
  return {inside:revision.occurred_on>=window.start&&revision.occurred_on<window.end_exclusive,basis:'publisher_calendar_day_label_not_utc_instant'};
}
