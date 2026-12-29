import {firstEntryRevealsLanding} from '../../arona-clicker/services/world/map-entry-preview';
import {refreshMapEdgeInsets} from '../components/map/map-node-art';
import {bindMapCameraInput} from '../components/map/map-camera-input';
import {atlasDefinition} from '../components/navigation/atlas-layout';
// ============================================================
// ui/selector-page.ts — 选择页协调器（节点图谱）
//
// 负责：节点选中、工作台就地刷新、画布平移 / 缩放、聚焦主题同步。
// 不持有业务状态：可见性、拥有、价格与动作合法性全部来自
// UIContext 只读投影与既有 Controller / GameCommands。
// ============================================================

import type { GameReadModel } from '../../arona-clicker/contracts/index';
import { createNextUIContext, type UIContext } from '../runtime/context';
import { ConsumerThemeCache } from '../presentation/next-consumer-bindings';
import { withRecipePalette } from '../controller/theme-lab-draft';
import type { Recipe, Slot } from '../../engine/theme-next';
import type { ThemeInput } from '../../arona-clicker/contracts/presentation/theme-input';
import { bindNextGameHud } from '../components/shared/next-game-hud';
import { NextSelectorPaint } from './next-selector-paint';
import { renderInitOverview, type InitSelectMode } from '../components/world/init-select';
import type { SelectorNodeKind } from './selector-contracts';
import {viewportPoint,zoomAt} from '../components/map/area-map-geometry';
import { buildSelectorGraphView, resolveSelectorSelection, selectorConstellationScale, selectorNodeRenderScale, renderAtlasScene, renderSelectorWorkbenchContent, renderSelectorWorkbenchHead, renderSelectorGraphWorkspace, DEFAULT_SELECTOR_GRAPH_PORTAL, type SelectorGraphPortalDef, type SelectorGraphView } from '../components/navigation/selector-graph';
import type { SelectorSelection } from './selector-contracts';
import { SelectorGraphTransition, type GraphNavigationMotion } from './selector-graph-transition';
import {applyAtlasDepth, AtlasDepthMotion} from './atlas-depth';
import type { PopoverManager } from '../interaction/popovers';
import { preferredInitId } from '../presentation/selector-theme';

/** controller 暴露给选择页的回调（避免反向依赖）。 */
export interface SelectorHost {
  game: GameReadModel;
  root: HTMLElement;
  popovers: PopoverManager;
  selectorContext(): UIContext;
  openAtlasMap?(mapId:string,landing?:string,resume?:boolean):boolean;
  closeAtlasMap?():void;
  initSelectMode(): InitSelectMode;
  showBackToGame(): boolean;
  bindDetailActions(): void;
  bindGlobalEnhancementDetailActions(): void;
  bindSelectorCommonActions(): void;
  nextThemeInput(kind:SelectorNodeKind,id:string|undefined,overview:boolean):ThemeInput;
  publishNextTheme(context:UIContext):void;
  projectNextNavigation?(project:()=>void):boolean;
  returnToGame?():void;
}

import type { SelectorMountIdentity, SelectorMountPlan } from './selector-contracts';

const VIEW_WIDTH = 900;
const VIEW_HEIGHT = 620;
const VIEW_CENTER = { x: VIEW_WIDTH / 2, y: VIEW_HEIGHT / 2 };
const ZOOM_MIN = 0.4;
const ZOOM_MAX = 2.2;
const PAN_THRESHOLD = 3;
const SVG_NS = 'http://www.w3.org/2000/svg';

interface SelectorGraphHistoryEntry {
  graphId: string;
  selection: SelectorSelection;
  targetNodeId: string;
  portal: SelectorGraphPortalDef;
  camera: CameraState;
}

interface CameraState {
  scale: number;
  x: number;
  y: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function nodeEntityId(node: Element): string | undefined {
  const kind = node.getAttribute('data-selector-node-kind');
  if(kind==='info')return node.getAttribute('data-node-id')??undefined;
  return kind === 'global-enh'
    ? node.getAttribute('data-global-enh-select') ?? undefined
    : node.getAttribute('data-init-select') ?? undefined;
}

/** 选择页装配：节点图谱选中 / 工作台 / 画布相机。 */
export class SelectorPage {
  private initSelectedId: string | null = null;
  private enhSelectedId: string | null = null;
  private selection: SelectorSelection | null = null;
  private viewport: SVGSVGElement | null = null;
  private world: SVGGElement | null = null;
  private camera: CameraState = { scale: 1, x: 0, y: 0 };
  private cameraInput?:ReturnType<typeof bindMapCameraInput>;
  private readonly depthMotion=new AtlasDepthMotion();
  private preserveDepthPose=false;
  private selectionAnimations:Animation[]=[];
  private clearSelectionFeedback(){for(const a of this.selectionAnimations)a.cancel();this.selectionAnimations=[];}
  private selectionFeedback(oldRing:SVGElement|null,newRing:SVGElement|null,nodeId:string,oldOpacity:number){
    if(this.reducedMotion())return;
    const play=(el:Element|null,frames:Keyframe[],timing:KeyframeAnimationOptions)=>{
      if(!el?.animate)return;const a=el.animate(frames,timing);void a.finished.catch(()=>{});void a.ready.catch(()=>{});this.selectionAnimations.push(a);
    };
    play(oldRing,[{opacity:oldOpacity},{opacity:0}],{duration:120});
    play(newRing,[{transform:'scale(1.12)',opacity:.85},{transform:'scale(1)',opacity:.45}],{duration:200,easing:'ease-out'});
    const owner=[...this.world?.querySelectorAll<SVGGElement>('[data-preview]')??[]].find(g=>{try{return JSON.parse(g.dataset.preview!)[0]===nodeId}catch{return false}});
    play(owner?.querySelector('.atlas-star--anchor .atlas-star-core')??null,[{opacity:.9},{opacity:1,offset:.45},{opacity:.9}],{delay:70,duration:220});
    for(const el of this.mountedRoot?.querySelectorAll('.selector-workbench-heading,[data-selector-workbench-body] > *')??[])
      play(el,[{opacity:0,transform:'translateX(4px)'},{opacity:1,transform:'none'}],{duration:160,easing:'ease-out'});
  }
  private readonly depthReference=new Map<string,CameraState>();
  private reducedMotion(){return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;}
  private graphId = 'main';
  private readonly graphHistory: SelectorGraphHistoryEntry[] = [];
  private transition: SelectorGraphTransition | null = null;
  private navigationBound = false;
  private workbenchCollapsed = false;
  private overviewInitId: string | null = null;
  private overviewFunctionId?:string;
  private disposeHud?:()=>void;
  private nativePaint?:NextSelectorPaint;
  private overviewReturnFocus: HTMLElement | null = null;
  private readonly listeners = new AbortController();
  private mountedRoot?:HTMLElement;
  private mountedIdentity?:SelectorMountIdentity;
  private mountedListeners?:AbortController;
  private initialKind:SelectorNodeKind='init';
  private readonly colorCache=new ConsumerThemeCache();
  private recipe?:Recipe;
  private palette?:readonly Slot[];

  constructor(private readonly host: SelectorHost) {
    // 视口本身由 SVG viewBox 自适应；只有相机缩放保存在这里，窗口变化无需重建。
    window.addEventListener('resize', () => {
      if (!this.transition && this.mountedRoot?.isConnected) this.applyCamera();
    }, { signal: this.listeners.signal });
    // 捕获阶段也阻止合成事件；inert 负责键盘可达性。顶栏仍可用于离开页面。
    for (const type of ['click', 'keydown', 'wheel', 'pointerdown', 'pointermove']) {
      this.host.root.addEventListener(type, event => {
        if (!(event.target instanceof Element) || !event.target.closest('.selector-workspace')) return;
        if (!this.transition && !(this.overviewInitId && event.target.closest('[data-selector-graph], [data-selector-workbench]'))) return;
        event.preventDefault();
        event.stopImmediatePropagation();
      }, { capture: true, passive: false, signal: this.listeners.signal });
    }
  }

  releaseMounted():void {
    this.mountedListeners?.abort();this.mountedListeners=undefined;
    this.cameraInput?.dispose();this.cameraInput=undefined;this.depthMotion.clear();this.depthReference.clear();this.clearSelectionFeedback();this.viewport=null;this.world=null;
    this.mountedRoot=undefined;this.mountedIdentity=undefined;
    this.nativePaint?.dispose();this.nativePaint=undefined;
    this.disposeHud?.();this.disposeHud=undefined;
    this.transition?.cancel();this.transition=null;
    this.host.closeAtlasMap?.();
    this.recipe=undefined;this.palette=undefined;this.colorCache.clear();
    this.overviewInitId=null;this.overviewReturnFocus=null;
  }

  dispose(): void {
    if(this.mountedRoot)this.releaseMounted();
    this.listeners.abort();
  }

  /** Pure plan first: use the same selection for the header, lookup, and initial painting. */
  prepareMount(context:UIContext,initialKind:SelectorNodeKind,source:SelectorMountIdentity['source']):SelectorMountPlan{
    const preferred=preferredInitId(context);
    const initSelectedId=this.initSelectedId&&context.world.inits.has(this.initSelectedId)?this.initSelectedId:
      preferred&&context.world.inits.has(preferred)?preferred:null;
    const enhSelectedId=this.enhSelectedId&&context.game.registry.enhancements.has(this.enhSelectedId)?this.enhSelectedId:null;
    return {source,initialKind,initSelectedId,enhSelectedId,selection:resolveSelectorSelection(context,initialKind,initSelectedId,enhSelectedId)};
  }
  private nextContext(kind:SelectorNodeKind,id:string|undefined,overview:boolean,preparing=false):UIContext{
    const raw=this.host.nextThemeInput(kind==='info'?'init':kind,kind==='info'?undefined:id,overview);
    return createNextUIContext(this.host.game,withRecipePalette(raw,preparing?undefined:this.palette),
      {includeResumedArea:!overview},undefined,preparing?undefined:this.recipe,preparing?undefined:this.colorCache);
  }
  initialContext(plan:SelectorMountPlan):UIContext{
    return this.nextContext(plan.selection?.kind??plan.initialKind,plan.selection?.entityId,false,true);
  }
  currentNextContext():UIContext{
    return this.nextContext(this.overviewInitId?'init':this.currentKind,this.overviewInitId??this.selection?.entityId??undefined,!!this.overviewInitId);
  }
  requestThemeRecipe(recipe?:Recipe,palette?:readonly Slot[]):void{
    const previous=[this.recipe,this.palette] as const;this.recipe=recipe;this.palette=palette;
    try{this.repaintTheme();}catch(error){[this.recipe,this.palette]=previous;throw error;}
  }

  /** Adopts the prepared root only after the common host has released its predecessor. */
  beginMount(plan:SelectorMountPlan,root:HTMLElement):SelectorMountIdentity{
    this.mountedRoot=root;this.mountedListeners=new AbortController();
    this.initialKind=plan.initialKind;
    this.initSelectedId=plan.initSelectedId;this.enhSelectedId=plan.enhSelectedId;
    this.workbenchCollapsed=false;this.overviewInitId=null;this.overviewReturnFocus=null;
    this.graphId='main';this.graphHistory.length=0;this.applySelection(plan.selection);
    this.camera={scale:1,x:0,y:0};
    const page=this;
    return this.mountedIdentity={kind:'selector',source:plan.source,
      get currentKind(){return page.currentKind;},get selection(){return page.selectedNode;},get previewedInitId(){return page.previewedInitId;}};
  }
  private get canReturnToGame():boolean{return this.mountedIdentity?.source==='game'&&this.host.showBackToGame();}
  get currentKind(): SelectorNodeKind { return this.selection?.kind ?? this.initialKind; }
  get selectedInitId(): string | null { return this.initSelectedId; }
  get selectedEnhId(): string | null { return this.enhSelectedId; }
  get selectedNode(): SelectorSelection | null { return this.selection; }
  get previewedInitId(): string | null { return this.overviewInitId; }

  /** Runtime 编辑器 Apply 重建选择页后恢复用户原先聚焦的 Init。 */
  restoreInitSelection(initId: string | null): void {
    if (initId && this.host.game.registry.inits.has(initId)) {
      this.initSelectedId = initId;
      if (this.selection?.kind === 'init'&&this.selection.entityId!==initId) this.selection = { kind: 'init', entityId: initId };
    }
  }

  /** 整页装配：恢复选中、绑定节点与画布交互、复位相机。 */
  bindStage(): void {
    if(!this.mountedRoot)return;

    this.viewport = this.host.root.querySelector<SVGSVGElement>('[data-selector-graph-viewport]');
    this.world = this.host.root.querySelector<SVGGElement>('[data-selector-graph-world]');
    this.camera = { scale: 1, x: 0, y: 0 };
    this.bindGraphInteractions();
    this.depthReference.set('main',{x:0,y:0,scale:1});
    const preference=window.matchMedia?.('(prefers-reduced-motion: reduce)'), signal=this.mountedListeners?.signal;
    const updatePreference=()=>{this.depthMotion.clear();this.clearSelectionFeedback();if(preference?.matches)this.transition?.cancel();this.applyCamera();};
    preference?.addEventListener?.('change',updatePreference,{signal});
    document.addEventListener('visibilitychange',()=>{
      this.mountedRoot?.classList.toggle('atlas-motion-paused',document.hidden);
      if(document.hidden){this.depthMotion.clear();this.applyCamera();}
    },{signal});
    this.disposeHud=bindNextGameHud(this.mountedRoot);
    this.host.bindDetailActions();
    this.host.bindGlobalEnhancementDetailActions();
    this.host.bindSelectorCommonActions();
    this.bindNavigationActions();
    this.applyCamera();
    this.syncFocusedTheme(false);
  }

  /** 选中节点：只更新节点态与工作台，不重建画布。 */
  select(selection: SelectorSelection, options: { animate?: boolean } = {}): void {
    if (!this.mountedRoot?.isConnected || this.transition || this.overviewInitId) return;
    if(!selection.nodeId){
      const node=buildSelectorGraphView(this.host.selectorContext(),this.graphId,this.currentParentRelation()).nodes.find(n=>n.kind===selection.kind&&n.entityId===selection.entityId);
      if(node)selection={...selection,nodeId:node.nodeId};
    }
    if (this.selection?.kind === selection.kind && this.selection.entityId === selection.entityId && this.selection.nodeId===selection.nodeId) return;
    const oldRing=this.world?.querySelector<SVGElement>('[aria-pressed="true"] .map-node-feedback')??null;
    const oldOpacity=oldRing?Number(getComputedStyle(oldRing).opacity)||.45:0;
    this.clearSelectionFeedback();
    this.applySelection(selection);
    this.updateNodeSelection();
    this.replaceWorkbench();
    this.syncFocusedTheme(options.animate !== false);
    const newRing=this.world?.querySelector<SVGElement>('[aria-pressed="true"] .map-node-feedback')??null;
    if(options.animate!==false&&this.selection?.nodeId)this.selectionFeedback(oldRing,newRing,this.selection.nodeId,oldOpacity);
  }

  /** 解锁 / 购买后原位同步该节点；不替换节点元素，保留定位与事件绑定。 */
  refreshInitNode(initId: string): void {
    this.refreshGraph();
  }

  refreshEnhNode(enhId: string): void {
    this.refreshGraph();
  }

  /** 购买 / 停用后刷新工作台详情；选中项未变化时不会重建节点。 */
  refreshWorkbench(): void {
    if (this.transition) return;
    this.replaceWorkbench();
    this.syncFocusedTheme(false);
  }

  /** 主题浮窗开合等顶栏状态变化后，只刷新选择页顶栏的宿主表现。 */
  refreshTopbarPresentation(): void { this.syncFocusedTheme(false); }

  /** 星图与概览共享外壳；仅切换可见性，保存图层、相机、选择和工作台阅读位置。 */
  openInitOverview(initId: string, options: { animate?: boolean;functionId?:string } = {}): void {
    if (this.transition || this.overviewInitId || !this.canUseFunction('init',initId,undefined,options.functionId)) return;
    const region = this.host.root.querySelector<HTMLElement>('[data-selector-init-overview]');
    if (!region) return;
    if(options.animate!==false&&this.host.projectNextNavigation?.(()=>this.openInitOverview(initId,{animate:false,functionId:options.functionId})))return;
    const markup = renderInitOverview(this.nextContext('init',initId,true), initId);
    if (!markup) return;
    this.overviewReturnFocus = this.host.root.querySelector<HTMLElement>('[data-selector-workbench] [data-init]');
    this.overviewInitId = initId;this.overviewFunctionId=options.functionId;
    this.releasePan();
    this.host.popovers.dismissBeforeRootMutation(this.host.root.querySelector<HTMLElement>('.selector-workspace') ?? region);
    region.innerHTML = markup;
    this.syncWorkspaceVisibility();
    this.host.bindDetailActions();
    this.syncFocusedTheme(options.animate !== false);
    region.querySelector<HTMLElement>('[data-selector-init-overview-title]')?.focus({ preventScroll: true });
  }

  functionIdentity(kind:'init'|'global-enh',entityId:string,button?:HTMLElement,functionId?:string):import('../../engine/contracts/functionality-identity').FunctionalityIdentity|undefined {
    const f=this.currentFunction(kind,entityId,button,functionId);
    return f?.identity;
  }
  overviewIdentity(initId:string) {return this.functionIdentity('init',initId,undefined,this.overviewFunctionId);}
  canUseFunction(kind:'init'|'global-enh',entityId:string,button?:HTMLElement,functionId?:string):boolean {
    return !!this.currentFunction(kind,entityId,button,functionId);
  }
  private currentFunction(kind:'init'|'global-enh',entityId:string,button?:HTMLElement,functionId?:string) {
    const s=this.selection;if(!s||this.transition)return undefined;
    const n=buildSelectorGraphView(this.host.selectorContext(),this.graphId).nodes.find(n=>n.nodeId===s.nodeId||!s.nodeId&&n.kind===s.kind&&n.entityId===s.entityId);
    const key=functionId??button?.closest<HTMLElement>('[data-selector-function]')?.dataset.selectorFunction;
    const matching=n?.functions.filter(f=>f.kind===kind&&f.entityId===entityId&&(key===undefined||f.id===key))??[];
    return matching.length===1&&matching[0].ready&&!matching[0].fog?matching[0]:undefined;
  }
  investigationAddress(button:HTMLElement):{mapId:string;nodeId:string;functionId:string}|undefined {
    const selected=this.selection;
    if(!selected||this.transition||this.overviewInitId||!this.host.root.contains(button))return;
    const index=button.dataset.selectorInvestigate;
    if(index===undefined||!/^\d+$/.test(index))return;
    const graph=buildSelectorGraphView(this.host.selectorContext(),this.graphId,this.currentParentRelation());
    const node=graph.nodes.find(n=>n.nodeId===selected.nodeId);
    const f=node?.investigations?.[Number(index)];
    if(!graph.mapId||!node||!f?.ready)return;
    return {mapId:graph.mapId,nodeId:node.nodeId,functionId:f.id};
  }
  canEnterInit(initId: string): boolean {
    const region = this.host.root.querySelector<HTMLElement>('[data-selector-init-overview]');
    return !this.transition && this.overviewInitId === initId
      && !!region?.isConnected && !region.hidden
      && this.canUseFunction('init',initId,undefined,this.overviewFunctionId)&&this.host.selectorContext().view.unlockedInits.includes(initId)
      && this.host.game.world.inits.has(initId);
  }

  private closeInitOverview(animate=true): void {
    if (!this.overviewInitId) return;
    if(animate&&this.host.projectNextNavigation?.(()=>this.closeInitOverview(false)))return;
    const region = this.host.root.querySelector<HTMLElement>('[data-selector-init-overview]');
    if (region) this.host.popovers.dismissBeforeRootMutation(region);
    this.overviewInitId = null;this.overviewFunctionId=undefined;
    this.syncWorkspaceVisibility();
    this.syncFocusedTheme(true);
    if (this.overviewReturnFocus?.isConnected) this.overviewReturnFocus.focus({ preventScroll: true });
    this.overviewReturnFocus = null;
    region?.replaceChildren();
    this.host.popovers.retainIfAnchored();
    // Leaving an explicitly opened overview can be the first genuine root visit of a restored lobby.
    if(this.graphId==='main'){
      const root=atlasDefinition(this.host.game.registry.areaMaps,'main');
      if(root&&this.host.openAtlasMap?.(root.id))this.refreshGraph();
    }
  }

  private syncWorkspaceVisibility(): void {
    const root = this.host.root;
    const overview = !!this.overviewInitId;
    const graph = root.querySelector<HTMLElement>('[data-selector-graph]');
    const workbench = root.querySelector<HTMLElement>('[data-selector-workbench]');
    const toggle = root.querySelector<HTMLButtonElement>('[data-selector-workbench-toggle]');
    const region = root.querySelector<HTMLElement>('[data-selector-init-overview]');
    if (graph) graph.hidden = overview;
    if (workbench) workbench.hidden = overview || this.workbenchCollapsed;
    if (toggle) {
      toggle.hidden = overview;
      toggle.setAttribute('aria-expanded', String(!this.workbenchCollapsed));
      toggle.setAttribute('aria-label', this.workbenchCollapsed ? '展开详情' : '收起详情');
    }
    if (region) region.hidden = !overview;
    const next=this.mountedRoot;
    if(next){
      next.dataset.nextSelectorMode=overview?'overview':'atlas';
      const title=next.querySelector<HTMLElement>('[data-next-hud-title]');if(title)title.textContent=overview?'世界线概览':'世界星图';
      const back=next.querySelector<HTMLButtonElement>('[data-selector-level-back]');if(back)back.disabled=!overview&&!this.graphHistory.length&&!this.canReturnToGame;
    }
  }

  private applySelection(selection: SelectorSelection | null): void {
    this.selection = selection;
    if (selection?.kind === 'init') this.initSelectedId = selection.entityId;
    if (selection?.kind === 'global-enh') this.enhSelectedId = selection.entityId;
  }

  private updateNodeSelection(): void {
    this.host.root.querySelectorAll<SVGGElement>('[data-selector-node]').forEach(node => {
      const selected=!!this.selection&&(this.selection.nodeId?node.getAttribute('data-node-id')===this.selection.nodeId:this.selection.kind===node.getAttribute('data-selector-node-kind')&&this.selection.entityId===nodeEntityId(node));
      node.classList.toggle('is-selected', selected);
      node.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });
  }

  private replaceWorkbench(): void {
    const body = this.host.root.querySelector<HTMLElement>('[data-selector-workbench-body]');
    if (!body) return;
    const content=body.querySelector<HTMLElement>(':scope > [data-overlay-scrollbar-content]')??body;
    const focused=content.contains(document.activeElement);
    this.host.popovers.dismissBeforeRootMutation(content);
    const context = this.host.selectorContext();
    const html = renderSelectorWorkbenchContent(
      context,
      this.host.initSelectMode(),
      this.selection,
      this.canReturnToGame,
      this.graphId,
    );
    if(content.innerHTML!==html)content.innerHTML=html;
    const node = this.selection
      ? buildSelectorGraphView(context, this.graphId, this.currentParentRelation()).nodes.find(candidate =>
        (this.selection?.nodeId?candidate.nodeId===this.selection.nodeId:candidate.kind===this.selection?.kind&&candidate.entityId===this.selection?.entityId))
      : undefined;
    const head = this.host.root.querySelector<HTMLElement>('.selector-workbench-head');
    if (head) {
      this.host.popovers.dismissBeforeRootMutation(head);
      const template=document.createElement('template');template.innerHTML=renderSelectorWorkbenchHead(context,node);
      // The banner owns its published paint and must not be replaced with each selection.
      const banner=head.querySelector('[data-next-selector-banner]');
      if(banner){for(const el of [...head.children])if(el!==banner)el.remove();for(const el of [...template.content.children])if(!el.hasAttribute('data-next-selector-banner'))head.append(el);}
      else head.replaceChildren(template.content);
    }
    this.host.popovers.retainIfAnchored();
    this.host.bindDetailActions();
    this.host.bindGlobalEnhancementDetailActions();
    this.bindNavigationActions();
    if(focused)this.world?.querySelector<SVGGElement>('[data-selector-node][aria-pressed="true"]')?.focus({preventScroll:true});
  }

  refreshGraph(): void {
    if (this.transition) return;
    const context = this.host.selectorContext();
    if(!this.viewport)return;
    if(!this.validAncestry(context,this.graphHistory.length)){this.recoverHistory(context);return;}
    const graph=buildSelectorGraphView(context,this.graphId,this.currentParentRelation());
    const s=this.selection;
    const n=s?graph.nodes.find(n=>s.nodeId?n.nodeId===s.nodeId:n.kind===s.kind&&n.entityId===s.entityId)??graph.nodes[0]:graph.nodes[0];
    this.applySelection(n?{kind:n.kind,entityId:n.entityId,nodeId:n.nodeId}:null);
    renderAtlasScene(context,graph,this.selection,this.viewport);
    this.replaceWorkbench();this.applyCamera();this.syncFocusedTheme(false);
  }

  private currentParentRelation(): { graphId: string; sourceNode: SelectorSelection; targetNodeId: string; portal: SelectorGraphPortalDef } | undefined {
    const parent = this.graphHistory[this.graphHistory.length - 1];
    return parent ? {
      graphId: parent.graphId,
      sourceNode: parent.selection,
      targetNodeId: parent.targetNodeId,
      portal: parent.portal,
    } : undefined;
  }

  private bindNavigationActions(): void {
    if (this.navigationBound) return;
    this.navigationBound = true;
    this.host.root.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !this.overviewInitId || !(event.target instanceof Element)
        || !event.target.closest('[data-selector-init-overview]')) return;
      event.preventDefault();
      this.closeInitOverview();
    }, { signal: this.listeners.signal });
    this.host.root.addEventListener('click', event => {
      const button = (event.target as Element | null)?.closest<HTMLButtonElement>('[data-selector-graph-enter], [data-selector-graph-back], [data-selector-workbench-toggle], [data-selector-init-overview-back], [data-selector-level-back]');
      if (!button||!this.mountedRoot?.contains(button)) return;
      event.preventDefault();
      if(button.hasAttribute('data-selector-level-back')){
        if(this.transition)return;
        if(this.overviewInitId)this.closeInitOverview();
        else if(this.graphHistory.length)this.leaveCurrentGraph();
        else if(this.canReturnToGame)this.host.returnToGame?.();
        return;
      }
      if (button.hasAttribute('data-selector-init-overview-back')) { this.closeInitOverview(); return; }
      if (this.overviewInitId || this.transition) return;
      if (button.hasAttribute('data-selector-workbench-toggle')) {
        const workbench = this.host.root.querySelector<HTMLElement>('[data-selector-workbench]');
        if (workbench) this.host.popovers.dismissBeforeRootMutation(workbench);
        this.workbenchCollapsed = !this.workbenchCollapsed;
        this.syncWorkspaceVisibility();
        button.focus({ preventScroll: true });
        return;
      }
      if (button.hasAttribute('data-selector-graph-back')) this.leaveCurrentGraph();
      else if (button.dataset.selectorGraphEnter && button.dataset.selectorGraphTargetNode) {
        this.enterSelectedGraph(button.dataset.selectorGraphEnter, button.dataset.selectorGraphTargetNode);
      }
    }, { signal: this.listeners.signal });
  }

  private enterSelectedGraph(graphId: string, nodeId: string): void {
    if (this.transition || this.overviewInitId || !this.selection) return;
    const context = this.host.selectorContext();
    const node = buildSelectorGraphView(context, this.graphId, this.currentParentRelation()).nodes.find(candidate =>
      (this.selection?.nodeId?candidate.nodeId===this.selection.nodeId:candidate.kind===this.selection?.kind&&candidate.entityId===this.selection?.entityId));
    const targetExists = node?.graphTargets.some(target => target.graphId === graphId && target.nodeId === nodeId&&target.ready!==false);
    if (!node || !targetExists) return;
    const portal = node.graphPortal ?? DEFAULT_SELECTOR_GRAPH_PORTAL;
    const previous: SelectorGraphHistoryEntry = {
      graphId: this.graphId,
      selection: {...this.selection,nodeId:node.nodeId},
      targetNodeId: nodeId,
      portal,
      camera: { ...this.camera },
    };
    const graph = buildSelectorGraphView(context, graphId, {
      graphId: previous.graphId, sourceNode: previous.selection, targetNodeId: nodeId, portal,
    });
    const target = graph.nodes.find(candidate => candidate.nodeId === nodeId);
    const discovered=!!graph.mapId&&firstEntryRevealsLanding(context.game.registry,context.game.state,graph.mapId,nodeId);
    // A first-discovered landing is not painted before the arrival commit.
    if (graph.graphId !== graphId || !target&&!discovered) return;
    const selection=target??{kind:'info' as const,entityId:nodeId,nodeId};
    this.navigateGraph(graph, selection, this.frameGraphCamera(graph), {
      direction: 'enter',
      previewScale:node.preview?.scale,
      previewAnchor:node.preview?.graphId===graphId&&node.preview.targetId===nodeId?{x:node.position.x+node.preview.offset.x,y:node.position.y+node.preview.offset.y}:undefined,
      from: { graphId: this.graphId, nodeId: node.nodeId, position: node.position },
      to: { graphId, nodeId, position: target?.position??node.position },
      constellation: portal.renderOtherGraph ? graph.backdrop?.nodes : undefined,
      drawLink: portal.renderLink,
    }, () => {
      const source = buildSelectorGraphView(this.host.selectorContext(), this.graphId, this.currentParentRelation()).nodes.find(candidate => candidate.nodeId === node.nodeId);
      if (!source?.graphTargets.some(candidate => candidate.graphId === graphId && candidate.nodeId === nodeId&&candidate.ready!==false)) return false;
      this.graphHistory.push(previous);
      return true;
    },!target);
  }

  private leaveCurrentGraph(): void {
    if (this.overviewInitId) return;
    if (this.transition) return;
    const previous = this.graphHistory[this.graphHistory.length - 1];
    if (!previous) return;
    const context = this.host.selectorContext();
    const current = buildSelectorGraphView(context, this.graphId, this.currentParentRelation());
    const parent = this.graphHistory[this.graphHistory.length - 2];
    const graph = buildSelectorGraphView(context, previous.graphId, parent ? {
      graphId: parent.graphId, sourceNode: parent.selection, targetNodeId: parent.targetNodeId, portal: parent.portal,
    } : undefined);
    const source = current.nodes.find(node => node.nodeId === previous.targetNodeId);
    const target = graph.nodes.find(node => previous.selection.nodeId?node.nodeId===previous.selection.nodeId:node.kind===previous.selection.kind&&node.entityId===previous.selection.entityId);
    if(!target || !this.validAncestry(context,this.graphHistory.length-1)){this.recoverHistory(context);return;}
    this.navigateGraph(graph, target, previous.camera, {
      direction: 'return',
      previewScale:target.preview?.scale,
      previewAnchor:target.preview?.graphId===this.graphId&&target.preview.targetId===previous.targetNodeId?{x:target.position.x+target.preview.offset.x,y:target.position.y+target.preview.offset.y}:undefined,
      from: { graphId: this.graphId, nodeId: source?.nodeId ?? '', position: source?.position ?? target.position },
      to: { graphId: graph.graphId, nodeId: target.nodeId, position: target.position },
      constellation:target.graphPortal?.renderOtherGraph?current.backdrop?.nodes:undefined,
      constellationScale:selectorConstellationScale(target.graphPortal??DEFAULT_SELECTOR_GRAPH_PORTAL),
      drawLink:target.graphPortal?.renderLink,
    }, () => { this.graphHistory.pop(); return true; }, !source);
  }

  private validAncestry(ctx:UIContext,depth:number):boolean{
    for(let i=0;i<depth;i++){
      const h=this.graphHistory[i],to=this.graphHistory[i+1]?.graphId??this.graphId;
      const destination=atlasDefinition(ctx.game.registry.areaMaps,to);
      if(!destination||destination.openCondition&&!ctx.game.conditionSystem.evaluateExpr(destination.openCondition,ctx.game.state))return false;
      const origin=buildSelectorGraphView(ctx,h.graphId).nodes.find(n=>n.nodeId===h.selection.nodeId);
      if(!origin?.graphTargets.some(t=>t.graphId===to && t.nodeId===h.targetNodeId))return false;
    }
    return true;
  }

  /** Invalid history is a return hint, never permission. Restore the nearest reachable parent. */
  private recoverHistory(ctx:UIContext):void{
    if(!this.viewport)return;
    this.depthMotion.clear();this.clearSelectionFeedback();
    do {
      const previous=this.graphHistory.pop();
      this.graphId=previous?.graphId??'main';this.camera=previous?.camera??{x:0,y:0,scale:1};
      const graph=buildSelectorGraphView(ctx,this.graphId,this.currentParentRelation());
      if(this.graphHistory.length&&!this.validAncestry(ctx,this.graphHistory.length))continue;
      if(graph.mapId&&this.host.openAtlasMap&&!this.host.openAtlasMap(graph.mapId,this.graphHistory[this.graphHistory.length-1]?.targetNodeId,true)){
        if(this.graphHistory.length)continue;
        this.host.closeAtlasMap?.();
      }
      const n=graph.nodes.find(n=>n.nodeId===previous?.selection.nodeId)??graph.nodes[0];
      this.applySelection(n?{kind:n.kind,entityId:n.entityId,nodeId:n.nodeId}:null);
      renderAtlasScene(ctx,graph,this.selection,this.viewport);
      const host=this.viewport.closest<HTMLElement>('[data-selector-graph]');if(host){
        host.dataset.selectorGraphId=this.graphId;
        if(!this.graphHistory.length)host.querySelector('.selector-graph-toolbar')?.remove();
      }
      this.applyCamera();this.replaceWorkbench();this.syncFocusedTheme(false);return;
    }while(this.graphHistory.length);
  }

  private navigateGraph(
    graph: SelectorGraphView,
    target: SelectorSelection,
    camera: CameraState,
    motion: GraphNavigationMotion,
    commitHistory: () => boolean,
    immediate = false,
  ): void {
    const workspace = this.host.root.querySelector<HTMLElement>('.selector-workspace');
    const graphHost = workspace?.querySelector<HTMLElement>('[data-selector-graph]');
    const viewport = this.viewport;
    const outgoing = this.world;
    if (!workspace || !graphHost || !viewport?.isConnected || !outgoing) return;
    const context = this.host.selectorContext();
    const maps=context.game.registry.areaMaps;
    // The UI read model returns detached values on every lookup. Compare the two
    // winning declarations, not object identity, and reject an adopted table swap.
    const stamp=(table:typeof maps,id:string)=>JSON.stringify(atlasDefinition(table,id));
    const initialSource=stamp(maps,this.graphId),initialDest=stamp(maps,graph.graphId);
    const next = htmlToElement(renderSelectorGraphWorkspace(context, graph, target, '', graph.graphId,
      motion.direction === 'enter' || this.graphHistory.length > 1));
    let resolvedMarkup=next;
    const incoming = next.querySelector<SVGGElement>('[data-selector-graph-world]')!;
    this.clearSelectionFeedback();
    if(!this.depthReference.has(graph.graphId))this.depthReference.set(graph.graphId, this.frameGraphCamera(graph));
    this.applyCameraToWorld(incoming, camera,graph.graphId,false);
    // Capture the current pose on the live SVG before stopping the driver.
    this.depthMotion.stopFrame();
    this.releasePan(true);
    const workbench = workspace.querySelector<HTMLElement>('[data-selector-workbench]');
    graphHost.inert = true;
    if (workbench) workbench.inert = true;
    workspace.setAttribute('aria-busy', 'true');
    this.host.popovers.dismissBeforeRootMutation(workspace);
    const transition = new SelectorGraphTransition({
      viewport, outgoing, incoming, view: graph, motion,
      oldCamera: { ...this.camera }, newCamera: camera,
      reducedMotion: immediate || (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false),
      arrive: () => {
        if (!viewport.isConnected || incoming.parentNode !== viewport) return false;
        const fresh=this.host.selectorContext(),currentMaps=fresh.game.registry.areaMaps;
        if(currentMaps!==maps || stamp(currentMaps,this.graphId)!==initialSource||stamp(currentMaps,graph.graphId)!==initialDest)return false;
        const latest=buildSelectorGraphView(fresh,graph.graphId);
        if (latest.graphId !== graph.graphId || !latest.nodes.some(node => node.nodeId === motion.to.nodeId)&&!(motion.direction==='enter'&&latest.mapId&&firstEntryRevealsLanding(fresh.game.registry,fresh.game.state,latest.mapId,motion.to.nodeId)))return false;
        const previous={id:this.graphId,camera:this.camera,selection:this.selection,init:this.initSelectedId,enh:this.enhSelectedId,history:[...this.graphHistory]};
        if(!commitHistory())return false;
        this.graphId = graph.graphId;
        this.applySelection({ kind: target.kind, entityId: target.entityId,nodeId:motion.to.nodeId });
        this.camera = { ...camera };
        this.world = incoming;
        // The destination can fail to paint. Do not replace live definitions,
        // toolbar or the outgoing world until the destination is usable.
        try{this.replaceWorkbench();this.syncFocusedTheme(!immediate);}
        catch(error){
          this.graphHistory.splice(0,this.graphHistory.length,...previous.history);
          this.graphId=previous.id;this.camera=previous.camera;this.selection=previous.selection;
          this.initSelectedId=previous.init;this.enhSelectedId=previous.enh;this.world=outgoing;
          console.warn('无法显示目标星图，已保留当前星图。',error);return false;
        }
        const targetMap=latest.mapId;
        if(targetMap&&this.host.openAtlasMap){
          const targetLanding=motion.direction==='enter'?motion.to.nodeId:this.graphHistory[this.graphHistory.length-1]?.targetNodeId;
          if(!this.host.openAtlasMap(targetMap,targetLanding,motion.direction==='return')){
            this.graphHistory.splice(0,this.graphHistory.length,...previous.history);
            this.graphId=previous.id;this.camera=previous.camera;this.selection=previous.selection;
            this.initSelectedId=previous.init;this.enhSelectedId=previous.enh;this.world=outgoing;
            this.replaceWorkbench();this.syncFocusedTheme(false);return false;
          }
          // At this point the formal destination entry has committed. A later
          // paint problem is presentation-only; it must never cancel/replay the
          // successful first-discovery batch.
          try{
            const updated=buildSelectorGraphView(this.host.selectorContext(),this.graphId,this.currentParentRelation());
            const actual=updated.nodes.find(n=>n.nodeId===motion.to.nodeId);
            if(actual&&JSON.stringify(updated.nodes)!==JSON.stringify(latest.nodes)){
              this.applySelection({kind:actual.kind,entityId:actual.entityId,nodeId:actual.nodeId});
              const replacement=htmlToElement(renderSelectorGraphWorkspace(this.host.selectorContext(),updated,this.selection,'',updated.graphId,this.graphHistory.length>0));
              const newWorld=replacement.querySelector<SVGGElement>('[data-selector-graph-world]');
              if(newWorld){resolvedMarkup=replacement;incoming.replaceChildren(...newWorld.childNodes);this.applyCameraToWorld(incoming,camera,updated.graphId,false);}
              this.replaceWorkbench();this.syncFocusedTheme(false);
            }
          }catch(error){console.warn('星图已进入；首次发现已提交，将重新读取目标画面。',error);}
        }
        const nextViewport=resolvedMarkup.querySelector<SVGSVGElement>('[data-area-map-viewport]')!;
        for(const sel of ['defs','[data-map-layer="fixed"]','[data-area-map-empty]']){
          const fresh=nextViewport.querySelector(sel);if(fresh)viewport.querySelector(sel)?.replaceWith(fresh);
        }
        viewport.dataset.areaMapSession=nextViewport.dataset.areaMapSession;
        viewport.setAttribute('aria-label',graph.graphTitle);
        graphHost.dataset.selectorGraphId = graph.graphId;
        const toolbar = graphHost.querySelector('.selector-graph-toolbar');
        if (toolbar) this.host.popovers.dismissBeforeRootMutation(toolbar);
        toolbar?.remove();
        const nextToolbar = resolvedMarkup.querySelector('.selector-graph-toolbar');
        if (nextToolbar) graphHost.prepend(nextToolbar);
        return true;
      },
      finish: () => {
        if (this.transition !== transition) return;
        this.depthMotion.clear();
        this.transition = null;
        graphHost.inert = false;
        if (workbench) workbench.inert = false;
        workspace.removeAttribute('aria-busy');
        if (!viewport.isConnected || this.viewport !== viewport) return;
        this.refreshGraph();
        this.host.popovers.retainIfAnchored();
        // 顶栏可在动画中获得焦点；仅接回工作区内或被移除控件的焦点。
        if (document.activeElement === document.body || workspace.contains(document.activeElement)) {
          const focused = [...this.world!.querySelectorAll<SVGGElement>('[data-selector-node]')]
            .find(node => node.dataset.nodeId === (this.graphId === graph.graphId ? motion.to.nodeId : motion.from.nodeId));
          focused?.focus({ preventScroll: true });
        }
      },
    });
    this.transition = transition;
    transition.start();
  }

  /** 初次进入按真实图形范围取景，避免 Portal 星座或高程节点被 viewBox 边缘裁掉。 */
  private frameGraphCamera(graph: SelectorGraphView): CameraState {
    const points = graph.nodes.flatMap(node => {
      const p=node.preview,target=p?.nodes.find(n=>n.id===p.targetId)?.position;
      return [node.position,node.planePosition,...(p&&target?p.nodes.map(n=>({x:node.position.x+p.offset.x+(n.position.x-target.x)*p.scale,y:node.position.y+p.offset.y+(n.position.y-target.y)*p.scale})):[])];
    });
    points.push(...(graph.backdrop?.nodes.map(n=>n.position)??[]));
    if (points.length === 0) return { scale: 1, x: 0, y: 0 };
    const minX = Math.min(...points.map(point => point.x));
    const maxX = Math.max(...points.map(point => point.x));
    const minY = Math.min(...points.map(point => point.y));
    const maxY = Math.max(...points.map(point => point.y));
    const margin = 48;
    const scale = clamp(Math.min(1, (VIEW_WIDTH - margin * 2) / Math.max(1, maxX - minX), (VIEW_HEIGHT - margin * 2) / Math.max(1, maxY - minY)), ZOOM_MIN, 1);
    const offset = (min: number, max: number, size: number): number => {
      const low = margin - min * scale;
      const high = size - margin - max * scale;
      return low <= high ? clamp(0, low, high) : (low + high) / 2;
    };
    return { scale, x: offset(minX, maxX, VIEW_WIDTH), y: offset(minY, maxY, VIEW_HEIGHT) };
  }

  private bindGraphInteractions(): void {
    const viewport = this.viewport;
    const signal=this.mountedListeners?.signal;
    if (!viewport||!signal) return;

    // 节点点击 / 键盘激活（g[role=button]）只改变选中，不写游戏状态。
    viewport.addEventListener('click', event => {
      const target = event.target as Element | null;
      const node = target?.closest?.('[data-selector-node]');
      if (node) this.selectFromElement(node);
    },{signal});
    viewport.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const target = event.target as Element | null;
      const node = target?.closest?.('[data-selector-node]');
      if (!node) return;
      event.preventDefault();
      this.selectFromElement(node);
    },{signal});

    this.cameraInput=bindMapCameraInput(viewport,{key:()=>this.graphId,read:()=>this.camera,
      blocked:()=>!!this.transition||!!this.overviewInitId,
      allowStart:target=>!(target instanceof Element && target.closest('[data-selector-node]')),threshold:PAN_THRESHOLD,
      write:(c,reason)=>{if(reason==='drag'&&!this.reducedMotion())this.depthMotion.drag(this.camera,c);else this.depthMotion.clear();this.camera=c;this.applyCamera()},
      afterDrag:reason=>{if(this.transition||this.preserveDepthPose)return;if(reason==='release'&&!this.reducedMotion())this.depthMotion.settle(()=>this.applyCamera());else{this.depthMotion.clear();this.applyCamera();}},
      zoom:(c,p,d)=>zoomAt(c,p,clamp(c.scale*Math.exp(-d*.0012),ZOOM_MIN,ZOOM_MAX))});
    const slider = this.host.root.querySelector<HTMLInputElement>('[data-selector-zoom-slider]');
    slider?.addEventListener('input', () => {
      this.setZoom(Number(slider.value) / 100, VIEW_CENTER);
    },{signal});
    this.host.root.querySelector<HTMLButtonElement>('[data-selector-zoom-reset]')?.addEventListener('click', () => {
      if (this.transition || this.overviewInitId) return;
      this.depthMotion.clear();
      this.camera = this.depthReference.get(this.graphId)??{ scale: 1, x: 0, y: 0 };
      this.applyCamera();
    },{signal});
  }

  private selectFromElement(element: Element): void {
    const kind = element.getAttribute('data-selector-node-kind') as SelectorNodeKind | null;
    const entityId = nodeEntityId(element);
    if (!kind || !entityId || !this.mountedRoot?.contains(element)) return;
    this.select({ kind, entityId,nodeId:element.getAttribute('data-node-id')??undefined });
  }

  private setZoom(next: number, anchor = VIEW_CENTER): void {
    if (this.transition || this.overviewInitId) return;
    const scale = clamp(next, ZOOM_MIN, ZOOM_MAX);
    if (scale === this.camera.scale) return;
    this.depthMotion.clear();this.camera=zoomAt(this.camera,anchor,scale);
    this.applyCamera();
  }

  private releasePan(preservePose=false){
    this.preserveDepthPose=preservePose;
    this.cameraInput?.cancel();
    this.preserveDepthPose=false;
    if(!preservePose){this.depthMotion.clear();this.applyCamera();}
  }

  /** 世界层随相机缩放；节点自身按非线性倍率反缩放，低倍率仍保持可读。 */
  private applyCamera(): void {
    if (this.transition) return;
    const { scale } = this.camera;
    if (this.world) this.applyCameraToWorld(this.world, this.camera);
    const percent = String(Math.round(scale * 100));
    const readout = this.host.root.querySelector<HTMLElement>('[data-selector-zoom-readout]');
    if (readout) readout.textContent = `${percent}%`;
    const slider = this.host.root.querySelector<HTMLInputElement>('[data-selector-zoom-slider]');
    if (slider && slider.value !== percent) slider.value = percent;
  }

  private applyCameraToWorld(world: SVGGElement, camera: CameraState,graphId=this.graphId,useInertia=true): void {
    const { scale, x, y } = camera;
    world.setAttribute('transform', `translate(${x} ${y}) scale(${scale})`);
    const viewport=world.ownerSVGElement;
    if(viewport){viewport.dataset.cameraScale=String(scale);const grid=world.querySelector('[data-map-grid]');if(grid){
      const rect=viewport.getBoundingClientRect(),start=viewportPoint(viewport,rect.left,rect.top),end=viewportPoint(viewport,rect.right,rect.bottom);
      if(rect.width&&rect.height)for(const [key,v] of Object.entries({x:(start.x-x)/scale,y:(start.y-y)/scale,width:(end.x-start.x)/scale,height:(end.y-start.y)/scale}))grid.setAttribute(key,String(v));
    }}
    refreshMapEdgeInsets(world,scale);
    const nodeScale = selectorNodeRenderScale(scale);
    const counterScale = nodeScale / scale;
    world.querySelectorAll<SVGGElement>('[data-selector-node]').forEach(node => {
      const nodeX = node.getAttribute('data-node-x') ?? '0';
      const nodeY = node.getAttribute('data-node-y') ?? '0';
      const transform = `translate(${nodeX} ${nodeY}) scale(${node.dataset.mapCompensate==='true'?counterScale:1})`;
      node.setAttribute('transform', transform);
    });
    const rect=this.viewport?.getBoundingClientRect(),unit=rect?Math.min(rect.width/VIEW_WIDTH,rect.height/VIEW_HEIGHT)||1:1;
    applyAtlasDepth(world,camera,this.depthReference.get(graphId)??{x:0,y:0,scale:1},unit,this.reducedMotion(),useInertia?this.depthMotion.current:{x:0,y:0});
  }

  /** Paint the selected graph/overview using the one Next visual model. */
  repaintTheme(){this.syncFocusedTheme(false);}
  private syncFocusedTheme(_animate: boolean): void {
    const root=this.mountedRoot;
    if(!root?.isConnected)return;
    this.syncWorkspaceVisibility();
    const kind=this.overviewInitId?'init':this.currentKind,id=this.overviewInitId??(kind==='info'?undefined:this.selection?.entityId);
    const context=this.currentNextContext();
    this.nativePaint??=new NextSelectorPaint(root);
    this.nativePaint.paint(context,id,kind,(k,i)=>this.nextContext(k,i,false));
    this.host.publishNextTheme(context);
  }
}

function htmlToElement(html: string): HTMLElement {
  const template = document.createElement('template');
  template.innerHTML = html.trim();
  return template.content.firstElementChild as HTMLElement;
}
