import type { UIContext } from '../runtime/context';
import type { EntityWorkbenchActions } from './entity-sources';
import type { EntityDraft, EntityRow } from './entity-document';
import type { AuthorFileView } from './author-view-contracts';
import { neoAction, neoLine, neoSelectControl, neoTextControl } from '../components/shared/neo-controls';
import { bindNaviChooser, naviMatches, renderNaviChooser, type NaviItem, type NaviChooserState } from '../components/shared/navi';
import { renderAuthorSemanticReference } from './author-semantic-reference';
import { neoWorldAmountRows, neoWorldFunctionRows, authorWorldAssetChoices } from './neo-world-service-rows';
import { openWorkingListDialog } from './working-list-controls';
import { openStoryEditorDialog } from '../story-editor/editor-dialog';
import { renderWorkingSpotFunctionDetail, spotFunctionIssue, spotFunctionKind, switchedSpotFunction, type SpotFunctionSelection } from '../runtime-editor/working-spot-functions';
import { editWorkingRevealControl,renderWorkingRevealList } from '../runtime-editor/working-world-reveal';
import { openConditionDialog,openReadonlyCondition } from '../components/shared/conditions/dialog';
import { functionalityIdIssue } from '../../engine/contracts/functionality-identity';
import type { DatapackListField } from '../../data-services/datapack/fragment-parser';
import type { ColorGroupDef } from '../../data-services/contracts/color';
import { neoThemeFields } from './neo-theme-fields';
import { neoEntityPresentation } from './neo-entity-presentation';

const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const rowsOf=(v:unknown):Record<string,unknown>[]=>Array.isArray(v)?structuredClone(v):[];
const text=(v:unknown)=>typeof v==='string'?v:'';
export function enhancementFunctions(ctx:UIContext,row:EntityRow,editable:boolean){
  const rows=rowsOf(row.value.addsFunctionalities);
  return '<section data-enhancement-service-summary><h3>追加功能</h3>'+
    neoWorldFunctionRows(ctx,row.value.addsFunctionalities,'强化追加',i=>{
      const id=rows[i]?.id;
      return typeof id==='string'&&id&&rows.filter(r=>r?.id===id).length===1
        ?'data-spot-function-open="'+i+'" data-spot-function-id="'+ctx.escapeHtml(id)+'"':undefined;
    })+(editable?neoAction(ctx,'添加功能','data-spot-function-command="add"'):'')+'</section>';
}

type TargetTable='areas'|'spots'|'pics'|'themes'|'resourceDefinitions'|'shops'|'maps';
const kindForTable={areas:'area',spots:'spot',pics:'image',themes:'theme',resourceDefinitions:'resource',shops:'shop',maps:'map'} as const;
type Candidate=NaviItem & {revision:number};
function targetRows(ctrl:EntityWorkbenchActions,record:string,table:DatapackListField):Candidate[]{
  const index=ctrl.index();if(!index)return [];
  const ids=new Set(index.candidates(table).map(row=>row.declaration.key).filter((id):id is string=>!!id));
  return [...ids].flatMap(id=>{
    const result=index.resolveReference(record,[table],id);
    if(result.kind!=='unique')return [];
    const {row}=result,d=row.declaration;
    return [{value:id,label:d.name||id,source:row.recordId,path:d.record.source.path,occurrence:d.record.occurrenceId,revision:row.revision}];
  });
}
function refValue(ctx:UIContext,view:AuthorFileView|undefined,table:TargetTable,id:string) {
  return id?renderAuthorSemanticReference(ctx,view,[table],id,view?.declaration?.mode==='current'):'<span class="neo-value">未设置</span>';
}
/** One shared authored appearance section, not a second Enhancement-specific theme form. */
export function enhancementAppearance(ctx:UIContext,row:EntityRow,editable:boolean,view:AuthorFileView|undefined,ctrl:EntityWorkbenchActions,
  commit:(field:string,value:unknown,root:HTMLElement,localGroup?:string)=>string|undefined){
  const rowsFor=(table:DatapackListField)=>targetRows(ctrl,row.record,table);
  const theme=neoThemeFields(ctx,{row,editable,rowsFor,group(id){const result=ctrl.index()?.resolveReference(row.record,['colorGroups'],id);return result?.kind==='unique'?result.row.declaration.record.value as ColorGroupDef:undefined;},commit});
  const presentation=neoEntityPresentation(ctx,{value:row.value,editable,rowsFor,commit:(value,root,group)=>commit('presentation',value,root,group),
    condition:ctrl.effectEditorModal?{modal:ctrl.effectEditorModal,scope:row.record,directory:ctrl.referenceDirectory?.(ctx),currentContext:()=>({...ctx,authoringProjectIndex:ctrl.index()})}:undefined});
  const ref=neoLine(ctx,'themeId','共享主题',editable&&row.value.theme===undefined?'edit':'locked',
    refValue(ctx,view,'themes',text(row.value.themeId))+(editable&&row.value.theme===undefined?neoAction(ctx,'选择','data-enhancement-reference="themeId"'):'')+
    (editable&&row.value.themeId!==undefined?neoAction(ctx,'清除','data-enhancement-clear="themeId"'):''),row.value.theme!==undefined?'已声明内联主题，不能同时引用共享主题。':undefined);
  return {html:'<section class="neo-fields">'+ref+'</section>'+(theme?.html??'')+presentation.html,
    bind(root:HTMLElement,signal:AbortSignal){theme?.bind(root,signal);presentation.bind(root,signal);}};
}
export function enhancementProperties(ctx:UIContext,row:EntityRow,draft:EntityDraft,editable:boolean,view:AuthorFileView|undefined,
  selection:SpotFunctionSelection|undefined,ctrl:EntityWorkbenchActions){
  const v=row.value,e=ctx.escapeHtml;
  if(selection)return renderWorkingSpotFunctionDetail(ctx,v.addsFunctionalities,selection,false,
    editable?undefined:(_tables,id)=>e(id),editable?(tables,id)=>renderAuthorSemanticReference(ctx,view,tables,id,true):undefined,
    {owner:row.record,index:ctrl.index()});
  const mode=editable?'edit':'locked';
  const attr=(field:string,locked=' readonly')=>'data-enhancement-field="'+field+'"'+(editable?'':locked);
  const pending=(field:string)=>!editable?undefined:draft.inputs.get(field)?.text;
  const stringField=(field:string,label:string,multiline=false)=>neoLine(ctx,field,label,mode,
    neoTextControl(ctx,attr(field),pending(field)??text(v[field]),{multiline}));
  const bool=(field:string,label:string,optional=false)=>neoLine(ctx,field,label,mode,
    neoSelectControl(ctx,attr(field,' disabled'),pending(field)??(v[field]===undefined?'':String(v[field])),
      [...(optional?[{id:'',label:'未声明'}]:[]),{id:'true',label:'是'},{id:'false',label:'否'}]));
  const ref=(field:string,label:string,table:TargetTable)=>neoLine(ctx,field,label,mode,
    refValue(ctx,view,table,text(v[field]))+(editable?neoAction(ctx,'选择','data-enhancement-reference="'+field+'"')
      +(v[field]!==undefined?neoAction(ctx,'清除','data-enhancement-clear="'+field+'"'):''):''));
  const attach=object(v.attachment)?v.attachment:{},kind=text(attach.kind);
  const target=kind==='area'?text(attach.areaId):kind==='spot'?text(attach.spotId):'';
  const attachment=neoLine(ctx,'attachment','挂载类型',mode,neoSelectControl(ctx,'data-enhancement-attachment-kind'+(editable?'':' disabled'),kind,
    [{id:'area',label:'区域'},{id:'spot',label:'设施'},{id:'global',label:'全局'}]))
    +(kind==='area'||kind==='spot'?neoLine(ctx,'attachmentTarget','挂载目标',mode,refValue(ctx,view,kind==='area'?'areas':'spots',target)
      +(editable?neoAction(ctx,'选择','data-enhancement-target="'+kind+'"'):'')):'');
  let tagValue:unknown=v.tags;
  if(pending('tags')!==undefined)try{tagValue=JSON.parse(pending('tags')!);}catch{} // Retain the accepted value when the draft cannot be decoded.
  const tags=Array.isArray(tagValue)?tagValue.map(tag=>Array.isArray(tag)?tag.join(' / '):String(tag)).join('\n'):'';
  const extra=['extra'].filter(field=>v[field]!==undefined);
  return '<div class="neo-fields">'+stringField('name','名称')+stringField('description','说明',true)
    +neoLine(ctx,'tags','标签路径',mode,neoTextControl(ctx,attr('tags'),tags,{multiline:true,placeholder:'每行一个标签路径，以 / 分隔'}))
    +attachment+ref('iconPicId','图标','pics')
    +neoWorldAmountRows(ctx,v.price,'resource-amount','购买价格',editable?{label:'编辑价格',attrs:'data-enhancement-price'}:undefined)
    +bool('autoApply','自动应用')+bool('irreversible','不可撤回',true)
    +neoLine(ctx,'maxStacks','最大叠加层数',mode,neoTextControl(ctx,attr('maxStacks')+' inputmode="numeric"',pending('maxStacks')??String(v.maxStacks??'')))
    +'<section data-neo-enhancement-reveals><h3>信息揭示</h3>'+renderWorkingRevealList(ctx,v.revealTriggers,!!pending('revealTriggers'),'world.reveal',!editable)+(editable&&v.revealTriggers!==undefined?neoAction(ctx,'清除声明','data-enhancement-reveal-clear'):'')+'</section>'
    +(extra.length?'<p class="editor-author-hint">保留原声明：'+e(extra.join('、'))+'。复杂结构请使用原源文件入口。</p>':'')
    +'</div><p role="status" data-enhancement-status></p>';
}

/** A previously changed select may retain its dirty DOM value after a keyed patch.
 * The rendered selected option is the accepted author value, never a modal choice. */
export function syncEnhancementControls(root:HTMLElement){
  for(const select of root.querySelectorAll<HTMLSelectElement>('select[data-enhancement-attachment-kind],select[data-enhancement-field]')){
    const selected=select.querySelector<HTMLOptionElement>('option[selected]');
    if(selected&&select.value!==selected.value)select.value=selected.value;
  }
}

export interface EnhancementPagePort {
  current():boolean;
  commit(field:string,raw:string):string|undefined;
  commitMember(field:string,value:unknown):string|undefined;
  select(value:SpotFunctionSelection|undefined):void;
  report(message:string):void;
}

/** A view adapter only. The exact EntityDraft and transaction remain in EntityWorkbench. */
export function bindEnhancementPage(root:HTMLElement,signal:AbortSignal,ctx:UIContext,ctrl:EntityWorkbenchActions,row:EntityRow,
  selection:SpotFunctionSelection|undefined,port:EnhancementPagePort){
  syncEnhancementControls(root);
  const modal=ctrl.effectEditorModal,original=row.value;
  const active=()=>!signal.aborted&&root.isConnected&&port.current();
  const send=(field:string,raw:string)=>{const error=port.commit(field,raw);if(error)port.report(error);return error;};
  const commitJSON=(field:string,v:unknown)=>send(field,JSON.stringify(v));
  const openTarget=(trigger:HTMLElement,table:TargetTable,title:string,commit:(id:string)=>string|undefined)=>{
    if(!modal||!active())return;
    const rows=targetRows(ctrl,row.record,table);
    if(!rows.length){port.report('当前作者范围内没有可唯一定位的候选。');return;}
    const state:NaviChooserState<Candidate>={
      p:{escape:ctx.escapeHtml,context:ctx,rows:()=>rows,save:()=>false,directory:ctrl.referenceDirectory?.<Candidate>(ctx)},
      f:{key:table,kind:kindForTable[table],label:title,scope:row.record,owner:row.key,values:[],required:true,recent:false},
      rows,matches:query=>naviMatches(rows,query),commit(picked){
        if(!active()||picked.length!==1)return '当前来源已变化，请重新选择。';
        const prior=rows.find(r=>r.value===picked[0]),next=targetRows(ctrl,row.record,table).find(r=>r.value===picked[0]);
        if(!prior||!next||JSON.stringify(prior)!==JSON.stringify(next))return '候选作者声明已变化，请重新选择。';
        const error=commit(picked[0]);if(error)return error;
        modal.close();return '';
      }};
    let binding:ReturnType<typeof bindNaviChooser<Candidate>>|undefined;
    const panel=modal.open({title,appearance:'editor',panelClass:'nv-picker',overlayScrollbar:true,
      returnFocus:()=>trigger.isConnected?trigger:null,onClose:()=>binding?.release(),body:renderNaviChooser(state),
      onAction:action=>{if(action==='apply')binding?.confirm();}});
    binding=bindNaviChooser(panel,state);
  };
  const attachment=(kind:'area'|'spot'|'global',id?:string)=>{
    const prior=object(original.attachment)?{...original.attachment}:{};
    delete prior.areaId;delete prior.spotId;
    return commitJSON('attachment',{...prior,kind,...(kind==='area'?{areaId:id}:kind==='spot'?{spotId:id}:{})});
  };
  const changeAttachment=(trigger:HTMLElement,kind:string)=>{
    if(kind==='area'||kind==='spot')openTarget(trigger,kind==='area'?'areas':'spots','选择'+(kind==='area'?'区域':'设施'),id=>attachment(kind,id));
    else if(kind==='global'&&modal&&active())openStoryEditorDialog(modal,{title:'改为全局强化',body:'<p>不再直接挂载区域或设施。现有目标引用会移除。</p>',
      footer:'<button type="button" class="modal-close">取消</button><button type="button" data-modal-action="commit-global" class="primary-button">确认</button>',
      onAction(action){if(action!=='commit-global')return;const error=active()?attachment('global'):'当前来源已变化。';if(!error)modal.close();else port.report(error);}},trigger);
  };
  const price=(trigger:HTMLElement)=>{
    if(!modal||!active()||original.price!==undefined&&!Array.isArray(original.price))return;
    openWorkingListDialog(modal,ctx,trigger,{kind:'resource-amount',label:'购买价格',path:'price',original:original.price,neo:true,
      choices:authorWorldAssetChoices(ctrl.index(),row.record),commit(value,unresolved){
        if(!active()||unresolved)return '当前来源已变化或费用无效。';
        const valid=new Set(authorWorldAssetChoices(ctrl.index(),row.record)('resource').filter(x=>!x.disabled).map(x=>x.value));
        if(value.some(v=>!object(v)||typeof v.resourceId!=='string'||!valid.has(v.resourceId)))return '资源来源已变化，请重新选择。';
        return original.price===undefined&&!value.length?undefined:commitJSON('price',value);
      }});
  };
  const editReveal=(element:HTMLButtonElement|HTMLSelectElement)=>{
    if(!active()||!element.closest('[data-neo-enhancement-reveals]'))return false;
    if(element.hasAttribute('data-enhancement-reveal-clear')){send('revealTriggers','');return true;}
    editWorkingRevealControl(element,original.revealTriggers,{purpose:'world.reveal',report:port.report,conditionContext:{scope:row.record},
      openCondition:(trigger,options)=>{if(modal&&options)openConditionDialog(modal,ctx,trigger,{...options,directory:ctrl.referenceDirectory?.(ctx),currentContext:()=>({...ctx,authoringProjectIndex:ctrl.index()}),check:()=>active()?undefined:'当前来源已变化。'});},
      commit:rows=>active()?commitJSON('revealTriggers',rows):'当前来源已变化。'});return true;
  };
  const editFunction=(element:HTMLElement)=>{
    if(!active()||original.addsFunctionalities!==undefined&&!Array.isArray(original.addsFunctionalities))return;
    const rows=rowsOf(original.addsFunctionalities),command=element.dataset.spotFunctionCommand;
    const commit=(after:SpotFunctionSelection|null|undefined=selection)=>{
      const error=spotFunctionIssue(ctx,rows,{owner:row.record,index:ctrl.index()});
      if(error){port.report(error);return error;}
      const result=commitJSON('addsFunctionalities',rows);
      if(!result)port.select(after??undefined);
      return result;
    };
    if(command==='add'){
      let i=1;while(rows.some(r=>r?.id==='function_'+i))i++;
      const id='function_'+i;rows.push({id,kind:'parkInit'});commit({index:rows.length-1,id});return;
    }
    const host=element.closest<HTMLElement>('[data-spot-function-row]'),index=Number(host?.dataset.spotFunctionRow),def=rows[index];
    if(!selection||!def||selection.index!==index||selection.id!==def.id||host?.dataset.spotFunctionId!==def.id||rows.filter(r=>r?.id===def.id).length!==1)return;
    if(command==='remove'){rows.splice(index,1);commit(null);return;}
    if(command==='up'||command==='down'){
      const to=index+(command==='up'?-1:1);if(to<0||to>=rows.length)return;
      [rows[index],rows[to]]=[rows[to],rows[index]];commit({index:to,id:String(def.id)});return;
    }
    if(element.hasAttribute('data-working-clear-condition')){delete def.condition;commit();return;}
    if(element.hasAttribute('data-working-condition')&&modal){
      openConditionDialog(modal,ctx,element,{purpose:'spot.function',label:'功能条件',scope:row.record,original:def.condition,
        currentContext:()=>({...ctx,authoringProjectIndex:ctrl.index()}),
        beforeRemove:()=>{},onClose:()=>{},check:()=>active()?undefined:'当前来源已变化。',
        commit:value=>{if(!active())return '当前来源已变化。';def.condition=value;return commit();}});return;
    }
    if(!(element instanceof HTMLInputElement||element instanceof HTMLSelectElement))return;
    const field=element.dataset.spotFunctionField,raw=element.value;
    if(field==='id'){
      if(functionalityIdIssue([{id:raw}])||rows.some((r,i)=>i!==index&&r?.id===raw)){port.report('功能 ID 必须有效且唯一。');return;}
      def.id=raw;commit({index,id:raw});return;
    }
    if(field==='kind'){
      if(!spotFunctionKind(raw)||raw===def.kind)return;
      // Required branch references must be selected before replacing the original branch.
      const next=switchedSpotFunction(def,raw);
      const required=raw==='shop'?{table:'shops' as const,key:'shopId'}:raw==='mapEntry'?{table:'maps' as const,key:'mapId'}
        :raw==='flow'||raw==='clickYield'||raw==='linearYield'?{table:'resourceDefinitions' as const,key:'resource'}:undefined;
      if(required){
        element.value=String(def.kind);
        openTarget(element,required.table,'选择功能目标',id=>{rows[index]={...next,[required.key]:id};return commit();});return;
      }
      rows[index]=next;
    }else if(field&&['requiresOwned','startLevel','mapEntryLabel'].includes(field)&&!raw)delete def[field];
    else if(field==='requiresOwned')def[field]=raw==='true';
    else if(field&&['amount','amountPerLevel','startLevel'].includes(field)){
      try{def[field]=JSON.parse(raw);}catch{port.report('请输入有效数值。');return;}
    }else if(field&&['mapEntryLabel','resource','shopId','mapId'].includes(field))def[field]=raw;
    else return;
    commit();
  };
  root.addEventListener('click',event=>{
    const button=event.target instanceof Element?event.target.closest<HTMLElement>('button'):null;
    if(!button)return;
    if(button.hasAttribute('data-spot-function-open')){
      const index=Number(button.dataset.spotFunctionOpen),id=button.dataset.spotFunctionId;
      const rows=rowsOf(original.addsFunctionalities);
      if(id&&rows[index]?.id===id&&rows.filter(r=>r?.id===id).length===1)port.select({index,id});
      return;
    }
    if(button.hasAttribute('data-spot-function-back')){port.select(undefined);return;}
    if(button.hasAttribute('data-nc-readonly')&&modal){openReadonlyCondition(modal,ctx,button,{scope:row.record});return;}
    if(!active())return;
    if(button instanceof HTMLButtonElement&&(button.hasAttribute('data-enhancement-reveal-clear')||button.hasAttribute('data-world-reveal-action')||button.hasAttribute('data-working-condition')||button.hasAttribute('data-working-clear-condition'))&&editReveal(button))return;
    if(button.hasAttribute('data-enhancement-price'))return price(button);
    const reference=button.dataset.enhancementReference,clear=button.dataset.enhancementClear;
    if(reference==='iconPicId'||reference==='themeId')return openTarget(button,reference==='iconPicId'?'pics':'themes','选择资源',id=>reference==='themeId'?port.commitMember(reference,id):send(reference,id));
    if(clear==='iconPicId'||clear==='themeId'){if(clear==='themeId'){const error=port.commitMember(clear,undefined);if(error)port.report(error);}else send(clear,'');return;}
    if(button.dataset.enhancementTarget)return changeAttachment(button,button.dataset.enhancementTarget);
    if(button.hasAttribute('data-spot-function-command')||button.hasAttribute('data-working-condition')||button.hasAttribute('data-working-clear-condition'))editFunction(button);
  },{signal});
  root.addEventListener('change',event=>{
    const input=event.target;
    if(!(input instanceof HTMLInputElement||input instanceof HTMLSelectElement||input instanceof HTMLTextAreaElement)||!active()||input.disabled)return;
    if(input instanceof HTMLSelectElement&&input.hasAttribute('data-enhancement-attachment-kind')){
      const requested=input.value;input.value=text(object(original.attachment)?original.attachment.kind:undefined);
      if(requested!==input.value)changeAttachment(input,requested);return;
    }
    if(input instanceof HTMLSelectElement&&input.hasAttribute('data-world-reveal-target')&&editReveal(input))return;
    if(input.hasAttribute('data-spot-function-field'))return editFunction(input);
    const field=input.dataset.enhancementField,raw=input.value;
    if(field==='name'||field==='description'){send(field,raw);return;}
    if(field==='tags'){commitJSON('tags',raw.split(/\r?\n/).filter(line=>line.trim()).map(line=>line.split('/').map(x=>x.trim())));return;}
    if(field==='maxStacks'||field==='irreversible'||field==='autoApply')send(field,raw);
  },{signal});
}
