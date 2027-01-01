import {openAuthorResourceIdentityDialog} from './pic-identity';
import { neoPlayFields } from './neo-play-fields';
import {authorDocumentReadContext,hasHistoricalAuthorReference,authorReferenceCandidates} from './author-semantic-reference';
import type { UIContext } from '../runtime/context';
import { neoAction,neoLine,neoSelectControl,neoTextControl,neoValue } from '../components/shared/neo-controls';
import { neoDocumentSource } from '../components/shared/neo-document-identity';
import {referenceTables} from '../components/shared/navi-entity-presentation';
import { renderConditionField,openConditionDialog,openReadonlyCondition } from '../components/shared/conditions/dialog';
import { renderNavi,bindNavi,type NaviProvider,type NaviItem } from '../components/shared/navi';
import { neoDocumentColumns } from './neo-document-columns';
import { createEditorWorkspaceColumn } from './editor-workspace-frame';
import { renderNeoAuthorRelations } from './neo-author-relations';
import {entityDocumentSource,entityInputConflict,resolveEntityDocument,setEntityInput,type EntityRow,type EntityDraft,type NeoScalarInput} from './entity-document';
import type { EntityWorkbenchActions } from './entity-sources';
import type { AuthorFileView } from './author-view-contracts';
import { entityRoute } from './entity-routes';
import { bindUnifiedAffectorEditor,renderUnifiedAffectorEditor } from './unified-affector-editor';
import type { DatapackListField } from '../../data-services/datapack/fragment-parser';
import { changeWorkingMember,changeWorkingResourceMember,type MemberValidationContext } from '../../data-services/datapack/working-members';
import type { PackWorkingCopy } from '../../data-services/datapack/working-copy';
import {neoCharacterGrowthFields} from './neo-character-growth-fields';
import {renderNeoFuncletExpression,openNeoValueExpression} from './neo-value-expression';
import {neoEntityPresentation} from './neo-entity-presentation';
import type { ValueExpression } from '../../engine/types/expression';
import type { StoryDirectoryDef } from '../../data-services/contracts/story-directory';
import type { ConditionPurpose } from '../components/shared/conditions/policy';
import {openWorkingListDialog,renderWorkingListButton} from './working-list-controls';
import {neoWorldAmountRows} from './neo-world-service-rows';
import type {CostItem} from '../../data-services/contracts/cost';
import type {ShopEntryDef,ShopOffer,ShopStock} from '../../data-services/contracts/shop';
import {changedShopPurchase,renderNeoShopPolicy} from './neo-shop-policy';
import {authorThemeValidationContext,neoThemeFields} from './neo-theme-fields';
import {editWorkingRevealControl,renderWorkingRevealList} from '../runtime-editor/working-world-reveal';
import {renderNeoCultivateCurve,bindNeoCultivateCurve} from './neo-cultivate-curve';
import type {ColorGroupDef} from '../../data-services/contracts/color';
import {triggerEventLabels,triggerEventReferences} from '../components/shared/trigger-event-fields';
import type {TriggerEventDef} from '../../engine/types/trigger';
import {workingCopyLease} from './neo-working-copy-lease';
import {entityKeyOf} from '../../arona-clicker/contracts/progression/color-query';
import {hasNeoSpecialized,neoSpecializedEntityColumns} from './neo-specialized-entity-pages';

type Field={key:string;label:string;kind:'text'|'long'|'number'|'boolean'|'choice'|'reference';optional?:boolean;options?:readonly [string,string][];table?:DatapackListField};
const field=(key:string,label:string,kind:Field['kind']='text',optional=false):Field=>({key,label,kind,optional});
const reference=(key:string,label:string,table:DatapackListField,optional=false):Field=>({...field(key,label,'reference',optional),table});
const choices=(key:string,label:string,options:readonly [string,string][]):Field=>({...field(key,label,'choice'),options});
const basic=[field('name','名称'),field('description','说明','long',true)];
const specs:Partial<Record<DatapackListField,readonly Field[]>>={
  items:[field('name','名称'),field('description','说明','long'),choices('type','种类',[['consumable','消耗品'],['material','材料'],['key','关键物品']]),choices('rarity','稀有度',[['common','普通'],['rare','稀有'],['epic','史诗'],['legendary','传说']]),field('maxStack','最大堆叠','number'),reference('iconPicId','图标','pics',true),field('icon','备用图标','text',true)],
  tags:[...basic,reference('parent','上级标签','tags',true)],
  npcs:[field('name','名称'),reference('avatar','头像','pics',true)],
  characters:[field('name','名称'),field('description','说明','long'),field('displayName','展示名'),field('school','学校'),field('rarity','稀有度')],
  characterVariants:[field('name','名称'),field('description','说明','long'),field('displayName','展示名'),field('school','学校'),field('rarity','稀有度'),reference('proto','角色原型','characters'),reference('avatar','头像','pics',true),reference('curve','培养曲线','cultivateCurves',true),reference('colorGroupId','色组','colorGroups',true),reference('themeId','主题','themes',true),field('isDefault','默认变体','boolean',true)],
  achievements:[field('title','标题'),field('clue','线索','long'),field('rewardDescription','奖励说明','long'),reference('listenerId','监听','milestoneListeners')],
  milestones:[],
  funcletDefs:[field('description','说明','long')],
  gears:[...basic,choices('slot','槽位',[['attack','攻击'],['defense','防御'],['special','特殊']]),reference('iconPicId','图标','pics',true)],
  favoriteItems:[...basic,reference('owner','所属角色变体','characterVariants')],
  uniqueWeapons:[...basic,reference('owner','所属角色变体','characterVariants')],
  traits:basic,
  shops:[...basic,reference('themeId','主题','themes',true)],
  dropTables:[field('maxRolls','最大抽取次数','number')],
  passivePools:[field('name','名称','text',true),reference('owner','所属角色变体','characterVariants',true),field('cooldownFrames','冷却帧','number',true)],
  themeDesigns:[...basic],
  themes:[reference('baseThemeId','基础主题','themes',true),reference('colorId','派生配色','colorGroups',true)],
  views:[field('name','名称')],
  colorGroups:[...basic,choices('compositionType','组合方式',[['solid','纯色'],['gradient','渐变'],['duotone','双色'],['pie','扇形'],['radial','辐射']]),field('systemColorLayerIgnored','忽略系统色层','boolean',true)],
  colorEquipments:[...basic,reference('colorGroupId','色组','colorGroups'),reference('themeId','主题','themes',true),{...choices('category','类别',[['','未声明'],['common','普通'],['rare','稀有'],['epic','史诗']]),optional:true}],
  cultivateCurves:[],
  triggerDefs:[field('once','只触发一次','boolean',true)],
  milestoneListeners:[reference('milestoneId','里程碑','milestones'),reference('areaId','所属区域','areas')],
  charaProfiles:[],
  resourceDefinitions:[field('label','名称'),field('detailLabel','详情标签','text',true),field('order','顺序','number',true),
    {...choices('wallet','钱包归属',[['','未声明'],['Global','档案共享'],['InitRun','当前世界轮次']]),optional:true},
    {...choices('showWhen','显示条件',[['','未声明'],['always','常显'],['hasAmount','持有时显示']]),optional:true}],
  storyDirectories:[field('title','标题','text',true),field('description','说明','long',true),reference('initId','所属 Init','inits'),
    reference('parentId','上级目录','storyDirectories',true),field('hierarchyString','层级路径','text',true),
    {...choices('primary','表现方式',[['','未声明'],['design','采用设计'],['path','沿用路径']]),optional:true},
    reference('themeDesignId','主题设计','themeDesigns',true),reference('characterId','角色','characters',true),reference('coverPicId','封面','pics',true),
    field('public','公开显示','boolean',true),field('acceptExternalEntries','接受外包条目','boolean',true),field('order','排序','number',true)],
};
// A declaration is registered only when the actual page supports its current
// workflow; a scalar-only outline never counts as a completed specialized page.
export const hasNeoEntityPage=(table:DatapackListField)=>!!specs[table]||hasNeoSpecialized(table);
const pageMemory=new WeakMap<EntityDraft,'basic'|'behavior'>();

interface Ports {
  ctrl:EntityWorkbenchActions;row:EntityRow;draft:EntityDraft;view?:AuthorFileView;
  editable:boolean;canWrite():boolean;observe(signal:AbortSignal):void;refresh():void;
  accept(copy:PackWorkingCopy):void;save():void;status:string;
  commitEffects(fields:Readonly<Record<string,string>>):string|undefined;
}

function neoEntityRowsFor(ctrl:EntityWorkbenchActions,row:EntityRow,table:DatapackListField){return authorReferenceCandidates(ctrl.index(),row.record,[table]);}
function neoEntityValidationContext(ctrl:EntityWorkbenchActions,row:EntityRow):MemberValidationContext{const index=ctrl.index(),rowsFor=(table:DatapackListField)=>neoEntityRowsFor(ctrl,row,table);return ({
    gearKinds:index?new Map(rowsFor('gears').flatMap(r=>{const found=index.resolveReference(row.record,['gears'],r.value);return found.kind==='unique'?[[r.value,String((found.row.declaration.record.value as {slot:string}).slot)] as const]:[];})):undefined,
    traitIds:index?new Set(rowsFor('traits').map(r=>r.value)):undefined,
    favoriteOwners:index?new Map(rowsFor('favoriteItems').flatMap(r=>{const found=index.resolveReference(row.record,['favoriteItems'],r.value);return found.kind==='unique'?[[r.value,String((found.row.declaration.record.value as {owner:string}).owner)] as const]:[];})):undefined,
    weaponOwners:index?new Map(rowsFor('uniqueWeapons').flatMap(r=>{const found=index.resolveReference(row.record,['uniqueWeapons'],r.value);return found.kind==='unique'?[[r.value,String((found.row.declaration.record.value as {owner:string}).owner)] as const]:[];})):undefined,
    usedSkillIds:index?new Set(index.candidates('maps').flatMap(r=>((r.declaration.record.value as {fieldTrip?:{cards?:{skillIds?:string[]}[]}}).fieldTrip?.cards??[]).flatMap(c=>c.skillIds??[]))):undefined,
    progressionOwners:index?(()=>{const owners=new Map<string,string[]>();for(const declaration of index.candidates('characterVariants')){const variant=declaration.declaration.record.value as {id:string;progression?:{favoriteItem?:string;uniqueWeapon?:string}};for(const id of [variant.progression?.favoriteItem,variant.progression?.uniqueWeapon])if(id)owners.set(id,[...(owners.get(id)??[]),variant.id]);}return owners;})():undefined,
    resourceIds:new Set(rowsFor('resourceDefinitions').map(r=>r.value)),
    itemIds:new Set(rowsFor('items').map(r=>r.value)),
    areaIds:new Set(rowsFor('areas').map(r=>r.value)),spotIds:new Set(rowsFor('spots').map(r=>r.value)),
    variantIds:new Set(rowsFor('characterVariants').map(r=>r.value)),storyIds:new Set(rowsFor('stories').map(r=>r.value)),
    milestoneIds:new Set(rowsFor('milestones').map(r=>r.value)),shopIds:new Set(rowsFor('shops').map(r=>r.value)),
    shopEntryIds:new Map((index?.candidates('shops')??[]).flatMap(r=>{const id=r.declaration.key;if(!id)return [];const found=index?.resolveReference(row.record,['shops'],id);return found?.kind==='unique'&&found.row.declaration===r.declaration?[[id,new Set(((r.declaration.record.value as {entries?:{id:string}[]}).entries??[]).map(x=>x.id))] as const]:[];})),
    ...authorThemeValidationContext(index,row.record),
    themeEntityKeys:new Set((['area','variant','init','enhancement'] as const).flatMap(kind=>rowsFor(({area:'areas',variant:'characterVariants',init:'inits',enhancement:'enhancements'} as const)[kind]).map(r=>entityKeyOf(kind,r.value)))),
    passiveStoryIds:new Set(rowsFor('passiveStories').map(r=>r.value)),
    passivePoolMembers:new Map((index?.candidates('passivePools')??[]).flatMap(r=>{
      const id=r.declaration.key;if(!id)return [];
      const found=index?.resolveReference(row.record,['passivePools'],id);
      if(found?.kind!=='unique'||found.row.declaration!==r.declaration)return [];
      return [[id,((r.declaration.record.value as {children?:{id:string}[]}).children??[]).map(x=>x.id)] as const];
    })),
    initIds:new Set(rowsFor('inits').map(r=>r.value)),
    characterMods:new Map(rowsFor('characters').map(r=>[r.value,r.value.split(':')[0]!])),
    ownerMod:row.key.split(':')[0],
    storyDirectories:new Map((index?.candidates('storyDirectories')??[]).flatMap(r=>{
      const id=r.declaration.key;if(!id)return [];
      const found=index?.resolveReference(row.record,['storyDirectories'],id);
      if(found?.kind!=='unique'||found.row.declaration!==r.declaration)return [];
      return [[id,r.declaration.record.value as StoryDirectoryDef] as const];
    })),
    tags:new Map((index?.candidates('tags')??[]).flatMap(r=>{
      const id=r.declaration.key;if(!id)return [];
      const found=index?.resolveReference(row.record,['tags'],id);
      if(found?.kind!=='unique'||found.row.declaration!==r.declaration)return [];
      const value=r.declaration.record.value as {parent?:string};return [[id,{parent:value.parent}] as const];
    }))
  });}
const scalarValue=(input:NeoScalarInput,text:string):unknown=>text===''&&input.optional?undefined:input.kind==='number'?(text.trim()===''?NaN:Number(text)):text;
const scalarKind=(f:Field):NeoScalarInput|undefined=>f.kind==='number'||f.kind==='text'||f.kind==='long'?{kind:f.kind,optional:!!f.optional}:undefined;
function writeNeoMember(ctrl:EntityWorkbenchActions,row:EntityRow,copy:PackWorkingCopy,key:string,value:unknown){
  const writes=ctrl.runtime?.workingCopies;if(!writes||!row.path||writes.get(row.record)!==copy||row.revision!==copy.revision)throw Error('来源或修订已变化。');
  const member=value===undefined?{kind:'clear',field:key}:{kind:'set',field:key,value};
  return row.table==='resourceDefinitions'?changeWorkingResourceMember(writes,copy,{table:'resourceDefinitions',id:row.key,path:row.path},member as never,neoEntityValidationContext(ctrl,row))
    :changeWorkingMember(writes,copy,{table:row.table,id:row.key,path:row.path},member as never,neoEntityValidationContext(ctrl,row));
}
/** Save/close may occur after a different instance is active. Re-resolve the exact
 * author declaration and run the same member command; never replay text via the old form. */
export function saveNeoEntityPending(ctrl:EntityWorkbenchActions,draft:EntityDraft):PackWorkingCopy{
  const pending=[...draft.inputs];if(pending.length!==1||!pending[0]?.[1].neo)throw Error('请先单独处理当前待提交输入。');
  const [field,input]=pending[0],row=resolveEntityDocument(ctrl,draft.identity),copy=ctrl.runtime?.workingCopies.get(draft.identity.record);
  const spec=specs[draft.identity.table]?.find(f=>f.key===field),kind=spec&&scalarKind(spec);
  if(!row||!copy||!kind||entityInputConflict(row,input,field,copy)||ctrl.packs.isPackInteractionBlocked?.()||ctrl.packs.getPackRecord?.(row.record)?.editingMode!=='editing')throw Error('作者来源或字段已有变化，原输入仍保留。');
  const next=writeNeoMember(ctrl,row,copy,field,scalarValue(kind,input.text));draft.inputs.delete(field);draft.message='';return next;
}

import {professionalLocalField} from './neo-professional-input';
import {AuthorLocalInput,bindAuthorLocalInput,type AuthorLocalField} from './author-local-input';

export function neoEntityColumns(ctx:UIContext,p:Ports){
  if(hasNeoSpecialized(p.row.table))return neoSpecializedEntityColumns(ctx,p);
  const {row,draft,ctrl,view}=p,e=ctx.escapeHtml,fields=specs[row.table]??[],modal=ctrl.effectEditorModal;
  const historical=hasHistoricalAuthorReference(view);
  ctx=authorDocumentReadContext(ctx,view);
  const index=()=>historical?undefined:ctrl.index();
  // Summaries in an author document must not name another running version's resource.
  const authorContext:UIContext={...ctx,nameOf(kind,id){
    if(historical)return id;
    const tables=referenceTables(kind),resolved=tables.length?ctrl.index()?.resolveReference(row.record,tables,id):undefined;
    return resolved?.kind==='unique'?resolved.row.declaration.name||id:id;
  }};
  const copy=ctrl.runtime?.workingCopies.get(row.record),writes=ctrl.runtime?.workingCopies;
  const local=draft.localInput??=new AuthorLocalInput();
  const witness=JSON.stringify([row.record,row.table,row.key,row.path,copy&&writes?.workingStamp(copy),row.revision]);
  const pending=()=>draft.inputs.size>0||local.pending;
  const rowsFor=(table:DatapackListField)=>historical?[]:neoEntityRowsFor(ctrl,row,table);
  const report=(message:string,root?:HTMLElement)=>{draft.message=message;const n=root?.querySelector<HTMLElement>('[data-neo-entity-status]');if(n)n.textContent=message;};
  const commit=(key:string,value:unknown,root?:HTMLElement,localGroup?:string):string|undefined=>{
    if(root&&!root.isConnected||!p.canWrite()||!copy||!writes||!row.path||writes.get(row.record)!==copy)return '来源或修订已变化，请重新打开。';
    if(!local.permits(localGroup,witness)){const message='请先确认或放弃正在编辑的局部内容（来源变化时不得覆盖）。';report(message,root);return message;}
    const pending=draft.inputs.get(key);
    if(draft.inputs.size&&(!pending?.neo||draft.inputs.size!==1)){const message='请先处理尚未提交的字段或冲突输入。';report(message,root);return message;}
    if(pending&&entityInputConflict(row,pending,key,copy)){const message='字段的作者文件值已有变化，原输入仍保留；请核对或放弃该输入。';report(message,root);return message;}
    try{
      const next=writeNeoMember(ctrl,row,copy,key,value);
      if(pending)draft.inputs.delete(key);
      if(localGroup)local.accept(localGroup);
      p.accept(next);p.refresh();
    }catch(error){const message=error instanceof Error?error.message:String(error);report(message,root);return message;}
  };
  const refs=new Map(fields.filter(f=>f.table).map(f=>[f.key,f]));
  const provider: NaviProvider<NaviItem>|undefined=modal&&!historical?{
    escape:e,context:ctx,modal,rows(f){const spec=refs.get(f.key);const candidates=spec?.table?rowsFor(spec.table):[];
      if(f.key==='parent')return candidates.filter(r=>r.value!==row.key);
      if(f.key==='parentId'&&row.table==='storyDirectories')return candidates.filter(r=>{
        const selected=ctrl.index()?.resolveReference(row.record,['storyDirectories'],r.value);
        return r.value!==row.key&&selected?.kind==='unique'&&(selected.row.declaration.record.value as {initId?:string}).initId===row.value.initId;
      });return candidates;},
    directory:ctrl.referenceDirectory?.(ctx),save(f,values){return commit(f.key,values[0])===undefined;},
    canBrowse:r=>!!r.source,
    browse(f,r){const table=refs.get(f.key)?.table;if(table&&r.source)ctrl.files.openDeclaration(r.source,table,r.value,r.path,true);}
  }:undefined;
  const control=(f:Field)=>{
    const value=row.value[f.key],pending=p.editable?draft.inputs.get(f.key):undefined,text=pending?.neo?pending.text:value===undefined?'':String(value),attrs='data-neo-entity-field="'+e(f.key)+'"'+(p.editable?'':' disabled');
    if(f.kind==='reference'&&provider) return renderNavi(provider,{key:f.key,kind:({pics:'image',tags:'tag',characters:'character',cultivateCurves:'curve',colorGroups:'colorGroup'} as Record<string,string>)[f.table??'']??String(f.table),label:f.label,owner:row.key,scope:row.record,values:value===undefined?[]:[text],required:!f.optional,readOnly:!p.editable,preview:true});
    const input=f.kind==='choice'?neoSelectControl(ctx,attrs,text,(f.options??[]).map(([id,label])=>({id,label})))
      :f.kind==='boolean'?neoSelectControl(ctx,attrs,text,[...(f.optional?[{id:'',label:'未设置'}]:[]),{id:'true',label:'是'},{id:'false',label:'否'}])
      :neoTextControl(ctx,attrs,text,{multiline:f.kind==='long',placeholder:f.optional?'未设置':undefined});
    return neoLine(ctx,f.key,f.label,p.editable?'edit':'locked',input+(f.optional&&p.editable&&value!==undefined?neoAction(ctx,'清除','data-neo-entity-clear="'+e(f.key)+'"'):''),undefined,true);
  };
  const isItem=row.table==='items',isMilestone=row.table==='milestones',isFunclet=row.table==='funcletDefs',isCharacter=row.table==='characters',isVariant=row.table==='characterVariants';
  const isTrigger=row.table==='triggerDefs',isListener=row.table==='milestoneListeners',isProfile=row.table==='charaProfiles';
  const conditionFields:ReadonlyArray<{key:string;label:string;purpose:ConditionPurpose;optional:boolean}>=isItem?[{key:'useCondition',label:'使用条件',purpose:'item.use',optional:true}]:isMilestone?[{key:'condition',label:'里程碑条件',purpose:'rule.milestone',optional:false}]:isTrigger?[{key:'condition',label:'触发条件',purpose:'world.trigger',optional:true}]:row.table==='traits'?[{key:'learnCondition',label:'学习条件',purpose:'trait.learn',optional:true},{key:'abandonCondition',label:'放弃条件',purpose:'trait.abandon',optional:true}]:row.table==='themeDesigns'||row.table==='colorEquipments'||row.table==='colorGroups'?[{key:'unlock',label:'解锁条件',purpose:'visual.unlock',optional:true}]:row.table==='shops'||row.table==='dropTables'||row.table==='passivePools'?[{key:'condition',label:'使用条件',purpose:'economy.condition',optional:true}]:[];
  const themeFields=neoThemeFields(ctx,{row,editable:p.editable,commit,rowsFor,group:id=>{const result=index()?.resolveReference(row.record,['colorGroups'],id);return result?.kind==='unique'?result.row.declaration.record.value as ColorGroupDef:undefined;}});
  const growthFields=neoCharacterGrowthFields(authorContext,{row,editable:p.editable,commit,rowsFor,modal,directory:historical?undefined:ctrl.referenceDirectory?.(ctx),mounted:p.canWrite,indexReady:()=>!!index(),currentIndex:index,resolve:(table,id)=>{const result=index()?.resolveReference(row.record,[table],id);return result?.kind==='unique'?result.row.declaration.record.value:undefined;}});
  const presentationFields=isVariant?neoEntityPresentation(ctx,{value:row.value,editable:p.editable,rowsFor,commit:(value,root,group)=>commit('presentation',value,root,group),condition:modal?{modal,scope:row.record,directory:historical?undefined:ctrl.referenceDirectory?.(ctx),currentContext:()=>({...ctx,authoringProjectIndex:index()})}:undefined}):undefined;
  const playFields=row.table==='views'?neoPlayFields(ctx,{value:row.value,owner:row.key,record:row.record,shared:true,editable:p.editable,rowsFor,resolveView:()=>undefined,resolveDefinition:(table,id)=>{const found=index()?.resolveReference(row.record,[table],id);return found?.kind==='unique'?found.row.declaration.record.value:undefined;},commit,modal:historical?undefined:modal,directory:historical?undefined:ctrl.referenceDirectory?.(ctx),browse:(table,item)=>{if(item.source)ctrl.files.openDeclaration(item.source,table,item.value,item.path,true);}}):undefined;
  const isCurve=row.table==='cultivateCurves';
  const hasBehavior=isItem||isMilestone||isFunclet||isCharacter||isVariant||isListener||isProfile||conditionFields.length>0||!!themeFields||!!growthFields||!!playFields||isCurve;
  const onlyBehavior=isMilestone||row.table==='themes'||isCurve||isProfile;
  const active=onlyBehavior?'behavior':pageMemory.get(draft)??'basic';
  const price=row.value.sellPrice as {resourceId?:string;amount?:number}|undefined;
  const priceMarkup=isItem?'<section class="neo-fields"><h3>出售价格</h3>'+neoLine(ctx,'sell-resource','资源','edit',neoSelectControl(ctx,'data-neo-price-resource'+(p.editable?'':' disabled'),price?.resourceId??'',[{id:'',label:'请选择资源'},...rowsFor('resourceDefinitions').map(r=>({id:r.value,label:r.label}))]),undefined,true)+neoLine(ctx,'sell-amount','数量','edit',neoTextControl(ctx,'data-neo-price-amount'+(p.editable?'':' disabled'),String(price?.amount??'')),undefined,true)+(p.editable?neoAction(ctx,'确认价格','data-neo-price-save')+(price?neoAction(ctx,'清除售价','data-neo-entity-clear="sellPrice"'):''):'')+'</section>':'';
  const conditionMarkup=conditionFields.map(f=>renderConditionField(ctx,f.key,f.label,row.value[f.key],{purpose:f.purpose,optional:f.optional,readOnly:!p.editable,full:true,editAttribute:'data-neo-condition',clearAttribute:'data-neo-entity-clear'})).join('');
  // Each list describes a specific domain's actual declared members. No schema-driven
  // recursive form: the controls edit only these known fields and preserve other members.
  type Rows={key:string;label:string;fields:Field[];optional?:boolean;make?:(rows:Record<string,unknown>[],reference?:string)=>Record<string,unknown>};
  const rowLists:Rows[]=row.table==='gears'?[{key:'tiers',label:'装备层级',fields:[field('tier','层级','number'),field('levelCap','等级上限','number'),field('baseLevel','基础等级','number',true),field('expPerLevel','每级经验','number')],make:rows=>({tier:Math.max(0,...rows.map(r=>Number(r.tier)))+1,levelCap:10,expPerLevel:1})}]:row.table==='shops'?[{key:'sections',label:'商品分区',optional:true,fields:[field('id','局部 ID'),field('name','名称'),field('description','说明','long',true)]}]:row.table==='dropTables'?[{key:'entries',label:'随机掉落',fields:[reference('itemId','物品','items'),field('min','最少','number'),field('max','最多','number'),field('weight','权重','number')],make:(_,itemId)=>({itemId,min:1,max:1,weight:1})},{key:'guaranteed',label:'必定掉落',optional:true,fields:[reference('itemId','物品','items'),field('count','数量','number')],make:(_,itemId)=>({itemId,count:1})}]:row.table==='passivePools'?[{key:'children',label:'池成员',fields:[reference('id','被动入口','passiveStories'),field('weight','权重','number',true),field('cooldownFrames','冷却帧','number',true)],make:(_,id)=>({id})}]:[];
  const listValue=(key:string)=>Array.isArray(row.value[key])?row.value[key] as Record<string,unknown>[]:[];
  if(row.table==='shops')rowLists.push({key:'entries',label:'商品',fields:[field('id','局部 ID'),field('name','名称'),field('description','说明','long',true)]});
  if(isProfile)rowLists.push({key:'names',label:'名称组',fields:[field('id','局部 ID'),field('text','名称')]},{key:'avatars',label:'头像组',fields:[field('id','局部 ID'),reference('pic','头像','pics')]});
  const listCandidates=(spec:Rows,f:Field)=>spec.key==='children'?[...rowsFor('passiveStories'),...rowsFor('passivePools').filter(r=>r.value!==row.key)]:f.table?rowsFor(f.table):[];
  const newListControl=(spec:Rows)=>{
    const ref=spec.fields.find(f=>f.table),add=neoAction(ctx,'新增','data-domain-list-add="'+spec.key+'"');
    return ref?neoLine(ctx,spec.key+'-create','选择新增对象','edit',neoSelectControl(ctx,`data-domain-add-ref="${spec.key}"`,'',[{id:'',label:'请选择'},...listCandidates(spec,ref).map(r=>({id:r.value,label:r.label}))])+add,undefined,true):add;
  };
  const nestedAttrs=(key:string,i:number)=>`data-domain-parent="${key}" data-index="${i}"`;
  const fromOffer=(offer:ShopOffer|undefined):CostItem[]=>!offer?[]:offer.type==='item'?[{...offer,amount:{type:'const',value:offer.amount}}]:[offer];
  const gearCost=(value:unknown):CostItem[]=>Array.isArray(value)?value.map(v=>({type:'item',itemId:v.itemId,amount:{type:'const',value:v.amount}})):[];
  const nestedRule=(key:string,i:number,entry:Record<string,unknown>,field='condition',label='附加条件')=>renderConditionField(ctx,field,label,entry[field],{purpose:'economy.condition',optional:true,readOnly:!p.editable,full:true,editAttribute:'data-domain-condition',clearAttribute:'data-domain-condition-clear',editAttrs:{'data-domain-parent':key,'data-index':String(i)},clearAttrs:{'data-domain-parent':key,'data-index':String(i)}});
  const extraRows=(spec:Rows,entry:Record<string,unknown>,i:number)=>{
    const attrs=nestedAttrs(spec.key,i),edit=(kind:string,label:string)=>p.editable?{label,attrs:`data-domain-nested="${kind}" ${attrs}`}:undefined;
    if(row.table==='shops'&&spec.key==='entries'){
      const offer=entry.offer as ShopOffer|undefined,price=entry.price as {unitCosts?:CostItem[]}|undefined,stock=entry.stock as ShopStock|undefined;
      const lock=p.editable?'':' disabled';
      return neoLine(ctx,'section:'+i,'分区',p.editable?'edit':'locked',neoSelectControl(ctx,`data-shop-member="sectionId" ${attrs}${lock}`,String(entry.sectionId??''),[{id:'',label:'无分区'},...listValue('sections').map(r=>({id:String(r.id),label:String(r.name)}))]),undefined,true)
        +neoWorldAmountRows(authorContext,fromOffer(offer),'payment-cost','提供内容',edit('offer','编辑供给'))+neoWorldAmountRows(authorContext,price?.unitCosts,'payment-cost','单件售价',edit('price','编辑价格'))
        +neoLine(ctx,'stock:'+i,'库存规则',p.editable?'edit':'locked',neoSelectControl(ctx,`data-shop-member="stock" ${attrs}${lock}`,stock?.type??'', [{id:'',label:'未声明'},{id:'unlimited',label:'无限'},{id:'once',label:'单次'},{id:'limited',label:'限量'}]),undefined,true)
        +(stock?.type==='limited'?neoLine(ctx,'stock-max:'+i,'库存数量',p.editable?'edit':'locked',neoTextControl(ctx,`data-shop-member="stockMax" ${attrs}${lock}`,String(stock.max)),undefined,true):'')
        +neoLine(ctx,'visibility:'+i,'展示方式',p.editable?'edit':'locked',neoSelectControl(ctx,`data-shop-member="visibility" ${attrs}${lock}`,String(entry.visibility??''),[{id:'',label:'未声明'},{id:'show-locked',label:'显示未解锁商品'},{id:'hidden-until-available',label:'可用时展示'}]),undefined,true)
        +nestedRule(spec.key,i,entry)+renderNeoShopPolicy(authorContext,entry as unknown as ShopEntryDef,i,p.editable)+ '<section data-neo-shop-reveal="'+i+'"><h3>信息揭示</h3>'+renderWorkingRevealList(ctx,entry.revealTriggers,false,'world.reveal',!p.editable)+(p.editable&&entry.revealTriggers!==undefined?neoAction(ctx,'清除声明','data-neo-shop-policy="clear-reveal" data-index="'+i+'"'):'')+'</section>';
    }
    if(spec.key==='tiers')return neoWorldAmountRows(authorContext,gearCost(entry.upgradeCost),'payment-cost','升级所需物品',edit('upgradeCost','编辑费用'))
      +['baseEffects','perLevelEffects'].map(key=>renderWorkingListButton(authorContext,key,key==='baseEffects'?'基础属性效果':'每级效果',entry[key],!p.editable,true).replace('data-working-list=',`${attrs} data-domain-nested=`)).join('');
    if((row.table==='dropTables'&&spec.key==='entries')||(row.table==='shops'&&spec.key==='sections'))return nestedRule(spec.key,i,entry);
    return '';
  };
  const listMarkup=rowLists.map(spec=>'<section class="neo-fields"><h3>'+e(spec.label)+'</h3>'+listValue(spec.key).map((entry,i)=>{
    const head=neoLine(ctx,spec.key+':'+i,'第 '+(i+1)+' 项','edit',(p.editable?neoAction(ctx,'上移','data-domain-list-move="'+spec.key+'" data-index="'+i+'" data-step="-1"')+neoAction(ctx,'下移','data-domain-list-move="'+spec.key+'" data-index="'+i+'" data-step="1"')+neoAction(ctx,'移除','data-domain-list-delete="'+spec.key+'" data-index="'+i+'"'):'')||'第 '+(i+1)+' 项',undefined,true);
    return head+spec.fields.map(f=>{const value=entry[f.key],attrs='data-domain-list="'+spec.key+'" data-index="'+i+'" data-member="'+f.key+'"'+(p.editable?'':' disabled')+((spec.key==='sections'||spec.key==='entries'&&row.table==='shops'||isProfile)&&f.key==='id'?' disabled':'');
      const input=f.table?neoSelectControl(ctx,attrs,String(value??''),[{id:'',label:'请选择'},...listCandidates(spec,f).map(r=>({id:r.value,label:r.label}))]):neoTextControl(ctx,attrs,String(value??''),{multiline:f.kind==='long'});
      return neoLine(ctx,spec.key+':'+i+':'+f.key,f.label,p.editable?'edit':'locked',input,undefined,true);
    }).join('')+extraRows(spec,entry,i);}).join('')+(p.editable?(spec.make?newListControl(spec):spec.key==='sections'?neoLine(ctx,'section-create','新分区','edit',neoTextControl(ctx,'data-domain-section-id','',{placeholder:'局部 ID'})+neoTextControl(ctx,'data-domain-section-name','',{placeholder:'分区名称'})+neoAction(ctx,'新增分区','data-domain-list-add="sections"'),undefined,true):row.table==='shops'&&spec.key==='entries'?neoLine(ctx,'product-create','新商品','edit',neoTextControl(ctx,'data-domain-product-id','',{placeholder:'局部 ID'})+neoTextControl(ctx,'data-domain-product-name','',{placeholder:'商品名称'})+neoSelectControl(ctx,'data-domain-product-item','',[{id:'',label:'请选择初始物品'},...rowsFor('items').map(r=>({id:r.value,label:r.label}))])+neoAction(ctx,'新增商品','data-domain-list-add="entries"'),undefined,true):isProfile?neoLine(ctx,spec.key+'-create','新增','edit',neoTextControl(ctx,`data-profile-id="${spec.key}"`,'',{placeholder:'局部 ID'})+(spec.key==='names'?neoTextControl(ctx,`data-profile-value="${spec.key}"`,'',{placeholder:'名称'}):neoSelectControl(ctx,`data-profile-value="${spec.key}"`,'',[{id:'',label:'选择图片'},...rowsFor('pics').map(r=>({id:r.value,label:r.label}))]))+neoAction(ctx,'添加','data-domain-list-add="'+spec.key+'"'),undefined,true):'')+(spec.optional&&row.value[spec.key]!==undefined?neoAction(ctx,'清空声明','data-domain-list-clear="'+spec.key+'"'):''):'')+'</section>').join('');
  const behaviorLock=p.editable?'':' disabled';
  const profileSelection=isProfile?(['activeName','activeAvatar'] as const).map(key=>neoLine(ctx,key,key==='activeName'?'当前名称':'当前头像',p.editable?'edit':'locked',neoSelectControl(ctx,`data-profile-active="${key}"${behaviorLock}`,String(row.value[key]??''),[{id:'',label:'未声明'},...listValue(key==='activeName'?'names':'avatars').map(r=>({id:String(r.id),label:String(r.text??r.pic??r.id)}))]),undefined,true)).join(''):'';
  const event=row.value.on as TriggerEventDef|undefined, eventValue=(key:string)=>event?String((event as unknown as Record<string,unknown>)[key]??''):'';
  const triggerMarkup=isTrigger&&event?neoLine(ctx,'event-kind','触发事件',p.editable?'edit':'locked',neoSelectControl(ctx,'data-trigger-member="kind"'+behaviorLock,event.kind,Object.entries(triggerEventLabels).map(([id,label])=>({id,label}))),undefined,true)
    +(triggerEventReferences[event.kind]??[]).map(([key,label,tables])=>neoLine(ctx,key,label,p.editable?'edit':'locked',neoSelectControl(ctx,`data-trigger-member="${key}"${behaviorLock}`,eventValue(key),[{id:'',label:'任意'},...tables.flatMap(table=>rowsFor(table as DatapackListField).map(r=>({id:r.value,label:r.label})))]),undefined,true)).join('')
    +(event.kind==='tick'?neoLine(ctx,'every','检查间隔',p.editable?'edit':'locked',neoTextControl(ctx,'data-trigger-member="every"'+behaviorLock,eventValue('every'),{placeholder:'默认'}),undefined,true):'')
    +(event.kind==='cultivated'?neoLine(ctx,'cultivation','培养方式',p.editable?'edit':'locked',neoSelectControl(ctx,'data-trigger-member="cultivation"'+behaviorLock,eventValue('cultivation'),[{id:'',label:'任意'},{id:'exp',label:'经验'},{id:'star',label:'星级'}]),undefined,true):'')
    +(event.kind==='shop'&&event.shopId?neoLine(ctx,'entryId','商品局部 ID',p.editable?'edit':'locked',neoTextControl(ctx,'data-trigger-member="entryId"'+behaviorLock,eventValue('entryId'),{placeholder:'任意商品'}),undefined,true):''):'';
  const effectField=isTrigger?'effects':isListener?'then':row.table==='traits'?'effects':undefined;
  const effectMarkup=effectField?renderWorkingListButton(authorContext,effectField,'执行效果',row.value[effectField],!p.editable,true).replace('data-working-list=','data-entity-effect-list='):'';
  const writeList=(spec:Rows,next:Record<string,unknown>[]|undefined,root:HTMLElement,localGroup?:string)=>{
    const values=next??[];
    const reject=(message:string)=>{report(message,root);return message;};
    for(const entry of values)for(const f of spec.fields){const value=entry[f.key];
      if(value===undefined&&f.optional)continue;
      if(f.kind==='number'&&(typeof value!=='number'||!Number.isFinite(value)||value<0))return reject(f.label+' 必须是非负数。');
      if(f.table&&(!value||!listCandidates(spec,f).some(r=>r.value===value)))return reject(f.label+' 引用不可用。');
      if(!f.optional&&f.kind==='text'&&!String(value??'').trim())return reject(f.label+' 不能为空。');
    }
    return commit(spec.key,next,root,localGroup);
  };
  const params=(row.value.params as {name:string;type:string}[]|undefined)??[];
  const calc=row.value.calc as ValueExpression|undefined;
  const funcletMarkup=isFunclet?'<section class="neo-fields"><h3>函数参数</h3>'+params.map((param,i)=>
    neoLine(ctx,'param:'+i,'参数 '+(i+1),'edit',neoTextControl(ctx,'data-neo-param-name="'+i+'"'+(p.editable?'':' disabled'),param.name)+neoSelectControl(ctx,'data-neo-param-type="'+i+'"'+(p.editable?'':' disabled'),param.type,[{id:'number',label:'数字'},{id:'string',label:'文本'}])+(p.editable?neoAction(ctx,'移除','data-neo-param-remove="'+i+'"'):''),undefined,true)).join('')+
    (p.editable?neoLine(ctx,'param-add','新增','edit',neoTextControl(ctx,'data-neo-param-new','')+neoAction(ctx,'添加参数','data-neo-param-add'),undefined,true):'')+
    '<h3>计算</h3>'+renderNeoFuncletExpression(ctx,calc,p.editable)+'</section>':'';
  const collection=(key:'tags'|'affectionLevelCapByStar',label:string,show:(v:unknown)=>string)=>{
    const values=Array.isArray(row.value[key])?row.value[key] as unknown[]:[];
    return '<section class="neo-fields"><h3>'+e(label)+'</h3>'+values.map((v,i)=>neoLine(ctx,key+':'+i,'第 '+(i+1)+' 项','edit',
      neoTextControl(ctx,'data-neo-list="'+key+'" data-neo-list-index="'+i+'"'+(p.editable?'':' disabled'),show(v))+
      (p.editable?neoAction(ctx,'移除','data-neo-list-remove="'+key+'" data-neo-list-index="'+i+'"'):''),undefined,true)).join('')+
      (p.editable?neoLine(ctx,key+':add','新增','edit',neoTextControl(ctx,'data-neo-list-new="'+key+'"','')+neoAction(ctx,'添加','data-neo-list-add="'+key+'"'),undefined,true)+(row.value[key]!==undefined?neoAction(ctx,'清除声明','data-neo-entity-clear="'+key+'"'):''):'')+'</section>';
  };
  const behavior=(row.table==='themes'?'<section class="neo-fields"><h3>主题来源</h3>'+fields.map(control).join('')+'</section>':'')+priceMarkup+(triggerMarkup?'<section class="neo-fields"><h3>触发事件</h3>'+triggerMarkup+'</section>':'')+conditionMarkup+effectMarkup+(isItem?'<section data-neo-item-reveal><h3>信息揭示</h3>'+renderWorkingRevealList(ctx,row.value.revealTriggers,false,'world.reveal',!p.editable)+(p.editable&&row.value.revealTriggers!==undefined?neoAction(ctx,'清除声明','data-neo-entity-clear="revealTriggers"'):'')+'</section>':'')+funcletMarkup+(profileSelection?'<section class="neo-fields"><h3>当前演出选择</h3>'+profileSelection+'</section>':'')+listMarkup+(themeFields?.html??'')+(growthFields?.html??'')+(presentationFields?.html??'')+(playFields?.html??'')+(isCurve?renderNeoCultivateCurve(ctx,row.value,p.editable,!!modal):'')+
    (isCharacter||row.table==='passivePools'?collection('tags',isCharacter?'角色标签':'池标签',v=>Array.isArray(v)?v.join('/'):String(v)):'')+
    (isVariant?collection('affectionLevelCapByStar','好感星级上限',String):'')+
    renderUnifiedAffectorEditor(ctx,row.table,row.value,p.editable,draft.inputs);
  const basicBody='<section class="neo-fields"><h3>基本信息</h3>'+fields.map(control).join('')+'</section>';
  const canRename=p.editable&&(row.table==='views'||row.table==='themes');
  const details='<section class="neo-fields"><h3>基本身份</h3>'+neoValue(ctx,'id','ID',row.key,'fixed')+(canRename?neoAction(ctx,'更改 ID','data-play-rename-id'):'')+neoDocumentSource(ctx,entityDocumentSource(row,view))+'</section>'+renderNeoAuthorRelations(ctx,view);
  return neoDocumentColumns(ctx,{key:'neo-entity',center:{
    column:createEditorWorkspaceColumn(ctx,{slot:'center',key:'entity-center',hostId:'entity-center',workspaceOwner:'editor-workbench',themeScope:'center.editor',rebindPreservingDOM:true,bindingKey:JSON.stringify([row.record,row.table,row.key,row.revision,workingCopyLease(copy),view?.generation,active]),title:row.label,content:''}),
    body:'<p role="status" data-neo-entity-status>'+e(p.status||(p.editable&&pending()?'存在尚未提交的输入。':''))+'</p>'+(p.editable?neoAction(ctx,'保存到作者文件','data-neo-entity-save')+neoAction(ctx,'放弃未提交输入','data-neo-discard-input'+(pending()?'':' hidden')):'')+((hasBehavior||rowLists.length)&&active==='behavior'?behavior:basicBody),label:row.label,
    bind(root,signal){
      p.observe(signal);
      themeFields?.bind(root,signal);if(isCurve)bindNeoCultivateCurve(root,signal,row.value,commit);
      growthFields?.bind(root,signal);
      presentationFields?.bind(root,signal);playFields?.bind(root,signal);
      const mounted=()=>!signal.aborted&&root.isConnected&&p.canWrite();
      const updatePending=(blocked=false)=>{const discard=root.querySelector<HTMLElement>('[data-neo-discard-input]');if(discard)discard.hidden=!pending();report(blocked?'请先确认或放弃另一项编辑。':pending()?'存在尚未提交的输入。':'',root);};
      const identify=(control:HTMLElement):AuthorLocalField|undefined=>{
        const specialized=professionalLocalField(control);if(specialized)return specialized;
        const d=control.dataset;
        if(d.neoPriceResource!==undefined)return {group:'sellPrice',key:'resource'};
        if(d.neoPriceAmount!==undefined)return {group:'sellPrice',key:'amount'};
        if(d.domainAddRef!==undefined)return {group:'add:'+d.domainAddRef,key:'reference'};
        if(d.domainSectionId!==undefined||d.domainSectionName!==undefined)return {group:'add:sections',key:d.domainSectionId!==undefined?'id':'name'};
        if(d.domainProductId!==undefined||d.domainProductName!==undefined||d.domainProductItem!==undefined)return {group:'add:entries',key:d.domainProductId!==undefined?'id':d.domainProductName!==undefined?'name':'item'};
        if(d.profileId!==undefined||d.profileValue!==undefined)return {group:'add:'+(d.profileId??d.profileValue),key:d.profileId!==undefined?'id':'value'};
        if(d.neoParamNew!==undefined)return {group:'add:params',key:'name'};
        if(d.neoListNew!==undefined)return {group:'add:'+d.neoListNew,key:'value'};
        if(d.domainList!==undefined)return {group:JSON.stringify(['member',d.domainList,d.index,d.member]),key:'value'};
        if(d.triggerMember!==undefined)return {group:'trigger:'+d.triggerMember,key:'value'};
        if(d.neoParamName!==undefined||d.neoParamType!==undefined)return {group:JSON.stringify(['param',d.neoParamName??d.neoParamType,d.neoParamName!==undefined?'name':'type']),key:'value'};
        if(d.neoCalcValue!==undefined)return {group:'calc',key:'value'};
        if(d.neoList!==undefined)return {group:JSON.stringify(['list',d.neoList,d.neoListIndex]),key:'value'};
      };
      const refreshLocalInput=p.editable?bindAuthorLocalInput(root,signal,local,witness,identify,mounted,updatePending,()=>!draft.inputs.size):undefined;
      const editReveal=(control:HTMLButtonElement|HTMLSelectElement)=>{
        if(!mounted()||!control.closest('[data-world-reveal-list]'))return false;
        const parent=control.closest<HTMLElement>('[data-neo-shop-reveal]'),i=Number(parent?.dataset.neoShopReveal),rows=listValue('entries').map(r=>({...r}));
        const source=parent?rows[i]:isItem?row.value:undefined;if(!source)return false;
        editWorkingRevealControl(control,source.revealTriggers,{purpose:'world.reveal',report:message=>report(message,root),conditionContext:{scope:row.record},
          openCondition:(trigger,options)=>{if(modal&&options)openConditionDialog(modal,ctx,trigger,{...options,directory:ctrl.referenceDirectory?.(ctx),currentContext:()=>({...ctx,authoringProjectIndex:ctrl.index()}),check:()=>mounted()?undefined:'编辑位置已变化。'});},
          commit:value=>{if(!mounted())return '编辑位置已变化。';if(parent){rows[i]!.revealTriggers=value;return commit('entries',rows,root);}return commit('revealTriggers',value,root);}});return true;};
      const release=provider?bindNavi(root,{...provider,save(f,values){return mounted()&&commit(f.key,values[0],root)===undefined;}}):undefined;
      let affectorBinding:AbortController|undefined;
      const bindEffects=()=>{
        affectorBinding?.abort();
        if(signal.aborted)return;
        affectorBinding=new AbortController();
        bindUnifiedAffectorEditor(root,ctx,affectorBinding.signal,mounted,modal,row.record,p.commitEffects,index);
      };
      bindEffects();
      signal.addEventListener('abort',()=>affectorBinding?.abort(),{once:true});
      const captureInput=(target:HTMLInputElement|HTMLTextAreaElement)=>{
        const key=target.dataset.neoEntityField,f=fields.find(f=>f.key===key),kind=f&&scalarKind(f);if(!f||!kind||!copy||!mounted())return;
        const existing=draft.inputs.get(f.key),original=row.value[f.key]===undefined?'':String(row.value[f.key]);
        if(!local.permits(undefined,witness)&&!local.composing){target.value=original;updatePending(true);return;}
        if(draft.inputs.size&&(!existing?.neo||draft.inputs.size!==1)){target.value=original;report('请先处理另一字段尚未提交的输入。',root);return;}
        if(existing?.neo&&!entityInputConflict(row,existing,f.key,copy)&&target.value===original){draft.inputs.delete(f.key);draft.editEpoch++;draft.message='';}
        else if(target.value!==original||existing)setEntityInput(draft,row,f.key,target.value,copy,kind);
        const discard=root.querySelector<HTMLElement>('[data-neo-discard-input]');if(discard)discard.hidden=!draft.inputs.size;
        if(draft.inputs.size)report('存在尚未提交的输入。',root);else report('',root);
      };
      root.addEventListener('compositionstart',ev=>{const t=ev.target;if(t instanceof HTMLInputElement||t instanceof HTMLTextAreaElement){const key=t.dataset.neoEntityField;if(key&&mounted()&&local.permits(undefined,witness)){local.begin('scalar',key);t.setAttribute('data-author-composing','');updatePending();}}},{signal});
      root.addEventListener('compositionend',ev=>{const t=ev.target;if(t instanceof HTMLInputElement||t instanceof HTMLTextAreaElement){const key=t.dataset.neoEntityField;if(key){local.end('scalar',key);t.removeAttribute('data-author-composing');captureInput(t);updatePending();}}},{signal});
      signal.addEventListener('abort',()=>{for(const f of fields)local.end('scalar',f.key);root.querySelectorAll('[data-neo-entity-field][data-author-composing]').forEach(t=>t.removeAttribute('data-author-composing'));},{once:true});
      root.addEventListener('input',ev=>{const target=ev.target;if(target instanceof HTMLInputElement||target instanceof HTMLTextAreaElement)captureInput(target);},{signal});
      root.addEventListener('change',ev=>{
        const input=ev.target as HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement;const key=input?.dataset?.neoEntityField,f=fields.find(f=>f.key===key);
        if(!mounted())return;
        if(local.composing)return;
        if(input instanceof HTMLSelectElement&&input.hasAttribute('data-world-reveal-target')&&editReveal(input))return;
        if(input.dataset.profileActive){commit(input.dataset.profileActive,input.value||undefined,root);return;}
        if(input.dataset.triggerMember&&event){const key=input.dataset.triggerMember,val=input.value;let next:Record<string,unknown>={...event};
          if(key==='kind'){if(!Object.prototype.hasOwnProperty.call(triggerEventLabels,val))return;next={kind:val};}
          else if(!val)delete next[key];else next[key]=key==='every'?Number(val):val;
          if(key==='shopId')delete next.entryId;
          commit('on',next,root,identify(input)?.group);return;}
        if(input.dataset.neoShopPolicy){const values=listValue('entries').map(r=>({...r})),entry=values[Number(input.dataset.index)];if(!entry)return;const next=changedShopPurchase(entry as unknown as ShopEntryDef,input.dataset.neoShopPolicy,input.value);if(next===undefined)delete entry.purchase;else entry.purchase=next;commit('entries',values,root);return;}
        if(input.dataset.shopMember){const i=Number(input.dataset.index),values=listValue('entries').map(r=>({...r})),entry=values[i];if(!entry)return;
          const key=input.dataset.shopMember;
          if(key==='stock'){if(!input.value)delete entry.stock;else entry.stock=input.value==='limited'?{type:'limited',max:1}:{type:input.value};}
          else if(key==='stockMax')entry.stock={type:'limited',max:input.value.trim()===''?NaN:Number(input.value)};
          else if(!input.value)delete entry[key];else entry[key]=input.value;
          commit('entries',values,root);return;}
        if(input.dataset.domainList){const spec=rowLists.find(r=>r.key===input.dataset.domainList),f=spec?.fields.find(f=>f.key===input.dataset.member);if(!spec||!f)return;
          const index=Number(input.dataset.index),next=listValue(spec.key).map(r=>({...r})),entry=next[index];if(!entry)return;
          if(f.optional&&input.value==='')delete entry[f.key];else entry[f.key]=f.kind==='number'?(input.value.trim()===''?NaN:Number(input.value)):input.value;
          writeList(spec,next,root,identify(input)?.group);return;}
        if(input.dataset.neoParamName!==undefined||input.dataset.neoParamType!==undefined){
          const i=Number(input.dataset.neoParamName??input.dataset.neoParamType),next=params.map(x=>({...x}));
          if(next[i]){if(input.dataset.neoParamName!==undefined)next[i]!.name=input.value;else next[i]!.type=input.value;commit('params',next,root,identify(input)?.group);}return;
        }
        if(input.hasAttribute('data-neo-calc-value')&&calc?.type==='const'){commit('calc',{type:'const',value:input.value.trim()===''?NaN:Number(input.value)},root,identify(input)?.group);return;}
        if(input.dataset.neoList){
          const key=input.dataset.neoList,i=Number(input.dataset.neoListIndex),values=[...((row.value[key] as unknown[])??[])];
          if(i>=0&&i<values.length){values[i]=key==='tags'?input.value.split('/').map(v=>v.trim()).filter(Boolean):Number(input.value);commit(key,values,root,identify(input)?.group);}return;}
        if(!f)return;
        const raw=input.value;
        if(scalarKind(f)&&(input instanceof HTMLInputElement||input instanceof HTMLTextAreaElement))captureInput(input);
        const value=raw===''&&f.optional?undefined:f.kind==='number'?(raw.trim()===''?NaN:Number(raw)):f.kind==='boolean'?raw==='true':raw;
        commit(f.key,value,root);
      },{signal});
      root.addEventListener('click',ev=>{
        const b=(ev.target as HTMLElement).closest<HTMLElement>('button');if(!b)return;
        if(b.hasAttribute('data-nc-readonly')&&modal){openReadonlyCondition(modal,ctx,b,{scope:row.record});return;}
        if(!mounted())return;
        if(b instanceof HTMLButtonElement&&(b.hasAttribute('data-world-reveal-action')||b.hasAttribute('data-working-condition')||b.hasAttribute('data-working-clear-condition'))&&editReveal(b))return;
        if(b.hasAttribute('data-neo-curve-expression')&&modal&&isCurve){openNeoValueExpression(ctx,b,(row.value.levelBonusPerLevel as ValueExpression|undefined)??{type:'const',value:0},{modal,scope:row.record,choices:rowsFor,funclet:id=>{const r=ctrl.index()?.resolveReference(row.record,['funcletDefs'],id);return r?.kind==='unique'?r.row.declaration.record.value as import('../../engine/contracts/expression').FuncletDef:undefined;},commit:value=>mounted()?commit('levelBonusPerLevel',value,root):'编辑位置已变更。'});return;}
        if(b.hasAttribute('data-neo-funclet-expression')&&modal&&calc){openNeoValueExpression(ctx,b,calc,{modal,scope:row.record,choices:rowsFor,funclet:id=>{const r=ctrl.index()?.resolveReference(row.record,['funcletDefs'],id);return r?.kind==='unique'?r.row.declaration.record.value as import('../../engine/contracts/expression').FuncletDef:undefined;},commit:value=>mounted()?commit('calc',value,root):'编辑位置已变更。'});return;}
        if(b.dataset.domainListMove||b.dataset.domainListDelete||b.dataset.domainListClear||b.dataset.domainListAdd){const key=b.dataset.domainListMove??b.dataset.domainListDelete??b.dataset.domainListClear??b.dataset.domainListAdd,spec=rowLists.find(r=>r.key===key);if(!spec)return;
          const values=[...listValue(spec.key)],i=Number(b.dataset.index);
          if(b.dataset.domainListMove){const to=i+Number(b.dataset.step);if(i>=0&&i<values.length&&to>=0&&to<values.length)values.splice(to,0,values.splice(i,1)[0]!);else return;}
          else if(b.dataset.domainListDelete){if(i<0||i>=values.length)return;values.splice(i,1);}
          else if(b.dataset.domainListClear)return void writeList(spec,undefined,root);
          else if(spec.make){const ref=spec.fields.find(f=>f.table),id=root.querySelector<HTMLSelectElement>(`[data-domain-add-ref="${spec.key}"]`)?.value;if(ref&&(!id||!listCandidates(spec,ref).some(r=>r.value===id)))return report('请选择当前作者来源可用的对象。',root);values.push(spec.make(values,id));}
          else if(key==='sections'){const id=root.querySelector<HTMLInputElement>('[data-domain-section-id]')?.value.trim(),name=root.querySelector<HTMLInputElement>('[data-domain-section-name]')?.value.trim();if(!id||!name)return report('请输入分区 ID 与名称。',root);values.push({id,name});}
          else if(key==='entries'&&row.table==='shops'){const id=root.querySelector<HTMLInputElement>('[data-domain-product-id]')?.value.trim(),name=root.querySelector<HTMLInputElement>('[data-domain-product-name]')?.value.trim(),itemId=root.querySelector<HTMLSelectElement>('[data-domain-product-item]')?.value;if(!id||!name||!itemId)return report('请输入商品 ID、名称及提供物品。',root);values.push({id,name,offer:{type:'item',itemId,amount:1},price:{unitCosts:[]}});}
          else if(isProfile){const id=root.querySelector<HTMLInputElement>(`[data-profile-id="${key}"]`)?.value.trim(),value=root.querySelector<HTMLInputElement>(`[data-profile-value="${key}"]`)?.value.trim();if(!id||!value)return report('局部 ID 和内容不能为空。',root);values.push({id,[key==='names'?'text':'pic']:value});}
          return void writeList(spec,values,root,b.dataset.domainListAdd?'add:'+key:undefined);
        }
        if(b.dataset.neoShopPolicy){const values=listValue('entries').map(r=>({...r})),entry=values[Number(b.dataset.index)];if(!entry)return;if(b.dataset.neoShopPolicy==='clear')delete entry.purchase;else if(b.dataset.neoShopPolicy==='clear-reward')delete entry.onPurchase;else if(b.dataset.neoShopPolicy==='clear-reveal')delete entry.revealTriggers;else return;commit('entries',values,root);return;}
        const nestedKey=b.dataset.domainParent;
        if(nestedKey){const index=Number(b.dataset.index),rows=listValue(nestedKey).map(r=>({...r})),entry=rows[index];if(!entry)return;
          const update=(key:string,value:unknown)=>{if(!mounted())return '编辑位置已变更。';if(value===undefined)delete entry[key];else entry[key]=value;return commit(nestedKey,rows,root);};
          if(b.dataset.domainConditionClear)return void update(b.dataset.domainConditionClear,undefined);
          if(b.dataset.domainCondition&&modal){const field=b.dataset.domainCondition;openConditionDialog(modal,ctx,b,{purpose:'economy.condition',label:'附加条件',original:entry[field],scope:row.record,directory:ctrl.referenceDirectory?.(ctx),check:()=>mounted()?undefined:'编辑位置已变更。',beforeRemove:()=>{},onClose:()=>{},commit:value=>update(field,value)});return;}
          if(b.dataset.domainNested&&modal){if(!ctrl.index())return report('作者索引正在更新，请稍后重试。',root);const field=b.dataset.domainNested,kind=field==='baseEffects'||field==='perLevelEffects'||field==='onPurchase'?'effect':'payment-cost';
            const original=field==='price'?(entry.price as {unitCosts?:CostItem[]}|undefined)?.unitCosts:field==='offer'?fromOffer(entry.offer as ShopOffer):field==='upgradeCost'?gearCost(entry.upgradeCost):entry[field];
            openWorkingListDialog(modal,{...ctx,authoringProjectIndex:ctrl.index()},b,{currentIndex:()=>ctrl.index(),kind,label:field==='price'?'单件售价':field==='offer'?'提供内容':field==='upgradeCost'?'升级所需物品':'属性效果',path:field,original,neo:true,scope:row.record,rewardOnly:field==='onPurchase',
              choices:kind=>{return authorReferenceCandidates(ctrl.index(),row.record,referenceTables(kind));},
              commit(value){if(field==='price')return update('price',{unitCosts:value});if(field==='offer'){const [offer]=value as CostItem[];if(value.length!==1||!offer)return '每个商品只提供一种资产。';if(offer.type==='resource')return update('offer',offer);if(offer.amount.type!=='const'||!Number.isSafeInteger(offer.amount.value)||offer.amount.value<1)return '物品供给数量须为正整数。';return update('offer',{type:'item',itemId:offer.itemId,amount:offer.amount.value});}
                if(field==='upgradeCost'){const costs=value as CostItem[];if(costs.some(c=>c.type!=='item'||c.amount.type!=='const'||!Number.isSafeInteger(c.amount.value)||c.amount.value<0))return '装备升级费用只能为物品非负整数数量。';return update(field,costs.map(c=>({itemId:c.type==='item'?c.itemId:'',amount:c.amount.type==='const'?c.amount.value:0})));}return update(field,value);}});return;}
        }
        if(b.dataset.entityEffectList&&modal){if(!ctrl.index())return report('作者索引正在更新，请稍后重试。',root);const field=b.dataset.entityEffectList;
          openWorkingListDialog(modal,{...ctx,authoringProjectIndex:ctrl.index()},b,{currentIndex:()=>ctrl.index(),kind:'effect',label:'执行效果',path:field,original:row.value[field],neo:true,milestoneOnly:isListener,scope:row.record,choices:kind=>{return authorReferenceCandidates(ctrl.index(),row.record,referenceTables(kind));},commit:value=>mounted()?commit(field,value,root):'编辑位置已变更。'});return;}
        if(b.hasAttribute('data-neo-discard-input')){if(local.composing)return report('请先完成输入法组字。',root);draft.inputs.clear();local.discard();draft.editEpoch++;draft.message='';p.refresh();return;}
        if(b.hasAttribute('data-neo-entity-save'))p.save();
        else if(b.dataset.neoEntityClear)commit(b.dataset.neoEntityClear,undefined,root);
        else if(b.hasAttribute('data-neo-price-save')){
          const resourceId=root.querySelector<HTMLSelectElement>('[data-neo-price-resource]')?.value,raw=root.querySelector<HTMLInputElement>('[data-neo-price-amount]')?.value;
          if(!resourceId||!raw?.trim())return report('请选择资源并输入数量。',root);
          commit('sellPrice',{resourceId,amount:Number(raw)},root,'sellPrice');
        }else if(b.dataset.neoParamRemove!==undefined)commit('params',params.filter((_,i)=>i!==Number(b.dataset.neoParamRemove)),root);
        else if(b.hasAttribute('data-neo-param-add')){
          const name=root.querySelector<HTMLInputElement>('[data-neo-param-new]')?.value.trim();
          if(!name)return report('请输入参数名称。',root);
          if(params.some(p=>p.name===name))return report('参数名称不能重复。',root);
          commit('params',[...params,{name,type:'number'}],root,'add:params');
        }else if(b.dataset.neoListRemove){
          const key=b.dataset.neoListRemove;commit(key,((row.value[key] as unknown[])??[]).filter((_,i)=>i!==Number(b.dataset.neoListIndex)),root);
        }else if(b.dataset.neoListAdd){
          const key=b.dataset.neoListAdd,raw=root.querySelector<HTMLInputElement>('[data-neo-list-new="'+key+'"]')?.value.trim();if(!raw)return report('请输入新成员。',root);
          commit(key,[...((row.value[key] as unknown[])??[]),key==='tags'?raw.split('/').map(v=>v.trim()).filter(Boolean):Number(raw)],root,'add:'+key);
        }else if(b.dataset.neoCondition&&modal){const f=conditionFields.find(f=>f.key===b.dataset.neoCondition);if(f)openConditionDialog(modal,ctx,b,{purpose:f.purpose,label:f.label,original:row.value[f.key],scope:row.record,
          directory:ctrl.referenceDirectory?.(ctx),check:()=>mounted()?undefined:'编辑位置已变化。',beforeRemove:()=>{},onClose:()=>{},commit:value=>mounted()?commit(f.key,value,root):'编辑位置已变化。'});}
      },{signal});
      return {afterContentUpdate(){refreshLocalInput?.();bindEffects();},dispose(){affectorBinding?.abort();release?.();}};
    }},right:{column:createEditorWorkspaceColumn(ctx,{slot:'right',key:'entity-right',hostId:'entity-right',workspaceOwner:'editor-workbench',themeScope:'right.editor',bindingKey:JSON.stringify([row.record,row.table,row.key,row.revision,view?.generation]),title:entityRoute(row.table)?.label??'实体资料',content:''}),body:details,label:'实体身份',bind(root,signal){
      root.querySelector<HTMLElement>('[data-play-rename-id]')?.addEventListener('click',event=>{
        if(!copy||signal.aborted||!p.canWrite()||pending())return;
        openAuthorResourceIdentityDialog(ctx,ctrl,row,copy,event.currentTarget as HTMLElement,()=>!signal.aborted&&p.canWrite()&&!pending(),p.accept);
      },{signal});
    }},
    tabs:(hasBehavior||rowLists.length)&&!onlyBehavior?{group:'neo-entity-tab',label:'实体编辑',items:[{id:'basic',label:'基本信息'},{id:'behavior',label:isItem?'使用与效果':isFunclet?'参数与计算':isVariant?'培养数据':isCharacter?'角色归属':row.table==='favoriteItems'?'阶段成长':row.table==='uniqueWeapons'?'星级成长':row.table==='shops'?'商品分区':row.table==='views'?'界面表现':themeFields?'配色与主题':rowLists[0]?.label??'条件与效果'}],active,select:id=>{pageMemory.set(draft,id);p.refresh();}}:undefined});
}
