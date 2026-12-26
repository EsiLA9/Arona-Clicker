import { renderAreaNavItem } from '../columns';
import { renderSpotCard } from '../components/shared/production';
import { renderEnhancementCard } from '../components/inventory/enhancements';
import { isReplayPresentationActive } from '../workspace/foreground-interaction';
import { repaintRegionRows } from '../workspace/player-region-refresh';
import { AREA_MAP_REGION } from '../workspace/area-map-controller';
import { regionReceipt,type UIUpdateExecutor } from '../update/ui-update-executor';
import type { UIUpdate } from '../update/ui-update-types';
import type { WorkspaceFrameSpec,WorkspaceColumnSpec } from '../workspace/workspace-frame-contracts';
import { type AreaActionPort } from "./area-actions";
import { type SpotActionPort } from "./spot-actions";
import { type AreaMapHost } from "../workspace/area-map-controller";
import { renderAreaNavigationContent } from "../columns/area-navigation";
import { reconcileAreaMapDOM } from "../workspace/area-map-dom";
import { refreshBoundRegion, type RegionRefreshPort } from "../workspace/player-region-refresh";
import { resolveAppRoute } from "../workspace/app-route";
import { type NextGamePageScope } from "../workspace/next-page-host";
import { createUIContext, type UIContext } from "../runtime/context";
import { bindAreaActions, bindAreaTravelButton } from "./area-actions";
import { bindSpotActions } from "./spot-actions";
import { AreaMapController } from "../workspace/area-map-controller";
import { getForegroundInteractionStatus } from "../workspace/foreground-interaction";
import { getSpotReveal } from "../components/tooltip/tooltip";
import { visibleEnhancementCardIds } from "../components/inventory/enhancements";
import { nextVisibleEnhancementIds } from "../components/world/next-area-enhancements";
import { currentWorkspaceRoute, returnFromAreaWorkspace } from "../workspace/workspace-navigation";
import { createWorkspaceNavigation, type WorkspaceLocation, type WorkspaceRoute } from "../workspace/workspace-router";
import type { RuntimeUiReadModel } from '../../arona-clicker/contracts/runtime/ui-read-model';
import type { PanelState } from '../workspace/panel-state';
import type { UIUpdateRequest,UIElementTarget,UIUpdateApplyResult } from '../update/ui-update-types';
import type { UISurfaceToken } from '../update/ui-surface';
import type { ModalManager } from '../interaction/modal';
import type { PopoverManager } from '../interaction/popovers';
import type { ToastService } from '../components/shared/toast';
import type { GamePagePreference,NextPagePart,OwnPageResource } from '../workspace/game-page-contracts';
import type { NextPageHost } from '../workspace/next-page-host';
import { bindNextAreaActions } from './next-area-actions';
import { bindNextAreaMapPositions } from '../components/map/next-area-map-page';

interface AreaPagePort {
  root:HTMLElement;state():PanelState;read():RuntimeUiReadModel;
  commands:AreaActionPort['commands']&SpotActionPort['commands']&AreaMapHost['commands'];
  modal:ModalManager;popovers:PopoverManager;toast:ToastService;
  started():boolean;preference():GamePagePreference;owner():string;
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
  bindInventory(root:HTMLElement):void;bindEntityPresentation(root:HTMLElement):void;
  decoratePortal:SpotActionPort['decoratePortal'];
  getCurrentSurfaceToken():UISurfaceToken;isSurfaceCurrent(token:UISurfaceToken,mounted?:boolean):boolean;
  refreshColumnContaining(button:HTMLElement):boolean;openEnhancementManager():void;openGlobalEnhancementSelect():void;parkInit():void;previewRetireInitRun(id:string):void;
  regionRefreshPort(definition:string,target:'spot.card'|'area.nav'|'enhancement.card',hostId:string,reason:string):RegionRefreshPort;
  context():UIContext;visibleColumnEntries(definition:string):Array<{id:string;root:HTMLElement}>;
  refreshSemanticColumns(entries:Array<{id:string;root:HTMLElement}>,ctx:UIContext):boolean;
  applyUIElement(target:UIElementTarget,key:string,reason:string,hostId?:string,instanceId?:string):UIUpdateApplyResult;
  refreshObservedArea(surface:UISurfaceToken):void;
  columnNode(id:string):HTMLElement|undefined;bindCommerce(root:HTMLElement):void;applyTheme():void;panelContext():UIContext;
}

function elementMatchesMarkup(current: HTMLElement, html: string): boolean {
  const template = document.createElement('template');
  template.innerHTML = html.trim();
  const next = template.content.firstElementChild;
  if (!next) return false;
  const currentComparable = current.cloneNode(true) as HTMLElement;
  const nextComparable = next.cloneNode(true) as HTMLElement;
  for (const node of [currentComparable, nextComparable]) {
    node.querySelectorAll<HTMLElement>('[data-theme-hover-text-mode]').forEach(element => {
      element.removeAttribute('data-theme-hover-text-mode');
    });
  }
  return currentComparable.isEqualNode(nextComparable);
}

/** Area owns modes, facility focus, local projections and the map visit; the game retains the actual travel command. */
export class AreaPageOwner {
  constructor(private readonly port:AreaPagePort){}

  readonly maps=new AreaMapController(this.createAreaMapHost());
  refreshPanelsBefore():boolean{return this.maps.refresh(true);}
  registerRegions(executor:UIUpdateExecutor):void{
    const column=(update:Extract<UIUpdate,{type:'element'}>)=>update.destination.kind==='column'?update.destination.instanceId:undefined;
    executor.element('spot.card',update=>this.refreshSpotCard(update.key,column(update)));
    executor.element('enhancement.card',update=>this.refreshEnhancementCard(update.key,column(update)));
    executor.element('area.nav',update=>this.refreshAreaNavItem(update.key,column(update)));
    executor.region(update=>update.hostId==='workspace.observations.area-navigation',()=>{this.port.refreshPanels(['left']);return {outcome:'applied'};});
    executor.region(update=>update.hostId===AREA_MAP_REGION,()=>{
      const applied=this.maps.apply();
      if(!applied&&this.port.state().areaMapSession)this.port.render();
      return regionReceipt(applied,applied?undefined:'area-map-root-recovery');
    });
  }
  decorateColumn(frame:WorkspaceFrameSpec,column:WorkspaceColumnSpec):WorkspaceColumnSpec{
        const actions = { ...column.actions };
        const bindDefault = (selector: string, action: (element: HTMLElement, event: MouseEvent) => void): void => {
          if (!Object.prototype.hasOwnProperty.call(column.actions ?? {}, selector)) actions[selector] = action;
        };
        if (column.definitionId === 'area-navigation') {
          bindDefault('[data-workspace-navigation="contacts"]', () => { if(this.port.openContacts()) this.port.render(); });
          bindDefault('[data-workspace-navigation="story"]', () => { if(this.port.openStory()) this.port.render(); });
        }
        if (frame.id === 'game' && (column.key ?? '') === 'activity') {
          bindDefault('[data-column-action="activity:chat"]', () => {
            const wasChat = this.port.state().centerTab === 'chat';
            this.port.state().centerTab = 'chat';
            if (!wasChat) this.port.forceToBottom();
            this.port.refreshPanels(['center']);
          });
        }
        if (frame.id === 'game' && (column.key ?? '') === 'tools') {
          for (const tab of ['spot', 'character', 'enh', 'other']) {
            bindDefault(`[data-column-action="tools:${tab}"]`, () => {
              this.port.state().rightTab = tab;
              this.port.refreshPanels(['right']);
            });
          }
        }
        return { ...column, actions };
  }
  private repaintCard(id:string,instanceId:string|undefined,marker:string,key:(node:HTMLElement)=>string|undefined,markup:()=>string):boolean {
    const roots=instanceId?[this.port.columnNode(instanceId)].filter((root):root is HTMLElement=>!!root):[this.port.root];
    return repaintRegionRows({roots,fallbackRoot:this.port.root,selector:marker,key,id,markup,matches:elementMatchesMarkup,
      beforeReplace:node=>this.port.popovers.dismissBeforeRootMutation(node),bind:replacement=>{
        const enhancement=marker==='[data-ui-enhancement-card]';
        if(enhancement)this.port.bindCommerce(replacement);
        this.port.bindInventory(replacement);this.bind(replacement);
        if(!enhancement)this.port.bindCommerce(replacement);
        this.port.bindEntityPresentation(replacement);return true;
      },after:()=>this.port.applyTheme()});
  }
  private refreshSpotCard(spotId:string,instanceId?:string):boolean {
    return this.repaintCard(spotId,instanceId,'[data-ui-spot-card]',node=>node.dataset.uiSpotCard,
      ()=>renderSpotCard(this.port.context(),spotId));
  }
  private refreshEnhancementCard(enhancementId:string,instanceId?:string):boolean {
    return this.repaintCard(enhancementId,instanceId,'[data-ui-enhancement-card]',node=>node.dataset.uiEnhancementCard,
      ()=>renderEnhancementCard(this.port.context(),enhancementId));
  }
  private refreshAreaNavItem(key:string,instanceId?:string):boolean {
    const separator=key.indexOf(':');if(separator<=0||key.slice(0,separator)!=='reachable')return false;
    const areaId=key.slice(separator+1),roots=instanceId?[this.port.columnNode(instanceId)].filter((root):root is HTMLElement=>!!root):[this.port.root];
    return repaintRegionRows({roots,fallbackRoot:this.port.root,selector:'[data-ui-area-nav]',key:node=>node.dataset.uiAreaNav,id:key,
      markup:()=>renderAreaNavItem(this.port.panelContext(),areaId,isReplayPresentationActive(this.port.state())),matches:elementMatchesMarkup,
      beforeReplace:node=>this.port.popovers.dismissBeforeRootMutation(node),bind:replacement=>{
        if(!(replacement instanceof HTMLButtonElement))return false;
        this.bindTravelButton(replacement);return true;
      },after:()=>{}});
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
        const route = p.state().workspaceNavigation?.current;
        const areaId = p.read().getView().currentAreaId;
        if(p.started()&&p.isNextPlayPageMounted()){
          p.refreshObservedArea(surface);return;
        }
        if (!p.started() || p.state().service !== 'game' || p.state().workspace
          || (route?.kind ?? 'game') !== 'game' || !areaId) return;
        const column = p.root.querySelector<HTMLElement>('[data-column-definition="area-navigation"]');
        if (!column) return;
        const expected = p.read().story.getAreaStoryDeliveries(areaId).slice(0, 5).map(delivery => delivery.id ?? delivery.entryId);
        const actual = [...column.querySelectorAll<HTMLButtonElement>('[data-area-story-quick-enter]')]
          .map(button => button.dataset.areaStoryQuickEnter ?? '');
        if (column.dataset.columnBinding !== areaId || expected.length !== actual.length
          || expected.some((entryId, index) => entryId !== actual[index])) p.refreshObservedArea(surface);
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
    openDeliveryConversation:owner=>ctrl.port.preference()==='next'?ctrl.port.openContacts(owner):undefined,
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
    spotLevel:id=>ctrl.port.read().getView().spotLevels[id]??0,hasFunctionality:(id,kind)=>{
      const spot=ctrl.port.read().world.spots.get(id);
      return !!spot&&ctrl.port.read().spotFunctionalitySystem.hasFunctionality(spot,ctrl.port.read().state,kind);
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
    refreshColumnContaining:button=>ctrl.port.refreshColumnContaining(button),refreshPanels:parts=>ctrl.port.refreshPanels(parts),
    isNextPlayPageMounted:()=>ctrl.port.isNextPlayPageMounted(),openEnhancementManager:()=>ctrl.port.openEnhancementManager(),
    openGlobalEnhancementSelect:()=>ctrl.port.openGlobalEnhancementSelect(),parkInit:()=>ctrl.port.parkInit(),
    previewRetireInitRun:id=>ctrl.port.previewRetireInitRun(id),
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
  commands:{openAreaMapFromArea:id=>c.port.commands.openAreaMapFromArea(id),openCollectedAreaMap:index=>c.port.commands.openCollectedAreaMap(index),
    closeAreaMapSession:()=>c.port.commands.closeAreaMapSession(),observeAreaMapSession:ids=>c.port.commands.observeAreaMapSession(ids),
    openAreaMapFromNode:(...args)=>c.port.commands.openAreaMapFromNode(...args),travelToArea:id=>c.port.commands.travelToArea(id)},
  admission:(intent,submitting)=>getForegroundInteractionStatus(c.port.read(),c.port.state(),intent,{confirmation:c.port.modal.isOpen(),submitting}).allowed,
  isNextPageMounted:key=>c.port.isNextPageMounted(key),isNextPlayPageMounted:()=>c.port.isNextPlayPageMounted(),packInteractionBlocked:()=>c.port.packInteractionBlocked(),
  workspaceLocation:()=>c.port.workspaceLocation(),enterWorkspaceRoute:route=>c.port.enterWorkspaceRoute(route),
  beginNavigation:()=>c.port.beginNavigation(),abortNavigation:()=>{c.port.cancelNavigation();},
  afterNavigationMount:action=>c.port.afterNavigationMount(action),undoOnFailure:action=>c.port.undoOnNavigationFailure(action),render:()=>c.port.render(),
  scheduleRender:()=>c.port.scheduleRender(),flushUIUpdates:()=>c.port.flushUIUpdates(),requestUIUpdate:request=>c.port.requestUIUpdate(request),
  refreshNext:(parts,factsOnly)=>c.port.refreshNext(parts,factsOnly),
  reconcileLegacy:(session,allowed)=>reconcileAreaMapDOM(c.port.root,createUIContext(c.port.read()),c.port.state(),session,c.port.popovers,allowed),
  renderLeft:()=>renderAreaNavigationContent(createUIContext(c.port.read()),c.port.state()),
  bindLeft:element=>{c.port.bindInventory(element);c.bind(element);c.port.bindEntityPresentation(element);},
  dismiss:node=>c.port.popovers.dismissBeforeRootMutation(node),retain:()=>c.port.popovers.retainIfAnchored(),
  withStyles:(trigger,open)=>c.port.withMapStyles(trigger,open),pushTravel:notice=>{c.port.pushTravel(notice);}};
}

refreshCurrentSpotCards(reason:string):boolean {
    if(this.port.isNextPlayPageMounted())return this.port.refreshNext(['right','center']);
    const area=this.port.read().getView().currentAreaId;if(!area)return false;
    return refreshBoundRegion(this.port.regionRefreshPort('facilities','spot.card','rightPanel.spot',reason),{
      binding:area,marker:'[data-ui-spot-card]',key:node=>node.dataset.uiSpotCard,
      expected:ctx=>this.port.read().world.spotsOfArea(area).filter(id=>{const spot=this.port.read().world.spots.get(id);return !!spot&&getSpotReveal(ctx,spot).stage!=='invisible';}),
    });
  }

refreshCurrentAreaNav(reason:string):boolean {
    if(this.port.isNextPlayPageMounted())return this.port.refreshNext(['left','center']);
    const view=this.port.read().getView(),area=view.currentAreaId;
    if(!area||!this.port.read().world.areas.has(area))return false;
    return refreshBoundRegion(this.port.regionRefreshPort('area-navigation','area.nav','leftPanel.area',reason),{
      binding:area,marker:'[data-ui-area-nav]',key:node=>node.dataset.uiAreaNav,ordered:true,
      expected:()=>this.port.read().reachableAreaIds().filter(id=>this.port.read().world.areas.get(id)?.initId===view.activeInit).map(id=>`reachable:${id}`).sort(),
    });
  }

refreshCurrentEnhancementCards(reason:string):boolean {
    if(this.port.isNextPlayPageMounted())return this.port.refreshNext(['right','center'],true);
    return refreshBoundRegion(this.port.regionRefreshPort('enhancements','enhancement.card','rightPanel.enh',reason),{
      binding:this.port.read().getView().activeInit,marker:'[data-ui-enhancement-card]',key:node=>node.dataset.uiEnhancementCard,ordered:true,
      expected:ctx=>visibleEnhancementCardIds(ctx).sort(),
    });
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
    if(this.port.preference()!=='next'&&!state.nextAreaSpotId&&!state.nextAreaEnhancementId)return;
    const route=resolveAppRoute(state), areaId=this.port.read().getView().currentAreaId;
    if(this.port.preference()==='next'&&route.kind==='area'){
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

refreshEntityPresentation(kind:string,id:string,reason:string):boolean|undefined {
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
    if (kind === 'spot') {
      const currentAreaId = this.port.read().getView().currentAreaId;
      let applied = true;
      const context = this.port.context();
      const facilities = this.port.visibleColumnEntries('facilities');
      const stale = facilities.filter(({ root }) => root.dataset.columnBinding !== currentAreaId);
      if (stale.length && !this.port.refreshSemanticColumns(stale, context)) return false;
      for (const { id: columnId, root } of facilities.filter(({ root }) => root.dataset.columnBinding === currentAreaId)) {
        if (root.dataset.columnBinding !== currentAreaId) continue;
        const card = [...root.querySelectorAll<HTMLElement>('[data-ui-spot-card]')]
          .find(node => node.dataset.uiSpotCard === id);
        if (card && this.port.applyUIElement('spot.card', id, reason, 'rightPanel.spot', columnId) !== 'applied') applied = false;
      }
      return applied;
    }
    if (kind === 'enhancement') {
      let applied = true;
      const currentInit = this.port.read().getView().activeInit;
      const context = this.port.context();
      const enhancements = this.port.visibleColumnEntries('enhancements');
      const stale = enhancements.filter(({ root }) => root.dataset.columnBinding !== currentInit);
      if (stale.length && !this.port.refreshSemanticColumns(stale, context)) return false;
      for (const { id: columnId, root } of enhancements.filter(({ root }) => root.dataset.columnBinding === currentInit)) {
        const card = [...root.querySelectorAll<HTMLElement>('[data-ui-enhancement-card]')]
          .find(node => node.dataset.uiEnhancementCard === id);
        if (card && this.port.applyUIElement('enhancement.card', id, reason, 'rightPanel.enh', columnId) !== 'applied') applied = false;
      }
      return applied;
    }
    if (kind === 'area') {
      if (this.port.read().getView().currentAreaId === id) {
        const navigationColumns = this.port.visibleColumnEntries('area-navigation');
        if (navigationColumns.length) this.port.refreshSemanticColumns(navigationColumns, this.port.context());
        return true;
      }
      let applied = true;
      for (const { id: columnId, root } of this.port.visibleColumnEntries('area-navigation')) {
        const nav = [...root.querySelectorAll<HTMLElement>('[data-ui-area-nav]')].find(node => node.dataset.area === id);
        if (nav && this.port.applyUIElement('area.nav', nav.dataset.uiAreaNav ?? '', reason, 'leftPanel.area', columnId) !== 'applied') applied = false;
      }
      return applied;
    }
    return undefined;
  }
}
