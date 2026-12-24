import { renderNextStoryWorkspace,refreshNextStoryWorkspace,bindNextStoryWorkspace } from '../components/story/next-story-workspace';
import type { UIContext } from '../runtime/context';
import type { UIController } from '../controller/controller';
import type { NextGamePageScope } from './next-page-host';
import { bindNextAreaActions } from '../controller/controller-actions-next-area';
import { bindNextShopActions } from '../controller/controller-actions-shop';
import { bindNextGachaActions } from '../controller/controller-actions-gacha';
import { bindNextInventoryPage } from '../controller/controller-actions-inventory';
import { buildNextAreaModel } from '../components/world/next-area-model';
import { renderNextContactRegions } from '../components/character/next-contacts-page';
import { renderNextSettingsPage,refreshNextSettingsPage,bindNextSettingsPage } from '../components/settings/next-settings-page';
import type { PanelState } from '../components/shared/app-shell';
import type { WorkspaceRoute, WorkspaceServicePage } from './workspace-router';
import { renderNextDatapackPage,refreshNextDatapackPage,bindNextDatapackPage } from '../components/shared/next-datapack-page';
import { renderNextSavesPage,refreshNextSavesPage,nextSavesVisualModel } from '../components/shared/next-saves-page';
import { bindNextSavesPage } from '../controller/next-saves-actions';
import { refreshNextRecordsPage, renderNextRecordsPage,nextRecordsVisualModel,bindNextRecordsActions } from '../components/shared/next-records-page';
import { refreshNextInventoryPage,renderNextInventoryPage,nextInventoryVisualModel } from '../components/inventory/next-inventory-page';
import { renderNextAreaMapPage,refreshNextAreaMapPage,nextAreaMapVisualModel,bindNextAreaMapPositions } from '../components/map/next-area-map-page';
import { renderNextAreaPage } from '../components/world/next-area-page';
import { refreshNextAreaPage } from './next-area-refresh';
import { renderNextShopPage, refreshNextShopPage, nextShopVisualModel, bindNextShopPositions } from '../components/inventory/next-shop-page';
import { renderNextGachaPage,refreshNextGachaPage,nextGachaVisualModel,bindNextGachaPositions } from '../components/character/next-gacha-page';
import { LocalStorageAdapter, type StorageAdapter } from '../../data-services/persistence/storage-adapter';
import type { NextPageVisualModel } from '../components/world/next-visual-layers';
import type { NextPlayScene } from './next-play-scene';

/** A player preference is not a mounted page or a color-engine session. */
export type GamePagePreference = 'legacy' | 'next';
export const gamePagePreferenceKey='acprogram.game-page-renderer.v1';
const preferenceStorage=new LocalStorageAdapter();
/** This browser's player choice, independent of a game's data and the current page capability. */
export function readGamePagePreference(storage:Pick<StorageAdapter,'get'>=preferenceStorage):GamePagePreference{
  try{return storage.get(gamePagePreferenceKey)==='next'?'next':'legacy';}
  catch{return 'legacy';}
}
export function rememberGamePagePreference(preference:GamePagePreference,storage:Pick<StorageAdapter,'set'>=preferenceStorage):boolean{
  try{storage.set(gamePagePreferenceKey,preference);return true;}
  catch{return false; /* A blocked preference must never interrupt the working page. */}
}
export type GamePageKey = Exclude<WorkspaceRoute['kind'], 'service'> | `service:${WorkspaceServicePage}`;
export type NextPagePart = 'left' | 'center' | 'right';
export interface NextPageRefresh {
  state:PanelState;
  route:WorkspaceRoute;
  parts?:readonly NextPagePart[];
  /** A live local control changed only browsing state, not game facts. */
  reason?:'local-selection'|'local-detail';
  factsOnly?:boolean;
  /** Known character fact or presentation notification, not a scene change. */
  targetVariantId?:string;
  previousScene?:NextPlayScene;
  scene?:NextPlayScene;
  includeChat?:boolean;
  beforeRemove(node:HTMLElement):void;
  bindRegion(node:HTMLElement):void;
}
export interface NextGamePage {
  render(ctx:UIContext,state:PanelState,route:WorkspaceRoute):string;
  /** A mixed legacy route can opt in for the states its real implementation covers. */
  supports?(state:PanelState,route:WorkspaceRoute):boolean;
  /** Only retained pages opt into refresh; the rest use the normal mount flow. */
  refresh?(root:HTMLElement,ctx:UIContext,update:NextPageRefresh):void|NextPageVisualModel;
  /** Pages with real managed image slots share the same mounted paint lifetime. */
  visualModel?(ctx:UIContext,state:PanelState):NextPageVisualModel;
  /** Bind local UI intents once, independent of managed image support. */
  bind?(root:HTMLElement,controller:UIController,own:(dispose:()=>void)=>void,scope:NextGamePageScope):()=>void;
}
export type GamePageRegistry = Readonly<Partial<Record<GamePageKey, NextGamePage>>>;
export type GamePageResolution =
  | { renderer: 'legacy'; preference: GamePagePreference; route: WorkspaceRoute }
  | { renderer: 'next'; preference: 'next'; route: WorkspaceRoute; implementation: NextGamePage };

const areaPage:NextGamePage={
  render:renderNextAreaPage,
  refresh:refreshNextAreaPage,
  bind:(root,ctrl,_own,scope)=>bindNextAreaActions(ctrl,root,scope),
  visualModel:(ctx,state)=>state.workspace?.type==='contacts'?renderNextContactRegions(ctx,state,false).model:buildNextAreaModel(ctx,state,{parts:['right']}),
  supports(state,route){
    if(route.kind==='contacts')return state.workspace?.type==='contacts';
    if(state.workspace||state.conversationVariantId)return false;
    return route.kind==='area'||route.kind==='game'&&state.centerTab==='chat'&&(state.rightTab==='spot'||state.rightTab==='enh');
  },
};
/** Capability and implementation share the same declaration. Instance IDs never register pages. */
export const gamePageRenderers: GamePageRegistry = {
  'area-map':{render:renderNextAreaMapPage,refresh:refreshNextAreaMapPage,visualModel:nextAreaMapVisualModel,bind:(root,ctrl,own)=>{own(bindNextAreaMapPositions(root,ctrl));return ctrl.areaMaps.bindMountedNextPage(root);},supports:(state,route)=>route.kind==='area-map'&&state.areaMapSession?.sessionId===route.sessionId},
  gacha:{render:renderNextGachaPage,refresh:refreshNextGachaPage,visualModel:nextGachaVisualModel,bind:(root,ctrl,own)=>{own(bindNextGachaPositions(root,ctrl));return bindNextGachaActions(ctrl,root);},supports:(state,route)=>route.kind==='gacha'&&state.nextGacha?.id===route.sessionId},
  shop:{render:renderNextShopPage,refresh:refreshNextShopPage,visualModel:nextShopVisualModel,bind:(root,ctrl,own)=>{own(bindNextShopPositions(root,ctrl));return bindNextShopActions(ctrl,root);},supports:state=>state.workspace?.type==='shop'},
  'service:inventory': {render:renderNextInventoryPage,refresh:refreshNextInventoryPage,visualModel:nextInventoryVisualModel,bind:(root,ctrl,_own,scope)=>bindNextInventoryPage(ctrl,root,scope.ownerKey)},
  'service:settings': {render:renderNextSettingsPage,refresh:refreshNextSettingsPage,bind:bindNextSettingsPage},
  'service:records': { render:renderNextRecordsPage,refresh:refreshNextRecordsPage,visualModel:nextRecordsVisualModel,bind:(root,ctrl)=>bindNextRecordsActions(root,()=>ctrl.createNextGamePageContext(),(parts,reason)=>ctrl.refreshMountedNextGamePage(undefined,parts,false,undefined,reason)) },
  'service:datapack':{render:renderNextDatapackPage,refresh:refreshNextDatapackPage,bind:bindNextDatapackPage},
  'service:saves':{render:renderNextSavesPage,refresh:refreshNextSavesPage,visualModel:nextSavesVisualModel,bind:(root,ctrl)=>bindNextSavesPage(ctrl,root)},
  story:{render:renderNextStoryWorkspace,refresh:refreshNextStoryWorkspace,bind:bindNextStoryWorkspace,supports:state=>state.workspace?.type==='story'},
  game:areaPage,
  area:areaPage,
  contacts:areaPage,
};
export function isNextPlayPage(page:GamePageResolution):boolean{
  return page.renderer==='next'&&page.implementation===areaPage&&(page.route.kind==='game'||page.route.kind==='area'||page.route.kind==='contacts');
}
export function gamePageKey(route: WorkspaceRoute): GamePageKey {
  return route.kind === 'service' ? `service:${route.page}` : route.kind;
}
export function selectGamePage(preference: GamePagePreference, route: WorkspaceRoute,
  registry: GamePageRegistry = gamePageRenderers, state?:PanelState): GamePageResolution {
  const implementation = preference === 'next' ? registry[gamePageKey(route)] : undefined;
  return implementation&&(!implementation.supports||state&&implementation.supports(state,route))
    ? { renderer:'next', preference:'next', route, implementation }
    : { renderer:'legacy', preference, route };
}