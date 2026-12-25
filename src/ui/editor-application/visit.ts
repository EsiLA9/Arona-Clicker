import {captureEditorReturn,discardEditorReturn,restoreEditorReturn} from '../workspace/editor-return';
import {captureWorkspaceLocation} from '../workspace/workspace-navigation';
import {replaceWorkspaceNavigation} from '../workspace/workspace-router';
import {EditorWorkspaceTheme} from '../workspace/editor-workspace-appearance';
import {editorLayout} from '../workspace/editor-workspace';
import {releaseUiResources} from '../controller/ui-session-lifetime';
import {openAuthorAdoption} from '../controller/controller-author-adoption';
import {hasDatapackWorkspaceChanges} from '../workspace/datapack-workspace-state';
import {packWorkNeedsApply} from '../workspace/pack-work-state';
import type {EditorApplication} from './application';
import type {EditorWorkbench} from '../workspace/editor-workbench';
import type {PanelState} from '../workspace/panel-state';
import type {ApplicationNavigation} from '../workspace/application-navigation';
import type {GameCommands} from '../../arona-clicker/contracts/index';
import type {RuntimeUiReadModel} from '../../arona-clicker/contracts/runtime/ui-read-model';
import type {createRuntimeUiHost} from '../../arona-clicker/runtime/runtime-ui-host';
import type {PackConfigurationSession} from '../../arona-clicker/services/runtime/pack-configuration-session';
import type {ModalManager} from '../interaction/modal';
import type {ToastService} from '../components/shared/toast';
import type {ResolvedTheme} from '../../engine/core/theme-runtime';
import type {WorkbenchContentRuntime} from '../workspace/pack-working-files';
import type {SurfaceStyleLoader} from '../utilities/surface-styles';
import type {AppearanceRuntime} from '../workspace/appearance-runtime';
interface EditorVisitPort {
  state:PanelState;root:HTMLElement;game:RuntimeUiReadModel;host:Pick<ReturnType<typeof createRuntimeUiHost>,'packs'|'author'|'adoption'>;
  commands:Pick<GameCommands,'acquireWorkspaceAuthoring'|'popEphemeralTheme'>;packConfiguration:PackConfigurationSession;modal:ModalManager;toast:ToastService;
  editor:Pick<EditorApplication,'workbench'|'storyEditor'|'editorNavigation'|'editorView'|'authorSources'|'releaseSources'|'hasUnsubmittedAuthorInput'|'packHasLocalInput'>;
  navigation:Pick<ApplicationNavigation,'stageNavigation'|'installWorkspaceRoute'|'navigateToService'|'enterWorkspaceRoute'>;
  owner():string;theme():ResolvedTheme|undefined;setTheme(theme:ResolvedTheme|undefined):void;nextTheme():boolean;
  entryTheme():ReturnType<AppearanceRuntime['themeSession']['readScene']>;editorEntryTheme():ResolvedTheme;
  loadSurfaceStyles?:SurfaceStyleLoader;alive():boolean;packInteractionBlocked():boolean;authorRuntime():WorkbenchContentRuntime|undefined;
  reconcileSources():void;render():void;stopStarted():void;resetProjection():void;clearInitSelection():void;
}
/** A visit owns authoring lease and the actual decision to enter or leave the
 * editor. The browser page shell has no save/return dialog logic. */
export class EditorVisit {
  constructor(private readonly port:EditorVisitPort){}
  private authorAdoptionActions():import('../controller/controller-author-adoption').AuthorAdoptionActions {
    const packs=this.port.host.packs,configuration=this.port.packConfiguration,working=this.port.host.author?.workingCopies;
    return {
      adoption:this.port.host.adoption,packs:{readPackWorkStates:packs.readPackWorkStates,getPackCatalog:packs.getPackCatalog,
        getRunningPackRevision:packs.getRunningPackRevision,getRunningPackSources:packs.getRunningPackSources,getPackConfiguration:packs.getPackConfiguration},
      configuration:{read:()=>configuration.read(),begin:(...args)=>configuration.begin(...args),finish:(...args)=>configuration.finish(...args),apply:(...args)=>configuration.apply(...args)},
      working:working?{get:id=>working.get(id)}:undefined,choices:()=>this.port.host.author?.getAuthorContentSession?.()?.selections()??[],
      modal:{open:options=>this.port.modal.open(options),close:()=>this.port.modal.close()},toast:{show:(...args)=>this.port.toast.show(...args),showProgress:text=>this.port.toast.showProgress(text)},
      blocked:()=>this.port.packInteractionBlocked(),hasUnsubmittedAuthorInput:()=>this.port.editor.hasUnsubmittedAuthorInput(),lockWorkspaceAdoption:()=>this.lockWorkspaceAdoption(),
      reconcileAndRender:()=>{this.port.reconcileSources();this.port.render();},packHasLocalInput:id=>this.port.editor.packHasLocalInput(id),
      editorOpen:()=>this.port.editor.workbench.isOpen,openWorkspaceAdoption:back=>this.openWorkspaceAdoption(back),
    };
  }

  editorReturnActions():import('../workspace/editor-return').EditorReturnActions {
    return {
      state:this.port.state,location:()=>captureWorkspaceLocation(this.port.state),activeInit:()=>this.port.game.state.activeInit,owner:()=>this.port.owner(),
      currentTheme:()=>this.port.theme(),setTheme:theme=>{this.port.setTheme(theme);},
      owned:id=>this.port.game.rosterSystem.isOwned(this.port.game.state,id),areaAvailable:id=>this.port.game.world.areas.has(id),
      activeMap:id=>this.port.game.mapRun.getSnapshot()?.runId===id,mapEntryAvailable:id=>this.port.game.mapRun.getEntryView(id).reason!=='map-not-found',
      activeOperation:id=>Boolean(this.port.game.operationEntry.getView(id)),popTheme:id=>{this.port.commands.popEphemeralTheme(id);},
    };
  }

  enterEditorRoute(kind: 'story-editor' | 'world-editor', leavePrepared = false, deferCleanup = false): boolean {
    if (!this.port.alive()) return false;
    const route = { kind };
    // Resource/provider routes may enter Story from a cold World or entity tab.
    // Loading stylesheet bytes does not own navigation or re-open a released view.
    if (kind === 'story-editor') {
      const load = this.port.loadSurfaceStyles?.('story');
      if (load) void load.catch(() => {
        if (this.port.alive() && this.port.state.workspaceNavigation?.current.kind === kind) {
          this.port.toast.show('Story 样式加载失败；重新打开此工具可重试。', 'error');
        }
      });
    }
    if (this.port.editor.workbench.session) {
      if (!leavePrepared && !this.port.editor.storyEditor.beforeLeave()) return false;
      if (!deferCleanup) this.finishEditorRouteChange();
      const navigation = this.port.state.workspaceNavigation!;
      this.port.state.workspaceNavigation = replaceWorkspaceNavigation(navigation, route);
    } else {
      const returnTo = captureEditorReturn(this.editorReturnActions());
      const entryTheme = this.port.entryTheme();
      const theme = new EditorWorkspaceTheme(this.port.game, () => this.port.editorEntryTheme(),
        () => this.port.toast.show('编辑器主题加载失败，已切换到默认主题', 'error'),
        entryTheme.definition, () => this.port.nextTheme(), entryTheme.override);
      if (deferCleanup) this.port.navigation.installWorkspaceRoute(route);
      else this.port.navigation.enterWorkspaceRoute(route);
      if (!this.port.editor.workbench.enter({ theme, returnTo })) return false;
      if (!deferCleanup) {
        this.ensureWorkbenchAuthoring();
        editorLayout.rememberSurface(true);
      }
    }
    this.port.state.workspace = undefined;
    return true;
  }

  finishEditorRouteChange(): void {
    this.port.modal.close();
    this.port.editor.workbench.session?.theme.preview(null);
  }

  endEditorSession(restore = false, returnHandled = false): void {
    this.port.editor.workbench.endSession({
      destroying: !this.port.alive(),
      beforeLeave: () => {
        this.port.editor.editorNavigation.clearHistory();
        releaseUiResources([() => this.finishWorkbenchExit?.(), () => this.port.modal.close(), () => this.port.editor.editorView.captureActiveWorkbenchScroll()]);
      },
      releaseSources: () => this.releaseWorkbenchSources(),
      returnTo: session => {if(!returnHandled){ if(restore)restoreEditorReturn(this.editorReturnActions(), session.returnTo); else discardEditorReturn(this.editorReturnActions(), session.returnTo); }},
      releaseLease: () => this.releaseWorkbenchAuthoring(),
      report: error => this.port.editor.editorView.reportWorkbenchCleanup(error),
    });
  }

  private releaseAuthoringLease?: () => void;

  private finishWorkbenchExit?: () => void;

  private applyingWorkbenchExit = false;

  private checkingWorkbenchReturn?: EditorWorkbench['session'];

  releaseWorkbenchSources(): void {
    this.port.editor?.releaseSources();
  }

  ensureWorkbenchAuthoring(): void {
    if (this.releaseAuthoringLease) return;
    this.releaseAuthoringLease = this.port.commands.acquireWorkspaceAuthoring();
    this.port.editor.authorSources.prepareAuthoringSources();
  }

  releaseWorkbenchAuthoring(): void {
    const release = this.releaseAuthoringLease;
    this.releaseAuthoringLease = undefined;
    release?.();
  }

  private finishAuthoringNavigation(newTest: boolean): void {
    if (!this.port.alive() || this.port.packInteractionBlocked()) return;
    if (this.port.editor.workbench.isOpen) {
      if (!this.port.editor.workbench.leaveForNavigation()) return;
      this.port.navigation.stageNavigation(!newTest);
    }
    if (newTest) {
      this.port.stopStarted();
      this.port.navigation.navigateToService('game', false);
      this.port.resetProjection();
      this.port.clearInitSelection();
    }
    this.port.render();
  }

  openWorkspaceAdoption(returnOnSuccess = false, triggerCurrent: () => boolean = () => true): void {
    if (!this.port.alive() || this.port.editor.workbench.transitionInProgress || this.applyingWorkbenchExit || this.port.packInteractionBlocked()) return;
    const session = this.port.editor.workbench.session;
    const service = this.port.state.service;
    const current = () => this.port.alive() && this.port.editor.workbench.session === session
      && (Boolean(session) || this.port.state.service === service);
    openAuthorAdoption(this.authorAdoptionActions(), { current, confirmCurrent: () => current() && triggerCurrent(),
      finish: newTest => this.finishAuthoringNavigation(newTest), returnOnSuccess });
  }

  lockWorkspaceAdoption(): (() => void) | undefined {
    if (!this.port.alive() || this.port.editor.workbench.transitionInProgress || this.applyingWorkbenchExit || this.port.packInteractionBlocked()) return;
    this.applyingWorkbenchExit = true;
    this.port.modal.close();
    const wasInert = this.port.root.inert;
    this.port.root.inert = true;
    const release = () => {
      if (this.finishWorkbenchExit !== release) return;
      this.finishWorkbenchExit = undefined;
      this.applyingWorkbenchExit = false;
      this.port.root.inert = wasInert || this.port.packInteractionBlocked();
    };
    this.finishWorkbenchExit = release;
    return release;
  }

  closeEditorWorkspace(): void {
    const session = this.port.editor.workbench.session;
    if (!this.port.alive() || !session || this.port.editor.workbench.transitionInProgress || this.applyingWorkbenchExit
      || this.checkingWorkbenchReturn === session) return;
    if (this.port.packInteractionBlocked()) {
      this.port.toast.show('当前窗口不能继续这份运行版本。请保留输入并重新打开正式游戏。', 'error');
      return;
    }
    const current = () => this.port.alive() && this.port.editor.workbench.session === session && !this.applyingWorkbenchExit;
    const author = this.port.authorRuntime();
    const selection = this.port.packConfiguration.read();
    const formal = this.port.host.packs.getPackConfiguration?.();
    if (selection?.busy) return;
    const pending = () => {
      const latest = this.port.packConfiguration.read();
      return { saves: Boolean(author?.workingCopies.hasUnsavedWork), local: this.port.editor.hasUnsubmittedAuthorInput(),
        pendingSelection: Boolean(latest && hasDatapackWorkspaceChanges(latest, this.port.host.packs.getPackConfiguration?.())) };
    };
    const decide = (pendingFiles: boolean, couldNotRead = false) => {
      if (!current()) return;
      const { saves, local, pendingSelection } = pending();
      if (!saves && !local && !pendingSelection && !pendingFiles && !couldNotRead) {
        this.finishAuthoringNavigation(false);
        return;
      }
      this.port.modal.open({
        title: '返回游戏？',
        appearance: 'editor',
        body: '<p>直接返回不会保存文件，也不会把新的数据包设置用到游戏里。</p>'
          + (local || saves ? '<p>未保存输入留在本页面，可以回来继续编辑；刷新可能丢失。</p>' : '')
          + (pendingFiles ? '<p>有文件已保存，游戏还没用上。</p>' : '')
          + (pendingSelection ? '<p>你调整的数据包名单和顺序也会留在本页。</p>' : '')
          + (couldNotRead ? '<p>暂时读不到已保存的文件。可以直接回游戏，不会应用更改。</p>' : ''),
        footer: '<button type="button" class="modal-close">继续编辑</button>'
          + '<button type="button" class="primary-button" data-modal-action="return-current-workspace">不应用，返回游戏</button>'
          + (this.port.host.adoption ? '<button type="button" class="mini-action" data-modal-action="review-and-return-workspace">查看并应用…</button>' : ''),
        onAction: action => {
          if (!current()) return;
          if (action === 'return-current-workspace') this.finishAuthoringNavigation(false);
          else if (action === 'review-and-return-workspace') this.openWorkspaceAdoption(true);
        },
      });
    };
    const enabled = selection?.draftEnabledIds ?? formal?.enabledIds ?? [];
    const files = enabled.filter(id => author?.hasStoredAuthorFilePack(id));
    const read = this.port.host.packs.readPackWorkStates;
    const { saves, local, pendingSelection } = pending();
    if (saves || local || pendingSelection || !files.length || !read) {
      decide(false);
      return;
    }
    this.checkingWorkbenchReturn = session;
    void read(files).then(states => decide(states.some(packWorkNeedsApply)), () => decide(false, true)).finally(() => {
      if (this.checkingWorkbenchReturn === session) this.checkingWorkbenchReturn = undefined;
    });
  }
}
