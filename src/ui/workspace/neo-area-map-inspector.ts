import { patchEditorDOM } from './editor-dom';
import { editorLayout } from './editor-workspace';
import type { MapViewMemory } from './neo-area-map';
import type { UIContext } from '../runtime/context';
import { neoAction,neoLine,neoValue,neoSelectControl,neoTextControl } from '../components/shared/neo-controls';
import { renderReferenceLabel } from '../components/shared/reference-preview';
import { neoRelationCard,neoRelationRow } from '../components/shared/neo-relation-card';
import { renderWorkspaceTitlebar } from '../components/shared/workspace-titlebar';
import { switchTabs } from '../components/shared/switch-tabs';
import { bindOverlayScrollbars,renderOverlayViewport } from '../interaction/overlay-scrollbar';
import { buildConditionView,renderConditionTree } from '../presentation/condition-presentation';
import type { AuthorFileView } from './author-view-contracts';
import { renderAuthorSemanticReference } from './author-semantic-reference';
import { createEditorWorkspaceColumn } from './editor-workspace-frame';
import type { projectAuthorMap } from './area-map-projection';
import {areaMapTypes,areaMapFunctionKinds,nextMapFunctionId,mapNodeShapes,atlasStarMotions,atlasStarDepths,expandMapDiscovery} from '../../data-services/contracts/area-map';
import {pickMapDiscovery,discoverySummary} from './neo-map-discovery-picker';
import type {AreaMapDef,AreaMapNodeDef,AreaMapNodeFunction,MapNodeDiscovery} from '../../data-services/contracts/area-map';
import type {WorldInformationTarget} from '../../engine/contracts/world-information';
import {openMapNodeIdentity} from './neo-map-node-identity';
import {neoInsertionPoint,neoRowActions,bindNeoCollection} from '../story-editor/neo-collection';
import {pickMapReference,editMapCondition,pickMapLanding} from './neo-map-field-dialogs';
import type {EntityWorkbenchActions} from './entity-sources';
import type {NeoMapNodeEditor} from './neo-map-node-edit';
import type {AreaMapGrantRelation} from './area-map-grant-relations';

type Projection = Awaited<ReturnType<typeof projectAuthorMap>>;
type Relation = Projection['relations'][number];
type Target = NonNullable<Relation['target']>;
type Page = 'content'|'appearance'|'relations';
const options=(ids:readonly string[])=>ids.map(id=>({id,label:id}));
const choices=(labels:Record<string,string>)=>Object.entries(labels).map(([id,label])=>({id,label}));
const mapTypes=areaMapTypes.map(id=>({id,label:{area:'区域导航图',atlas:'世界星图'}[id]}));
const actionLabels={inspect:'查看',attemptAreaTravel:'前往区域',openMap:'打开地图',selectInit:'选择世界线',selectEnhancement:'选择全局强化',investigate:'调查'};
const areaActions=areaMapFunctionKinds.area.map(id=>({id,label:actionLabels[id]}));
const atlasActions=areaMapFunctionKinds.atlas.map(id=>({id,label:actionLabels[id]}));
const truth=choices({'true':'是','false':'否'});
const reveal=choices({explicit:'明确授予',condition:'条件达成后记住'});
const detailFields: readonly {id:Page;label:string}[]=[{id:'content',label:'内容'},{id:'appearance',label:'外观'},{id:'relations',label:'关系'}];
const lockReason='当前来源只读；切回当前编辑并使用编辑态数据包后可修改。';
function fields(ctx:UIContext,file:AuthorFileView|undefined,writable=false,p?:Projection,prefix=''){
  const value=(key:string,label:string,text:unknown)=>writable && !['nodeId','targetNodeId','id','type'].includes(key)
    ?neoLine(ctx,key,label,'edit',neoTextControl(ctx,'data-map-field="'+ctx.escapeHtml(prefix+key)+'"',text===undefined?'':String(text),{multiline:key==='description'}))
    :neoValue(ctx,key,label,text===undefined?'':String(text),'locked','',lockReason);
  const select=(key:string,label:string,text:unknown,opts:ReturnType<typeof options>)=>neoLine(ctx,key,label,writable&&key!=='type'?'edit':'locked',neoSelectControl(ctx,writable&&key!=='type'?'data-map-field='+prefix+key:'disabled',String(text??''),opts,{missingLabel:String(text??'')+'（未识别）'}),lockReason);
  const condition=(key:string,label:string,rule:Parameters<typeof buildConditionView>[0])=>neoLine(ctx,key,label,writable?'edit':'locked',
    renderConditionTree(buildConditionView(rule),ctx.escapeHtml)+(writable?neoAction(ctx,'编辑条件','data-map-condition="'+prefix+key+'"')+(rule?neoAction(ctx,'移除条件','data-map-clear-condition="'+prefix+key+'"',{danger:true}):''):''),
    lockReason,true);
  const reference=(key:string,label:string,table:string,id:string|undefined,name?:string)=>{
    const known=id&&p?.references.get(table+':'+id);
    const resolved=id&&file?.semanticReference?.resolve([table],id);
    const body=!id?ctx.escapeHtml(name??'—'):resolved&&resolved.kind==='one'?renderAuthorSemanticReference(ctx,file,[table],id,name??true)
      :known&&(!file?.declaration||file.declaration.mode==='current')?
        neoAction(ctx,name??known.label,'data-map-reference-open="'+ctx.escapeHtml(JSON.stringify([table,id]))+'" title="'+ctx.escapeHtml(id)+'"')
      :known?renderReferenceLabel(ctx,id,name??known.label):renderAuthorSemanticReference(ctx,file,[table],id,name??true);
    const tools=writable&&['target','artPicId','backgroundPicId','themeId','initId'].includes(key)?neoAction(ctx,'选择','data-map-reference='+prefix+key):'';
    return neoLine(ctx,key,label,tools?'edit':'reference',body+tools,undefined,true);
  };  return {value,select,condition,reference};
}
function revealFields(ctx:UIContext,file:AuthorFileView|undefined,rule:Projection['map']['reveal'],writable=false,prefix='',expanded=false){
  const {select,condition}=fields(ctx,file,writable,undefined,prefix);
  const full=['existence','name','utility','condition'] as const;
  return (expanded?full:full.slice(0,1)).map((key,i)=>{
    const label=['整体揭示方式','名称','用途','条件'][i],r=rule?.[key];
    return select('reveal:'+key,label,r?.mode??'',[{id:'',label:'公开'},...reveal])
      +(r?.mode==='condition'?condition('revealCondition:'+key,label+'揭示条件',r.condition):'');
  }).join('')+neoLine(ctx,'moreReveal','其他信息','edit',neoAction(ctx,expanded?'收起':'分别配置','data-map-reveal-expanded'));
}
function relationCard(ctx:UIContext,row:Relation,attrs:string,detail=''){
  return neoRelationRow(neoRelationCard(ctx,attrs,renderReferenceLabel(ctx,row.node.id,row.name),detail));
}
function warning(ctx:UIContext,issues:string[]){
  return issues.map(issue=>neoLine(ctx,'issue:'+issue,'问题','locked', '<small role="alert">'+ctx.escapeHtml(issue)+'</small>',issue,true)).join('');
}
const infoTargets:readonly WorldInformationTarget[]=['existence','name','utility','condition'];
const infoTargetLabel:Record<WorldInformationTarget,string>={existence:'存在',name:'名称',utility:'用途',condition:'条件'};
function discoveryFields(ctx:UIContext,map:AreaMapDef,discovery:MapNodeDiscovery|undefined,writable:boolean,key:string):string{
  const e=ctx.escapeHtml;
  const targets=discovery?.targets??['existence'];
  const summary=discoverySummary(map,discovery);
  return neoLine(ctx,key,'发现名单',writable?'edit':'locked',e(summary)+(writable?neoAction(ctx,'选择','data-map-discovery="'+e(key)+'"')+(key==='first'&&discovery?neoAction(ctx,'清除','data-map-discovery-clear',{danger:true}):''):''),
    lockReason,true)+(discovery?neoLine(ctx,key+'-info','揭示信息',writable?'edit':'locked',
    writable?infoTargets.map(target=>'<label><input type="checkbox" data-map-discovery-info="'+e(key)+'" value="'+target+'"'+(targets.includes(target)?' checked':'')+'> '+infoTargetLabel[target]+'</label>').join(' '):targets.map(t=>infoTargetLabel[t]).join('、'),lockReason,true):'');
}
function groupFields(ctx:UIContext,map:AreaMapDef,writable:boolean){
  const e=ctx.escapeHtml;
  return '<h3>节点组</h3>'+((map.nodeGroups??[]).map(group=>{
    const id=e(group.id),members=group.nodeIds.map(id=>map.nodes.find(n=>n.id===id)?.name??id).join('、');
    const edit=(key:string,label:string,value:string)=>writable?neoLine(ctx,'group:'+group.id+':'+key,label,'edit',neoTextControl(ctx,'data-map-field="map:group:'+id+':'+key+'"',value)):neoValue(ctx,'group:'+group.id+':'+key,label,value,'locked','',lockReason);
    const waiting=group.nodeIds.filter(id=>!map.nodes.find(n=>n.id===id)?.reveal?.existence);
    return '<section class="neo-fields neo-effect-row" data-editor-key="map-group:'+id+'">'+edit('id','组 ID',group.id)+edit('name','组名称',group.name??'')+
      neoLine(ctx,'group:'+group.id+':members','组成员',writable?'edit':'locked',e(members)+(writable?neoAction(ctx,'选择','data-map-group="members" data-map-group-id="'+id+'"'):''),
        lockReason,true)+(waiting.length?neoLine(ctx,'group:'+group.id+':public','未设揭示门槛','reference',e(waiting.map(id=>map.nodes.find(n=>n.id===id)?.name??id).join('、'))+(writable?neoAction(ctx,'设置待发现','data-map-group="hide" data-map-group-id="'+id+'"'):''),
          '这些成员现在直接公开。',true):'')+(writable?neoLine(ctx,'group:'+group.id+':delete','组操作','edit',neoAction(ctx,'删除组','data-map-group="delete" data-map-group-id="'+id+'"',{danger:true}),undefined,true):'')+'</section>';
  }).join('')||'<p class="story-editor-empty">暂无节点组。</p>')+(writable?neoAction(ctx,'添加节点组','data-map-group="add"'):'')+
    '<h3>首次进入时发现</h3><div class="neo-fields">'+discoveryFields(ctx,map,map.firstEntryDiscovery,writable,'first')+'</div>';
}
export function mapInspectorPages(ctx:UIContext,p:Projection,file?:AuthorFileView,writable=false,revealExpanded=false){
  const {map,relations,issues}=p;
  const {value,select,condition,reference}=fields(ctx,file,writable,p,'map:');
  const type=map.type??'area';
  const overview='<h3>地图身份</h3><div class="neo-fields">'+
    neoValue(ctx,'id','地图 ID',map.id,'fixed','', '地图 ID 由所属实体及地图类型确定。')+value('name','名称',map.name)+value('description','描述',map.description)+
    neoValue(ctx,'type','地图类型',mapTypes.find(option=>option.id===type)?.label??type,'fixed','', '地图类型与 ID、节点动作及授权语义相关。')+(type==='atlas'?select('atlasRoot','世界根图',map.atlasRoot??false,truth):'')+
    (type==='area'?reference('initId','所属世界线','inits',map.initId,map.initId?undefined:'由已有地图关系确定'):'')+
    reference('themeId','地图主题','themes',map.themeId,map.themeId??'跟随界面')+
    '</div><h3>背景</h3><div class="neo-fields">'+reference('backgroundPicId','底图','pics',map.background?.picId)+
    select('backgroundMode','绘制方式',map.background?.mode??'',choices({'':'沿用默认',fixed:'固定',world:'随地图'}))+
    select('grid','网格',map.background?.grid??'none',choices({none:'无',orthogonal:'正交',diamond:'菱形'}))+
    value('spacing','间距',map.background?.spacing)+'</div>'+
    (type==='area'?'<h3>开放与揭示</h3><div class="neo-fields">'+
      select('collection','收录方式',map.collection??'onOpen',choices({onOpen:'打开时收录',explicit:'显式授予'}))+
      condition('openCondition','开放条件',map.openCondition)+'</div>':'')+
    '<h3>信息揭示</h3><div class="neo-fields">'+revealFields(ctx,file,map.reveal,writable,'map:',revealExpanded)+'</div>'+
    groupFields(ctx,map,writable)+'<div class="neo-fields">'+warning(ctx,issues)+'</div>';
  // Index is only a temporary address of an invalid declaration, never a node identity.
  const rows=relations.map((row,i)=>relationCard(ctx,row,
    'type="button" '+(row.duplicate?'data-map-row="'+i+'"':'data-map-node-target="'+ctx.escapeHtml(row.node.id)+'"')+' title="'+ctx.escapeHtml(row.node.id)+'"',
    row.duplicate?'局部 ID 重复':row.target?.label??'')).join('');
  return {overview,relations:'<section class="neo-relations">'+(rows||'<p class="story-editor-empty">这张地图尚未声明节点。</p>')+'</section>'};
}
function nodeDetails(ctx:UIContext,p:Projection,row:Relation,page:Page,file?:AuthorFileView,grants:readonly AreaMapGrantRelation[]=[],writable=false,contentPage:MapViewMemory['contentPage']='overview',contentTabs='',revealExpanded=false){
  const {value,select,condition,reference}=fields(ctx,file,writable,p);
  const {node}=row,a=node.appearance,c=a?.constellation,b=a?.sourceBackdrop;
  const add=(key:string,label:string,enabled:boolean)=>writable?neoAction(ctx,(enabled?'移除':'添加')+label,'data-map-decoration="'+key+'"',{danger:enabled}):'';
  const optional=(ids:readonly string[])=>[{id:'',label:'沿用默认'},...options(ids)];
  const offset=(key:string,label:string,v:{offset?:{x:number;y:number};scale?:number;enabled?:boolean;renderLink?:boolean;motion?:string;depth?:string})=>
    '<h3>'+label+'</h3><div class="neo-fields">'+select(key+'Enabled','启用',v.enabled??true,truth)+
    value(key+'X','偏移 X',v.offset?.x)+value(key+'Y','偏移 Y',v.offset?.y)+value(key+'Scale','比例',v.scale)+
    select(key+'Link','绘制连线',v.renderLink??false,truth)+select(key+'Motion','动态',v.motion,optional(atlasStarMotions))+
    select(key+'Depth','深度',v.depth,optional(atlasStarDepths))+'</div>';
  if(page==='content'){
    const identity=neoValue(ctx,'nodeId','局部 ID',node.id,writable?'edit':'locked',writable?neoAction(ctx,'更改 ID','data-map-operation="rename"'):'',lockReason);
    const overview=identity+value('name','名称',node.name)+value('description','描述',node.description)+value('x','X',node.position?.x)+value('y','Y',node.position?.y)
      +(writable?neoLine(ctx,'nodeOps','节点操作','edit',neoAction(ctx,'复制','data-map-operation="copy"')+neoAction(ctx,'删除','data-map-operation="delete"',{danger:true}),undefined,true):'');
    const interaction='<div data-map-functions>'+row.functions.map(({action,target},i)=>{
      const f=fields(ctx,file,writable,p,'function:'+action.id+':');
      return (writable?neoInsertionPoint(ctx,action.id):'')+'<section class="neo-effect-row neo-fields" data-neo-collection-row="'+ctx.escapeHtml(action.id)+'" data-editor-key="map-function:'+ctx.escapeHtml(action.id)+'"><h3>'+ctx.escapeHtml(actionLabels[action.kind])+'</h3>'+
        f.select('kind','类型',action.kind,p.map.type==='atlas'?atlasActions:areaActions)+
        (target?f.reference('target','目标',target.table,target.id,target.label):'')+(action.kind==='investigate'?f.value('label','调查名称',action.label)+discoveryFields(ctx,p.map,action.discovery,writable,'function:'+action.id):'')+
        (action.kind==='attemptAreaTravel'?f.select('travelMode','移动方式',action.travelMode??'route',choices({route:'按路线移动',mapDirect:'导览直达'})):'')+
        f.condition('condition','执行条件',action.condition)+
        (writable?neoRowActions(i===0,i===row.functions.length-1):'')+'</section>';
    }).join('')+(writable?neoInsertionPoint(ctx,null,!row.functions.length):'')+'</div>';
    const information=revealFields(ctx,file,node.reveal,writable,'',revealExpanded);
    return contentTabs+'<div class="neo-fields">'+({overview,interaction,information}[contentPage])+warning(ctx,row.issues)+'</div>';
  }
  if(page==='appearance'){
    const art=a?.art,plate=a?.plate,ring=a?.ring,d=a?.elevationDecoration,projection=d?.projection,support=d?.support;
    const shapes=choices({circle:'圆形',square:'方形',diamond:'菱形',triangle:'三角形',star:'星形'});
    return '<h3>主图</h3><div class="neo-fields">'+select('artKind','来源',art?.kind??'shape',choices({shape:'基础形状',picture:'注册图片'}))+
      (art?.kind==='picture'?reference('artPicId','图片','pics',art.picId):select('artShape','形状',art?.shape??'circle',shapes)+value('artColor','颜色',art?.color))+
      value('size','边长',a?.size)+select('compensateScale','缩放补偿',a?.compensateScale??false,truth)+'</div>'+
      '<h3>固定装饰</h3><div class="neo-fields">'+neoLine(ctx,'plateMode','底板',writable?'edit':'locked',writable?add('plate','底板',!!plate):ctx.escapeHtml(plate?'启用':'无'))+
      (plate?select('plateShape','底板形状',plate.shape,shapes)+value('plateColor','底板颜色',plate.color)+value('plateExpand','扩展距离',plate.expand):'')+
      select('hideRings','完全无圈（含悬停与选中）',a?.hideRings??false,truth)+
      (!a?.hideRings?neoLine(ctx,'ringMode','外圈',writable?'edit':'locked',writable?add('ring','外圈',!!ring):ctx.escapeHtml(ring?'启用':'无'))+
      (ring?select('ringStyle','线型',ring.style,choices({solid:'实线',dashed:'虚线'}))+value('ringWidth','线宽',ring.width)+value('ringGap','间隔',ring.gap)+value('ringColor','颜色',ring.color):''):'')+
      neoLine(ctx,'shadowMode','主体阴影',writable?'edit':'locked',writable?add('shadow','阴影',!!a?.shadow):ctx.escapeHtml(a?.shadow?'启用':'无'))+
      (a?.shadow?value('shadowColor','颜色',a.shadow.color)+value('shadowWidth','宽度',a.shadow.width)+value('shadowHeight','高度',a.shadow.height)+value('shadowX','偏移 X',a.shadow.offsetX)+value('shadowY','偏移 Y',a.shadow.offsetY):'')+'</div>'+
      '<h3>高程</h3><div class="neo-fields">'+select('elevationMode','启用高程',a?.elevation!==undefined,truth)+
      (a?.elevation!==undefined?value('elevation','高度',a.elevation)+select('elevationStyle','高程装饰',d?.style??'',choices({'':'无',projection:'仅投影',support:'仅支撑线',both:'投影与支撑线'}))+
        (d&&d.style!=='support'?value('projectionWidth','投影宽度',projection?.width)+value('projectionHeight','投影高度',projection?.height)+value('projectionColor','投影颜色',projection?.color):'')+
        (d&&d.style!=='projection'?select('supportStyle','支撑线型',support?.style??'solid',choices({solid:'实线',dashed:'虚线'}))+value('supportWidth','支撑线宽',support?.width)+value('supportColor','支撑线色',support?.color):''):'')+'</div>'+
    (p.map.type==='atlas'?add('constellation','入口星座',!!c):'')+(c?offset('constellation','入口星座',c)+'<div class="neo-fields">'+reference('targetMap','目标图','areaMaps',c.target?.graphId)+value('targetNodeId','目标落点',c.target?.nodeId)+(writable?neoAction(ctx,'选择星图落点','data-map-landing'):'')+'</div>':'')+
    (p.map.type==='atlas'?add('sourceBackdrop','回望来源图',!!b):'')+(b?offset('sourceBackdrop','进图后回望',b):'');
  }
  const groups=(p.map.nodeGroups??[]).filter(g=>g.nodeIds.includes(node.id));
  return '<section class="neo-relations"><h3>所属节点组</h3><div class="neo-fields">'+(groups.map(g=>neoValue(ctx,'group:'+g.id,'节点组',g.name??g.id,'reference')).join('')||'<p class="story-editor-empty">未加入节点组</p>')+'</div><h3>声明连线</h3>'+
    (row.related.map(id=>{const other=p.index.get(id);return other?relationCard(ctx,other,'type="button" data-map-node-target="'+ctx.escapeHtml(id)+'"'): '<p class="story-editor-empty">'+ctx.escapeHtml(id)+'（端点不可用）</p>'}).join('')||'<p class="story-editor-empty">暂无连线</p>')+
    (row.functions.length?'<h3>行为目标</h3><div class="neo-fields">'+row.functions.map(({target,action})=>target?reference('target:'+action.id,actionLabels[action.kind],target.table,target.id,target.label):action.kind==='investigate'?neoValue(ctx,'discovery:'+action.id,'调查名单',discoverySummary(p.map,action.discovery),'reference'):'').join('')+'</div>':'')+
    ((p.map.type==='atlas'||grants.some(g=>g.kind==='functionality'&&g.nodeId===node.id))?'<h3>外来能力来源</h3><div class="neo-fields">'+(grants.filter(g=>g.nodeId===node.id&&!row.duplicate&&(g.kind==='functionality'||p.map.type==='atlas')).map(g=>neoLine(ctx,g.path,g.kind==='functionality'?'功能提供':'授权来源','reference',file?.semanticReference?renderAuthorSemanticReference(ctx,file,[g.source.table],g.source.key,g.source.label):neoAction(ctx,g.source.label,'data-map-grant-open="'+ctx.escapeHtml(JSON.stringify(g.source))+'"'),undefined,true)).join('')||'<p class="story-editor-empty">没有已核实的授权来源</p>')+'</div>':'')+'</section>';
}

export interface MapInspectorUpdate {
  key:string; revision:string; editor?:NeoMapNodeEditor; file?:AuthorFileView;
  read:()=>Promise<Projection>; readGrants:()=>Promise<AreaMapGrantRelation[]>;
  connect:(focus:(id:string|null)=>void)=>void; select:(id:string|null)=>void; open:(target:Target)=>void;
}
export function coordinateInput(text:string){
  const value=text.trim();
  if(!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value))return undefined;
  const n=Number(value);return Number.isFinite(n)?n:undefined;
}
export function mapInspectorColumn(ctx:UIContext,bindingKey:string,revision:string,file:AuthorFileView|undefined,
  read:()=>Promise<Projection>,memory:MapViewMemory,
  connect:(focus:(id:string|null)=>void)=>void,select:(id:string|null)=>void,open:(target:Target)=>void,
  readGrants:()=>Promise<AreaMapGrantRelation[]>=async()=>[],editor?:NeoMapNodeEditor,ctrl?:EntityWorkbenchActions,scope='') {
  const update={key:bindingKey,revision,read,readGrants,file,editor,select,open,connect};
  queueMicrotask(()=>memory.refreshInspector?.(update));
  const tabs=switchTabs(ctx,'right','map-inspector','区域导航图信息',
    [{id:'overview',label:'概述'},{id:'relations',label:'节点关系'}] as const,memory.page);
  const detailTabs=switchTabs(ctx,'right','map-node-designer','节点属性',detailFields,memory.detailPage,'wrap');

  const contentTabs=switchTabs(ctx,'right','map-node-content','节点内容',
    [{id:'overview',label:'概述'},{id:'interaction',label:'交互'},{id:'information',label:'信息'}] as const,memory.contentPage,'wrap');
  const column=createEditorWorkspaceColumn(ctx,{
    slot:'right',key:'entity-right',hostId:'entity-right',workspaceOwner:'editor-workbench',
    themeScope:'right.editor',title:'',onBack:()=>memory.back?.(),bindingKey,className:'neo-map-inspector neo-controls',scroll:'content',
    content:renderOverlayViewport('map-inspector-scroll','data-scroll-owner="content-region" data-scroll-key="map-inspector"',
      '<div data-overlay-scrollbar-content data-editor-owned-content="map-inspector"><p role="status">正在加载…</p></div>'),
    bind(root,signal){
      const bars=bindOverlayScrollbars(root,true);
      const scroll=root.querySelector<HTMLElement>('.map-inspector-scroll')!;
      const body=scroll.querySelector<HTMLElement>('[data-overlay-scrollbar-content]')!;
      const listHeader=root.querySelector<HTMLElement>('[data-map-list-header]');
      const detailHeader=root.querySelector<HTMLElement>('[data-map-detail-header]');
      let projection:Projection|undefined,selected:Relation|undefined,grants:AreaMapGrantRelation[]=[];
      const typing=new WeakMap<HTMLInputElement,{accepted:number|undefined}>();
      const remember=()=>{if(projection){if(selected)memory.detailScroll[memory.detailPage]=scroll.scrollTop;else memory.scroll[memory.page]=scroll.scrollTop;}};
      let unbindFunctions=()=>{};
      const show=()=>{
        if(!projection||signal.aborted)return;
        if(listHeader)listHeader.hidden=!!selected;
        if(detailHeader)detailHeader.hidden=!selected;
        const tools=editor?.status()||editor?.canRetry()?'<div role="status" data-map-status>'+ctx.escapeHtml(editor?.status()??'')+(editor?.canRetry()?neoAction(ctx,'重试保存','data-map-operation="retry"'):'')+'</div>':'<div role="status" data-map-status hidden></div>';
        const draw=(html:string)=>{
          const next=body.cloneNode(false) as HTMLElement;
          next.innerHTML=html;
          const active=document.activeElement;
          if(active instanceof HTMLInputElement && active.dataset.mapField && body.contains(active) && body.dataset.selected===(selected?.node.id??'')){
            const incoming=next.querySelector<HTMLInputElement>('[data-map-field="'+CSS.escape(active.dataset.mapField)+'"]');
            const draft=typing.get(active);
            if(incoming&&draft){
              incoming.value=active.value;
              if(active.hasAttribute('aria-invalid')){
                incoming.setAttribute('aria-invalid','true');
                const hint=incoming.closest('label')?.querySelector('[role=alert]');
                if(hint)hint.textContent='请输入有限的数字。';
              }
            }else if(incoming&&!draft&&!['x','y','elevation'].includes(active.dataset.mapField))incoming.value=active.value;
          }
          // The outer renderer leaves this owned subtree alone. Our field-level diff preserves focus/caret.
          delete next.dataset.editorOwnedContent;
          unbindFunctions();patchEditorDOM(body,next,()=>{});
          const collection=body.querySelector<HTMLElement>('[data-map-functions]');
          if(collection&&editor?.writable()&&selected&&!selected.duplicate)unbindFunctions=bindNeoCollection(collection,{
            insert:(before,anchor)=>insertFunction(before,anchor),rowAction:(id,op)=>changeFunctionList(id,op),move:(id,before)=>changeFunctionList(id,'move',before)
          });
          body.dataset.editorOwnedContent='map-inspector';
          body.dataset.selected=selected?.node.id??'';
        };
        if(selected){
          draw(tools+detailTabs.html+nodeDetails(ctx,projection,selected,memory.detailPage,file,grants,!!editor?.writable()&&!selected.duplicate,memory.contentPage,contentTabs.html,memory.revealExpanded));
          detailTabs.setActive(root,memory.detailPage);contentTabs.setActive(root,memory.contentPage);
          scroll.scrollTop=memory.detailScroll[memory.detailPage];
        }else{
          draw(tools+mapInspectorPages(ctx,projection,file,!!editor?.writable(),memory.revealExpanded)[memory.page]+(memory.page==='relations'&&editor?.writable()?neoInsertionPoint(ctx,null,!projection.relations.length):''));
          tabs.setActive(root,memory.page);
          scroll.scrollTop=memory.scroll[memory.page];
        }
        bars.refresh();
      };
      const focus=(row:Relation|undefined,locate=false)=>{
        remember(); if(selected!==row){memory.detailScroll={content:0,appearance:0,relations:0};} selected=row;
        if(row){
          memory.page='relations';
          if(row.duplicate){select(null);memory.selected=null;}
          else{if(locate)select(row.node.id);memory.selected=row.node.id;}
        }else{select(null);memory.selected=null;}
        show();
      };
      const back=()=>focus(undefined);memory.back=back;
      const unbind=tabs.bind(root,id=>{remember();memory.page=id;editorLayout.setViewChoice('areaMaps.right.inspector',id);selected=undefined;show();});
      const unbindDetails=detailTabs.bind(root,id=>{remember();memory.detailPage=id;show();});
      const unbindContent=contentTabs.bind(root,id=>{remember();memory.contentPage=id;show();});
      scroll.addEventListener('scroll',remember,{signal});
      let latest:string|undefined;
      const refresh=(next:MapInspectorUpdate)=>{
        if(signal.aborted || next.key!==bindingKey)return;
        ({file,editor,select,open,connect}=next);
        connect(id=>{if(!signal.aborted&&projection)focus(id===null?undefined:projection.index.get(id));});
        if(latest===next.revision){if(projection)show();return;}
        const stamp=latest=next.revision;
        void next.read().then(p=>{
          if(signal.aborted||latest!==stamp)return;
          projection=p;
          selected=memory.selected!==null?p.index.get(memory.selected):undefined;
          if(!selected)memory.selected=null;
          show();
          void next.readGrants().then(items=>{if(!signal.aborted&&latest===stamp){grants=items;if(selected&&memory.detailPage==='relations')show();}}).catch(()=>{});
        }).catch(()=>{if(!signal.aborted&&latest===stamp)body.textContent='无法读取地图信息。';});
      };
      memory.refreshInspector=refresh;refresh(update);
      const status=(message:string)=>{const output=body.querySelector('[data-map-status]');if(output){output.removeAttribute('hidden');output.textContent=message;}};
      const updateFunction=(owner:NeoMapNodeEditor,nodeId:string,old:AreaMapNodeFunction,next:AreaMapNodeFunction|undefined)=>{
        const list=owner.map.nodes.find(n=>n.id===nodeId)?.functionalities??[];
        if(list.filter(f=>f.id===old.id).length!==1||JSON.stringify(list.find(f=>f.id===old.id))!==JSON.stringify(old))throw Error('功能已改变，请重新打开。');
        owner.edit(nodeId,{functionalities:list.flatMap(f=>f.id===old.id?(next?[next]:[]):[f])});
      };
      const chooseFunction=(owner:NeoMapNodeEditor,nodeId:string,kind:AreaMapNodeFunction['kind'],trigger:HTMLElement,old?:AreaMapNodeFunction,before?:string|null)=>{
        if(!ctrl)return;
        if(kind==='investigate'){
          pickMapDiscovery(ctx,ctrl,scope,trigger,owner.map,old?.kind==='investigate'?old.discovery:undefined,discovery=>{
            const n=owner.map.nodes.find(n=>n.id===nodeId);if(!n||!owner.writable())throw Error('节点已变化。');
            const list=n.functionalities??[];
            const next:AreaMapNodeFunction={id:old?.id??nextMapFunctionId(list),kind,discovery,...(old?.condition?{condition:old.condition}:{}),...(old?.kind==='investigate'&&old.label?{label:old.label}:{})};
            if(old)updateFunction(owner,nodeId,old,next);else{const at=before==null?list.length:list.findIndex(f=>f.id===before);if(at<0)throw Error('插入位置变化。');owner.edit(nodeId,{functionalities:[...list.slice(0,at),next,...list.slice(at)]});}
          });
          return;
        }
        const table=kind==='selectInit'?'inits':kind==='selectEnhancement'?'enhancements':kind==='attemptAreaTravel'?'areas':'areaMaps';
        const key=kind==='selectInit'?'initId':kind==='selectEnhancement'?'enhancementId':kind==='attemptAreaTravel'?'areaId':'mapId';
        pickMapReference(ctx,ctrl,scope,trigger,table,undefined,id=>{
          const n=owner.map.nodes.find(n=>n.id===nodeId);if(!n||!owner.writable())throw Error('节点已变化。');
          const list=n.functionalities??[];
          const next={id:old?.id??nextMapFunctionId(list),kind,[key]:id,...(old?.condition?{condition:old.condition}:{})} as AreaMapNodeFunction;
          if(old)updateFunction(owner,nodeId,old,next);else{const at=before==null?list.length:list.findIndex(f=>f.id===before);if(at<0)throw Error('插入位置变化。');owner.edit(nodeId,{functionalities:[...list.slice(0,at),next,...list.slice(at)]});}
        },{required:true,atlas:false});
      };
      const changeFunctionList=(id:string,op:string,before?:string|null)=>{
        if(!editor?.writable()||!selected)return;
        const list=[...(editor.map.nodes.find(n=>n.id===selected!.node.id)?.functionalities??[])];
        if(list.filter(f=>f.id===id).length!==1)return;
        const i=list.findIndex(f=>f.id===id);
        if(op==='delete')list.splice(i,1);
        else if(op==='copy')list.splice(i+1,0,{...structuredClone(list[i]),id:nextMapFunctionId(list)});
        else if(op==='move'){if(before===id)return;const [row]=list.splice(i,1);const to=before===null?list.length:list.findIndex(f=>f.id===before);if(to<0)return;list.splice(to,0,row);}
        else {const to=i+(op==='up'?-1:1);if(to<0||to>=list.length)return;[list[i],list[to]]=[list[to],list[i]];}
        try{editor.edit(selected.node.id,{functionalities:list});}catch(error){status(String(error));}
      };
      const insertFunction=(before:string|null,anchor:HTMLElement)=>{
        if(!editor?.writable()||!selected)return;
        const owner=editor,nodeId=selected.node.id;
        const temporary=document.createElement('div');temporary.innerHTML=neoSelectControl(ctx,'data-map-add-kind','',[{id:'',label:'选择功能类型'},...(owner.map.type==='atlas'?atlasActions:areaActions)]);
        const picker=temporary.querySelector('select')!;
        anchor.after(picker);picker.focus();
        picker.addEventListener('change',()=>{if(!picker.value)return;chooseFunction(owner,nodeId,picker.value as AreaMapNodeFunction['kind'],anchor,undefined,before);picker.remove();},{once:true});
        picker.addEventListener('blur',()=>picker.remove(),{once:true});
      };
      const updateField=(key:string,text:string,trigger:HTMLElement)=>{
        const owner=editor;
        if(!owner?.writable())return;
        const map=owner.map;
        const mode=(text||undefined);
        if(key.startsWith('map:')){
          const field=key.slice(4);
          if(field.startsWith('group:')){
            const [,id,part]=field.split(':');
            const group=map.nodeGroups?.find(g=>g.id===id);if(!group)throw Error('节点组已变化。');
            if(part==='id'&&text!==id){
              if(!/^[A-Za-z0-9_-]+$/.test(text)||map.nodeGroups?.some(g=>g.id===text))throw Error('组 ID 非法或重复。');
              const refs=groupReferences(map,id);if(refs.length)throw Error('仍有本图引用：'+refs.join('；'));
              owner.editMap({nodeGroups:map.nodeGroups!.map(g=>g===group?{...g,id:text}:g)});
            }else if(part==='name')owner.editMap({nodeGroups:map.nodeGroups!.map(g=>g===group?{...g,name:text||undefined}:g)});
          }else if(field==='name'||field==='description'||field==='collection')owner.editMap({[field]:mode});
          else if(field==='atlasRoot')owner.editMap({atlasRoot:text==='true'});
          else if(['backgroundMode','grid','spacing'].includes(field)){
            const property=field==='backgroundMode'?'mode':field;
            const value=field==='spacing'?(text.trim()?coordinateInput(text):undefined):mode;
            if(field==='spacing'&&text.trim()&&value===undefined)throw Error('请输入有效间距。');
            owner.editMap({background:{...map.background,[property]:value}});
          }else if(field.startsWith('reveal:')){
            const r=field.slice(7);const rules={...map.reveal};
            if(text==='condition'){if(trigger instanceof HTMLSelectElement)trigger.value=(key.startsWith('map:')?map.reveal:owner.map.nodes.find(n=>n.id===selected?.node.id)?.reveal)?.[r as keyof NonNullable<typeof map.reveal>]?.mode??'';if(!ctrl)return;editMapCondition(ctx,ctrl,scope,trigger,undefined,value=>owner.editMap({reveal:{...owner.map.reveal,[r]:{mode:'condition',condition:value}}}));return;}
            owner.editMap({reveal:{...rules,[r]:text?{mode:'explicit'}:undefined}});
          }
          return;
        }
        if(!selected||selected.duplicate)return;
        const n=owner.map.nodes.find(n=>n.id===selected!.node.id);if(!n)return;
        const num=(required=false)=>{if(!text.trim()){if(required)throw Error('请填写完整数值。');return undefined;}const v=coordinateInput(text);if(v===undefined)throw Error('请填写有限数值。');return v;};
        const optional=()=>text||undefined;
        const bool=()=>text===''?undefined:text==='true';
        const a=structuredClone(n.appearance??{});
        let patch:Partial<Omit<AreaMapNodeDef,'id'>>;
        if(key==='name'||key==='description')patch={[key]:optional()};
        else if(key==='x'||key==='y'){
          const v=coordinateInput(text);if(v===undefined||n.position?.[key]===v)return;
          patch={position:{...n.position,[key]:v}};
        }
        else if(key.startsWith('reveal:')){
          const r=key.slice(7);
          if(text==='condition'){if(trigger instanceof HTMLSelectElement)trigger.value=(key.startsWith('map:')?map.reveal:owner.map.nodes.find(n=>n.id===selected?.node.id)?.reveal)?.[r as keyof NonNullable<typeof map.reveal>]?.mode??'';if(!ctrl)return;editMapCondition(ctx,ctrl,scope,trigger,undefined,value=>owner.edit(n.id,{reveal:{...n.reveal,[r]:{mode:'condition',condition:value}}}));return;}
          patch={reveal:{...n.reveal,[r]:text?{mode:'explicit'}:undefined}};
        }
        else if(key.startsWith('function:')){
          const [,id,field]=key.split(':');const f=n.functionalities?.find(f=>f.id===id);if(!f||!ctrl)return;
          if(field==='kind'){
            if(trigger instanceof HTMLSelectElement)trigger.value=f.kind;
            chooseFunction(owner,n.id,text as AreaMapNodeFunction['kind'],trigger,f);return;
          }

          if(field==='label'&&f.kind==='investigate'){updateFunction(owner,n.id,f,{...f,label:text.trim()||undefined});return;}
          if(field==='travelMode'&&f.kind==='attemptAreaTravel'){
            updateFunction(owner,n.id,f,{...f,travelMode:text as 'route'|'mapDirect'});return;
          }return;
        }
        else if(key==='artKind'){
          if(text==='picture'){
            if(!ctrl)return;
            if(trigger instanceof HTMLSelectElement)trigger.value=a.art?.kind??'shape';
            pickMapReference(ctx,ctrl,scope,trigger,'pics',undefined,id=>owner.edit(n.id,{appearance:{...a,art:{kind:'picture',picId:id}}}),{required:true});return;
          }
          patch={appearance:{...a,art:{kind:'shape',shape:'circle'}}};
        }else if(key==='artShape'||key==='artColor'){
          const current=a.art?.kind==='shape'?a.art:{kind:'shape' as const,shape:'circle' as const};
          patch={appearance:{...a,art:{...current,[key==='artShape'?'shape':'color']:optional()}}};
        }else if(key==='elevationMode'){
          patch={appearance:{...a,elevation:text==='true'?a.elevation??0:undefined,elevationDecoration:text==='true'?a.elevationDecoration:undefined}};
        }else if(key==='elevationStyle'){
          const d=a.elevationDecoration;
          patch={appearance:{...a,elevationDecoration:text?{style:text as 'projection'|'support'|'both',projection:text!=='support'?d?.projection:undefined,support:text!=='projection'?d?.support:undefined}:undefined}};
        }else if(key.startsWith('projection')||key.startsWith('support')){
          const part=key.startsWith('projection')?'projection':'support',field=key.slice(part.length).toLowerCase(),d=a.elevationDecoration;
          if(!d)return;
          patch={appearance:{...a,elevationDecoration:{...d,[part]:{...d[part],[field]:field==='style'||field==='color'?optional():num()}}}};
        }else if(key.startsWith('plate')){
          const field=key.slice(5).toLowerCase();if(!a.plate)return;
          patch={appearance:{...a,plate:{...a.plate,[field]:field==='expand'?num():optional()}}};
        }else if(['size','elevation'].includes(key))patch={appearance:{...a,[key]:num(key==='elevation')}};
        else if(key==='compensateScale')patch={appearance:{...a,compensateScale:bool()}};
        else if(key.startsWith('shadow')){
          const field=key.slice(6).replace(/^./,c=>c.toLowerCase());const prop=field==='x'?'offsetX':field==='y'?'offsetY':field;
          patch={appearance:{...a,shadow:{...a.shadow,[prop]:field==='color'?optional():num()}}};
        }else if(key==='hideRings'){
          patch={appearance:{...a,hideRings:bool()}};
        }else if(key.startsWith('ring')){
          const name=key.slice(4).replace(/^./,c=>c.toLowerCase());patch={appearance:{...a,ring:{style:a.ring?.style??'solid',...a.ring,[name]:name==='style'||name==='color'?optional():num()}}};
        }else if(key.startsWith('constellation')||key.startsWith('sourceBackdrop')){
          const prefix=key.startsWith('constellation')?'constellation':'sourceBackdrop';const field=key.slice(prefix.length);
          const old=a[prefix];if(!old)return;
          const next={...old};
          if(field==='X'||field==='Y')next.offset={...old.offset,[field.toLowerCase()]:num(true)!};
          else Object.assign(next,{[field==='Link'?'renderLink':field.replace(/^./,c=>c.toLowerCase())]:field==='Scale'?num(true):field==='Enabled'||field==='Link'?bool():optional()});
          patch={appearance:{...a,[prefix]:next}};
        }else return;
        owner.edit(n.id,patch);
      };
      const coord=(v:EventTarget|null):v is HTMLInputElement=>v instanceof HTMLInputElement&&['x','y','elevation'].includes(v.dataset.mapField??'');
      const editCoordinate=(input:HTMLInputElement)=>{
        if(!editor?.writable()||!selected||selected.duplicate)return;
        const axis=input.dataset.mapField as 'x'|'y'|'elevation';
        const v=coordinateInput(input.value), raw=input.value.trim();
        const invalid=v===undefined && !/^[+-]?(?:\d*\.|(?:\d+(?:\.\d+)?|\.\d+)[eE][+-]?)?$/.test(raw);
        const hint=input.closest('label')?.querySelector('[role=alert]');
        input.toggleAttribute('aria-invalid',invalid);if(invalid)input.setAttribute('aria-invalid','true');
        if(hint)hint.textContent=invalid?'请输入有限的数字。':'';
        const n=editor.map.nodes.find(n=>n.id===selected!.node.id);const current=axis==='elevation'?n?.appearance?.elevation:n?.position?.[axis];
        const prior=typing.get(input);
        if(prior&&prior.accepted!==current){status('此坐标已在别处更改。离开输入框可查看新值。');return;}
        typing.set(input,{accepted:current});
        if(v===undefined)return;
        try{updateField(axis,input.value,input);typing.set(input,{accepted:v});}
        catch(error){status(String(error));}
      };
      root.addEventListener('input',event=>{if(coord(event.target)&&!(event as InputEvent).isComposing)editCoordinate(event.target);},{signal});
      root.addEventListener('compositionend',event=>{if(coord(event.target))editCoordinate(event.target);},{signal});
      root.addEventListener('focusout',event=>{
        const input=event.target;if(!coord(input)||!selected||!editor?.writable())return;
        typing.delete(input);input.removeAttribute('aria-invalid');
        const hint=input.closest('label')?.querySelector('[role=alert]');if(hint)hint.textContent='';
        const axis=input.dataset.mapField as 'x'|'y'|'elevation';
        const node=editor.map.nodes.find(n=>n.id===selected!.node.id);
        if(node)input.value=String((axis==='elevation'?node.appearance?.elevation:node.position?.[axis])??'');
      },{signal});
      const groupReferences=(map:AreaMapDef,id:string)=>{
        const references:string[]=[];
        const refers=(d:MapNodeDiscovery|undefined)=>d?.selectors.some(s=>s.kind==='group'&&s.groupId===id);
        if(refers(map.firstEntryDiscovery))references.push('首次进入时发现');
        for(const node of map.nodes)for(const f of node.functionalities??[])if(f.kind==='investigate'&&refers(f.discovery))references.push((node.name??node.id)+' · '+(f.label??f.id));
        return references;
      };
      const modifyDiscovery=(key:string,modify:(d:MapNodeDiscovery|undefined)=>MapNodeDiscovery|undefined)=>{
        const owner=editor;if(!owner?.writable())return;
        if(key==='first'){owner.editMap({firstEntryDiscovery:modify(owner.map.firstEntryDiscovery)});return;}
        const id=key.slice('function:'.length),node=owner.map.nodes.find(n=>n.id===selected?.node.id),f=node?.functionalities?.find(f=>f.id===id);
        if(!node||f?.kind!=='investigate')return;
        const discovery=modify(f.discovery);if(!discovery)throw Error('调查必须选择发现名单。');
        updateFunction(owner,node.id,f,{...f,discovery});
      };
      root.addEventListener('change',event=>{
        const input=event.target;
        if(input instanceof HTMLInputElement&&input.dataset.mapDiscoveryInfo){
          const key=input.dataset.mapDiscoveryInfo;try{
            modifyDiscovery(key,d=>{
              if(!d)throw Error('请先设置发现名单。');
              const targets=[...root.querySelectorAll<HTMLInputElement>('[data-map-discovery-info="'+CSS.escape(key)+'"]:checked')].map(i=>i.value as WorldInformationTarget);
              if(!targets.length)throw Error('至少选择一项揭示信息。');
              return {...d,targets};
            });
          }catch(error){input.checked=!input.checked;status(String(error));}
          return;
        }
        if(!(input instanceof HTMLInputElement||input instanceof HTMLTextAreaElement||input instanceof HTMLSelectElement)||!input.dataset.mapField)return;
        try{updateField(input.dataset.mapField,input.value,input);input.closest('label')?.querySelector('[role="alert"]')?.replaceChildren();}
        catch(error){input.closest('label')?.querySelector('[role="alert"]')?.replaceChildren(String(error));status(String(error));}
      },{signal});
      const dialog=(op:string,trigger:HTMLElement)=>{
        if(!editor?.writable()||!ctrl)return;
        if(op==='retry'){void editor.save().catch(error=>status(String(error)));return;}

        if(op==='create'||op==='copy'||op==='rename'||op==='delete'){
          try{openMapNodeIdentity(ctx,ctrl,editor,op,trigger,selected?.node.id,id=>{memory.selected=id;});}
          catch(error){status(String(error));}
        }
      };      root.addEventListener('click',event=>{
        const button=event.target instanceof Element?event.target.closest('button'):null;
        if(!button||!projection)return;
        if(button.hasAttribute('data-map-reveal-expanded')){memory.revealExpanded=!memory.revealExpanded;show();return;}
        const owner=editor;
        if(owner?.writable()&&!selected&&ctrl){
          const map=owner.map;
          if(button.dataset.mapDiscovery==='first'){pickMapDiscovery(ctx,ctrl,scope,button,map,map.firstEntryDiscovery,d=>owner.editMap({firstEntryDiscovery:d}));return;}
          if(button.hasAttribute('data-map-discovery-clear')){owner.editMap({firstEntryDiscovery:undefined});return;}
          if(button.dataset.mapGroup){
            const op=button.dataset.mapGroup,group=map.nodeGroups?.find(g=>g.id===button.dataset.mapGroupId);
            if(op==='add'||op==='members'&&group){
              const current=group?{selectors:group.nodeIds.map(nodeId=>({kind:'node' as const,nodeId}))}:undefined;
              pickMapDiscovery(ctx,ctrl,scope,button,map,current,d=>{
                if(!owner.writable())throw Error('地图已变化。');
                const nodeIds=d.selectors.flatMap(s=>s.kind==='node'?[s.nodeId]:[]);
                if(!nodeIds.length||nodeIds.length!==d.selectors.length)throw Error('节点组只能包含非空的本图节点。');
                const groups=owner.map.nodeGroups??[];
                if(group){if(JSON.stringify(groups.find(g=>g.id===group.id))!==JSON.stringify(group))throw Error('节点组已变化。');
                  owner.editMap({nodeGroups:groups.map(g=>g.id===group.id?{...g,nodeIds}:g)});
                }else{let i=1;while(groups.some(g=>g.id==='group_'+i))i++;owner.editMap({nodeGroups:[...groups,{id:'group_'+i,nodeIds}]});}
              },{membersOnly:true});return;
            }
            if(!group)return;
            if(op==='delete'){
              try{const refs=groupReferences(map,group.id);if(refs.length)throw Error('节点组 '+group.id+' 仍有本图引用：'+refs.join('；'));
                owner.editMap({nodeGroups:map.nodeGroups!.filter(g=>g.id!==group.id)});
              }catch(error){status(String(error));}
              return;
            }
            if(op==='hide'){
              const pending=group.nodeIds.flatMap(id=>{const n=map.nodes.find(n=>n.id===id);return n&&!n.reveal?.existence?[n]:[];});
              if(!pending.length)return;
              const active=ctrl.captureView(),stamp=JSON.stringify(map),e=ctx.escapeHtml;
              ctrl.files.modal.open({title:'设置待发现节点',appearance:'editor',body:'<p>将以下未设门槛的节点改为明确授予后才显示。已有揭示规则保持不变。</p><ul>'+pending.map(n=>'<li>'+e(n.name??n.id)+'</li>').join('')+'</ul><button type="button" class="mini-action" data-modal-action="confirm">确认设置</button>',
                onAction:action=>{if(action!=='confirm')return;try{
                  if(!active()||!owner.writable()||JSON.stringify(owner.map)!==stamp)throw Error('地图已变化，请重新检查。');
                  owner.editNodes(pending.map(n=>({id:n.id,patch:{reveal:{...n.reveal,existence:{mode:'explicit'}}}})));
                  ctrl.files.modal.close();
                }catch(error){status(String(error));ctrl.files.modal.close();}}});
              return;
            }
          }
          const rule=button.dataset.mapCondition??button.dataset.mapClearCondition??'';
          if(rule.startsWith('map:revealCondition:')){
            const r=rule.slice('map:revealCondition:'.length) as keyof NonNullable<typeof map.reveal>;
            const commit=(value:NonNullable<typeof map.openCondition>|undefined)=>owner.editMap({reveal:{...owner.map.reveal,[r]:value?{mode:'condition',condition:value}:undefined}});
            const original=map.reveal?.[r];
            if(button.dataset.mapCondition)editMapCondition(ctx,ctrl,scope,button,original?.mode==='condition'?original.condition:undefined,commit);
            else commit(undefined);
            return;
          }
          if(button.dataset.mapReference==='map:initId'){
            pickMapReference(ctx,ctrl,scope,button,'inits',map.initId,id=>owner.editMap({initId:id||undefined}),{required:false});return;
          }
          if(button.dataset.mapReference==='map:themeId'){
            pickMapReference(ctx,ctrl,scope,button,'themes',map.themeId,id=>owner.editMap({themeId:id||undefined}),{required:false});return;
          }
          if(button.dataset.mapReference==='map:backgroundPicId'){
            pickMapReference(ctx,ctrl,scope,button,'pics',map.background?.picId,id=>{owner.editMap({background:{...map.background,picId:id||undefined}});return true;},{required:false});return;
          }
          if(button.dataset.mapCondition==='map:openCondition'){
            editMapCondition(ctx,ctrl,scope,button,map.openCondition,value=>owner.editMap({openCondition:value}));return;
          }
          if(button.dataset.mapClearCondition==='map:openCondition'){owner.editMap({openCondition:undefined});return;}
        }
        if(owner?.writable()&&selected&&!selected.duplicate&&ctrl){
          const node=owner.map.nodes.find(n=>n.id===selected!.node.id);
          if(node&&button.dataset.mapDiscovery?.startsWith('function:')){
            const id=button.dataset.mapDiscovery.slice('function:'.length),f=node.functionalities?.find(f=>f.id===id);
            if(f?.kind==='investigate')pickMapDiscovery(ctx,ctrl,scope,button,owner.map,f.discovery,d=>updateFunction(owner,node.id,f,{...f,discovery:d}));
            return;
          }
          if(node&&button.dataset.mapDecoration){
            const key=button.dataset.mapDecoration as 'shadow'|'plate'|'ring'|'constellation'|'sourceBackdrop';
            const a=node.appearance??{};
            const fallback={shadow:{},plate:{shape:'circle',expand:5},ring:{style:'solid'},constellation:{enabled:true,offset:{x:0,y:0},scale:.4},sourceBackdrop:{offset:{x:0,y:0},scale:.48}} as const;
            try{owner.edit(node.id,{appearance:{...a,[key]:a[key]?undefined:fallback[key]}});}catch(error){status(String(error));}
            return;
          }
          if(node?.appearance?.constellation&&button.hasAttribute('data-map-landing')){
            const a=node.appearance,c=a.constellation!;
            pickMapLanding(ctx,ctrl,scope,button,c.target,target=>owner.edit(node.id,{appearance:{...a,constellation:{...c,target}}}));
            return;
          }
          const rule=button.dataset.mapCondition??button.dataset.mapClearCondition??'';
          if(node&&rule.startsWith('revealCondition:')){
            const r=rule.slice('revealCondition:'.length) as keyof NonNullable<typeof node.reveal>;
            const commit=(value:import('../../engine/types/expression').ConditionGroup|undefined)=>owner.edit(node.id,{reveal:{...node.reveal,[r]:value?{mode:'condition',condition:value}:undefined}});
            const original=node.reveal?.[r];
            if(button.dataset.mapCondition)editMapCondition(ctx,ctrl,scope,button,original?.mode==='condition'?original.condition:undefined,commit);
            else commit(undefined);
            return;
          }
          const functionRef=button.dataset.mapReference??button.dataset.mapCondition??button.dataset.mapClearCondition??'';
          if(node&&functionRef.startsWith('function:')){
            const [,id,field]=functionRef.split(':');const f=node.functionalities?.find(f=>f.id===id);if(!f)return;
            if(field==='target'){chooseFunction(owner,node.id,f.kind,button,f);return;}
            if(field==='condition'){
              if(button.dataset.mapCondition)editMapCondition(ctx,ctrl,scope,button,f.condition,value=>updateFunction(owner,node.id,f,{...f,condition:value}));
              else updateFunction(owner,node.id,f,{...f,condition:undefined});return;
            }
          }
          if(node&&button.dataset.mapFunctionOp){
            const op=button.dataset.mapFunctionOp,list=[...(node.functionalities??[])],i=list.findIndex(f=>f.id===button.dataset.mapFunction);
            if(op==='add'){chooseFunction(owner,node.id,owner.map.type==='atlas'?'selectInit':'attemptAreaTravel',button);return;}
            if(i<0)return;
            if(op==='delete')list.splice(i,1);
            else if(op==='copy')list.splice(i+1,0,{...structuredClone(list[i]),id:nextMapFunctionId(list)});
            else {const to=i+(op==='up'?-1:1);if(to<0||to>=list.length)return;[list[i],list[to]]=[list[to],list[i]];}
            owner.edit(node.id,{functionalities:list});return;
          }
          if(node&&button.dataset.mapReference==='artPicId'){
            pickMapReference(ctx,ctrl,scope,button,'pics',node.appearance?.art?.kind==='picture'?node.appearance.art.picId:undefined,id=>{owner.edit(node.id,{appearance:{...node.appearance,art:{kind:'picture',picId:id}}});return true;},{required:true});return;
          }

        }
        if(button.dataset.mapGrantOpen&&ctrl){
          const source=JSON.parse(button.dataset.mapGrantOpen) as AreaMapGrantRelation['source'];
          if(grants.some(g=>g.source.record===source.record&&g.source.table===source.table&&g.source.key===source.key))
            ctrl.files.openDeclaration(source.record,source.table,source.key,undefined,true);
          return;
        }
        if(button.dataset.mapReferenceOpen){
          const [table,id]=JSON.parse(button.dataset.mapReferenceOpen) as [Target['table'],string];
          const ref=projection.references.get(table+':'+id);
          if(ref)open({table,id,label:ref.label,available:true});return;
        }
        if(button.dataset.mapOperation){dialog(button.dataset.mapOperation,button as HTMLElement);return;}
        if(button.closest('[data-map-functions]'))return;
        if(button.hasAttribute('data-neo-gap')){dialog('create',button as HTMLElement);return;}
        if(button.hasAttribute('data-column-back')){event.stopPropagation();focus(undefined);return;}
        if(button.dataset.mapRow!==undefined)focus(projection.relations[Number(button.dataset.mapRow)],true);
        if(button.dataset.mapNodeTarget!==undefined)focus(projection.index.get(button.dataset.mapNodeTarget),true);
      },{signal});
      return {
        afterContentUpdate(){
          // Workspace may patch this column while the accepted save receipt arrives.
          // Retain the mounted inspector instead of disconnecting its loaded state and listeners.
          const next=root.querySelector<HTMLElement>('.map-inspector-scroll');
          if(next&&next!==scroll)next.replaceWith(scroll);
          const list=root.querySelector<HTMLElement>('[data-map-list-header]');
          if(list&&listHeader&&list!==listHeader)list.replaceWith(listHeader);
          const detail=root.querySelector<HTMLElement>('[data-map-detail-header]');
          if(detail&&detailHeader&&detail!==detailHeader)detail.replaceWith(detailHeader);
        },
        dispose(){unbindFunctions();remember();if(memory.refreshInspector===refresh)memory.refreshInspector=undefined;if(memory.back===back)memory.back=undefined;unbind();unbindDetails();unbindContent();bars.dispose();}
      };
    },
  });
  return {...column,header:'<div data-map-list-header>'+tabs.html+'</div><div data-map-detail-header hidden>'+renderWorkspaceTitlebar(ctx,'right','节点属性','data-column-back')+'</div>'};
}
