

import {hasUnconfirmedAuthorInput} from '../interaction/modal';
import { StoryWorkingDocumentSaveSession } from './working-document-save-session';

import { StorySourceSession } from './source-session';

import { contentIdForDeclaration } from '../../data-services/authoring/content-id';
import { AuthorViewSave, type AuthorViewSaveResult } from '../workspace/author-view-save';
import type { AuthorWorkbenchClosePlan } from '../workspace/author-workbench-close';

import { storyDraftContains } from './recovery-tree';

import type { AuthorFileVersionTarget, AuthorFileView } from '../workspace/author-file-versions';

import { authorPackAvailable, editorPackSources, runtimePackAvailable, runtimePackId,browseContentKey,browsePackHint } from '../workspace/runtime-pack-source';

import { storyEntryType, type StoryEntryDef } from '../../data-services/contracts/story-entry';
import { emptyStoryAuthoring } from '../../data-services/authoring/story-authoring';

import { hydrateStoryAuthoring, storyEntryDigest } from './authoring-model';

import { StoryInlineTextEditor } from './inline-text';

import { currentAuthoringDraft, storyEntries, suspendedStoryDraft, type StoryDraft, type StoryEditorTarget, type StoryEditorVisit } from './model';

import { changeWorkingDefinitions, workingEntityFiles } from '../../data-services/datapack/working-definitions';

import type { StoryEditorHost } from './host';

import type { UIContext } from '../runtime/context';

import { createStoryEditorState, currentDraft, currentNode, selectStory } from './model';
import { StoryDraftPersistence } from './persistence';

import { type PackWorkingCopy } from '../../data-services/datapack/working-copy';

import type { StoryPackSource } from '../../arona-clicker/contracts/runtime/story-authoring';
import type { ContentCatalogQueryPort } from '../../arona-clicker/contracts/runtime/content-catalog';
import { createStoryExplorerState, runningStoryPacks, storyPackSource, type StoryPackEntry } from './pack-source';
import { storyEditorDocumentName } from './view';

import { captureStoryBrowseInstanceState, captureStoryInstanceState, restoreStoryBrowseInstanceState, restoreStoryInstanceState, storyBrowseIdentity, storyBrowseInstancePresentation, storyWorkType, type StoryBrowseInstance, type StoryBrowseInstanceState, type StoryInstanceScroll } from './workspace-session';
import type { EditorBrowseInstanceState } from '../workspace/editor-browse-instances';
import { editorLayout } from '../workspace/editor-workspace';

interface StoryDocumentPorts {
  root:HTMLElement;browseInstances:StoryEditorHost['browseInstances'];workbench:Pick<StoryEditorHost['workbench'],'session'|'saveDescriptions'|'transitionInProgress'|'authorFileView'>;
  explorer:StoryEditorHost['workbench']['explorer'];explorerState:ReturnType<typeof createStoryExplorerState>;
  query():StoryEditorHost['host']['packs'];runtime():StoryEditorHost['workbenchContentRuntime'];registry():ContentCatalogQueryPort;
  persistence:StoryDraftPersistence;legacyRetired():boolean;alive():boolean;open():boolean;advanced():boolean;
  inlineText:Pick<StoryInlineTextEditor,'finish'|'composing'|'editing'>;
  captureScroll():StoryInstanceScroll;scrollPosition(panel:'left'|'center'|'right'):number;context():UIContext;
  closeTools(reason:'source'|'target'|'preview'|'restore'|'invalid'):void;closeActivePreview():void;resetFocus():void;resetRestoreFocus():void;
  refresh():void;refreshSourceProjection():void;
}
/** Keeps the authoring document bank, qualified source/version, per-instance
 * selection and history, and accepted save/read leases. Visual tools are
 * closed through lifecycle callbacks, not stored as document state. */
export class StoryDocumentSession {
  constructor(private readonly port:StoryDocumentPorts){}
  readonly state = createStoryEditorState();

  activatingBrowseInstance?: StoryBrowseInstance;

  restoreInstanceScroll?: StoryInstanceScroll;

  loaded = false;

  get activeBrowseInstance(): StoryBrowseInstance {
    const active = this.port.browseInstances.active;
    if (!active || active.providerKey !== storyWorkType) throw new Error('The active browse instance is not a Story instance.');
    return active as StoryBrowseInstance;
  }

  get browseStateOwner(): StoryBrowseInstance {
    if (this.activatingBrowseInstance) return this.activatingBrowseInstance;
    const active = this.port.browseInstances.active;
    if (active?.providerKey === storyWorkType) return active as StoryBrowseInstance;
    const remembered = this.port.browseInstances.lastActive(storyWorkType);
    if (remembered?.providerKey === storyWorkType) return remembered as StoryBrowseInstance;
    throw new Error('No Story browse state is available.');
  }

  get inspectorScroll() { return this.browseStateOwner.state.inspectorScroll; }

  get inspectorTabs() { return this.browseStateOwner.state.inspectorTabs; }

  get sourceVisits() { return this.browseStateOwner.state.sourceVisits; }

  get entryTabScroll() { return this.browseStateOwner.state.entryTabScroll; }

  get entryTabs() { return this.browseStateOwner.state.entryTabs; }

  pendingInspectorScroll?: number;

  pendingEntryScroll?: number;

  pendingVisit?: StoryEditorVisit;

  readonly workingSaveSession=new StoryWorkingDocumentSaveSession({
    session:()=>this.port.workbench.session,
    open:()=>this.port.open(),
    owner:()=>this.activeBrowseInstance.state,
    revision:()=>this.packQuery.getRunningPackRevision?.(),
    currentSource:()=>this.workingTargetSource(),
    refresh:()=>this.port.refresh(),
  });

  readonly sourceSession=new StorySourceSession({
    state:this.state,
    query:()=>this.packQuery,
    copies:()=>this.port.runtime()?.workingCopies,
    session:()=>this.port.workbench.session,
    activeBrowseId:()=>this.port.browseInstances.activeId,
    requestedBrowseId:()=>this.activatingBrowseInstance?.id??this.port.browseInstances.activeId,
    alive:()=>this.port.alive(),
    advanced:()=>this.port.advanced(),
    liveRegistry:()=>this.port.registry(),
    runtimeChanged:()=>{this.port.closeActivePreview();this.sourceVisits.delete('');},
    prototypePackSource:draft=>this.prototypePackSource(draft),
    workingTargetExists:()=>!!this.readWorkingTarget(),
    draftSaveAllowed:draft=>this.draftSaveAllowed(draft),
    closeInvalidSource:()=>{
      if(!this.preparingManagedBrowse)this.port.closeTools('invalid');
    },
    markUnavailable:(draft,target)=>{
      const instance=this.browseStateOwner;
      instance.state.snapshot=captureStoryInstanceState(this.state);
      instance.state.scroll=this.port.captureScroll();
      instance.state.document={target,draftId:draft.draftId,packId:draft.packSource?.packRecordId,name:target.kind==='story'?draft.document.name:target.id};
      instance.state.unavailable=true;
    },
    readPrototypeDocument:id=>this.readPrototypeDocument(id),
    releaseSave:()=>this.releaseWorkingSave(),
    refreshProjection:()=>this.port.refreshSourceProjection(),
    reportReadError:error=>{this.state.sourceWarning=error instanceof Error?error.message:String(error);this.port.refresh();},
  });

  get packQuery() { return this.port.query(); }

  storyPackEntries(): StoryPackEntry[] {
    return runningStoryPacks(this.packQuery);
  }

  releaseWorkingSource(alsoReleaseSave=true):void{if(alsoReleaseSave)this.sourceSession.releaseSession();else this.sourceSession.releaseWorkingSource(false);}

  get hasRuntimePackSources(): boolean {
    const query = this.packQuery;
    return Boolean((query.getRunningPackId || query.getRunningStoryPackId) && query.getStoryPackSources);
  }

  get registry() { return this.state.sourceRegistry ?? this.port.registry(); }

  authorFileView?: AuthorFileView;

  get authorViewWritable(): boolean { return this.authorFileView?.canWrite() ?? true; }

  // A failed activation keeps the old DOM mounted. Restore its token on
  // rollback, without ever reusing the discarded candidate's identity.
  private visitGeneration = Symbol();
  private captureVisitBindings() {
    const { visitGeneration, authorFileView, pendingVisit, pendingEntryScroll, pendingInspectorScroll, restoreInstanceScroll } = this;
    return () => {
      this.visitGeneration = visitGeneration;
      this.authorFileView = authorFileView;
      this.pendingVisit = pendingVisit;
      this.pendingEntryScroll = pendingEntryScroll;
      this.pendingInspectorScroll = pendingInspectorScroll;
      this.restoreInstanceScroll = restoreInstanceScroll;
    };
  }
  visitGuard():()=>boolean {
    const visit=this.visitGeneration,session=this.port.workbench.session;
    return ()=>this.visitGeneration===visit&&this.port.workbench.session===session;
  }
  authorViewGuard(): () => boolean {
    const generation=this.authorFileView?.generation,visit=this.visitGuard();
    return ()=>visit()&&this.authorFileView?.generation===generation&&this.authorViewWritable;
  }

  workingTargetSource() {
    const target = this.state.target;
    const selection = this.state.sourceSelection ?? '';
    if (!target || this.state.suspendedDraftId || selection.startsWith('draft:')) return undefined;
    const packId = selection.startsWith('pack:') ? selection.slice(5) : currentAuthoringDraft(this.state)?.targetPackId;
    if(target.recordId&&target.recordId!==packId)return undefined;
    const copies = this.port.runtime()?.workingCopies;
    const copy = packId && authorPackAvailable(this.packQuery, packId) ? copies?.get(packId) : undefined;
    return copies && copy ? { copies, copy, ...target } : undefined;
  }

  changeWorkingDefinitions(...args: Parameters<typeof changeWorkingDefinitions>): PackWorkingCopy {
    if (this.port.open() && !this.authorViewWritable) throw new Error('历史版本只读，未修改工作文件。');
    const [copies, record] = args;
    if (!authorPackAvailable(this.packQuery, record)) throw new Error('来源未正式采用或不可写。');
    const previous = copies.get(record);
    const source = this.port.open() ? this.workingTargetSource() : undefined;
    const owner = source?.copy.recordId === record && source.copies===copies ? this.activeBrowseInstance.state : undefined;
    const next = changeWorkingDefinitions(...args);
    if (next !== previous && owner && source) this.workingSaveSession.recordAction(owner,this.workingSaveKey(source),next,source.copies);
    return next;
  }

  workingSaveKey(source:NonNullable<ReturnType<StoryDocumentSession['workingTargetSource']>>):string{
    return this.workingSaveSession.key(source);
  }

  releaseWorkingSave():void{this.workingSaveSession.release();}

  saveLease(source:NonNullable<ReturnType<StoryDocumentSession['workingTargetSource']>>){
    return this.workingSaveSession.lease(source);
  }

  async saveWorkingDocument():Promise<AuthorViewSaveResult|undefined>{
    // An explicit retry is authorized by the live document, not a projection-time guard.
    const view=this.port.workbench.authorFileView(),visit=this.visitGuard();
    const canWrite=()=>visit()&&view.canWrite();
    if(!canWrite()||this.currentComposing)return;
    this.port.inlineText.finish();
    const source=this.workingTargetSource();
    return this.workingSaveSession.save(source,canWrite,()=>!!this.readWorkingTarget(source));
  }

  hasLocalComposition(instance: StoryBrowseInstance): boolean {
    const owner=instance.state;
    const active=this.port.open() && this.port.browseInstances.active?.state===owner;
    return !!owner.authorComposing?.size || [...owner.neoPending?.values()??[]].some(input=>input.composing)
      || active&&this.port.inlineText.composing;
  }

  hasLocalInput(instance: StoryBrowseInstance, recordId?: string): boolean {
    const owner=instance.state;
    const selected=owner.snapshot.sourceSelection;
    const record=selected?.startsWith('pack:')?selected.slice(5):owner.document?.packId;
    if(recordId&&recordId!==record)return false;
    return !!owner.neoPending?.size || this.hasLocalComposition(instance)
      || Object.values(owner.composers??{}).some(composer=>composer.text!=='')
      || this.port.open()&&this.port.browseInstances.active?.state===owner&&this.port.inlineText.editing;
  }

  get currentComposing(): boolean {
    const active=this.port.browseInstances.active;
    return !!this.port.inlineText.composing || (active?.providerKey===storyWorkType && this.hasLocalComposition(active as StoryBrowseInstance));
  }

  workingClosePlan(instance: StoryBrowseInstance): AuthorWorkbenchClosePlan | undefined {
    const session = this.port.workbench.session;
    const copies = this.port.runtime()?.workingCopies;
    const active = this.port.open() && this.activeBrowseInstance.state === instance.state;
    const source = active ? this.workingTargetSource() : undefined;
    const target = source ? this.state.target : instance.state.document?.target;
    const selected = instance.state.snapshot.sourceSelection;
    const packId = source?.copy.recordId ?? (selected?.startsWith('pack:') ? selected.slice(5) : instance.state.document?.packId);
    const copy = packId && copies?.get(packId);
    const accepted = this.workingSaveSession.acceptedAction(instance.state);
    const pendingNeo=()=>this.hasLocalInput(instance);
    const pendingError=()=>new Error('此 Story 标签仍有未提交输入，请取消关闭后修正或明确放弃。');
    if (!session || !copies || !target || !packId || !copy || !accepted || !copies.isDirty(packId)
      || accepted.copies!==copies||accepted.key !== this.workingSaveKey({ copies, copy, ...target })
      || (copies.savedRevision(packId) ?? -1) >= accepted.copy.revision) {
      if(pendingNeo())return {localInput:true,save:async()=>{throw pendingError();}};
      return;
    }
    const lease = new AuthorViewSave(copies);
    let flight: Promise<AuthorViewSaveResult> | undefined;
    let waitingCopy: PackWorkingCopy | undefined;
    const resourceKey = instance.resourceKey;
    const same = () => {
      const view = this.port.browseInstances.get(instance.id);
      return this.port.workbench.session === session && view?.state === instance.state && view.resourceKey === resourceKey;
    };
    return {
      // Rejected NEO text is not an accepted file action and cannot be
      // represented as a successfully saved revision.
      localInput: pendingNeo(),
      cancelWait: () => lease.dispose(),
      save: async (observer): Promise<AuthorViewSaveResult> => {
        if(pendingNeo())throw pendingError();
        const copy = waitingCopy ?? accepted.copy;
        if (!same()) throw new Error('原作者文件会话已变化，请重新打开。');
        if (!flight && copies.get(packId) !== copy) return { kind: 'fenced', copy, retryable: false,
          message: '此页受理后同包又产生了更新的工作稿。请先使用普通保存处理当前版本，或保留工作稿并关闭。' };
        if (flight) {
          if (lease.state(copy).kind === 'checking') void lease.retry(copy, observer);
          return flight;
        }
        if (!this.readWorkingTarget({ copies, copy, ...target })) throw new Error('当前声明已移动、缺失或不唯一，请重新打开。');
        waitingCopy = copy;
        const inputGeneration = this.workingSaveSession.inputGeneration(instance.state);
        const current = () => same() && observer.current() && copies.get(packId) === copy
          && this.workingSaveSession.inputGeneration(instance.state) === inputGeneration;
        const scoped = { current, publish: observer.publish };
        const state = lease.state(copy);
        const requested = state.kind === 'failed' || state.kind === 'checking' ? lease.retry(copy, scoped) : lease.save(copy, scoped);
        const pending = requested.then<AuthorViewSaveResult>(result => result.kind === 'saved' && !current()
          ? { kind: 'fenced', copy, retryable: false, message: '较早修订已保存，较新的输入仍在。请重新保存后再关闭。' } : result)
          .finally(() => { flight = undefined; waitingCopy = undefined; });
        flight = pending;
        return pending;
      },
    };
  }

  workingFileVersionTarget(): AuthorFileVersionTarget | undefined {
    if (!this.port.open() || this.state.storageBlocked || this.state.preview) return;
    const runtime = this.port.runtime();
    const working = this.readWorkingTarget();
    if (!runtime || !working) return;
    const owner = this.activeBrowseInstance.state;
    const session = this.port.workbench.session;
    const key = this.workingSaveKey(working);
    const selection = this.state.sourceSelection;
    const revision = this.packQuery.getRunningPackRevision?.();
    const generation = this.workingSaveSession.inputGeneration(owner),visit=this.visitGeneration;
    const same = () => this.visitGeneration===visit&&this.port.workbench.session === session && this.port.open() && this.activeBrowseInstance.state === owner
      && !this.state.storageBlocked && !this.state.preview && this.state.target?.id === working.id
      && this.state.target.kind === working.kind && this.state.sourceSelection === selection
      && this.packQuery.getRunningPackRevision?.() === revision && authorPackAvailable(this.packQuery, working.copy.recordId);
    const mod = editorPackSources(this.packQuery).find(pack => pack.packRecordId === working.copy.recordId)?.modName;
    const contentId = contentIdForDeclaration(mod, { table:working.row.table, key:working.id, value:working.row.value });
    if (!contentId) return;
    return { runtime, copy: working.copy, path: working.path, isCurrent: same, contentId, contentValue: working.row.value,
      historyBlocked: () => this.currentComposing ? '请先完成当前输入法组字，再查看历史版本。' : undefined,
      replacementBlocked: () => this.hasLocalInput(this.activeBrowseInstance) || this.workingSaveSession.inputGeneration(owner) !== generation ? '请先结束或处理此页正在编辑的输入。' : undefined,
      onChanged: next => {
        if (same()) this.workingSaveSession.recordAction(owner,key,next,working.copies);
        this.port.refresh();
      } };
  }

  readWorkingTarget(source = this.workingTargetSource()) {
    if (!source || !authorPackAvailable(this.packQuery,source.copy.recordId)) return undefined;
    try {
      const files = workingEntityFiles(source.copy, source.kind === 'story' ? ['stories'] : source.table ? [source.table] : ['activeStories', 'passiveStories'], source.id);
      const matches = files.flatMap(file => file.rows.filter(row => row.id === source.id).map(row => ({ path: file.path, row })));
      if (matches.length === 1) {
        const { path, row } = matches[0];
        const hasPending = (field: string) => source.copy.fieldInputs?.some(input =>
          input.path === path && input.table === row.table && input.id === row.id && input.field === field);
        return { ...source, path, row, hasPending };
      }
    } catch { /* The file editor reports syntax errors and remains the editing surface. */ }
    return undefined;
  }

  packSource(id: string): StoryDraft['packSource'] {
    const entry = this.storyPackEntries().find(pack => (pack.packRecordId ?? pack.id) === id);
    return entry && storyPackSource(entry);
  }

  draftSaveAllowed(draft: StoryDraft): boolean {
    if (this.packQuery.isPackInteractionBlocked?.()) return false;
    if (this.workingCopyOwnsDraft(draft)) return false;
    if (!this.state.sourceOptions) return true;
    const source = draft.packSource;
    if (source && this.state.parkedDrafts?.some(other => other.draftId !== draft.draftId && (other.dirty || other.persisted)
      && (other.packSource?.packRecordId ?? other.targetPackId) === source.packRecordId && other.entryOnly === draft.entryOnly
      && (other.sourceId ?? other.document.id) === (draft.sourceId ?? draft.document.id))) return false;
    if (!source || draft.targetPackId !== source.packRecordId || this.state.sourceSelection?.startsWith('draft:')) return false;
    if (runtimePackId(this.packQuery, source.modName) !== source.packRecordId) return false;
    const pack = this.storyPackEntries().find(item => (item.packRecordId ?? item.id) === source.packRecordId);
    return Boolean(pack?.editingMode === 'editing' && (!source.digest || source.digest === pack.contentDigest)
      && (!this.state.sourceSelection || this.state.sourceSelection === `pack:${source.packRecordId}`));
  }

  workingCopyOwnsDraft(draft: StoryDraft): boolean {
    const copies = this.port.runtime()?.workingCopies;
    return [draft.targetPackId, draft.packSource?.packRecordId].some(id => id !== undefined && copies?.owns(id));
  }

  persist(state = this.state, force = false): boolean {
    if (this.port.legacyRetired()) return true;
    return this.port.persistence.save(state, force, draft => this.workingCopyOwnsDraft(draft) ? 'read-only' : this.draftSaveAllowed(draft));
  }

  loadDraftPersistence(): void {
    if (this.loaded) return;
    if (!this.port.legacyRetired()) this.port.persistence.load(this.state);
    this.loaded = true;
  }

  refreshPackSource(packId: string, previousDigest?: string, source = this.packSource(packId)): void {
    if (!source) return;
    for (const draft of [...this.state.drafts, ...(this.state.parkedDrafts ?? [])]) {
      if (draft.packSource?.packRecordId !== packId || draft.packSource.digest !== previousDigest) continue;
      draft.packSource = source;
      if (draft.persisted) draft.dirty = true;
    }
    if (this.port.open()) this.syncSource(true);
  }

  draftInLoadedSource(draft:StoryDraft,source:StoryDraft['packSource'],editable:boolean):boolean{
    return this.sourceSession.draftInLoadedSource(draft,source,editable);
  }

  readScopedSource(source:StoryPackSource,view:'prototype'|'effective'='prototype'){
    return this.sourceSession.readScopedSource(source,view);
  }

  draftMatchesRecord(draft: StoryDraft, entry: StoryPackEntry | undefined): boolean {
    return Boolean(entry && this.draftInLoadedSource(draft, storyPackSource(entry), entry.editingMode === 'editing'));
  }

  syncSource(force=false):void{this.sourceSession.sync(force);}

  selectSource(selection: string): void {
    if(hasUnconfirmedAuthorInput())return;
    if (selection === (this.state.sourceSelection ?? '')) return;
    if (selection.startsWith('pack:') && !this.packSource(selection.slice(5))) {
      this.state.sourceWarning = '该数据包未载入。请先在数据包管理中应用。';
      this.port.refresh();
      return;
    }
    if (!this.prepareTransition()) return;
    this.visitGeneration = Symbol();this.sourceSession.advanceVisit();
    this.port.closeTools('source');
    const state = this.state;
    const previous = currentAuthoringDraft(state);
    this.rememberVisit();
    this.sourceVisits.set(state.sourceSelection ?? '', { visits: state.visits, index: state.visitIndex });
    const history = this.sourceVisits.get(selection);
    state.sourceSelection = selection || undefined;
    state.suspendedDraftId = undefined; state.prototypeDocument = undefined;
    state.targetPackId = selection.startsWith('pack:') ? selection.slice(5) : undefined;
    state.target = null; state.selectedNodeId = null; state.insertionBeforeNodeId = null;
    state.visits = history?.visits ?? []; state.visitIndex = history?.index ?? -1;
    if (!this.port.advanced()) {
      this.port.explorer.clearFilters('story', ['init'], ['stories', 'entries']);
    }
    this.syncSource(true);
    const draft = state.drafts.find(item => selection === `draft:${item.draftId}` || item === previous
      || item.entryOnly === previous?.entryOnly && item.document.id === previous?.document.id);
    if (draft) {
      state.target = draft.entryOnly ? { kind: 'entry', id: draft.entryOnly } : { kind: 'story', id: draft.document.id };
      this.pushVisit(); this.syncSource();
    } else {
      const last = state.visits[state.visitIndex]?.target;
      if (last && this.hasTarget(last)) this.browseTarget(last, state.visitIndex);
      else if (previous && this.registry.stories.has(previous.document.id)) this.browseTarget({ kind: 'story', id: previous.document.id });
    }
    if (state.target) this.syncBrowseInstanceIdentity();
    this.port.refresh();
  }

  selectDocument(key: string): boolean {
    if (this.state.suspendedDraftId) {
      const sourceId = key.startsWith('source:') ? key.slice(7) : key;
      if (!this.readPrototypeDocument(sourceId)) return false;
      this.state.target = { kind: 'story', id: sourceId };
      this.state.selectedNodeId = null; this.state.insertionBeforeNodeId = null;
      return true;
    }
    if (!selectStory(this.state, key, this.registry.stories)) return false;
    const draft = currentDraft(this.state)!;
    if (this.state.sourceOptions && !draft.packSource && !this.state.sourceSelection?.startsWith('draft:')) {
      const mod = this.registry.storyDirectoryContentOwner(draft.document.id, 'story') ?? draft.document.id.split(':')[0];
      this.bindDraftSource(draft, mod);
    }
    return true;
  }

  readPrototypeDocument(storyId: string): boolean {
    const view = createStoryEditorState();
    if (!selectStory(view, `source:${storyId}`, this.registry.stories)) {
      this.state.prototypeDocument = undefined;
      return false;
    }
    const document = currentDraft(view)!;
    document.draftId = `prototype:${storyId}`;
    hydrateStoryAuthoring(document, this.registry);
    this.state.prototypeDocument = document;
    return true;
  }

  bindDraftSource(draft: StoryDraft, mod?: string): void {
    const scope = this.state.sourceSelection;
    const selected = scope?.startsWith('pack:') ? this.packSource(scope.slice(5)) : undefined;
    const id = mod && (scope ? selected?.modName === mod ? selected.packRecordId : undefined : this.packQuery.getRunningStoryPackId?.(mod));
    if (id) {
      draft.packSource = this.packSource(id);
      const pack = this.storyPackEntries().find(item => (item.packRecordId ?? item.id) === id);
      if (pack?.editingMode === 'editing') draft.targetPackId = id;
    } else draft.viewSource = scope ?? '';
  }

  selectEntryDocument(entry: StoryEntryDef): boolean {
    if (this.state.suspendedDraftId) return this.readPrototypeDocument(entry.storyId);
    const drafts = this.state.drafts;
    if (drafts.some(draft => draft.entryOnly === entry.id)) return true;
    const entryMod = this.registry.storyDirectoryContentOwner(entry.id);
    const existing = drafts.some(draft => [...(draft.authoring?.activeStories ?? []), ...(draft.authoring?.passiveStories ?? [])].some(row => row.id === entry.id));
    if (existing && (!this.state.sourceOptions || !entryMod)) return true;
    const storyMod = this.registry.storyDirectoryContentOwner(entry.storyId, 'story');
    const key = this.storyKey(entry.storyId);
    if (this.state.sourceOptions && (!key || entryMod && entryMod !== storyMod)) {
      const table = this.registry.activeStories.has(entry.id) ? 'activeStories' : 'passiveStories';
      const prototype = this.registry.stories.get(entry.storyId);
      const draft: StoryDraft = {
        draftId: crypto.randomUUID(), sourceId: prototype?.id ?? null, entryOnly: entry.id,
        document: prototype ? structuredClone({ ...prototype, nodes: [...prototype.nodes] }) : { id: entry.storyId, name: entry.storyId, nodes: [] },
        authoring: { ...emptyStoryAuthoring(), [table]: [structuredClone(entry)] },
        dirty: false, persisted: false, savedAt: null,
      };
      this.bindDraftSource(draft, entryMod);
      for (const pool of this.registry.passivePools.values()) if (draft.targetPackId && pool.id.startsWith(`${entryMod}:`) && pool.children.some(child => child.id === entry.id)) {
        draft.authoring!.passivePools.push(structuredClone(pool));
      }
      drafts.push(draft);
      return true;
    }
    const linked = key && this.selectDocument(key) ? currentDraft(this.state) : undefined;
    if (!linked) return false;
    hydrateStoryAuthoring(linked, this.registry);
    const active = this.registry.activeStories.get(entry.id);
    const passive = this.registry.passiveStories.get(entry.id);
    if (active || passive) {
      const table = active ? linked.authoring!.activeStories : linked.authoring!.passiveStories;
      if (!table.some(row => row.id === entry.id)) {
        if (active) linked.authoring!.activeStories.push(structuredClone(active));
        else if (passive) linked.authoring!.passiveStories.push(structuredClone(passive));
        if (linked.entryBaseline) linked.entryBaseline[entry.id] = storyEntryDigest(entry);
      }
    }
    return true;
  }

  inspectorScrollKey(): string { return JSON.stringify([this.state.target,this.state.storyInspectorTab]); }

  rememberInspectorScroll(): void {
    if (this.state.target?.kind !== 'story' || this.state.inspectorView !== 'story' && currentNode(this.state)) return;
    this.inspectorTabs.set(this.state.target.id,this.state.storyInspectorTab);
    const body = this.port.root.querySelector<HTMLElement>('.story-editor-right .workspace-column__body');
    if (body) this.inspectorScroll.set(this.inspectorScrollKey(),this.pendingInspectorScroll ?? this.port.scrollPosition('right'));
  }

  restoreInspectorScroll(): void { this.pendingInspectorScroll = this.inspectorScroll.get(this.inspectorScrollKey()) ?? 0; }

  storyKey(storyId: string): string | undefined {
    return this.state.drafts.find(draft => !draft.entryOnly && draft.document.id === storyId)?.draftId
      ?? (this.registry.stories.has(storyId) ? `source:${storyId}` : undefined);
  }

  captureVisit(): StoryEditorVisit | undefined {
    const target = this.state.target;
    if (!target) return;
    return { target: { ...target }, selectedNodeId: this.state.selectedNodeId, insertionBeforeNodeId: this.state.insertionBeforeNodeId,
      centerScroll: this.port.scrollPosition('center'),
      rightScroll: this.pendingInspectorScroll ?? this.port.scrollPosition('right') };
  }

  rememberVisit(): void {
    const visit = this.captureVisit();
    if (!visit) return;
    if (this.state.visitIndex >= 0) this.state.visits[this.state.visitIndex] = visit;
    else { this.state.visits.push(visit); this.state.visitIndex = this.state.visits.length - 1; }
  }

  pushVisit(): void {
    const visit = this.captureVisit();
    if (!visit) return;
    visit.centerScroll = visit.rightScroll = 0;
    this.state.visits.splice(this.state.visitIndex + 1);
    this.state.visits.push(visit);
    if (this.state.visits.length > 50) this.state.visits.shift();
    this.state.visitIndex = this.state.visits.length - 1;
  }

  hasTarget(target: StoryEditorTarget): boolean {
    return target.kind === 'story' ? !!this.storyKey(target.id) : storyEntries(this.state, this.registry.storyEntries).has(target.id)
      || this.state.drafts.some(draft => draft.entryOnly === target.id);
  }

  storyBrowseSource(target: StoryEditorTarget, source: string, registry: typeof this.registry) {
    const bank = [...this.state.drafts, ...(this.state.parkedDrafts ?? [])];
    const owner = registry.storyDirectoryContentOwner(target.id, target.kind) ?? target.id.split(':')[0];
    const selectedRecovery = source.startsWith('draft:') ? bank.find(item => item.draftId === source.slice(6)) : undefined;
    const packScope = source.startsWith('pack:') ? source.slice(5) : selectedRecovery?.packSource?.packRecordId ?? selectedRecovery?.targetPackId;
    const resourcePackId = source.startsWith('draft:') ? packScope : packScope ?? runtimePackId(this.packQuery, owner);
    const recovery = selectedRecovery && storyDraftContains(selectedRecovery, target) ? selectedRecovery : undefined;
    return { resourcePackId, documentSource: source, documentPackId: resourcePackId, recovery };
  }

  browseTarget(target: StoryEditorTarget, historyIndex?: number): void {
    if(hasUnconfirmedAuthorInput())return;
    if (!this.hasTarget(target)) return;
    if (historyIndex === undefined && this.state.target?.kind === target.kind && this.state.target.id === target.id) return;
    if (!this.prepareTransition()) return;
    const state = this.state;
    const selection = state.sourceSelection ?? '';
    const nextSource = this.storyBrowseSource(target, selection, this.registry).documentSource || undefined;
    if (state.suspendedDraftId || nextSource !== state.sourceSelection) {
      this.rememberVisit();
      state.target = null;
      state.suspendedDraftId = undefined; state.prototypeDocument = undefined;
      state.sourceSelection = nextSource;
      state.targetPackId = nextSource?.startsWith('pack:') ? nextSource.slice(5) : undefined;
      this.syncSource(true);
    }
    this.selectBrowseTarget(target, historyIndex);
  }

  selectBrowseTarget(target: StoryEditorTarget, historyIndex?: number): void {
    this.visitGeneration = Symbol();
    const neo = this.port.advanced() && editorLayout.state.neo;
    const keepFlagInspector = !neo && this.state.storyInspectorTab === 'flags' && (this.state.inspectorView === 'story' || !currentNode(this.state));
    this.port.closeTools('target');
    this.rememberInspectorScroll();
    this.rememberVisit();
    if(this.state.target?.kind==='entry'){
      const body=this.port.root.querySelector<HTMLElement>('.story-editor-center .neo-story')??this.port.root.querySelector<HTMLElement>('.story-editor-center .workspace-column__body');
      const scrolls=this.entryTabScroll.get(this.state.target.id)??{};
      scrolls[this.state.entryEditorTab??'basic']=body?.scrollTop??0;
      this.entryTabScroll.set(this.state.target.id,scrolls);
      this.entryTabs.set(this.state.target.id,this.state.entryEditorTab??'basic');
    }
    const visit = historyIndex === undefined
      ? [...this.state.visits].reverse().find(visit => visit.target.kind === target.kind && visit.target.id === target.id)
      : this.state.visits[historyIndex];
    this.port.closeTools('preview');
    if (target.kind === 'story') {
      if (!this.selectDocument(this.storyKey(target.id)!)) return;
      this.state.targetPackId = currentDraft(this.state)?.targetPackId ?? this.state.targetPackId;
    } else {
      const entry = storyEntries(this.state, this.registry.storyEntries).get(target.id);
      if (entry && !this.selectEntryDocument(entry)) return;
      this.state.target = { ...target };
      this.state.selectedNodeId = null;
      this.state.insertionBeforeNodeId = null;
      this.state.entryEditorTab=neo?editorLayout.viewChoice('entry.center.page'):this.entryTabs.get(target.id)??'basic';
      this.pendingEntryScroll=this.entryTabScroll.get(target.id)?.[this.state.entryEditorTab]??0;
    }
    this.port.resetFocus();
    if (visit && target.kind === 'story') {
      const nodes = currentDraft(this.state)!.document.nodes;
      this.state.selectedNodeId = nodes.some(node => node.id === visit.selectedNodeId) ? visit.selectedNodeId : null;
      this.state.insertionBeforeNodeId = nodes.some(node => node.id === visit.insertionBeforeNodeId) ? visit.insertionBeforeNodeId : null;
    }
    this.state.inspectorView = keepFlagInspector ? 'story' : this.state.selectedNodeId ? 'node' : 'story';
    if (target.kind === 'story') {
      this.state.storyInspectorTab = neo?editorLayout.viewChoice('story.right.inspector'):keepFlagInspector ? 'flags' : this.inspectorTabs.get(target.id) ?? 'overview';
      if(neo)this.state.nodeDesignerTab=editorLayout.viewChoice('story.right.designer');
    }
    this.pendingInspectorScroll = undefined;
    if (historyIndex !== undefined) this.state.visitIndex = historyIndex;
    else this.pushVisit();
    this.pendingVisit = visit;
    if (!this.port.advanced()) this.port.explorerState.auxiliaryTool = undefined;
    if (keepFlagInspector && target.kind === 'story') this.restoreInspectorScroll();
    this.browseStateOwner.state.unavailable = false;
    this.state.notice = null;
    this.syncBrowseInstanceIdentity();
  }

  browseHistory(direction: -1 | 1): void {
    for (let index = this.state.visitIndex + direction; index >= 0 && index < this.state.visits.length; index += direction) {
      const target = this.state.visits[index].target;
      if (this.hasTarget(target)) { this.browseTarget(target, index); return; }
    }
  }

  preparingManagedBrowse = false;

  bindBrowseInputs(owner?: StoryBrowseInstanceState): void {
    this.state.composers = owner?.composers ?? Object.create(null);
    this.state.performanceEditing = owner?.performanceEditing;
  }

  prepareManagedBrowseActivation(instance: import('../workspace/browse-instance-manager').BrowseInstance<EditorBrowseInstanceState>, allowUnavailable = true): (() => void) | undefined {
    if (instance.providerKey !== storyWorkType) return undefined;
    const current = this.port.browseInstances.lastActive(storyWorkType) as StoryBrowseInstance | undefined;
    let previous: ReturnType<typeof captureStoryInstanceState>;
    const restoreBindings = this.captureVisitBindings();
    let candidate: ReturnType<typeof captureStoryBrowseInstanceState>;
    try {
      previous = captureStoryInstanceState(this.state);
      candidate = captureStoryBrowseInstanceState((instance as StoryBrowseInstance).state);
    } catch { return undefined; }
    this.preparingManagedBrowse = true;
    try {
      if (!this.restoreBrowseInstance(instance as StoryBrowseInstance, allowUnavailable)) return undefined;
    } finally { this.preparingManagedBrowse = false; }
    return () => {
      this.sourceSession.advanceVisit();
      restoreBindings();
      restoreStoryInstanceState(this.state, previous);
      restoreStoryBrowseInstanceState((instance as StoryBrowseInstance).state, candidate);
      this.bindBrowseInputs(current?.state);
      this.preparingManagedBrowse = true;
      try { this.syncSource(true); } catch { /* Keep the pre-activation Story state available. */ }
      finally { this.preparingManagedBrowse = false; }
      this.port.refresh();
    };
  }

  /** Prepare the active editor for a change of view. This is not a file-save
   * receipt: accepted actions remain with the author queue and unaccepted
   * inputs remain owned by their browse instance. Old draft sessions still
   * perform their own synchronous recovery write before switching. */
  prepareTransition(): boolean {
    if (!this.port.legacyRetired() && !this.workingTargetSource()) return this.save(false, false);
    if (this.currentComposing) return false;
    this.port.inlineText.finish();
    return !this.currentComposing;
  }

  save(manual = false, refresh = true): boolean {
    if (this.currentComposing) return false;
    this.port.inlineText.finish();
    if (!this.loaded) return true;
    // The public file-save entry is asynchronous; this synchronous recovery
    // method is kept for legacy draft operations. Current navigation uses
    // prepareTransition instead.
    if (manual && this.port.legacyRetired()) return false;
    const draft = currentAuthoringDraft(this.state);
    if (manual && (this.state.suspendedDraftId || draft && !this.draftSaveAllowed(draft))) {
      this.persist();
      this.state.error = this.state.error ?? this.state.readOnlyReason ?? '当前内容无法保存，请打开对应编辑态 Mod。';
      if (refresh && this.port.open()) this.port.refresh();
      return false;
    }
    if (manual && draft && !draft.persisted) draft.dirty = true;
    const saved = this.persist();
    if (refresh && this.port.open()) this.port.refresh();
    return saved;
  }

  rememberBrowseInstance(): void {
    const active = this.activeBrowseInstance;
    const { state } = this;
    if (active.state.unavailable && !state.target) return;
    this.rememberVisit();
    this.rememberInspectorScroll();
    active.state.snapshot = captureStoryInstanceState(state);
    active.state.scroll = this.port.captureScroll();
    const draft = currentAuthoringDraft(state);
    const suspended = suspendedStoryDraft(state);
    active.state.document = state.target ? {
      target: { ...state.target }, name: storyEditorDocumentName(this.port.context(), state) ?? state.target.id,
      packId: (suspended ?? draft)?.packSource?.packRecordId, draftId: (suspended ?? draft)?.draftId,
    } : undefined;
    active.state.unavailable = false;
    if (state.target) this.syncBrowseInstanceIdentity();
  }

  syncBrowseInstanceIdentity(): void {
    const instance = this.browseStateOwner;
    if (!this.port.browseInstances.get(instance.id)) return;
    const target = this.state.target;
    if (!target) return;
    const draft = suspendedStoryDraft(this.state) ?? currentAuthoringDraft(this.state);
    const source = this.state.sourceSelection ?? '';
    const owner = this.port.registry().storyDirectoryContentOwner(target.id, target.kind) ?? target.id.split(':')[0];
    const packId = source.startsWith('pack:') ? source.slice(5)
      : draft?.packSource?.packRecordId ?? runtimePackId(this.packQuery, owner);
    const identity = storyBrowseIdentity(target, source, packId);
    const name = target.kind === 'story'
      ? (this.state.prototypeDocument ?? draft)?.document.name ?? this.registry.stories.get(target.id)?.name ?? target.id : target.id;
    const current = this.port.browseInstances.get(instance.id);
    if (draft && (draft.dirty || draft.persisted)) identity.reuseKey = storyBrowseIdentity(target, `draft:${draft.draftId}`).reuseKey;
    const authoring = (this.state.prototypeDocument ?? currentAuthoringDraft(this.state))?.authoring;
    const entry = target.kind === 'entry' ? authoring?.activeStories.find(row => row.id === target.id)
      ?? authoring?.passiveStories.find(row => row.id === target.id) ?? this.registry.storyEntries.get(target.id) : undefined;
    const entryType=storyEntryType(entry);
    const hint=source.startsWith('draft:')||draft&&(draft.dirty||draft.persisted)?undefined:browsePackHint(this.packQuery,packId);
    if(hint) identity.reuseKey=browseContentKey(hint.modName,target.kind==='story'?'stories':target.table??(entryType==='active'?'activeStories':entryType==='passive'?'passiveStories':'entry'),target.id,hint.recordId);
    const presentation = {...storyBrowseInstancePresentation(name, target, entryType),...((current?.sourceNotice)?{status:current.sourceNotice}:{})};
    if (current?.resourceKey === identity.resourceKey && current.reuseKey === identity.reuseKey
      && current.packHint?.recordId===hint?.recordId&&current.packHint?.digest===hint?.digest
      && current.presentation.title === name && current.presentation.kind === target.kind && current.presentation.icon === presentation.icon) return;
    const updated = this.port.browseInstances.update(instance.id, {
      ...identity,packHint:hint,
      ...(current?.target?.view === 'blank' ? { target: undefined } : {}),
      presentation,
    });
    if (!updated.ok) throw new Error(updated.message);
    if ((current?.resourceKey !== identity.resourceKey || current?.target?.view === 'blank')
      && !this.port.workbench.transitionInProgress) this.port.workbench.saveDescriptions();
  }

  restoreBrowseInstance(next: StoryBrowseInstance, allowUnavailable: boolean): boolean {
    if (this.state.preview) return false;
    const current = this.port.browseInstances.lastActive(storyWorkType) as StoryBrowseInstance | undefined;
    let previous: ReturnType<typeof captureStoryInstanceState>;
    const restoreBindings = this.captureVisitBindings();
    let nextPrevious: ReturnType<typeof captureStoryBrowseInstanceState>;
    try { previous = captureStoryInstanceState(this.state); }
    catch { return false; }
    try { nextPrevious = captureStoryBrowseInstanceState(next.state); }
    catch { return false; }
    try {
      if (this.port.browseInstances.active?.providerKey === storyWorkType) this.rememberBrowseInstance();
      this.activatingBrowseInstance = next;
      this.visitGeneration = Symbol();this.sourceSession.advanceVisit();
      if (!this.preparingManagedBrowse) {
        this.port.closeTools('restore');
      }
      this.pendingVisit = undefined;
      this.pendingEntryScroll = undefined;
      this.pendingInspectorScroll = undefined;
      this.port.resetRestoreFocus();
      const { state } = this;
      const previousSource = state.sourceSelection;
      const snapshot = next.state.snapshot;
      restoreStoryInstanceState(state, snapshot);
      this.bindBrowseInputs(next.state);
      state.target = null;
      state.entryPoolContext = undefined;
      this.syncSource(state.sourceSelection !== previousSource);

      const document = next.state.document;
      if (document) {
        const cached = [...state.drafts, ...(state.parkedDrafts ?? [])].find(draft => draft.draftId === document.draftId);
        const target = cached && document.target.kind === 'story'
          ? { kind: 'story' as const, id: state.suspendedDraftId ? cached.sourceId ?? cached.document.id : cached.document.id } : document.target;
        const owner = this.registry.storyDirectoryContentOwner(target.id, target.kind) ?? target.id.split(':')[0];
        if (cached && cached.draftId !== state.suspendedDraftId && state.parkedDrafts?.includes(cached)) {
          state.sourceSelection = `draft:${cached.draftId}`;
          state.targetPackId = undefined;
          this.syncSource(true);
        }
        const restoredDraftSource = cached?.packSource && snapshot.sourceSelection === `draft:${cached.draftId}`
          && state.sourceSelection === `pack:${cached.packSource.packRecordId}`;
        const sourceScopeAvailable = restoredDraftSource || state.sourceSelection === snapshot.sourceSelection
          && (snapshot.sourceSelection?.startsWith('pack:')
            ? !document.packId || snapshot.sourceSelection.slice(5) === document.packId
            : !document.packId || runtimePackId(this.packQuery, owner) === document.packId);
        const available = sourceScopeAvailable
          || Boolean(cached && state.sourceSelection === `draft:${cached.draftId}` && state.drafts.includes(cached));
        if (available && (cached && state.sourceSelection === `draft:${cached.draftId}`
          ? storyDraftContains(cached, target) : this.hasTarget(target))) {
          if (target.kind === 'story') {
            const key = this.storyKey(target.id);
            if (!key || !this.selectDocument(key)) throw new Error('The Story target could not be restored.');
          } else {
            const entry = storyEntries(state, this.registry.storyEntries).get(target.id);
            if (entry && !this.selectEntryDocument(entry)) throw new Error('The Entry target could not be restored.');
            state.target = target;
          }
        }
        next.state.unavailable = !state.target;
        if (next.state.unavailable) {
          if (!allowUnavailable) throw new Error('The requested Story resource is unavailable.');
          state.notice = next.packHint ? '当前数据包中没有找到这项内容，或声明尚不可用。' : '此实例的内容或来源不可用。载入原资料后可再次选择该实例。';
        } else {
          state.visits = captureStoryInstanceState(snapshot).visits;
          state.visitIndex = snapshot.visitIndex;
          if (target.id !== document.target.id) {
            state.visits = state.visits.map(visit => visit.target.kind === document.target.kind && visit.target.id === document.target.id
              ? { ...visit, target } : visit);
            document.target = target;
          }
          const nodes = currentDraft(state)?.document.nodes ?? [];
          state.selectedNodeId = nodes.some(node => node.id === snapshot.selectedNodeId) ? snapshot.selectedNodeId : null;
          state.insertionBeforeNodeId = nodes.some(node => node.id === snapshot.insertionBeforeNodeId) ? snapshot.insertionBeforeNodeId : null;
          this.syncSource();
        }
      }
      this.restoreInstanceScroll = { ...next.state.scroll };
      if(this.port.advanced()&&editorLayout.state.neo&&state.target){
        if(state.target.kind==='entry'){
          const tab=editorLayout.viewChoice('entry.center.page');
          if(state.entryEditorTab!==tab)this.restoreInstanceScroll.center=this.entryTabScroll.get(state.target.id)?.[tab]??0;
          state.entryEditorTab=tab;
        }else{
          const tab=editorLayout.viewChoice('story.right.inspector');
          const changed=state.storyInspectorTab!==tab;
          const designer=editorLayout.viewChoice('story.right.designer');
          const designerChanged=state.nodeDesignerTab!==designer;
          state.storyInspectorTab=tab;state.nodeDesignerTab=designer;
          if(state.inspectorView==='node'?designerChanged:changed)
            this.restoreInstanceScroll.right=state.inspectorView==='node'?0:this.inspectorScroll.get(this.inspectorScrollKey())??0;
        }
      }
      if (state.target && this.port.browseInstances.get(next.id)) this.syncBrowseInstanceIdentity();
      return true;
    } catch {
      this.activatingBrowseInstance = undefined;
      restoreBindings();
      restoreStoryInstanceState(this.state, previous);
      restoreStoryBrowseInstanceState(next.state, nextPrevious);
      this.bindBrowseInputs(current?.state);
      try { this.syncSource(true); } catch { /* Keep the prior usable session if source refresh also fails. */ }
      this.port.refresh();
      return false;
    } finally {
      this.activatingBrowseInstance = undefined;
    }
  }

  clearClosedView(): void {
    this.visitGeneration = Symbol();this.sourceSession.advanceVisit();
    this.releaseWorkingSave();
    this.bindBrowseInputs();
    this.state.target = null;
    this.state.visits = [];
    this.state.visitIndex = -1;
    this.state.selectedNodeId = null;
    this.state.insertionBeforeNodeId = null;
  }

  prototypePackSource(draft: StoryDraft): StoryPackSource | undefined {
    if (draft.packSource) return draft.packSource;
    const id = draft.sourceId ?? draft.document.id;
    const owner = this.port.registry().storyDirectoryContentOwner(id, 'story');
    const record = owner && runtimePackId(this.packQuery, owner);
    return record ? this.packSource(record) : undefined;
  }
}
