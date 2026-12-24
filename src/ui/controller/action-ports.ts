// Controller composition: every leaf receives its own explicit query/command surface.
import type { UIController } from './controller';
import type { ShopActionPort } from './controller-actions-shop';
import type { GachaActionPort } from './controller-actions-gacha';
import type { GachaOfferPort } from './controller-gacha-feedback';
import type { VariantTrainingActionPort } from './controller-actions-variant-training';
import { createUIContext } from '../runtime/context';
import { getSpotReveal } from '../components/tooltip/tooltip';
import { withSurfaceStyles } from '../utilities/surface-styles';
import type { InventoryActionPort } from './controller-actions-inventory';
import type { AreaActionPort } from './controller-actions-area';
import type { SpotActionPort } from './controller-actions-spot';
import { createInventoryWorkspaceState } from '../utilities/inventory-view';
import { getForegroundInteractionStatus } from '../workspace/foreground-interaction';
import type { StoryActionPort } from './controller-actions-story';
import { resolveStoryPresentationSession } from '../workspace/story-presentation-session';
import { runConfirmedStoryReplay } from './story-replay-delivery';
import type { ContactActionPort } from './controller-actions-contacts';
import { bindContactsActions } from './controller-actions-contacts';
import type { GrowthActionPort } from './controller-actions-growth';
import { bindGrowthActions } from './controller-actions-growth';
import { bindCommerceEntries } from './controller-actions-gacha';
import { bindLegacyShopActions } from './controller-actions-shop';
import { nextContactBlocked, nextContactValid } from '../components/character/next-contacts-page';
import { patchCharacterCultivation } from '../components/character/character-cultivation';

export function createShopActions(ctrl:UIController):ShopActionPort {
  return {
    root:ctrl.root, currentShop:()=>ctrl.panelState.workspace?.type==='shop'?ctrl.panelState.workspace:undefined,
    labels:()=>({nameOf:createUIContext(ctrl.game).nameOf}),
    checkout:confirmation=>ctrl.commands.checkoutShop(confirmation),
    getShop:id=>ctrl.game.shopService.getShop(id),
    availability:(shop,spot,entry)=>ctrl.game.shopService.availability(shop,spot,entry),
    toast:(...args)=>ctrl.toast.show(...args), requestRefresh:(...args)=>ctrl.requestShopWorkspaceRefresh(...args),
    flush:()=>ctrl.flushUIUpdates(), leave:()=>ctrl.disposeShopWorkspace(),
  };
}
export function createGachaOfferActions(ctrl:UIController):GachaOfferPort {
  return {pull:confirmation=>ctrl.commands.pullGacha(confirmation),
    variantName:id=>ctrl.game.rosterSystem.getVariant(id)?.displayName,
    toast:(...args)=>ctrl.toast.show(...args), pushChat:entry=>ctrl.pushChat(entry)};
}
export function createGachaActions(ctrl:UIController):GachaActionPort {
  return {...createGachaOfferActions(ctrl),root:ctrl.root,currentVisit:()=>ctrl.panelState.nextGacha,
    surface:()=>ctrl.getCurrentSurfaceToken(),isCurrent:token=>ctrl.isSurfaceCurrent(token,false),
    mounted:()=>ctrl.isNextPageMounted('gacha'),modalOpen:()=>ctrl.modal.isOpen(),
    leave:()=>ctrl.returnFromNextGacha(),render:()=>ctrl.render(),
    labels:()=>({nameOf:createUIContext(ctrl.game).nameOf}),worldProgressId:()=>ctrl.game.state.worldProgressId??null};
}
export function createVariantTrainingActions(ctrl:UIController):VariantTrainingActionPort {
  return {root:ctrl.root,withStyles:(button,open)=>withSurfaceStyles(ctrl,'map',button,open),
    spot:id=>ctrl.game.world.spots.get(id),currentAreaId:()=>ctrl.game.getView().currentAreaId,
    utilityKnown:spot=>getSpotReveal(createUIContext(ctrl.game),spot).utilityKnown,
    functionalities:spot=>ctrl.game.spotFunctionalitySystem.functionalitiesOf(spot,ctrl.game.state),
    conditionMet:condition=>ctrl.game.conditionSystem.evaluateGroup(condition,ctrl.game.state),
    enter:(spotId,functionalityId)=>ctrl.commands.enterVariantTraining(spotId,functionalityId),
    showMap:runId=>{ctrl.panelState.mapEntrySource=undefined;ctrl.enterWorkspaceRoute({kind:'map',runId});ctrl.render();},
    toast:(...args)=>ctrl.toast.show(...args)};
}


export function createInventoryActions(ctrl:UIController):InventoryActionPort {
  return {
    root:ctrl.root,
    workspace:()=>ctrl.panelState.inventoryWorkspace??=createInventoryWorkspaceState(),
    items:()=>ctrl.game.registry.items,inventory:()=>ctrl.game.getView().inventory,
    itemVisible:id=>ctrl.game.getView().visibility.items[id]!==false,
    canUse:id=>{
      const item=ctrl.game.registry.items.get(id);
      return !!item&&item.type==='consumable'&&(ctrl.game.state.inventory[id]??0)>0&&
        (!item.useCondition||ctrl.game.conditionSystem.evaluateGroup(item.useCondition,ctrl.game.state));
    },
    useItem:id=>ctrl.commands.useItem(id),
    modal:{isOpen:()=>ctrl.modal.isOpen(),open:options=>ctrl.modal.open(options),close:()=>ctrl.modal.close()},
    surface:()=>ctrl.getCurrentSurfaceToken(),isCurrent:token=>ctrl.isSurfaceCurrent(token,false),
    worldGeneration:()=>ctrl.game.getWorldGeneration(),mounted:()=>ctrl.isNextPageMounted('service:inventory'),
    openInventory:()=>{if(ctrl.panelState.workspace)ctrl.disposeWorkspace();ctrl.navigateToService('inventory');ctrl.render();},
    toast:(...args)=>ctrl.toast.show(...args),render:()=>ctrl.render(),
    refreshItemColumn:button=>{if(!ctrl.refreshColumnContaining(button))ctrl.refreshPanels(['right']);},
  };
}
export function createAreaActions(ctrl:UIController):AreaActionPort {
  return {root:ctrl.root,state:{
    get service(){return ctrl.panelState.service;},
    get workspaceNavigation(){return ctrl.panelState.workspaceNavigation;},
    get conversationVariantId(){return ctrl.panelState.conversationVariantId;},
    set conversationVariantId(value){ctrl.panelState.conversationVariantId=value;},
    get centerTab(){return ctrl.panelState.centerTab;},set centerTab(value){ctrl.panelState.centerTab=value;},
    get storyGate(){return ctrl.panelState.storyGate;},set storyGate(value){ctrl.panelState.storyGate=value;},
  },
    hasWorkspace:()=>!!ctrl.panelState.workspace,
    allowed:intent=>getForegroundInteractionStatus(ctrl.game,ctrl.panelState,intent,
      intent==='openAreaOverview'?{confirmation:ctrl.modal.isOpen()}:{}).allowed,
    currentAreaId:()=>ctrl.game.getView().currentAreaId,areaName:id=>ctrl.game.world.areas.get(id)?.name,
    playback:owner=>ctrl.game.story.getPlaybackView(owner),deliveries:id=>ctrl.game.story.getAreaStoryDeliveries(id),
    activeChannel:()=>ctrl.game.story.getActiveStoryChannel(),
    commands:{
      travelToArea:id=>ctrl.commands.travelToArea(id),
      acceptAreaStoryDelivery:(...args)=>ctrl.commands.acceptAreaStoryDelivery(...args),
      recordUiDiagnostic:(...args)=>ctrl.commands.recordUiDiagnostic(...args),
    },toast:(...args)=>ctrl.toast.show(...args),pushTravel:notice=>ctrl.pendingTravelChats.push(notice),
    refreshPanels:parts=>ctrl.refreshPanels(parts),refreshChatPanel:()=>ctrl.refreshChatPanel(),
    enterWorkspaceRoute:route=>{ctrl.enterWorkspaceRoute(route);},
    returnFromAreaWorkspace:()=>ctrl.returnFromAreaWorkspace(),
    returnFromAreaWorkspaceForStory:owner=>ctrl.returnFromAreaWorkspaceForStory(owner),
    render:()=>ctrl.render(),deliverPendingRewardsBeforeStory:()=>ctrl.deliverPendingRewardsBeforeStory(),
    scheduleRender:()=>ctrl.scheduleRender(),forceToBottom:()=>ctrl.scroll.forceToBottom(),
  };
}
export function createSpotActions(ctrl:UIController):SpotActionPort {
  return {root:ctrl.root,state:{
    get workspaceNavigation(){return ctrl.panelState.workspaceNavigation;},
    get nextAreaEnhancementId(){return ctrl.panelState.nextAreaEnhancementId;},
    get nextAreaEnhancementFeedback(){return ctrl.panelState.nextAreaEnhancementFeedback;},
    set nextAreaEnhancementFeedback(value){ctrl.panelState.nextAreaEnhancementFeedback=value;},
  },facts:()=>{
      const {progressId,worldProgressId,currentAreaId,spotLevels,activeInit}=ctrl.game.state;
      return {progressId,worldProgressId,currentAreaId,spotLevels,activeInit};
    },
    spotName:id=>ctrl.game.world.spots.get(id)?.name,enhancementName:id=>ctrl.game.registry.enhancements.get(id)?.name,
    spotLevel:id=>ctrl.game.getView().spotLevels[id]??0,hasFunctionality:(id,kind)=>{
      const spot=ctrl.game.world.spots.get(id);
      return !!spot&&ctrl.game.spotFunctionalitySystem.hasFunctionality(spot,ctrl.game.state,kind);
    },
    paymentOptions:(id,action)=>ctrl.game.spot.getPaymentOptions(id,action),
    labelContext:()=>({nameOf:createUIContext(ctrl.game).nameOf}),
    modal:{closeIfOriginLost:()=>ctrl.modal.closeIfOriginLost(),open:options=>ctrl.modal.open(options),
      owns:button=>ctrl.modal.owns(button),close:()=>ctrl.modal.close()},
    decoratePortal:owner=>ctrl.gamePagePortalDecorator(owner),
    commands:{unlockSpot:(...args)=>ctrl.commands.unlockSpot(...args),upgradeSpot:(...args)=>ctrl.commands.upgradeSpot(...args),
      purchaseEnhancement:id=>ctrl.commands.purchaseEnhancement(id),collectSpotResource:(...args)=>ctrl.commands.collectSpotResource(...args)},
    surface:()=>ctrl.getCurrentSurfaceToken(),isCurrent:(token,mounted)=>ctrl.isSurfaceCurrent(token,mounted),
    worldGeneration:()=>ctrl.game.getWorldGeneration(),toast:(...args)=>ctrl.toast.show(...args),
    refreshCurrentAreaNav:reason=>ctrl.refreshCurrentAreaNav(reason),
    refreshCurrentSpotCards:reason=>ctrl.refreshCurrentSpotCards(reason),
    refreshCurrentEnhancementCards:reason=>ctrl.refreshCurrentEnhancementCards(reason),
    refreshColumnContaining:button=>ctrl.refreshColumnContaining(button),refreshPanels:parts=>ctrl.refreshPanels(parts),
    isNextPlayPageMounted:()=>ctrl.isNextPlayPageMounted(),openEnhancementManager:()=>ctrl.openEnhancementManager(),
    openGlobalEnhancementSelect:()=>ctrl.openGlobalEnhancementSelect(),parkInit:()=>ctrl.parkInit(),
    previewRetireInitRun:id=>ctrl.previewRetireInitRun(id),
  };
}


export function createStoryActions(ctrl:UIController):StoryActionPort {
  return {root:ctrl.root,
    conversationOwner:()=>ctrl.panelState.conversationVariantId,
    selectConversation:owner=>{ctrl.panelState.conversationVariantId=owner;},
    gate:{get:()=>ctrl.panelState.storyGate,set:value=>{ctrl.panelState.storyGate=value;}},
    workspace:()=>ctrl.panelState.workspace?.type==='story'?ctrl.panelState.workspace:undefined,
    hasActiveReplay:()=>!!ctrl.panelState.storyReplay&&!ctrl.panelState.storyReplay.completed,
    allowedChannel:(owner,replayId)=>{
      if(!ctrl.panelState.storyReplay||ctrl.panelState.storyReplay.completed)return !replayId;
      const session=resolveStoryPresentationSession(ctrl.game,ctrl.panelState,owner);
      return !!replayId&&session.replayId===replayId&&session.kind!=='unavailable'&&!session.readOnly;
    },
    bannerBlocking:(owner,replayId)=>ctrl.chat.bannerBlocking({...ctrl.panelState,conversationVariantId:owner},replayId),
    activeGate:(owner,replayId)=>!!ctrl.chat.activeGate({...ctrl.panelState,conversationVariantId:owner},replayId),
    surface:()=>ctrl.getCurrentSurfaceToken(),isCurrent:token=>ctrl.isSurfaceCurrent(token,false),
    worldGeneration:()=>ctrl.game.getWorldGeneration(),storyEntry:id=>ctrl.game.registry.storyEntries.get(id),
    startContext:id=>ctrl.game.registry.stories.get(id)?.startContext,
    playback:owner=>ctrl.game.story.getPlaybackView(owner),replayPlayback:id=>ctrl.game.story.getReplayPlaybackView(id),
    replayView:id=>ctrl.game.story.getReplayStoryView(id),
    storyView:owner=>owner?ctrl.game.getStoryView(owner):ctrl.game.getView().currentStory,
    replayStatus:id=>ctrl.game.story.getStoryReplayStatus(id),storyDirectory:()=>ctrl.game.story.getStoryDirectory(),
    activeInit:()=>ctrl.game.getView().activeInit??undefined,
    commands:{
      recordUiDiagnostic:(...args)=>ctrl.commands.recordUiDiagnostic(...args),
      startActiveStory:(...args)=>ctrl.commands.startActiveStory(...args),
      startCardStory:(...args)=>ctrl.commands.startCardStory(...args),
      startReplayEntry:(...args)=>ctrl.commands.startReplayEntry(...args),
      triggerPassiveStory:(...args)=>ctrl.commands.triggerPassiveStory(...args),
      clickSend:(...args)=>ctrl.commands.clickSend(...args),continueStory:(...args)=>ctrl.commands.continueStory(...args),
      submitStoryInput:(...args)=>ctrl.commands.submitStoryInput(...args),
      accelerateStoryPresentation:(...args)=>ctrl.commands.accelerateStoryPresentation(...args),
      continueReplayStory:(...args)=>ctrl.commands.continueReplayStory(...args),
      submitReplayStoryInput:(...args)=>ctrl.commands.submitReplayStoryInput(...args),
      accelerateReplayStoryPresentation:(...args)=>ctrl.commands.accelerateReplayStoryPresentation(...args),
    },
    confirmReplay:(id,owner)=>runConfirmedStoryReplay(ctrl,()=>ctrl.deliverPendingRewardsBeforeStory(),()=>ctrl.commands.replayStory(id,owner)),
    disposeWorkspace:()=>ctrl.disposeWorkspace(),openStoryWorkspace:options=>{ctrl.openStoryWorkspace(options);},
    refreshPanels:panels=>ctrl.refreshPanels(panels),refreshChatPanel:()=>ctrl.refreshChatPanel(),
    flushUIUpdates:()=>ctrl.flushUIUpdates(),deliverPendingRewardsBeforeStory:()=>ctrl.deliverPendingRewardsBeforeStory(),
    render:()=>ctrl.render(),toast:(...args)=>ctrl.toast.show(...args),
  };
}


export function createContactActions(ctrl:UIController):ContactActionPort {
  return {root:ctrl.root,state:{
    get leftTab(){return ctrl.panelState.leftTab;},set leftTab(value){ctrl.panelState.leftTab=value;},
    get centerTab(){return ctrl.panelState.centerTab;},set centerTab(value){ctrl.panelState.centerTab=value;},
    get rightTab(){return ctrl.panelState.rightTab;},set rightTab(value){ctrl.panelState.rightTab=value;},
    get conversationVariantId(){return ctrl.panelState.conversationVariantId;},
    set conversationVariantId(value){ctrl.panelState.conversationVariantId=value;},
    get selectedVariantId(){return ctrl.panelState.selectedVariantId;},
    set selectedVariantId(value){ctrl.panelState.selectedVariantId=value;},
    get storyGate(){return ctrl.panelState.storyGate;},set storyGate(value){ctrl.panelState.storyGate=value;},
    get workspace(){const w=ctrl.panelState.workspace;return w?.type==='contacts'||w?.type==='story'?w:w?{type:w.type}:undefined;},
  },commands:{
    activateStorySpace:(...args)=>ctrl.commands.activateStorySpace(...args),
    triggerAffectionPush:id=>ctrl.commands.triggerAffectionPush(id),markChatRead:id=>ctrl.commands.markChatRead(id),
  },
    modalOpen:()=>ctrl.modal.isOpen(),valid:id=>nextContactValid(createUIContext(ctrl.game),id),
    blocked:()=>!!nextContactBlocked(createUIContext(ctrl.game),ctrl.panelState),
    isOwned:id=>ctrl.game.rosterSystem.isOwned(ctrl.game.state,id),hasStory:id=>!!ctrl.game.getStoryView(id),
    readyStepCount:id=>ctrl.game.story.readyStepCount(id),selectContactsVariant:id=>ctrl.selectContactsVariant(id),
    openCharacterWorkspace:id=>ctrl.openCharacterWorkspace(id),disposeWorkspace:()=>ctrl.disposeWorkspace(),
    forceToBottom:()=>ctrl.scroll.forceToBottom(),refreshPanels:panels=>ctrl.refreshPanels(panels),
    refreshWorkspace:()=>ctrl.refreshWorkspace(),render:()=>ctrl.render(),
  };
}
export function createGrowthActions(ctrl:UIController):GrowthActionPort {
  return {root:ctrl.root,selectedVariant:()=>ctrl.panelState.selectedVariantId,
    isNextContacts:()=>ctrl.isNextPlayPageMounted()&&ctrl.panelState.workspace?.type==='contacts',
    cultivation:id=>ctrl.game.rosterSystem.cultivationOf(ctrl.game.state,id),
    level:id=>ctrl.game.rosterSystem.getOwned(ctrl.game.state,id)?.level??0,
    affection:id=>ctrl.game.rosterSystem.affectionLevelOf(ctrl.game.state,id),
    patchCultivation:(host,id,view)=>patchCharacterCultivation(createUIContext(ctrl.game),host,id,view),
    labels:()=>({nameOf:createUIContext(ctrl.game).nameOf}),
    commands:{
      equipEquipment:(...args)=>ctrl.commands.equipEquipment(...args),unequipEquipment:id=>ctrl.commands.unequipEquipment(id),
      equipGear:(...args)=>ctrl.commands.equipGear(...args),feedGearExp:(...args)=>ctrl.commands.feedGearExp(...args),
      upgradeGearTier:(...args)=>ctrl.commands.upgradeGearTier(...args),addExp:(...args)=>ctrl.commands.addExp(...args),
      addAffectionExp:(...args)=>ctrl.commands.addAffectionExp(...args),
      quoteStar:id=>ctrl.commands.quoteStar(id),breakthroughStar:confirmation=>ctrl.commands.breakthroughStar(confirmation),
    },surface:()=>ctrl.getCurrentSurfaceToken(),isCurrent:token=>ctrl.isSurfaceCurrent(token),
    toast:(...args)=>ctrl.toast.show(...args),refreshCharacterColumns:id=>ctrl.refreshCharacterColumns(id),
    refreshPanels:panels=>ctrl.refreshPanels(panels),
  };
}
/** Composition for a legacy or incremental physical column; no leaf sees another leaf's capabilities. */
export function bindCharacterCommerceActions(ctrl:UIController,scope:ParentNode=ctrl.root):void {
  bindContactsActions(createContactActions(ctrl),scope);
  bindGrowthActions(createGrowthActions(ctrl),scope);
  bindCommerceEntries({openGacha:()=>ctrl.openGachaModal(),openSpotGacha:(id,button)=>ctrl.openSpotGachaModal(id,button),
    openSpotShop:id=>ctrl.openSpotShopModal(id),bindLegacyPulls:buttons=>ctrl.bindGachaButtons(buttons)},scope);
  bindLegacyShopActions({...createShopActions(ctrl),surface:()=>ctrl.getCurrentSurfaceToken(),
    isCurrent:token=>ctrl.isSurfaceCurrent(token),modal:{open:options=>ctrl.modal.open(options),close:()=>ctrl.modal.close()}},scope);
}
