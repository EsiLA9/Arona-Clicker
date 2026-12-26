import type {FieldTripDef,TripUnitDef,TripEffectKind,TripUnitKind,TripFinish} from '../../../data-services/contracts/field-trip';
import type {FieldTripRun,FieldTripSeat,FieldTripActor} from '../../contracts/map/field-trip';
import {tripWord} from '../../contracts/map/field-trip-presentation';
import {fieldTripExits} from '../../contracts/map/field-trip';
import {dealHand,guardRevision,sceneAt} from './field-trip-hand';
import {addLine,findItems,grantTrait,resolveFieldRound} from './field-trip-round';
export {chooseFieldTripTarget,chooseFieldTripCard,moveFieldTripSeat} from './field-trip-hand';
export {checkFieldTripSave} from './field-trip-save';

// Local encounter values only. This never mutates VariantProgression or a saved character.
export function fieldTripStats(values:readonly number[]) {
  if(values.length!==6||values.some(v=>!Number.isSafeInteger(v)||v<0))throw Error('出发六维属性必须包含六个非负整数。');
  const [body,strength,dex,sense,mind,social]=values.map(v=>Math.min(8,Math.floor(v/100)));
  const pair=(a:number,b:number)=>Math.round((2*a+b)/3);
  return {hp:[14,16,18,20,23,26,30,34,39][body],defense:[0,0,1,1,2,2,3,4,5][pair(body,strength)],
    speed:[3,4,5,6,7,8,9,10,12][pair(dex,sense)],capacity:[6,7,8,9,10,11,12,14,16][pair(mind,body)],
    sCost:[1,1,2,2,3,3,4,4,5][social],regen:[1,1,1,1,1,2,2,2,3][pair(mind,sense)]};
}

const kindDefaults:Record<TripUnitKind,[string,string,TripFinish,TripEffectKind[]]>={
  student:['生命','技力','击退',['伤害','护盾','治疗量']],enemy:['耐久','能量','击退',['伤害','观察力']],
  openable:['阻碍','机关余力','打开',['伤害','调查力','观察力']],information:['待查信息','处理余力','查明',['调查力','观察力']],
  doubt:['疑虑','回应余力','释疑',['说服力','观察力']],exercise:['训练目标','专注','恢复满',['伤害','调查力','观察力','说服力']]
};
function makeActor(s:TripUnitDef|undefined,id:string,specId:string,name:string,side:FieldTripActor['side']):FieldTripActor{
  const k=s?.kind??'openable',[meter,energy,finish,receives]=kindDefaults[k];
  return {id,specId,name,side,kind:s?.kind??'scenery',hp:s?.hp??0,maxHp:s?.hp??0,sCost:s?.sCost??0,capacity:s?.capacity??s?.sCost??0,
    meter:s?.meter??meter,energy:s?.energy??energy,finish:s?.finish??finish,receives:[...s?.receives??receives],regen:s?.regen??0,
    defense:s?.defense??0,speed:s?.speed??6,shield:0,weakness:0,retired:false,trait:s?.trait,traitUsed:false};
}
function enter(def:FieldTripDef,r:FieldTripRun,first:boolean):void{
  const s=sceneAt(def,r),party=r.actors.filter(a=>a.side==='party');
  r.skin=s.skin;
  const word=(key:string)=>tripWord(r.skin,key);
  for(const a of party){const saved=r.exerciseReturn?.find(b=>b.id===a.id);
    if(saved){a.hp=saved.hp;a.sCost=saved.sCost;a.retired=a.hp===0;}
    a.meter=word(def.party.unit.meter??kindDefaults.student[0]);a.energy=word(def.party.unit.energy??kindDefaults.student[1]);
    a.shield=a.weakness=0;a.traitUsed=false;
  }
  if(s.exercise){r.exerciseReturn=party.map(a=>({id:a.id,hp:a.hp,sCost:a.sCost}));
    for(const a of party)if(!a.retired){a.hp=a.maxHp;const stats=r.party.find(p=>p.characterId===a.specId)?.stats??def.party.stats;
      a.sCost=Math.min(a.capacity,stats?fieldTripStats(stats).sCost:def.party.unit.sCost??0);}
  }else delete r.exerciseReturn;
  const objects=s.units.map(d=>({...makeActor(d.unit,JSON.stringify([s.id,d.id]),d.id,d.name,'opponent'),description:d.description}));
  for(const a of objects){a.meter=word(a.meter);a.energy=word(a.energy);}
  r.actors=party.concat(objects);r.objective=s.objective;r.sceneName=s.name;r.round=1;r.hand=[];addLine(r,s.line,party.find(a=>!a.retired)?.name);
  const found=findItems(r,def,JSON.stringify([s.id]),s.finds);for(const f of found)addLine(r,'发现「'+f.name+'」 ×'+f.count);
  if(s.entryBenefit&&r.outcomes.some(o=>o.sceneId===s.entryBenefit!.after&&o.outcome==='success')){
    const t=objects.find(o=>o.specId===s.entryBenefit!.target);
    if(t){t.hp=Math.max(1,t.hp-s.entryBenefit.reduce);addLine(r,s.entryBenefit.text);}
  }
  for(const a of r.actors){
    if(!first&&a.side==='party'&&!s.exercise&&!a.retired)a.sCost=Math.min(a.capacity,a.sCost+a.regen);
    const msg=grantTrait(a,'enter',r.skin);if(msg)addLine(r,a.name+'：'+msg);
  }
  if(s.goal.kind==='end'){r.status='success';r.phase='won';return;}
  r.phase='ready';dealHand(def,r);
}
export function beginFieldTrip(def:FieldTripDef,mapId:string,runId:string,party:readonly FieldTripSeat[],seed:number):FieldTripRun {
  if(!mapId||!runId||!Number.isSafeInteger(seed)||seed<0||seed>0xffff_ffff||party.length<1||party.length>3||
    party.some(s=>!s.characterId||!s.variantId||!s.name||(s.row!==undefined&&s.row!=='front'&&s.row!=='back'))||new Set(party.map(p=>p.characterId)).size!==party.length)throw Error('请选择一至三名不同的已拥有学生。');
  const loc=def.locations[0],s=loc?.scenes[0];if(!s)throw Error('这条路线没有可进入的地点。');
  const r:FieldTripRun={version:1,mapId,runId,party:party.map((p,i)=>({...structuredClone(p),row:p.row??(i===0?'front':'back')})),seed,rngCursor:0,revision:0,step:0,status:'inProgress',phase:'ready',
    locationId:loc.id,locationName:loc.name,sceneId:s.id,sceneName:s.name,objective:s.objective,round:1,actors:[],hand:[],items:[],flow:[],lastRound:null,finds:[],outcomes:[]};
  r.actors=party.map(p=>{
    const stats=p.stats??def.party.stats;
    const unit=stats?{...def.party.unit,...fieldTripStats(stats)}:def.party.unit;
    return {...makeActor(unit,'party:'+p.characterId,p.characterId,p.name,'party'),portrait:p.portrait};
  });
  enter(def,r,true);return r;
}
export function advanceFieldTrip(def:FieldTripDef,run:FieldTripRun,revision:number,destination?:string):FieldTripRun{
  guardRevision(run,revision);
  const r=structuredClone(run),s=sceneAt(def,r);
  if(r.phase==='continue'){
    const exits=fieldTripExits(def,r.sceneId);
    if(destination===undefined&&exits.length>1)throw Error('请先选择下一步要去哪里。');
    const chosen=destination===undefined?exits[0]:exits.find(x=>x.scene.id===destination);
    if(!chosen)throw Error('这条路不能从当前位置进入。');
    const {location:nextLoc,scene:next}=chosen;
    r.locationId=nextLoc.id;r.locationName=nextLoc.name;r.sceneId=next.id;r.lastRound=null;r.revision++;r.step++;
    enter(def,r,false);return r;
  }
  if(destination!==undefined)throw Error('请先完成当前遭遇。');
  const result=resolveFieldRound(r,s,def);r.lastRound=result;r.step++;r.revision++;
  if(result.outcome){r.outcomes.push({sceneId:s.id,outcome:result.outcome});
    const branch=s.successBranch,alternative=branch&&r.actors.some(a=>a.side==='opponent'&&a.specId===branch.target&&a.retired);
    addLine(r,(result.outcome==='success'?(alternative?branch.text:s.success):result.outcome==='timeout'?s.timeout:s.failure)
        ??(result.outcome==='success'?'可以继续前进。':result.outcome==='timeout'?'时间到了，队伍从旁边通过。':'调查队退出了现场。'));
    r.phase=result.outcome==='failure'?'lost':'continue';if(r.phase==='lost')r.status='failure';r.hand=[];
  }else{r.round++; for(const a of r.actors)if(!a.retired)a.sCost=Math.min(a.capacity,a.sCost+a.regen);dealHand(def,r);}
  return r;
}
