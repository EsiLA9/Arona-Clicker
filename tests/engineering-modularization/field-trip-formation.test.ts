import {describe,it,expect} from 'vitest';
import {advanceFieldTrip,beginFieldTrip,checkFieldTripSave,chooseFieldTripCard,chooseFieldTripTarget,moveFieldTripSeat} from '../../src/arona-clicker/services/map/field-trip';
import {partyCards,normalSlot} from '../../src/arona-clicker/services/map/field-trip-hand';
import {ruinsFieldTrip} from '../../src/arona-clicker/content/gameplay-b/ruins-field-trip';
import type {FieldTripDef,TripCardDef,TripSkin} from '../../src/data-services/contracts/field-trip';
import type {FieldTripRun} from '../../src/arona-clicker/contracts/map/field-trip';

const first=ruinsFieldTrip.locations[0].scenes[0],keys=['strike','inspect','observe','snipe'];
const cards:TripCardDef[]=ruinsFieldTrip.cards.map(c=>c.id==='strike'?{...c,row:'front'}:c.id==='inspect'?{...c,row:'back'}:c.id==='snipe'?{...c,row:'front',cost:0}:c);
const route=(skin?:TripSkin):FieldTripDef=>({...ruinsFieldTrip,cards,locations:[{id:'test',name:'练习',scenes:[
  {...first,skin,themes:['战斗','探索','调查'],goal:{kind:'targets',targets:['gate'],limit:10,timeout:'failure'}},
  {id:'finish',name:'结束',line:'结束',objective:'返回',themes:[],units:[],goal:{kind:'end'}}
]}]});
const party=[{characterId:'shiroko',variantId:"base:variant:shiroko",name:'白子',row:'front' as const,cards:keys},{characterId:'serika',variantId:"base:variant:serika",name:'芹香',row:'back' as const,cards:keys}];
const slot=(r:FieldTripRun,id='shiroko')=>r.hand.find(c=>c.ownerId==='party:'+id&&normalSlot(r,r.actors.find(a=>a.id===c.ownerId)!,c))!;
const skill=(r:FieldTripRun)=>r.hand.find(c=>c.ownerId==='party:shiroko'&&c.kind==='skill');
const begin=(d:FieldTripDef,seed=0)=>beginFieldTrip(d,'m','run',party,seed);
const ordinary=(d:FieldTripDef,r:FieldTripRun,action:string)=>chooseFieldTripCard(d,r,r.revision,slot(r).id,action);
const findSkill=(d:FieldTripDef)=>{
  for(let i=0;i<200;i++){const r=begin(d,i);if(skill(r))return r;}
  throw Error('没有发到合法的技能测试样本');
};
const reality=(r:FieldTripRun)=>({
  rng:r.rngCursor,seed:r.seed,round:r.round,step:r.step,phase:r.phase,actors:r.actors.map(({meter,energy,...a})=>a),
  hand:r.hand.map(({name,description,effectText,replacements,...c})=>({...c,replacements:replacements.map(({name,description,effectText,...x})=>x)})),
  outcomes:r.outcomes,finds:r.finds,items:r.items,
  receipt:r.lastRound?.steps.map(({name,text,...s})=>s),
});
describe('一份卡库、站位与有限套皮',()=>{
  it('站位筛选共用拥有卡库；合法牌和目标不变；非法普通牌在原槽待命，可手动换合规牌',()=>{
    const d=route(),r=ordinary(d,begin(d),'observe');
    expect(partyCards(d,d.locations[0].scenes[0],r.party[0]).map(c=>c.id)).toContain('strike');
    expect(partyCards(d,d.locations[0].scenes[0],r.party[0]).map(c=>c.id)).not.toContain('inspect');
    const back=moveFieldTripSeat(d,r,r.revision,'shiroko','back');
    expect(slot(back).actionId).toBe('observe');expect(slot(back).targetId).toBe(slot(r).targetId);
    expect(slot(back).id).toBe(slot(r).id);expect(slot(back).replacements.map(c=>c.actionId)).toContain('inspect');
    expect(slot(back).replacements.map(c=>c.actionId)).not.toContain('strike');
    expect(()=>ordinary(d,back,'strike')).toThrow();
    const inspected=ordinary(d,back,'inspect');
    const front=moveFieldTripSeat(d,inspected,inspected.revision,'shiroko','front');
    expect(slot(front)).toMatchObject({id:slot(r).id,kind:'wait',actionId:'@wait',gain:1});
    expect(()=>chooseFieldTripTarget(d,front,front.revision-1,slot(front).id,slot(r).targetId!)).toThrow();
    const oldActor=front.actors.find(a=>a.id==='party:shiroko')!;
    expect(front.actors).toEqual(r.actors);expect(oldActor.hp).toBe(r.actors[0].hp);
    expect(front.rngCursor).toBe(r.rngCursor);expect(front.round).toBe(r.round);expect(front.step).toBe(r.step);
    expect(front.party[0].cards).toEqual(keys);
    const resumed=checkFieldTripSave(d,JSON.parse(JSON.stringify(front)));
    expect(resumed).toEqual(front);
    expect(ordinary(d,resumed,'strike').hand.find(c=>c.id===slot(r).id)?.actionId).toBe('strike');
  });
  it('已抽到的技能离开合法站位会封存，反复移位不能恢复技能或领取额外回技力',()=>{
    const d=route(),r=findSkill(d),special=skill(r)!;
    let next=moveFieldTripSeat(d,r,r.revision,'shiroko','back');
    expect(next.hand.find(c=>c.id===special.id)).toMatchObject({kind:'wait',actionId:'@inactive',cost:0,gain:0,retarget:false});
    for(let i=0;i<8;i++){
      const row=i%2===0?'front':'back';
      next=moveFieldTripSeat(d,next,next.revision,'shiroko',row);
      expect(next.hand.find(c=>c.id===special.id)?.actionId).toBe('@inactive');
      expect(next.rngCursor).toBe(r.rngCursor);expect(next.actors).toEqual(r.actors);
      expect(next.hand.map(c=>c.id)).toEqual(r.hand.map(c=>c.id));
      expect(moveFieldTripSeat(d,next,next.revision,'shiroko',row)).toBe(next);
    }
    const loaded=checkFieldTripSave(d,JSON.parse(JSON.stringify(next)));
    expect(loaded).toEqual(next);
    const resolved=advanceFieldTrip(d,loaded,loaded.revision);
    const receipt=resolved.lastRound?.steps.find(s=>s.cardId===special.id);
    expect(receipt).toMatchObject({status:'skipped',changes:[]});
    expect(()=>chooseFieldTripCard(d,loaded,loaded.revision,special.id,'inspect')).toThrow();
    const illegal=structuredClone(loaded);illegal.hand[illegal.hand.findIndex(c=>c.id===special.id)]=special;
    expect(()=>checkFieldTripSave(d,illegal)).toThrow();
    expect(()=>moveFieldTripSeat(d,loaded,loaded.revision,'nobody','front')).toThrow();
  });
  it('依赖另一行动槽的意图不再指向已封存技能，目标确定性调整且读档相同',()=>{
    const original=route(),loc=original.locations[0],start=loc.scenes[0];
    const d={...original,locations:[{...loc,scenes:[{...start,units:[{...start.units[0],cardIds:['disrupt']},...start.units.slice(1)]},...loc.scenes.slice(1)]}]};
    const r=findSkill(d),special=skill(r)!;
    const interrupt=r.hand.find(c=>c.actionId==='disrupt')!;
    expect(interrupt.targets).toContain(special.id);interrupt.targetId=special.id;
    const moved=moveFieldTripSeat(d,r,r.revision,'shiroko','back'),updated=moved.hand.find(c=>c.id===interrupt.id)!;
    expect(updated.targets).not.toContain(special.id);expect(updated.targetId).toBe(updated.targets[0]);
    expect(moved.rngCursor).toBe(r.rngCursor);expect(checkFieldTripSave(d,JSON.parse(JSON.stringify(moved)))).toEqual(moved);
  });
  it('标准、校园辩论、校园棒球以同样 ID、手牌和事件数值结算；表现文字及量表各不同',()=>{
    const d=route(),debate=route('debate'),baseball=route('baseball');
    const r=ordinary(d,begin(d,5),'strike'),b=ordinary(debate,begin(debate,5),'strike'),c=ordinary(baseball,begin(baseball,5),'strike');
    expect(reality(b)).toEqual(reality(r));expect(reality(c)).toEqual(reality(r));
    expect(slot(b).name).toBe('正面驳斥');expect(slot(c).name).toBe('挥棒');
    expect(slot(b).effectText).toBe('质疑 6');expect(slot(c).effectText).toBe('压制 6');
    expect(b.actors[0]).toMatchObject({meter:'可信度',energy:'论据'});
    expect(c.actors[0]).toMatchObject({meter:'体力',energy:'气力'});
    for(const [def,snap] of [[d,r],[debate,b],[baseball,c]]as const)expect(checkFieldTripSave(def,JSON.parse(JSON.stringify(snap)))).toEqual(snap);
    const x=advanceFieldTrip(d,r,r.revision),y=advanceFieldTrip(debate,b,b.revision),z=advanceFieldTrip(baseball,c,c.revision);
    expect(reality(y)).toEqual(reality(x));expect(reality(z)).toEqual(reality(x));
    expect(y.lastRound?.steps.some(s=>s.name==='正面驳斥'&&s.text.includes('正面驳斥'))).toBe(true);
    expect(z.lastRound?.steps.some(s=>s.name==='挥棒'&&s.text.includes('挥棒'))).toBe(true);
  });
});
