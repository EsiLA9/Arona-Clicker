import type { FieldTripDef, TripActionDef, TripSceneDef,TripOutcome,TripSkin } from '../../../data-services/contracts/field-trip';
import {tripWord} from '../../contracts/map/field-trip-presentation';
import {tripCardRank,tripRankedActions} from '../../contracts/map/field-trip-rank';
import type { FieldTripActor,FieldTripRun,FieldTripCard,FieldTripActionStep,FieldTripRoundReceipt,TripReading } from '../../contracts/map/field-trip';
export function addLine(r:FieldTripRun,text:string,speaker?:string):string{
  const id='line:'+r.flow.length;r.flow.push({id,text,...speaker?{speaker}:{}});return id;
}
export function findItems(r:FieldTripRun,def:FieldTripDef,key:string,items:readonly {id:string;count:number}[]|undefined){
  if(!items?.length||r.finds.includes(key))return [];
  r.finds.push(key);
  return items.map(f=>{const name=def.items?.find(i=>i.id===f.id)?.name;if(!name)throw Error('未知随行物品：'+f.id);
    const row=r.items.find(x=>x.id===f.id);if(row)row.count+=f.count;else r.items.push({id:f.id,name,count:f.count});
    return {id:f.id,name,count:f.count};});
}
function reading(a:FieldTripActor):TripReading {return {hp:a.hp,sCost:a.sCost,shield:a.shield,weakness:a.weakness,retired:a.retired};}
function same(a:TripReading,b:TripReading){return a.hp===b.hp&&a.sCost===b.sCost&&a.shield===b.shield&&a.weakness===b.weakness&&a.retired===b.retired;}
function grantBuff(a:FieldTripActor,key:'weakness'|'shield',n:number){const previous=a[key];a[key]=key==='shield'?Math.min(a.maxHp,a.shield+n):Math.max(a.weakness,n);return a[key]-previous;}
export function grantTrait(a:FieldTripActor,when:'enter'|'hit',skin?:TripSkin):string|null{
  const t=a.trait;if(!t||a.traitUsed||a.retired||t.when!==when)return null;
  a.traitUsed=true;const diff=grantBuff(a,t.buff,t.amount);return diff?t.name+' · '+tripWord(skin,t.buff==='shield'?'护盾':'弱点')+' +'+diff:null;
}
function finishText(a:FieldTripActor):string{return ({打开:'已打开',查明:'已查明',释疑:'放下戒心',击退:'退出现场',击杀:'被击败',恢复满:'退出本次演习'})[a.finish];}
function reduce(a:FieldTripActor,amount:number,notes:string[],skin?:TripSkin){
  if(a.retired||amount<=0)return false;
  if(a.weakness){amount+=a.weakness;notes.push('利用'+tripWord(skin,'弱点')+' +'+a.weakness);a.weakness=0;}
  const shield=Math.min(a.shield,amount);if(shield){a.shield-=shield;notes.push(tripWord(skin,'护盾')+' −'+shield);}
  const lost=Math.min(a.hp,amount-shield);if(lost){a.hp-=lost;notes.push(a.meter+' −'+lost);}
  if(!a.hp){a.retired=true;notes.push(finishText(a));}
  else if(lost){const msg=grantTrait(a,'hit',skin);if(msg)notes.push(msg);}
  return !!(shield||lost);
}
const standby:readonly TripActionDef[]=[{type:'recover',target:'self',resource:'sCost',amount:1}];
const rest:readonly TripActionDef[]=[{type:'recover',target:'self',resource:'hp',amount:3},...standby];
function apply(op:TripActionDef,a:FieldTripActor,notes:string[],interrupt:()=>void,skin?:TripSkin):boolean{
  switch(op.type){
    case 'damage':return reduce(a,Math.max(1,op.amount-Math.max(0,a.defense-(op.pierce??0))),notes,skin);
    case 'reduce':return reduce(a,op.amount,notes,skin);
    case 'recover':{const k=op.resource,n=Math.min((k==='hp'?a.maxHp:a.capacity)-a[k],op.amount);if(n){a[k]+=n;notes.push((k==='hp'?a.meter:a.energy)+' +'+n);}return n>0;}
    case 'applyBuff':{const n=grantBuff(a,op.buff,op.amount);if(n)notes.push(tripWord(skin,op.buff==='shield'?'护盾':'弱点')+' +'+n);return n>0;}
    case 'controlAction':interrupt();notes.push(tripWord(skin,'打断行动')+'（尚未执行）');return true;
  }
}
function outcome(r:FieldTripRun,s:TripSceneDef):TripOutcome|undefined{
  if(!r.actors.some(a=>a.side==='party'&&!a.retired))return s.goal.kind==='targets'&&s.goal.defeat==='timeout'?'timeout':'failure';
  const goal=s.goal;if(goal.kind==='rest')return r.round>=goal.limit?'success':undefined;
  if(goal.kind!=='targets')return undefined;
  const done=(id:string)=>r.actors.some(a=>a.side==='opponent'&&a.specId===id&&a.retired);
  return (goal.any?goal.targets.some(done):goal.targets.every(done))?'success':r.round>=goal.limit?goal.timeout:undefined;
}
export function resolveFieldRound(r:FieldTripRun,s:TripSceneDef,def:FieldTripDef):FieldTripRoundReceipt {
  const plan=[...r.hand].sort((a,b)=>b.priority-a.priority||b.speed-a.speed),pending=new Set(plan.map(c=>c.id)),canceled=new Set<string>();
  const result:FieldTripRoundReceipt={revision:r.revision,sceneId:s.id,round:r.round,steps:[]};
  const actor=(id:string|undefined|null)=>r.actors.find(a=>a.id===id);
  for(const c of plan){
    pending.delete(c.id);const user=actor(c.ownerId);if(!user)throw Error('手牌归属失效');
    const cardTarget=r.hand.find(x=>x.id===c.targetId),target=actor(cardTarget?.ownerId??c.targetId);
    const definition=def.cards.find(d=>d.id===c.actionId),stats=r.party.find(p=>user.side==='party'&&p.characterId===user.specId)?.stats??def.party.stats;
    const normal=definition?tripRankedActions(definition,tripCardRank(definition,stats).index):c.actionId==='@rest'?rest:standby;
    const notes:string[]=[];const step:FieldTripActionStep={cardId:c.id,ownerId:user.id,targetId:target?.id,name:c.name,text:'',flowId:'',status:'executed',changes:[]};
    const before=new Map(r.actors.map(a=>[a.id,reading(a)]));
    if(user.retired||canceled.has(c.id)){step.status='skipped';notes.push(user.retired?'已退场，不再行动':'行动被打断');}
    else if(c.actionId==='@inactive'){step.status='skipped';notes.push('站位变化，本轮技能未执行');}
    else{
      const missing=!target||target.retired||normal.some(op=>op.type==='controlAction')&&(!cardTarget||!pending.has(cardTarget.id)||canceled.has(cardTarget.id));
      const lack=user.sCost<c.cost;
      const fallback=missing||lack;const ops=fallback?standby:normal;
      if(fallback){step.status='standby';step.targetId=user.id;notes.push((lack?user.energy+'不足':'目标已失效')+'，改为'+tripWord(s.skin,'待命'));}
      // Self-repair at full health is a non-action, not a charge for nothing.
      const repair=!fallback&&ops.length===1&&ops[0].type==='recover'&&ops[0].resource==='hp'&&ops[0].target==='self'&&user.hp===user.maxHp;
      if(repair){step.status='skipped';notes.push(user.meter+'已满，无需消耗');}
      else{
        if(!fallback&&c.cost){user.sCost-=c.cost;notes.push(user.energy+' −'+c.cost);}
        let useful=false;
        for(const op of ops){
          const a=op.target==='self'?user:target;if(!a||a.retired)continue;
          useful=apply(op,a,notes,()=>{if(cardTarget)canceled.add(cardTarget.id);},s.skin)||useful;
        }
        if(!fallback&&definition?.gain&&useful){const gain=Math.min(definition.gain,user.capacity-user.sCost);if(gain){user.sCost+=gain;notes.push(user.energy+' +'+gain);}}
        if(!useful&&!fallback)notes.push('没有进一步变化');
      }
    }
    for(const a of r.actors){
      const b=before.get(a.id)!,after=reading(a);if(!same(b,after))step.changes.push({id:a.id,before:b,after});
      if(!b.retired&&a.retired){(step.retired??=[]).push(a.id);const obj=s.units.find(o=>a.side==='opponent'&&o.id===a.specId);
        if(obj?.complete)notes.push(obj.complete);
        const items=findItems(r,def,JSON.stringify([s.id,a.specId]),obj?.finds);
        if(items.length){(step.finds??=[]).push(...items);notes.push(...items.map(i=>'发现「'+i.name+'」 ×'+i.count));}}
    }
    const recipient=actor(step.targetId);
    step.text=user.name+' · '+c.name+(recipient&&recipient!==user?' → '+recipient.name:'')+'：'+notes.join('，');
    step.flowId=addLine(r,step.text);result.steps.push(step);
    if(!r.actors.some(a=>a.side==='party'&&!a.retired))break;
  }
  result.outcome=outcome(r,s);return result;
}
