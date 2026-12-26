import {describe,expect,it} from 'vitest';
import {beginFieldTrip,advanceFieldTrip,chooseFieldTripCard,chooseFieldTripTarget,checkFieldTripSave,fieldTripStats} from '../../src/arona-clicker/services/map/field-trip';
import {targets} from '../../src/arona-clicker/services/map/field-trip-hand';
import {resolveFieldRound} from '../../src/arona-clicker/services/map/field-trip-round';
import {ruinsFieldTrip as def} from '../../src/arona-clicker/content/gameplay-b/ruins-field-trip';
import type {FieldTripRun,FieldTripCard} from '../../src/arona-clicker/contracts/map/field-trip';
import type {TripCardDef} from '../../src/data-services/contracts/field-trip';
const party=['hoshino','shiroko','serika'].map(characterId=>({characterId,variantId:characterId,name:characterId}));
const start=()=>beginFieldTrip(def,'ruins','trial',party,93);
const first=def.locations[0].scenes[0];
function plan(r:FieldTripRun,slot:FieldTripCard,action:string,target:string){
  if(slot.actionId!==action&&!slot.replacements.some(c=>c.actionId===action))return r;
  if(slot.actionId!==action)r=chooseFieldTripCard(def,r,r.revision,slot.id,action);
  const c=r.hand.find(c=>c.id===slot.id)!;
  if(c.retarget&&c.targets.includes(target))r=chooseFieldTripTarget(def,r,r.revision,c.id,target);
  return r;
}
describe('正式废墟的行为、目标与结局',()=>{
  it('只把匹配的实体/牌列为目标；查、指、换均不消耗出发时的随机或费用',()=>{
    const r=start(),a=r.actors[0],slot=r.hand.find(c=>c.ownerId===a.id)!,spec=def.cards.find(c=>c.id==='inspect')!;
    const aim=(target:TripCardDef['target'])=>targets(r,a,slot.id,{...spec,effect:undefined,target});
    expect(aim({kind:'self',retarget:false})).toEqual([slot.id]);expect(aim({kind:'owner',retarget:false})).toEqual([a.id]);
    expect(aim({kind:'otherActor',side:'ally',retarget:true})).toEqual(r.actors.filter(x=>x.side==='party'&&x!==a).map(x=>x.id));
    expect(aim({kind:'otherCard',side:'opponent',retarget:true})).toEqual(r.hand.filter(x=>r.actors.find(y=>y.id===x.ownerId)?.side==='opponent').map(x=>x.id));
    const crate=r.actors.find(x=>x.specId==='crate')!,changed=plan(r,slot,'inspect',crate.id);
    expect(changed.hand.find(c=>c.id===slot.id)).toMatchObject({actionId:'inspect',targetId:crate.id});
    expect(changed.rngCursor).toBe(r.rngCursor);expect(changed.step).toBe(r.step);expect(changed.actors).toEqual(r.actors);
    expect(()=>chooseFieldTripTarget(def,changed,changed.revision,slot.id,a.id)).toThrow();
    const retired=structuredClone(changed);retired.actors.find(x=>x.id===crate.id)!.retired=true;
    expect(()=>chooseFieldTripTarget(def,retired,retired.revision,slot.id,crate.id)).toThrow();
  });
  it('全七场可以依次到达；查清记录和消除疑虑改变后继场景，不开箱不发零件，重读不重复发现',()=>{
    let r=start();const visited:string[]=[];
    for(let n=0;n<80&&r.status==='inProgress';n++){
      if(visited[visited.length-1]!==r.sceneId){
        visited.push(r.sceneId);
        if(r.sceneId==='student')expect(r.actors.find(a=>a.specId==='stranger')?.hp).toBe(8);
        if(r.sceneId==='evacuation')expect(r.actors.find(a=>a.specId==='safety-gate')?.hp).toBe(4);
      }
      if(r.phase==='ready'){
        const enemies=r.actors.filter(a=>a.side==='opponent'&&!a.retired);
        const target=({entrance:'gate',terminal:'terminal',student:'stranger',evacuation:'safety-gate'}as Record<string,string>)[r.sceneId]??enemies[0]?.specId;
        const action=({entrance:'strike',guard:'strike',terminal:'inspect',student:'ask',evacuation:'inspect'}as Record<string,string>)[r.sceneId];
        const entity=enemies.find(a=>a.specId===target);
        if(action&&entity)for(const card of r.hand.filter(x=>x.kind==='normal'))r=plan(r,card,action,entity.id);
        // Skill cards are independent. Also retarget these away from optional boxes.
        if(entity)for(const card of r.hand.filter(x=>x.kind==='skill'&&x.retarget&&x.targets.includes(entity.id)))r=chooseFieldTripTarget(def,r,r.revision,card.id,entity.id);
      }
      const restored=checkFieldTripSave(def,JSON.parse(JSON.stringify(r)));
      const choice=r.phase==='continue'&&r.sceneId==='rest'?'terminal':undefined;
      const next=advanceFieldTrip(def,r,r.revision,choice);expect(advanceFieldTrip(def,restored,restored.revision,choice)).toEqual(next);r=next;
    }
    visited.push(r.sceneId);expect(visited).toEqual(['entrance','guard','rest','terminal','student','evacuation','finish']);
    expect(r.status).toBe('success');expect(r.items.map(i=>i.id)).toEqual(['warehouse-plan','medical-kit']);expect(r.items.every(i=>i.count===1)).toBe(true);
    expect(r.flow.some(f=>f.text.includes('从门边安全撤离'))).toBe(true);
  });
  it('六维只翻译出发局内值；演习借用临时生命和技力并归还原值',()=>{
    expect(fieldTripStats([400,400,400,400,400,400])).toEqual({hp:23,defense:2,speed:7,capacity:10,sCost:3,regen:1});
    expect(fieldTripStats([999,999,999,999,999,999]).hp).toBe(39);
    expect(()=>fieldTripStats([1,2,3,4,5,-1])).toThrow();expect(()=>fieldTripStats([1,2])).toThrow();
    const route={...def,locations:[{id:'lab',name:'测试场',scenes:[
      {...first,id:'start',goal:{kind:'rest' as const,limit:1},units:[]},
      {...first,id:'exercise',exercise:true,goal:{kind:'rest' as const,limit:1},units:[]},
      {...first,id:'end',goal:{kind:'end' as const},units:[]}]}]};
    const seats=[{...party[0],stats:[800,800,800,800,800,800]}];
    const tick=(x:FieldTripRun)=>advanceFieldTrip(route,x,x.revision);
    let r=beginFieldTrip(route,'lab','exercise',seats,14);expect(r.actors[0]).toMatchObject({hp:39,capacity:16,sCost:5});
    r=tick(r);r.actors[0].hp=12;r.actors[0].sCost=2;r=tick(r);expect(r.actors[0]).toMatchObject({hp:39,sCost:5});
    r=tick(checkFieldTripSave(route,r));r=tick(r);expect(r.actors[0].hp).toBe(12);expect(r.actors[0].sCost).toBe(5);expect(seats[0].stats).toEqual([800,800,800,800,800,800]);
  });
  it('同速保持槽顺；一次弱点+护盾 → 击破 → 失去目标待命；更换量表词不影响数值',()=>{
    const r=start();r.hand=r.hand.filter(c=>c.kind==='normal');
    const target=r.actors.find(a=>a.specId==='gate')!;target.hp=8;target.shield=3;target.weakness=2;
    for(const card of r.hand){Object.assign(card,{actionId:'strike',targetId:target.id,cost:0,priority:0,speed:3});}
    const alternate=structuredClone(r);alternate.actors.find(a=>a.id===target.id)!.meter='门锁强度';
    const result=resolveFieldRound(r,first,def),other=resolveFieldRound(alternate,first,def);
    expect(result.steps.map(s=>s.cardId)).toEqual(r.hand.map(c=>c.id));
    expect(result.steps[0].changes.find(x=>x.id===target.id)?.after).toMatchObject({hp:3,shield:0,weakness:0});
    expect(result.steps[1].retired).toContain(target.id);expect(result.steps[2]).toMatchObject({status:'standby',targetId:r.hand[2].ownerId});
    expect(result.steps.map(s=>s.changes)).toEqual(other.steps.map(s=>s.changes));expect(other.steps[0].text).toContain('门锁强度');
  });
  it('先打断的牌仅打断待执行的槽；再次干扰同一槽改待命，原牌不扣费',()=>{
    const r=start();r.hand=r.hand.filter(c=>c.kind==='normal');
    const [firstCard,secondCard,last]=r.hand;
    for(const card of [firstCard,secondCard])Object.assign(card,{actionId:'disrupt',targetId:last.id,cost:1,priority:2,speed:9});
    Object.assign(last,{actionId:'strike',targetId:r.actors.find(a=>a.specId==='gate')!.id,cost:2,priority:0});
    const before=r.actors.find(a=>a.id===last.ownerId)!.sCost;
    const result=resolveFieldRound(r,first,def);
    expect(result.steps.map(s=>s.status)).toEqual(['executed','standby','skipped']);expect(r.actors.find(a=>a.id===last.ownerId)!.sCost).toBe(before);
    const noEnergy=start(),one=noEnergy.hand.find(c=>c.kind==='normal')!;noEnergy.hand=[one];Object.assign(one,{actionId:'strike',cost:10,targetId:noEnergy.actors.find(a=>a.specId==='gate')!.id});
    const gate=noEnergy.actors.find(a=>a.specId==='gate')!.hp;expect(resolveFieldRound(noEnergy,first,def).steps[0].status).toBe('standby');expect(noEnergy.actors.find(a=>a.specId==='gate')!.hp).toBe(gate);
  });
});
