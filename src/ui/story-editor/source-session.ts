import type { PackCatalogReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import type { StoryPackSource } from '../../arona-clicker/contracts/runtime/story-authoring';
import type { ContentCatalogQueryPort } from '../../arona-clicker/contracts/runtime/content-catalog';
import { cachedWorkingProject, readWorkingProject, workingPackSource, type PackWorkingCopies, type PackWorkingCopy } from '../../data-services/datapack/working-copy';
import { formatProjectDiagnostic } from '../../data-services/datapack/project-source';
import { ImageStore } from '../../data-services/assets/image-store';
import { isPackImagePath,readPackImage } from '../../data-services/datapack/pack-parser';
import { PicService } from '../../data-services/assets/pic-service';
import { authorPackAvailable, runtimePackAvailable, runtimePackId } from '../workspace/runtime-pack-source';
import { currentAuthoringDraft, type StoryDraft, type StoryEditorState, type StoryEditorTarget } from './model';
import { runningStoryPacks, storyDatapackFromProject, storyPackCatalog, storyPackSource } from './pack-source';

type SourceCopies = Pick<PackWorkingCopies,'get'|'owns'|'isAuthorView'|'subscribe'>;
type SourceQuery = Partial<Pick<PackCatalogReadModel,'getPackCatalog'|'getPackRecord'|'getStoryPackSources'|
  'getRunningPackRevision'|'isPackInteractionBlocked'|'getRunningPackSources'|'getRunningPackId'|'getRunningStoryPackId'>>;
interface SourceSessionPorts {
  readonly state:StoryEditorState;
  query():SourceQuery;
  copies():SourceCopies|undefined;
  session():object|undefined;
  activeBrowseId():string|undefined;
  requestedBrowseId():string|undefined;
  alive():boolean;
  advanced():boolean;
  liveRegistry():ContentCatalogQueryPort;
  runtimeChanged():void;
  prototypePackSource(draft:StoryDraft):StoryPackSource|undefined;
  workingTargetExists():boolean;
  draftSaveAllowed(draft:StoryDraft):boolean;
  closeInvalidSource():void;
  markUnavailable(draft:StoryDraft,target:StoryEditorTarget):void;
  readPrototypeDocument(id:string):boolean;
  releaseSave():void;
  refreshProjection():void;
  reportReadError(error:unknown):void;
}
type SourceLease={session:object;copies:SourceCopies;packRecordId:string;unsubscribe:()=>void};
type ReadLease={session:object;copies:SourceCopies;instance:string|undefined;revision:number|undefined;epoch:number};

/** One active Story source projection over the actual draft bank and mounted browse state.
 * A change of workbench or working-copy owner invalidates all old callbacks and caches. */
export class StorySourceSession {
  private subscription?:SourceLease;
  private owner?:{session:object|undefined;copies:SourceCopies|undefined};
  private epoch=0;
  private readonly reads=new WeakMap<PackWorkingCopy,ReadLease>();
  private readonly workingImages=new WeakMap<PackWorkingCopy,Awaited<ReturnType<typeof readPackImage>>[]>();
  private readonly imageFiles=new WeakMap<PackWorkingCopy['baseline'][number],ReturnType<typeof readPackImage>>();
  private lastGoodWorkingStoryCatalog=new Map<string,ReturnType<typeof storyPackCatalog>>();
  private projectedWorkingCopy?:PackWorkingCopy;
  private projectedWorkingProject?:ReturnType<typeof cachedWorkingProject>;
  private projectedWorkingImages?:Awaited<ReturnType<typeof readPackImage>>[];
  private liveRegistry?:ContentCatalogQueryPort;
  private livePackRevision?:number;
  private packCatalogSignature?:string;
  constructor(private readonly ports:SourceSessionPorts){}
  private get packQuery(){return this.ports.query();}
  private get hasRuntimePackSources():boolean{
    const query=this.packQuery;
    return Boolean((query.getRunningPackId||query.getRunningStoryPackId)&&query.getStoryPackSources);
  }
  private storyPackEntries(){return runningStoryPacks(this.packQuery,this.packQuery.getPackCatalog?.());}
  private reconcileLifetime():void{
    const session=this.ports.session(),copies=this.ports.copies();
    if(this.owner?.session===session&&this.owner?.copies===copies)return;
    this.releaseWorkingSource();
    this.owner={session,copies};
    this.clearProjectionIdentity();
  }
  private clearProjectionIdentity():void{
    this.lastGoodWorkingStoryCatalog.clear();
    this.projectedWorkingCopy=undefined;this.projectedWorkingProject=undefined;
    this.liveRegistry=undefined;this.livePackRevision=undefined;this.packCatalogSignature=undefined;
  }
  /** An older read may still fill the immutable copy cache, but it cannot
   * publish to a later visit, including a return to the same browse ID. */
  advanceVisit():void {
    this.epoch++;
    this.projectedWorkingCopy=undefined;
    this.projectedWorkingProject=undefined;
  }
  /** End the actual workbench lifetime without discarding the shared author draft. */
  releaseSession():void{
    this.releaseWorkingSource();
    this.owner=undefined;this.clearProjectionIdentity();
  }
  observesCurrentRecord(recordId:string):boolean {
    const lease=this.subscription;
    return Boolean(lease&&lease.packRecordId===recordId&&lease.session===this.ports.session()&&lease.copies===this.ports.copies());
  }
  observeWorkingSource(packRecordId:string):void{
    this.reconcileLifetime();
    const session=this.ports.session(),copies=this.ports.copies();
    if(!this.ports.alive()||!session||!copies?.owns(packRecordId))return;
    if(this.subscription?.session===session&&this.subscription.copies===copies&&this.subscription.packRecordId===packRecordId)return;
    this.releaseWorkingSource(false);
    const lease:SourceLease={session,copies,packRecordId,unsubscribe:()=>{}};
    lease.unsubscribe=copies.subscribe(packRecordId,()=>{
      if(this.subscription===lease&&this.ports.alive()&&this.ports.session()===session&&this.ports.copies()===copies)this.ports.refreshProjection();
    });
    this.subscription=lease;
  }
  releaseWorkingSource(alsoReleaseSave=true,invalidateReads=true):void{
    if(alsoReleaseSave)this.ports.releaseSave();
    if(invalidateReads)this.epoch++;
    const old=this.subscription;this.subscription=undefined;
    old?.unsubscribe();
  }
  private requestProject(copy:PackWorkingCopy,packRecordId:string,revision:number|undefined):void{
    const session=this.ports.session(),copies=this.ports.copies(),instance=this.ports.requestedBrowseId();
    if(!session||!copies)return;
    const epoch=this.epoch,old=this.reads.get(copy);
    if(old&&old.session===session&&old.copies===copies&&old.instance===instance&&old.revision===revision&&old.epoch===epoch)return;
    const lease:ReadLease={session,copies,instance,revision,epoch};this.reads.set(copy,lease);
    const current=()=>this.reads.get(copy)===lease&&this.epoch===epoch&&this.ports.alive()&&this.ports.session()===session
      &&this.ports.activeBrowseId()===instance&&this.ports.copies()===copies&&copies.get(copy.recordId)===copy
      &&authorPackAvailable(this.packQuery,packRecordId);
    const project=readWorkingProject(copy);
    const assetFiles=copy.baseline.filter(file=>isPackImagePath(file.path));
    const pending=assetFiles.length ? Promise.all([project,workingPackSource(copy,false).list().then(entries=>Promise.all(assetFiles.map(file=>{
      const entry=entries.find(row=>row.path===file.path)!;
      if(Object.prototype.hasOwnProperty.call(copy.changes,file.path))return readPackImage(entry);
      let image=this.imageFiles.get(file);
      if(!image){image=readPackImage(entry).catch(error=>{this.imageFiles.delete(file);throw error;});this.imageFiles.set(file,image);}
      return image;
    })))]).then(([,images])=>{this.workingImages.set(copy,images);}) : project;
    void pending.then(()=>{
      const accepts=current();if(this.reads.get(copy)===lease)this.reads.delete(copy);
      if(accepts)this.ports.refreshProjection();
    },error=>{
      const accepts=current();if(this.reads.get(copy)===lease)this.reads.delete(copy);
      if(accepts)this.ports.reportReadError(error);
    });
  }

  draftInLoadedSource(draft: StoryDraft, source: StoryDraft['packSource'], editable: boolean): boolean {
    return Boolean(source && draft.packSource?.packRecordId === source.packRecordId
      && (!draft.dirty && !draft.persisted || editable && draft.targetPackId === source.packRecordId
        && !this.ports.copies()?.owns(source.packRecordId))
      && (!draft.packSource.digest || draft.packSource.digest === source.digest));
  }

  readScopedSource(source: StoryPackSource, view: 'prototype' | 'effective' = 'prototype') {
    this.reconcileLifetime();
    const revision = this.packQuery.getRunningPackRevision?.();
    if (!authorPackAvailable(this.packQuery, source.packRecordId)
      && !runtimePackAvailable(this.packQuery, source.packRecordId, revision)) return undefined;
    const copies = this.ports.copies();
    const copy = view === 'effective' ? copies?.get(source.packRecordId) : undefined;
    if (copy) {
      const project = cachedWorkingProject(copy);
      const authorOwned = copies?.isAuthorView(copy.recordId);
      const fallbackCatalog = () => authorOwned ? storyPackCatalog([]) : this.lastGoodWorkingStoryCatalog.get(copy.recordId)
        ?? storyPackCatalog(this.packQuery.getPackRecord?.(copy.recordId)?.datapack
          ? [this.packQuery.getPackRecord(copy.recordId)!.datapack] : []);
      const images=this.workingImages.get(copy)??(copy.baseline.some(file=>isPackImagePath(file.path))?undefined:[]);
      if (!project||!images) this.requestProject(copy,source.packRecordId,revision);
      if (!project) {
        return { sourceRegistry: fallbackCatalog(), sourcePics: new PicService(new Map(), new ImageStore()),
          sourceWarning: '正在读取当前工作文件。' };
      }
      // Image decoding must never hide already indexed Story/Entry declarations
      // or prevent an existing logical browse tab from binding its current source.
      // Keep the working root authoritative, including deletions. Only the runtime's
      // fixed dependency records or exact author copies supply external assets.
      const resolved = authorOwned ? (() => {
        const entries=this.packQuery.getPackCatalog?.().entries??[];
        const visited=new Set([source.modName]);
        const datapacks: ReturnType<typeof storyDatapackFromProject>[]=[];
        const images:{manifest:{modName:string};images:{path:string;url:string}[]}[]=[];
        const issues:string[]=[];
        const visit=(mod:string)=>{
          if(visited.has(mod))return;
          visited.add(mod);
          const matches=entries.filter(entry=>entry.modName===mod);
          const id=matches.length===1?(matches[0].packRecordId??matches[0].id):runtimePackId(this.packQuery,mod);
          const record=id&&this.packQuery.getPackRecord?.(id);
          if(!record){issues.push('依赖来源不可唯一确定：'+mod);return;}
          record.manifest.dependencies.forEach(visit);
          const work=copies?.get(id!);
          const project=work&&cachedWorkingProject(work);
          if(work&&!project){issues.push('依赖工作文件正在读取：'+mod);return;}
          datapacks.push(project?storyDatapackFromProject(project,mod):record.datapack);
          images.push({manifest:{modName:mod},images:[...(work?this.workingImages.get(work)??[]:record.images??[])]});
        };
        visit('base');source.dependencies.forEach(visit);
        return {datapacks,images,issues};
      })() : source.dependencies.length ? this.packQuery.getStoryPackSources?.(source, view) : undefined;
      const dependencies = resolved?.datapacks.filter(pack => (pack.modName ?? 'base') !== source.modName) ?? [];
      const working = storyDatapackFromProject(project, source.modName);
      const local = storyPackCatalog([working]);
      const references = dependencies.length ? storyPackCatalog([...dependencies, working]) : local;
      const scoped = {...local, npcs: references.npcs, characterVariants: references.characterVariants, pics: references.pics};
      if (project.status !== 'complete') return { sourceRegistry: authorOwned
        ? scoped : fallbackCatalog(),
        sourcePics: new PicService(new Map(), new ImageStore()),
        sourceWarning: project.diagnostics.map(formatProjectDiagnostic).join('；') || '工作文件不完整。' };
      const sourceRegistry = scoped;
      this.lastGoodWorkingStoryCatalog.set(copy.recordId, sourceRegistry);
      const sourcePics = new PicService(sourceRegistry.pics, new ImageStore());
      sourcePics.register(source.modName,images??[]);
      for (const pack of resolved?.images ?? []) {
        if (pack.manifest.modName !== source.modName) sourcePics.register(pack.manifest.modName, pack.images);
      }
      return { sourceRegistry, sourcePics, sourceWarning: [!images?'正在读取图片资源。':undefined,...(resolved?.issues??[])].filter(Boolean).join('；') || undefined };
    }
    const resolved = this.packQuery.getStoryPackSources?.(source, view);
    const sourceRegistry = storyPackCatalog(resolved?.datapacks ?? []);
    const sourcePics = new PicService(sourceRegistry.pics, new ImageStore());
    for (const pack of resolved?.images ?? []) sourcePics.register(pack.manifest.modName, pack.images);
    return { sourceRegistry, sourcePics, sourceWarning: resolved?.issues.join(' ') || undefined };
  }

  sync(force = false): void {
    this.reconcileLifetime();
    const query = this.packQuery;
    if (!this.hasRuntimePackSources) return;
    const catalog = query.getPackCatalog?.();
    const loaded = this.storyPackEntries();
    const sources = new Map(loaded.map(entry => {
      const source = storyPackSource(entry);
      return [source.packRecordId, source] as const;
    }));
    const editing = new Set(loaded.filter(entry => entry.editingMode === 'editing').map(entry => entry.packRecordId ?? entry.id));
    const state = this.ports.state;
    let selection = state.sourceSelection ?? '';
    const bank = [...state.drafts, ...(state.parkedDrafts ?? [])];
    const selectedDraft = selection.startsWith('draft:') ? bank.find(draft => draft.draftId === selection.slice(6)) : undefined;
    if (this.ports.advanced() && selectedDraft?.packSource && this.draftInLoadedSource(selectedDraft,
      sources.get(selectedDraft.packSource.packRecordId), editing.has(selectedDraft.packSource.packRecordId))) {
      selection = `pack:${selectedDraft.packSource.packRecordId}`;
      state.sourceSelection = selection;
      force = true;
    }
    const previous = currentAuthoringDraft(state);
    const recovery = selection.startsWith('draft:') ? bank.find(draft => draft.draftId === selection.slice(6)) : undefined;
    const suspended = bank.find(draft => draft.draftId === state.suspendedDraftId);
    if (!suspended) { state.suspendedDraftId = undefined; state.prototypeDocument = undefined; }
    const selected = selection.startsWith('pack:') ? sources.get(selection.slice(5)) : undefined;
    const live = this.ports.liveRegistry();
    const revision = query.getRunningPackRevision?.();
    const liveChanged = this.liveRegistry !== live || this.livePackRevision !== revision;
    this.liveRegistry = live;
    this.livePackRevision = revision;
    const signature = JSON.stringify(loaded.map(item => [item.packRecordId ?? item.id, item.contentDigest]));
    const catalogChanged = this.packCatalogSignature !== signature;
    this.packCatalogSignature = signature;
    state.sourceMod = selected?.modName;
    if (liveChanged) {
      this.ports.runtimeChanged();
      if (!selection) { state.visits = []; state.visitIndex = -1; }
    }
    state.sourceOptions = loaded.map(item => {
      const id = item.packRecordId ?? item.id;
      const temporary = item.temporary ?? !catalog?.panes?.some(pane => pane.runtimePackRecordId === id);
      const status = temporary ? '临时载入' : '已应用';
      return { value: `pack:${id}`, group: 'packs', label: `${sources.get(id)!.label} · ${status}` };
    });
    // The immutable working file snapshot and its parsed projection can each change
    // without a Runtime adoption or a new packaged digest.
    const scoped = (suspended && this.ports.prototypePackSource(suspended)) ?? selected ?? recovery?.packSource;
    const copy = !suspended && scoped ? this.ports.copies()?.get(scoped.packRecordId) : undefined;
    const project = copy && cachedWorkingProject(copy);
    const images=copy&&this.workingImages.get(copy);
    const sourceChanged = copy !== this.projectedWorkingCopy || project !== this.projectedWorkingProject || images!==this.projectedWorkingImages;
    this.projectedWorkingImages=images;
    this.projectedWorkingCopy = copy;
    this.projectedWorkingProject = project;
    if (copy) this.observeWorkingSource(copy.recordId);
    else this.releaseWorkingSource(true,!!this.subscription);
    if (force || liveChanged || catalogChanged || sourceChanged) {
      // A legacy recovery without provenance resolves references against the live index.
      const projection = scoped ? this.readScopedSource(scoped, suspended ? 'prototype' : 'effective') : undefined;
      state.sourceRegistry = projection?.sourceRegistry;
      state.sourcePics = projection?.sourcePics;
      state.sourceWarning = projection?.sourceWarning;
    }
    const active: StoryDraft[] = [], parked: StoryDraft[] = [];
    for (const draft of bank) {
      if (draft === suspended) { parked.push(draft); continue; }
      if (!draft.packSource && draft.targetPackId) {
        const source = sources.get(draft.targetPackId);
        const record = source && query.getPackRecord?.(source.packRecordId);
        if (record?.editingMode === 'editing' && (draft.sourceId
          ? record.datapack.stories.some(row => row.id === draft.sourceId)
          : draft.document.id.startsWith(`${source!.modName}:`))) draft.packSource = source;
      }
      const source = draft.packSource;
      const current = source && sources.get(source.packRecordId);
      const inSource = source && this.draftInLoadedSource(draft, current, editing.has(source.packRecordId)) && (selected
        ? selected.packRecordId === source.packRecordId
        : !selection && runtimePackId(query, source.modName) === source.packRecordId);
      const originalPresent = draft.entryOnly ? (this.ports.state.sourceRegistry??this.ports.liveRegistry()).storyEntries.has(draft.entryOnly)
        : (this.ports.state.sourceRegistry??this.ports.liveRegistry()).stories.has(draft.sourceId ?? draft.document.id);
      const viewing = !draft.dirty && !draft.persisted && !liveChanged && !catalogChanged && !force && draft.viewSource === selection;
      const missingFromSelectedFiles = selected && draft.viewSource === selection && (draft.entryOnly
        ? !(this.ports.state.sourceRegistry??this.ports.liveRegistry()).storyEntries.has(draft.entryOnly) : !(this.ports.state.sourceRegistry??this.ports.liveRegistry()).stories.has(draft.sourceId ?? draft.document.id));
      if (recovery === draft || inSource && (draft.dirty || draft.persisted || originalPresent) || viewing || missingFromSelectedFiles) active.push(draft);
      else if (draft.persisted || draft.dirty) parked.push(draft);
    }
    // A missing reference projection while a new immutable revision parses is
    // not a missing document. Check the exact file only when we would drop this view.
    if (previous && !suspended && !active.includes(previous) && state.target && copy && selected && this.ports.workingTargetExists()) {
      active.push(previous);
      const parkedIndex = parked.indexOf(previous);
      if (parkedIndex !== -1) parked.splice(parkedIndex, 1);
    }
    state.drafts = active;
    state.parkedDrafts = parked;
    const recoverable = this.ports.advanced() ? bank.filter(draft => (draft.dirty || draft.persisted)
      && !this.draftInLoadedSource(draft, sources.get(draft.packSource?.packRecordId ?? ''), editing.has(draft.packSource?.packRecordId ?? ''))) : parked;
    for (const draft of new Set([...recoverable, ...(recovery ? [recovery] : [])])) {
      state.sourceOptions.push({ value: `draft:${draft.draftId}`, group: 'drafts',
        label: `${draft.document.name || draft.document.id} · ${draft.packSource?.label ?? draft.document.id}` });
    }
    if (previous && !suspended && !active.includes(previous)) {
      this.ports.closeInvalidSource();
      if (parked.includes(previous)) {
        state.sourceSelection = `draft:${previous.draftId}`;
        state.visits = []; state.visitIndex = -1;
        this.sync(true);
        return;
      }
      if(state.target)this.ports.markUnavailable(previous,state.target);
      state.target = null; state.selectedNodeId = null; state.insertionBeforeNodeId = null;
    }
    if (selection.startsWith('pack:') && !selected) {
      state.sourceSelection = undefined; state.targetPackId = undefined;
      state.visits = []; state.visitIndex = -1;
      this.sync(true);
      state.sourceWarning = '原数据包来源已卸载，已切回当前游戏。';
      return;
    }
    const draft = currentAuthoringDraft(state);
    const source = draft?.packSource;
    const pack = source && catalog?.entries.find(entry => (entry.packRecordId ?? entry.id) === source.packRecordId);
    if (suspended && state.target && (force || liveChanged || catalogChanged || !state.prototypeDocument)) {
      this.ports.readPrototypeDocument(suspended.sourceId ?? suspended.document.id);
    }
    state.readOnlyReason = suspended ? '正在查看原型，草稿已暂停。' : draft?.viewSource === selection && state.target
      && (state.target.kind === 'story' ? !(this.ports.state.sourceRegistry??this.ports.liveRegistry()).stories.has(draft.sourceId ?? state.target.id)
        : !(this.ports.state.sourceRegistry??this.ports.liveRegistry()).storyEntries.has(state.target.id))
      ? '资源已从当前工作文件删除；此标签保留原文，写入已阻断。' : recovery
      ? recovery.packSource
        ? runtimePackId(query, recovery.packSource.modName) !== recovery.packSource.packRecordId
          ? `草稿已保留，暂时无法保存。原来源为 ${recovery.packSource.label}。请在数据包管理中载入对应的编辑态 Mod。`
          : `草稿已保留，暂时无法保存。${pack?.editingMode === 'editing' ? '已加载记录的内容与草稿来源不一致。' : '已加载记录当前只读。'} 原来源为 ${recovery.packSource.label}。`
        : '草稿已保留，暂时无法保存。该草稿缺少数据包来源记录，引用按当前游戏内容解析。'
      : draft?.targetPackId && this.ports.copies()?.owns(draft.targetPackId)
        ? '请通过「编辑定义字段」修改该包的工作文件。'
        : draft && !this.ports.draftSaveAllowed(draft) ? '当前内容可查阅和试播。请在数据包管理中载入对应的编辑态 Mod 后编辑。' : undefined;
    state.canApplySource = Boolean(!suspended && draft && this.ports.draftSaveAllowed(draft) && pack && runtimePackId(query, pack.modName) === source?.packRecordId);
  }

}
