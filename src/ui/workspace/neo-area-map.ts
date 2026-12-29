import { loadSurfaceStyles } from '../utilities/surface-styles';
import type { AreaMapDef } from '../../data-services/contracts/area-map';
import type { UIContext } from '../runtime/context';
import { renderAreaMapCanvas, type MapCanvas } from '../components/map/area-map-workspace';
import { authorMapLookup, projectAuthorMap } from './area-map-projection';
import { areaMapHit, bindAreaMapCamera } from './area-map-camera';
import { applyAreaMapCamera, reconcileAreaMapCanvas } from './area-map-dom';
import { fitAreaMap } from './area-map-session';
import type { AuthorDeclarationView } from './author-view-contracts';
import type { EntityRow } from './entity-document';
import type { EntitySources } from './entity-sources';
import { createEditorWorkspaceColumn } from './editor-workspace-frame';

let sequence = 0;

export function neoAreaMapColumn(ctx:UIContext,ctrl:EntitySources,row:EntityRow,
  declaration:AuthorDeclarationView|undefined,observe:(signal:AbortSignal)=>void) {
  const mode = declaration?.mode ?? 'current';
  const map = row.value as unknown as AreaMapDef;
  return createEditorWorkspaceColumn(ctx,{
    slot:'center',key:'entity-center',hostId:'entity-center',workspaceOwner:'editor-workbench',
    themeScope:'center.editor',className:'neo-area-map neo-controls',scroll:'none',
    bindingKey:JSON.stringify(['neo-area-map',row.record,row.key,mode,row.revision,declaration?.source?.revision]),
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
          projectAuthorMap(map,authorMapLookup(ctrl,row,declaration)),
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
        svg.addEventListener('click',event=>{
          if (Date.now()<suppressUntil || !active()) return;
          const hit = areaMapHit(event.target,svg);
          svg.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');
          hit?.setAttribute('aria-pressed','true');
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
}
