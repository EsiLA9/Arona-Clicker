import { loadSurfaceStyles } from '../utilities/surface-styles';
import type { AreaMapDef } from '../../data-services/contracts/area-map';
import type { UIContext } from '../runtime/context';
import { renderAreaMapCanvas, type MapCanvas } from '../components/map/area-map-workspace';
import { authorMapLookup, projectAuthorMap } from './area-map-projection';
import { areaMapHit, bindAreaMapCamera } from './area-map-camera';
import { applyAreaMapCamera, reconcileAreaMapCanvas } from './area-map-dom';
import { fitAreaMap } from './area-map-session';
import type { AuthorFileView } from './author-view-contracts';
import type { EntityRow } from './entity-document';
import { mapInspectorColumn } from './neo-area-map-inspector';
import { entityRows } from './entity-document';
import type { EntityWorkbenchActions } from './entity-sources';
import { createEditorWorkspaceColumn } from './editor-workspace-frame';

let sequence = 0;

export function neoAreaMapColumns(ctx:UIContext,ctrl:EntityWorkbenchActions,row:EntityRow,
  file:AuthorFileView|undefined,observe:(signal:AbortSignal)=>void) {
  const declaration=file?.declaration;
  const mode = declaration?.mode ?? 'current';
  const map = row.value as unknown as AreaMapDef;
  let pending:ReturnType<typeof projectAuthorMap>|undefined;
  const read=()=>pending??=projectAuthorMap(map,authorMapLookup(ctrl,row,declaration));
  let select:((id:string|null)=>void)|undefined;
  const bindingKey=JSON.stringify(['neo-area-map',row.record,row.key,mode,row.revision,declaration?.source?.revision]);
  const center=createEditorWorkspaceColumn(ctx,{
    slot:'center',key:'entity-center',hostId:'entity-center',workspaceOwner:'editor-workbench',
    themeScope:'center.editor',className:'neo-area-map neo-controls',scroll:'none',
    bindingKey,
    title:'区域导航图 · '+row.label,
    titleActions:'<small>'+ctx.escapeHtml(declaration?.source?.label??'只读预览')+'</small>',
    content:'<div data-neo-map><p role="status">正在加载地图…</p></div>',
    bind(root,signal) {
      observe(signal);
      const host = root.querySelector<HTMLElement>('[data-neo-map]')!;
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
        const {view,pics,issues} = projection;
        const resources = {escapeHtml:ctx.escapeHtml,pics};
        const state:MapCanvas = {sessionId,view,currentMapId:map.id,revision:row.revision??0,selectedNodeId:null};
        const camera = fitAreaMap(view);
        const controls = {currentMapId:map.id,submitting:false,viewports:new Map([[map.id,camera]])};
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
        if (issues.length) svg.setAttribute('aria-description',issues.join('；'));
        let suppressUntil = 0;
        release = bindAreaMapCamera(svg,controls,()=>{suppressUntil=Date.now()+150;});
        select=id=>{
          if(!active())return;
          state.selectedNodeId=id;
          for(const node of svg.querySelectorAll<SVGElement>('[data-area-map-node]')){
            const pressed=String(node.dataset.areaMapNode===id);
            if(node.getAttribute('aria-pressed')!==pressed)node.setAttribute('aria-pressed',pressed);
          }
        };
        svg.addEventListener('click',event=>{
          if (Date.now()<suppressUntil || !active()) return;
          select?.(areaMapHit(event.target,svg)?.dataset.areaMapNode??null);
        },{signal});
      };
      void load().catch(()=>{if(active()) host.textContent='无法读取当前版本的地图声明。';});
      return {
        afterContentUpdate() {
          const next=root.querySelector('[data-neo-map]');
          if (next && next !== host) next.replaceWith(host);
        },
        dispose() { disposed=true; release?.(); },
      };
    },
  });
  const right=mapInspectorColumn(ctx,bindingKey,file,read,id=>select?.(id),target=>{
    const matches=entityRows(ctrl,[target.table]).filter(item=>item.key===target.id);
    if(matches.length!==1)return ctrl.files.toast('来源缺失或有歧义。','error');
    const item=matches[0];
    ctrl.files.openDeclaration(item.record,item.table,item.key,item.path,true);
  });
  return [center,right];
}
