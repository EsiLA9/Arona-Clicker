import {workingCopyLease} from '../workspace/neo-working-copy-lease';
import type {AuthorLocalInput,AuthorLocalField} from '../workspace/author-local-input';
import type { UIContext } from '../runtime/context';
import type { WorldFields } from './world-edit-model';
import type { OpenWorldCondition,OpenWorldList,WorldEditAccess } from './world-edit-ports';
import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import type { EntryEffectDef } from '../../data-services/contracts/world';
import type { TriggerDef,TriggerEventDef } from '../../engine/types/trigger';
import {validateTriggerDefinition} from '../../engine/effect/trigger-system';
import {changeWorkingCollectionMember,type CollectionChange} from '../../data-services/datapack/working-members';
import {neoAction,neoLine,neoSelectControl,neoTextControl} from '../components/shared/neo-controls';
import {renderConditionField} from '../components/shared/conditions/dialog';
import {renderWorkingListButton} from '../workspace/working-list-controls';
import {referenceTables} from '../components/shared/navi-entity-presentation';
import type {StoryReferenceKind} from '../story-editor/property-options';
import {worldConditionContext} from './world-edit-model';
import {triggerEventLabels as events,triggerEventReferences as selectors} from '../components/shared/trigger-event-fields';

type Field='enterEffects'|'triggers';
type Row=EntryEffectDef|TriggerDef;
type Live=NonNullable<ReturnType<WorldEditAccess['workingFields']>>;
const modes=[{id:'',label:'默认'},{id:'true',label:'是'},{id:'false',label:'否'}];
const supported=(table:string,field:Field)=>field==='enterEffects'?(table==='inits'||table==='areas'):field==='triggers'&&table==='inits';
function choices(index:AuthoringProjectIndex|undefined,owner:string,tables:readonly string[]){
 const ids=new Set(tables.flatMap(table=>index?.candidates(table).map(r=>r.declaration.key)??[]));
 return [...ids].flatMap(id=>{if(!id)return [];const r=index?.resolveReference(owner,tables,id);return r?.kind==='unique'?[{id,label:r.row.declaration.name||id}]:[]});
}
export function worldRuleLocalField(control:HTMLElement):AuthorLocalField|undefined {
 const d=control.dataset;
 if(d.worldRuleField!=='triggers'||!d.worldRuleId||!['every','entryId'].includes(d.worldRuleProperty??''))return;
 return {group:JSON.stringify(['trigger',d.worldRuleId,d.worldRuleProperty]),key:'value'};
}
export function worldRuleWitness(w:Live|undefined):string {
 return w?JSON.stringify([w.copy.recordId,w.table,w.value.id,w.path,w.pointer,workingCopyLease(w.copy),w.copy.revision]):'';
}
export function renderWorldRules(ctx:UIContext,w:WorldFields,field:Field,readOnly:boolean){
 const raw=w.value[field],pending=w.hasPending(field),e=ctx.escapeHtml;
 if(pending||raw!==undefined&&!Array.isArray(raw))return '<p role="status">原始声明待修正，未覆盖作者材料。</p>';
 const rows=(raw??[]) as readonly Row[],trigger=field==='triggers';
 const locked=readOnly||!w.copy;
 const attrs=(i:number)=>`data-world-rule-field="${field}" data-world-rule-index="${i}" data-world-rule-revision="${w.copy?.revision??-1}"`;
 return '<section class="neo-document-section" data-world-rules="'+field+'"><h3>'+(trigger?'事件触发':'进入效果')+'</h3><div class="neo-fields">'+(rows.length?'':'<p class="story-editor-empty">尚未声明。</p>')+rows.map((row,i)=>{
   const r=row as TriggerDef&EntryEffectDef;
   if(!r||typeof r!=='object'||!Array.isArray(r.effects)||trigger&&(!r.on||!Object.prototype.hasOwnProperty.call(events,r.on.kind)))return '<p role="status">第 '+(i+1)+' 项不能识别，保留原声明。</p>';
   const control=(key:string)=>attrs(i)+` data-world-rule-property="${key}" data-world-rule-id="${e(String(r.id??''))}"`+(locked?' disabled':'');
   const line=(key:string,label:string,value:string)=>neoLine(ctx,`${field}:${i}:${key}`,label,locked?'locked':'edit',value);
   const boolean=(key:'first'|'once',label:string)=>line(key,label,neoSelectControl(ctx,control(key),r[key]===undefined?'':String(r[key]),modes));
   const actions=locked?'':`<div class="editor-author-actions">${neoAction(ctx,'上移',attrs(i)+' data-world-rule-action="up"'+(i?'':' disabled'))}${neoAction(ctx,'下移',attrs(i)+' data-world-rule-action="down"'+(i+1<rows.length?'':' disabled'))}${neoAction(ctx,'移除',attrs(i)+' data-world-rule-action="remove"',{danger:true})}</div>`;
   const condition=renderConditionField(ctx,field+':'+i,'条件',r.condition,{purpose:trigger?'world.trigger':'world.enter',optional:true,readOnly:locked,editAttribute:'data-world-rule-condition',clearAttribute:'data-world-rule-clear',editAttrs:{'data-world-rule-field':field,'data-world-rule-index':String(i),'data-world-rule-revision':String(w.copy?.revision??-1)},clearAttrs:{'data-world-rule-field':field,'data-world-rule-index':String(i),'data-world-rule-revision':String(w.copy?.revision??-1)}});
   let body='';
   if(trigger){
     const on=r.on as unknown as Record<string,unknown>,kind=r.on.kind;
     body+=neoLine(ctx,`${field}:${i}:id`,'局部 ID','fixed','<span class="neo-value">'+e(r.id)+'</span>');
     body+=line('event','侦测事件',neoSelectControl(ctx,control('event'),kind,Object.entries(events).map(([id,label])=>({id,label}))));
     if(kind==='tick')body+=line('every','间隔帧数',neoTextControl(ctx,control('every')+' inputmode="numeric"',String(on.every??''),{placeholder:'默认'}));
     for(const [key,label,tables] of selectors[kind]??[]) body+=line(key,label,neoSelectControl(ctx,control(key),String(on[key]??''),[{id:'',label:'任意'},...choices(ctx.authoringProjectIndex,w.copy?.recordId??'',tables)]));
     if(kind==='shop')body+=line('entryId','商品局部 ID',neoTextControl(ctx,control('entryId'),String(on.entryId??''),{placeholder:'任意'}));
     if(kind==='cultivated')body+=line('cultivation','培养方式',neoSelectControl(ctx,control('cultivation'),String(on.cultivation??''),[{id:'',label:'任意'},{id:'exp',label:'经验'},{id:'star',label:'星级'}]));
     body+=boolean('once','仅执行一次');
   }else body+=boolean('first','仅首次进入');
   return `<article class="neo-world-payment-option" data-editor-key="world-rule:${field}:${i}"><strong>${trigger?'触发器':'进入效果组'} ${i+1}</strong><div class="neo-fields">${body}${condition}<div ${attrs(i)} data-world-rule-effects>${renderWorkingListButton(ctx,field+':'+i,'执行效果',r.effects,locked,true)}</div>${actions}</div></article>`;
 }).join('')+(locked?'':neoAction(ctx,trigger?'添加触发器':'添加效果组',attrs(rows.length)+' data-world-rule-action="add"'))+'</div></section>';
}

/** A list position is witnessed by the exact revision plus actual row. No independent ID or draft store. */
export function createWorldRuleEdits(ctx:UIContext,access:WorldEditAccess,accept:(copy:Live['copy'])=>void,openCondition?:OpenWorldCondition,openList?:OpenWorldList,index?:()=>AuthoringProjectIndex|undefined,local?:AuthorLocalInput){
 const {copies,signal,workingFields,report}=access;
 const locate=(control:HTMLElement)=>{
   const node=control.closest<HTMLElement>('[data-world-rule-field]'),w=workingFields();
   const field=node?.dataset.worldRuleField as Field,i=Number(node?.dataset.worldRuleIndex),revision=Number(node?.dataset.worldRuleRevision);
   if(!w||signal.aborted||!control.isConnected||!supported(w.table,field)||w.copy.revision!==revision||w.hasPending(field)||!Number.isSafeInteger(i)||i<0)return;
   const raw=w.value[field];if(raw!==undefined&&!Array.isArray(raw))return;
   const list=(raw??[]) as Row[];return {w,field,i,list,row:list[i]};
 };
 const commit=(opened:NonNullable<ReturnType<typeof locate>>,control:HTMLElement,change:CollectionChange<Row>):string|undefined=>{
   const group=worldRuleLocalField(control)?.group;
   if(local&&!local.permits(group,worldRuleWitness(opened.w)))return '请先确认或放弃未完成的局部编辑。';
   const current=locate(control);
   if(!current||current.w.copy!==opened.w.copy||current.field!==opened.field||current.i!==opened.i||JSON.stringify(current.row)!==JSON.stringify(opened.row))return '声明已变化，请重新打开。';
   try {
     if((change.kind==='insert'||change.kind==='replace')&&opened.field==='triggers'){
       const trigger=change.value as TriggerDef;validateTriggerDefinition(trigger);
       for(const [key,,tables] of selectors[trigger.on.kind]??[]){
         const value=(trigger.on as unknown as Record<string,unknown>)[key];
         if(value!==undefined&&!choices(index?.()??ctx.authoringProjectIndex,opened.w.copy.recordId,tables).some(choice=>choice.id===value))throw Error('侦测对象无法唯一定位。');
       }
     }
     const {w,field}=current;
     const next=changeWorkingCollectionMember(copies,w.copy,{table:w.table,id:w.value.id,path:w.path,pointer:w.pointer},field as never,change as never);
     if(group)local?.accept(group);
     if(next!==w.copy)accept(next);
   }catch(err){return err instanceof Error?err.message:String(err);}
 };
 const replace=(o:NonNullable<ReturnType<typeof locate>>,c:HTMLElement,row:Row)=>commit(o,c,{kind:'replace',index:o.i,expected:o.row,value:row});
 const handle=(control:HTMLButtonElement|HTMLInputElement|HTMLSelectElement)=>{
   const o=locate(control);if(!o)return;
   if(local&&!local.permits(worldRuleLocalField(control)?.group,worldRuleWitness(o.w))){report('请先确认或放弃未完成的局部编辑。');return;}
   const {field,i,list,row}=o,action=control.dataset.worldRuleAction;
   let issue:string|undefined;
   if(action==='add'){
     if(i!==list.length)return;
     let n=list.length+1;while(list.some(r=>(r as TriggerDef).id==='trigger_'+n))n++;
     issue=commit(o,control,{kind:'insert',index:i,value:field==='triggers'?{id:'trigger_'+n,on:{kind:'tick'},effects:[]}:{effects:[]}});
   }else if(!row)return;
   else if(action==='remove')issue=commit(o,control,{kind:'remove',index:i,expected:row});
   else if(action==='up'||action==='down')issue=commit(o,control,{kind:'move',index:i,expected:row,to:i+(action==='up'?-1:1)});
   else if(control.hasAttribute('data-world-rule-clear')){const next={...row};delete next.condition;issue=replace(o,control,next);}
   else if(control.hasAttribute('data-world-rule-condition')&&control instanceof HTMLButtonElement){
     openCondition?.(control,{original:row.condition,label:'规则条件',purpose:field==='triggers'?'world.trigger':'world.enter',plainRoot:field!=='triggers',...worldConditionContext({...ctx,authoringProjectIndex:index?.()??ctx.authoringProjectIndex},o.w),beforeRemove:()=>{},onClose:()=>{},commit:value=>replace(o,control,{...row,condition:value})});
   }else if(control.closest('[data-world-rule-effects]')&&control instanceof HTMLButtonElement){
     const scope=()=>index?.()??ctx.authoringProjectIndex;
     openList?.(control,{kind:'effect',label:'执行效果',path:field+'['+i+'].effects',original:row.effects,neo:true,choices:(kind:StoryReferenceKind)=>choices(scope(),o.w.copy.recordId,referenceTables(kind)).map(c=>({value:c.id,label:c.label})),commit:(value,unresolved)=>unresolved?'效果有待修正。':replace(o,control,{...row,effects:value} as Row)});
   }else if((control instanceof HTMLInputElement||control instanceof HTMLSelectElement)&&control.dataset.worldRuleProperty){
     const key=control.dataset.worldRuleProperty,val=control.value;
     const next=structuredClone(row) as unknown as Record<string,unknown>;
     if(key==='first'||key==='once'){if(val==='')delete next[key];else next[key]=val==='true';}
     else if(field==='triggers'){
       const on={...(next.on as Record<string,unknown>)};
       if(key==='event'){if(!Object.prototype.hasOwnProperty.call(events,val))return;if(on.kind===val)return;next.on={kind:val};}
       else{if(!val)delete on[key];else on[key]=key==='every'?Number(val):val;next.on=on;}
     }else return;
     issue=replace(o,control,next as unknown as Row);
   }
   if(issue){if(control instanceof HTMLInputElement){control.setAttribute('aria-invalid','true');control.title=issue;}report(issue);}
 };
 return {handle};
}
