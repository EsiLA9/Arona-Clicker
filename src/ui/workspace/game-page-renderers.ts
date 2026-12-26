import {bindTrainingShelf} from '../components/character/training-shelf';
import { refreshMountedFieldTrip } from '../pages/field-trip-interaction';
import { renderFieldTripPage } from '../components/map/field-trip-page';
import { renderNextStoryWorkspace,refreshNextStoryWorkspace } from '../components/story/next-story-workspace';
import { buildNextAreaModel } from '../components/world/next-area-model';
import { renderNextTrainingPage,refreshNextTrainingPage } from '../components/character/next-training-page';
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

const collectionFacts=['itemCollected','flagChanged','spotLevelChanged','areaEntered','storyCompleted','initEntered'] as const;
const areaPage:NextGamePage={
  render:renderNextAreaPage,
  refresh:refreshNextAreaPage,
  owner:'area',
  playPage:true,
  refreshFacts:['areaEntered','initEntered','spotLevelChanged'],
  tickRefresh:route=>route.kind==='contacts'?undefined:route.kind==='area'?['right','center']:['right'],
  visualModel:(ctx,state)=>state.workspace?.type==='contacts'?renderNextContactRegions(ctx,state,false).model:buildNextAreaModel(ctx,state,{parts:['right']}),
  supports(state,route){
    if(route.kind==='contacts')return state.workspace?.type==='contacts';
    if(state.workspace||state.conversationVariantId)return false;
    return route.kind==='area'||route.kind==='game'&&state.centerTab==='chat'&&(state.rightTab==='spot'||state.rightTab==='enh');
  },
};
/** Capability and implementation share the same declaration. Instance IDs never register pages. */
export const gamePageRenderers: GamePageRegistry = {
  'map-entry':{render:renderFieldTripPage,refresh:refreshMountedFieldTrip},
  map:{render:renderFieldTripPage,refresh:refreshMountedFieldTrip},
  'area-map':{render:renderNextAreaMapPage,refresh:refreshNextAreaMapPage,visualModel:nextAreaMapVisualModel,owner:'area-map',supports:(state,route)=>route.kind==='area-map'&&state.areaMapSession?.sessionId===route.sessionId},
  gacha:{render:renderNextGachaPage,refresh:refreshNextGachaPage,visualModel:nextGachaVisualModel,refreshFacts:collectionFacts,tickRefresh:'all',owner:'gacha',supports:(state,route)=>route.kind==='gacha'&&state.nextGacha?.id===route.sessionId},
  shop:{render:renderNextShopPage,refresh:refreshNextShopPage,visualModel:nextShopVisualModel,refreshFacts:collectionFacts,owner:'shop',supports:state=>state.workspace?.type==='shop'},
  'service:inventory': {render:renderNextInventoryPage,refresh:refreshNextInventoryPage,visualModel:nextInventoryVisualModel,refreshFacts:collectionFacts,tickRefresh:'all',owner:'service:inventory'},
  'service:settings': {render:renderNextSettingsPage,refresh:refreshNextSettingsPage,owner:'service:settings'},
  'service:records': { render:renderNextRecordsPage,refresh:refreshNextRecordsPage,visualModel:nextRecordsVisualModel,owner:'service:records' },
  'service:datapack':{render:renderNextDatapackPage,refresh:refreshNextDatapackPage,owner:'service:datapack'},
  'service:saves':{render:renderNextSavesPage,refresh:refreshNextSavesPage,visualModel:nextSavesVisualModel,tickRefresh:'all',owner:'service:saves'},
  story:{render:renderNextStoryWorkspace,refresh:refreshNextStoryWorkspace,owner:'story',supports:state=>state.workspace?.type==='story'},
  game:areaPage,
  area:areaPage,
  contacts:areaPage,
  character:{render:renderNextTrainingPage,bind:bindTrainingShelf,refresh:refreshNextTrainingPage,visualModel:()=>({sources:[]}),supports:(state,route)=>route.kind==='character'&&state.workspace?.type==='character'&&state.workspace.variantId===route.variantId},
};
