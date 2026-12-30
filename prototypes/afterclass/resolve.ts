import {standby,type planRound} from './round'
import {finishText,grantBuff,outcome,triggerTrait,type Finish,type Goal,type Unit} from './scene'

export type UnitChange={id:string;before:Unit;after:Unit}
export type ActionResult={id:string;owner:string;target:string;status:'executed'|'standby'|'skipped';notes:string[];changes:UnitChange[];interrupted?:string}
type Plan=ReturnType<typeof planRound>
export function resolveAction(action:Plan[number],units:Map<string,Unit>,pending:Map<string,string>){
  return applyActions([action],units,pending).results[0]
}
export function resolveRound(plan:Plan,units:Map<string,Unit>,goal:Goal,round:number){
  return {...applyActions(plan,units,new Map(plan.map(a=>[a.id,a.owner]))),end:outcome(goal,units,round)}
}
function applyActions(plan:ReturnType<typeof planRound>,units:Map<string,Unit>,owners:Map<string,string>){
  const results:ActionResult[]=[]
  const completed:{id:string;finish:Finish}[]=[]
  const cancelled=new Set<string>()

  const reduce=(unit:Unit,id:string,amount:number,notes:string[])=>{
    if(amount<=0||unit.hp<=0)return false
    if(unit.weakness){notes.push('利用弱点 +'+unit.weakness);amount+=unit.weakness;unit.weakness=0}
    const absorbed=Math.min(amount,unit.shield)
    unit.shield-=absorbed
    const loss=Math.min(unit.hp,amount-absorbed)
    unit.hp-=loss
    if(absorbed)notes.push('护盾 −'+absorbed)
    if(loss)notes.push(unit.meter+' −'+loss)
    if(loss&&!unit.hp){
      unit.done=unit.finish;completed.push({id,finish:unit.finish});notes.push(finishText(unit.finish))
    }else if(loss){
      const trait=triggerTrait(unit,'hit');if(trait)notes.push(trait)
    }
    return !!(absorbed||loss)
  }

  for(const a of plan){
    const notes:string[]=[]
    const result:ActionResult={id:a.id,owner:a.owner,target:a.target,status:'skipped',notes,changes:[]}
    const before=new Map(Array.from(units,([id,u])=>[id,{...u}] as const))
    results.push(result)
    try{
    const user=units.get(a.owner)
    if(!user?.hp||cancelled.has(a.id)){
      notes.push(cancelled.has(a.id)?'被打断':finishText(user?.finish??'击退'));continue
    }
    if(!a.behavior)continue
    const targetId=owners.get(a.target)??a.target,target=units.get(targetId)
    const interrupt=a.behavior.actions.some(op=>op.type==='controlAction')
    const invalid=!target?.hp||(a.behavior.effect&&!target.receives.includes(a.behavior.effect))
      ||(interrupt&&(a.window!=='pending'||cancelled.has(a.target)))
    const short=user.sCost<a.behavior.cost
    if((invalid||short)&&!a.owner.startsWith('p')){notes.push(invalid?'目标失效':'技力不足');continue}
    const behavior=invalid||short?standby:a.behavior
    if(invalid||short)notes.push((invalid?'目标失效':'技力不足')+'，改为待命')
    const repair=behavior.actions.length===1&&behavior.actions[0].type==='recover'
      &&behavior.actions[0].resource==='hp'&&behavior.actions[0].target==='self'
    if(repair&&user.hp>=user.base.maxHP){notes.push('已是满值，无须消耗');continue}
    result.status=invalid||short?'standby':'executed'
    if(result.status==='standby'||behavior.actions.every(op=>op.target==='self'))result.target=a.owner
    if(behavior.cost){user.sCost-=behavior.cost;notes.push(user.energy+' −'+behavior.cost)}
    let changed=false
    for(const op of behavior.actions){
      const unit=op.target==='self'?user:target,id=op.target==='self'?a.owner:targetId
      if(!unit)continue
      if(op.type==='damage'||op.type==='reduce'){
        const amount=op.type==='damage'?Math.max(1,op.amount-Math.max(0,unit.base.defense-(op.pierce??0))):op.amount
        changed=reduce(unit,id,amount,notes)||changed
      }else if(op.type==='recover'){
        const r=op.resource,gain=Math.min(op.amount,(r==='hp'?unit.base.maxHP:unit.base.maxSCost)-unit[r])
        unit[r]+=gain
        if(gain){notes.push((r==='hp'?unit.meter:unit.energy)+' +'+gain);changed=true}
      }else if(op.type==='applyBuff'){
        const gain=grantBuff(unit,op.buff,op.amount)
        if(gain){notes.push((op.buff==='shield'?'护盾':'弱点')+' +'+gain);changed=true}
      }else if(op.type==='controlAction'){
        cancelled.add(a.target);result.interrupted=a.target;notes.push('打断');changed=true
      }
    }
    if(changed&&behavior.gain){
      const gain=Math.min(behavior.gain,user.base.maxSCost-user.sCost)
      user.sCost+=gain;if(gain)notes.push(user.energy+' +'+gain)
    }
    if(!changed)notes.push('没有进一步变化')
    // Everyone already committed to this round can finish, unless the entire party is down.
    if(!Array.from(units).some(([id,u])=>id.startsWith('p')&&u.hp>0))
      return {results,completed}
    }finally{
      // Record actual per-action changes even on an early return or a skipped action.
      for(const [id,u] of units){
        const old=before.get(id)!
        if(u.hp!==old.hp||u.sCost!==old.sCost||u.shield!==old.shield||u.weakness!==old.weakness||u.done!==old.done||u.traitUsed!==old.traitUsed)
          result.changes.push({id,before:old,after:{...u}})
      }
    }
  }
  return {results,completed}
}
