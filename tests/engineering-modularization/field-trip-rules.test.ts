import {describe,expect,it} from 'vitest';
import {beginFieldTrip,advanceFieldTrip,chooseFieldTripCard,chooseFieldTripTarget,checkFieldTripSave} from '../../src/arona-clicker/services/map/field-trip';
import {ruinsFieldTrip as def} from '../../src/arona-clicker/content/gameplay-b/ruins-field-trip';
import type {FieldTripRun} from '../../src/arona-clicker/contracts/map/field-trip';
const party=['hoshino','shiroko','serika'].map(characterId=>({characterId,variantId:characterId,name:characterId}));
const begin=(seed=17)=>beginFieldTrip(def,'ruins','test-run',party,seed);
const tick=(r:FieldTripRun)=>advanceFieldTrip(def,r,r.revision);
function set(r:FieldTripRun,owner:string,action:string,target:string){
  let c=r.hand.find(c=>c.ownerId==='party:'+owner&&c.kind==='normal')!;
  if(c.actionId!==action)r=chooseFieldTripCard(def,r,r.revision,c.id,action);
  c=r.hand.find(x=>x.id===c.id)!;const id=r.actors.find(a=>a.specId===target)?.id;
  return c.retarget&&id?chooseFieldTripTarget(def,r,r.revision,c.id,id):r;
}
describe('废墟调查使用一份已经准备好的手牌',()=>{
  it('同种子同手牌，读档不会消耗随机或改动进度',()=>{
    const r=begin();expect(begin()).toEqual(r);expect(checkFieldTripSave(def,JSON.parse(JSON.stringify(r)))).toEqual(r);
    const wrongPath=structuredClone(r);wrongPath.outcomes.push({sceneId:'terminal',outcome:'success'});
    expect(()=>checkFieldTripSave(def,wrongPath)).toThrow('outcomes.route');
    const wrongRow=structuredClone(r);Object.assign(wrongRow.party[0],{row:'middle'});
    expect(()=>checkFieldTripSave(def,wrongRow)).toThrow('party.row');
    const c=structuredClone(r);c.hand[0].targetId='lost-target';expect(()=>checkFieldTripSave(def,c)).toThrow();
    expect(r.actors.find(a=>a.specId==='gate')).toMatchObject({hp:10,sCost:2,capacity:2,meter:'阻碍'});
    expect(r.items).toEqual([]);expect(r.hand.filter(c=>c.ownerId==='party:serika'&&c.kind==='normal')).toHaveLength(1);
  });
  it('同轮先开门也不会吞掉后手开箱；物品只发给这一局一次',()=>{
    const original=begin();let r=original;
    r=set(r,'hoshino','strike','gate'); r=set(r,'shiroko','strike','gate'); r=set(r,'serika','inspect','crate');
    expect(r.rngCursor).toBe(original.rngCursor);expect(r.actors).toEqual(original.actors);
    const next=tick(r);expect(next.phase).toBe('continue');expect(next.items).toContainEqual({id:'maintenance-part',name:'维修零件',count:1});
    const resumed=checkFieldTripSave(def,JSON.parse(JSON.stringify(next)));expect(tick(resumed).items).toEqual(next.items);
    expect(()=>advanceFieldTrip(def,next,r.revision)).toThrow();expect(original.round).toBe(1);expect(original.items).toEqual([]);
  });
  it('场景、轮和宿主组成槽位身份；旧轮不能改指或换牌',()=>{
    const r=begin(),next=tick(r),card=r.hand[0];
    expect(()=>chooseFieldTripTarget(def,next,r.revision,card.id,card.targetId!)).toThrow();
    expect(()=>chooseFieldTripCard(def,next,next.revision,card.id,'inspect')).toThrow();
  });
  it('硬超时中止，输掉一轮不会清空别的进度或再给奖励',()=>{
    let r=beginFieldTrip(def,'ruins','solo',[{...party[2],cards:['observe']}],21);
    for(let n=0;n<8;n++){if(r.phase!=='ready')break;r=set(r,'serika','observe','gate');r=tick(r);}
    expect(r.phase).toBe('lost');expect(r.status).toBe('failure');expect(r.items).toEqual([]);
  });
});
