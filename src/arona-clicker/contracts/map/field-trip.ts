import {tripWord} from './field-trip-presentation';
import type { FieldTripDef, TripEffectKind, TripFinish, TripOutcome, TripUnitKind, TripUnitDef, TripActionDef, TripSkin } from '../../../data-services/contracts/field-trip';

/** A seat is resolved from owned students on departure, not a reference to mutable global stats. */
export type TripFormationRow='front'|'back';
export interface FieldTripSeat {
  row?:TripFormationRow;
  characterId:string; variantId:string; name:string; portrait?:string; level?:number;
  cards?:readonly string[]; sources?:Readonly<Record<string,string>>; stats?:readonly number[];
}
export interface FieldTripActor {
  id:string; specId:string; side:'party'|'opponent'; kind:TripUnitKind|'scenery'; name:string; description?:string; portrait?:string;
  meter:string; energy:string; hp:number; maxHp:number; sCost:number; capacity:number; regen:number;
  speed:number; defense:number; shield:number; weakness:number; retired:boolean;
  finish:TripFinish; receives:TripEffectKind[]; trait?:TripUnitDef['trait']; traitUsed:boolean;
}
export interface FieldTripChoice {
  actionId:string; name:string; description:string; cost:number; gain:number; targets:string[]; waste:boolean; source:string; effectText?:string;
}
export interface FieldTripCard {
  id:string; ownerId:string; actionId:string; name:string; description:string; kind:'normal'|'skill'|'intent'|'wait';
  cost:number; gain:number; effect?:TripEffectKind; effectText?:string; source:string; level?:number; priority:number; speed:number;
  targetId:string|null; targets:string[]; retarget:boolean; replacements:FieldTripChoice[];
}
export interface FieldTripFlow {id:string; text:string; speaker?:string}
export interface TripReading {hp:number;sCost:number; shield:number;weakness:number;retired:boolean}
export interface FieldTripActionStep {
  cardId:string; ownerId:string; targetId?:string; name:string; text:string; flowId:string; status:'executed'|'standby'|'skipped';
  changes:{id:string;before:TripReading;after:TripReading}[]; finds?:{id:string;name:string;count:number}[]; retired?:string[];
}
export interface FieldTripRoundReceipt {
  revision:number; sceneId:string; round:number; steps:FieldTripActionStep[]; outcome?:TripOutcome;
}
export interface FieldTripRun {
  version:1; runId:string; mapId:string; party:(FieldTripSeat & {row:TripFormationRow})[]; seed:number; rngCursor:number; revision:number; step:number;
  status:'inProgress'|'success'|'failure'; phase:'ready'|'continue'|'won'|'lost';
  skin?:TripSkin;
  locationId:string; locationName:string; sceneId:string; sceneName:string; objective:string; round:number;
  actors:FieldTripActor[]; hand:FieldTripCard[]; flow:FieldTripFlow[]; lastRound:FieldTripRoundReceipt|null;
  items:{id:string;name:string;count:number}[]; finds:string[]; outcomes:{sceneId:string;outcome:TripOutcome}[];
  exerciseReturn?:{id:string;hp:number;sCost:number}[];
}

/** Both the picker and the command read the same edges, without replaying encounters. */
export function fieldTripExits(def:FieldTripDef,sceneId:string){
  const nodes=def.locations.flatMap(location=>location.scenes.map(scene=>({location,scene})));
  const index=nodes.findIndex(node=>node.scene.id===sceneId),current=nodes[index]?.scene;
  if(!current||current.goal.kind==='end')return [];
  if(!current.exits){const next=nodes[index+1];return next?[{...next,note:next.scene.objective}]:[];}
  return current.exits.map(edge=>{
    const next=nodes.find(n=>n.scene.id===edge.sceneId);
    if(!next)throw Error('路线出口不存在：'+edge.sceneId);
    return {...next,note:edge.note};
  });
}

/** Nominal card effects from actual authored actions. Final amounts remain a receipt fact. */
export function fieldTripEffectText(actions:readonly TripActionDef[],skin?:TripSkin,self?:Pick<FieldTripActor,'meter'|'energy'>):string {
  const word=(key:string)=>tripWord(skin,key);
  return actions.map(action=>{
    switch(action.type){
      case 'damage':return word('伤害')+' '+action.amount;
      case 'reduce':return word(action.effect)+' '+action.amount;
      case 'recover': {
        const key=action.resource==='hp'?'生命':'技力';
        const label=action.target==='self'&&self?(action.resource==='hp'?self.meter:self.energy):word(key);
        return '恢复'+label+' '+action.amount;
      }
      case 'applyBuff':return word(action.buff==='shield'?'护盾':'弱点')+' '+action.amount;
      case 'controlAction':return word('打断行动');
    }
  }).join(' / ');
}
