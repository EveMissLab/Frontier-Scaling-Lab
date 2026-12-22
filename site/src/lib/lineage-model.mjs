// Shared with the static desk. The caller supplies only the built-in verified comparison.
// A private draft is created separately and can never carry signed decisions, tickets or clocks.
export function transferDraft(deskModel,base,target,plan,raw){
  const check=ok=>{if(!ok)throw Error('版本或草稿不符');};
  check(plan.stage==='P5H'&&plan.simulation===false&&plan.release_authorized===false);
  check(plan.from_snapshot===base.snapshot_sha256&&plan.to_snapshot===target.snapshot_sha256);
  check(plan.from_ledger===base.ledger_sha256&&plan.to_ledger===target.ledger_sha256);
  const prior=deskModel(base).parse(raw),model=deskModel(target),next=model.blank();
  const retained=[],recheck=[];
  check(prior.items.length===next.items.length&&plan.rows.length===next.items.length);
  for(const [i,item] of next.items.entries()){
    const old=prior.items.find(v=>v.slot===item.slot),r=plan.rows[i];
    check(r.slot===item.slot&&old&&old.binding_sha256===r.prior_binding&&item.binding_sha256===r.binding);
    check(old.tip_sha256===r.prior_tip&&item.tip_sha256===r.tip&&old.revision===r.prior&&item.revision===r.current);
    item.note=old.note;
    if(r.review===false){
      check(r.kind==='same'&&!r.controls.length&&base.policy_sha256===target.policy_sha256);
      for(const k of ['id','revision','binding_sha256','parent_binding_sha256','tip_sha256','excerpt_sha256'])
        check(old[k]===item[k]);
      const from=base.rows.find(v=>v.slot===r.slot),to=target.rows[i];
      for(const k of ['status','missing','unassigned','upstream'])
        check(JSON.stringify(from[k])===JSON.stringify(to[k]));
      item.action=old.action;item.mark=old.mark;retained.push(item.slot);
    }else{
      check(r.review===true);
      item.mark='escalate';item.action='';recheck.push(item.slot);
    }
  }
  const text=model.serialize(next);
  model.parse(text);
  return {text,retained,recheck};
}
