import { bindRegisteredPage } from "../pages/mount-registry";
import { mountWorkspacePage } from "../workspace/page-mount-transaction";
import { gamePageRenderers } from "../workspace/game-page-renderers";
import { resolveAppRoute } from "../workspace/app-route";
import { NextGamePagePreparationError } from "../workspace/next-page-host";
import { isNextPlayPage, selectGamePage } from "../workspace/game-page-policy";
import { refreshEditorExplorerColumn } from "../workspace/editor-explorer-column";
import { renderAppShell } from "../components/shared/app-shell";
import { clearInjectedThemeVars } from "../controller/controller-theme";

import type { PanelState } from '../workspace/panel-state';
import type { UIContext } from '../runtime/context';
import type { NextPageHost,NextGamePageScope } from '../workspace/next-page-host';
import type { GamePageResolution,GamePageRenderer } from '../workspace/game-page-contracts';
import type { WorkspaceColumns } from '../workspace/workspace-columns';
import type { WorkspaceFrameSpec } from '../workspace/workspace-frame-contracts';
import type { ScrollManager } from '../interaction/scroll';
import type { UISurfaceRuntime } from '../update/ui-surface';
import type { PopoverManager } from '../interaction/popovers';
import type { ModalManager } from '../interaction/modal';
import type { ToastService } from '../components/shared/toast';
import type { EditorWorkspaceTheme } from '../workspace/editor-workspace-appearance';
import type { SelectorMountPlan,SelectorMountIdentity } from '../navigation/selector-contracts';
import type { NextPlayScene } from '../workspace/next-play-scene-contract';
import type { PageMountRegistry } from '../pages/mount-registry';
import type { NextPageRefresh } from '../workspace/game-page-contracts';
import type { EditorWorkbenchProjection } from '../workspace/editor-workbench';
type Part='left'|'center'|'right';
interface WorkspaceRenderPort {
  root:HTMLElement;panelState:PanelState;pageHost:NextPageHost;columns:WorkspaceColumns;columnFrames:Map<string,WorkspaceFrameSpec>;
  scroll:ScrollManager;surfaceRuntime:UISurfaceRuntime;popovers:PopoverManager;modal:ModalManager;toast:ToastService;
  reportProblem(source:string,error:unknown):void;
  started():boolean;destroyed():boolean;packInteractionBlocked():boolean;motionPending():boolean;
  nextGameOwner():string;sourceRoot():Element|null|undefined;cancelNavigation():boolean;abortServiceReturn():void;
  reconcileNavigation(workbenchCommit:boolean):void;beforeRebuild(workbenchCommit:boolean):void;
  projectNextNavigation(project:()=>void):boolean;
  createNextGamePageContext():UIContext;refreshMountedNextGamePage(ctx?:UIContext):boolean;
  createPanelUIContext(page:GamePageResolution,scope?:NextGamePageScope):UIContext;
  preparePageState(page:GamePageResolution,reason?:NextPageRefresh['reason']):void;
  setEditorThemeActive(value:boolean):void;handoffEditorTheme(keep:boolean):void;
  activeEditorTheme():EditorWorkspaceTheme|undefined;applyTheme():void;applyMountedNextPageTheme(context:UIContext):void;restoreThemeFloat():void;reflectGamePageMode():void;
  shouldRenderLobby():boolean;renderLobby():void;
  workbenchOpen():boolean;workbenchProjection(ctx:UIContext):EditorWorkbenchProjection|undefined;
  workbenchCleanup(error:unknown):void;publishWorkbenchChrome(chrome:EditorWorkbenchProjection['chrome']|undefined):void;
  packRevision():number|undefined;markPackRevision(revision:number|undefined):void;
  collectColumns(ctx:UIContext):void;countRender(workspace:boolean):void;
  bindActions():void;bindPageOwners():void;rememberMountedPageNavigation():void;
  refreshBeforePanels():boolean;refreshPartsOwner(panels:Part[]):boolean;
  reconcilePageState():void;refreshRetainedParts(panels:Part[]):boolean;refreshChat():void;
  streamLength():number;restorePageFocus():void;reconcileMounted(workspace?:boolean):void;
  beginSelectorMount(plan:SelectorMountPlan,root:HTMLElement):SelectorMountIdentity;releaseSelector():void;
  sceneForPage(page:GamePageResolution,owner:string):NextPlayScene;paintPortal(scope:NextGamePageScope,ctx:UIContext):void;pageMounts():PageMountRegistry;
}

/** Owns render preparation, retained projection, candidate mount and common post-mount handling. NextPageHost remains the single lifetime record. */
export class WorkspaceRenderHost{
  constructor(private readonly port:WorkspaceRenderPort){}
  private get pageHost(){return this.port.pageHost;}
  private get root(){return this.port.root;}
  private get panelState(){return this.port.panelState;}
  private get columns(){return this.port.columns;}
  private get columnFrames(){return this.port.columnFrames;}
  private get scroll(){return this.port.scroll;}
  private get surfaceRuntime(){return this.port.surfaceRuntime;}
  private get popovers(){return this.port.popovers;}
  private get modal(){return this.port.modal;}
  private get toast(){return this.port.toast;}
  /** Owners may consume a panel refresh; the common host checks the actual
   * renderer/identity and falls back to structural rendering only if needed. */
  refreshPanels(panels:Part[]):void{
    const p=this.port;
    if(p.destroyed()||!panels.length||p.refreshBeforePanels())return;
    p.reconcilePageState();
    if(p.started()){
      const desired=this.resolveGamePage(),next=desired.renderer==='next';
      if(next!==(this.pageHost.renderer==='next')||next&&!this.sameMountedNextPage(desired)){this.render();return;}
      if(p.refreshPartsOwner(panels))return;
      if(next&&desired.implementation.refresh){
        const hadChat=this.pageHost.scope?.root?.querySelector('[data-chat-owner]');
        if(p.refreshRetainedParts(panels)){
          if(panels.includes('center')&&hadChat?.isConnected&&this.pageHost.scope?.root?.querySelector('[data-chat-owner]'))p.refreshChat();
          return;
        }
        this.render();return;
      }
    }else if(p.refreshPartsOwner(panels))return;
    this.render();
  }

render(): void {
    try {
      if(this.port.destroyed()||this.port.packInteractionBlocked()||this.port.motionPending())return;
      const page=this.resolveGamePage();
      const cross=page.renderer==='next'&&(
        this.pageHost.page?.renderer==='next'&&!this.sameMountedNextPage(page)
        || !!this.pageHost.selector);
      if(cross&&this.port.projectNextNavigation(()=>this.render()))return;
      this.renderApp();
    }
    catch(error){
      const source=this.port.sourceRoot();
      if(this.port.cancelNavigation()){
        this.port.abortServiceReturn();
        this.surfaceRuntime.sync(this.panelState);
        if(source&&!this.root.contains(source)){
          this.pageHost.retire();
          try{this.renderApp();}catch(recovery){this.port.reportProblem('原页面恢复',recovery);this.toast.show('未能恢复原页面，请重新打开游戏。','error');}
        }else if(!this.surfaceRuntime.isCurrent(this.surfaceRuntime.current()))this.surfaceRuntime.markMounted();
        this.port.reportProblem('新页面打开',error);this.toast.show('暂时无法打开所选页面。','error');
        return;
      }
      this.port.reportProblem('页面显示',error);
      if(!(error instanceof NextGamePagePreparationError))throw error;
      this.toast.show('无法显示当前页面，请重新打开游戏。','error');
    }
  }

renderApp(workbenchCommit?: () => void, retainStoryExplorer = false, verifyWorkbenchSource?: () => void): void {
    if (this.port.destroyed() || this.port.packInteractionBlocked()) return;
    this.port.reconcileNavigation(Boolean(workbenchCommit));
    this.surfaceRuntime.sync(this.panelState);
    // The mounted independent page updates only settled facts and paint.
    const earlyPage=this.resolveGamePage();
    if(!workbenchCommit&&this.sameMountedNextPage(earlyPage)&&earlyPage.renderer==='next'&&earlyPage.implementation.refresh){
      const ctx=this.port.createNextGamePageContext();
      if(this.port.refreshMountedNextGamePage(ctx)){
        if(!isNextPlayPage(earlyPage)&&!this.pageHost.scope?.visual)this.port.applyMountedNextPageTheme(ctx);
        if(!this.pageHost.scope?.nativeScenePending&&!this.surfaceRuntime.isCurrent(this.surfaceRuntime.current()))this.surfaceRuntime.markMounted();
        return;
      }
    }
    this.port.countRender(Boolean(this.panelState.workspace));
    // 交互触发重建前处理 hover 弹层：锚点被重建移除才关闭；
    // body 级弹窗（如图鉴）内的锚点不受 #app 重建影响，浮层保留
    this.popovers.retainIfAnchored();
    // Authoring renders do not deliver or advance the player's story stream.
    this.port.beforeRebuild(Boolean(workbenchCommit));
    // DOM 重建前先捕获各面板滚动位置（条件变化触发的揭示刷新不得把列表拽回顶层）
    this.scroll.capturePanel(this.root);
    this.scroll.captureWorkspace(this.root);
    if (!workbenchCommit) this.popovers.dismissBeforeRootMutation();
    // 聊天流滚动状态单独按比例捕获（跨流恢复）
    this.scroll.captureChat(this.root);
    // 先同步运行时主题层再生成 DOM：层级优先级色胶囊等依赖运行时层状态的 UI
    // 若晚于 DOM 生成（applyTheme 内），会读到上一帧的层 → 换色后落后一拍
    const page=this.resolveGamePage();
    if(this.port.shouldRenderLobby()){this.columns.releaseWithin(this.root);this.port.renderLobby();this.port.reconcileMounted(false);return;}
    const editorNext=page.renderer==='editor';
    this.port.preparePageState(page);
    const nextScope=this.nextScopeFor(page);
    let context:UIContext;
    try{context=this.port.createPanelUIContext(page,nextScope);}
    catch(error){if(page.renderer==='next')this.failNextPagePreparation(error);throw error;}
    const previousFrames=new Map(this.columnFrames);
    this.port.collectColumns(context);
    const editorWorkbenchProjection=this.port.workbenchProjection(context);
    const explorerPackRevision=this.port.packRevision();
    mountWorkspacePage({
      root:this.root,context,page,frames:this.columnFrames,previousFrames,columns:this.columns,
      workbench:{
        open:this.port.workbenchOpen(),commit:workbenchCommit,verify:verifyWorkbenchSource,retainExplorer:retainStoryExplorer,
        reportCleanup:error=>this.port.workbenchCleanup(error),
        beforeCommit:()=>this.popovers.dismissBeforeRootMutation(),
        refreshExplorer:root=>refreshEditorExplorerColumn(root,false),
      },
      renderMarkup:()=>renderAppShell(context,this.panelState,this.port.activeEditorTheme(),editorWorkbenchProjection,page),
      failPreparation:error=>this.failNextPagePreparation(error),
      prepareMount:()=>this.preparePageMount(page.renderer,editorNext,nextScope),
      commitMount:root=>this.commitGamePageMount(page,editorNext,nextScope,root),
      recoverMount:error=>this.pageHost.recoverFailedMount(error,page,this.panelState,()=>{this.port.abortServiceReturn();return this.port.cancelNavigation();},
        ()=>this.renderApp()),
      publishWorkbenchChrome:()=>this.port.publishWorkbenchChrome(editorWorkbenchProjection?.chrome),
    });
    this.port.markPackRevision(explorerPackRevision);
    this.surfaceRuntime.markMounted();
    this.popovers.bind();
    this.port.bindActions();
    this.port.bindPageOwners();
    this.port.rememberMountedPageNavigation();
    this.scroll.restoreChat(this.root, {
      centerTab: this.panelState.centerTab,
      conversationVariantId: this.panelState.conversationVariantId,
      activeStreamLength: this.port.streamLength(),
    });
    // 贴底时观察流尺寸：最新条目里的图片异步加载撑开后自动再滚到底
    this.scroll.observeChatStream(this.root);
    this.scroll.restorePanel(this.root);
    this.scroll.restoreWorkspace(this.root);
    this.port.restorePageFocus();

    if(page.renderer==='next')this.port.applyMountedNextPageTheme(context);
    else this.port.applyTheme();
    // 主题浮窗跨 render 重建存活（开关 + 位置）
    this.port.restoreThemeFloat();
    // 同步揭示指纹，避免下一次事件重复重建
    this.port.reconcileMounted();
  }

resolveGamePage():GamePageResolution{
    const route=resolveAppRoute(this.panelState);
    if(!this.port.started()&&route.kind==='game')return {renderer:'lobby',route};
    return selectGamePage(route,gamePageRenderers,this.panelState);
  }

sameMountedNextPage(page:GamePageResolution):boolean {
    if(page.renderer!=='next')return false;
    return this.pageHost.matches(page,this.port.nextGameOwner(),this.root);
  }

private nextScopeFor(page:GamePageResolution):NextGamePageScope|undefined{
    if(page.renderer!=='next')return;
    return this.pageHost.forPage(page,this.port.nextGameOwner(),this.root);
  }

commitSelectorMount(plan:SelectorMountPlan,root:HTMLElement,bind:()=>void):void{
    this.port.setEditorThemeActive(false);
    const identity=this.port.beginSelectorMount(plan,root);
    this.pageHost.mountSelector(identity,root,()=>this.port.releaseSelector(),bind);
    this.port.rememberMountedPageNavigation();
    this.port.reflectGamePageMode();
  }

preparePageMount(renderer:GamePageRenderer,editorNext=false,nextScope?:NextGamePageScope):void{
    this.pageHost.prepareWorkspaceMount(this.root,renderer,nextScope,{
      handoffEditorTheme:()=>{this.port.handoffEditorTheme(editorNext);},
      closeModal:()=>this.modal.closeForNavigation(),
      clearEditorPaint:doc=>{
        clearInjectedThemeVars(doc.documentElement.style);
        doc.documentElement.removeAttribute('data-theme-next');
        doc.getElementById('ui-background-layer')?.remove();
      },
    });
  }

private commitGamePageMount(page:GamePageResolution,editorNext=false,nextScope?:NextGamePageScope,nextRoot?:HTMLElement):void{
    this.port.setEditorThemeActive(editorNext);
    this.pageHost.commitWorkspaceMount(page,nextScope,nextRoot,{
      currentOwner:()=>this.port.nextGameOwner(),
      useChatOwner:owner=>this.scroll.useChatOwner(owner),
      sceneFor:(page,owner)=>this.port.sceneForPage(page,owner),
      paintPortal:(scope,ctx)=>this.port.paintPortal(scope,ctx),
      modalOpen:()=>this.modal.isOpen(),
      alive:()=>!this.port.destroyed(),
      currentPage:()=>this.sameMountedNextPage(this.resolveGamePage()),
      bindPage:(scope,root,page,own)=>{
        bindRegisteredPage(page.implementation,this.port.pageMounts(),scope,root,own);
      },
    });
    this.port.reflectGamePageMode();
  }

private failNextPagePreparation(error:unknown):never{
    return this.pageHost.failPreparation(error,this.panelState,()=>{this.port.abortServiceReturn();return this.port.cancelNavigation();},()=>{
      this.surfaceRuntime.sync(this.panelState);if(!this.surfaceRuntime.isCurrent(this.surfaceRuntime.current()))this.surfaceRuntime.markMounted();
    });
  }
}
