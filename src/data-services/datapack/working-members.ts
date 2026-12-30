import type { Datapack } from '../contracts/datapack';
import type { CostItem } from '../contracts/cost';
import type { LevelUpgradeDef, SpotDef } from '../contracts/world';
import { parseEntityId } from '../../engine/core/entity-id';
import { checkCurrentDefinitionField, currentContentSchema } from '../authoring/schema/read';
import { validateResourceAmountList, validateEffectList } from '../authoring/content-policy-dsl';
import type { AuthoringValidationContext } from '../authoring/content-policy-types';
import { isWorldCondition } from '../registry/world-reveal-validation';
import { declarationThemeScopeIssues } from '../validation/theme-scopes';
import { type DatapackListField, type DatapackSingletonField } from './fragment-parser';
import { type WorkingDefinitionChange, changeWorkingDefinitions, workingDefinitionFiles } from './working-definitions';
import type { PackWorkingCopies } from './working-copy';
import type { PackWorkingCopy } from './working-copy-contract';
import { readSetting, writeSetting } from './entity-setting-working';

type Copies = Pick<PackWorkingCopies,'get'|'write'|'writeFrom'>;
type Row<T extends DatapackListField> = NonNullable<Datapack[T]> extends readonly (infer V)[] ? V : never;
type Field<V> = Exclude<Extract<keyof V,string>, 'id'|'resourceId'|'extra'>;
type Member<V> = { [K in Field<V>]-?: {kind:'set';field:K;value:NonNullable<V[K]>} | {kind:'clear';field:K} }[Field<V>];
type Address<T extends DatapackListField=DatapackListField> = Pick<WorkingDefinitionChange,'path'|'id'|'pointer'> & {table:T};
export type WorkingMemberAddress<T extends DatapackListField=DatapackListField> = Address<T>;
export interface MemberValidationContext extends AuthoringValidationContext {
  /** Scope comes from the author combination, never installed game state. */
  readonly areaIds?: ReadonlySet<string>;
  readonly spotIds?: ReadonlySet<string>;
  /** Explicit, resolved tag IDs in the current author combination. */
  readonly tags?: ReadonlyMap<string,{readonly parent?:string}>;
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

function validateDomain(table:DatapackListField,field:string,after:Record<string,unknown>,context?:MemberValidationContext) {
  const value=after[field];if(value===undefined)return;
  let issue:string|undefined;
  if(table==='items'){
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

/** Structured command. A write uses the same exact accepted copy and original-field witness. */
export function changeWorkingMember<T extends DatapackListField>(copies:Copies,copy:PackWorkingCopy,address:Address<T>,change:Member<Row<T>>,context?:MemberValidationContext):PackWorkingCopy {
  const row=locate(copies,copy,address);
  const field=change.field as string;
  if(copy.fieldInputs?.some(i=>i.path===address.path&&i.table===address.table&&i.id===address.id&&i.field===field))throw new Error('先处理该字段的待修正输入。');
  const next={...row.value};
  if(change.kind==='clear')delete next[field];
  else {if(change.value===undefined)throw new Error('请使用明确的移除动作。');next[field]=structuredClone(change.value);}
  assertShape(address.table,field,row.value,next,true);
  validateDomain(address.table,field,next,context);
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
