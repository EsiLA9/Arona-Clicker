import {mapThemeVars} from '../components/map/map-theme';
import {bindNodeCanvasTools, type CanvasLocks} from './neo-map-canvas-tools';
import {openMapNodeIdentity} from './neo-map-node-identity';
import {normalizeAreaMap} from '../../data-services/contracts/map-node-art-migration';
import { loadSurfaceStyles } from '../utilities/surface-styles';
import type { AreaMapDef } from '../../data-services/contracts/area-map';
import type { UIContext } from '../runtime/context';
import {mapBody} from '../components/map/area-map-geometry';
import { renderAreaMapCanvas, type MapCanvas } from '../components/map/area-map-workspace';
import { authorMapLookup, projectAuthorMap,projectKnowledgePreview,type KnowledgePreview,type DiscoveryPreviewStep } from './area-map-projection';
import { areaMapHit, bindAreaMapCamera, revealAreaMapPoint } from './area-map-camera';
import { applyAreaMapCamera, reconcileAreaMapCanvas } from './area-map-dom';
import { fitAreaMap,type AreaMapCamera } from './area-map-session';
import type { AuthorFileView } from './author-view-contracts';
import type { EntityRow } from './entity-document';
import { readAreaMapGrantRelations } from './area-map-grant-relations';
import type { NeoMapNodeEditor } from './neo-map-node-edit';
import { mapInspectorColumn, type MapInspectorUpdate } from './neo-area-map-inspector';
import { entityRows } from './entity-document';
import type { EntityWorkbenchActions } from './entity-sources';
import { createEditorWorkspaceColumn } from './editor-workspace-frame';

import {neoSelectControl} from '../components/shared/neo-controls';
import { editorLayout } from './editor-workspace';

let sequence = 0;
export function createMapView(){
  return {
    page:editorLayout.viewChoice('areaMaps.right.inspector'),
    scroll:{overview:0,relations:0},
    detailPage:'content' as 'content'|'appearance'|'relations',
    detailScroll:{content:0,appearance:0,relations:0},
    revealExpanded:false,
    knowledgePreview:'author' as KnowledgePreview,
    discoveryPreviewSteps:[] as DiscoveryPreviewStep[],
    contentPage:'overview' as 'overview'|'interaction'|'information',
    back:undefined as (()=>void)|undefined,
    focusRow:undefined as ((id:string|null)=>void)|undefined,
    select:undefined as ((id:string|null,locate:boolean)=>void)|undefined,
    refreshInspector:undefined as ((update:MapInspectorUpdate)=>void)|undefined,
    locks:{all:false,one:null,stamp:''} as CanvasLocks & {stamp:string},
    suppressClickUntil:0,
    selected:null as string|null,
    cameras:new Map<string,AreaMapCamera>(),
    canvas:undefined as {stamp:string;svg:SVGSVGElement;token:object}|undefined,
  };
}
export type MapViewMemory=ReturnType<typeof createMapView>;

export function neoAreaMapColumns(ctx:UIContext,ctrl:EntityWorkbenchActions,row:EntityRow,
  file:AuthorFileView|undefined,observe:(signal:AbortSignal)=>void,memory=createMapView(),editor?:NeoMapNodeEditor) {
  const declaration=file?.declaration;
  const mode = declaration?.mode ?? 'current';
  const map = editor?.map??normalizeAreaMap(row.value as unknown as AreaMapDef);
  let pending:ReturnType<typeof projectAuthorMap>|undefined;
  const read=()=>pending??=projectAuthorMap(map,authorMapLookup(ctrl,row,declaration));
  const stamp=JSON.stringify([row.record,row.key,mode]);
  const bindingKey=JSON.stringify(['neo-area-map',stamp,row.revision,declaration?.source?.revision,editor?.generation()]);
  const center=createEditorWorkspaceColumn(ctx,{
    slot:'center',key:'entity-center',hostId:'entity-center',workspaceOwner:'editor-workbench',
    themeScope:'center.editor',className:'neo-area-map neo-controls',scroll:'none',
    bindingKey,
    title:(map.type==='atlas'?'世界星图 · ':map.type===undefined||map.type==='area'?'区域导航图 · ':'未知地图类型 · ')+row.label,
    titleActions:neoSelectControl(ctx,'data-map-knowledge-preview aria-label="地图信息预览"',memory.knowledgePreview,[{id:'author',label:'作者完整图'},{id:'unknown',label:'尚未发现'},{id:'existence',label:'只知存在'},{id:'name',label:'已知名称'},{id:'utility',label:'已知用途'},{id:'condition',label:'已知条件'},{id:'all',label:'全部发现'},{id:'entry',label:'模拟进入与调查'}])+'<span data-map-discovery-preview-tools'+(memory.knowledgePreview==='entry'?'':' hidden')+'>'+neoSelectControl(ctx,'data-map-discovery-preview aria-label="模拟调查成功"','',[{id:'',label:'追加一次调查'} ,...map.nodes.flatMap(n=>(n.functionalities??[]).filter(f=>f.kind==='investigate').map(f=>({id:JSON.stringify([n.id,f.id]),label:(n.name??n.id)+' · '+(f.kind==='investigate'?f.label??'调查':'')})))])+'<button class="mini-action" data-map-discovery-preview-reset>重置模拟</button></span><small>'+ctx.escapeHtml(declaration?.source?.label??(editor?.writable()?'当前编辑':'只读预览'))+'</small>',
    content:'<div data-neo-map><p role="status">正在加载地图…</p></div>',
    bind(root,signal) {
      observe(signal);
      const host = root.querySelector<HTMLElement>('[data-neo-map]')!;
      const token={};
      if(memory.canvas?.stamp===stamp){host.replaceChildren(memory.canvas.svg);memory.canvas={...memory.canvas,token};}
      const sessionId = 'neo-map-'+(++sequence);
      let release:(()=>void)|undefined;
      let disposed = false;
      const active = ()=>!disposed && !signal.aborted && root.contains(host);
      const load = async()=>{
        const [projection] = await Promise.all([
          read(),
          loadSurfaceStyles('area-map'),
        ]);
        if (!active()) return;
        const {pics,issues} = projection;
        const initial=projectKnowledgePreview(projection,memory.knowledgePreview,memory.discoveryPreviewSteps),view=initial.view;
        if(memory.selected!==null && !projection.index.has(memory.selected))memory.selected=null;
        const resources = {escapeHtml:ctx.escapeHtml,pics,themeVars:initial.nameKnown?mapThemeVars(ctx,map.id,projection.theme,projection.themeGroup):undefined};
        const state:MapCanvas = {sessionId,view,atlasLayout:map.type==='atlas',currentMapId:map.id,revision:row.revision??0,selectedNodeId:memory.selected};
        const camera = memory.cameras.get(map.id)??fitAreaMap(view);
        memory.cameras.set(map.id,camera);
        const controls = {currentMapId:map.id,submitting:false,viewports:memory.cameras};
        let svg = host.querySelector<SVGSVGElement>('[data-area-map-viewport]');
        if (!svg) {
          host.innerHTML = renderAreaMapCanvas(resources,state,camera);
          svg = host.querySelector<SVGSVGElement>('[data-area-map-viewport]')!;
        } else {
          state.sessionId = svg.dataset.areaMapSession!;
          reconcileAreaMapCanvas(svg,resources,state);
          applyAreaMapCamera(svg,controls);
          svg.removeAttribute("aria-description");
        }
        memory.canvas={stamp,svg,token};
        if (issues.length) svg.setAttribute('aria-description',issues.join('；'));
        if(memory.locks.stamp!==stamp || !editor){memory.locks={all:false,one:null,stamp};}
        const suppress=()=>{memory.suppressClickUntil=Date.now()+150;};
        const tools=editor && mode==='current'?bindNodeCanvasTools(host,svg,editor,memory.locks,{
          ctx,selected:()=>memory.selected,camera:()=>memory.cameras.get(map.id)!,active:()=>active()&&memory.knowledgePreview==='author',
          suppress,select:id=>{memory.select?.(id,false);memory.focusRow?.(id);},
          create:(trigger,point)=>openMapNodeIdentity(ctx,ctrl,editor,'create',trigger,memory.selected,
            id=>{memory.selected=id;},point),
          error:reason=>ctrl.files.toast(String(reason),'error'),
        },signal):undefined;
        const stopCamera=bindAreaMapCamera(svg,controls,suppress,target=>!tools?.handles(target));
        release=()=>{stopCamera();tools?.dispose();};
        const nodes=new Map([...svg.querySelectorAll<SVGElement>('[data-area-map-node]')].map(el=>[el.dataset.areaMapNode!,el]));
        const updatePreview=()=>{
          const tools=root.querySelector<HTMLElement>('[data-map-discovery-preview-tools]');
          if(tools)tools.hidden=memory.knowledgePreview!=='entry';
          const next=projectKnowledgePreview(projection,memory.knowledgePreview,memory.discoveryPreviewSteps);
          state.view=next.view;resources.themeVars=next.nameKnown?mapThemeVars(ctx,map.id,projection.theme,projection.themeGroup):undefined;
          state.selectedNodeId=memory.selected;
          reconcileAreaMapCanvas(svg!,resources,state);applyAreaMapCamera(svg!,controls);
          nodes.clear();for(const el of svg!.querySelectorAll<SVGElement>('[data-area-map-node]'))nodes.set(el.dataset.areaMapNode!,el);
          // Canvas tools are retained and only the local projection changes.
        };
        root.addEventListener('change',event=>{
          const input=event.target;if(!(input instanceof HTMLSelectElement))return;
          if(input.hasAttribute('data-map-knowledge-preview')){
            if(memory.knowledgePreview!==input.value&&input.value==='entry')memory.discoveryPreviewSteps=[];
            memory.knowledgePreview=input.value as KnowledgePreview;
          }else if(input.hasAttribute('data-map-discovery-preview')&&input.value){
            const [nodeId,functionId]=JSON.parse(input.value) as [string,string];
            memory.discoveryPreviewSteps.push({nodeId,functionId});input.value='';
          }else return;
          updatePreview();tools?.update();
        },{signal});
        root.addEventListener('click',event=>{
          if((event.target as Element|null)?.closest('[data-map-discovery-preview-reset]')){
            memory.discoveryPreviewSteps=[];updatePreview();tools?.update();
          }
        },{signal});
        const select=memory.select=(id,locate)=>{
          if(!active())return;
          if(memory.selected!==null)nodes.get(memory.selected)?.setAttribute('aria-pressed','false');
          memory.selected=id;
          tools?.update();
          if(id===null)return;
          nodes.get(id)?.setAttribute('aria-pressed','true');
          const row=projection.index.get(id);
          if(!locate || !row?.drawable)return;
          const current=memory.cameras.get(map.id)!;
          const next=revealAreaMapPoint(svg,current,mapBody(row.node));
          if(next!==current){
            memory.cameras.set(map.id,next);
            applyAreaMapCamera(svg,controls);
          }
        };
        svg.addEventListener('click',event=>{
          if (Date.now()<memory.suppressClickUntil || !active()) return;
          const id=areaMapHit(event.target,svg)?.dataset.areaMapNode??null;
          select?.(id,false);
          memory.focusRow?.(id);
        },{signal});
      };
      void load().catch(()=>{if(active()) host.textContent='无法读取当前版本的地图声明。';});
      return {
        afterContentUpdate() {
          const next=root.querySelector('[data-neo-map]');
          if (next && next !== host) next.replaceWith(host);
        },
        dispose() { disposed=true; memory.select=undefined; release?.(); queueMicrotask(()=>{if(memory.canvas?.token===token) memory.canvas=undefined;}); },
      };
    },
  });
  const right=mapInspectorColumn(ctx,JSON.stringify([stamp,!!editor]),bindingKey,file,read,memory,focus=>{memory.focusRow=focus;},id=>memory.select?.(id,true),target=>{
    const matches=entityRows(ctrl,[target.table]).filter(item=>item.key===target.id);
    if(matches.length!==1)return ctrl.files.toast('来源缺失或有歧义。','error');
    const item=matches[0];
    ctrl.files.openDeclaration(item.record,item.table,item.key,item.path,true);
  },()=>readAreaMapGrantRelations(ctrl,row,declaration),editor,ctrl,row.record);
  return [center,right];
}
