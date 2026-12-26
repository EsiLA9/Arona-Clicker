import type { FieldTripDef } from '../../../data-services/contracts/field-trip';
import type { FieldTripRun } from '../../contracts/map/field-trip';
import { fieldTripExits,fieldTripEffectText } from '../../contracts/map/field-trip';
import {tripCardRank,tripRankedActions} from '../../contracts/map/field-trip-rank';
import { normalSlot,partyCards,replacementChoices,sceneAt,targets } from './field-trip-hand';

const whole=(v:unknown,lo=0,hi=Number.MAX_SAFE_INTEGER)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=lo&&v<=hi;
const text=(v:unknown):v is string=>typeof v==='string'&&v.length>0;
function valid(condition:unknown,path:string):asserts condition {if(!condition)throw Error('无法续玩此旅程：'+path);}
const unique=(rows:readonly string[])=>new Set(rows).size===rows.length;
const phases={ready:'inProgress',continue:'inProgress',won:'success',lost:'failure'} as const;

/** A save is not an instruction to reroll. Validate concrete identities at the boundary,
 * not by starting a second round or by re-running rewards. Malformed saves never become live. */
export function checkFieldTripSave(def:FieldTripDef,raw:unknown):FieldTripRun {
  valid(raw&&typeof raw==='object','mapRun');const r=structuredClone(raw) as FieldTripRun;
  valid(r.version===1&&text(r.runId)&&text(r.mapId),'version/runId/mapId');
  valid(whole(r.seed,0,0xffffffff)&&whole(r.rngCursor)&&whole(r.revision)&&whole(r.round,1)&&whole(r.step),'seed/round/revision');
  valid(Object.prototype.hasOwnProperty.call(phases,r.phase)&&phases[r.phase]===r.status,'phase/status');
  const s=sceneAt(def,r);const loc=def.locations.find(l=>l.id===r.locationId)!;
  valid(r.phase!=='won'||s.goal.kind==='end','end');r.sceneName=s.name;r.locationName=loc.name;r.objective=s.objective;valid(r.skin===s.skin,'scene.skin');
  valid(Array.isArray(r.party)&&r.party.length>0&&r.party.length<=3&&r.party.every(p=>p&&text(p.characterId)&&text(p.variantId)&&text(p.name))&&unique(r.party.map(p=>p.characterId)),'party');
  valid(r.party.every(p=>p.row==='front'||p.row==='back'),'party.row');
  valid(r.party.every(p=>p.stats===undefined||Array.isArray(p.stats)&&p.stats.length===6&&p.stats.every(n=>whole(n))),'party.stats');
  valid(r.party.every(p=>p.cards===undefined||Array.isArray(p.cards)&&unique(p.cards)&&p.cards.every(id=>def.cards.some(c=>c.id===id&&c.kind!=='intent'))),'party.cards');
  valid(Array.isArray(r.actors)&&r.actors.length===r.party.length+s.units.length&&unique(r.actors.map(a=>a.id)),'actors');
  for(const a of r.actors){
    const party=a.side==='party',seat=r.party.find(p=>p.characterId===a.specId);
    const spec=s.units.find(x=>x.id===a.specId);
    valid(party?!!seat&&a.id==='party:'+seat.characterId:a.side==='opponent'&&!!spec&&a.id===JSON.stringify([s.id,spec.id]),'actors.'+a.id);
    valid(a.kind===(party?'student':spec?.unit?.kind??'scenery')&&whole(a.maxHp)&&whole(a.hp,0,a.maxHp)&&whole(a.capacity)&&whole(a.sCost,0,a.capacity)&&whole(a.weakness)&&whole(a.shield)&&whole(a.regen)&&whole(a.defense)&&whole(a.speed),'actors.'+a.id+'.values');
    valid(typeof a.retired==='boolean'&&a.retired===(a.kind!=='scenery'&&a.hp===0)&&Array.isArray(a.receives),'actors.'+a.id+'.state');
  }
  valid(Array.isArray(r.hand)&&unique(r.hand.map(c=>c.id))&&(r.phase==='ready'?r.hand.length>0:r.hand.length===0),'hand');
  const actionDefs=new Map(def.cards.map(c=>[c.id,c]));
  for(const c of r.hand){
    const a=r.actors.find(u=>u.id===c.ownerId),d=actionDefs.get(c.actionId);
    valid(a&&!a.retired&&typeof c.id==='string'&&[0,1].some(i=>c.id===JSON.stringify([r.runId,r.sceneId,r.round,a.id,i])),'hand.owner/slot');
    valid(d||c.kind==='wait'&&(normalSlot(r,a,c)?c.actionId===(s.goal.kind==='rest'?'@rest':'@wait'):a.side==='party'&&c.actionId==='@inactive'),'hand.'+c.id+'.actionId');
    if(d){
      const eligible=a.side==='party'?partyCards(def,s,r.party.find(p=>p.characterId===a.specId)!).some(x=>x.id===d.id)
        :s.units.find(u=>u.id===a.specId)?.cardIds?.includes(d.id);
      valid(eligible&&(normalSlot(r,a,c)?d.kind!=='skill':a.side==='party'&&d.kind==='skill')&&d.kind===c.kind&&d.cost===c.cost&&(d.gain??0)===c.gain,'hand.'+c.id+'.source/cost');
      valid(c.retarget===(d.target.retarget&&a.side==='party')&&c.priority===(d.priority??0)&&c.speed===(d.speed??a.speed),'hand.'+c.id+'.plan');
      const stats=r.party.find(p=>a.side==='party'&&p.characterId===a.specId)?.stats??def.party.stats;
      c.effectText=fieldTripEffectText(tripRankedActions(d,tripCardRank(d,stats).index),r.skin,a);
    }else valid(c.cost===0&&c.gain===(c.actionId==='@inactive'?0:1)&&c.retarget===false&&c.ownerId===c.targetId,'hand.wait');
    const allowed=d?targets(r,a,c.id,d):[a.id];
    valid(c.targetId&&allowed.includes(c.targetId)&&Array.isArray(c.targets)&&c.targets.length===allowed.length&&allowed.every(t=>c.targets.includes(t)),'hand.'+c.id+'.target');
    // Derived choices must come from this same row and scene, never from an obsolete saved picker.
    const expected=replacementChoices(def,r,c);
    valid(Array.isArray(c.replacements)&&c.replacements.length===expected.length&&expected.every((x,i)=>c.replacements[i]?.actionId===x.actionId),'hand.replacements');
    c.replacements=expected;
  }
  valid(Array.isArray(r.flow)&&r.flow.every((m,i)=>m.id==='line:'+i&&text(m.text)),'flow');
  valid(Array.isArray(r.items)&&unique(r.items.map(i=>i.id))&&r.items.every(i=>whole(i.count,1)&&def.items?.some(d=>d.id===i.id)),'items');
  valid(Array.isArray(r.finds)&&unique(r.finds)&&r.finds.every(text),'finds');
  const scenes=def.locations.flatMap(l=>l.scenes.map(x=>x.id));valid(Array.isArray(r.outcomes)&&unique(r.outcomes.map(x=>x.sceneId))&&r.outcomes.every(x=>scenes.includes(x.sceneId)&&['success','timeout','failure'].includes(x.outcome)),'outcomes');
  // A checkpoint is a prefix of one authored path; it cannot award the benefits of a skipped branch.
  const completed=r.outcomes.map(o=>o.sceneId);
  const settled=r.phase==='continue'||r.phase==='lost';
  if(settled)valid(completed.at(-1)===r.sceneId,'outcomes.current');
  const path=settled?completed:[...completed,r.sceneId];
  valid(path[0]===def.locations[0]?.scenes[0]?.id&&path.every((id,i)=>!i||fieldTripExits(def,path[i-1]).some(exit=>exit.scene.id===id)),'outcomes.route');
  if(r.lastRound){valid(r.lastRound.sceneId===s.id&&whole(r.lastRound.round,1,r.round)&&Array.isArray(r.lastRound.steps)&&r.lastRound.steps.every(st=>typeof st.text==='string'&&Array.isArray(st.changes)&&r.flow.some(m=>m.id===st.flowId)),'lastRound');}
  if(r.exerciseReturn)valid(s.exercise&&Array.isArray(r.exerciseReturn)&&r.exerciseReturn.every(x=>r.actors.some(a=>a.side==='party'&&a.id===x.id&&whole(x.hp,0,a.maxHp)&&whole(x.sCost,0,a.capacity))),'exerciseReturn');
  return r;
}
