import {authorReferenceCandidates} from './author-semantic-reference';
import type {AuthoringProjectIndex} from '../../data-services/authoring/authoring-project-index';
import {professionalLocalGroup} from './neo-professional-input';
import type {UIContext} from '../runtime/context';
import type {ModalManager} from '../interaction/modal';
import type {EntityRow} from './entity-document';
import type {DatapackListField} from '../../data-services/datapack/fragment-parser';
import type {ProgressionCostDef} from '../../data-services/contracts/character-progression-def';
import type {CostItem} from '../../data-services/contracts/cost';
import type {NaviProvider} from '../components/shared/navi';
import {neoAction,neoLine,neoSelectControl,neoTextControl} from '../components/shared/neo-controls';
import {openConditionDialog,renderConditionField} from '../components/shared/conditions/dialog';
import {openWorkingListDialog,renderWorkingListButton} from './working-list-controls';
import {neoWorldAmountRows} from './neo-world-service-rows';
import {referenceTables} from '../components/shared/navi-entity-presentation';

type RecordRow=Record<string,unknown>;
interface Ports {
 row:EntityRow;editable:boolean;modal?:ModalManager;
 rowsFor(table:DatapackListField):readonly {value:string;label:string}[];
 resolve(table:DatapackListField,id:string):unknown;
 directory?:NaviProvider<any>['directory'];
 commit(key:string,value:unknown,root:HTMLElement,localGroup?:string):string|undefined;
 mounted():boolean;indexReady():boolean;currentIndex():AuthoringProjectIndex|undefined;
}
const slots=['attack','defense','special'] as const;
const slotLabels=['攻击','防御','特殊'];
const array=(value:unknown):RecordRow[]=>Array.isArray(value)?value:[];
const toCosts=(value:unknown):CostItem[]=>{
 const list:ProgressionCostDef[]=Array.isArray(value)?value:value?[value as ProgressionCostDef]:[];
 return list.map(c=>c.item?{type:'item',itemId:c.item,amount:c.amount}:{type:'resource',resourceId:c.resource??'',amount:c.amount});
};
const fromCosts=(value:unknown[]) => (value as CostItem[]).map(c=>c.type==='item'?{item:c.itemId,amount:c.amount}:{resource:c.resourceId,amount:c.amount});

/** Four small domain layouts; each owns a real typed declaration member, not a recursive form. */
export function neoCharacterGrowthFields(ctx:UIContext,p:Ports){
 const table=p.row.table,variant=table==='characterVariants',bond=table==='characters',favorite=table==='favoriteItems',weapon=table==='uniqueWeapons';
 if(!variant&&!bond&&!favorite&&!weapon)return;
 const rootKey=variant?'progression':bond?'bond':favorite?'stages':'stars';
 const member=variant?'skills':bond?'milestones':undefined;
 const group=(p.row.value[rootKey]??{}) as RecordRow;
 const rows=array(member?group[member]:p.row.value[rootKey]);
 const lock=p.editable?'':' disabled',e=ctx.escapeHtml,mode=p.editable?'edit':'locked';
 const title=variant?'技能':bond?'羁绊里程碑':favorite?'爱用品阶段':'专武星级';
 const numberKey=bond?'totalAffection':favorite?'tier':weapon?'star':'maxLevel';
 const numericLabel=bond?'总好感门槛':favorite?'阶段':weapon?'星级':'等级上限';
 const attrs=(i:number)=>`data-growth-index="${i}"`;
 const line=(key:string,label:string,body:string)=>neoLine(ctx,key,label,mode,body,undefined,true);
 const input=(i:number,key:string,label:string,value:unknown)=>line(key+':'+i,label,neoTextControl(ctx,`data-growth-member="${key}" ${attrs(i)}${lock}`,String(value??''),{multiline:key==='description'}));
 const select=(key:string,label:string,value:unknown,options:readonly {id:string;label:string}[])=>line(key,label,neoSelectControl(ctx,`data-growth-select="${key}"${lock}`,String(value??''),[{id:'',label:'未声明'},...options]));
 const action=(label:string,attr:string)=>p.editable?neoAction(ctx,label,attr):'';
 const section=(label:string,body:string)=>`<section class="neo-fields"><h3>${e(label)}</h3>${body}</section>`;
 const effect=(r:RecordRow,i:number,key:string)=>renderWorkingListButton(ctx,key,'效果',r[key],!p.editable,true).replace('data-working-list=',`${attrs(i)} data-growth-effects=`);
 const choice=(table:DatapackListField)=>p.rowsFor(table).map(r=>({id:r.value,label:r.label}));
 const slotRows=array(group.gearSlots);
 const owned=(table:'favoriteItems'|'uniqueWeapons')=>choice(table).filter(r=>(p.resolve(table,r.id) as {owner?:string}|undefined)?.owner===p.row.key);
 const relationRows=variant?section('角色成长来源',select('favoriteItem','爱用品',group.favoriteItem,owned('favoriteItems'))+select('uniqueWeapon','专武',group.uniqueWeapon,owned('uniqueWeapons'))+
 slots.map((slot,i)=>select('gear:'+slot,slotLabels[i]+'装备槽',slotRows.find(r=>r.slot===slot)?.gear,choice('gears').filter(gear=>(p.resolve('gears',gear.id) as {slot?:string}|undefined)?.slot===slot))).join('')+action('应用三个装备槽','data-growth-action="gear"')+action('移除装备槽配置','data-growth-action="clearGear"')+
 ((group.initialTraits as string[]|undefined)??[]).map((id,i)=>line('trait:'+i,'初始特性',e(p.rowsFor('traits').find(r=>r.value===id)?.label??id)+action('移除',`data-growth-action="removeTrait" ${attrs(i)}`))).join('')+
 (p.editable?line('trait-add','新增特性',neoSelectControl(ctx,'data-growth-trait-new','',[{id:'',label:'请选择'},...choice('traits')])+action('添加','data-growth-action="addTrait"')):'')) : '';
 const listMarkup=section(title,rows.map((r,i)=>line('growth-row:'+i,'第 '+(i+1)+' 项',action('上移',`data-growth-action="up" ${attrs(i)}`)+action('下移',`data-growth-action="down" ${attrs(i)}`)+action('移除',`data-growth-action="remove" ${attrs(i)}`))+
 (variant?line('skill-id:'+i,'技能 ID',e(String(r.id??'')))+input(i,'name','名称',r.name)+input(i,'description','说明',r.description):'')+input(i,numberKey,numericLabel,r[numberKey])+
 (variant||favorite||weapon?neoWorldAmountRows(ctx,toCosts(r[variant?'levelCosts':'cost']),'payment-cost','成长消耗',p.editable?{label:'编辑消耗',attrs:`data-growth-cost ${attrs(i)}`}:undefined):'')+
 (favorite?renderConditionField(ctx,'unlock','解锁条件',r.unlock,{purpose:'economy.condition',optional:true,readOnly:!p.editable,full:true,editAttribute:'data-growth-condition',clearAttribute:'data-growth-condition-clear',editAttrs:{'data-growth-index':String(i)},clearAttrs:{'data-growth-index':String(i)}}):'')+effect(r,i,variant?'levelEffects':'effects')).join('')+
 (p.editable&&variant?line('skill-new','新增技能',neoTextControl(ctx,'data-growth-new-id','',{placeholder:'技能 ID'})+neoTextControl(ctx,'data-growth-new-name','',{placeholder:'技能名称'})+action('添加','data-growth-action="add"')):action('新增','data-growth-action="add"'))+
 (p.editable&&member&&p.row.value[rootKey]!==undefined?action('移除整个声明','data-growth-action="clear"'):''));
 return {html:`<div data-neo-growth><p role="status" data-growth-status></p>${relationRows}${listMarkup}</div>`,bind(root:HTMLElement,signal:AbortSignal){
   const report=(message:string)=>{const n=root.querySelector<HTMLElement>('[data-growth-status]');if(n)n.textContent=message;return message;};
   const active=()=>!signal.aborted&&root.isConnected&&p.editable&&p.mounted();
   const write=(value:unknown,localGroup?:string)=>{if(!active())return '编辑位置已变更。';const issue=p.commit(rootKey,value,root,localGroup);return issue?report(issue):undefined;};
   const writeRows=(next:RecordRow[],localGroup?:string)=>member?write({...group,[member]:next},localGroup):write(next,localGroup);
   const changeRow=(i:number,key:string,value:unknown,localGroup?:string)=>{const next=rows.map(r=>({...r})),r=next[i];if(!r)return '条目不存在。';if(value===undefined)delete r[key];else r[key]=value;return writeRows(next,localGroup);};
   root.addEventListener('change',ev=>{if(!active())return;const input=ev.target as HTMLInputElement;const key=input.dataset.growthMember,sel=input.dataset.growthSelect;
     if(key){const i=Number(input.dataset.growthIndex);changeRow(i,key,key===numberKey?(input.value.trim()===''?NaN:Number(input.value)):key==='description'&&!input.value?undefined:input.value,professionalLocalGroup(input));}
     else if(sel&&!sel.startsWith('gear:')){if(!p.indexReady())return void report('作者索引正在更新，请稍后重试。');const next={...group};if(input.value)next[sel]=input.value;else delete next[sel];write(next,professionalLocalGroup(input));}
   },{signal});
   root.addEventListener('click',ev=>{const b=(ev.target as Element).closest<HTMLButtonElement>('button');if(!b||!active())return;const i=Number(b.dataset.growthIndex),r=rows[i],op=b.dataset.growthAction;
     if(op){const next=[...rows];if(variant&&['clear','remove','gear','addTrait'].includes(op)&&!p.indexReady())return void report('作者索引正在更新，请稍后重试。');
       if(op==='clear')return void write(undefined);
       if(op==='gear'){const gearSlots=slots.map(slot=>({slot,gear:root.querySelector<HTMLSelectElement>(`[data-growth-select="gear:${slot}"]`)?.value??''}));if(gearSlots.some(s=>!s.gear))return void report('三个固定装备槽均须选择。');write({...group,gearSlots},professionalLocalGroup(b));return;}
       if(op==='clearGear'){const next={...group};delete next.gearSlots;write(next);return;}
       if(op==='addTrait'||op==='removeTrait'){const list=[...((group.initialTraits as string[]|undefined)??[])];if(op==='removeTrait')list.splice(i,1);else{const id=root.querySelector<HTMLSelectElement>('[data-growth-trait-new]')?.value;if(!id||list.includes(id))return void report('请选择未加入的特性。');list.push(id);}write({...group,initialTraits:list},professionalLocalGroup(b));return;}
       if(op==='add'){if(variant){const id=root.querySelector<HTMLInputElement>('[data-growth-new-id]')?.value.trim(),name=root.querySelector<HTMLInputElement>('[data-growth-new-name]')?.value.trim();if(!id||!name)return void report('请输入技能 ID 与名称。');next.push({id,name,maxLevel:10});}
         else next.push({[numberKey]:Math.max(0,...rows.map(r=>Number(r[numberKey])))+1,effects:[]});}
       else if(op==='remove'&&r)next.splice(i,1);else if((op==='up'||op==='down')&&r){const to=i+(op==='up'?-1:1);if(to<0||to>=next.length)return;next.splice(to,0,next.splice(i,1)[0]!);}else return;
       writeRows(next,professionalLocalGroup(b));return;}
     if(!r||!p.modal)return;
     if(b.dataset.growthConditionClear)return void changeRow(i,'unlock',undefined);
     if(b.dataset.growthCondition){openConditionDialog(p.modal,ctx,b,{purpose:'economy.condition',label:'解锁条件',original:r.unlock,scope:p.row.record,directory:p.directory,check:()=>active()?undefined:'编辑位置已变更。',beforeRemove:()=>{},onClose:()=>{},commit:value=>changeRow(i,'unlock',value)});return;}
     if(b.hasAttribute('data-growth-cost')||b.dataset.growthEffects){if(!p.indexReady())return void report('作者索引正在更新，请稍后重试。');const costs=b.hasAttribute('data-growth-cost'),key=costs?(variant?'levelCosts':'cost'):b.dataset.growthEffects!;
       openWorkingListDialog(p.modal,{...ctx,authoringProjectIndex:p.currentIndex()},b,{currentIndex:p.currentIndex,kind:costs?'payment-cost':'effect',label:costs?'成长消耗':'效果',path:key,original:costs?toCosts(r[key]):r[key],neo:true,scope:p.row.record,choices:kind=>authorReferenceCandidates(p.currentIndex(),p.row.record,referenceTables(kind)),
         commit:value=>{if(costs){const next=fromCosts(value);if(!variant&&next.length>1)return '此阶段仅支持一项消耗。';return changeRow(i,key,variant?next:next[0]);}return changeRow(i,key,value);}});
     }
   },{signal});
 }};
}
