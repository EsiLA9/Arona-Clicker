import {hasUnconfirmedAuthorInput} from '../interaction/modal';
import type { WorkbenchLocation } from "./location";
import type { EditorBrowseInstanceState } from "../workspace/editor-browse-instances";
import type { EditorWorkspaceView } from "../workspace/editor-workspace";
import { editorExplorerScroll, refreshEditorExplorerColumn } from "../workspace/editor-explorer-column";
import { EditorLocationHistory, restoreEditorLocationExplorer, type EditorLocation } from "../workspace/editor-location-history";
import { confirmAuthorWorkbenchClose } from "../workspace/author-workbench-close";
import { runtimePackId,currentBrowsePack,browseSourceChanged,editorPackSources } from "../workspace/runtime-pack-source";
import { cachedWorkingProject } from "../../data-services/datapack/working-copy";
import { worldBrowseProviderKey } from "../runtime-editor/world-browser-provider";
import { applyEditorWorkspaceWidths, editorLayout, editorWorkspaceEdges, editorWorkspaceFoldedEdges, setEditorWorkspaceFolded, setEditorWorkspaceView } from "../workspace/editor-workspace";
import { type EditorResourceOpenRequest } from "../workspace/editor-resource-request";
import type { BrowseInstance, BrowseInstanceId } from "../workspace/browse-instance-manager";
import { workspaceColumns } from "../components/shared/workspace-frame";
import { captureFocusWithin, restoreFocusWithin } from "../interaction/focus";
import { isInstanceSequence, type EditorExplorerType, type EditorWorkbenchPlacement, type WorkbenchPreparation } from "../workspace/editor-workbench";
import type { createRuntimeUiHost } from '../../arona-clicker/runtime/runtime-ui-host';
import type { WorkbenchContentRuntime } from '../workspace/pack-working-files';
import type { EditorWorkbench } from '../workspace/editor-workbench';
import type { WorkspaceColumnSpec, WorkspaceFrameSpec } from '../workspace/workspace-frame-contracts';
import type { WorkspaceColumns } from '../workspace/workspace-columns';
import type { StoryEditorController } from '../story-editor/controller';
import type { UIContext } from '../runtime/context';
import type { ModalManager } from '../interaction/modal';
import type { ToastService } from '../components/shared/toast';
import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import type { WorkspaceRoute } from '../workspace/workspace-router';
import type { WorkbenchAuthorSources } from './author-sources';
import type { EditorWorkbenchView } from './workbench-view';

interface EditorNavigationPort {
  root:HTMLElement;
  workbench:EditorWorkbench;
  browseInstances:EditorWorkbench['browseInstances'];
  storyEditor:StoryEditorController;
  columns:WorkspaceColumns;
  columnFrames:Map<string,WorkspaceFrameSpec>;
  editorView:EditorWorkbenchView;
  authorSources:WorkbenchAuthorSources;
  toast:Pick<ToastService,'show'>;
  modal:ModalManager;
  readonly workbenchContentRuntime:WorkbenchContentRuntime|undefined;
  alive():boolean;
  packs():ReturnType<typeof createRuntimeUiHost>['packs'];
  currentRoute():WorkspaceRoute|undefined;
  captureOuterChange():{commit(entering:boolean):void;restore():void};
  createPanelUIContext():UIContext;
  packInteractionBlocked():boolean;
  enterEditorRoute(kind:'story-editor'|'world-editor',prepared?:boolean,deferred?:boolean):boolean;
  renderApp(commit:()=>void,retainExplorer:boolean,verify:()=>void):void;
  authoringProjectIndex():AuthoringProjectIndex|undefined;
  activeDatapackTarget(ctx:UIContext):{resourceKey:string;sourceKey:string}|undefined;
  resolveAuthorExplorerRequest(request:EditorResourceOpenRequest):EditorResourceOpenRequest|undefined;
}

/** Owns local tool/document transitions, delayed intent and location history. Outer game changes are captured as the small entry receipt. */
export class EditorNavigation {
  constructor(private readonly port:EditorNavigationPort){}
  clearHistory(){this.workbenchNavigation.clear();}
  hasReturn(){return Boolean(this.workbenchNavigation.current());}
  prepareWorkbenchNavigation(): () => boolean {
    const revision = this.port.packs().getRunningPackRevision?.();
    const intent = this.port.workbench.invalidateIntent();
    const active = this.port.browseInstances.activeId;
    const route = this.port.currentRoute();
    const session = this.port.workbench.session;
    const rail = this.port.workbench.activeExplorerType;
    return () => this.port.alive() && this.port.workbench.intent === intent && this.port.workbench.session === session
      && this.port.browseInstances.activeId === active && this.port.workbench.activeExplorerType === rail
      && this.port.currentRoute() === route && this.port.packs().getRunningPackRevision?.() === revision;
  }

  captureActiveWorkbenchView(ignoreFileSource = false): () => boolean {
    const { session } = this.port.workbench;
    const generation = this.port.workbench.authorFileView().generation;
    const active = this.port.browseInstances.active;
    const intent = this.port.workbench.intent;
    const revision = this.port.packs().getRunningPackRevision?.();
    return () => Boolean(session && active) && this.port.alive() && session === this.port.workbench.session
      && active?.id === this.port.browseInstances.activeId && active?.state === this.port.browseInstances.active?.state
      && (ignoreFileSource || generation === this.port.workbench.authorFileView().generation)
      && this.port.workbench.intent === intent && revision === this.port.packs().getRunningPackRevision?.() && !this.port.packInteractionBlocked();
  }

  private locating?: { readonly request: EditorResourceOpenRequest; readonly location: WorkbenchLocation };

  navigateEditorResource(request: EditorResourceOpenRequest): boolean {
    if (this.locating || this.port.workbench.transitionInProgress || this.port.packInteractionBlocked()) return false;
    const origin = this.captureWorkbenchNavigation();
    const location: WorkbenchLocation = {};
    this.locating = { request, location };
    try {
      const resolved = this.port.resolveAuthorExplorerRequest({ ...request, locate: true });
      if (!resolved || !this.port.workbench.openResource(resolved) || !location.target) {
        this.port.toast.show('无法在指定来源定位目标：目录尚未就绪，或声明已卸载、删除或有冲突。', 'error');
        return false;
      }
      const moved = this.revealWorkbenchLocation(location);
      if (moved) this.rememberWorkbenchMove(origin, location);
      return moved;
    } finally { this.locating = undefined; }
  }

  private readonly workbenchNavigation = new EditorLocationHistory();

  private captureWorkbenchNavigation(): EditorLocation | undefined {
    const active = this.port.browseInstances.active;
    const shell = this.port.root.querySelector<HTMLElement>('[data-editor-workspace]');
    if (!this.port.workbench.isOpen || !active || !shell) return;
    editorExplorerScroll(this.port.columns.node('editor-workbench/editor-explorer'), 'capture');
    this.port.editorView.captureActiveWorkbenchScroll();
    const type = this.port.workbench.activeExplorerType;
    const frame = shell.querySelector<HTMLElement>('[data-workspace-instance="editor-workbench"]');
    return { activeId: active.id, resourceKey: active.resourceKey,logicalKey:active.packHint?active.reuseKey:undefined, type, explorer: this.port.workbench.explorer.snapshot(type),
      source: this.port.storyEditor.explorerSourceForNavigation(), view: editorLayout.state.view, folded: [...editorWorkspaceFoldedEdges(shell)],
      scroll: new Map(this.port.editorView.workbenchScroll.get(active.id)), focus: frame && captureFocusWithin(frame) || this.port.editorView.workbenchFocus.get(active.id) };
  }

  private rememberWorkbenchMove(origin: EditorLocation | undefined, { key, destinationReveal }: WorkbenchLocation): void {
    const shell=this.port.root.querySelector<HTMLElement>('[data-editor-workspace]');
    if(this.workbenchNavigation.rememberMove(origin,{
      key,destinationReveal,activeId:this.port.browseInstances.activeId,type:this.port.workbench.activeExplorerType,
      view:shell?.dataset.editorWorkspaceView,leftFolded:shell?editorWorkspaceFoldedEdges(shell).has('left'):undefined,
    }))this.reflectNavigationBack();
  }

  private reflectNavigationBack(): void {
    const control = this.port.root.querySelector<HTMLButtonElement>('[data-editor-workspace-action="return-location"]');
    if (control) control.disabled = !this.workbenchNavigation.current();
  }

  returnWorkbenchLocation(): boolean {
    const snapshot = this.workbenchNavigation.current();
    if (!snapshot || !this.port.workbench.isOpen) return false;
    const original = this.port.browseInstances.get(snapshot.activeId);
    if (!original || snapshot.resourceKey !== original.resourceKey && (!snapshot.logicalKey||snapshot.logicalKey!==original.reuseKey)) {
      this.workbenchNavigation.returned();
      this.reflectNavigationBack();
      this.port.toast.show('上一个位置已关闭或失效，保留当前视图。');
      return false;
    }
    const located: WorkbenchLocation = {};
    const ok = this.transitionWorkbench((rollback, prepareLeave) => {
      const leaving = prepareLeave();
      if (!leaving.ok) throw new Error(leaving.message);
      const oldStorySource = this.port.storyEditor.explorerSourceForNavigation();
      this.port.storyEditor.restoreExplorerSourceForNavigation(snapshot.source);
      rollback(() => this.port.storyEditor.restoreExplorerSourceForNavigation(oldStorySource));
      const opened = this.port.workbench.activateContent(snapshot.activeId, candidate => {
        this.prepareWorkbenchTarget(candidate, rollback, false);
        return leaving;
      });
      if (!opened.ok) throw new Error(opened.message);
      restoreEditorLocationExplorer(snapshot,this.port.workbench.explorer,rollback);
      this.port.workbench.activeExplorerType = snapshot.type;
      if(opened.value.resourceKey!==snapshot.resourceKey)this.prepareWorkbenchLocation(this.activeEditorPlacement('type'),located,rollback,true);
      if(!located.column)located.column = this.port.workbench.explorerColumn(this.port.createPanelUIContext(), snapshot.type);
    }, false, undefined, located);
    if (!ok) return false;
    this.workbenchNavigation.returned();
    const shell = this.port.root.querySelector<HTMLElement>('[data-editor-workspace]');
    if (shell) {
      const edges = editorWorkspaceEdges(['left', 'center', 'right']);
      if (editorLayout.state.view !== snapshot.view) setEditorWorkspaceView(shell, edges, snapshot.view);
      for (const edge of edges) setEditorWorkspaceFolded(shell, edge, snapshot.folded.includes(edge));
      applyEditorWorkspaceWidths(shell, editorLayout.state, snapshot.view);
      if (snapshot.focus) {
        const frame = shell.querySelector<HTMLElement>('[data-workspace-instance="editor-workbench"]');
        if (frame) restoreFocusWithin(frame, snapshot.focus);
      }
    }
    if (snapshot.scroll) this.port.editorView.restoreWorkbenchScroll(snapshot.scroll);
    this.reflectNavigationBack();
    return true;
  }

  transitionWorkbench(prepare: WorkbenchPreparation, preserveMounts = false, disposeClosed?: () => void, placement?: WorkbenchLocation, deferDescriptions = false): boolean {
    if (!this.port.alive()) return false;
    if(hasUnconfirmedAuthorInput()){this.port.toast.show('请先确认或取消当前编辑候选。','info');return false;}
    if (this.port.workbench.transitionInProgress) {
      this.port.toast.show('工作台正在切换，请稍后重试。', 'error');
      return false;
    }
    const navigationTarget = this.locating;
    const location = placement ?? navigationTarget?.location;
    const packs = this.port.packs();
    const runningRevision = packs.getRunningPackRevision?.();
    const verifySource = () => {
      if (this.port.packInteractionBlocked() || packs.getRunningPackRevision?.() !== runningRevision) {
        throw new Error('工作台来源已变化，请重新打开目标。');
      }
    };
    const storyLeaving = this.port.storyEditor.isOpen();
    const focus = this.port.root.contains(document.activeElement) && document.activeElement instanceof HTMLElement
      ? document.activeElement : undefined;
    const previous = this.port.browseInstances.active;
    const previousId = previous?.id;
    const previousBlank = this.port.browseInstances.snapshot().instances.find(instance => instance.target?.view === 'blank');
    const frame = focus?.closest('[data-workspace-instance="editor-workbench"]');
    const focusedControl = frame && this.port.editorView.captureDocumentFocus(frame);
    if (previousId && focusedControl && !frame?.closest('[data-author-file-history]')) this.port.editorView.workbenchFocus.set(previousId, focusedControl);
    const outer = this.port.captureOuterChange();
    const previousSession = this.port.workbench.session;
    const previousExplorerType = this.port.workbench.activeExplorerType;
    const frames = [...this.port.columnFrames];
    editorExplorerScroll(this.port.columns.node('editor-workbench/editor-explorer'), 'capture');
    this.port.editorView.captureActiveWorkbenchScroll();
    const committed = (): void => {
      if (previousBlank && previousBlank.target !== this.port.browseInstances.get(previousBlank.id)?.target) {
        this.port.editorView.workbenchScroll.delete(previousBlank.id);
        this.port.editorView.workbenchFocus.delete(previousBlank.id);
      }
      try {
        outer.commit(Boolean(!previousSession && this.port.workbench.session));
      } catch (error) { this.port.editorView.reportWorkbenchCleanup(error); }
      try { disposeClosed?.(); } catch (error) { this.port.editorView.reportWorkbenchCleanup(error); }
    };
    const rollback = (): void => {
      outer.restore();
      this.port.columnFrames.clear();
      for (const [key, frame] of frames) this.port.columnFrames.set(key, frame);
    };
    try {
      this.port.workbench.switchView((undo, leave, restored) => {
        prepare(undo, leave, restored);
        if (navigationTarget) {
          const target = this.activeEditorPlacement('type');
          const request = navigationTarget.request;
          if (!target || target.resourceKey !== request.resource.resourceKey
            || (request.sourceKey !== undefined && request.sourceKey !== '' && target.sourceKey !== request.sourceKey)) {
            navigationTarget.location.missing = true;
            throw new Error('该资源与请求的作者来源不一致。');
          }
          this.prepareWorkbenchLocation({ ...target, placement: request.placementKey }, navigationTarget.location, undo);
        }
      }, {
        verify: verifySource, committed, restore: rollback, preserveMounts, deferDescriptions,
        report: error => this.port.editorView.reportWorkbenchCleanup(error),
        mount: (commit, verify) => {
          if (previousSession && this.port.editorView.installWorkbenchRegions(commit, verify, preserveMounts,
            previousExplorerType === this.port.workbench.activeExplorerType
              && (previousExplorerType !== 'story' || storyLeaving === this.port.storyEditor.isOpen()), location?.column, location?.key)) return;
          this.port.renderApp(commit, storyLeaving && this.port.storyEditor.isOpen(), verify);
        },
      });
    } catch (error) {
      if (focus?.isConnected && document.activeElement !== focus) focus.focus({ preventScroll: true });
      if (!location?.missing) this.port.toast.show(error instanceof Error ? error.message : String(error), 'error');
      return false;
    }
    if (!previousSession && this.port.workbench.needsAuthorVersionSession) this.port.editorView.refreshWorkbenchFileView();
    this.port.editorView.restoreActiveWorkbenchScroll();
    editorExplorerScroll(this.port.columns.node('editor-workbench/editor-explorer'), 'restore');
    if (isInstanceSequence(this.port.workbench.activeExplorerType)) refreshEditorExplorerColumn(this.port.columns.node('editor-workbench/editor-explorer'), false);
    const id = this.port.browseInstances.activeId;
    const focusToRestore = id && this.port.editorView.workbenchFocus.get(id);
    const active=this.port.browseInstances.active;
    if(active?.sourceNotice&&!this.reportedSourceNotices.has(active.state)){
      this.reportedSourceNotices.add(active.state);
      this.port.toast.show(this.port.createPanelUIContext().escapeHtml(active.sourceNotice),'info');
    }
    if (!location && !preserveMounts && focusToRestore) {
      const frame = this.port.root.querySelector<HTMLElement>('[data-workspace-instance="editor-workbench"]');
      if (frame) restoreFocusWithin(frame, focusToRestore);
    }
    return true;
  }

  private readonly reportedSourceNotices=new WeakSet<object>();

  prepareWorkbenchTarget(target: BrowseInstance<EditorBrowseInstanceState>, rollback: (undo: () => void) => void, allowUnavailable = true): void {
    if (target.kind !== 'tool' && !this.port.workbench.prepareDocument(target, rollback, allowUnavailable)) {
      throw new Error('无法准备工作台目标。');
    }
  }

  closeWorkbenchInstance(id: BrowseInstanceId, approved = false): boolean {
    const closing = this.port.browseInstances.get(id);
    if (!closing) return false;
    if(hasUnconfirmedAuthorInput()){this.port.toast.show('请先确认或取消当前编辑候选。','info');return false;}
    if (this.port.workbench.hasComposingInput(closing)) {
      this.port.toast.show('请先完成当前输入法组字。', 'info'); return false;
    }
    const plan = !approved && this.port.workbench.closePlan(closing);
    if (plan) {
      const session = this.port.workbench.session;
      confirmAuthorWorkbenchClose(this.port.modal, plan, () => this.port.alive() && Boolean(session) && session === this.port.workbench.session
        && this.port.browseInstances.get(id)?.state === closing.state, () => this.closeWorkbenchInstance(id, true));
      return true;
    }
    if (!approved && this.port.workbench.hasPendingInput(closing)
      && !window.confirm('此标签有尚未提交的输入。放弃这些修改并关闭吗？')) return false;
    const active = this.port.browseInstances.activeId === id;
    let recordClosed: (() => void) | undefined;
    return this.transitionWorkbench((rollback, prepareLeave) => {
      if (active) {
        const leaving = prepareLeave();
        if (!leaving.ok) throw new Error(leaving.message);
      }
      recordClosed = this.port.workbench.prepareClosed(this.port.browseInstances.get(id) ?? closing);
      const result = this.port.browseInstances.close(id, (_record, successor) => {
        if (active && successor) this.prepareWorkbenchTarget(successor, rollback);
        return { ok: true, value: undefined };
      }, active ? this.port.browseInstances.lastActiveExcept(id) : undefined);
      if (!result.ok) throw new Error(result.message);
    }, !active, () => {
      recordClosed?.();
      this.port.editorView.workbenchScroll.delete(id);
      this.port.editorView.workbenchFocus.delete(id);
      if (active && !this.port.browseInstances.activeId) this.port.workbench.document(closing.providerKey)?.closedLast?.();
    });
  }

  setActiveEditorExplorer(type: EditorExplorerType, search?: { pane: string; channel: string }, defer = false): boolean {
    if (!this.port.workbench.isOpen || !this.port.workbench.navigation(type)) return false;
    const shell = this.port.root.querySelector<HTMLElement>('[data-editor-workspace]');
    if (!shell || shell.dataset.editorWorkspaceTemporary === 'true') return false;
    type = this.port.workbench.explorerToggleTarget(type);
    if (this.port.workbench.activeExplorerType === type && !search) return true;
    const frame = this.port.columnFrames.get('editor-workbench');
    const left = frame && workspaceColumns(frame).find(column => column.slot === 'left');
    if (left && left.key !== 'editor-explorer') return false;
    const location: { column?: WorkspaceColumnSpec } = {};
    return this.transitionWorkbench(rollback => {
      if (search) {
        const explorer = this.port.workbench.explorer;
        const previous = explorer.snapshot(type);
        rollback(() => explorer.restore(type, previous));
        explorer.setFilterPanel(type, search.pane, true);
        explorer.requestFocus(type, `search:${search.channel}`);
      }
      this.port.workbench.activeExplorerType = type;
      location.column = this.port.workbench.explorerColumn(this.port.createPanelUIContext(), type, defer);
    }, true, undefined, location);
  }

  private sourceActivationRequest=0;

  private async settleAuthorSources(retry=false,current:()=>boolean=()=>true):Promise<void>{
    this.port.authorSources.prepareAuthoringSources(undefined,retry);
    if(retry)this.port.authorSources.retryFailed();
    await Promise.allSettled(this.port.authorSources.explorerSourceReads().map(read=>read.task));
    if(!current())return;
    this.port.authoringProjectIndex();
    await Promise.allSettled(this.port.authorSources.explorerSourceReads().map(read=>read.task));
  }

  activateEditorBrowseInstance(id: string, focusType = false): boolean {
    if (this.port.workbench.transitionInProgress) return false;
    const browseId = id as BrowseInstanceId;
    const target = this.port.browseInstances.get(browseId);
    if (!target) return false;
    const request=++this.sourceActivationRequest;
    const hint=target.packHint;
    const source=hint&&currentBrowsePack(this.port.packs(),hint.recordId,hint.modName);
    if(browseSourceChanged(hint,source)){
      // The next author project may still be loading after an adoption. Start its
      // existing project read before trying to activate the saved logical view.
      this.port.authorSources.prepareAuthoringSources();
      this.port.authoringProjectIndex();
      if(!this.port.workbench.sourceReplacement(target)&&this.port.authorSources.explorerSourceReads().some(row=>row.task)){
        const session=this.port.workbench.session,revision=this.port.packs().getRunningPackRevision?.();
        const active=this.port.browseInstances.activeId;
        const current=()=>this.port.alive()&&this.sourceActivationRequest===request&&this.port.workbench.session===session
          &&this.port.packs().getRunningPackRevision?.()===revision&&!this.port.packInteractionBlocked()
          &&this.port.browseInstances.activeId===active&&this.port.browseInstances.get(browseId)===target;
        this.port.toast.show('正在读取当前数据包…','info');
        void this.settleAuthorSources(false,current).then(()=>{
          if(current())this.activateEditorBrowseInstance(id,focusType);
        }).catch(error=>{if(current())this.port.toast.show(String(error),'error');});
        return true;
      }
    }
    // A tab opens even when its placement has temporarily disappeared (e.g.
    // an author save is pending). The explicit path icon stays strict.
    if (focusType && !this.port.packInteractionBlocked()) {
      return this.locateWorkbenchInstance(browseId, 'type', true);
    }
    if (this.port.browseInstances.activeId === browseId&&!this.port.workbench.sourceReplacement(target)) return true;
    return this.transitionWorkbench((rollback, prepareLeave) => {
      const leaving = prepareLeave();
      if (!leaving.ok) throw new Error(leaving.message);
      const activated = this.port.workbench.activateContent(browseId, candidate => {
        this.prepareWorkbenchTarget(candidate, rollback);
        return leaving;
      });
      if (!activated.ok) throw new Error(activated.message);
    });
  }

  closeEditorBrowseInstance(id: string): boolean {
    if (this.port.workbench.transitionInProgress) return false;
    const browseId = id as BrowseInstanceId;
    const instance = this.port.browseInstances.get(browseId);
    if (!instance) return false;
    if (this.port.workbench.document(instance.providerKey)?.confirmClose?.(instance) === false) return false;
    return this.closeWorkbenchInstance(instance.id);
  }

  locateActiveEditorResource(destination: 'type' | 'path'): boolean {
    const id = this.port.browseInstances.activeId;
    return id !== undefined && this.locateWorkbenchInstance(id, destination);
  }

  private activeEditorPlacement(destination: 'type' | 'path'): EditorWorkbenchPlacement | undefined {
    const ctx = this.port.createPanelUIContext();
    if (destination === 'path') {
      const target = this.port.activeDatapackTarget(ctx);
      return target && { type: 'datapacks', ...target };
    }
    return this.port.workbench.activePlacement(ctx);
  }

  locateWorkbenchInstance(id: BrowseInstanceId, destination: 'type' | 'path', allowMissing = false): boolean {
    const switching = this.port.browseInstances.activeId !== id || Boolean(this.port.browseInstances.get(id)&&this.port.workbench.sourceReplacement(this.port.browseInstances.get(id)!));
    const origin = this.captureWorkbenchNavigation();
    return this.commitEditorPlacement(switching ? id : undefined, () => this.activeEditorPlacement(destination), origin, allowMissing);
  }

  private prepareWorkbenchLocation(target: EditorWorkbenchPlacement | undefined, location: WorkbenchLocation,
    rollback: (undo: () => void) => void, allowMissing = false): void {
    if (target) {
      const { type, resourceKey, placement, sourceKey } = target;
      const explorer = this.port.workbench.explorer;
      const previous = explorer.snapshot(type);
      rollback(() => explorer.restore(type, previous));
      explorer.reveal(type, resourceKey, placement, sourceKey);
      const column = this.port.workbench.explorerColumn(this.port.createPanelUIContext(), type);
      if (column.revealedPlacement) {
        this.port.workbench.activeExplorerType = type;
        location.column = column;
        location.target = target;
        location.key = column.revealedPlacement;
        location.destinationReveal = { type, placementKey: location.key,
          previous: { reveal: previous.reveal, selectedPlacementKey: previous.selectedPlacementKey } };
        explorer.reveal(type, resourceKey, column.revealedPlacement, sourceKey);
        return;
      }
      if (allowMissing) explorer.restore(type, previous);
    }
    if (allowMissing) return;
    location.missing = true;
    throw new Error('当前资源在该导航中没有可定位的位置。');
  }

  private commitEditorPlacement(activate: BrowseInstanceId | undefined, resolve: () => EditorWorkbenchPlacement | undefined,
    origin: EditorLocation | undefined, allowMissing = false): boolean {
    const shell = this.port.root.querySelector<HTMLElement>('[data-editor-workspace]');
    if (!shell || shell.dataset.editorWorkspaceTemporary === 'true' || this.port.packInteractionBlocked()) return false;
    const location: WorkbenchLocation = {};
    const committed = this.transitionWorkbench((rollback, prepareLeave) => {
      if (activate) {
        const leaving = prepareLeave();
        if (!leaving.ok) throw new Error(leaving.message);
        const opened = this.port.workbench.activateContent(activate, candidate => {
          this.prepareWorkbenchTarget(candidate, rollback);
          return leaving;
        });
        if (!opened.ok) throw new Error(opened.message);
      }
      this.prepareWorkbenchLocation(resolve(), location, rollback, allowMissing);
    }, !activate, undefined, location);
    if (committed && allowMissing && !location.target) return true;
    const moved = committed && this.revealWorkbenchLocation(location);
    if (moved) this.rememberWorkbenchMove(origin, location);
    return moved;
  }

  private revealWorkbenchLocation({ target, key }: WorkbenchLocation): boolean {
    const currentShell = this.port.root.querySelector<HTMLElement>('[data-editor-workspace]');
    if (!currentShell || !target || !key) return false;
    const edges = editorWorkspaceEdges(['left', 'center', 'right']);
    if (editorLayout.state.view === 'focus') setEditorWorkspaceView(currentShell, edges, 'browse');
    if (editorWorkspaceFoldedEdges(currentShell).has('left')) {
      setEditorWorkspaceFolded(currentShell, 'left', false);
      applyEditorWorkspaceWidths(currentShell, editorLayout.state, currentShell.dataset.editorWorkspaceView as EditorWorkspaceView);
    }
    const root = this.port.columns.node('editor-workbench/editor-explorer');
    return Boolean(root && this.port.workbench.explorer.revealPlacement(root, target.type, key, 'search'));
  }

  /** Keep unresolved tab descriptors for intentional retry; cold startup shows
   * an available author surface instead of treating them as active files. */
  private ensureStartupDocument(rollback: (undo: () => void) => void): void {
    if (!this.port.browseInstances.active || this.port.workbench.pendingResource()) {
      const seed = this.port.workbench.seedForDescription({view:'blank',kind:'story'});
      if (!seed) return;
      const opened = this.port.browseInstances.openBlank(seed, candidate => {
        this.prepareWorkbenchTarget(candidate, rollback, false);
        return {ok:true,value:undefined};
      });
      if (!opened.ok) throw new Error(opened.message);
    }
    const placement = this.port.workbench.activePlacement(this.port.createPanelUIContext());
    if (placement && this.port.workbench.navigation(placement.type)) this.port.workbench.activeExplorerType = placement.type;
  }

  restoreEditorWorkbench(route: 'story-editor' | 'world-editor', advanced: boolean, startup = false): boolean {
    if (this.port.workbench.isOpen) return false;
    const live = this.port.browseInstances.active;
    if (!live && !this.port.workbench.hasSavedDescriptions()) return false;
    const enter = () => {
      const page = live?.providerKey === 'story' ? 'story-editor'
        : live?.providerKey === worldBrowseProviderKey ? 'world-editor' : route;
      if (!this.port.enterEditorRoute(page, true, true)) throw new Error('工作台会话未能恢复。');
      if (advanced) editorLayout.setMode('advanced');
    };
    const activate = (id: BrowseInstanceId | undefined, rollback: (undo: () => void) => void) => {
      if (!id) return;
      const result = this.port.workbench.activateContent(id, candidate => {
        this.prepareWorkbenchTarget(candidate, rollback);
        return { ok: true, value: undefined };
      });
      if (!result.ok) throw new Error(result.message);
    };
    const runtime = this.port.workbenchContentRuntime;
    const waitForSources = !live && this.port.workbench.needsSourceRestore() && runtime && editorPackSources(this.port.packs()).some(entry => {
      const id = entry.packRecordId;
      if (entry.editingMode !== 'editing') return false;
      const copy = runtime.workingCopies.get(id);
      return !copy || !cachedWorkingProject(copy);
    });
    if (!waitForSources) return this.transitionWorkbench((rollback, _leave, id) => {
      enter();
      if (!live) activate(id, rollback);
      if (startup) this.ensureStartupDocument(rollback);
    });
    // Reserve IDs before the first paint. Opening another document during a slow
    // read must neither erase the saved tabs nor let the read steal activation.
    if (!this.transitionWorkbench(rollback => {
      enter();
      activate(this.port.workbench.stageSourceRestore(), rollback);
      if (startup && !this.port.workbench.pendingSources().includes(this.port.browseInstances.active!)) this.ensureStartupDocument(rollback);
    }, false, undefined, undefined, true)) return false;
    this.resolveWorkbenchSources(this.port.workbench.pendingSources(), false, startup ? this.port.browseInstances.activeId : undefined);
    return true;
  }

  resolveWorkbenchSources(pending: readonly BrowseInstance<EditorBrowseInstanceState>[], retry = false, startupId?: BrowseInstanceId): void {
    if (!pending.length || this.port.packInteractionBlocked()) return;
    const session = this.port.workbench.session;
    const revision = this.port.packs().getRunningPackRevision?.();
    const current = () => this.port.alive() && session === this.port.workbench.session
      && revision === this.port.packs().getRunningPackRevision?.() && !this.port.packInteractionBlocked();
    void (async () => {
      await this.settleAuthorSources(retry,current);
      if (!current()) return;
      const remaining = pending.filter(tab => this.port.browseInstances.get(tab.id) === tab);
      if (!remaining.length) return;
      this.transitionWorkbench(rollback => {
        for (const tab of remaining) {
          if (tab.target?.view !== 'record') continue;
          const seed = this.port.workbench.resolveSource(tab.target);
          if (!this.port.browseInstances.resolvePending(tab, seed, candidate => {
            this.prepareWorkbenchTarget(candidate, rollback);
            return { ok: true, value: undefined };
          })) throw new Error('恢复失败，原标签已保留。');
        }
        if (startupId && remaining.some(tab=>tab.id===startupId) && this.port.browseInstances.activeId===startupId) this.ensureStartupDocument(rollback);
      }, !remaining.includes(this.port.browseInstances.active!));
    })().catch(error => { if (current()) this.port.toast.show(String(error), 'error'); });
  }
}
