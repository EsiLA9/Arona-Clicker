import type {CharacterBondDef,VariantProgressionDef,FavoriteStageDef,UniqueWeaponStarDef,ProgressionCostDef} from '../contracts/character-progression-def';
import type {CostItem} from '../contracts/cost';
import {validateEffectList} from './datapack-effect-declarations';

export interface CharacterGrowthContext {
 readonly gearKinds?:ReadonlyMap<string,string>;
 readonly traitIds?:ReadonlySet<string>;
 readonly favoriteOwners?:ReadonlyMap<string,string>;
 readonly weaponOwners?:ReadonlyMap<string,string>;
 readonly usedSkillIds?:ReadonlySet<string>;
 readonly progressionOwners?:ReadonlyMap<string,readonly string[]>;
 readonly variantIds?:ReadonlySet<string>;
}
const integer=(n:number,min=0)=>Number.isSafeInteger(n)&&n>=min;
const unique=(ids:readonly unknown[])=>new Set(ids).size===ids.length;
const check=(condition:boolean,message:string)=>{if(!condition)throw Error(message);};
const unchanged=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);

export function validateCharacterGrowthMember(table:string,field:string,after:Record<string,unknown>,context:CharacterGrowthContext|undefined,
 costIssue:(costs:CostItem[])=>string|undefined,validCondition:(value:unknown)=>boolean,before?:Record<string,unknown>){
 const value=after[field];
 if((table==='favoriteItems'||table==='uniqueWeapons')&&field==='owner'&&value!==before?.owner){
   check(typeof value==='string'&&context?.variantIds?.has(value)!==false,'所属角色引用无效。');
   if(context?.progressionOwners?.get(String(after.id))?.some(owner=>owner!==value))throw Error('原角色成长仍引用该物，先解除原归属。');
 }
 if(table==='characterVariants'&&field==='progression'){
   const previous=(before?.progression as VariantProgressionDef|undefined)?.skills??[];
   const current=(value as VariantProgressionDef|undefined)?.skills??[];
   if(previous.some(s=>context?.usedSkillIds?.has(s.id)&&!current.some(n=>n.id===s.id)))throw Error('玩法 B 卡牌仍引用该技能，不能删除。');
 }
 if(value===undefined)return;
 const effects=(value:unknown,label:string,previous?:unknown)=>{if(unchanged(value,previous))return;const issue=validateEffectList(value,label);if(issue)throw Error(issue.message);};
 const costs=(value:readonly ProgressionCostDef[],previous?:readonly ProgressionCostDef[])=>{
   if(unchanged(value,previous))return;
   const normalized:CostItem[]=value.map(c=>{
     check(!!c.resource!==!!c.item,'养成消耗必须声明一种资源或物品。');
     return c.item?{type:'item',itemId:c.item,amount:c.amount}:{type:'resource',resourceId:c.resource!,amount:c.amount};
   });const issue=costIssue(normalized);if(issue)throw Error(issue);
 };
 if(table==='characters'&&field==='bond'){
   const bond=value as CharacterBondDef,rows=bond.milestones;
   check(unique(rows.map(r=>r.totalAffection))&&rows.every(r=>integer(r.totalAffection)),'羁绊门槛必须唯一且为非负整数。');
   const oldRows=(before?.bond as CharacterBondDef|undefined)?.milestones??[];
   for(const r of rows)effects(r.effects,'羁绊效果',oldRows.find(old=>old.totalAffection===r.totalAffection)?.effects);
 }else if(table==='characterVariants'&&field==='progression'){
   const p=value as VariantProgressionDef,skills=p.skills??[];
   check(unique(skills.map(s=>s.id))&&skills.every(s=>!!s.id.trim()&&!!s.name.trim()&&integer(s.maxLevel,1)),'技能 ID 必须唯一，名称非空，等级上限为正整数。');
   const previous=before?.progression as VariantProgressionDef|undefined;
   for(const s of skills){const old=previous?.skills?.find(r=>r.id===s.id);if(s.levelCosts)costs(s.levelCosts,old?.levelCosts);if(s.levelEffects)effects(s.levelEffects,'技能成长效果',old?.levelEffects);}
   if(p.gearSlots){const slots=p.gearSlots;check(slots.length===3&&['attack','defense','special'].every(kind=>slots.filter(s=>s.slot===kind).length===1),'必须为三个固定槽各指定一种装备。');
     if(!unchanged(slots,previous?.gearSlots))check(slots.every(s=>!!s.gear&&(!context?.gearKinds||context.gearKinds.get(s.gear)===s.slot)),'装备不存在或槽位不匹配。');}
   if(p.initialTraits&&!unchanged(p.initialTraits,previous?.initialTraits))check(unique(p.initialTraits)&&p.initialTraits.every(id=>context?.traitIds?.has(id)!==false),'初始特性不存在或重复。');
   if(p.favoriteItem!==undefined&&p.favoriteItem!==previous?.favoriteItem)check(!context?.favoriteOwners||context.favoriteOwners.get(p.favoriteItem)===after.id,'爱用品不存在或不属于当前角色。');
   if(p.uniqueWeapon!==undefined&&p.uniqueWeapon!==previous?.uniqueWeapon)check(!context?.weaponOwners||context.weaponOwners.get(p.uniqueWeapon)===after.id,'专武不存在或不属于当前角色。');
 }else if(table==='favoriteItems'&&field==='stages'||table==='uniqueWeapons'&&field==='stars'){
   const rows=value as (FavoriteStageDef|UniqueWeaponStarDef)[];const id=(r:FavoriteStageDef|UniqueWeaponStarDef)=>'tier' in r?r.tier:r.star;
   check(unique(rows.map(id))&&rows.every(r=>integer(id(r))),'阶段/星级身份必须唯一且为非负整数。');
   const previous=(before?.[field]??[]) as (FavoriteStageDef|UniqueWeaponStarDef)[];
   for(const r of rows){const old=previous.find(x=>id(x)===id(r));if(r.cost)costs([r.cost],old?.cost?[old.cost]:undefined);effects(r.effects,'成长效果',old?.effects);if('unlock' in r&&r.unlock!==undefined)check(validCondition(r.unlock),'爱用品解锁条件无效。');}
 }
}
