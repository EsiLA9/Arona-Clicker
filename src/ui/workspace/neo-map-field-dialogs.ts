import type { UIContext } from '../runtime/context';
import type { EntityWorkbenchActions } from './entity-sources';
import { entityRows } from './entity-document';
import { bindNaviChooser, naviMatches, renderNaviChooser, naviIdentity, type NaviItem, type NaviChooserState } from '../components/shared/navi';
import { entityNaviIcon,renderEntityNaviCard } from '../components/shared/navi-entity-presentation';
import { openConditionDialog } from '../components/shared/conditions/dialog';
import type { Condition, ConditionGroup } from '../../engine/types/expression';
import { isWorldCondition } from '../../data-services/registry/world-reveal-validation';

type MapReferenceTable='areas'|'areaMaps'|'inits'|'enhancements'|'pics'|'themes';
type Options={required?:boolean;atlas?:boolean};
const kinds={areas:'area',areaMaps:'areaMap',inits:'init',enhancements:'enhancement',pics:'image',themes:'theme'} as const;
const labels={areas:'区域',areaMaps:'地图',inits:'世界线',enhancements:'全局强化',pics:'图片',themes:'主题'} as const;

/** Only current authoring declarations in the source's reference scope can be chosen. */
export function mapReferenceCandidates(ctrl:EntityWorkbenchActions,scope:string,table:MapReferenceTable,options:Options={}):NaviItem[]{
  const index=ctrl.index();
  if(!index)return [];
  const rows=entityRows(ctrl,[table]);
  return rows.filter(row=>table==='areaMaps'?(row.value.type==='atlas')===!!options.atlas:
    table==='enhancements'?(row.value.attachment as {kind?:unknown}|undefined)?.kind==='global':true).map(row=>{
    const hit=index.resolveReference(scope,[table],row.key);
    const disabled=hit.kind!=='unique'||hit.row.recordId!==row.record||hit.row.declaration.state==='duplicate';
    return {value:row.key,label:row.label,source:row.record,sourceLabel:row.source,path:row.path,
      occurrence:hit.kind==='unique'?hit.row.declaration.record.occurrenceId:undefined,disabled,
      warning:disabled?'当前作者来源无法唯一引用此对象。':undefined,preferred:row.record===scope};
  });
}

export function pickMapReference(ctx:UIContext,ctrl:EntityWorkbenchActions,scope:string,trigger:HTMLElement,
  table:MapReferenceTable,current:string|undefined,commit:(id:string)=>void,options:Options={}):void {
  const active=ctrl.captureView(), modal=ctrl.files.modal;
  const candidates=()=>mapReferenceCandidates(ctrl,scope,table,options);
  const rows=candidates();
  const live=()=>trigger.isConnected&&active();
  const state:NaviChooserState<NaviItem>={
    f:{key:'map-reference:'+table,kind:kinds[table],label:labels[table],scope,owner:'area-map-node',values:current?[current]:[],required:options.required!==false},
    p:{escape:ctx.escapeHtml,context:ctx,rows:candidates,save:()=>false,icon:entityNaviIcon,directory:ctrl.referenceDirectory?.(ctx),
      card:(field,item)=>renderEntityNaviCard(ctx,field,item)},
    rows,matches:query=>naviMatches(rows,query),
    commit(values){
      if(!live())return '编辑位置已变化，请重新选择。';
      const id=values[0]??'';
      if(!id&&options.required!==false)return '请选择目标。';
      if(id){
        const before=rows.filter(r=>r.value===id&&!r.disabled),after=candidates().filter(r=>r.value===id&&!r.disabled);
        if(before.length!==1||after.length!==1||naviIdentity(before[0])!==naviIdentity(after[0]))return '引用来源已变化，请重新选择。';
      }
      try{commit(id);modal.close();return '';}catch(error){return error instanceof Error?error.message:String(error);}
    }
  };
  let binding:ReturnType<typeof bindNaviChooser<NaviItem>>|undefined;
  const panel=modal.open({title:'选择'+labels[table],appearance:'editor',panelClass:'nv-picker',overlayScrollbar:true,
    returnFocus:()=>trigger.isConnected?trigger:null,onClose:()=>binding?.release(),body:renderNaviChooser(state),
    onAction:action=>{if(action==='apply')binding?.confirm();}});
  binding=bindNaviChooser(panel,state);
}

export function editMapCondition(ctx:UIContext,ctrl:EntityWorkbenchActions,scope:string,trigger:HTMLElement,
  original:Condition|ConditionGroup|undefined,commit:(value:ConditionGroup)=>void):void {
  const modal=ctrl.effectEditorModal;
  if(!modal){ctrl.files.toast('条件编辑器不可用。','error');return;}
  const active=ctrl.captureView();
  const currentContext=()=>({...ctx,authoringProjectIndex:ctrl.index()});
  openConditionDialog(modal,currentContext(),trigger,{purpose:'area.enter',label:'节点行动条件',
    original,scope,currentContext,directory:ctrl.referenceDirectory?.(ctx),beforeRemove:()=>{},onClose:()=>{},
    check:()=>active()&&trigger.isConnected?undefined:'编辑位置已变化，请重新打开。',
    commit(value){
      if(!active()||!trigger.isConnected)return '编辑位置已变化，请重新打开。';
      if(!isWorldCondition(value))return '请提供有效且非空的地图条件。';
      try{commit(value);return undefined;}catch(error){return error instanceof Error?error.message:String(error);}
    }});
}

type Landing={graphId:string;nodeId:string};
/** First choose a graph, then a unique declared landing. Neither step writes before confirmation. */
export function pickMapLanding(ctx:UIContext,ctrl:EntityWorkbenchActions,scope:string,trigger:HTMLElement,
  current:Landing|undefined,commit:(value:Landing|undefined)=>void):void {
  const active=ctrl.captureView(),modal=ctrl.files.modal;
  const live=()=>trigger.isConnected&&active();
  const openNode=(graphId:string)=>{
    if(!live())return;
    const read=()=>{
      const result=ctrl.index()?.resolveReference(scope,['areaMaps'],graphId);
      if(result?.kind!=='unique')return undefined;
      const raw=result.row.declaration.record.value as {type?:unknown;nodes?:{id:string;name?:string}[]};
      if(raw.type!=='atlas'||!Array.isArray(raw.nodes))return undefined;
      const keys=new Set<string>(),duplicates=new Set<string>();
      for(const n of raw.nodes){if(keys.has(n.id))duplicates.add(n.id);keys.add(n.id);}
      const rows=raw.nodes.map((n,i)=>({value:n.id,label:n.name||n.id,source:result.row.recordId,
        path:result.row.declaration.record.source.path,occurrence:JSON.stringify([graphId,i]),disabled:duplicates.has(n.id),
        warning:duplicates.has(n.id)?'局部 ID 重复，不能选择。':undefined}));
      return {rows,identity:JSON.stringify([result.row.recordId,result.row.revision,result.row.declaration.record.occurrenceId,raw])};
    };
    const before=read();
    if(!before){ctrl.files.toast('星图来源不可用。','error');return;}
    const rows=before.rows;
    const state:NaviChooserState<NaviItem>={
      f:{key:'map-landing',kind:'areaMapNode',label:'星图落点',scope,owner:graphId,
        values:current?.graphId===graphId?[current.nodeId]:[],required:true,recent:false},
      p:{escape:ctx.escapeHtml,context:ctx,rows:()=>rows,save:()=>false,icon:entityNaviIcon},
      rows,matches:query=>naviMatches(rows,query),
      commit(values){
        const nodeId=values[0],fresh=read();
        if(!live()||fresh?.identity!==before.identity||rows.filter(n=>!n.disabled&&n.value===nodeId).length!==1)
          return '目标落点或来源已变化，请重新选择。';
        try{commit({graphId,nodeId});modal.close();return '';}catch(error){return error instanceof Error?error.message:String(error);}
      }
    };
    let binding:ReturnType<typeof bindNaviChooser<NaviItem>>|undefined;
    const panel=modal.open({title:'选择星图落点',appearance:'editor',panelClass:'nv-picker',overlayScrollbar:true,
      returnFocus:()=>trigger.isConnected?trigger:null,onClose:()=>binding?.release(),body:renderNaviChooser(state),
      onAction:action=>{if(action==='apply')binding?.confirm();}});
    binding=bindNaviChooser(panel,state);
  };
  pickMapReference(ctx,ctrl,scope,trigger,'areaMaps',current?.graphId,id=>{
    if(!id){commit(undefined);return;}
    // The graph chooser closes itself first. Keep both decisions local until landing confirmation.
    queueMicrotask(()=>openNode(id));
  },{required:false,atlas:true});
}
