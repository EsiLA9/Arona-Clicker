import { fieldTripEffectText } from '../../contracts/map/field-trip';
import type { FieldTripDef, TripCardDef, TripSceneDef } from '../../../data-services/contracts/field-trip';
import type { FieldTripActor, FieldTripCard, FieldTripRun, FieldTripSeat } from '../../contracts/map/field-trip';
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
  if(card.target.kind==='otherCard')return r.hand.filter(x=>x.id!==slotId&&x.ownerId!==owner.id&&allowedSide(owner,r.actors.find(a=>a.id===x.ownerId)!,card)).map(x=>x.id);
  return r.actors.filter(a=>a.id!==owner.id&&allowedSide(owner,a,card)).map(a=>a.id);
}
export function partyCards(def:FieldTripDef,s:TripSceneDef,seat:FieldTripSeat):TripCardDef[]{
  const known=new Set(seat.cards??def.cards.filter(c=>def.party.cardIds.includes(c.id)&&(c.innate===true||!c.characterIds&&!c.gearIds&&!c.skillIds||c.characterIds?.includes(seat.characterId))).map(c=>c.id));
  return def.cards.filter(c=>known.has(c.id)
    && (!c.themes?.length||c.themes.some(t=>s.themes.includes(t))));
}
function sourceOf(seat:FieldTripSeat|undefined,c:TripCardDef):string {
  return seat?.sources?.[c.id]??(c.kind==='intent'?'场景意图':'出发携带');
}
export function cardFor(r:FieldTripRun,slot:FieldTripCard,actor:FieldTripActor,c:TripCardDef,seat?:FieldTripSeat):FieldTripCard {
  return {...slot,actionId:c.id,kind:c.kind,name:c.name,description:c.description??'',cost:c.cost,gain:c.gain??0,effect:c.effect,effectText:fieldTripEffectText(c.actions),
    source:sourceOf(seat,c),priority:c.priority??0,speed:c.speed??actor.speed,
    retarget:c.target.retarget&&actor.side==='party',targets:targets(r,actor,slot.id,c),targetId:null,replacements:[]};
}
function emptySlot(r:FieldTripRun,a:FieldTripActor,index:number,rest:boolean):FieldTripCard {
  return {id:JSON.stringify([r.runId,r.sceneId,r.round,a.id,index]),ownerId:a.id,actionId:rest?'@rest':'@wait',kind:'wait',
    name:rest?'休整':'待命',description:rest?'回复 3 点生命和 1 点技力。':'恢复 1 点技力。',cost:0,gain:1,effectText:rest?'恢复生命 3 / 恢复技力 1':'恢复技力 1',source:'自主行动',priority:0,speed:a.speed,
    targets:[a.id],targetId:a.id,retarget:false,replacements:[]};
}
function choices(def:FieldTripDef,r:FieldTripRun,slot:FieldTripCard):void {
  const actor=r.actors.find(a=>a.id===slot.ownerId)!;
  const seat=r.party.find(p=>p.characterId===actor.specId);
  if(!seat||slot.kind!=='normal')return;
  slot.replacements=partyCards(def,sceneAt(def,r),seat).filter(c=>c.kind==='normal'&&c.id!==slot.actionId)
  .flatMap(c=>{
    const allowed=targets(r,actor,slot.id,c);
    if(!allowed.length)return [];
    // Legal does not necessarily mean productive: e.g. healing a healthy ally.
    const waste=allowed.every(id=>{const a=r.actors.find(x=>x.id===id);return !!a&&c.actions.every(op=>op.type==='recover'&&(op.resource==='hp'?a.hp===a.maxHp:a.sCost===a.capacity));});
    return [{actionId:c.id,name:c.name,description:c.description??'',cost:c.cost,gain:c.gain??0,targets:allowed,waste,effectText:fieldTripEffectText(c.actions),source:sourceOf(seat,c)}];
  });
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
      slotOwners.push({actor:a,seat,pool:skills,isSkill:true});r.hand.push(emptySlot(r,a,1,false));
    }
  }
  for(let i=0;i<slotOwners.length;i++){
    const {actor:a,seat,pool,isSkill}=slotOwners[i],slot=r.hand[i];
    const reserved=isSkill?r.hand.find(x=>x.ownerId===a.id)?.cost??0:0;
    const eligible=pool.filter(c=> c.cost<=a.sCost-reserved && targets(r,a,slot.id,c).length);
    const selected=pick(r,eligible);
    if(selected){const card=cardFor(r,slot,a,selected,seat);card.targetId=pick(r,card.targets)??null;r.hand[i]=card;}
    else if(isSkill){slot.targetId=null;} // nonexistent skill is not a second standby
  }
  r.hand=r.hand.filter(c=>c.targetId!==null);
  // A reserved skill may have disappeared: validate card-to-card targets once after dealing.
  for(let i=0;i<r.hand.length;i++){
    const card=r.hand[i],c=def.cards.find(x=>x.id===card.actionId),a=r.actors.find(x=>x.id===card.ownerId)!;
    if(c){
      card.targets=targets(r,a,card.id,c);
      if(!card.targets.includes(card.targetId??''))card.targetId=pick(r,card.targets)??null;
      if(!card.targetId){r.hand[i]={...emptySlot(r,a,0,scene.goal.kind==='rest'),id:card.id};continue;}
    }
    choices(def,r,card);
  }
}
export function guardRevision(r:FieldTripRun,revision:number,ready=false):void{
  if(!Number.isSafeInteger(revision)||r.revision!==revision)throw Error('上一手牌已结束，请使用当前手牌。');
  if(r.status!=='inProgress'||ready&&r.phase!=='ready')throw Error('当前不能指挥。');
}
export function chooseFieldTripTarget(def:FieldTripDef,r:FieldTripRun,revision:number,id:string,target:string):FieldTripRun{
  guardRevision(r,revision,true);
  const i=r.hand.findIndex(c=>c.id===id),c=r.hand[i],a=r.actors.find(x=>x.id===c?.ownerId),d=def.cards.find(x=>x.id===c?.actionId);
  if(!c||!a||!d||!c.retarget||a.side!=='party'||!targets(r,a,id,d).includes(target))throw Error('这张牌不能指向该目标。');
  if(c.targetId===target)return r;
  const next=structuredClone(r);next.hand[i].targetId=target;next.revision++;return next;
}
export function chooseFieldTripCard(def:FieldTripDef,r:FieldTripRun,revision:number,id:string,action:string):FieldTripRun{
  guardRevision(r,revision,true);
  const i=r.hand.findIndex(c=>c.id===id),old=r.hand[i],a=r.actors.find(x=>x.id===old?.ownerId),seat=r.party.find(x=>x.characterId===a?.specId);
  const d=seat&&partyCards(def,sceneAt(def,r),seat).find(x=>x.kind==='normal'&&x.id===action);
  if(!old||old.kind!=='normal'||!a||a.side!=='party'||!d)throw Error('只有本轮自己的普通牌可以更换。');
  if(old.actionId===action)return r;
  const card=cardFor(r,old,a,d,seat);if(!card.targets.length)throw Error('没有适合这张牌的对象。');
  const next=structuredClone(r);card.targetId=card.targets.includes(old.targetId??'')?old.targetId:card.targets[0];
  next.hand[i]=card;choices(def,next,card);next.revision++;return next;
}
