import { AREA_MAP_REGION } from '../workspace/area-map-controller';
import { regionReceipt,type UIUpdateExecutor } from '../update/ui-update-executor';
import { type AreaActionPort } from "./area-actions";
import { type SpotActionPort } from "./spot-actions";
import { type AreaMapHost } from "../workspace/area-map-controller";
import { resolveAppRoute } from "../workspace/app-route";
import { type NextGamePageScope } from "../workspace/next-page-host";
import { createUIContext } from "../runtime/context";
import { bindAreaActions, bindAreaTravelButton } from "./area-actions";
import { bindSpotActions } from "./spot-actions";
import { AreaMapController } from "../workspace/area-map-controller";
import { getForegroundInteractionStatus } from "../workspace/foreground-interaction";
import { getSpotReveal } from "../components/tooltip/tooltip";
import { nextVisibleEnhancementIds } from "../components/world/next-area-enhancements";
import { currentWorkspaceRoute, returnFromAreaWorkspace } from "../workspace/workspace-navigation";
import { createWorkspaceNavigation, type WorkspaceLocation, type WorkspaceRoute } from "../workspace/workspace-router";
import type { RuntimeUiReadModel } from '../../arona-clicker/contracts/runtime/ui-read-model';
import type { PanelState } from '../workspace/panel-state';
import type { UIUpdateRequest } from '../update/ui-update-types';
import type { UISurfaceToken } from '../update/ui-surface';
import type { ModalManager } from '../interaction/modal';
import type { ToastService } from '../components/shared/toast';
import type { NextPagePart,OwnPageResource } from '../workspace/game-page-contracts';
import type { NextPageHost } from '../workspace/next-page-host';
import { bindNextAreaActions } from './next-area-actions';
import { bindNextAreaMapPositions } from '../components/map/next-area-map-page';

interface AreaPagePort {
  root:HTMLElement;state():PanelState;read():RuntimeUiReadModel;
  commands:AreaActionPort['commands']&SpotActionPort['commands']&AreaMapHost['commands'];
  modal:ModalManager;toast:ToastService;
  started():boolean;owner():string;
  resume():NextPageHost['resume'];discardResume():void;reconcileContacts(route:WorkspaceRoute):void;
  currentWorkspaceRoute():WorkspaceRoute;committedRoute():WorkspaceRoute;
  enterWorkspaceRoute(route:WorkspaceRoute):boolean;workspaceLocation():WorkspaceLocation;
  beginNavigation():void;cancelNavigation():void;afterNavigationMount(action:()=>void):void;undoOnNavigationFailure(action:()=>void):void;
  packInteractionBlocked():boolean;isNextPageMounted(key:'area-map'):boolean;isNextPlayPageMounted():boolean;
  openStory():boolean;openContacts(owner?:string):boolean;
  withMapStyles(trigger:HTMLElement,open:()=>void):void;
  pushTravel:AreaMapHost['pushTravel'];
  refreshPanels:AreaActionPort['refreshPanels'];refreshChatPanel():void;render():void;scheduleRender():void;flushUIUpdates():void;
  requestUIUpdate(request:UIUpdateRequest):void;refreshNext(parts?:readonly NextPagePart[],factsOnly?:boolean):boolean;
  deliverPendingRewardsBeforeStory():void;forceToBottom():void;
  decoratePortal:SpotActionPort['decoratePortal'];
  getCurrentSurfaceToken():UISurfaceToken;isSurfaceCurrent(token:UISurfaceToken,mounted?:boolean):boolean;
  openEnhancementManager():void;openGlobalEnhancementSelect():void;parkInit():void;previewRetireInitRun:SpotActionPort['previewRetireInitRun'];
  refreshObservedArea(surface:UISurfaceToken):void;
}

/** Area owns modes, facility focus, local projections and the map visit; the game retains the actual travel command. */
export class AreaPageOwner {
  constructor(private readonly port:AreaPagePort){}

  readonly maps=new AreaMapController(this.createAreaMapHost());
  refreshPanelsBefore():boolean{return this.maps.refresh(true);}
  registerRegions(executor:UIUpdateExecutor):void{
    executor.region(update=>update.hostId==='workspace.observations.area-navigation',()=>{this.port.refreshPanels(['left']);return {outcome:'applied'};});
    executor.region(update=>update.hostId===AREA_MAP_REGION,()=>{
      const applied=this.maps.apply();
      if(!applied&&this.port.state().areaMapSession)this.port.render();
      return regionReceipt(applied,applied?undefined:'area-map-root-recovery');
    });
  }
  storyRefresh(live:()=>boolean){
    const p=this.port;
    let storyMovementRefreshQueued = false;
    let areaStoryQuickRefreshQueued = false;
    let storyMovementBlocked = p.read().story.isBlockingMovement();
    const scheduleAreaStoryQuickRefresh = (): void => {
      if (areaStoryQuickRefreshQueued) return;
      areaStoryQuickRefreshQueued = true;
      const surface = p.getCurrentSurfaceToken();
      queueMicrotask(() => {
        if (!live()) return;
        areaStoryQuickRefreshQueued = false;
        if(p.started()&&p.isNextPlayPageMounted())p.refreshObservedArea(surface);
      });
    };
    // Story 状态事件可能在同一同步结算里成对重入（旧 run replaced → 新 run triggered，
    // 或完成后即时推送尾巴）。等领域同步栈结束后读取最终锁状态，只在可见门控变化时更新左栏。
    const scheduleStoryMovementRefresh = (): void => {
      if (storyMovementRefreshQueued) return;
      storyMovementRefreshQueued = true;
      const surface = p.getCurrentSurfaceToken();
      queueMicrotask(() => {
        if (!live()) return;
        storyMovementRefreshQueued = false;
        const next = p.read().story.isBlockingMovement();
        if (next === storyMovementBlocked) return;
        storyMovementBlocked = next;
        if (p.started()) p.refreshObservedArea(surface);
      });
    };
    return {scheduleAreaStoryQuickRefresh,scheduleStoryMovementRefresh};
  }
  bind(root:ParentNode=this.port.root):void {
    bindAreaActions(this.createAreaActions(),root);bindSpotActions(this.createSpotActions(),root);
  }
  bindTravelButton(button:HTMLButtonElement):void{bindAreaTravelButton(this.createAreaActions(),button);}
  mount(scope:NextGamePageScope,root:HTMLElement):()=>void {
    const p=this.port;
    return bindNextAreaActions({
      state:p.state(),route:p.committedRoute,refreshRight:()=>p.refreshNext(['right']),
      visibleEnhancement:id=>{const game=p.read(),areaId=game.getView().currentAreaId;return areaId&&nextVisibleEnhancementIds(createUIContext(game)).includes(id)?{id,areaId}:null;},
      returnFromArea:()=>this.returnFromAreaWorkspace(),
      canOpenArea:()=>getForegroundInteractionStatus(p.read(),p.state(),'openAreaOverview',{confirmation:p.modal.isOpen()}).allowed,
      openStory:p.openStory,openContacts:p.openContacts,
      visibleSpot:id=>{const game=p.read(),areaId=game.getView().currentAreaId,spot=game.world.spots.get(id);
        return areaId&&spot&&spot.areaId===areaId&&getSpotReveal(createUIContext(game),spot).stage!=='invisible'?{id:spot.id,areaId}:null;},
      enterArea:areaId=>{
        if(!p.enterWorkspaceRoute({kind:'area',areaId}))return false;
        const state=p.state(),navigation=state.workspaceNavigation;
        if(navigation?.returnTo)state.workspaceNavigation={...navigation,returnTo:{...navigation.returnTo,areaSpotFromFlow:true}};
        return true;
      },render:p.render,
    },root,scope);
  }
  mountMap(root:HTMLElement,owner:string,own:OwnPageResource):()=>void{
    const contacts=(event:MouseEvent)=>{
      if(!(event.target instanceof Element)||!event.target.closest('[data-next-area-map-left] [data-workspace-navigation="contacts"]'))return;
      if(this.port.state().areaMapSession&&this.port.openContacts())this.port.render();
    };
    root.addEventListener('click',contacts);
    own(()=>root.removeEventListener('click',contacts));
    own(bindNextAreaMapPositions(root,this.port.state().areaMapSession,owner));
    return this.maps.bindMountedNextPage(root);
  }
createAreaActions():AreaActionPort {
    const ctrl=this;
  return {root:ctrl.port.root,state:{
    get service(){return ctrl.port.state().service;},
    get workspaceNavigation(){return ctrl.port.state().workspaceNavigation;},
    get conversationVariantId(){return ctrl.port.state().conversationVariantId;},
    set conversationVariantId(value){ctrl.port.state().conversationVariantId=value;},
    get centerTab(){return ctrl.port.state().centerTab;},set centerTab(value){ctrl.port.state().centerTab=value;},
    get storyGate(){return ctrl.port.state().storyGate;},set storyGate(value){ctrl.port.state().storyGate=value;},
  },
    hasWorkspace:()=>!!ctrl.port.state().workspace,
    allowed:intent=>getForegroundInteractionStatus(ctrl.port.read(),ctrl.port.state(),intent,
      intent==='openAreaOverview'?{confirmation:ctrl.port.modal.isOpen()}:{}).allowed,
    currentAreaId:()=>ctrl.port.read().getView().currentAreaId,areaName:id=>ctrl.port.read().world.areas.get(id)?.name,
    playback:owner=>ctrl.port.read().story.getPlaybackView(owner),deliveries:id=>ctrl.port.read().story.getAreaStoryDeliveries(id),
    activeChannel:()=>ctrl.port.read().story.getActiveStoryChannel(),
    commands:{
      travelToArea:id=>ctrl.port.commands.travelToArea(id),
      acceptAreaStoryDelivery:(...args)=>ctrl.port.commands.acceptAreaStoryDelivery(...args),
      recordUiDiagnostic:(...args)=>ctrl.port.commands.recordUiDiagnostic(...args),
    },toast:(...args)=>ctrl.port.toast.show(...args),pushTravel:notice=>ctrl.port.pushTravel(notice),
    refreshPanels:parts=>ctrl.port.refreshPanels(parts),refreshChatPanel:()=>ctrl.port.refreshChatPanel(),
    enterWorkspaceRoute:route=>ctrl.port.enterWorkspaceRoute(route),
    returnFromAreaWorkspace:()=>ctrl.returnFromAreaWorkspace(),
    returnFromAreaWorkspaceForStory:owner=>ctrl.returnFromAreaWorkspaceForStory(owner),
    openDeliveryConversation:owner=>ctrl.port.openContacts(owner),
    render:()=>ctrl.port.render(),deliverPendingRewardsBeforeStory:()=>ctrl.port.deliverPendingRewardsBeforeStory(),
    scheduleRender:()=>ctrl.port.scheduleRender(),forceToBottom:()=>ctrl.port.forceToBottom(),
  };
}

createSpotActions():SpotActionPort {
    const ctrl=this;
  return {root:ctrl.port.root,state:{
    get workspaceNavigation(){return ctrl.port.state().workspaceNavigation;},
    get nextAreaEnhancementId(){return ctrl.port.state().nextAreaEnhancementId;},
    get nextAreaEnhancementFeedback(){return ctrl.port.state().nextAreaEnhancementFeedback;},
    set nextAreaEnhancementFeedback(value){ctrl.port.state().nextAreaEnhancementFeedback=value;},
  },facts:()=>{
      const {progressId,worldProgressId,currentAreaId,spotLevels,activeInit}=ctrl.port.read().state;
      return {progressId,worldProgressId,currentAreaId,spotLevels,activeInit};
    },
    spotName:id=>ctrl.port.read().world.spots.get(id)?.name,enhancementName:id=>ctrl.port.read().registry.enhancements.get(id)?.name,
    spotLevel:id=>ctrl.port.read().getView().spotLevels[id]??0,hasFunctionality:(id,kind,functionId)=>{
      const game=ctrl.port.read(),spot=game.world.spots.get(id);
      return !!spot&&spot.areaId===game.state.currentAreaId&&game.spotFunctionalitySystem.actionsOf(spot,game.state,getSpotReveal(createUIContext(game),spot).utilityKnown).filter(row=>row.ready&&row.definition.kind===kind&&row.definition.id===functionId).length===1;
    },
    paymentOptions:(id,action)=>ctrl.port.read().spot.getPaymentOptions(id,action),
    labelContext:()=>({nameOf:createUIContext(ctrl.port.read()).nameOf}),
    modal:{closeIfOriginLost:()=>ctrl.port.modal.closeIfOriginLost(),open:options=>ctrl.port.modal.open(options),
      owns:button=>ctrl.port.modal.owns(button),close:()=>ctrl.port.modal.close()},
    decoratePortal:owner=>ctrl.port.decoratePortal(owner),
    commands:{unlockSpot:(...args)=>ctrl.port.commands.unlockSpot(...args),upgradeSpot:(...args)=>ctrl.port.commands.upgradeSpot(...args),
      purchaseEnhancement:id=>ctrl.port.commands.purchaseEnhancement(id),collectSpotResource:(...args)=>ctrl.port.commands.collectSpotResource(...args)},
    surface:()=>ctrl.port.getCurrentSurfaceToken(),isCurrent:(token,mounted)=>ctrl.port.isSurfaceCurrent(token,mounted),
    worldGeneration:()=>ctrl.port.read().getWorldGeneration(),toast:(...args)=>ctrl.port.toast.show(...args),
    refreshCurrentAreaNav:reason=>ctrl.refreshCurrentAreaNav(reason),
    refreshCurrentSpotCards:reason=>ctrl.refreshCurrentSpotCards(reason),
    refreshCurrentEnhancementCards:reason=>ctrl.refreshCurrentEnhancementCards(reason),
    refreshPanels:parts=>ctrl.port.refreshPanels(parts),
    isNextPlayPageMounted:()=>ctrl.port.isNextPlayPageMounted(),openEnhancementManager:()=>ctrl.port.openEnhancementManager(),
    openGlobalEnhancementSelect:()=>ctrl.port.openGlobalEnhancementSelect(),parkInit:()=>ctrl.port.parkInit(),
    previewRetireInitRun:(...args)=>ctrl.port.previewRetireInitRun(...args),
  };
}

createAreaMapHost():AreaMapHost {
    const c=this;
  return {get root(){return c.port.root;},get started(){return c.port.started();},panelState:{
    get areaMapSession(){return c.port.state().areaMapSession;},set areaMapSession(v){c.port.state().areaMapSession=v;},
    get workspaceNavigation(){return c.port.state().workspaceNavigation;},set workspaceNavigation(v){c.port.state().workspaceNavigation=v;},
    get nextAreaSpotId(){return c.port.state().nextAreaSpotId;},set nextAreaSpotId(v){c.port.state().nextAreaSpotId=v;},
    get nextAreaEnhancementId(){return c.port.state().nextAreaEnhancementId;},set nextAreaEnhancementId(v){c.port.state().nextAreaEnhancementId=v;},
    get service(){return c.port.state().service;},set service(v){c.port.state().service=v;},
    get leftTab(){return c.port.state().leftTab;},set leftTab(v){c.port.state().leftTab=v;},
    get centerTab(){return c.port.state().centerTab;},set centerTab(v){c.port.state().centerTab=v;},
    get rightTab(){return c.port.state().rightTab;},set rightTab(v){c.port.state().rightTab=v;},
    get selectedVariantId(){return c.port.state().selectedVariantId;},set selectedVariantId(v){c.port.state().selectedVariantId=v;},
    get conversationVariantId(){return c.port.state().conversationVariantId;},set conversationVariantId(v){c.port.state().conversationVariantId=v;},
    hasWorkspace:()=>!!c.port.state().workspace,clearWorkspace:()=>{c.port.state().workspace=undefined;},
  },get areaMap(){return c.port.read().areaMap;},generation:()=>c.port.read().getWorldGeneration(),
  locationFacts:()=>({currentAreaId:c.port.read().state.currentAreaId,activeInit:c.port.read().state.activeInit}),
  spot:id=>{const spot=c.port.read().world.spots.get(id);return spot?{id:spot.id,areaId:spot.areaId}:undefined;},
  spotVisible:id=>{const spot=c.port.read().world.spots.get(id);return !!spot&&getSpotReveal(createUIContext(c.port.read()),spot).stage!=='invisible';},
  areaName:id=>c.port.read().world.areas.get(id)?.name,playback:owner=>c.port.read().story.getPlaybackView(owner),
  commands:{openAreaMapFromArea:(id,resume)=>c.port.commands.openAreaMapFromArea(id,resume),resumeAreaMap:id=>c.port.commands.resumeAreaMap(id),openCollectedAreaMap:index=>c.port.commands.openCollectedAreaMap(index),
    closeAreaMapSession:()=>c.port.commands.closeAreaMapSession(),observeAreaMapSession:ids=>c.port.commands.observeAreaMapSession(ids),
    openAreaMapFromNode:(...args)=>c.port.commands.openAreaMapFromNode(...args),investigateMapNode:(...args)=>c.port.commands.investigateMapNode(...args),travelToArea:(id,source)=>c.port.commands.travelToArea(id,source)},
  admission:(intent,submitting)=>getForegroundInteractionStatus(c.port.read(),c.port.state(),intent,{confirmation:c.port.modal.isOpen(),submitting}).allowed,
  isNextPageMounted:key=>c.port.isNextPageMounted(key),isNextPlayPageMounted:()=>c.port.isNextPlayPageMounted(),packInteractionBlocked:()=>c.port.packInteractionBlocked(),
  workspaceLocation:()=>c.port.workspaceLocation(),enterWorkspaceRoute:route=>c.port.enterWorkspaceRoute(route),
  beginNavigation:()=>c.port.beginNavigation(),abortNavigation:()=>{c.port.cancelNavigation();},
  afterNavigationMount:action=>c.port.afterNavigationMount(action),undoOnFailure:action=>c.port.undoOnNavigationFailure(action),render:()=>c.port.render(),
  scheduleRender:()=>c.port.scheduleRender(),flushUIUpdates:()=>c.port.flushUIUpdates(),requestUIUpdate:request=>c.port.requestUIUpdate(request),
  refreshNext:(parts,factsOnly)=>c.port.refreshNext(parts,factsOnly),
  withStyles:(trigger,open)=>c.port.withMapStyles(trigger,open),pushTravel:notice=>{c.port.pushTravel(notice);}};
}

refreshCurrentSpotCards(_reason:string):boolean {
    return this.port.isNextPlayPageMounted()&&this.port.currentWorkspaceRoute().kind!=='contacts'&&this.port.refreshNext(['right','center']);
  }
refreshCurrentAreaNav(_reason:string):boolean {
    return this.port.isNextPlayPageMounted()&&this.port.currentWorkspaceRoute().kind!=='contacts'&&this.port.refreshNext(['left','center']);
  }
refreshCurrentEnhancementCards(_reason:string):boolean {
    return this.port.isNextPlayPageMounted()&&this.port.currentWorkspaceRoute().kind!=='contacts'&&this.port.refreshNext(['right','center'],true);
  }

refreshRuntimeSpotContent(reason = 'runtime-editor-spot-apply'): void {
    if (this.refreshCurrentSpotCards(reason)) return;
    if (this.port.started() && this.port.state().service === 'game' && this.port.currentWorkspaceRoute().kind === 'game'
      && this.port.state().rightTab === 'spot') this.port.refreshPanels(['right']);
  }

returnFromAreaWorkspace(changedAreaId?: string): boolean {
    const route=this.port.currentWorkspaceRoute();
    if(route.kind!=='area'||changedAreaId===route.areaId)return false;
    this.port.beginNavigation();
    return returnFromAreaWorkspace(this.port.state(),changedAreaId,this.port.isNextPlayPageMounted());
  }

returnFromAreaWorkspaceForStory(owner: string | null): boolean {
    if (!this.returnFromAreaWorkspace()) return false;
    this.port.state().workspace = undefined;
    this.port.state().service = 'game';
    this.port.state().workspaceNavigation = createWorkspaceNavigation({ kind: 'game' });
    this.port.state().centerTab = 'chat';
    this.port.state().conversationVariantId = owner;
    this.port.state().storyGate = null;
    return true;
  }

reconcileNextAreaNavigation():void {
    const state=this.port.state();
    const route=resolveAppRoute(state), areaId=this.port.read().getView().currentAreaId;
    if(route.kind==='area'){
      if(areaId!==route.areaId||!getForegroundInteractionStatus(this.port.read(),state,'openAreaOverview').allowed){
        this.returnFromAreaWorkspace();
        return;
      }
    }
    const resume=this.port.resume();
    if(resume&&(route.kind==='game'||route.kind==='area')){
      if(resume.scene.owner!==this.port.owner())this.port.discardResume();
      else if(resume.scene.areaId===areaId&&route.kind==='area'&&!state.nextAreaSpotId&&!state.nextAreaEnhancementId&&resume.scene.mode==='area'){
        if(resume.scene.focusKind==='enhancement')state.nextAreaEnhancementId=resume.scene.focusId||undefined;
        else state.nextAreaSpotId=resume.scene.focusId||undefined;
      }
    }
    this.port.reconcileContacts(route);
    if((route.kind==='game'||route.kind==='area')&&state.nextAreaEnhancementId&&
      (route.kind!=='area'||!nextVisibleEnhancementIds(createUIContext(this.port.read())).includes(state.nextAreaEnhancementId))){
      state.nextAreaEnhancementId=undefined;state.nextAreaEnhancementFeedback=undefined;
    }
    const spotId=state.nextAreaSpotId;
    if(spotId){
      const spot=this.port.read().world.spots.get(spotId);
      if(route.kind!=='area'||route.areaId!==areaId||!spot||spot.areaId!==areaId
        ||getSpotReveal(createUIContext(this.port.read()),spot).stage==='invisible')state.nextAreaSpotId=undefined;
    }
    // A lost detail reveals the ordinary overview. A later choice then returns there.
    const navigation=state.workspaceNavigation;
    if(route.kind==='area'&&!state.nextAreaSpotId&&!state.nextAreaEnhancementId&&navigation?.returnTo?.areaSpotFromFlow){
      const {areaSpotFromFlow,...returnTo}=navigation.returnTo;
      state.workspaceNavigation={...navigation,returnTo};
    }
  }

refreshEntityPresentation(kind:string,id:string,_reason:string):boolean|undefined {
    if(this.port.isNextPlayPageMounted()){
      if(kind==='area'){
        if(this.port.read().getView().currentAreaId===id)return this.port.refreshNext(['left','center']);
        if(this.port.read().reachableAreaIds().includes(id))return this.port.refreshNext(['left']);
        return true;
      }
      if(kind==='enhancement')return this.port.refreshNext(['right','center']);
      if(kind==='spot'){
        if(this.port.read().world.spots.get(id)?.areaId!==this.port.read().getView().currentAreaId)return true;
        return this.port.refreshNext(['right','center']);
      }
    }
    return undefined;
  }
}
