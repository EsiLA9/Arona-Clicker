import type {AuthoringProjectIndex} from '../../data-services/authoring/authoring-project-index';
import type { UIContext } from '../runtime/context';
import type { ModalManager } from '../interaction/modal';
import { bindNeoCollection, neoInsertionPoint, neoRowActions } from '../story-editor/neo-collection';
import { openConditionDialog, renderConditionSummary } from '../components/shared/conditions/dialog';
import { openWorkingListDialog } from './working-list-controls';
import { normalizeAffectorRule } from '../../engine/contracts/affector-normalize';
import { describeAffectorBundle, describeEffect } from '../../engine/effect/affector-text';
import { openAffectorItem, affectorKinds, type AffectorRow } from './affector-item-form';
import { neoLine,neoTextControl } from '../components/shared/neo-controls';
import { openStoryEditorDialog } from '../story-editor/editor-dialog';
import { describeCondition } from '../components/tooltip/tooltip-enhancement';

type Fields = Record<string, AffectorRow[]>;
const fieldNames:Record<string,string>={affectors:'持有期间',whileEquipped:'穿戴期间',affectorBundles:'共同条件组合',pickupEffects:'获得后',useEffects:'使用后',effects:'购买后（遵循自动应用设置）'};
const rewardFields = ['pickupEffects','useEffects','effects'];
const rewardRow=(row:AffectorRow)=>['addResource','addItem'].includes(row.op)&&typeof row.value==='number'&&row.value>0;
export const authoringEffectFields=(table:string)=>table==='items'?['affectors','affectorBundles','pickupEffects','useEffects']:table==='enhancements'?['affectors','affectorBundles','effects']:table==='colorEquipments'?['whileEquipped']:[];
function parse(text:string):AffectorRow[]{const value=JSON.parse(text);if(!Array.isArray(value))throw Error('应为效果列表');return value;}
function isGroup(row:AffectorRow){return Array.isArray(row.affectors);}
function isLegacy(row:AffectorRow){return Array.isArray(row.entries);}
function headline(row:AffectorRow,ctx:UIContext,field:string){
  if(rewardFields.includes(field)){try{return describeEffect(row as never,ctx.nameOf);}catch{return '旧效果';}}
  if(isGroup(row))return row.label||'共同条件组合';
  if(isLegacy(row))return row.label||'旧版持续效果组';
  return row.label||affectorKinds.find(([kind])=>kind===row.kind)?.[1]||'待核实的持续影响';
}
function condition(ctx:UIContext,row:AffectorRow){return renderConditionSummary(ctx,row.condition,{purpose:'affector.entry',optional:true});}
function desc(ctx:UIContext,row:AffectorRow){
 try{return describeAffectorBundle(normalizeAffectorRule(row as never),ctx.nameOf,{describeCondition:c=>describeCondition(c,ctx.nameOf)}).join(' · ');}catch{return '请核实声明参数';}
}
function rowMarkup(ctx:UIContext,field:string,row:AffectorRow,i:number,count:number,editable:boolean):string{
 const e=ctx.escapeHtml;
 const old=isLegacy(row),group=isGroup(row),reward=rewardFields.includes(field);
 const action=(op:string,label:string,extra='')=>'<button type="button" class="mini-action" data-affector-action="'+op+'" '+extra+'>'+label+'</button>';
 let body='<strong>'+e(headline(row,ctx,field))+'</strong>';
 if(!reward)body+='<p>'+e(desc(ctx,row))+'</p>'+condition(ctx,row);
 if(group){
   body+=row.description?'<p>'+e(row.description)+'</p>':'';
   body+='<div class="neo-effect-list">'+row.affectors.map((child:AffectorRow,j:number)=>'<div class="neo-effect-row"><strong>'+e(headline(child,ctx,field))+'</strong><p>'+e(desc(ctx,child))+'</p>'+condition(ctx,child)+(editable?action('item','编辑','data-child="'+j+'"')+action('condition','条件','data-child="'+j+'"')+action('child-copy','复制','data-child="'+j+'"')+(j>0?action('child-up','上移','data-child="'+j+'"'):'')+(j+1<row.affectors.length?action('child-down','下移','data-child="'+j+'"'):'')+(row.affectors.length>1?action('child-delete','删除','data-child="'+j+'"'):''):'')+'</div>').join('')+(editable?action('child-add','添加持续影响'):'')+'</div>';
 }else if(old){
   body+='<p>保留旧组的进入、周期及授权语义。</p><details><summary>原始声明</summary><pre>'+e(JSON.stringify(row,null,2))+'</pre></details>'+(editable?action('legacy','核实旧声明'):'');
 }
 if(editable){
   body+=reward?(rewardRow(row)?action('reward','编辑'):'<small>旧效果 · 保留原顺序</small>'):group?action('group','名称与说明')+action('condition','共同条件'):old?'':action('item','编辑')+action('condition','条件');
   if(field!=='whileEquipped'&&(reward&&rewardRow(row)||!group&&!old&&row.kind==='flow'&&!row.condition&&typeof row.flow?.value==='number'&&row.flow.value>0&&(!row.flow.target||row.flow.target.kind==='root')&&!row.flow.lane))body+=action('move-time','改变生效时机');
   body+=neoRowActions(i===0,i===count-1);
 }
 return (editable?neoInsertionPoint(ctx,String(i)):'')+'<fieldset class="neo-effect-row" data-neo-collection-row="'+i+'">'+body+'</fieldset>';
}
function renderField(ctx:UIContext,field:string,rows:AffectorRow[],editable:boolean){
 return rows.map((r,i)=>rowMarkup(ctx,field,r,i,rows.length,editable)).join('')+(editable?neoInsertionPoint(ctx,null,!rows.length)+(field==='whileEquipped'?'<button type="button" class="mini-action" data-new-wearable-group>添加共同条件组合</button>':''):'');
}
export function renderUnifiedAffectorEditor(ctx:UIContext,table:string,value:Record<string,unknown>,editable:boolean,inputs?:ReadonlyMap<string,{text:string}>){
 const fields=authoringEffectFields(table);if(!fields.length)return '';
 const e=ctx.escapeHtml;
 return '<section class="neo-effect-list" data-unified-effect-editor><h3>效果配置</h3>'+fields.filter(f=>editable||value[f]!==undefined).map(field=>{
   const text=inputs?.get(field)?.text??JSON.stringify(value[field]??[]);
   try{return '<section data-affector-field="'+field+'"><h4>'+fieldNames[field]+'</h4><textarea hidden aria-hidden="true" data-affector-json="'+field+'">'+e(text)+'</textarea><div data-affector-rows data-neo-collection="affector">'+renderField(ctx,field,parse(text),editable)+'</div></section>';}
   catch{return '<label class="editor-author-property">'+fieldNames[field]+' · 待修正原文<textarea data-entity-field="'+field+'"'+(!editable?' readonly':'')+'>'+e(text)+'</textarea></label>';}
 }).join('')+'</section>';
}
export function bindUnifiedAffectorEditor(root:HTMLElement,ctx:UIContext,signal:AbortSignal,writable:()=>boolean,modal:ModalManager|undefined,scope:string,commitFields:(fields:Readonly<Record<string,string>>)=>string|undefined,currentIndex?:()=>AuthoringProjectIndex|undefined){
 const panel=root.querySelector<HTMLElement>('[data-unified-effect-editor]');if(!panel||!modal)return;
 const sections=Array.from(panel.querySelectorAll<HTMLElement>('[data-affector-field]'));
 const read=():Fields=>Object.fromEntries(sections.map(section=>[section.dataset.affectorField!,parse(section.querySelector<HTMLTextAreaElement>('[data-affector-json]')!.value)]));
 const fingerprint=()=>JSON.stringify(read());
 const apply=(before:string,next:Fields)=>{
   if(signal.aborted||!writable()||fingerprint()!==before)return '当前效果已改变，请重新打开。';
   const prev=read(), changed=Object.fromEntries(Object.entries(next).filter(([f,rows])=>JSON.stringify(prev[f])!==JSON.stringify(rows)).map(([f,rows])=>[f,JSON.stringify(rows)]));
   const error=commitFields(changed);if(error)return error;
   for(const s of sections){const f=s.dataset.affectorField!;if(f in changed){s.querySelector<HTMLTextAreaElement>('[data-affector-json]')!.value=changed[f];s.querySelector('[data-affector-rows]')!.innerHTML=renderField(ctx,f,next[f],true);}}
 };
 function editReward(trigger:HTMLElement,original:AffectorRow|undefined,commit:(r:AffectorRow)=>string|undefined){
   openWorkingListDialog(modal!,currentIndex?{...ctx,authoringProjectIndex:currentIndex()}:ctx,trigger,{kind:'effect',label:'立即获得',path:'reward',original:original?[original]:[],neo:true,rewardOnly:true,scope,currentIndex,commit:rows=>rows.length!==1||!rewardRow(rows[0] as AffectorRow)?'只允许一项正数资源或物品奖励。':commit(rows[0] as AffectorRow)});
 }
 function editGroup(trigger:HTMLElement,original:AffectorRow,commit:(r:AffectorRow)=>string|undefined){
   const dialog=openStoryEditorDialog(modal!,{title:'共同条件组合',body:'<div class="neo-fields">'+neoLine(ctx,'label','名称','edit',neoTextControl(ctx,'data-group-label',original.label??''))+neoLine(ctx,'description','说明','edit',neoTextControl(ctx,'data-group-description',original.description??'',{multiline:true}))+'</div><p data-group-error role="alert"></p>',footer:'<button type="button" class="modal-close">取消</button><button type="button" class="primary-button" data-modal-action="commit-group">确认</button>',onAction(action){if(action!=='commit-group')return;
   const next={...original,label:dialog.querySelector<HTMLInputElement>('[data-group-label]')!.value,description:dialog.querySelector<HTMLTextAreaElement>('[data-group-description]')!.value};
   const error=commit(next);if(error)dialog.querySelector('[data-group-error]')!.textContent=error;else modal!.close();
   }},trigger);
 }
 for(const section of sections){
   const field=section.dataset.affectorField!,group=section.querySelector<HTMLElement>('[data-affector-rows]')!;
   const release=bindNeoCollection(group,{
     insert(before){
       if(!writable())return;
       const fields=read(),base=fingerprint(),rows=fields[field],at=before===null?rows.length:Number(before);
       const insert=(row:AffectorRow)=>{rows.splice(at,0,row);return apply(base,fields);};
       const trigger=document.activeElement instanceof HTMLElement?document.activeElement:group;
       if(rewardFields.includes(field))editReward(trigger,undefined,insert);
       else if(field==='affectorBundles')openAffectorItem(modal!,ctx,trigger,undefined,item=>insert({affectors:[item]}));
       else openAffectorItem(modal!,ctx,trigger,undefined,insert);
     },
     rowAction(id,action){
       if(!writable())return;const base=fingerprint(),fields=read(),rows=fields[field],at=Number(id);
       if(action==='copy'){if(rewardFields.includes(field)&&!rewardRow(rows[at]))return;rows.splice(at+1,0,structuredClone(rows[at]));}
       else if(action==='delete')rows.splice(at,1);
       else{const to=at+(action==='up'?-1:1);if(to<0||to>=rows.length)return;[rows[at],rows[to]]=[rows[to],rows[at]];}
       apply(base,fields);
     },
     move(id,before){
       if(!writable())return;const base=fingerprint(),fields=read(),rows=fields[field],at=Number(id),to=before===null?rows.length:Number(before);if(at===to||at+1===to)return;
       const [row]=rows.splice(at,1);rows.splice(at<to?to-1:to,0,row);apply(base,fields);
     }
   });signal.addEventListener('abort',release,{once:true});
   section.addEventListener('click',event=>{
     if(event.target instanceof Element&&event.target.closest('[data-new-wearable-group]')&&writable()){
       const before=fingerprint(),fields=read();openAffectorItem(modal!,ctx,event.target.closest<HTMLElement>('[data-new-wearable-group]')!,undefined,item=>{fields[field].push({affectors:[item]});return apply(before,fields);});return;
     }
     const button=event.target instanceof Element?event.target.closest<HTMLButtonElement>('[data-affector-action]'):null;
     if(!button||!writable())return;
     const index=Number(button.closest<HTMLElement>('[data-neo-collection-row]')?.dataset.neoCollectionRow),child=button.dataset.child===undefined?undefined:Number(button.dataset.child);
     const fields=read(),base=fingerprint(),row=fields[field][index];if(!row)return;
     const active=child===undefined?row:row.affectors[child],op=button.dataset.affectorAction;
     const replace=(value:AffectorRow)=>{if(child===undefined)fields[field][index]=value;else row.affectors[child]=value;return apply(base,fields);};
     if(op==='item')openAffectorItem(modal!,ctx,button,active,replace);
     else if(op==='group')editGroup(button,row,replace);
     else if(op==='reward')editReward(button,row,replace);
     else if(op==='legacy'){
       const dialog=openStoryEditorDialog(modal!,{title:'旧版持续效果',body:'<p>此旧写法可能包含激活或周期行为，不会自动转为即时奖励。</p><textarea rows="12" data-legacy-affector>'+ctx.escapeHtml(JSON.stringify(row,null,2))+'</textarea><p role="alert" data-legacy-error></p>',footer:'<button class="modal-close">取消</button><button class="primary-button" data-modal-action="save-legacy">确认</button>',onAction(action){
         if(action!=='save-legacy')return;
         try{const value=JSON.parse(dialog.querySelector<HTMLTextAreaElement>('[data-legacy-affector]')!.value);if(!isLegacy(value))throw Error('请保留旧组结构');normalizeAffectorRule(value);const error=replace(value);if(error)throw Error(error);modal!.close();}catch(error){dialog.querySelector('[data-legacy-error]')!.textContent=String(error);}
       }},button);
     }
     else if(op==='condition')openConditionDialog(modal!,ctx,button,{purpose:'affector.entry',original:active.condition,label:'生效条件',scope,beforeRemove:()=>{},onClose:()=>{},commit:value=>replace({...active,condition:value})});
     else if(op==='child-add')openAffectorItem(modal!,ctx,button,undefined,item=>{row.affectors.push(item);return apply(base,fields);});
     else if(op==='child-copy'&&child!==undefined){row.affectors.splice(child+1,0,structuredClone(active));apply(base,fields);}
     else if((op==='child-up'||op==='child-down')&&child!==undefined){const to=child+(op==='child-up'?-1:1);if(to<0||to>=row.affectors.length)return;[row.affectors[child],row.affectors[to]]=[row.affectors[to],row.affectors[child]];apply(base,fields);}
     else if(op==='child-delete'&&child!==undefined&&row.affectors.length>1){row.affectors.splice(child,1);apply(base,fields);}
     else if(op==='move-time'){
       const targets=Object.keys(fields).filter(f=>f!==field&&((row.op==='addResource'||row.kind==='flow')&&(f==='affectors'||rewardFields.includes(f))||row.op==='addItem'&&rewardFields.includes(f)));
       const dialog=openStoryEditorDialog(modal!,{title:'改变生效时机',body:'<label>生效时机<select data-effect-time>'+targets.map(f=>'<option value="'+f+'">'+fieldNames[f]+'</option>').join('')+'</select></label><p data-effect-error role="alert"></p>',footer:'<button class="modal-close">取消</button><button class="primary-button" data-modal-action="move-effect">确认</button>',onAction(action){if(action!=='move-effect')return;const to=dialog.querySelector<HTMLSelectElement>('[data-effect-time]')!.value;if(!targets.includes(to))return;
         let value=row;
         if(to==='affectors')value={kind:'flow',flow:{resource:row.target,value:row.value}};
         else if(row.kind==='flow')value={op:'addResource',target:row.flow.resource,value:row.flow.value};
         fields[field].splice(index,1);fields[to].push(value);
         const error=apply(base,fields);if(error)dialog.querySelector('[data-effect-error]')!.textContent=error;else modal!.close();
       }},button);
     }
   },{signal});
 }
}
