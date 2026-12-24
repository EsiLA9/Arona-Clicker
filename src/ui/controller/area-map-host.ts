import type { UIController } from './controller';
import type { AreaMapHost } from '../workspace/area-map-controller';
import { getForegroundInteractionStatus } from '../workspace/foreground-interaction';
import { createUIContext } from '../runtime/context';
import { getSpotReveal } from '../components/tooltip/tooltip';
import { renderAreaNavigationContent } from '../columns/area-navigation';
import { reconcileAreaMapDOM } from '../workspace/area-map-dom';
import { bindInventoryActions } from './controller-actions-inventory';
import { bindAreaActions } from './controller-actions-area';
import { bindSpotActions } from './controller-actions-spot';
import { createInventoryActions,createAreaActions,createSpotActions } from './action-ports';
import { bindEntityPresentationActions,createEntityPresentationActions } from './controller-actions-presentation';
import { withSurfaceStyles } from '../utilities/surface-styles';
export function createAreaMapHost(c:UIController):AreaMapHost{
  return {get root(){return c.root;},get started(){return c.started;},panelState:{
    get areaMapSession(){return c.panelState.areaMapSession;},set areaMapSession(v){c.panelState.areaMapSession=v;},
    get workspaceNavigation(){return c.panelState.workspaceNavigation;},set workspaceNavigation(v){c.panelState.workspaceNavigation=v;},
    get nextAreaSpotId(){return c.panelState.nextAreaSpotId;},set nextAreaSpotId(v){c.panelState.nextAreaSpotId=v;},
    get service(){return c.panelState.service;},set service(v){c.panelState.service=v;},
    get leftTab(){return c.panelState.leftTab;},set leftTab(v){c.panelState.leftTab=v;},
    get centerTab(){return c.panelState.centerTab;},set centerTab(v){c.panelState.centerTab=v;},
    get rightTab(){return c.panelState.rightTab;},set rightTab(v){c.panelState.rightTab=v;},
    get selectedVariantId(){return c.panelState.selectedVariantId;},set selectedVariantId(v){c.panelState.selectedVariantId=v;},
    get conversationVariantId(){return c.panelState.conversationVariantId;},set conversationVariantId(v){c.panelState.conversationVariantId=v;},
    hasWorkspace:()=>!!c.panelState.workspace,clearWorkspace:()=>{c.panelState.workspace=undefined;},
  },get areaMap(){return c.game.areaMap;},generation:()=>c.game.getWorldGeneration(),
  locationFacts:()=>({currentAreaId:c.game.state.currentAreaId,activeInit:c.game.state.activeInit}),
  spot:id=>{const spot=c.game.world.spots.get(id);return spot?{id:spot.id,areaId:spot.areaId}:undefined;},
  spotVisible:id=>{const spot=c.game.world.spots.get(id);return !!spot&&getSpotReveal(createUIContext(c.game),spot).stage!=='invisible';},
  areaName:id=>c.game.world.areas.get(id)?.name,playback:owner=>c.game.story.getPlaybackView(owner),
  commands:{openAreaMapFromArea:id=>c.commands.openAreaMapFromArea(id),openCollectedAreaMap:index=>c.commands.openCollectedAreaMap(index),
    closeAreaMapSession:()=>c.commands.closeAreaMapSession(),observeAreaMapSession:ids=>c.commands.observeAreaMapSession(ids),
    openAreaMapFromNode:(...args)=>c.commands.openAreaMapFromNode(...args),travelToArea:id=>c.commands.travelToArea(id)},
  admission:(intent,submitting)=>getForegroundInteractionStatus(c.game,c.panelState,intent,{confirmation:c.modal.isOpen(),submitting}).allowed,
  isNextPageMounted:key=>c.isNextPageMounted(key),isNextPlayPageMounted:()=>c.isNextPlayPageMounted(),packInteractionBlocked:()=>c.packInteractionBlocked(),
  workspaceLocation:()=>c.workspaceLocation(),enterWorkspaceRoute:route=>c.enterWorkspaceRoute(route),render:()=>c.render(),
  scheduleRender:()=>c.scheduleRender(),flushUIUpdates:()=>c.flushUIUpdates(),requestUIUpdate:request=>c.requestUIUpdate(request),
  refreshNext:(parts,factsOnly)=>c.refreshMountedNextGamePage(undefined,parts,factsOnly),
  reconcileLegacy:(session,allowed)=>reconcileAreaMapDOM(c.root,createUIContext(c.game),c.panelState,session,c.popovers,allowed),
  renderLeft:()=>renderAreaNavigationContent(createUIContext(c.game),c.panelState),
  bindLeft:element=>{bindInventoryActions(createInventoryActions(c),element);bindAreaActions(createAreaActions(c),element);bindSpotActions(createSpotActions(c),element);bindEntityPresentationActions(createEntityPresentationActions(c),element);},
  dismiss:node=>c.popovers.dismissBeforeRootMutation(node),retain:()=>c.popovers.retainIfAnchored(),
  withStyles:(trigger,open)=>withSurfaceStyles(c,'area-map',trigger,open),pushTravel:notice=>{c.pendingTravelChats.push(notice);}};
}
