import type {UIContext} from '../runtime/context';
import type {PackCatalogReadModel} from '../../arona-clicker/contracts/runtime/runtime';
import type {RuntimeWorkingCopyPort} from '../../arona-clicker/runtime/runtime-ui-host';
import type {AuthorFileView} from '../workspace/author-file-versions';
import type {WorldBrowseInstance} from './world-browser-provider';
import type {OpenDeviceQuery,OpenWorldAction,OpenWorldCondition,OpenWorldList,OnWorldCreated} from './world-edit-ports';
import type {WorldNeoDefaultsPort} from './neo-world-defaults';
import {projectRecord} from '../../data-services/datapack/project-source';
import {neoAction} from '../components/shared/neo-controls';
import {bindNavi,type NaviItem,type NaviProvider} from '../components/shared/navi';
import type {ModalManager} from '../interaction/modal';
import {renderEntityNaviCard} from '../components/shared/navi-entity-presentation';
import {createEditorWorkspaceColumn} from '../workspace/editor-workspace-frame';
import {neoDocumentColumns} from '../workspace/neo-document-columns';
import {patchEditorDOM} from '../workspace/editor-dom';
import {authorConflictControls} from '../workspace/author-save-conflicts';
import {workingDefinitionButton} from '../workspace/pack-working-definitions';
import {authorViewSaveLabel,readAuthorViewSaveState} from '../workspace/author-view-save';
import {runtimeWorldPack} from '../workspace/runtime-pack-source';
import {bindWorldEditor} from './world-browser-bindings';
import {worldDefaults,worldTables,worldWorkingFields,worldFieldValue,mountedWorldSaves,worldSaveButtonLabel,type WorldFields} from './world-edit-model';
import {worldNeoPages,worldPage,selectWorldPage,renderNeoWorldPage,renderNeoWorldInfo,worldNeoReferenceRows,worldNeoReferenceTables} from './neo-world-pages';
import '../css/neo-world.css';
function resolve(ctx:UIContext,session:WorldBrowseInstance,copies?:RuntimeWorkingCopyPort,view?:AuthorFileView):{working:WorldFields;readOnly:boolean;source:string;version:string}|undefined{
 const {target,packRecordId}=session.state.provider;if(!target)return;
 const table=worldTables[target.kind],d=view?.declaration;
 const defaults=table==='spots'?undefined:worldDefaults[table];
 const query=ctx.game as Partial<PackCatalogReadModel>;
 const pack=packRecordId?query.getPackRecord?.(packRecordId):undefined;
 const label=pack?pack.manifest.name+' · '+pack.manifest.version:packRecordId??'当前运行';
 if(d&&d.mode!=='current'){
  const value=projectRecord(d.value);
  if(d.unavailable||d.key.type!==table||d.key.id!==target.id||d.source?.recordId!==packRecordId||value?.id!==target.id||!d.source)return;
  return {working:{table,path:d.source.path,value:{...value,id:target.id},defaults,children:[],hasPending:()=>undefined},readOnly:true,source:d.source.label??label,version:d.mode==='baseline'?'上一大版本':'上次可运行'};
 }
 const working=worldWorkingFields(session,copies);
 if(working)return {working,readOnly:!(view?.canWrite()??true),source:label+' · 编辑态',version:'工作文件'};
 if(packRecordId&&copies?.owns(packRecordId))return; // A missing or ambiguous author declaration must not fall back to player data.
 if(packRecordId&&runtimeWorldPack(ctx,target)===packRecordId){
  const value=projectRecord(ctx.game.registry[table].get(target.id));
  if(value?.id===target.id)return {working:{table,path:'',value:{...value,id:target.id},defaults,children:[],hasPending:()=>undefined},readOnly:true,source:label+' · 当前运行来源',version:'当前运行内容'};
 }
}
function naviProvider(ctx:UIContext,session:WorldBrowseInstance,copies:RuntimeWorkingCopyPort|undefined,view:AuthorFileView|undefined,port:WorldNeoDefaultsPort,write?:(name:string,value:string)=>boolean,active=()=>true):NaviProvider<NaviItem>{
 const scope=()=>{
  const fresh=port.view(),working=worldWorkingFields(session,copies);
  if(!working||view&&fresh.generation!==view.generation||!active())return;
  return {fresh,working};
 };
 const rows=(f:{key:string;scope:string;owner:string})=>{
  const found=scope();if(!found||found.working.copy.recordId!==f.scope||found.working.value.id!==f.owner)return [];
  const {working,fresh}=found,index=port.index?.()??ctx.authoringProjectIndex;
  const table=worldNeoReferenceTables(f.key);
  return worldNeoReferenceRows({...ctx,authoringProjectIndex:index},working,fresh,f.key).flatMap(c=>{
   const target=table&&fresh.semanticReference?.resolve(table,c.id);
   return target?.kind==='one'?[{value:c.id,label:c.label,source:target.owner,path:target.path,occurrence:target.occurrence,description:c.id,disabled:c.disabled}]:[];
  });
 };
 return {escape:ctx.escapeHtml,context:ctx,modal:port.modal as ModalManager,rows,
  save(f,values){const current=scope();if(!write||f.readOnly||values.length>1||!current?.fresh.canWrite()||current.working.copy.recordId!==f.scope||current.working.value.id!==f.owner)return false;
   if(values.length&&!rows(f).some(r=>r.value===values[0]&&!r.disabled)||!values.length&&f.required)return false;
   return write(f.key,values[0]??'');
  },
  canBrowse(item){return !!port.openReference&&!!item.source;},
  browse(f,item){const now=scope(),tables=worldNeoReferenceTables(f.key),target=tables&&now?.fresh.semanticReference?.resolve(tables,item.value);
   if(target?.kind==='one'&&target.owner===item.source&&target.path===item.path&&target.occurrence===item.occurrence)port.openReference?.(target.owner,target.content.type,target.content.id);
  },
  card(f,item){const table=worldNeoReferenceTables(f.key),target=table&&port.view().semanticReference?.resolve(table,item.value);
   const kind=target?.kind==='one'?(target.content.type==='stories'?'story':target.content.type==='activeStories'?'activeEntry':target.content.type==='inits'?'init':target.content.type==='areas'?'area':target.content.type==='areaMaps'?'areaMap':target.content.type==='colorGroups'?'colorGroup':'other'):'other';
   return renderEntityNaviCard(ctx,{kind},item);
  }
 };
}
export function createNeoWorldDocument(ctx:UIContext,session:WorldBrowseInstance,copies?:RuntimeWorkingCopyPort,view?:AuthorFileView,port?:WorldNeoDefaultsPort,commands?:{
 onSaveError?:(message:string)=>void;openCondition?:OpenWorldCondition;openList?:OpenWorldList;openAction?:OpenWorldAction;onCreated?:OnWorldCreated;openDeviceQuery?:OpenDeviceQuery;
}){
 const target=session.state.provider.target;if(!target)return [];
 const table=worldTables[target.kind],active=worldPage(session,table),binding=session.id+':'+(view?.generation??0);
 const data=resolve(ctx,session,copies,view),title=String(data?.working.value.name??target.id);
 const live=()=>port?.view()??view;
 const get=()=>resolve(ctx,session,copies,live());
 const actions=()=>{
  const d=get(),w=d?.working;if(!w?.copy||d?.readOnly||!copies)return '';
  const state=mountedWorldSaves.get(session.state)?.state(w.copy)??readAuthorViewSaveState(copies,w.copy);
  return '<section class="neo-world-document-actions"><span role="status" data-ias-save-status>'+ctx.escapeHtml(authorViewSaveLabel(state))+'</span>'+neoAction(ctx,worldSaveButtonLabel(state),'data-ias-save-action'+(state.kind==='conflict'?' disabled':''))
   +'<details class="neo-world-document-more"><summary>文档操作</summary>'+neoAction(ctx,'新增'+({inits:'世界线',areas:'区域',spots:'地点'}[table]),'data-working-init-action="create"')
   +(w.copy.entityFileMod&&table!=='spots'?neoAction(ctx,'新增下属'+(table==='inits'?'区域':'地点'),'data-working-init-action="create-child"'):'')
   +workingDefinitionButton(ctx,w.copy.recordId,table,target.id)+neoAction(ctx,'删除','data-working-init-action="remove"',{danger:true})+authorConflictControls+'</details></section>';
 };
 const main=()=>{
  const d=get();if(!d)return '<p role="status">当前声明无法读取。请核对所选来源与版本。</p>';
  return renderNeoWorldPage(ctx,d.working,worldPage(session,table),live(),d.readOnly,session.state.neoFunction,port?naviProvider(ctx,session,copies,live(),port):undefined);
 };
 const right=()=>{const d=get();return d?renderNeoWorldInfo(ctx,d.working,live(),d.source,d.version):'<p role="status">所选来源不可用。</p>';};
 const col=(slot:'center'|'right')=>createEditorWorkspaceColumn(ctx,{slot,key:slot==='center'?'editor-content':'editor-inspector',hostId:slot==='center'?'world-detail':'world-review',workspaceOwner:'world-editor',themeScope:slot+'.world-editor',title:slot==='center'?title:'声明信息',bindingKey:binding+':'+slot,content:'',footer:slot==='center'?actions()||undefined:undefined});
 const refresh=()=>port?.refresh?.();
 return neoDocumentColumns(ctx,{key:'neo-ias',tabs:data?{group:'world-editor-page',label:'声明编辑页',items:worldNeoPages(table),active,select(page){selectWorldPage(session,page);session.state.neoFunction=undefined;refresh();}}:undefined,
 center:{column:col('center'),label:'主体编辑',viewportClass:'neo-world-page',body:'<section data-world-detail><div data-ias-working-fields>'+main()+'</div></section>',
 bind(root,signal){
  root.addEventListener('click',event=>{
   const trigger=event.target instanceof Element?event.target.closest<HTMLButtonElement>('button'):null;
   if(!trigger||signal.aborted||!root.contains(trigger))return;
   if(trigger.hasAttribute('data-spot-function-open')){
    const d=get(),list=d&&worldFieldValue(d.working,'functionalities'),index=Number(trigger.dataset.spotFunctionOpen),id=trigger.dataset.spotFunctionId;
    if(!id||!Array.isArray(list)||projectRecord(list[index])?.id!==id)return;
    session.state.neoFunction={index,id};refresh();
   }else if(trigger.hasAttribute('data-spot-function-back')){session.state.neoFunction=undefined;refresh();}
   else if(trigger.hasAttribute('data-nc-readonly'))commands?.openCondition?.(trigger);
  },{signal});
  if(!copies||data?.readOnly||!data?.working.copy)return;
  return bindWorldEditor(ctx,session,copies,root,signal,main,view,commands?.onSaveError,commands?.openCondition,commands?.openList,commands?.openAction,commands?.onCreated,commands?.openDeviceQuery,port,port?write=>bindNavi(root,naviProvider(ctx,session,copies,view,port,write,()=>!signal.aborted&&root.isConnected)):undefined);
 }},
 right:{column:col('right'),label:'声明信息与关系',viewportClass:'neo-world-info',body:'<section data-neo-world-info>'+right()+'</section>',bind(root,signal){
 const record=session.state.provider.packRecordId;if(!copies||!record||data?.readOnly)return;
 return copies.subscribe(record,()=>{if(signal.aborted||!root.isConnected)return;const host=root.querySelector<HTMLElement>('[data-neo-world-info]');if(host){const next=host.cloneNode(false) as HTMLElement;next.innerHTML=right();patchEditorDOM(host,next,()=>{});}});
 }}});
}
