import type { AreaMapSession } from './area-map-session';
import { createAreaMapSession, fitAreaMap, openAreaMap, previousAreaMap, reconcileAreaMap } from './area-map-session';
import { createWorkspaceNavigation, normalizeWorkspaceRoute } from './workspace-router';
import { applyAreaMapCamera } from './area-map-dom';
import { bindAreaMapCamera } from './area-map-camera';
import { areaMapReason } from '../components/map/area-map-workspace';
import { captureFocusWithin, restoreFocusWithin } from '../interaction/focus';

import type { AreaMapQueryPort } from '../../arona-clicker/contracts/world/area-map-query';
import type { GameCommands } from '../../arona-clicker/contracts/runtime/runtime';
import type { StoryQueryPort } from '../../arona-clicker/contracts/story/story-query';
import type { PanelState } from './panel-state';
import type { WorkspaceLocation,WorkspaceRoute } from './workspace-router';
import type { OwnedNotice } from '../presentation/chat-surface-coordinator';
import type { NextPagePart } from './game-page-contracts';
import type { UIUpdateRequest } from '../update/ui-update-types';
export interface AreaMapHost {
  readonly root:HTMLElement;
  readonly started:boolean;
  readonly panelState:Pick<PanelState,'areaMapSession'|'workspaceNavigation'|'nextAreaSpotId'|'nextAreaEnhancementId'|'service'|'leftTab'|'centerTab'|'rightTab'|'selectedVariantId'|'conversationVariantId'> & {hasWorkspace():boolean;clearWorkspace():void};
  readonly areaMap:AreaMapQueryPort;
  generation():string;
  locationFacts():{currentAreaId:string|null|undefined;activeInit:string|null|undefined};
  spot(id:string):{id:string;areaId:string}|undefined;
  spotVisible(id:string):boolean;
  areaName(id:string):string|undefined;
  playback:StoryQueryPort['getPlaybackView'];
  readonly commands:Pick<GameCommands,'openAreaMapFromArea'|'openCollectedAreaMap'|'closeAreaMapSession'|'observeAreaMapSession'|'openAreaMapFromNode'|'travelToArea'>;
  admission(intent:'openAreaMap'|'attemptAreaTravel',submitting?:boolean):boolean;
  isNextPageMounted(key:'area-map'):boolean;
  isNextPlayPageMounted():boolean;
  packInteractionBlocked():boolean;
  workspaceLocation():WorkspaceLocation;
  enterWorkspaceRoute(route:WorkspaceRoute):boolean;
  beginNavigation():void;
  abortNavigation():void;
  afterNavigationMount(action:()=>void):void;
  undoOnFailure(action:()=>void):void;
  render():void;
  scheduleRender():void;
  flushUIUpdates():void;
  requestUIUpdate(request:UIUpdateRequest):void;
  refreshNext(parts?:readonly NextPagePart[],factsOnly?:boolean):boolean;
  reconcileLegacy(session:AreaMapSession,allowed:boolean):boolean;
  renderLeft():string;
  bindLeft(element:HTMLElement):void;
  dismiss(node:HTMLElement):void;
  retain():void;
  withStyles(trigger:HTMLElement,open:()=>void):void;
  pushTravel(notice:OwnedNotice):void;
}

export const AREA_MAP_REGION = 'workspace.area-map';
let sequence = 0;

/** UI-only coordinator. Every action re-reads public query/admission before issuing a command. */
export class AreaMapController {
  private bound = false;
  private viewport: SVGSVGElement | null = null;
  private releaseCamera: (() => void) | null = null;
  private suppressUntil = 0;
  private painted = '';
  constructor(private readonly ctrl: AreaMapHost) {}
  private get nextMounted():boolean{return this.ctrl.isNextPageMounted('area-map');}
  private get session(): AreaMapSession | undefined { return this.ctrl.panelState.areaMapSession; }
  private owns(session: AreaMapSession): boolean {
    return this.ctrl.generation() === session.runtimeGeneration;
  }
  private allowed(intent: 'openAreaMap' | 'attemptAreaTravel'): boolean {
    const current = this.session;
    if (current && (!this.owns(current) || intent === 'attemptAreaTravel' && current.travelUnconfirmed)) return false;
    return this.ctrl.admission(intent,this.session?.submitting);
  }

  open(areaId: string): void {
    const c = this.ctrl;
    const route=normalizeWorkspaceRoute(c.workspaceLocation().route), state=c.locationFacts();
    const fromGame=route.kind==='game';
    const fromNextArea=route.kind==='area'&&route.areaId===state.currentAreaId&&c.isNextPlayPageMounted();
    if(!c.started||(!fromGame&&!fromNextArea)||c.panelState.hasWorkspace()||!this.allowed('openAreaMap'))return;
    if (state.currentAreaId !== areaId || !state.activeInit) return;
    const id=`area-map-${++sequence}`;
    if(!c.enterWorkspaceRoute({kind:'area-map',sessionId:id}))return;
    const opened = c.commands.openAreaMapFromArea(areaId);
    if (!opened.success) {c.abortNavigation();return;}
    const view = c.areaMap.getView(opened.mapId);
    if (!view) {c.commands.closeAreaMapSession();c.abortNavigation();return;}
    c.panelState.areaMapSession = createAreaMapSession(id, state.activeInit, areaId, view, c.generation());
    const generation=c.generation();
    c.undoOnFailure(()=>{if(c.generation()===generation)c.commands.closeAreaMapSession();});
    c.render();
  }

  openCollected(index: number): void {
    const c = this.ctrl, state = c.locationFacts();
    if (this.session || !c.started || !state.currentAreaId || !state.activeInit || !this.allowed('openAreaMap')) return;
    const id=`area-map-${++sequence}`;
    if(!c.enterWorkspaceRoute({kind:'area-map',sessionId:id}))return;
    const opened = c.commands.openCollectedAreaMap(index);
    if(!opened.success){c.abortNavigation();return;}
    const view = c.areaMap.getView(opened.mapId);
    if (!view) {c.commands.closeAreaMapSession();c.abortNavigation();return;}
    c.panelState.areaMapSession = createAreaMapSession(id, state.activeInit, state.currentAreaId, view, c.generation());
    const generation=c.generation();
    c.undoOnFailure(()=>{if(c.generation()===generation)c.commands.closeAreaMapSession();});
    c.render();
  }

  close(render = true): void {
    const c = this.ctrl, session = this.session;
    if (!session) return;
    if(render)c.beginNavigation();
    const release=this.stageNavigationClose();
    if(release){if(render)c.afterNavigationMount(release);else release();}
    if (render) {
      c.render();
      ([...c.root.querySelectorAll<HTMLButtonElement>('[data-area-map-open]')].find(button => button.dataset.areaMapOpen === session.originAreaId)??c.root.querySelector<HTMLButtonElement>('[data-area-map-open-collected]'))?.focus();
    }
  }

  /** Builds the return position without closing the formal observation session.
   * A confirmed page change releases it; a failed candidate restores its UI reference. */
  stageNavigationClose(): (()=>void)|undefined {
    const c=this.ctrl, session=this.session;
    if(!session)return;
    const navigation = c.panelState.workspaceNavigation;
    c.panelState.areaMapSession=undefined;
    if (navigation?.current.kind === 'area-map') {
      const location = navigation.returnTo;
      c.panelState.clearWorkspace();
      const target=normalizeWorkspaceRoute(location?.route);
      const route=target.kind==='area'&&target.areaId!==c.locationFacts().currentAreaId?{kind:'game' as const}:target;
      c.panelState.workspaceNavigation=createWorkspaceNavigation(route,route.kind==='area'?location?.areaReturn:undefined);
      c.panelState.nextAreaSpotId=route.kind==='area'?location?.nextAreaSpotId:undefined;
      c.panelState.nextAreaEnhancementId=route.kind==='area'?location?.nextAreaEnhancementId:undefined;
      c.panelState.service = 'game';
      if (location) {
        c.panelState.leftTab = location.leftTab; c.panelState.centerTab = location.centerTab;
        c.panelState.rightTab = location.rightTab; c.panelState.selectedVariantId = location.selectedVariantId;
        c.panelState.conversationVariantId = location.conversationVariantId;
      }
    }
    return ()=>{
      if(this.owns(session)&&!c.packInteractionBlocked()&&!this.session)c.commands.closeAreaMapSession();
      if(!this.session)this.release();
    };
  }

  release(): void {
    this.releaseCamera?.(); this.releaseCamera = null; this.viewport = null;
    this.ctrl.panelState.areaMapSession = undefined; this.painted = '';
  }

  /** Called before root render, including external navigation/reload; never recursively renders. */
  beforeRender(): void {
    const c = this.ctrl, s = this.session, route = c.panelState.workspaceNavigation?.current;
    if (!s) {
      if (route?.kind === 'area-map') c.panelState.workspaceNavigation = createWorkspaceNavigation();
      return;
    }
    if (route?.kind !== 'area-map' || route.sessionId !== s.sessionId || c.panelState.hasWorkspace() || c.panelState.service !== 'game') { this.release(); return; }
    if (s.submitting) return;
    if (!c.started || c.locationFacts().activeInit !== s.originInitId || c.locationFacts().currentAreaId !== s.originAreaId ||
      !this.owns(s) || !this.allowed('openAreaMap')) { this.close(false); return; }
    if (!reconcileAreaMap(s, c.areaMap)) {
      const opened = c.commands.openAreaMapFromArea(c.locationFacts().currentAreaId!);
      const view = opened.success ? c.areaMap.getView(opened.mapId) : null;
      if (!view) { this.close(false); return; }
      openAreaMap(s, view, true);
    }
  }

  /** Returns whether this refresh belongs to the map (even if it just closed). */
  private syncObservedMaps(): void {
    const session = this.session;
    if (session && this.owns(session) && !this.ctrl.packInteractionBlocked()) this.ctrl.commands.observeAreaMapSession([...session.history.map(item => item.mapId), session.currentMapId]);
  }

  refresh(force = false): boolean {
    const before = this.session;
    if (!before) { this.refreshEntry(); return false; }
    if (before.submitting) return true;
    this.beforeRender();
    if (!this.session) { this.ctrl.scheduleRender(); return true; }
    this.syncObservedMaps();
    this.refreshLeft();
    const s = this.session;
    const fingerprint = `${s.revision}:${s.selectedNodeId}:${s.submitting}:${this.allowed('attemptAreaTravel')}:${JSON.stringify(s.feedback)}:${JSON.stringify(this.ctrl.areaMap.getCollectedMapEntries())}`;
    if(this.nextMounted&&fingerprint===this.painted&&!force){
      this.ctrl.refreshNext(['left'],true);return true;
    }
    if (force || fingerprint !== this.painted) {
      this.ctrl.requestUIUpdate({ type: 'region', destination: { kind: 'host' }, hostId: AREA_MAP_REGION, reason: 'area-map-state' });
    }
    return true;
  }

  apply(): boolean {
    const s = this.session;
    if (!s) return false;
    const applied = this.nextMounted?this.ctrl.refreshNext():this.ctrl.reconcileLegacy(s,this.allowed('attemptAreaTravel'));
    if (applied) {
      this.painted = `${s.revision}:${s.selectedNodeId}:${s.submitting}:${this.allowed('attemptAreaTravel')}:${JSON.stringify(s.feedback)}:${JSON.stringify(this.ctrl.areaMap.getCollectedMapEntries())}`;
      if(this.nextMounted&&!this.allowed('attemptAreaTravel')){
        const travel=this.ctrl.root.querySelector<HTMLButtonElement>('[data-area-map-action="travel"]');
        if(travel)travel.disabled=true;
      }
      this.bindViewport();
    }
    return applied;
  }

  private refreshLeft(): void {
    const c = this.ctrl;
    const column = c.root.querySelector<HTMLElement>('[data-workspace-frame="area-map"] [data-column-definition="area-navigation"]');
    const current = column?.querySelector<HTMLElement>('.panel-body');
    if (!current) return;
    const next = c.renderLeft();
    if (current.innerHTML === next) return;
    const scrollTop = current.scrollTop;
    const focus = captureFocusWithin(current);
    c.dismiss(current);
    current.innerHTML = next;
    c.bindLeft(current);
    current.scrollTop = scrollTop;
    restoreFocusWithin(current, focus);
    c.retain();
  }

  /** Gate changes need not change Reveal stages, so keep the two entry controls current. */
  private refreshEntry(): void {
    const c = this.ctrl;
    // Next owns its own projected SVG map button. Do not replace its text or disabled state with Legacy markup.
    if(c.isNextPlayPageMounted())return;
    if (!c.started || c.panelState.service !== 'game') return;
    const route = normalizeWorkspaceRoute(c.workspaceLocation().route);
    if (route.kind !== 'game' && route.kind !== 'area') return;
    const hero = c.root.querySelector<HTMLButtonElement>('[data-area-workspace-open]');
    if (!hero || hero.dataset.areaWorkspaceOpen !== c.locationFacts().currentAreaId) return;
    const allowed = this.allowed('openAreaMap');
    hero.disabled = !allowed;
    if (allowed) { hero.removeAttribute('aria-disabled'); hero.removeAttribute('title'); }
    else { hero.setAttribute('aria-disabled', 'true'); hero.title = '请先完成当前交互'; }
    let button = c.root.querySelector<HTMLButtonElement>('[data-area-map-open], [data-area-map-open-collected]');
    const entry = c.areaMap.getEntryView(c.locationFacts().currentAreaId!);
    const collectedIndex = c.areaMap.getCollectedMapEntries().findIndex(item => item.available);
    if (!entry.ready && collectedIndex < 0) {
      if (button) { c.dismiss(button); button.remove(); c.retain(); }
      return;
    }
    if (!button) {
      button = document.createElement('button'); button.type = 'button'; button.className = 'area-map-entry';
      hero.closest('.area-hero')?.insertAdjacentElement('afterend', button);
    }
    if (entry.ready) {
      button.dataset.areaMapOpen = c.locationFacts().currentAreaId!;
      delete button.dataset.areaMapOpenCollected;
      button.textContent = '区域地图';
    } else {
      delete button.dataset.areaMapOpen;
      button.dataset.areaMapOpenCollected = String(collectedIndex);
      button.textContent = '地图册';
    }
    button.disabled = !allowed || route.kind !== 'game';
    if (route.kind !== 'game') button.title = '请先返回游戏';
    else if (!allowed) button.title = '请先完成当前交互'; else button.removeAttribute('title');
  }

  bind(): void {
    if (!this.bound) {
      this.bound = true;
      this.ctrl.root.addEventListener('click', this.click, true);
      this.ctrl.root.addEventListener('keydown', this.keydown);
    }
    if (this.session) { this.apply(); this.bindViewport(); }
    else { this.releaseCamera?.(); this.releaseCamera = null; this.viewport = null; }
  }
  /** Camera belongs to the physical page. Global map-entry delegation stays on the app root. */
  bindMountedNextPage(root:HTMLElement):()=>void {
    this.bindViewport();
    return ()=>{
      if(this.viewport&&root.contains(this.viewport)){
        this.releaseCamera?.();this.releaseCamera=null;this.viewport=null;
      }
    };
  }
  private bindViewport(): void {
    const svg = this.ctrl.root.querySelector<SVGSVGElement>('[data-area-map-viewport]');
    if (!svg || !this.session || svg === this.viewport) return;
    this.releaseCamera?.(); this.viewport = svg;
    this.releaseCamera = bindAreaMapCamera(svg, this.session, () => { this.suppressUntil = Date.now() + 150; });
  }
  destroy(): void {
    this.release();
    this.ctrl.root.removeEventListener('click', this.click, true);
    this.ctrl.root.removeEventListener('keydown', this.keydown); this.bound = false;
  }

  private click = (event: MouseEvent): void => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const open = target.closest<HTMLElement>('[data-area-map-open]');
    if (open) {
      event.preventDefault(); event.stopImmediatePropagation();
      this.ctrl.withStyles(open, () => this.open(open.dataset.areaMapOpen!));
      return;
    }
    const openCollected = target.closest<HTMLElement>('[data-area-map-open-collected]');
    if (openCollected) {
      event.preventDefault(); event.stopImmediatePropagation();
      this.ctrl.withStyles(openCollected, () => this.openCollected(Number(openCollected.dataset.areaMapOpenCollected)));
      return;
    }
    const spotButton=target.closest<HTMLButtonElement>('[data-next-map-spot]');
    if(spotButton){
      event.preventDefault();event.stopImmediatePropagation();
      const c=this.ctrl,s=this.session,spot=c.spot(spotButton.dataset.nextMapSpot??'');
      if(!s||!this.nextMounted||!spotButton.isConnected||spotButton.disabled||!this.allowed('openAreaMap')
        ||c.locationFacts().currentAreaId!==s.originAreaId||!spot||spot.areaId!==s.originAreaId||!c.spotVisible(spot.id))return;
      c.beginNavigation();
      const release=this.stageNavigationClose();if(release)c.afterNavigationMount(release);
      if(normalizeWorkspaceRoute(c.workspaceLocation().route).kind!=='area')c.enterWorkspaceRoute({kind:'area',areaId:spot.areaId});
      if(normalizeWorkspaceRoute(c.workspaceLocation().route).kind==='area'){c.panelState.nextAreaSpotId=spot.id;c.panelState.nextAreaEnhancementId=undefined;c.render();}
      return;
    }
    const mapSwitch = target.closest<HTMLElement>('[data-area-map-switch]');
    if (mapSwitch) { event.preventDefault(); event.stopImmediatePropagation(); this.switchCollected(Number(mapSwitch.dataset.areaMapSwitch)); return; }
    const node = target.closest<SVGElement>('[data-area-map-node]');
    const action = target.closest<HTMLElement>('[data-area-map-action]');
    const rail = target.closest<HTMLElement>('[data-area]');
    if (!node && !action && !(rail && this.session)) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (Date.now() < this.suppressUntil || !target.isConnected || !target.closest('[data-workspace-frame="area-map"]')) return;
    if (node) this.select(node);
    else if (action) this.action(action.dataset.areaMapAction!, action);
    else if (rail && rail.getAttribute('aria-disabled') !== 'true') this.travelFromRail(rail.dataset.area!);
  };

  private switchCollected(index: number): void {
    const session = this.session;
    if (!session || session.submitting || !this.allowed('openAreaMap')) return;
    const opened = this.ctrl.commands.openCollectedAreaMap(index);
    const view = opened.success ? this.ctrl.areaMap.getView(opened.mapId) : null;
    if (!view) {
      session.feedback = { mapId: session.currentMapId, nodeId: null, text: areaMapReason(opened.success ? 'Unavailable' : opened.error) };
    } else openAreaMap(session, view);
    this.syncObservedMaps();
    this.refresh(true); this.ctrl.flushUIUpdates();
  }
  private keydown = (event: KeyboardEvent): void => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const node = event.target instanceof Element ? event.target.closest<SVGElement>('[data-area-map-node]') : null;
    if (node) { event.preventDefault(); this.select(node); }
  };

  private select(element: SVGElement): void {
    const s = this.session;
    if (!s || s.submitting || !this.allowed('openAreaMap') || element.dataset.areaMapId !== s.currentMapId || Number(element.dataset.areaMapRevision) !== s.revision) return;
    const fresh = this.ctrl.areaMap.getView(s.currentMapId);
    if (!fresh || fresh.revision !== s.view.revision) { this.refresh(true); return; }
    const node = fresh.nodes.find(node => node.id === element.dataset.areaMapNode);
    if (!node) return;
    s.selectedNodeId = node.id; s.feedback = null;
    if (node.actionKind === 'openMap') {
      const opened = node.ready && node.action?.kind === 'openMap'
        ? this.ctrl.commands.openAreaMapFromNode(s.currentMapId, node.id) : null;
      const target = opened?.success ? this.ctrl.areaMap.getView(opened.mapId) : null;
      if (target) openAreaMap(s, target);
      else s.feedback = { mapId: s.currentMapId, nodeId: node.id, text: areaMapReason(opened && !opened.success ? opened.error : node.reason ?? 'Unavailable') };
    }
    this.refresh(true); this.ctrl.flushUIUpdates();
  }

  private action(action: string, element: HTMLElement): void {
    const s = this.session;
    if (!s) return;
    if (action === 'close') { this.close(); return; }
    if (s.submitting || !this.allowed('openAreaMap')) return;
    if (action === 'back') previousAreaMap(s, this.ctrl.areaMap);
    else if (action === 'current') {
      const opened = this.ctrl.commands.openAreaMapFromArea(this.ctrl.locationFacts().currentAreaId!);
      const target = opened.success ? this.ctrl.areaMap.getView(opened.mapId) : null;
      if (target) openAreaMap(s, target, true);
      else s.feedback = { mapId: s.currentMapId, nodeId: null, text: '当前区域地图不可用' };
    } else if (action === 'fit' || action === 'reset') {
      s.viewports.set(s.currentMapId, action === 'fit' ? fitAreaMap(s.view) : { scale: 1, x: 500, y: 350 });
      applyAreaMapCamera(this.ctrl.root, s); return;
    } else if (action === 'travel') { this.travel(element); return; }
    else return;
    this.syncObservedMaps();
    this.refresh(true); this.ctrl.flushUIUpdates();
  }

  private travel(element: HTMLElement): void {
    const s = this.session;
    if (!s || !this.allowed('attemptAreaTravel') || element.dataset.areaMapTravelNode !== s.selectedNodeId ||
      element.dataset.areaMapId !== s.currentMapId || Number(element.dataset.areaMapRevision) !== s.revision) return;
    const fresh = this.ctrl.areaMap.getView(s.currentMapId);
    const node = fresh?.nodes.find(node => node.id === s.selectedNodeId);
    if (!fresh || fresh.revision !== s.view.revision || !node?.ready || node.action?.kind !== 'attemptAreaTravel') { this.refresh(true); return; }
    this.commitTravel(node.action.areaId, node.id);
  }
  private travelFromRail(areaId: string): void {
    if (!this.allowed('attemptAreaTravel')) return;
    this.commitTravel(areaId, null);
  }
  private commitTravel(areaId: string, nodeId: string | null): void {
    const s = this.session;
    if (!s || s.submitting || s.travelUnconfirmed || !this.owns(s)) return;
    s.submitting = true;
    this.apply();
    try {
      const owner = this.ctrl.panelState.conversationVariantId;
      const before = this.ctrl.playback(owner);
      const timestamp = Date.now();
      const afterStoryOutput = { epoch: before.epoch, sequence: before.entries.at(-1)?.sequence ?? 0 };
      const result = this.ctrl.commands.travelToArea(areaId);
      if (result.status === 'committed') {
        this.ctrl.pushTravel({ text: `移动到了 ${this.ctrl.areaName(result.result.areaId) ?? '目标区域'}`, owner, timestamp, afterStoryOutput });
        this.close(false); this.ctrl.scheduleRender();
      } else {
        s.feedback = { mapId: s.currentMapId, nodeId, text: areaMapReason(result.status === 'indeterminate' ? 'TravelUnconfirmed' : result.reason) };
        if (result.status === 'indeterminate') s.travelUnconfirmed = true;
      }
    } finally {
      s.submitting = false;
      if (this.session === s) { this.refresh(true); this.ctrl.flushUIUpdates(); }
    }
  }
}
