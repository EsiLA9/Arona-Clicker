import { renderNextStoryWorkspace,refreshNextStoryWorkspace } from '../components/story/next-story-workspace';
import { buildNextAreaModel } from '../components/world/next-area-model';
import { renderNextContactRegions } from '../components/character/next-contacts-page';
import { renderNextSettingsPage,refreshNextSettingsPage } from '../components/settings/next-settings-page';
import { renderNextDatapackPage,refreshNextDatapackPage } from '../components/shared/next-datapack-page';
import { renderNextSavesPage,refreshNextSavesPage,nextSavesVisualModel } from '../components/shared/next-saves-page';
import { refreshNextRecordsPage, renderNextRecordsPage,nextRecordsVisualModel } from '../components/shared/next-records-page';
import { refreshNextInventoryPage,renderNextInventoryPage,nextInventoryVisualModel } from '../components/inventory/next-inventory-page';
import { renderNextAreaMapPage,refreshNextAreaMapPage,nextAreaMapVisualModel } from '../components/map/next-area-map-page';
import { renderNextAreaPage } from '../components/world/next-area-page';
import { refreshNextAreaPage } from './next-area-refresh';
import { renderNextShopPage, refreshNextShopPage, nextShopVisualModel } from '../components/inventory/next-shop-page';
import { renderNextGachaPage,refreshNextGachaPage,nextGachaVisualModel } from '../components/character/next-gacha-page';

import type { NextGamePage, GamePageRegistry } from './game-page-contracts';

const areaPage:NextGamePage={
  render:renderNextAreaPage,
  refresh:refreshNextAreaPage,
  bind:(root,bindings,own)=>bindings.area(root,own),
  playPage:true,
  visualModel:(ctx,state)=>state.workspace?.type==='contacts'?renderNextContactRegions(ctx,state,false).model:buildNextAreaModel(ctx,state,{parts:['right']}),
  supports(state,route){
    if(route.kind==='contacts')return state.workspace?.type==='contacts';
    if(state.workspace||state.conversationVariantId)return false;
    return route.kind==='area'||route.kind==='game'&&state.centerTab==='chat'&&(state.rightTab==='spot'||state.rightTab==='enh');
  },
};
/** Capability and implementation share the same declaration. Instance IDs never register pages. */
export const gamePageRenderers: GamePageRegistry = {
  'area-map':{render:renderNextAreaMapPage,refresh:refreshNextAreaMapPage,visualModel:nextAreaMapVisualModel,bind:(root,bindings,own)=>bindings.areaMap(root,own),supports:(state,route)=>route.kind==='area-map'&&state.areaMapSession?.sessionId===route.sessionId},
  gacha:{render:renderNextGachaPage,refresh:refreshNextGachaPage,visualModel:nextGachaVisualModel,bind:(root,bindings,own)=>bindings.gacha(root,own),supports:(state,route)=>route.kind==='gacha'&&state.nextGacha?.id===route.sessionId},
  shop:{render:renderNextShopPage,refresh:refreshNextShopPage,visualModel:nextShopVisualModel,bind:(root,bindings,own)=>bindings.shop(root,own),supports:state=>state.workspace?.type==='shop'},
  'service:inventory': {render:renderNextInventoryPage,refresh:refreshNextInventoryPage,visualModel:nextInventoryVisualModel,bind:(root,bindings,own)=>bindings.inventory(root,own)},
  'service:settings': {render:renderNextSettingsPage,refresh:refreshNextSettingsPage,bind:(root,bindings,own)=>bindings.settings(root,own)},
  'service:records': { render:renderNextRecordsPage,refresh:refreshNextRecordsPage,visualModel:nextRecordsVisualModel,bind:(root,bindings,own)=>bindings.records(root,own) },
  'service:datapack':{render:renderNextDatapackPage,refresh:refreshNextDatapackPage,bind:(root,bindings,own)=>bindings.datapack(root,own)},
  'service:saves':{render:renderNextSavesPage,refresh:refreshNextSavesPage,visualModel:nextSavesVisualModel,bind:(root,bindings,own)=>bindings.saves(root,own)},
  story:{render:renderNextStoryWorkspace,refresh:refreshNextStoryWorkspace,bind:(root,bindings,own)=>bindings.story(root,own),supports:state=>state.workspace?.type==='story'},
  game:areaPage,
  area:areaPage,
  contacts:areaPage,
};
