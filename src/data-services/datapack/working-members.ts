import type { Datapack } from '../contracts/datapack';
import type { CostItem } from '../contracts/cost';
import type { LevelUpgradeDef, SpotDef } from '../contracts/world';
import { parseEntityId } from '../../engine/core/entity-id';
import {validateAuthoredThemeMember} from '../validation/theme-member';
import type {ColorGroupDef} from '../contracts/color';
import {validateCharacterGrowthMember,type CharacterGrowthContext} from '../validation/character-growth-member';
import {validateTriggerDefinition} from '../../engine/effect/trigger-system';
import {validateMilestoneListenerEffects} from '../validation/datapack-effect-declarations';
import type {TriggerDef} from '../../engine/types/trigger';
import type {MilestoneListenerDef} from '../contracts/datapack';
import type {CharaProfileDef} from '../contracts/chara-profile';
import {parsePicId} from '../contracts/pic';
import { checkCurrentDefinitionField, currentContentSchema } from '../authoring/schema/read';
import { validateResourceAmountList, validateEffectList } from '../authoring/content-policy-dsl';
import { invalidShopEntryPolicy } from '../validation/shop-entry-policy';
import type { AuthoringValidationContext } from '../authoring/content-policy-types';
import { isWorldCondition, validLegacyRevealTriggers } from '../registry/world-reveal-validation';
import { declarationThemeScopeIssues } from '../validation/theme-scopes';
import { invalidGachaPool } from '../validation/gacha-pool-authoring';
import { validateFieldTrip } from '../validation/field-trip';
import { type DatapackListField, type DatapackSingletonField } from './fragment-parser';
import { type WorkingDefinitionChange, changeWorkingDefinitions, workingDefinitionFiles } from './working-definitions';
import type { PackWorkingCopies } from './working-copy';
import type { PackWorkingCopy } from './working-copy-contract';
import { readSetting, writeSetting } from './entity-setting-working';
import { workingResourceDefinitions,writeResourceDefinition } from './resource-definition-working';
import { characterStoryDirectoryId, isStoryHierarchy, parseCharacterStoryDirectoryId, type StoryDirectoryDef } from '../contracts/story-directory';

type Copies = Pick<PackWorkingCopies,'get'|'write'|'writeFrom'>;
type Row<T extends DatapackListField> = NonNullable<Datapack[T]> extends readonly (infer V)[] ? V : never;
type Field<V> = Exclude<Extract<keyof V,string>, 'id'|'resourceId'|'extra'>;
type Member<V> = { [K in Field<V>]-?: {kind:'set';field:K;value:NonNullable<V[K]>} | {kind:'clear';field:K} }[Field<V>];
type Address<T extends DatapackListField=DatapackListField> = Pick<WorkingDefinitionChange,'path'|'id'|'pointer'> & {table:T};
export type WorkingMemberAddress<T extends DatapackListField=DatapackListField> = Address<T>;
export interface MemberValidationContext extends AuthoringValidationContext,CharacterGrowthContext {
  /** Scope comes from the author combination, never installed game state. */
  readonly areaIds?: ReadonlySet<string>;
  readonly spotIds?: ReadonlySet<string>;
  readonly variantIds?: ReadonlySet<string>;
  readonly fieldTripCharacterIds?:ReadonlySet<string>;
  readonly fieldTripGearIds?:ReadonlySet<string>;
  readonly fieldTripSkillIds?:ReadonlySet<string>;
  readonly pictureIds?: ReadonlySet<string>;
  /** Explicit, resolved tag IDs in the current author combination. */
  readonly tags?: ReadonlyMap<string,{readonly parent?:string}>;
  readonly storyDirectories?: ReadonlyMap<string,Pick<StoryDirectoryDef,'initId'|'parentId'|'hierarchyString'|'characterId'>>;
  readonly initIds?: ReadonlySet<string>;
  readonly characterMods?: ReadonlyMap<string,string>;
  readonly ownerMod?:string;
  readonly passiveStoryIds?:ReadonlySet<string>;
  readonly passivePoolMembers?:ReadonlyMap<string,readonly string[]>;
  readonly colorGroups?:ReadonlyMap<string,ColorGroupDef>;
  readonly themeIds?:ReadonlySet<string>;
  readonly themeEntityKeys?:ReadonlySet<string>;
  readonly storyIds?:ReadonlySet<string>;
  readonly milestoneIds?:ReadonlySet<string>;
  readonly shopEntryIds?:ReadonlyMap<string,ReadonlySet<string>>;
}
const own=(r:object,k:string)=>Object.prototype.hasOwnProperty.call(r,k);
const json=(v:unknown)=>JSON.stringify(v);
const locked = new Set(['id','resourceId','extra','__proto__','prototype','constructor']);

function propertyKnown(root:string, field:string, list:boolean):boolean {
  const schema=currentContentSchema();
  const top=schema.roots[root];
  if (!top || locked.has(field)) return false;
  function contains(index:number, unwrap:boolean):boolean {
    const n=schema.nodes[index];
    if (n.kind==='sum') return n.alternatives.some(i=>contains(i,unwrap));
    if (unwrap) return n.kind==='array' && contains(n.element,false);
    return n.kind==='object' && own(n.fields,field);
  }
  return contains(top.node,list);
}

function assertShape(root:string, field:string, before:Record<string,unknown>, after:Record<string,unknown>, list:boolean) {
  if (!propertyKnown(root,field,list)) throw new Error('当前声明不允许修改字段：'+field);
  const prefix='/'+root+(list?'/0/':'/')+field;
  const previous=checkCurrentDefinitionField(root,list?[before]:before);
  // Existing unrelated diagnostics are not rewritten merely to edit another field.
  // A touched field must be valid, and a change may not introduce new diagnostics.
  const issue=checkCurrentDefinitionField(root,list?[after]:after).find(i=>
    i.pointer===prefix || i.pointer.startsWith(prefix+'/') ||
    !previous.some(p=>p.pointer===i.pointer&&p.code===i.code&&p.message===i.message));
  if(issue)throw new Error(issue.pointer+'：'+issue.message);
}

export function invalidAuthoredSpotPayment(field:'purchaseOptions'|'levelUpgrades',value:unknown,maxLevel?:unknown,context?:MemberValidationContext):string|undefined {
  const condition=(row:{condition?:unknown})=>row.condition!==undefined&&!validConditionGroup(row.condition)?'条件组格式无效。':undefined;
  const payment=(options:SpotDef['purchaseOptions'],allowEmpty:boolean):string|undefined=>{
    if(!Array.isArray(options)||!allowEmpty&&!options.length)return '至少需要一个支付方案。';
    const ids=new Set<string>();
    for(const option of options){
      if(!option||typeof option.id!=='string'||!/^[a-z0-9_-]+$/.test(option.id)||ids.has(option.id))return '支付方案 ID 必须有效且唯一。';
      ids.add(option.id);
      if(!Array.isArray(option.costs))return '费用必须是数组。';
      for(const cost of option.costs){
        if(!cost||cost.type!=='item'&&cost.type!=='resource')return '费用类型不合法。';
        const ref=cost.type==='item'?cost.itemId:cost.resourceId;
        if(!ref || (cost.type==='item'?context?.itemIds:context?.resourceIds)?.has(ref)===false)return '费用资产引用无效：'+ref;
        if(!cost.amount||!['const','value','add','sub','mul','div','min','max','pow','floor','ceil','round','clamp'].includes(cost.amount.type)||
          cost.amount.type==='const'&&(!Number.isFinite(cost.amount.value)||cost.amount.value<0))return '金额必须为非负数值表达式。';
      }
      const issue=condition(option);if(issue)return issue;
    }
  };
  if(field==='purchaseOptions')return payment(value as SpotDef['purchaseOptions'],true);
  if(!Array.isArray(value))return '升级必须为数组。';
  const levels=new Set<number>();
  for(const upgrade of value as LevelUpgradeDef[]){
    if(!upgrade||!Number.isSafeInteger(upgrade.level)||upgrade.level<1||levels.has(upgrade.level)||typeof maxLevel==='number'&&upgrade.level>maxLevel)return '等级必须为不超过上限的唯一正整数。';
    levels.add(upgrade.level);
    const effect=validateEffectList(upgrade.effects,'升级效果');
    const issue=payment(upgrade.paymentOptions,false)??condition(upgrade)??effect?.message;if(issue)return issue;
  }
}



function validConditionGroup(value:unknown):boolean {
  const row=value as {type?:unknown;conditions?:unknown}|undefined;
  return !!row&&['AND','OR'].includes(String(row.type))&&Array.isArray(row.conditions)&&
    (!row.conditions.length||isWorldCondition(value));
}

function validateDirectory(after:Record<string,unknown>,context?:MemberValidationContext):string|undefined {
  const row=after as unknown as StoryDirectoryDef;
  const mod=context?.ownerMod??(row.characterId?context?.characterMods?.get(row.characterId):row.id.split(':')[0]);
  if(context?.initIds?.has(row.initId)===false)return '故事目录 Init 不存在。';
  if(row.hierarchyString!==undefined&&(!isStoryHierarchy(row.hierarchyString)||row.parentId!==undefined||row.characterId!==undefined||row.acceptExternalEntries!==undefined))return '层级路径不可与父目录、角色或外部入口授权并存。';
  if(row.primary!==undefined&&row.hierarchyString===undefined)return '仅层级路径允许主资料。';
  if(row.characterId!==undefined&&(row.id!==characterStoryDirectoryId(row.initId,row.characterId)||row.parentId!==undefined||context?.characterMods&&context.characterMods.get(row.characterId)!==mod))return '角色目录具有固定身份、Init 与 Mod。';
  if(row.characterId===undefined&&row.hierarchyString===undefined&&!row.title?.trim())return '手动目录必须填写标题。';
  const seen=new Set([row.id]);
  let parent=row.parentId;
  while(parent){
    if(seen.has(parent))return '故事目录不能循环引用。';
    seen.add(parent);
    const declared=context?.storyDirectories?.get(parent),auto=parseCharacterStoryDirectoryId(parent);
    if(!declared&&!auto&&context?.storyDirectories)return '父目录不存在。';
    if(declared?.hierarchyString!==undefined)return '层级资料不能作为显式父目录。';
    if((declared?.initId??auto?.initId??row.initId)!==row.initId)return '父级不可跨 Init。';
    const owner=auto?context?.characterMods?.get(auto.characterId):parent.split(':')[0];
    if(owner!==undefined&&mod!==undefined&&owner!==mod)return '父级不可跨 Mod。';
    parent=declared?.parentId;
  }
  for(const [id,child] of context?.storyDirectories??[]){if(id!==row.id&&child.parentId===row.id&&child.initId!==row.initId)return '不能令现有子目录跨 Init。';}
}

function validateDomain(table:DatapackListField,field:string,after:Record<string,unknown>,context?:MemberValidationContext,before?:Record<string,unknown>) {
  validateCharacterGrowthMember(table,field,after,context,costs=>invalidAuthoredSpotPayment('purchaseOptions',[{id:'growth',costs}],undefined,context),value=>validConditionGroup(value)||isWorldCondition(value),before);
  validateAuthoredThemeMember(table,field,after,context?.colorGroups,context?.themeEntityKeys,before,context?.themeIds,context?.pictureIds);
  if(table==='charaProfiles'){
    const p=after as unknown as CharaProfileDef;
    if(!p.names?.length||p.names.some(r=>!r.id.trim()||!r.text.trim())||new Set(p.names.map(r=>r.id)).size!==p.names.length)throw Error('演出名称至少一项，局部 ID 与名称不可为空且 ID 唯一。');
    if(p.activeName!==undefined&&!p.names.some(r=>r.id===p.activeName))throw Error('当前名称不在名称组，先变更当前名称。');
    if(p.avatars.some(r=>!r.id.trim()||!parsePicId(r.pic)||context?.pictureIds?.has(r.pic)===false)||new Set(p.avatars.map(r=>r.id)).size!==p.avatars.length)throw Error('演出头像 ID 必须唯一，且引用有效图片。');
    if(p.activeAvatar!==undefined&&!p.avatars.some(r=>r.id===p.activeAvatar))throw Error('当前头像仍引用该项，先变更当前头像。');
  }
  if(table==='triggerDefs'){
    const t=after as unknown as TriggerDef;validateTriggerDefinition(t);
    if(t.condition!==undefined&&!validConditionGroup(t.condition)&&!isWorldCondition(t.condition))throw Error('触发器条件无效。');
    const effect=validateEffectList(t.effects,'触发器效果');if(effect)throw Error(effect.message);
    const on=t.on;let valid=true;
    if(on.kind==='resource'&&on.resource!==undefined)valid=context?.resourceIds?.has(on.resource)!==false;
    if(on.kind==='spotLevel'&&on.spotId!==undefined)valid=context?.spotIds?.has(on.spotId)!==false;
    if(on.kind==='item'&&on.itemId!==undefined)valid=context?.itemIds?.has(on.itemId)!==false;
    if(on.kind==='story'&&on.storyId!==undefined)valid=context?.storyIds?.has(on.storyId)!==false;
    if(on.kind==='init'&&on.initId!==undefined)valid=context?.initIds?.has(on.initId)!==false;
    if(on.kind==='area'&&on.areaId!==undefined)valid=context?.areaIds?.has(on.areaId)!==false;
    if((on.kind==='character'||on.kind==='cultivated')&&on.variantId!==undefined)valid=context?.variantIds?.has(on.variantId)!==false;
    if(on.kind==='shop'&&on.shopId!==undefined)valid=context?.shopIds?.has(on.shopId)!==false&&(on.entryId===undefined||context?.shopEntryIds?.get(on.shopId)?.has(on.entryId)!==false);
    if(!valid)throw Error('事件目标不能在作者来源下唯一定位。');
  }
  if(table==='milestoneListeners'){
    const l=after as unknown as MilestoneListenerDef;
    if(context?.milestoneIds?.has(l.milestoneId)===false||context?.areaIds?.has(l.areaId)===false)throw Error('里程碑或区域引用无效。');
    validateMilestoneListenerEffects(l);const effect=validateEffectList(l.then,'监听效果');if(effect)throw Error(effect.message);
  }
  if(table==='gachaPools'){
    const invalid=invalidGachaPool(after as unknown as import('../contracts/gacha-pool').GachaPoolDef,field,context);
    if(invalid)throw Error(field+'：'+invalid);
  }
  if(table==='maps'){
    if(field==='name'&&!String(after.name??'').trim())throw Error('地图名称不能为空。');
    if(field==='resumeVersion'&&(!Number.isSafeInteger(after.resumeVersion)||Number(after.resumeVersion)<1))throw Error('恢复版本必须是正整数。');
    if(field==='entryInfo'){
      const info=after.entryInfo as import('../contracts/field-trip').FieldTripMapDef['entryInfo'];
      const previous=(before?.entryInfo as import('../contracts/field-trip').FieldTripMapDef['entryInfo'])?.coverPicId;
      if(info?.coverPicId&&info.coverPicId!==previous&&context?.pictureIds?.has(info.coverPicId)===false)throw Error('地图封面引用无效。');
      if(info?.description!==undefined&&!info.description.trim())throw Error('入口说明不能为空白。');
      if(info?.tips&&(info.tips.some(t=>!t.trim())||new Set(info.tips).size!==info.tips.length))throw Error('入口提示不能为空白或重复。');
    }
    if(field==='fieldTrip'){
      const prior=before?.fieldTrip as import('../contracts/field-trip').FieldTripDef|undefined;
      const next=after.fieldTrip as import('../contracts/field-trip').FieldTripDef;
      const retained=(key:'characterIds'|'gearIds'|'skillIds')=>new Set(prior?.cards.flatMap(c=>c[key]??[])??[]);
      validateFieldTrip(next,'玩法结构',context?.fieldTripCharacterIds??retained('characterIds'),context?.fieldTripGearIds??retained('gearIds'),context?.fieldTripSkillIds??retained('skillIds'));
      if(context?.pictureIds){
        const pictures=(trip:import('../contracts/field-trip').FieldTripDef|undefined)=>new Set([...(trip?.cards.flatMap(c=>c.art?.centerPicId?[c.art.centerPicId]:[])??[]),...(trip?.items?.flatMap(i=>i.iconPicId?[i.iconPicId]:[])??[]),...(trip?.locations.flatMap(l=>l.scenes.flatMap(s=>s.units.flatMap(u=>u.portraitPicId?[u.portraitPicId]:[])))??[])]);
        const previous=pictures(prior);for(const pic of pictures(next))if(!previous.has(pic)&&!context.pictureIds.has(pic))throw Error('玩法图片引用无效：'+pic);
      }
    }
  }
  // A section is a local ID, not an independent definition. Its deletion must
  // prove no retained product refers to it, even when clearing the optional list.
  if(table==='shops'&&(field==='sections'||field==='entries')){
    const sections=(after.sections??[]) as import('../contracts/shop').ShopSectionDef[];
    const entries=(after.entries??[]) as import('../contracts/shop').ShopEntryDef[];
    if(sections.some(s=>!s.id.trim()||!s.name.trim())||new Set(sections.map(s=>s.id)).size!==sections.length)throw Error('商品分区 ID 和名称必须非空，ID 不可重复。');
    if(entries.some(e=>e.sectionId&&!sections.some(s=>s.id===e.sectionId)))throw Error('仍有商品引用该分区。');
    if(sections.some(s=>s.condition!==undefined&&!validConditionGroup(s.condition)))throw Error('商品分区条件组无效。');
    if(new Set(entries.map(e=>e.id)).size!==entries.length||entries.some(e=>!e.id.trim()||!e.name.trim()))throw Error('商品 ID 与名称不可为空，ID 不可重复。');
    for(const e of entries){
      if(e.condition!==undefined&&!validConditionGroup(e.condition))throw Error('商品条件组无效。');
      if(e.revealTriggers!==undefined&&!validLegacyRevealTriggers(e.revealTriggers))throw Error('商品揭示规则无效。');
      if(e.offer.type==='item'){
        if(!Number.isSafeInteger(e.offer.amount)||e.offer.amount<1||!e.offer.itemId||context?.itemIds?.has(e.offer.itemId)===false)throw Error('商品提供的物品或数量无效。');
      }else if(e.offer.type==='resource'){
        const issue=invalidAuthoredSpotPayment('purchaseOptions',[{id:'offer',costs:[e.offer]}],undefined,context);if(issue)throw Error(issue);
      }
      const issue=invalidAuthoredSpotPayment('purchaseOptions',[{id:'price',costs:e.price.unitCosts}],undefined,context);if(issue)throw Error(issue);
      if(e.stock?.type==='limited'&&(!Number.isSafeInteger(e.stock.max)||e.stock.max<1))throw Error('限量库存必须是正整数。');
      const policyIssue=invalidShopEntryPolicy(e,context);if(policyIssue)throw Error(policyIssue);
    }
  }
  if(table==='storyDirectories'&&['parentId','initId','hierarchyString','characterId','primary','title','acceptExternalEntries'].includes(field)){
    const issue=validateDirectory(after,context);if(issue)throw new Error(field+'：'+issue);
  }
  const value=after[field];if(value===undefined)return;
  let issue:string|undefined;
  if(table==='items'){
    if(field==='revealTriggers'&&!validLegacyRevealTriggers(value))issue='物品揭示规则无效。';
    if(field==='sellPrice')issue=validateResourceAmountList([value],field,context)?.message;
    if(field==='useCondition'&&!validConditionGroup(value))issue='使用条件必须为合法条件组。';
    if(field==='maxStack'&&(!Number.isSafeInteger(value)||Number(value)<1))issue='最大堆叠必须为正整数。';
  }
  if(table==='spots'&&(field==='purchaseOptions'||field==='levelUpgrades'||field==='maxLevel')){
    if(field==='maxLevel'&&(!Number.isSafeInteger(value)||Number(value)<1))issue='等级上限必须为正整数。';
    else if(field==='purchaseOptions')issue=invalidAuthoredSpotPayment(field,value,after.maxLevel,context);
    else issue=invalidAuthoredSpotPayment('levelUpgrades',after.levelUpgrades??[],after.maxLevel,context);
  }
  if(table==='enhancements'&&field==='attachment'){
    const a=value as import('../contracts/enhancement').EnhancementAttachment;
    if(a.kind==='area'&&(parseEntityId(a.areaId)?.type!=='area'||context?.areaIds?.has(a.areaId)===false))issue='区域引用无效。';
    if(a.kind==='spot'&&(parseEntityId(a.spotId)?.type!=='spot'||context?.spotIds?.has(a.spotId)===false))issue='设施引用无效。';
  }
  if(table==='tags'&&field==='parent'){
    if(typeof value!=='string'||!value.trim())issue='请选择有效父标签。';
    else {
      const seen=new Set([after.id]);
      let parent:string|undefined=value;
      while(parent!==undefined){
        if(seen.has(parent)){issue='标签不能形成父级循环。';break;}
        seen.add(parent);
        if(!context?.tags)break;
        const target=context.tags.get(parent);
        if(!target){issue='父标签不存在：'+parent;break;}
        parent=target.parent;
      }
    }
  }
  if(table==='funcletDefs'&&field==='params'){
    const params=value as {name:string}[];
    if(params.some(p=>!p.name.trim())||new Set(params.map(p=>p.name)).size!==params.length)issue='参数名称必须非空且唯一。';
  }
  if(table==='milestones'&&field==='condition'&&!validConditionGroup(value)&&!isWorldCondition(value))issue='里程碑条件格式无效。';
  if(table==='traits'&&(field==='learnCondition'||field==='abandonCondition')&&!validConditionGroup(value)&&!isWorldCondition(value))issue='特性条件格式无效。';
  if(['shops','dropTables','passivePools'].includes(table)&&field==='condition'&&!validConditionGroup(value))issue='条件组格式无效。';
  if(table==='gears'&&field==='tiers'){
    const tiers=value as import('../contracts/character-progression-def').GearTierDef[];
    const integer=(v:number)=>Number.isSafeInteger(v)&&v>=0;
    if(new Set(tiers.map(t=>t.tier)).size!==tiers.length||tiers.some(t=>!integer(t.tier)||t.tier<1||!integer(t.levelCap)||t.levelCap<1||!integer(t.expPerLevel)||t.baseLevel!==undefined&&(!integer(t.baseLevel)||t.baseLevel>t.levelCap)))issue='装备层级必须唯一且为正整数，等级上限为正整数，经验必须是非负整数。';
    else if(tiers.some(t=>t.upgradeCost?.some(c=>!integer(c.amount)||context?.itemIds?.has(c.itemId)===false)))issue='装备升级费用有无效物品或数量。';
    else for(const tier of tiers){const effect=validateEffectList(tier.baseEffects??[],'装备基础效果')??validateEffectList(tier.perLevelEffects??[],'装备每级效果');if(effect){issue=effect.message;break;}}
  }
  if(table==='characterVariants'&&field==='affectionLevelCapByStar'&&(!Array.isArray(value)||value.some(n=>!Number.isSafeInteger(n)||n<0)))issue='好感星级上限须为非负整数。';
  if((table==='favoriteItems'&&field==='stages')||(table==='uniqueWeapons'&&field==='stars')){
    const list=value as Record<string,unknown>[],ids=list.map(r=>r[table==='favoriteItems'?'tier':'star']);
    if(new Set(ids).size!==ids.length||ids.some(n=>!Number.isSafeInteger(n)||Number(n)<0))issue='成长阶段身份必须唯一且为非负整数。';
  }
  if(table==='dropTables'){
    const count=(n:number)=>Number.isSafeInteger(n)&&n>=0;
    if(field==='maxRolls'&&!count(Number(value)))issue='最大抽取次数必须是非负整数。';
    if(field==='entries'&&(value as import('../contracts/drop-table').DropTableEntry[]).some(r=>!count(r.min)||!count(r.max)||r.min>r.max||!Number.isFinite(r.weight)||r.weight<0||!r.itemId||context?.itemIds?.has(r.itemId)===false||r.condition!==undefined&&!validConditionGroup(r.condition)))issue='随机掉落的数量、权重、物品或条件无效。';
    if(field==='guaranteed'&&(value as {itemId:string;count:number}[]).some(r=>!count(r.count)||!r.itemId||context?.itemIds?.has(r.itemId)===false))issue='必定掉落的数量或物品无效。';
  }
  if(table==='passivePools'){
    if(field==='owner'&&(typeof value!=='string'||!value||context?.variantIds?.has(value)===false))issue='被动池所属角色变体不存在。';
    const ticks=(n:number)=>Number.isSafeInteger(n)&&n>=0;
    if(field==='cooldownFrames'&&!ticks(Number(value)))issue='冷却帧必须为非负整数。';
    if(field==='children'){
      const list=value as import('../contracts/passive-pool').PassivePoolChild[];
      if(new Set(list.map(r=>r.id)).size!==list.length||list.some(r=>!r.id||r.id===after.id||context?.passiveStoryIds?.has(r.id)===false&&!context?.passivePoolMembers?.has(r.id)||r.weight!==undefined&&(!Number.isFinite(r.weight)||r.weight<0)||r.cooldownFrames!==undefined&&!ticks(r.cooldownFrames)))issue='池成员重复、引用无效或权重/冷却不合法。';
      else if(context?.passivePoolMembers){
        const owner=String(after.id),graph=context.passivePoolMembers;
        const reachesOwner=(id:string,seen:Set<string>):boolean=>id===owner||(!seen.has(id)&&(seen.add(id),(graph.get(id)??[]).some(x=>reachesOwner(x,seen))));
        if(list.some(r=>reachesOwner(r.id,new Set())))issue='被动池不能循环引用。';
      }
    }
  }
  if((table==='inits'||table==='areas')&&field==='enterEffects'){
    for(const entry of value as import('../contracts/world').EntryEffectDef[]){
      if(entry.condition!==undefined&&!validConditionGroup(entry.condition)){issue='进入效果条件组无效。';break;}
      const effect=validateEffectList(entry.effects,'进入效果');if(effect){issue=effect.message;break;}
    }
  }
  if((table==='inits'||table==='spots')&&field==='triggers'){
    const triggers=value as import('../../engine/types/trigger').TriggerDef[];
    if(triggers.some(t=>!t.id.trim())||new Set(triggers.map(t=>t.id)).size!==triggers.length)issue='触发器局部 ID 必须非空且唯一。';
    else for(const t of triggers){
      if(t.condition!==undefined&&!validConditionGroup(t.condition)&&!isWorldCondition(t.condition)){issue='触发器条件无效。';break;}
      const effect=validateEffectList(t.effects,'触发器效果');if(effect){issue=effect.message;break;}
    }
  }
  if(table==='cultivateCurves'){
    // A table may deliberately stop before its cap: the runtime then blocks that
    // progression step. Extra rows remain authored and are not truncated.
    if(field==='maxLevel'&&(!Number.isSafeInteger(value)||Number(value)<1))issue='等级上限必须是正整数。';
    if(field==='starMax'&&(!Number.isSafeInteger(value)||Number(value)<0))issue='星级上限必须是非负整数。';
    if(field==='expTable'&&(!Array.isArray(value)||value.some(n=>typeof n!=='number'||!Number.isFinite(n)||n<0)))issue='升级经验必须是有限非负数。';
    if(field==='starCost'&&(!Array.isArray(value)||value.some(n=>!Number.isSafeInteger(n)||Number(n)<0)))issue='突破碎片必须是非负安全整数。';
  }
  const themeIssue=declarationThemeScopeIssues(table,after).find(i=>i.path.split('/').includes(field));
  if(issue||themeIssue)throw new Error(field+'：'+(issue??themeIssue?.code));
}

function locate<T extends DatapackListField>(copies:Copies,copy:PackWorkingCopy,address:Address<T>) {
  if(copies.get(copy.recordId)!==copy)throw new Error('工作修订已变化，请重新打开。');
  const matches=workingDefinitionFiles(copy,[address.table]).flatMap(f=>f.rows.filter(r=>r.table===address.table&&r.id===address.id).map(r=>({...r,path:f.path})));
  const row=matches[0];
  if(matches.length!==1||row.path!==address.path||address.pointer!==undefined&&row.pointer!==address.pointer)throw new Error('无法唯一定位声明。');
  return row;
}

/** Both declaration kinds share member intent, validation and recovery protection.
 * Their physical lookup and write contracts remain distinct. */
function changedMember(copy:PackWorkingCopy,address:Address,before:Record<string,unknown>,change:{kind:'clear';field:string}|{kind:'set';field:string;value:unknown},context?:MemberValidationContext) {
  const field=change.field;
  if(copy.fieldInputs?.some(i=>i.path===address.path&&i.table===address.table&&i.id===address.id&&i.field===field))throw new Error('先处理该字段的待修正输入。');
  const next={...before};
  if(change.kind==='clear')delete next[field];
  else {if(change.value===undefined)throw new Error('请使用明确的移除动作。');next[field]=structuredClone(change.value);}
  assertShape(address.table,field,before,next,true);
  validateDomain(address.table,field,next,context,before);
  return next;
}

/** Structured command. A write uses the same exact accepted copy and original-field witness. */
export function changeWorkingMember<T extends DatapackListField>(copies:Copies,copy:PackWorkingCopy,address:Address<T>,change:Member<Row<T>>,context?:MemberValidationContext):PackWorkingCopy {
  const row=locate(copies,copy,address);
  const field=change.field as string;
  const next=changedMember(copy,address,row.value,change,context);
  if(json(row.value[field])===json(next[field]))return copy;
  return changeWorkingDefinitions(copies,copy.recordId,copy.revision,[{...address,pointer:row.pointer,kind:'field',field,raw:json(next[field])??'null',unset:change.kind==='clear',expected:{original:json(row.value[field])}}],undefined,copy);
}

export type CollectionChange<V=unknown> =
  | {kind:'insert';index:number;value:V}
  | {kind:'remove';index:number;expected:V}
  | {kind:'replace';index:number;expected:V;value:V}
  | {kind:'move';index:number;expected:V;to:number};
type CollectionField<V>={ [K in Field<V>]-?: NonNullable<V[K]> extends readonly unknown[] ? K : never }[Field<V>];
type Element<V> = NonNullable<V> extends readonly (infer E)[]?E:never;
function changedCollection(input:unknown,change:CollectionChange):unknown[]{
  if(input!==undefined&&!Array.isArray(input))throw new Error('当前字段不是集合。');
  const list=structuredClone((input??[]) as unknown[]);
  const i=change.index;
  if(!Number.isSafeInteger(i)||i<0||i>(change.kind==='insert'?list.length:list.length-1))throw new Error('集合位置已失效。');
  if(change.kind==='insert')list.splice(i,0,change.value);
  else{
    if(json(list[i])!==json(change.expected))throw new Error('集合项已变化，请重新选择。');
    if(change.kind==='remove')list.splice(i,1);
    if(change.kind==='replace')list[i]=change.value;
    if(change.kind==='move'){
      if(!Number.isSafeInteger(change.to)||change.to<0||change.to>=list.length)throw new Error('目标位置无效。');
      list.splice(change.to,0,...list.splice(i,1));
    }
  }
  return list;
}
export function changeWorkingCollectionMember<T extends DatapackListField,K extends CollectionField<Row<T>>>(copies:Copies,copy:PackWorkingCopy,address:Address<T>,field:K,change:CollectionChange<Element<Row<T>[K]>>,context?:MemberValidationContext) {
  const row=locate(copies,copy,address);
  return changeWorkingMember(copies,copy,address,{kind:'set',field,value:changedCollection(row.value[field],change)} as unknown as Member<Row<T>>,context);
}
/** A payment target has a stable level and option ID. Asset row identity additionally uses a witness. */
export function changeSpotUpgradeCost(copies:Copies,copy:PackWorkingCopy,address:Address<'spots'>,level:number,optionId:string,change:CollectionChange<CostItem>,context?:MemberValidationContext) {
  const row=locate(copies,copy,address);
  const upgrades=structuredClone(row.value.levelUpgrades??[]) as LevelUpgradeDef[];
  const targets=upgrades.filter(u=>u.level===level);
  const options=targets.length===1?targets[0].paymentOptions.filter(p=>p.id===optionId):[];
  if(options.length!==1)throw new Error('升级或支付方案已变化。');
  options[0].costs=changedCollection(options[0].costs,change) as CostItem[];
  return changeWorkingMember(copies,copy,address,{field:'levelUpgrades',kind:'set',value:upgrades},context);
}

/** Resource definitions have resourceId identity, not an artificial id. */
export function changeWorkingResourceMember(copies:Copies,copy:PackWorkingCopy,address:Address<'resourceDefinitions'>,change:Member<Row<'resourceDefinitions'>>,context?:MemberValidationContext) {
  if(copies.get(copy.recordId)!==copy)throw new Error('工作修订已变化，请重新打开。');
  const matches=workingResourceDefinitions(copy,address.id),match=matches[0];
  if(matches.length!==1||match.path!==address.path||address.pointer!==undefined&&address.pointer!=='/resourceDefinitions/'+match.i)throw new Error('无法唯一定位资源定义。');
  const field=change.field as string;
  const next=changedMember(copy,address,match.row,change,context);
  if(json(match.row[field])===json(next[field]))return copy;
  return writeResourceDefinition(copies,copy,next,{path:match.path,value:match.row});
}

export function changeSettingMember<T extends DatapackSingletonField>(copies:Copies,copy:PackWorkingCopy,key:T,change:Member<NonNullable<Datapack[T]>>,context?:MemberValidationContext) {
  if(copies.get(copy.recordId)!==copy)throw new Error('配置修订已变化。');
  const current=readSetting(copy,key),before=(current.value??{}) as Record<string,unknown>,next={...before};
  const field=change.field as string;
  if(change.kind==='set'){if(change.value===undefined)throw new Error('请使用明确的移除动作。');next[field]=structuredClone(change.value);}
  else delete next[field];
  assertShape(key,field,before,next,false);
  const value=next[field];
  if(key==='affectionConfig'&&value!==undefined){
    if(['maxLevel','expBeyond'].includes(field)&&(!Number.isSafeInteger(value)||Number(value)<0))throw new Error('等级和溢出需求须为非负整数。');
    if(['expCurve','defaultLevelCapByStar'].includes(field)&&(!Array.isArray(value)||value.some(v=>!Number.isFinite(v)||v<=0)))throw new Error('经验阶梯和星级上限须为正数。');
  }
  if(key==='gearConfig'&&value!==undefined){
    const list=field==='expItems'?value:[value];
    if(!Array.isArray(list)||list.some(r=>!r||typeof r.itemId!=='string'||parseEntityId(r.itemId)?.type!=='item'||context?.itemIds?.has(r.itemId)===false||
      (field==='expItems'?typeof r.exp!=='number'||!Number.isFinite(r.exp)||r.exp<=0:!Number.isSafeInteger(r.amount)||r.amount<0)))throw new Error('装备配置的物品引用或数量无效。');
  }
  if(current.value===undefined){const issue=checkCurrentDefinitionField(key,next)[0];if(issue)throw new Error(issue.message);}
  if(json(before)===json(next))return copy;
  return writeSetting(copies,copy.recordId,key,current.path,current.value,json(next)!);
}
