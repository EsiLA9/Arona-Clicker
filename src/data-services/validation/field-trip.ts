import { isPicRef } from '../contracts/pic';
import { isRecord, isNonEmptyString } from './plain-record';
import { RegistryError, assertOnlyRegistryFields } from './registry-error';

const kinds = ['student','enemy','openable','information','doubt','exercise'] as const;
const effects = ['伤害','护盾','治疗量','调查力','观察力','说服力'] as const;
const buffs = ['shield','weakness'] as const;
const finishes = ['击杀','击退','恢复满','打开','查明','释疑'] as const;
const fail = (path:string, explanation:string):never => { throw new RegistryError(path+' '+explanation); };
function record(value:unknown, path:string, allowed:readonly string[]):Record<string,unknown>{
  if(!isRecord(value)) return fail(path,'须为对象');
  assertOnlyRegistryFields(value,allowed,path);
  return value;
}
function rows(value:unknown,path:string,min=0):unknown[]{
  if(!Array.isArray(value)||value.length<min) return fail(path,'须为数组，至少 '+min+' 项');
  return value;
}
function str(value:unknown,path:string):string{
  if(!isNonEmptyString(value)) return fail(path,'须为非空字符串');
  return value;
}
function oneOf(value:unknown,values:readonly string[],path:string):string{
  if(typeof value!=='string'||!values.includes(value)) return fail(path,'未知枚举 '+String(value)+'；仅允许 '+values.join(' / '));
  return value;
}
function int(value:unknown,path:string,min=0,max=Number.MAX_SAFE_INTEGER):number{
  if(typeof value!=='number'||!Number.isSafeInteger(value)||value<min||value>max) return fail(path,'须为 '+min+'..'+max+' 范围内整数');
  return value;
}
function bool(value:unknown,path:string):void{
  if(typeof value!=='boolean') fail(path,'须为布尔值');
}
function optionalString(value:unknown,path:string):void{ if(value!==undefined)str(value,path); }
function optionalPic(value:unknown,path:string):void{
 if(value!==undefined&&!isPicRef(str(value,path)))fail(path,'须为图片 Pic ID');
}
function strings(value:unknown,path:string,min=0):string[]{
  const list=rows(value,path,min).map((value,i)=>str(value,path+'['+i+']'));
  if(new Set(list).size!==list.length)fail(path,'含重复条目');
  return list;
}
function idUnique(ids:Set<string>,value:unknown,path:string):string{
  const id=str(value,path);
  if(ids.has(id)) fail(path,'重复 ID '+id);
  ids.add(id);
  return id;
}
function references(value:unknown,ids:ReadonlySet<string>,path:string,min=0):string[]{
  const refs=strings(value,path,min);
  for(const ref of refs) if(!ids.has(ref))fail(path,'未定义 ID '+ref);
  return refs;
}
export function validateFieldTrip(value:unknown,path:string,knownCharacterIds:ReadonlySet<string>,knownGearIds?:ReadonlySet<string>,knownSkillIds?:ReadonlySet<string>):void{
  const trip=record(value,path,['party','cards','locations','items']);
  const cardIds=new Set<string>(),playerIds=new Set<string>(),intentIds=new Set<string>();
  const itemIds=new Set<string>();
  const cardRows=rows(trip.cards,path+'.cards',1);
  for(const [i,raw] of cardRows.entries()){
    const at=path+'.cards['+i+']';
    const c=record(raw,at,['id','name','description','kind','themes','target','cost','gain','effect','actions','priority','speed','characterIds','gearIds','skillIds','innate','row','rank','art']);
    const id=idUnique(cardIds,c.id,at+'.id');
    str(c.name,at+'.name'); optionalString(c.description,at+'.description');
    const kind=oneOf(c.kind,['normal','skill','intent'],at+'.kind'); (kind==='intent'?intentIds:playerIds).add(id);
    if(c.art!==undefined){
      const art=record(c.art,at+'.art',['type','centerPicId']);
      oneOf(art.type,['default'],at+'.art.type');optionalPic(art.centerPicId,at+'.art.centerPicId');
    }
    if(c.row!==undefined){
      oneOf(c.row,['any','front','back'],at+'.row');
      if(kind==='intent'&&c.row!=='any')fail(at+'.row','场景意图不按学生站位分组');
    }
    if(c.themes!==undefined)strings(c.themes,at+'.themes');
    if(c.effect!==undefined)oneOf(c.effect,effects,at+'.effect');
    int(c.cost,at+'.cost');
    for(const key of ['gain','speed','priority'])if(c[key]!==undefined)int(c[key],at+'.'+key);
    if(c.characterIds!==undefined)references(c.characterIds,knownCharacterIds,at+'.characterIds',1);
    if(c.gearIds!==undefined)(knownGearIds?references(c.gearIds,knownGearIds,at+'.gearIds',1):strings(c.gearIds,at+'.gearIds',1));
    if(c.skillIds!==undefined)(knownSkillIds?references(c.skillIds,knownSkillIds,at+'.skillIds',1):strings(c.skillIds,at+'.skillIds',1));
    if(c.innate!==undefined)bool(c.innate,at+'.innate');
    const t=record(c.target,at+'.target',['kind','side','kinds','retarget']);
    const target=oneOf(t.kind,['owner','self','otherActor','otherCard'],at+'.target.kind');
    if(t.side!==undefined)oneOf(t.side,['ally','opponent','any'],at+'.target.side');
    if(t.kinds!==undefined)for(const k of strings(t.kinds,at+'.target.kinds',1))oneOf(k,kinds,at+'.target.kinds');
    bool(t.retarget,at+'.target.retarget');
    for(const [j,rawAction] of rows(c.actions,at+'.actions',1).entries()){
      const opPath=at+'.actions['+j+']';
      if(!isRecord(rawAction)) fail(opPath,'须为对象');
      const rawOp=rawAction as Record<string,unknown>;
      const op=oneOf(rawOp.type,['damage','reduce','recover','applyBuff','controlAction'],opPath+'.type');
      const recipient=oneOf(rawOp.target,['self','selected'],opPath+'.target');
      if(op==='controlAction'){
        record(rawOp,opPath,['type','target']);
        if(target!=='otherCard'||recipient!=='selected')fail(opPath,'仅允许指定其他行动牌');
        continue;
      }
      int(rawOp.amount,opPath+'.amount',1);
      switch(op){
       case 'damage':
         record(rawOp,opPath,['type','target','amount','pierce']);if(rawOp.pierce!==undefined)int(rawOp.pierce,opPath+'.pierce');break;
       case 'reduce':
         record(rawOp,opPath,['type','target','amount','effect']);oneOf(rawOp.effect,['调查力','说服力'],opPath+'.effect');break;
       case 'recover':
         record(rawOp,opPath,['type','target','amount','resource']);oneOf(rawOp.resource,['hp','sCost'],opPath+'.resource');break;
       case 'applyBuff':
         record(rawOp,opPath,['type','target','amount','buff']);oneOf(rawOp.buff,buffs,opPath+'.buff');break;
      }
      if(recipient==='selected'&&target==='otherCard') fail(opPath,'行动牌目标只允许打断');
    }
    if(c.rank!==undefined){
      const rank=record(c.rank,at+'.rank',['weights','scale']);
      if(kind==='intent')fail(at+'.rank','场景意图不使用学生属性');
      const weights=rows(rank.weights,at+'.rank.weights',6).map((v,i)=>int(v,at+'.rank.weights['+i+']',0,100));
      if(weights.length!==6||weights.reduce((a,b)=>a+b,0)!==100)fail(at+'.rank.weights','需要六项权重，合计 100');
      if(rank.scale!==undefined){
        const scale=record(rank.scale,at+'.rank.scale',['actionIndex','amounts']);
        const actions=c.actions as Record<string,unknown>[];
        const index=int(scale.actionIndex,at+'.rank.scale.actionIndex',0,actions.length-1);
        const op=actions[index];
        if(op.type==='controlAction'||op.type==='recover'&&op.resource==='sCost')fail(at+'.rank.scale.actionIndex','只允许数值效果，不改变技力或打断行动');
        const amounts=rows(scale.amounts,at+'.rank.scale.amounts',1);
        if(amounts.length>9)fail(at+'.rank.scale.amounts','最多九阶');
        amounts.forEach((v,i)=>int(v,at+'.rank.scale.amounts['+i+']',1));
      }
    }
  }
  for(const [i,raw] of rows(trip.items??[],path+'.items').entries()){
    const at=path+'.items['+i+']',item=record(raw,at,['id','name','description','iconPicId']);
    idUnique(itemIds,item.id,at+'.id');str(item.name,at+'.name');str(item.description,at+'.description');optionalPic(item.iconPicId,at+'.iconPicId');
  }
  const finds=(value:unknown,path:string)=>{
    if(value===undefined)return;
    const seen=new Set<string>();
    for(const [i,raw] of rows(value,path).entries()){
      const at=path+'['+i+']',v=record(raw,at,['id','count']);
      const id=idUnique(seen,v.id,at+'.id');
      if(!itemIds.has(id))fail(at+'.id','未定义随行物品 '+id);
      int(v.count,at+'.count',1);
    }
  };
  const checkUnit=(value:unknown,path:string,party=false)=>{
    const unit=record(value,path,['kind','hp','sCost','capacity','regen','defense','speed','meter','energy','finish','receives','trait']);
    const kind=oneOf(unit.kind,kinds,path+'.kind');
    if(party!==(kind==='student'))fail(path+'.kind','仅队伍模板允许 student');
    int(unit.hp,path+'.hp',1);
    const cap=int(unit.capacity??6,path+'.capacity');
    if(unit.sCost!==undefined)int(unit.sCost,path+'.sCost',0,cap);
    for(const key of ['regen','defense','speed'])if(unit[key]!==undefined)int(unit[key],path+'.'+key);
    optionalString(unit.meter,path+'.meter');optionalString(unit.energy,path+'.energy');
    if(unit.finish!==undefined)oneOf(unit.finish,finishes,path+'.finish');
    if(unit.receives!==undefined)for(const effect of strings(unit.receives,path+'.receives'))oneOf(effect,effects,path+'.receives');
    if(unit.trait!==undefined){
      const trait=record(unit.trait,path+'.trait',['name','when','buff','amount']);
      str(trait.name,path+'.trait.name');oneOf(trait.when,['enter','hit'],path+'.trait.when');oneOf(trait.buff,buffs,path+'.trait.buff');int(trait.amount,path+'.trait.amount',1);
    }
  };
  const party=record(trip.party,path+'.party',['unit','cardIds','stats']);
  if(party.stats!==undefined){
    const values=rows(party.stats,path+'.party.stats',6);
    if(values.length!==6)fail(path+'.party.stats','需要六维属性');
    for(const [i,value] of values.entries())int(value,path+'.party.stats['+i+']');
  }
  checkUnit(party.unit,path+'.party.unit',true);
  references(party.cardIds,playerIds,path+'.party.cardIds',1);
  const locationIds=new Set<string>(),priorScenes=new Set<string>();
  const exits:{source:string;destination:string;path:string}[]=[];
  let ended=false;
  for(const [li,rawLocation] of rows(trip.locations,path+'.locations',1).entries()){
    const at=path+'.locations['+li+']';
    const location=record(rawLocation,at,['id','name','scenes']);
    idUnique(locationIds,location.id,at+'.id');str(location.name,at+'.name');
    for(const [si,rawScene] of rows(location.scenes,at+'.scenes',1).entries()){
      const sPath=at+'.scenes['+si+']';
      if(ended)fail(sPath,'结束场景之后不能再有场景');
      const s=record(rawScene,sPath,['id','name','objective','line','themes','units','goal','success','timeout','failure','finds','exercise','entryBenefit','successBranch','exits','skin']);
      const id=str(s.id,sPath+'.id');
      if(priorScenes.has(id))fail(sPath+'.id','重复场景 ID '+id);
      for(const key of ['name','objective','line'])str(s[key],sPath+'.'+key);
      if(s.skin!==undefined)oneOf(s.skin,['standard','debate','baseball'],sPath+'.skin');
      strings(s.themes,sPath+'.themes');
      for(const key of ['success','timeout','failure'])optionalString(s[key],sPath+'.'+key);
      if(s.exercise!==undefined)bool(s.exercise,sPath+'.exercise');
      finds(s.finds,sPath+'.finds');
      const objects=new Set<string>(),metered=new Set<string>();
      for(const [ui,rawUnit] of rows(s.units,sPath+'.units').entries()){
        const uPath=sPath+'.units['+ui+']', u=record(rawUnit,uPath,['id','name','description','unit','cardIds','finds','complete','portraitPicId']);
        const id=idUnique(objects,u.id,uPath+'.id');
        str(u.name,uPath+'.name');str(u.description,uPath+'.description');optionalString(u.complete,uPath+'.complete');optionalPic(u.portraitPicId,uPath+'.portraitPicId');
        if(u.unit!==undefined){checkUnit(u.unit,uPath+'.unit');metered.add(id);}
        if(u.unit===undefined&&(u.cardIds!==undefined||u.finds!==undefined||u.complete!==undefined))fail(uPath,'无状态物件不能行动或获得开启奖励');
        if(u.cardIds!==undefined)references(u.cardIds,intentIds,uPath+'.cardIds');
        finds(u.finds,uPath+'.finds');
      }
      const gPath=sPath+'.goal';
      if(!isRecord(s.goal))fail(gPath,'须为对象');
      const kind=oneOf((s.goal as Record<string,unknown>).kind,['targets','rest','end'],gPath+'.kind');
      if(kind==='targets'){
        const goal=record(s.goal,gPath,['kind','targets','limit','timeout','any','defeat']);
        references(goal.targets,metered,gPath+'.targets',1);
        int(goal.limit,gPath+'.limit',1);oneOf(goal.timeout,['timeout','failure'],gPath+'.timeout');
        if(goal.defeat!==undefined){
          oneOf(goal.defeat,['timeout'],gPath+'.defeat');
          if(s.exercise!==true)fail(gPath+'.defeat','软败退仅适用于演习场景；实战全队退场必须失败');
        }
        if(goal.any!==undefined)bool(goal.any,gPath+'.any');
      }else if(kind==='rest'){
        const goal=record(s.goal,gPath,['kind','limit']);int(goal.limit,gPath+'.limit',1);
      }else{
        record(s.goal,gPath,['kind']);ended=true;
      }
      if(s.exits!==undefined){
        if(kind==='end')fail(sPath+'.exits','结束场景不能继续前进');
        const unique=new Set<string>();
        for(const [i,raw] of rows(s.exits,sPath+'.exits',1).entries()){
          const at=sPath+'.exits['+i+']',edge=record(raw,at,['sceneId','note']);
          const destination=idUnique(unique,edge.sceneId,at+'.sceneId');str(edge.note,at+'.note');
          exits.push({source:id,destination,path:at+'.sceneId'});
        }
      }
      if(s.entryBenefit!==undefined){
        const b=record(s.entryBenefit,sPath+'.entryBenefit',['after','target','reduce','text']);
        references([b.after],priorScenes,sPath+'.entryBenefit.after',1);
        references([b.target],metered,sPath+'.entryBenefit.target',1);
        int(b.reduce,sPath+'.entryBenefit.reduce',1);str(b.text,sPath+'.entryBenefit.text');
      }
      if(s.successBranch!==undefined){
        const branch=record(s.successBranch,sPath+'.successBranch',['target','text']);
        references([branch.target],metered,sPath+'.successBranch.target',1);str(branch.text,sPath+'.successBranch.text');
      }
      priorScenes.add(id);
    }
  }
  const order=new Map([...priorScenes].map((id,index)=>[id,index]));
  for(const exit of exits)if((order.get(exit.destination)??-1)<=order.get(exit.source)!)
    fail(exit.path,'必须指向后续已经定义的场景：'+exit.destination);
  if(!ended)fail(path+'.locations','最后必须为结束场景');
}

export function validateFieldTripMap(value:unknown,path:string,characterIds:ReadonlySet<string>,gearIds?:ReadonlySet<string>,skillIds?:ReadonlySet<string>):void{
  const map=record(value,path,['id','name','resumeVersion','entryInfo','fieldTrip']);
  str(map.id,path+'.id');str(map.name,path+'.name');int(map.resumeVersion,path+'.resumeVersion',1);
  if(map.entryInfo!==undefined){
    const info=record(map.entryInfo,path+'.entryInfo',['description','tips','coverPicId']);
    optionalPic(info.coverPicId,path+'.entryInfo.coverPicId');optionalString(info.description,path+'.entryInfo.description');
    if(info.tips!==undefined)strings(info.tips,path+'.entryInfo.tips');
  }
  validateFieldTrip(map.fieldTrip,path+'.fieldTrip',characterIds,gearIds,skillIds);
}
