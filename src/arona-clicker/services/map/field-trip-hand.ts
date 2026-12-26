import {tripCardCopy,tripWord} from '../../contracts/map/field-trip-presentation';
import { fieldTripEffectText } from '../../contracts/map/field-trip';
import {tripCardRank,tripRankedActions} from '../../contracts/map/field-trip-rank';
import type { FieldTripDef, TripCardDef, TripSceneDef } from '../../../data-services/contracts/field-trip';
import type { FieldTripActor, FieldTripCard, FieldTripRun, FieldTripSeat,TripFormationRow } from '../../contracts/map/field-trip';
import { sampleMapWordBelow } from './map-hand-random';

export function sceneAt(def:FieldTripDef,r:FieldTripRun):TripSceneDef {
  const scene=def.locations.find(l=>l.id===r.locationId)?.scenes.find(s=>s.id===r.sceneId);
  if(!scene) throw Error('当前地点已找不到这场遭遇'); return scene;
}
function pick<T>(r:FieldTripRun,options:readonly T[]):T|undefined {
  if(options.length<2)return options[0];
  const {value,cursor}=sampleMapWordBelow(BigInt(options.length),r.seed,r.rngCursor);
  r.rngCursor=cursor; return options[Number(value)];
}
function allowedSide(owner:FieldTripActor,other:FieldTripActor,def:TripCardDef):boolean {
  const side=def.target.side??'any';
  return !other.retired && other.kind!=='scenery'
    &&(side==='any'||(side==='ally')===(owner.side===other.side))
    &&(!def.target.kinds||def.target.kinds.includes(other.kind))
    &&(!def.effect||other.receives.includes(def.effect));
}
export function targets(r:FieldTripRun,owner:FieldTripActor,slotId:string,card:TripCardDef):string[] {
  if(owner.retired)return [];
  if(card.target.kind==='owner')return [owner.id];
  if(card.target.kind==='self')return [slotId];
  if(card.target.kind==='otherCard')return r.hand.filter(x=>x.id!==slotId&&x.actionId!=='@inactive'&&x.ownerId!==owner.id&&allowedSide(owner,r.actors.find(a=>a.id===x.ownerId)!,card)).map(x=>x.id);
  return r.actors.filter(a=>a.id!==owner.id&&allowedSide(owner,a,card)).map(a=>a.id);
}
export function partyCards(def:FieldTripDef,s:TripSceneDef,seat:FieldTripSeat):TripCardDef[]{
  const known=new Set(seat.cards??def.cards.filter(c=>def.party.cardIds.includes(c.id)&&(c.innate===true||!c.characterIds&&!c.gearIds&&!c.skillIds||c.characterIds?.includes(seat.characterId))).map(c=>c.id));
  return def.cards.filter(c=>c.kind!=='intent'&&known.has(c.id)&&(c.row===undefined||c.row==='any'||c.row===(seat.row??'front'))
    && (!c.themes?.length||c.themes.some(t=>s.themes.includes(t))));
}
function sourceOf(seat:FieldTripSeat|undefined,c:TripCardDef):string {
  return seat?.sources?.[c.id]??(c.kind==='intent'?'场景意图':'出发携带');
}
export function cardFor(def:FieldTripDef,r:FieldTripRun,slot:FieldTripCard,actor:FieldTripActor,c:TripCardDef,seat?:FieldTripSeat):FieldTripCard {
  const rank=tripCardRank(c,seat?.stats??def.party.stats);
  return {...slot,actionId:c.id,kind:c.kind,...tripCardCopy(r.skin,c.name,c.description),cost:c.cost,gain:c.gain??0,effect:c.effect,effectText:fieldTripEffectText(tripRankedActions(c,rank.index),r.skin,actor),
    source:sourceOf(seat,c),priority:c.priority??0,speed:c.speed??actor.speed,
    retarget:c.target.retarget&&actor.side==='party',targets:targets(r,actor,slot.id,c),targetId:null,replacements:[]};
}
const slotKey=(r:FieldTripRun,a:FieldTripActor,index:number)=>JSON.stringify([r.runId,r.sceneId,r.round,a.id,index]);
export const normalSlot=(r:FieldTripRun,a:FieldTripActor,c:FieldTripCard)=>c.id===slotKey(r,a,0);

function emptySlot(r:FieldTripRun,a:FieldTripActor,index:number,rest:boolean):FieldTripCard {
  const inactive=index===1, word=(key:string)=>tripWord(r.skin,key);
  const name=word(inactive?'技能封存':rest?'休整':'待命');
  const effectText=inactive?'':(rest?'恢复'+a.meter+' 3 / ':'')+'恢复'+a.energy+' 1';
  return {id:slotKey(r,a,index),ownerId:a.id,actionId:inactive?'@inactive':rest?'@rest':'@wait',kind:'wait',
    name,description:inactive?'原技能已不符合站位，本轮不再抽取，不消耗也不恢复资源。':effectText,cost:0,gain:inactive?0:1,effectText,
    source:'自主行动',priority:0,speed:a.speed,targets:[a.id],targetId:a.id,retarget:false,replacements:[]};
}
export function replacementChoices(def:FieldTripDef,r:FieldTripRun,slot:FieldTripCard):FieldTripCard['replacements'] {
  const actor=r.actors.find(a=>a.id===slot.ownerId)!;
  const seat=r.party.find(p=>p.characterId===actor.specId);
  if(actor.side!=='party'||!seat||!normalSlot(r,actor,slot))return [];
  return partyCards(def,sceneAt(def,r),seat).filter(c=>c.kind==='normal'&&c.id!==slot.actionId)
  .flatMap(c=>{
    const allowed=targets(r,actor,slot.id,c);
    if(!allowed.length)return [];
    const actions=tripRankedActions(c,tripCardRank(c,seat.stats??def.party.stats).index);
    const waste=allowed.every(id=>{const a=r.actors.find(x=>x.id===id);return !!a&&actions.every(op=>op.type==='recover'&&(op.resource==='hp'?a.hp===a.maxHp:a.sCost===a.capacity));});
    return [{actionId:c.id,...tripCardCopy(r.skin,c.name,c.description),cost:c.cost,gain:c.gain??0,targets:allowed,waste,effectText:fieldTripEffectText(actions,r.skin,actor),source:sourceOf(seat,c)}];
  });
}
/** Reconcile without drawing anything. Each invalid slot can become wait or
 * inactive at most once; invalidated card-to-card targets are then checked again. */
function reconcileHand(def:FieldTripDef,r:FieldTripRun):void {
  const scene=sceneAt(def,r);
  let changed:boolean;
  do {
    changed=false;
    for(let i=0;i<r.hand.length;i++){
      const card=r.hand[i],d=def.cards.find(x=>x.id===card.actionId);
      if(!d)continue;
      const a=r.actors.find(actor=>actor.id===card.ownerId)!;
      const allowed=targets(r,a,card.id,d);
      if(!allowed.length){
        r.hand[i]=emptySlot(r,a,normalSlot(r,a,card)?0:1,scene.goal.kind==='rest');changed=true;
      }else{
        card.targets=allowed;
        if(!allowed.includes(card.targetId??''))card.targetId=allowed[0];
      }
    }
  }while(changed);
  for(const card of r.hand)card.replacements=replacementChoices(def,r,card);
}
export function dealHand(def:FieldTripDef,r:FieldTripRun):void {
  const scene=sceneAt(def,r);r.hand=[];
  // Reserve physical slots first, so even the first actor can see later cards.
  const slotOwners:{actor:FieldTripActor;pool:TripCardDef[];isSkill:boolean;seat?:FieldTripSeat}[]=[];
  for(const a of r.actors){
    if(a.retired||a.kind==='scenery')continue;
    const seat=a.side==='party'?r.party.find(p=>p.characterId===a.specId):undefined;
    const sceneUnit=scene.units.find(x=>x.id===a.specId),pool=seat?partyCards(def,scene,seat):def.cards.filter(c=>c.kind==='intent'&&sceneUnit?.cardIds?.includes(c.id));
    if(!seat&&!pool.length)continue;
    slotOwners.push({actor:a,seat,pool:pool.filter(c=>c.kind!=='skill'),isSkill:false});
    r.hand.push(emptySlot(r,a,0,scene.goal.kind==='rest'));
    const skills=pool.filter(c=>c.kind==='skill'&&a.sCost>=c.cost);
    if(seat&&skills.length&&pick(r,[true,false,false,false,false])){
      slotOwners.push({actor:a,seat,pool:skills,isSkill:true});r.hand.push({...emptySlot(r,a,0,false),id:slotKey(r,a,1)});
    }
  }
  for(let i=0;i<slotOwners.length;i++){
    const {actor:a,seat,pool,isSkill}=slotOwners[i],slot=r.hand[i];
    const reserved=isSkill?r.hand.find(x=>x.ownerId===a.id)?.cost??0:0;
    const eligible=pool.filter(c=> c.cost<=a.sCost-reserved && targets(r,a,slot.id,c).length);
    const selected=pick(r,eligible);
    if(selected){const card=cardFor(def,r,slot,a,selected,seat);card.targetId=pick(r,card.targets)??null;r.hand[i]=card;}
    else if(isSkill){slot.targetId=null;} // nonexistent skill is not a second standby
  }
  r.hand=r.hand.filter(c=>c.targetId!==null);
  // A reserved skill may have disappeared: validate card-to-card targets once after dealing.
  for(let i=0;i<r.hand.length;i++){
    const card=r.hand[i],c=def.cards.find(x=>x.id===card.actionId),a=r.actors.find(x=>x.id===card.ownerId)!;
    if(c){
      card.targets=targets(r,a,card.id,c);
      if(!card.targets.includes(card.targetId??''))card.targetId=pick(r,card.targets)??null;
      if(!card.targetId){r.hand[i]=emptySlot(r,a,normalSlot(r,a,card)?0:1,scene.goal.kind==='rest');continue;}
    }
  }
  reconcileHand(def,r);
}
export function guardRevision(r:FieldTripRun,revision:number,ready=false):void{
  if(!Number.isSafeInteger(revision)||r.revision!==revision)throw Error('上一手牌已结束，请使用当前手牌。');
  if(r.status!=='inProgress'||ready&&r.phase!=='ready')throw Error('当前不能指挥。');
}
export function chooseFieldTripTarget(def:FieldTripDef,r:FieldTripRun,revision:number,id:string,target:string):FieldTripRun{
  guardRevision(r,revision,true);
  const i=r.hand.findIndex(c=>c.id===id),c=r.hand[i],a=r.actors.find(x=>x.id===c?.ownerId),d=def.cards.find(x=>x.id===c?.actionId);
  if(!c||!a||!d||!c.retarget||a.side!=='party'||!partyCards(def,sceneAt(def,r),r.party.find(p=>p.characterId===a.specId)!).some(card=>card.id===d.id)||!targets(r,a,id,d).includes(target))throw Error('这张牌不能指向该目标。');
  if(c.targetId===target)return r;
  const next=structuredClone(r);next.hand[i].targetId=target;next.revision++;return next;
}
export function chooseFieldTripCard(def:FieldTripDef,r:FieldTripRun,revision:number,id:string,action:string):FieldTripRun{
  guardRevision(r,revision,true);
  const i=r.hand.findIndex(c=>c.id===id),old=r.hand[i],a=r.actors.find(x=>x.id===old?.ownerId),seat=r.party.find(x=>x.characterId===a?.specId);
  const d=seat&&partyCards(def,sceneAt(def,r),seat).find(x=>x.kind==='normal'&&x.id===action);
  if(!old||!a||!normalSlot(r,a,old)||a.side!=='party'||!d)throw Error('只有本轮自己的普通牌可以更换。');
  if(old.actionId===action)return r;
  const card=cardFor(def,r,old,a,d,seat);if(!card.targets.length)throw Error('没有适合这张牌的对象。');
  const next=structuredClone(r);card.targetId=card.targets.includes(old.targetId??'')?old.targetId:card.targets[0];
  next.hand[i]=card;reconcileHand(def,next);next.revision++;return next;
}

export function moveFieldTripSeat(def:FieldTripDef,r:FieldTripRun,revision:number,characterId:string,row:TripFormationRow):FieldTripRun{
  guardRevision(r,revision,true);
  if(row!=='front'&&row!=='back')throw Error('站位无效。');
  const seat=r.party.find(p=>p.characterId===characterId),actor=r.actors.find(a=>a.side==='party'&&a.specId===characterId);
  if(!seat||!actor||actor.retired)throw Error('只有仍在场的同行学生可以调整站位。');
  if(seat.row===row)return r;
  const next=structuredClone(r),s=sceneAt(def,next),moved=next.party.find(p=>p.characterId===characterId)!;
  moved.row=row;
  const legal=new Set(partyCards(def,s,moved).map(c=>c.id));
  for(let i=0;i<next.hand.length;i++){
    const c=next.hand[i];
    if(c.ownerId===actor.id&&def.cards.some(d=>d.id===c.actionId)&&!legal.has(c.actionId)){
      next.hand[i]=emptySlot(next,actor,normalSlot(next,actor,c)?0:1,s.goal.kind==='rest');
    }
  }
  reconcileHand(def,next);
  next.revision++;
  return next;
}
