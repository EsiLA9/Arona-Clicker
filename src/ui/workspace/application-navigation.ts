import {NavigationCommit} from './navigation-commit';
import {captureWorkspaceLocation,currentWorkspaceRoute,enterNavigation,replaceNavigation,restoreClosedWorkspace,type NextReturnSource} from './workspace-navigation';
import {createWorkspaceNavigation,routeFromLegacyState,type WorkspaceRoute} from './workspace-router';
import {restoreEditorReturn,type EditorReturnActions} from './editor-return';
import type {EditorWorkbench} from './editor-workbench';
import type {PanelState} from './panel-state';
import type {WorkspaceReturnContext,WorkspaceState} from './workspace-state';
import type {SelectorNodeKind,SelectorMountIdentity} from '../navigation/selector-contracts';
import type {UISurfaceRuntime} from '../update/ui-surface';
import type {ResolvedTheme} from '../../engine/core/theme-runtime';
import type {GamePagePreference} from './game-page-contracts';
import type {SystemNavigation} from '../pages/system-navigation';
interface ApplicationNavigationPort{
  state:PanelState; root():HTMLElement;owner():string;surface:Pick<UISurfaceRuntime,'checkpoint'|'restore'>;
  selector():SelectorMountIdentity|undefined; selectorTheme():ResolvedTheme|undefined;
  theme():ResolvedTheme|undefined; setTheme(theme:ResolvedTheme|undefined):void;nextTheme():boolean;renderer():GamePagePreference|undefined;
  editor:{session():EditorWorkbench['session'];captureScroll():void;stage():void;cancel():void;commit():void;report(error:unknown):void;mayLeave():boolean;end(restore?:boolean,returnHandled?:boolean):void;returnActions():EditorReturnActions};
  gacha:{returnSource():NextReturnSource|undefined;restoreSource(source:NextReturnSource|undefined):void;clearReturn():void;clearVisit():void};
  system:Pick<SystemNavigation,'clear'|'abort'>;
  area:{stageClose():undefined|(()=>void)};gameplay:{stageRelease():void};story:{stageCompletedReplay():void};
  departure:{mayClose(workspace:WorkspaceState):boolean;stageClose(workspace:WorkspaceState,after:(action:()=>void)=>void):void};
  popTheme(id:string):void;activateStory(owner:string|null):void;
  currentArea():string|null|undefined;refreshTheme():void;render():void;report(message:string,kind:'error'):void;
}
/** Owns the single navigation attempt including recovery and accepted source.
 * Page-specific departure effects are supplied by the owners. */
export class ApplicationNavigation {
  constructor(private readonly port:ApplicationNavigationPort){}
  private readonly navigationCommit=new NavigationCommit<{
    editor:boolean;restore:boolean;theme:ResolvedTheme|undefined;
    sourceRoot:Element|null;surface:ReturnType<UISurfaceRuntime['checkpoint']>;
    sourceSelector?:SelectorMountIdentity;gachaReturn:NextReturnSource|undefined;
  }>();

  get pendingNavigation(){return this.navigationCommit.pending;}

  committedWorkspaceRoute():WorkspaceRoute{
    if(this.pendingNavigation&&this.pendingNavigation.owner!==this.port.owner())return currentWorkspaceRoute(this.port.state);
    return this.navigationCommit.current(this.port.state);
  }

  stageNavigation(restoreEditor=false): void {
    if(this.pendingNavigation&&this.pendingNavigation.owner!==this.port.owner())this.discardObsoleteNavigation();
    if(this.pendingNavigation)return;
    const session=this.port.editor.session();
    const pending=this.navigationCommit.begin(this.port.state,this.port.owner(),{
      editor:!!session,restore:restoreEditor,theme:this.port.theme(),sourceRoot:this.port.root().firstElementChild,surface:this.port.surface.checkpoint(),sourceSelector:this.port.selector(),gachaReturn:this.port.gacha.returnSource(),
    });
    if(!session)return;
    this.port.editor.captureScroll();
    this.port.editor.stage();
    if(restoreEditor)restoreEditorReturn({...this.port.editor.returnActions(),popTheme:id=>pending.after.push(()=>this.port.popTheme(id))},session.returnTo);
  }

  discardObsoleteNavigation(): void {
    const pending=this.pendingNavigation;
    if(!pending)return;
    if(pending.owner!==this.port.owner()){
      // The adopted game is authoritative. Never recover the previous instance's UI.
      this.navigationCommit.take();
      if(pending.details.editor){
        this.port.editor.commit();
        this.port.editor.end();
      }
      this.port.system.abort();
      return;
    }
    this.cancelNavigation();
    this.port.system.abort();
  }

  afterNavigationMount(action:()=>void): void {
    const pending=this.pendingNavigation;
    if(pending)pending.after.push(action);
    else action();
  }

  undoOnNavigationFailure(action:()=>void): void {
    this.pendingNavigation?.undo.push(action);
  }

  cancelNavigation(): boolean {
    const pending=this.navigationCommit.cancel(this.port.state);
    if(!pending)return false;
    this.port.setTheme(pending.details.theme);
    this.port.gacha.restoreSource(pending.details.gachaReturn);
    if(pending.details.sourceRoot&&this.port.root().contains(pending.details.sourceRoot))this.port.surface.restore(pending.details.surface);
    if(pending.details.editor)this.port.editor.cancel();
    for(const undo of pending.undo.reverse())try{undo();}catch(error){this.port.editor.report(error);}
    return true;
  }

  commitNavigation(): void {
    const pending=this.pendingNavigation;
    if(!pending)return;
    if(pending.owner!==this.port.owner()){this.discardObsoleteNavigation();return;}
    this.navigationCommit.take();
    if(pending.details.editor){
      this.port.editor.commit();
      this.port.editor.end(false,pending.details.restore);
    }
    for(const action of pending.after)try{action();}catch(error){this.port.report('页面已打开，但通知或收尾发生错误：'+String(error),'error');}
  }

  setWorkspaceRouteMirror(route: WorkspaceRoute): void {
    this.port.state.service = route.kind === 'service' ? route.page : 'game';
    if (route.kind !== 'service') this.port.setTheme(undefined);
  }

  navigateToService(service: NonNullable<PanelState['service']>, activateStorySpace = true): boolean {
    this.supersedePendingNavigation();
    if (!this.port.editor.mayLeave()) return false;
    return this.prepareService(service,activateStorySpace);
  }

  /** A player-requested replacement, unlike a Story redirect or a temporary
   * Next overlay, must pass the source's explicit close decision. */
  leaveWorkspaceForService(service:NonNullable<PanelState['service']>):boolean {
    this.supersedePendingNavigation();
    if(!this.port.editor.mayLeave()||!this.stageWorkspaceDeparture())return false;
    return this.prepareService(service,true);
  }

  private prepareService(service:NonNullable<PanelState['service']>,activateStorySpace:boolean):boolean {
    this.stageNavigation();
    this.afterNavigationMount(()=>{this.port.system.clear();this.port.gacha.clearReturn();});
    this.port.gacha.clearVisit();
    if(this.port.state.areaMapSession){const release=this.port.area.stageClose();if(release)this.afterNavigationMount(release);}
    this.port.gameplay.stageRelease();
    const route = routeFromLegacyState({ service, workspace: null });
    this.port.state.workspace = undefined;
    this.port.story.stageCompletedReplay();
    if (service === 'game') this.port.setTheme(undefined);
    else if (!this.port.nextTheme() && this.port.selector()) this.port.setTheme(this.port.selectorTheme());
    this.port.state.nextAreaSpotId=undefined;
    this.port.state.nextAreaEnhancementId=undefined;
    this.port.state.service = service;
    this.port.state.workspaceNavigation = createWorkspaceNavigation(route);
    if(this.pendingNavigation)this.pendingNavigation.target=route;
    if (service === 'game' && activateStorySpace) {const owner=this.port.state.conversationVariantId;this.afterNavigationMount(()=>this.port.activateStory(owner));}
    return true;
  }

  enterWorkspaceRoute(route: WorkspaceRoute): boolean {
    this.supersedePendingNavigation();
    if (!this.permitWorkspaceRoute(route)) return false;
    this.applyWorkspaceRoute(route, false);
    if(this.pendingNavigation)this.pendingNavigation.target=route;
    return true;
  }

  supersedePendingNavigation(): void {
    if(this.pendingNavigation?.target)this.discardObsoleteNavigation();
  }

  sealNavigation():void{
    this.navigationCommit.seal(this.port.state);
  }

  permitWorkspaceRoute(route: WorkspaceRoute): boolean {
    if(this.pendingNavigation&&this.pendingNavigation.owner!==this.port.owner())this.discardObsoleteNavigation();
    return route.kind === 'story-editor' || route.kind === 'world-editor' || this.port.editor.mayLeave();
  }

  applyWorkspaceRoute(route: WorkspaceRoute, replace: boolean): void {
    if (route.kind !== 'story-editor' && route.kind !== 'world-editor') this.stageNavigation();
    if (replace) {
      if (route.kind !== 'area-map' && this.port.state.areaMapSession) {const release=this.port.area.stageClose();if(release)this.afterNavigationMount(release);}
      replaceNavigation(this.port.state,route);
      this.setWorkspaceRouteMirror(route);
    } else {
      this.releaseWorkspaceForRoute(route, this.port.state.workspaceNavigation?.current);
      this.installWorkspaceRoute(route);
    }
  }

  releaseWorkspaceForRoute(route: WorkspaceRoute, previousRoute?: WorkspaceRoute): void {
    if (route.kind !== 'area-map' && this.port.state.areaMapSession) {const release=this.port.area.stageClose();if(release)this.afterNavigationMount(release);}
    if ((previousRoute?.kind === 'map-entry' || previousRoute?.kind === 'map')
      && route.kind !== 'map-entry' && route.kind !== 'map') this.port.state.mapEntrySource = undefined;
    // 离开 Map 路由即丢弃该 Run 的 UI 临时流；重新进入只重建有权威来源的内容。
    if(route.kind!=='map')this.port.gameplay.stageRelease();
  }

  installWorkspaceRoute(route: WorkspaceRoute): void {
    enterNavigation(this.port.state,route);
    this.setWorkspaceRouteMirror(route);
  }

  replaceWorkspaceRoute(route: WorkspaceRoute): boolean {
    this.supersedePendingNavigation();
    if (!this.permitWorkspaceRoute(route)) return false;
    this.applyWorkspaceRoute(route, true);
    if(this.pendingNavigation)this.pendingNavigation.target=route;
    return true;
  }

  /** Restore the return position in the candidate only. No intermediate mount,
   * activation or history entry. A replay cancellation is not permission to leave. */
  stageWorkspaceDeparture(): boolean {
    const workspace=this.port.state.workspace;
    if(!workspace)return true;
    if(!this.port.departure.mayClose(workspace))return false;
    this.stageNavigation();
    this.port.departure.stageClose(workspace,action=>this.afterNavigationMount(action));
    restoreClosedWorkspace(this.port.state,workspace,this.port.currentArea());
    return true;
  }

  disposeWorkspace(): void {
    if(!this.port.state.workspace||!this.stageWorkspaceDeparture())return;
    const targetRoute=currentWorkspaceRoute(this.port.state);
    this.setTarget(targetRoute);
    if (targetRoute.kind === 'game' || targetRoute.kind === 'contacts' || targetRoute.kind==='area') {const owner=this.port.state.conversationVariantId;this.afterNavigationMount(()=>this.port.activateStory(owner));}
    if(this.port.renderer()!=='next')this.port.refreshTheme();
    this.port.render();
  }

  createWorkspaceReturnContext(): WorkspaceReturnContext {
    const current = this.port.state.workspace;
    if (current?.type === 'contacts'||currentWorkspaceRoute(this.port.state).kind==='area') return captureWorkspaceLocation(this.port.state);
    if (current?.type === 'story') {
      return {
        route: { kind: 'story', sessionId: current.conversationOwner ?? undefined },
        leftTab: 'area',
        centerTab: 'chat',
        rightTab: 'spot',
        selectedVariantId: this.port.state.selectedVariantId,
        conversationVariantId: current.conversationOwner,
      };
    }
    return {
      route: { kind: 'game' },
      leftTab: this.port.state.leftTab,
      centerTab: this.port.state.centerTab,
      rightTab: this.port.state.rightTab,
      selectedVariantId: this.port.state.selectedVariantId,
      conversationVariantId: this.port.state.conversationVariantId,
    };
  }
  setTarget(route:WorkspaceRoute):void{if(this.pendingNavigation)this.pendingNavigation.target=route;}
  setSelectorTarget(kind:SelectorNodeKind):void{if(this.pendingNavigation)this.pendingNavigation.selectorTarget=kind;}
  abandonForSessionReset():void{const pending=this.navigationCommit.take();if(pending?.details.editor)this.port.editor.commit();}
  verify(owner:string,route:WorkspaceRoute|undefined,selector:SelectorMountIdentity|undefined):void{this.navigationCommit.verify(owner,route,selector);}

}
