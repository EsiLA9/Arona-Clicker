import {captureNextScrolls,restoreNextScrolls,createNextScrollMemory} from '../../workspace/next-scroll';
import type {AreaMapSession} from '../../workspace/area-map-session';
import type { UIContext } from '../../runtime/context';
import type { PanelState } from '../../workspace/panel-state';
type AreaMapPageState = Pick<PanelState, 'conversationVariantId' | 'storyGate' | 'storyReplay' | 'workspace' | 'workspaceNavigation' | 'areaMapSession' | 'nextAreaSpotId' | 'rightTab'>;

import type { NextPageRefresh } from '../../workspace/game-page-contracts';
import { renderNextGameHud } from '../shared/next-game-hud';
import { renderAreaMapSurface } from './area-map-workspace';
import { nextAreaMapTargetSources,renderNextAreaMapDetail } from './next-area-map-detail';
import { buildNextAreaModel,type NextAreaModel } from '../world/next-area-model';
import { renderAreaLeft,renderFacilityRow } from '../world/next-area-page';
import { patchUnit,patchChild,updateRegion } from '../../workspace/next-region-patch';
import { reconcileAreaMapDOM } from '../../workspace/area-map-dom';
import { getForegroundInteractionStatus } from '../../workspace/foreground-interaction';
import type { NextPageVisualModel } from '../world/next-visual-layers';

function currentModel(ctx:UIContext,state:AreaMapPageState):NextAreaModel{
  return buildNextAreaModel(ctx,state,{parts:['left','right']});
}
function visualModel(ctx:UIContext,state:AreaMapPageState,model:NextAreaModel):NextPageVisualModel{
  const s=state.areaMapSession;
  return {sources:[...model.sources,...(s?nextAreaMapTargetSources(ctx,s):[])]};
}
export function nextAreaMapVisualModel(ctx:UIContext,state:AreaMapPageState):NextPageVisualModel{
  return visualModel(ctx,state,currentModel(ctx,state));
}
function renderLeft(ctx:UIContext,state:AreaMapPageState,model:NextAreaModel):string{
  const facilities=model.spots.map(spot=>renderFacilityRow(ctx,model,state,spot,true)).join('');
  return renderAreaLeft(ctx,model,'map',`<section class="next-map-local"><h3>当前区域设施</h3><div class="next-area-facilities">${facilities||'<p class="next-area-empty">这里暂无可见设施</p>'}</div></section>`);
}
function patchLeft(current:HTMLElement,next:HTMLElement,update:NextPageRefresh):boolean{
  return patchChild(current,next,'.next-area-hero',update)
    &&patchChild(current,next,'.next-area-places',update)
    &&patchChild(current,next,'.next-map-local',update);
}
export function renderNextAreaMapPage(ctx:UIContext,state:AreaMapPageState):string{
  const s=state.areaMapSession;
  if(!s)return '<main class="next-area-page">地图会话已结束</main>';
  const map=renderAreaMapSurface(ctx,s),model=currentModel(ctx,state);
  return '<main class="next-area-page next-area-map-page" data-next-area-map-page data-workspace-frame="area-map" data-next-map-session="'+ctx.escapeHtml(s.sessionId)+'">'
    +renderNextGameHud('区域地图',{back:{label:'返回原处',attrs:'data-area-map-action="close" data-next-wave-navigation'}})
    +'<div class="next-area-layout" data-next-area-map-columns><aside class="next-area-column next-area-left" data-next-area-map-left data-next-motion-clip="left">'+renderLeft(ctx,state,model)+'</aside>'
    +'<section class="next-area-column next-area-center next-map-viewport-panel" data-next-area-map-center data-next-motion-clip="map-center">'+map.center+'</section>'
    +'<aside class="next-area-column next-area-right next-map-inspector" data-next-area-map-right data-next-motion-clip="map-target"><header class="next-area-facility-tabs"><strong>地图目标</strong></header>'+map.right+map.actions+'</aside></div></main>';
}
export function refreshNextAreaMapPage(root:HTMLElement,ctx:UIContext,update:NextPageRefresh):NextPageVisualModel{
  const state=update.state,s=state.areaMapSession,model=currentModel(ctx,state);
  if(!s)return {sources:[]};
  updateRegion(root.querySelector('[data-next-area-map-left]'),renderLeft(ctx,state,model),update,patchLeft);
  // Left-only tick refresh does not touch the viewport, its pointer capture or inspector.
  if(!update.parts||update.parts.includes('center')||update.parts.includes('right')){
    const gate=getForegroundInteractionStatus(ctx.game,state,'attemptAreaTravel',{submitting:s.submitting});
    const ok=reconcileAreaMapDOM(root,ctx,s,{dismissBeforeRootMutation:node=>update.beforeRemove(node as HTMLElement),retainIfAnchored:()=>{}},gate.allowed&&!s.travelUnconfirmed,{
      detail:renderNextAreaMapDetail,patchDetail:(current,desired)=>{patchUnit(current,desired,update);},
    });
    if(!ok)throw Error('AreaMap viewport no longer belongs to its active session');
  }
  return visualModel(ctx,state,model);
}
const mapPositions=createNextScrollMemory<AreaMapSession>();
export function bindNextAreaMapPositions(root:HTMLElement,source:AreaMapSession|undefined,owner:string):()=>void{
  if(!source)return ()=>{};
  const positions=mapPositions(source,owner);
  const localKey=(node:HTMLElement)=>node.hasAttribute('data-next-area-left-scroll')?undefined:node.dataset.uiScrollKey;
  restoreNextScrolls(root,positions,localKey);
  return ()=>captureNextScrolls(root,positions,localKey);
}
