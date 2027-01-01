import { createAndAttachPlayResource } from '../../data-services/datapack/working-play-presentation';
import { readPictureUrl } from '../workspace/pic-preview';
import type { PlayPresentation } from '../../data-services/contracts/play-view';
import { neoPlayFields } from '../workspace/neo-play-fields';
import type { PlayViewDef } from '../../data-services/contracts/play-view';
import {authorReferenceCandidates,hasHistoricalAuthorReference} from '../workspace/author-semantic-reference';
import {worldRuleWitness} from './neo-world-rules';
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
import {renderEditorPictureThumbnail} from '../components/shared/editor-picture-thumbnail';
import {resolveEntityDocument} from '../workspace/entity-document';
import {picturePreviewOf,mountPicGallery} from '../workspace/pic-gallery';
import {authorThemeValidationContext,neoThemeFields} from '../workspace/neo-theme-fields';
import {neoEntityPresentation} from '../workspace/neo-entity-presentation';
import {changeWorkingMember} from '../../data-services/datapack/working-members';
import type {DatapackListField} from '../../data-services/datapack/fragment-parser';
import type {ColorGroupDef} from '../../data-services/contracts/color';
import {createEditorWorkspaceColumn} from '../workspace/editor-workspace-frame';
import {neoDocumentColumns} from '../workspace/neo-document-columns';
import {patchEditorDOM} from '../workspace/editor-dom';
import {authorConflictControls} from '../workspace/author-save-conflicts';
import {workingDefinitionButton} from '../workspace/pack-working-definitions';
import {authorViewSaveLabel,readAuthorViewSaveState} from '../workspace/author-view-save';
import {runtimeWorldPack} from '../workspace/runtime-pack-source';
import {bindWorldEditor} from './world-browser-bindings';
import {worldDefaults,worldTables,worldWorkingFields,worldFieldValue,mountedWorldSaves,worldSaveButtonLabel,acceptedWorldViewEdits,type WorldFields} from './world-edit-model';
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
function authorPicture(ctx:UIContext,port:WorldNeoDefaultsPort|undefined,record:string,id:string,path?:string,className='nv-picture'){
 const sources=port?.pictures;if(!sources)return;
 const row=resolveEntityDocument(sources,{record,table:'pics',key:id});
 if(!row||path&&row.path!==path)return;
 const preview=picturePreviewOf(sources,row);return preview&&renderEditorPictureThumbnail(ctx.escapeHtml,preview,className);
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
   return target?.kind==='one'?[{value:c.id,label:c.label,source:target.owner,path:target.path,occurrence:target.occurrence,revision:target.revision,description:c.id,disabled:c.disabled}]:[];
  });
 };
 return {escape:ctx.escapeHtml,context:ctx,modal:port.modal as ModalManager,rows,
  directory:port.referenceDirectory?(field,items)=>{
   const directory=port.referenceDirectory!<NaviItem>(ctx),main=directory(field,items);
   if(field.key!=='startStoryId')return main;
   const activeEntry=directory({...field,kind:'activeEntry'},items);
   return main&&activeEntry?{...main,item:node=>main.item(node)??activeEntry.item(node)}:main??activeEntry;
  }:undefined,
  save(f,values){const current=scope();if(!write||f.readOnly||values.length>1||!current?.fresh.canWrite()||current.working.copy.recordId!==f.scope||current.working.value.id!==f.owner)return false;
   if(values.length&&!rows(f).some(r=>r.value===values[0]&&!r.disabled)||!values.length&&f.required)return false;
   return write(f.key,values[0]??'');
  },
  canBrowse(item){return !!port.openReference&&!!item.source;},
  browse(f,item){const now=scope(),tables=worldNeoReferenceTables(f.key),target=tables&&now?.fresh.semanticReference?.resolve(tables,item.value);
   if(target?.kind==='one'&&target.owner===item.source&&target.path===item.path&&target.occurrence===item.occurrence)port.openReference?.(target.owner,target.content.type,target.content.id);
  },
  card(f,item){const table=worldNeoReferenceTables(f.key),target=table&&port.view().semanticReference?.resolve(table,item.value);
   if(target?.kind==='one'&&target.content.type==='pics'&&target.owner===item.source&&target.path===item.path){
    const art=authorPicture(ctx,port,target.owner,item.value,target.path);
    if(art)return `<span class="nv-visual">${art}<span>${ctx.escapeHtml(item.label)}<code>${ctx.escapeHtml(item.value)}</code></span></span>`;
   }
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
 const data=resolve(ctx,session,copies,view);
 const live=()=>port?.view()??view;
 const get=()=>resolve(ctx,session,copies,live());
 const visual=(d:NonNullable<ReturnType<typeof get>>,commit:(key:string,value:unknown,root:HTMLElement,localGroup?:string)=>string|undefined,createRelated?:Parameters<typeof neoPlayFields>[1]['createRelated'])=>{
  const w=d.working,owner=w.copy?.recordId;
  const historical=hasHistoricalAuthorReference(live());
  const index=()=>historical?undefined:port?.index?port.index():ctx.authoringProjectIndex;
  const rowsFor=(table:DatapackListField)=>owner?authorReferenceCandidates(index(),owner,[table]):[];
  const group=(id:string):ColorGroupDef|undefined=>{const found=owner&&index()?.resolveReference(owner,['colorGroups'],id);return found&&found.kind==='unique'?found.row.declaration.record.value as ColorGroupDef:undefined;};
  let art:string|undefined;
  if(owner&&!d.readOnly){const pic=w.value.coverPicId??w.value.iconPicId;const resolved=typeof pic==='string'&&live()?.semanticReference?.resolve(['pics'],pic);
   if(resolved&&resolved.kind==='one')art=authorPicture(ctx,port,resolved.owner,String(pic),resolved.path,'neo-world-identity-picture');}
  const theme=neoThemeFields(ctx,{row:{table:w.table,key:String(w.value.id),value:w.value},editable:!d.readOnly&&!!owner&&!w.hasPending('theme'),commit,rowsFor,group});
  const presentation=neoEntityPresentation(ctx,{value:w.value,editable:!d.readOnly&&!!owner&&!w.hasPending('presentation'),commit:(value,root,group)=>commit('presentation',value,root,group),rowsFor,
   condition:port?.modal?{modal:port.modal as ModalManager,scope:owner??session.state.provider.packRecordId??'',directory:port.referenceDirectory?.(ctx),currentContext:()=>({...ctx,authoringProjectIndex:port.index?port.index():ctx.authoringProjectIndex})}:undefined});
  const play=w.table==='areas'||w.table==='inits'?neoPlayFields(ctx,{value:w.value,owner:String(w.value.id),record:owner??'',editable:!d.readOnly&&!!owner&&!w.hasPending('playPresentation'),rowsFor,
   resolveView:id=>{const found=owner&&index()?.resolveReference(owner,['views'],id);return found&&found.kind==='unique'?found.row.declaration.record.value as PlayViewDef:undefined;},
   resolveDefinition:(table,id)=>{const found=owner&&index()?.resolveReference(owner,[table],id);return found&&found.kind==='unique'?found.row.declaration.record.value:undefined;},
   commit,createRelated:w.copy?.entityFileMod?(createRelated??(()=> '当前作者来源已变化。')):undefined,
   pictureUrl:port?.pictures?async id=>{const source=owner&&live()?.semanticReference?.resolve(['pics'],id);if(!source||source.kind!=='one')return;const row=resolveEntityDocument(port.pictures!,{record:source.owner,table:'pics',key:id});if(row&&row.path===source.path)return readPictureUrl(port.pictures!,row);}:undefined,
   modal:historical?undefined:port?.modal as ModalManager|undefined,directory:historical?undefined:port?.referenceDirectory?.(ctx),browse:(table,item)=>{if(item.source)port?.openReference?.(item.source,table,item.value);}}):undefined;
  return {art,theme,presentation,play};
 };
 const actions=()=>{
  const d=get(),w=d?.working;if(!w?.copy||d?.readOnly||!copies)return '';
  const state=mountedWorldSaves.get(session.state)?.state(w.copy)??readAuthorViewSaveState(copies,w.copy);
  return '<section class="neo-document-actions neo-world-document-actions"><span role="status" data-ias-save-status>'+ctx.escapeHtml(authorViewSaveLabel(state))+'</span>'+neoAction(ctx,worldSaveButtonLabel(state),'data-ias-save-action'+(state.kind==='conflict'?' disabled':''))
   +'<details class="neo-world-document-more"><summary>文档操作</summary>'+neoAction(ctx,'新增'+({inits:'世界线',areas:'区域',spots:'地点'}[table]),'data-working-init-action="create"')
   +(w.copy.entityFileMod&&table!=='spots'?neoAction(ctx,'新增下属'+(table==='inits'?'区域':'地点'),'data-working-init-action="create-child"'):'')
   +workingDefinitionButton(ctx,w.copy.recordId,table,target.id)+neoAction(ctx,'删除','data-working-init-action="remove"',{danger:true})+authorConflictControls+'</details></section>';
 };
 const main=()=>{
  const d=get();if(!d)return '<p role="status">当前声明无法读取。请核对所选来源与版本。</p>';
  const page=worldPage(session,table),v=page==='basic'?visual(d,()=>undefined):undefined;
  return (!d.readOnly?'<p role="status" data-world-local-status>'+(session.state.localInput?.pending?'存在未确认的局部输入。':'')+'</p>'+neoAction(ctx,'放弃未提交输入','data-world-local-discard'+(session.state.localInput?.pending?'':' hidden')):'')+renderNeoWorldPage(ctx,d.working,page,live(),d.readOnly,session.state.neoFunction,port?naviProvider(ctx,session,copies,live(),port):undefined,v&&{art:v.art,theme:v.theme?.html,presentation:v.presentation.html,play:v.play?.html});
 };
 const right=()=>{const d=get();return d?renderNeoWorldInfo(ctx,d.working,live(),d.source,d.version):'<p role="status">所选来源不可用。</p>';};
 const col=(slot:'center'|'right')=>createEditorWorkspaceColumn(ctx,{slot,key:slot==='center'?'editor-content':'editor-inspector',hostId:slot==='center'?'world-detail':'world-review',workspaceOwner:'world-editor',themeScope:slot+'.world-editor',title:slot==='center'?({inits:'世界线编辑',areas:'区域编辑',spots:'地点编辑'}[table]):'声明信息与关系',bindingKey:binding+':'+slot,content:'',footer:slot==='center'?actions()||undefined:undefined});
 const refresh=()=>port?.refresh?.();
 return neoDocumentColumns(ctx,{key:'neo-ias',tabs:data?{group:'world-editor-page',label:'声明编辑页',items:worldNeoPages(table),active,select(page){if(session.state.localInput?.composing)return;selectWorldPage(session,page);session.state.neoFunction=undefined;refresh();}}:undefined,
 center:{column:col('center'),label:'主体编辑',viewportClass:'neo-world-page',body:'<section data-world-detail><div data-ias-working-fields>'+main()+'</div></section>',
 bind(root,signal){
  if(port?.pictures)mountPicGallery(root,port.pictures,signal);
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
  const release=bindWorldEditor(ctx,session,copies,root,signal,main,view,commands?.onSaveError,commands?.openCondition,commands?.openList,commands?.openAction,commands?.onCreated,commands?.openDeviceQuery,port,port?write=>bindNavi(root,naviProvider(ctx,session,copies,view,port,write,()=>!signal.aborted&&root.isConnected)):undefined);
  let visualBinding:AbortController|undefined;
  const bindVisual=()=>{
   visualBinding?.abort();if(signal.aborted||worldPage(session,table)!=='basic')return;
   const opened=get(),w=opened?.working;if(!opened||opened.readOnly||!w?.copy)return;
   visualBinding=new AbortController();
   const witness=worldRuleWitness(worldWorkingFields(session,copies));
   const commit=(key:string,value:unknown,controlRoot:HTMLElement,localGroup?:string):string|undefined=>{
    const latest=get();if(signal.aborted||!controlRoot.isConnected||!latest||latest.readOnly||!live()?.canWrite()||latest.working.copy!==w.copy||latest.working.value.id!==w.value.id||latest.working.path!==w.path||w.hasPending(key))return '当前作者来源或修订已变化，请重新打开。';
    if(session.state.localInput&&!session.state.localInput.permits(localGroup,witness))return '请先确认或放弃未完成的局部编辑。';
    if(key!=='theme'&&key!=='presentation'&&key!=='playPresentation')return '该成员不属于表现编辑。';
    try{const next=changeWorkingMember(copies,w.copy!,{table:w.table,id:String(w.value.id),path:w.path},(value===undefined?{kind:'clear',field:key}:{kind:'set',field:key,value}) as never,authorThemeValidationContext(port?.index?port.index():ctx.authoringProjectIndex,w.copy!.recordId));if(next!==w.copy)acceptedWorldViewEdits.set(session.state,next);if(localGroup)session.state.localInput?.accept(localGroup);refresh();}
    catch(error){return error instanceof Error?error.message:String(error);}
   };
   const createRelated:NonNullable<Parameters<typeof neoPlayFields>[1]['createRelated']>=(table,suffix,fields,next)=>{
    const latest=get();if(signal.aborted||!root.isConnected||!latest||latest.readOnly||!live()?.canWrite()||latest.working.copy!==w.copy||latest.working.path!==w.path||latest.working.value.id!==w.value.id||w.hasPending('playPresentation'))return '来源或修订已变化，未创建资源。';
    if(session.state.localInput?.pending)return '请先确认或放弃当前字段输入。';
    if(w.table!=='areas'&&w.table!=='inits')return '当前宿主不支持此操作。';
    try{const result=createAndAttachPlayResource(copies,w.copy!,{table:w.table,path:w.path,id:String(w.value.id),pointer:w.pointer,original:w.value.playPresentation as PlayPresentation|undefined},table,suffix,fields,next);
     acceptedWorldViewEdits.set(session.state,result);refresh();
    }catch(error){return error instanceof Error?error.message:String(error);}
   };
   const v=visual(opened,commit,createRelated);v.theme?.bind(root,visualBinding.signal);v.presentation.bind(root,visualBinding.signal);v.play?.bind(root,visualBinding.signal);
  };
  bindVisual();const unsubscribe=copies.subscribe(data.working.copy.recordId,bindVisual);
  return {afterContentUpdate(){release?.afterContentUpdate();bindVisual();},dispose(){visualBinding?.abort();unsubscribe();release?.();}};
 }},
 right:{column:col('right'),label:'声明信息与关系',viewportClass:'neo-world-info',body:'<section data-neo-world-info>'+right()+'</section>',bind(root,signal){
 const record=session.state.provider.packRecordId;if(!copies||!record||data?.readOnly)return;
 return copies.subscribe(record,()=>{if(signal.aborted||!root.isConnected)return;const host=root.querySelector<HTMLElement>('[data-neo-world-info]');if(host){const next=host.cloneNode(false) as HTMLElement;next.innerHTML=right();patchEditorDOM(host,next,()=>{});}});
 }}});
}
