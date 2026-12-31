import { builtinPictures } from '../content/builtin-pictures';
import { WorkingStoryPreviewPreparation } from './working-story-preview-preparation';
import { publishPreparedAdoption } from './publish-prepared-adoption';
import { switchOwnedWorld } from './runtime-world-transition';
import { prepareAdoptionWorking } from './prepare-adoption-working';
import { readCommittedRestore, retiredCommittedReason, saveCommittedProgress, verifyCommittedIntegrity } from './committed-progress';
import { prepareDevelopmentBundleRefresh } from './development-bundle-refresh';
import { RuntimeOwnership, type OwnedGame, type CandidateGame } from './runtime-ownership';
import type { AuthorEditorFileSource, AuthorEditorFileVersion } from '../contracts/runtime/author-file-version';
import type { OfflineActivation, OwnedOfflineActivation } from '../contracts/runtime/offline-production';
import { progressOwner } from '../state/progress-owner';
import { checkedOfflineTime, type OfflinePolicy } from '../services/world/offline-window';
import type { WorldTransitionMode } from '../services/world/init-service';
import type { RestoreHold } from './restore-plan';
import { createRuntimeContentBrowser } from '../../data-services/registry/runtime-content-browser';
import { createContentQueryProjection, type ContentQuery, type ContentQueryScope } from '../../data-services/authoring/content-query';
import { AuthorContentSession, type AuthorContentPreferenceOwner } from '../../data-services/authoring/author-content-session';
import { AuthorContentSources } from '../../data-services/authoring/author-content-sources';
import type { ContentId } from '../../data-services/authoring/content-id';
import { authorCandidateSelections, authorLastRunnable, compileAuthorCandidate, effectiveAuthorCandidate,
  type AuthorCandidateCapture, type CandidateSource } from './runtime-author-candidate';
import { WorkingContentQueries, type WorkingQueryOpen } from '../../data-services/authoring/working-content-query';
import { sameAuthorSwitchDraft, sealAuthorSwitchDraftRequest, type AuthorSwitchDraftStamp } from '../../data-services/datapack/author-switch-draft';
import { AuthorActionNotSaved, sameAuthorRecord, sameSavedStamp, type SavedStamp, type WorkingStamp } from '../../data-services/datapack/author-save-contract';
import { validateSaveLocation } from './runtime-save';
import { emptyStoryAuthoring, mergeStoryRows, patchStoryDatapack, STORY_AUTHORING_TABLES, validateStoryAuthoringShape, type StoryAuthoringPatch, type StoryAuthoringResult } from '../../data-services/authoring/story-authoring';
import type { StoryDef } from '../../data-services/contracts/story';
import type { StoryDefinitionRestoreResult, StoryDefinitionSaveResult, PackOrganizationStatus, RunningPackSource, EditorPackSource, PackApplyResult, PackWorkState, PackRestartTarget, AuthorReleaseInput, WorkspaceApplyPhase, WorkspaceApplyResult } from '../contracts/runtime/runtime';
import type { StoryAuthoringPreviewResult, StoryAuthoringPreviewTarget, StoryPackSource, TrackedStoryPreview } from '../contracts/runtime/story-authoring';
import { packStoryIdentityReferences, planStoryIdentityChange, type StoryIdentityChange } from '../../data-services/authoring/story-identity';
import { storyDirectoryReferences } from '../../data-services/authoring/story-directory-references';
import type { StoryDirectoryDef } from '../../data-services/contracts/story-directory';
import { GameInstance, type RuntimeInitOptions, type SaveData } from './runtime-game-instance';
import { RuntimeGameSurface } from './runtime-game-surface';
import { GameWriteGate } from './game-write-gate';
import { summarizeSavedProgress, type SavedProgressInspection } from './saved-progress-summary';
import type { SaveCheckpoint, SaveClock } from '../contracts/runtime/save-checkpoint';
import type { GameStart, PreparedPictures } from './runtime-installation';
import { EventBus } from '../../engine/core/event-bus';
import { buildSaveData } from './runtime-save-codec';
import type { GameInstanceOptions } from './runtime-options';
import { PackManagerError, isBundledBase, packEditingMode, packLogicalId, storedPackContentDigest, type AppliedPackSnapshot, type DatapackSelectionSlot, type PackConfigurationDraft, type StoredPack } from '../../data-services/datapack/pack-manager';
import { PackWorkingCopies, cachedWorkingProject, type PackWorkingCopy } from '../../data-services/datapack/working-copy';
import { extractPackFiles, forkAuthorFiles, preparePackImport, type AuthorPackPreview, type PreparedPackImport } from '../../data-services/datapack/pack-authoring-source';
import type { PreparedEditableArchive } from '../../data-services/datapack/pack-editable-archive';
import type { AuthorFile, AuthorFileCommit } from '../../data-services/datapack/pack-file-storage';
import { jsonArchiveEntry, writeZipArchive } from '../../data-services/archive/archive-writer';
import { buildReleasePack, PackReleaseError, releasePackReport, runtimeAuthorFiles, selectReleaseFiles, buildReleaseContent,
  type PackReleaseReport, type ReleasePackReport } from '../../data-services/datapack/pack-release';
import type { ParsedPack } from '../../data-services/datapack/pack-parser';
import { createProductPackageLibrary } from '../content/package-library';
import type { MetadataWriteResult, PackageLibrary } from '../../data-services/datapack/package-library';
import type { AsyncPackSnapshotStore, IndexedDbPackSnapshotStore, PackSnapshotStore } from '../../data-services/datapack/pack-storage';
import { Registry } from '../../data-services/registry/registry';
import { buildAuthoringDef, requireContentPolicy, validateAuthoringInput } from '../../data-services/authoring/content-policy';
import type { AuthoringValidationContext, ContentAuthoringPolicy } from '../../data-services/authoring/content-policy';
import type { PackCatalogCommands, PackCatalogDependencyHint, PackCatalogEntry, PackCatalogPane, PackCatalogReadModel, PackCatalogRecord, RuntimeAreaDraft, RuntimeAreaMapDraft, RuntimeEnhancementDraft, RuntimeInitDraft, RuntimeModDraft, RuntimeModApplyResult } from '../contracts/index';
import type { Datapack } from '../../data-services/contracts/datapack';
import type { AreaDef, InitDef, SpotDef } from '../../data-services/contracts/world';
import type { AreaMapDef } from '../../data-services/contracts/area-map';
import type { EnhancementDef } from '../../data-services/contracts/enhancement';
import { RuntimeContentCoordinator } from '../services/runtime/runtime-content-coordinator';
import { RuntimeWorldContentCoordinator } from '../services/world/runtime-world-content-coordinator';
import { ThemeContentEditorService } from '../services/presentation/theme-content-editor-service';
import { RuntimeDefinitionEditor, SpotContentService } from '../services/world/spot-content-service';
import type { RuntimeModStateSnapshot, RuntimeSpotMutation, RuntimeSpotMutationResult, RuntimeSpotRevealTriggerDraft, RuntimeWorldApplyResult, RuntimeWorldDraft, RuntimeWorldStateSnapshot } from '../contracts/runtime/runtime-content';
import { decodeSpotContent } from '../../data-services/authoring/content-policy-dsl';
import { buildContent, prepareCompiledDatapacks, preparedMergedDefinition, validateDatapacks, validateStoryValue, type PreparedContent } from '../../data-services/datapack/content-build';

import { ContentBuildLane } from '../../data-services/datapack/content-build-lane';
import { savedAuthorProjectInput, workingAuthorCandidateInput } from '../../data-services/datapack/content-project-input';
import { AdoptionConflict, durableHead, sameDurableHead, type AdoptionHead,
  type AdoptionIdentity, type AdoptionSource, type AdoptionStore, type DurableHead, type ProgressSlot } from '../../data-services/datapack/adoption-store';
import { adoptionDigest, canonicalAdoptionJson } from '../../data-services/datapack/adoption-digest';
import { adoptionIdentity, bindSaveProof, captureAdoptedPictures, currentCheckpoint, detachedPresentation, freezeAdoptionInputs,
  StartupContentError, progressIntegrity, restoreCheckpoint, type BoundSaveProof, type BuildReport, type DetachedPresentation, type ReadLocalPicture } from './runtime-adoption';

export interface AronaClickerRuntimeOptions extends GameInstanceOptions {
  packStore?: PackSnapshotStore;
  packageLibrary?: PackageLibrary;
  offlineNow?: () => number;
  offlinePolicy?: OfflinePolicy;
  /** Only the local development launcher opts into refreshing adopted default bundles. */
  refreshLocalBundles?: boolean;
}

type WorkspaceApplySource = { readonly source: 'save' | 'saved'; readonly selected?: readonly SavedStamp[] };


function sameAuthorFileVersion(a: AuthorEditorFileVersion, b: AuthorEditorFileVersion): boolean {
  return a.source === b.source && a.recordId === b.recordId && a.path === b.path && a.revision === b.revision
    && a.recordEpoch === b.recordEpoch;
}

function replaceRuntimeDatapack(active: readonly Datapack[], replacement: Datapack, previousModNames: readonly string[] = []): Datapack[] {
  const replacedModNames = new Set([...previousModNames, replacement.modName ?? 'base']);
  const currentIndex = active.findIndex(datapack => replacedModNames.has(datapack.modName ?? 'base'));
  const retained = active.filter(datapack => !replacedModNames.has(datapack.modName ?? 'base'));
  const insertIndex = currentIndex < 0
    ? retained.length
    : active.slice(0, currentIndex).filter(datapack => !replacedModNames.has(datapack.modName ?? 'base')).length;
  return [...retained.slice(0, insertIndex), replacement, ...retained.slice(insertIndex)];
}

/**
 * AronaClicker 的应用运行时组合根。
 *
 * 引擎只提供机制与通用服务；这个入口负责把 AronaClicker 领域服务
 * 组合成当前产品可以启动、存档和驱动 UI 的运行时。
 */
export class AronaClickerRuntime extends RuntimeGameSurface implements PackCatalogReadModel, PackCatalogCommands {
  private readonly packageLibrary: PackageLibrary;
  private readonly adoptedBuildLane = new ContentBuildLane<Awaited<ReturnType<typeof compileAuthorCandidate>>>();
  private readonly workingStoryPreview = new WorkingStoryPreviewPreparation();
  private readonly gameOptions: AronaClickerRuntimeOptions;
  private readonly ownership=new RuntimeOwnership((game,write,id)=>this.ownGame(game,write,id));
  private get active(){return this.ownership.current;}
  private get writeBarrier(){return this.ownership.writeBarrier;}
  private destroyed = false;

  private beginWriteBarrier(owner:OwnedGame):void{this.ownership.beginWriteBarrier(owner,Boolean(this.observing));}
  private setWriteBarrier(fenced:boolean):void{this.ownership.setWriteBarrier(fenced);}
  private observing = 0;
  private adoption?: AdoptionStore<SaveCheckpoint>;
  private activeSaveProof?: BoundSaveProof;
  private lastPersistedClock?: SaveClock;
  private coldShouldRun = false;
  private readAdoptedPicture?: ReadLocalPicture;
  private adoptedHead?: AdoptionHead;
  private adoptedPackLabels?: {id:string; records:readonly {
    recordId:string; name:string;modName:string;version:string;digest?:string;
  }[]};
  private adoptedInstanceId?: number;
  private effectiveContentRevision = 0;
  private activeContent?: PreparedContent;
  private activeRecords: readonly StoredPack[] = [];
  private progressHead: DurableHead | null = null;
  private activeBuildReport?: BuildReport;
  private activeContentReportId?: string;
  private activeContentSources: AdoptionHead['sources'] = [];
  private appliedQuery?: { readonly projection: ReturnType<typeof createContentQueryProjection>; readonly query: ContentQuery };
  private appliedBrowser?: { readonly game: GameInstance; readonly view: GameInstance['runtimeContentBrowser'] };
  private progressWrite?: Promise<void>;
  private restoredProgress?: DetachedPresentation;
  private currentPresentation?: DetachedPresentation;
  private peerUpdates?: BroadcastChannel;
  private authorityLost = false;
  private durableOperation = false;
  private offlineActivation?: OwnedOfflineActivation & { instanceId: number };

  getCurrentOfflineActivation(): OwnedOfflineActivation | null {
    const report = this.offlineActivation;
    if (!report || report.instanceId !== this.active.id || report.owner.worldProgressId !== this.state.worldProgressId
        || report.owner.progressId !== this.state.progressId || report.owner.initId !== this.state.activeInit) return null;
    return { owner: report.owner, activation: report.activation };
  }

  private rememberOfflineActivation(activation?: OfflineActivation): void {
    const owner = progressOwner(this.state, 'InitRun');
    this.offlineActivation = activation && owner?.scope === 'InitRun' ? { owner, activation, instanceId: this.active.id } : undefined;
  }
  readonly eventBus = new EventBus();
  get instanceId(): number { return this.active.id; }
  protected get currentGame(): GameInstance { return this.active.game; }
  protected get writableGame(): GameInstance {
    this.assertCommandAvailable();
    return this.active.game;
  }

  assertCommandAvailable(): void {
    if (this.authorityLost) throw new Error('本窗口的游戏版本已过期，请重新打开当前采用版本。');
    if (this.destroyed || this.writeBarrier) throw new Error('游戏正在切换或已经退出。');
  }

  private assertTemporaryGamePort(): void {
    if (this.adoption) throw new Error('正式会话不能使用旧存档或临时重装接口，请使用当前采用和存档服务。');
  }

  override save(): ReturnType<GameInstance['save']> {
    this.assertTemporaryGamePort();
    return super.save();
  }

  override load(...args: Parameters<GameInstance['load']>): ReturnType<GameInstance['load']> {
    this.assertTemporaryGamePort();
    return super.load(...args);
  }

  override reset(...args: Parameters<GameInstance['reset']>): ReturnType<GameInstance['reset']> {
    this.assertTemporaryGamePort();
    return super.reset(...args);
  }

  attachAdoptionStorage(store: IndexedDbPackSnapshotStore, readLocalPicture?: ReadLocalPicture): void {
    if (this.adoption || this.activeDatapacks.length) throw new Error('采用存储只能在启动时配置一次。');
    if (this.gameOptions.variantTranslationContentResolver) {
      throw new Error('自定义内容读取器尚未提供固定可恢复的材料，请使用临时会话。');
    }
    this.adoption = store.openAdoption<SaveCheckpoint>();
    this.retireLegacyAuthoring();
    this.readAdoptedPicture = readLocalPicture;
    this.packageLibrary.setGeneratedPictureReader(readLocalPicture);
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(`ac:progress:${store.namespace}`);
      channel.onmessage = event => {
        const next = event.data as Partial<DurableHead> | null;
        if (typeof next?.saveRevision === 'number' && next.saveRevision > (this.progressHead?.saveRevision ?? 0)) {
          this.notifySavedProgress();
          void this.verifyProgressAuthority().catch(error => console.warn('[AronaClicker] 检查采用权限失败：', error));
        }
      };
      this.peerUpdates = channel;
    }
  }

  get hasPersistentSession(): boolean { return Boolean(this.adoption); }
  get hasSavedCheckpoint(): boolean { return Boolean(this.progressHead); }
  private readonly progressObservers=new Set<()=>void>();
  private lastProgressSaveError?:string;
  onSavedProgressChange(observer:()=>void):()=>void {
    this.progressObservers.add(observer);
    return ()=>{this.progressObservers.delete(observer);};
  }
  private notifySavedProgress():void {
    for(const observer of [...this.progressObservers])try{observer();}catch(error){console.warn('[AronaClicker] 存档摘要监听失败',error);}
  }
  /** A detached read-only summary. Reading never restores, pauses, adopts or writes. */
  async inspectSavedProgress():Promise<SavedProgressInspection>{
    const store=this.adoption;
    if(!store)return {status:'temporary',canSave:false,canRestore:false};
    const expected=this.progressHead;
    try{
      const saved=await store.read();
      if(!saved)return {status:'missing',canSave:false,canRestore:false};
      const summary=await summarizeSavedProgress(saved);
      const same=sameDurableHead(durableHead(saved),this.progressHead)&&!this.authorityLost&&!this.destroyed;
      const canSave=same&&this.active.id===this.adoptedInstanceId&&!this.runtimeMod&&!this.runningStoryContents.size&&this.adoptedHead?.adoptionId===saved.head.adoptionId;
      // If a commit changed while the read was in flight, expose only the detached
      // read result and disable stale destructive actions until it is rechecked.
      return {status:same?'saved':'conflict',summary,canSave,canRestore:same&&this.adoptedInstanceId===this.active.id,changedDuringRead:expected!==this.progressHead,lastSaveError:this.lastProgressSaveError};
    }catch(error){
      return {status:'error',canSave:false,canRestore:false,message:error instanceof Error?error.message:String(error)};
    }
  }

  consumeBootPresentation(): DetachedPresentation | undefined {
    const result = this.restoredProgress;
    this.restoredProgress = undefined;
    return result;
  }

  startColdDriver(): void {
    const start = this.coldShouldRun;
    this.coldShouldRun = false;
    if (!this.destroyed && !this.authorityLost && !this.writeBarrier && this.currentGame.state.activeInit) this.currentGame.resumeAfterAuthoring(start);
  }

  private sampleWorldClock(): number { return checkedOfflineTime(this.gameOptions.offlineNow?.() ?? Date.now()); }

  private clockFor(hasActiveWorld: boolean, running: boolean, sampledNow = this.sampleWorldClock()): SaveClock {
    const savedAt = Math.max(sampledNow, this.lastPersistedClock?.savedAt ?? 0);
    return hasActiveWorld && running ? { mode: 'running', savedAt, offlineEligible: true }
      : { mode: hasActiveWorld ? 'paused' : 'lobby', savedAt, offlineEligible: false };
  }

  getAppliedContent(): Extract<ContentQueryScope, { kind: 'applied' }> | undefined {
    if (!this.activeBuildReport || !this.activeContentReportId || this.destroyed || this.authorityLost
      || this.runtimeMod || this.runningStoryContents.size) return undefined;
    const adoptionId = this.adoptedInstanceId === this.active.id ? this.adoptedHead?.adoptionId ?? null : null;
    if (this.hasPersistentSession && !adoptionId) return undefined;
    const contentRevision = adoptionId === null ? this.runningPackRevision : this.effectiveContentRevision;
    return { kind: 'applied', instanceId: this.active.id, generation: this.active.id, contentRevision,
      adoptionId, reportId: JSON.stringify([this.activeContentReportId, this.active.id, contentRevision, adoptionId]) };
  }

  openAppliedContentQuery(): ContentQuery | undefined {
    const scope = this.getAppliedContent();
    const cached=this.appliedQuery;
    if (scope && cached?.query.scope.reportId === scope.reportId) {
      if (!cached.query.closed) return cached.query;
      const query=cached.projection.open(scope,()=>this.getAppliedContent()?.reportId===scope.reportId);
      this.appliedQuery={projection:cached.projection,query};
      return query;
    }
    this.appliedQuery?.query.close();
    this.appliedQuery = undefined;
    const report = this.activeBuildReport;
    if (!scope || !report) return undefined;
    const byId = new Map(this.activeRecords.map(record => [record.id, record]));
    const adopted = new Map(this.activeContentSources.map(source => [source.recordId, source]));
    const merged = new Map<string, unknown>();
    if (this.activeContent) {
      for (const row of report.index?.link?.effective ?? []) {
        if (!row.key || report.index?.link?.reason.get(row) !== 'contributor') continue;
        const key = JSON.stringify([row.record.table, row.key]);
        if (!merged.has(key)) merged.set(key, preparedMergedDefinition(this.activeContent, row.record.table, row.key));
      }
    }
    const projection = createContentQueryProjection(scope.reportId, report.index, report.sources.map(input => {
      const source = adopted.get(input.recordId);
      const record = byId.get(input.recordId);
      return { packageRef: input.project.packageRef, recordId: input.recordId, label: input.label, revision: input.revision,
        recordEpoch: source?.recordEpoch ?? record?.authorRecordEpoch, writable: false,
        ...(source?.kind === 'saved' ? { files: source.files } : { digest: record?.contentDigest }),
      };
    }), [], merged);
    const query = projection.open(scope, () => this.getAppliedContent()?.reportId === scope.reportId);
    this.appliedQuery = { projection, query };
    return query;
  }

  override get runtimeContentBrowser(): GameInstance['runtimeContentBrowser'] {
    const game = this.currentGame;
    if (!this.hasPersistentSession && !this.getAppliedContent()) return game.runtimeContentBrowser;
    if (!this.appliedBrowser || this.appliedBrowser.game !== game) {
      const view = createRuntimeContentBrowser(game.registry, {
        triggerDefs: { getEntries: () => game.triggerSystem.getDefinitions(), getRevision: () => game.triggerSystem.getDefinitionsRevision() },
      }, () => this.currentGame === game ? this.openAppliedContentQuery() : undefined);
      this.appliedBrowser = { game, view };
    }
    return this.appliedBrowser.view;
  }

  private publishContentReport(report: BuildReport, sources: AdoptionHead['sources']): void {
    this.appliedQuery?.query.close();
    this.appliedQuery = undefined;
    this.activeBuildReport = report;
    this.activeContentSources = sources;
    this.activeContentReportId = crypto.randomUUID();
  }

  private noteAdoptedHead(head: AdoptionHead): void {
    const prior = this.adoptedHead?.identity;
    const next = head.identity;
    if (!prior || prior.ruleVersion !== next.ruleVersion || prior.effectiveDigest !== next.effectiveDigest
      || prior.assetDigest !== next.assetDigest) {
      this.effectiveContentRevision++;
    }
    if(this.adoptedPackLabels?.id!==head.adoptionId){
      this.adoptedPackLabels={id:head.adoptionId,records:this.activeRecords.map(record=>({
        recordId:record.id,name:record.manifest.name,modName:record.manifest.modName,version:record.manifest.version,
        digest:record.contentDigest??storedPackContentDigest(record),
      }))};
    }
    this.adoptedHead = head;
    this.adoptedInstanceId = this.active.id;
    this.formalEditorRecords = [...this.activeRecords];
  }

  private async confirmUnchangedAdoption(owner: OwnedGame, target: Pick<AdoptionHead, 'selection' | 'ordered' | 'sources' | 'identity'>,
    directoryRevision: number, requestIsCurrent: () => boolean): Promise<boolean> {
    const store = this.adoption;
    const adopted = this.adoptedHead;
    const expected = this.progressHead;
    const proof = this.activeSaveProof;
    const clock = this.lastPersistedClock;
    if (!store || !adopted || !expected || !proof || !clock || owner.id !== this.adoptedInstanceId
      || !this.getAppliedContent() || this.authorityLost || this.writeBarrier || this.progressWrite || !requestIsCurrent()) return false;
    const same = (left: unknown, right: unknown) => canonicalAdoptionJson(left) === canonicalAdoptionJson(right);
    if (!same(target.identity, adopted.identity) || !same(target.selection, adopted.selection)
      || !same(target.ordered, adopted.ordered) || !same(target.sources, adopted.sources)
      || !same(target.selection, this.packageLibrary.configuration())
      || this.clockFor(Boolean(owner.game.state.activeInit), owner.game.authoringRunningIntent).mode !== clock.mode) {
      return false;
    }
    const presentation = this.currentPresentation;
    const capture = () => {
      try { return currentCheckpoint((...args) => owner.game.captureCurrentCheckpoint(...args), proof, clock); }
      catch { return undefined; } // The full path will acquire and check the write fence.
    };
    const first = capture();
    if (!first) return false;
    const stillCurrent = () => this.active === owner && !this.authorityLost && !this.writeBarrier && !this.progressWrite
      && this.progressHead === expected && this.adoptedHead === adopted && this.lastPersistedClock === clock
      && this.currentPresentation === presentation && !this.runtimeMod && !this.runningStoryContents.size && requestIsCurrent()
      && this.clockFor(Boolean(owner.game.state.activeInit), owner.game.authoringRunningIntent).mode === clock.mode;
    const integrity = await progressIntegrity(first, presentation);
    if (!stillCurrent()) return false;
    try {
      const stored = await store.confirmUnchanged(expected, directoryRevision, target, integrity);
      if (!stored) return false;
      const [material, progress] = await Promise.all([
        adoptionDigest(stored.material.inputs), progressIntegrity(stored.progress.checkpoint, stored.progress.presentation),
      ]);
      if (material !== target.identity.materialDigest || progress !== integrity) {
        throw new Error('无法确认原采用材料或进度完整，未改写原件。');
      }
    } catch (error) {
      if (error instanceof AdoptionConflict && !sameDurableHead(error.actual, expected)) this.loseAuthority();
      throw error;
    }
    // The gate is read-only. A tick, Story timer, later save, or author edit may
    // happen during hashing; check the entire live checkpoint again, not its frame count.
    const latest = stillCurrent() ? capture() : undefined;
    return Boolean(latest && same(first, latest));
  }

  private reportRestoreHolds(holds: readonly RestoreHold[]): void {
    for (const { domain, initId, key, reason } of holds) {
      const label = domain === 'map' ? '地图活动' : '行动会话';
      this.devLog.record(`已保留暂停的${label}；${reason === 'missing-content' ? '本版没有原内容' : '本版规则或来源已变化'}，不会在本版重新执行。`,
        { source: 'save', level: 'warning', details: `${initId} · ${key}` });
    }
  }

  private loseAuthority(): void {
    if (this.destroyed) return;
    this.authorityLost = true;
    this.setWriteBarrier(true);
    this.active.game.pauseForAuthoring();
    this.setPackOrganizationStage('failed');
    this.notifySavedProgress();
  }

  private async verifyProgressAuthority(): Promise<void> {
    const store = this.adoption;
    const expected = this.progressHead;
    if (!store || !expected || this.durableOperation || this.destroyed || this.authorityLost) return;
    const actual = await store.readHead();
    if (this.progressHead === expected && !this.durableOperation && !this.destroyed && !sameDurableHead(actual, expected)) {
      this.loseAuthority();
    }
  }

  /**
   * The current progress row carries its operation id and digest. This permits
   * exact acknowledgement read-back without replaying a clear/save/offline
   * settlement, or pretending an unrecognized successor is ours.
   */
  private async submitProgress(
    expected: DurableHead, row: Omit<ProgressSlot<SaveCheckpoint>, 'adoptionId' | 'saveRevision'>,
  ): Promise<DurableHead> {
    const owner = this.active;
    return saveCommittedProgress(this.adoption!, expected, row, () => {
      if (this.active === owner) this.loseAuthority();
    });
  }

  private progressCommitted(next: DurableHead): void {
    this.progressHead = next;
    this.lastProgressSaveError=undefined;
    this.notifySavedProgress();
    try { this.peerUpdates?.postMessage(next); }
    catch (error) { console.warn('[AronaClicker] 未通知到其他窗口：', error); }
  }

  async bootAdoptedSession(): Promise<'new' | 'restored' | { kind: 'rebuilt-retired'; previous: DurableHead; bundledOnly?: true }
    | { kind: 'refreshed-local'; previous: DurableHead; preservedProgress: boolean }> {
    const store = this.adoption;
    if (!store || this.destroyed) throw new Error('采用存储不可用，不能开始正式会话。');
    // Terminal attempt: never re-enter startup, even if the bundled content is invalid.
    const bundledRestart = async (reason: string, previous?: DurableHead, defaults = this.packageLibrary.bundledStartupConfiguration()) => {
      if (!defaults.enabledIds.length) throw new Error(reason);
      const result = await this.applyWorkspaceConfigurationInternal(defaults, true, { source: 'saved' }, previous);
      if (!result.ok) throw new Error(reason + '\n内置组合也未能启动：' + result.message);
      this.devLog.record('原组合无法构建，已切换为默认内置包。', { source: 'save', level: 'info', details: reason });
      return previous ? { kind: 'rebuilt-retired' as const, previous, bundledOnly: true as const } : 'new' as const;
    };
    const initial = await store.read();
    let saved = initial;
    let verifiedRestore: Awaited<ReturnType<typeof readCommittedRestore>> | undefined;
    if (saved && this.gameOptions.refreshLocalBundles) {
      let refresh;
      try {
        // Reject an obsolete adoption before trying to carry any progress into a
        // refreshed local bundle. This also covers an adopted author/imported pack.
        verifiedRestore = await readCommittedRestore(saved);
        refresh = await prepareDevelopmentBundleRefresh(saved,this.packageLibrary.listPacks(),this.readAdoptedPicture);
      } catch (error) {
        if (!(error instanceof StartupContentError)) throw error;
        return bundledRestart(error.message, durableHead(saved)!);
      }
      if (refresh) return this.refreshLocalAdoptedGame(saved,refresh,this.sampleWorldClock());
    }
    // Retired declarations in a sealed v5 adoption cannot be linked by the current engine either.
    // Known retirements can try the selected configuration before falling back to bundles.
    const retired = saved && retiredCommittedReason(saved, this.packageLibrary.listPacks());
    if (saved && retired) {
      if (this.gameOptions.refreshLocalBundles) return bundledRestart(retired, durableHead(saved)!);
      await this.verifyCommittedIntegrity(saved);
      if (await adoptionDigest(saved.material.inputs) !== saved.head.identity.materialDigest) {
        throw new Error('上一版采用材料与提交摘要不匹配；原件已保留。');
      }
      const previous = durableHead(saved)!;
      const selected = this.packageLibrary.configuration();
      const result = await this.applyWorkspaceConfigurationInternal(selected, true, { source: 'saved' }, previous);
      // A saved author fork can still contain the retired declarations. Retry only before installation.
      if (!result.ok && result.contentBlocked) {
        const defaults = this.packageLibrary.bundledStartupConfiguration();
        if (defaults.enabledIds.length && (defaults.enabledIds.length !== selected.enabledIds.length ||
            defaults.enabledIds.some(id => !selected.enabledIds.includes(id)))) {
          return bundledRestart(result.message, previous, defaults);
        }
      }
      if (!result.ok) throw new Error(result.message);
      this.devLog.record('开发阶段自动重开：旧存档不兼容，已归档旧进度及采用材料，使用当前数据包建立新局。',
        { source: 'save', level: 'info', details: retired + ' · ' + previous.adoptionId + ' · r' + previous.saveRevision });
      return { kind: 'rebuilt-retired', previous };
    }
    if (!saved) {
      const result = await this.applyWorkspaceConfigurationInternal(this.packageLibrary.configuration(), true, { source: 'saved' });
      if (!result.ok) {
        saved = await store.read();
        if (!saved && !this.adoptedHead && result.contentBlocked && this.gameOptions.refreshLocalBundles) {
          return bundledRestart(result.message);
        }
        if (!saved || this.adoptedHead) throw new Error(result.message);
      } else return 'new';
    }
    // One retry uses only the winner's committed slot; a conflict never spends an old time window again.
    const startupAt = this.sampleWorldClock();
    try { return (await this.restoreCommittedGame(saved, startupAt, verifiedRestore)).kind; }
    catch (error) {
      if (initial && error instanceof StartupContentError && this.gameOptions.refreshLocalBundles && !this.destroyed) {
        return bundledRestart(error.message, durableHead(saved)!);
      }
      if (!(error instanceof AdoptionConflict) || this.destroyed) throw error;
      const current = await store.read();
      if (!current) throw error;
      return (await this.restoreCommittedGame(current, startupAt)).kind;
    }
  }

  /** Create a new sealed adoption from current bundled material, keeping the previous
   * author's actual adopted revision and the independently saved next-start selection. */
  private async refreshLocalAdoptedGame(
    saved: NonNullable<Awaited<ReturnType<AdoptionStore<SaveCheckpoint>['read']>>>,
    refresh: NonNullable<Awaited<ReturnType<typeof prepareDevelopmentBundleRefresh>>>, startupAt: number,
  ): Promise<{kind:'refreshed-local';previous:DurableHead;preservedProgress:boolean}> {
    const { build, frozen, identity, selection, sources, refreshFixedSources } = refresh;
    const records = frozen.map(input => input.record);
    const candidate = this.stageGame(build.content,records.map(pack=>pack.datapack),records,{kind:'lobby'});
    const previous = durableHead(saved)!;
    const directoryRevision = this.packageLibrary.currentDirectoryRevision;
    let committed = false;
    try {
      const game = candidate.owner.game;
      const proof = await bindSaveProof({maps:game.registry.maps},
        (...args)=>game.bindCurrentCheckpointRules(...args),identity,build.report,sources);
      const prepared = game.prepareCurrentRestore(saved.progress.checkpoint,proof.basis,
        {kind:'adopt-continue',source:saved.head.identity},proof.bindingOf);
      const preservedProgress = prepared.status === 'ready';
      if (prepared.status === 'ready') game.installCurrentRestore(prepared.plan);
      const presentation = preservedProgress ? refresh.presentation : undefined;
      const clock = this.clockFor(Boolean(game.state.activeInit),
        preservedProgress && saved.progress.checkpoint.clock.mode==='running',
        preservedProgress?Math.max(startupAt,saved.progress.checkpoint.clock.savedAt):startupAt);
      const checkpoint = currentCheckpoint((...args)=>game.captureCurrentCheckpoint(...args),proof,clock);
      const progressDigest = await progressIntegrity(checkpoint,presentation);
      const adoptionId = crypto.randomUUID(),operationId=crypto.randomUUID();
      const heading = {adoptionId,operationId,selection,ordered:records.map(pack=>pack.id),sources,identity};
      const requestDigest=await adoptionDigest({previous,heading,refreshFixedSources,progressDigest,preservedProgress});
      if(this.destroyed||this.authorityLost||candidate.expected!==this.active)throw new Error('内置数据包刷新申请已退出。');
      this.durableOperation=true;
      const {receipt,replay}=await this.adoption!.adopt({
        expected:previous,directoryRevision,directory:{...this.packageLibrary.configuration(),packs:this.packageLibrary.listPacks()},
        head:heading,operationId,requestDigest,material:{adoptionId,inputs:frozen},
        checkpoint,progressDigest,presentation,refreshFixedSources,
        ...(!preservedProgress?{retainPrevious:true as const}:{}),
      });
      committed=true;
      if(replay)throw new Error('本地内置刷新已提交，请重新打开。');
      this.activateGame(candidate);
      this.noteAdoptedHead({...heading,format:'ac-adoption-1',directoryRevisionAtCommit:receipt.directoryRevision});
      this.activeSaveProof=proof;
      this.lastPersistedClock=clock;
      this.publishContentReport(build.report,sources);
      this.progressCommitted(receipt.after);
      this.restoredProgress=this.currentPresentation=presentation;
      this.coldShouldRun=clock.mode==='running';
      if(prepared.status==='ready'){
        this.reportRestoreHolds(prepared.plan.holds);
        // The earlier offline window was calculated for different content.
        if(game.state.activeInit)this.rememberOfflineActivation({kind:'none',reason:'changed-content'});
      }
      this.devLog.record(preservedProgress?'开发阶段 · 已使用当前内置数据包继续原进度。':'开发阶段 · 内置数据包已刷新，旧进度不兼容，已归档并重新开始。',
        {source:'save',level:'info',details:refreshFixedSources.map(row=>row.currentId).join('、')
          +(prepared.status==='rejected'?' · '+prepared.issue.path+'：'+prepared.issue.message:'')});
      return {kind:'refreshed-local',previous,preservedProgress};
    }catch(error){
      if(committed)this.loseAuthority();
      throw error;
    }finally{
      this.durableOperation=false;
      this.discardGame(candidate);
    }
  }

  private async verifyCommittedIntegrity(saved: NonNullable<Awaited<ReturnType<AdoptionStore<SaveCheckpoint>['read']>>>) {
    await verifyCommittedIntegrity(saved);
  }

  private async restoreCommittedGame(
    saved: NonNullable<Awaited<ReturnType<AdoptionStore<SaveCheckpoint>['read']>>>, startupAt?: number,
    verifiedRestore?: Awaited<ReturnType<typeof readCommittedRestore>>,
  ): Promise<{ kind: 'restored'; holds: readonly RestoreHold[] }> {
    const { build, presentation } = verifiedRestore ?? await readCommittedRestore(saved);
    const startup = startupAt !== undefined;
    const candidate = this.stageGame(build.content, build.ordered.map(pack => pack.datapack), build.ordered, { kind: 'lobby' });
    const expected = durableHead(saved)!;
    let committed: DurableHead | undefined;
    let submitted = false;
    try {
      const game = candidate.owner.game;
      const proof = await bindSaveProof({
        maps: game.registry.maps
      }, (...args) => game.bindCurrentCheckpointRules(...args), saved.head.identity, build.report, saved.head.sources);
      const plan = restoreCheckpoint((...args) => game.prepareCurrentRestore(...args), (...args) => game.installCurrentRestore(...args), proof, saved.progress.checkpoint,
        startup ? { kind: 'startup', sampledNow: startupAt, policy: this.gameOptions.offlinePolicy } : { kind: 'committed' });
      let clock = plan.checkpoint.clock;
      const selectedPlan = plan.offline.find(window => window.owner.worldProgressId === game.state.worldProgressId);
      const operationId = crypto.randomUUID();
      const offline = selectedPlan && game.applySelectedOffline(selectedPlan, proof.basis, operationId);
      if (offline && offline.kind === 'settled') {
        clock = this.clockFor(Boolean(game.state.activeInit), clock.mode === 'running', startupAt);
        const checkpoint = currentCheckpoint((...args) => game.captureCurrentCheckpoint(...args), proof, clock);
        const integrity = await progressIntegrity(checkpoint, presentation);
        if (this.destroyed || this.authorityLost || candidate.expected !== this.active) throw new Error('恢复申请已退出。');
        this.durableOperation = submitted = true;
        committed = await this.submitProgress(expected, { checkpoint, presentation, integrity, operationId });
      } else {
        const current = await this.adoption!.readHead();
        if (!sameDurableHead(current, expected)) throw new AdoptionConflict('恢复期间另一个窗口更新了采用版本。', current);
      }
      this.activateGame(candidate);
      this.noteAdoptedHead(saved.head);
      if (committed) this.progressCommitted(committed);
      else this.progressHead = expected;
      this.rememberOfflineActivation(clock.mode === 'paused' && (!offline || offline.kind === 'none'
        && (offline.reason === 'not-eligible' || offline.reason === 'same-anchor')) ? { kind: 'none', reason: 'paused' } : offline || undefined);
      if (offline && offline.kind === 'none' && (offline.reason === 'changed-content' || offline.reason === 'missing-account')) {
        game.devLog.record('离线收益未确认；原窗口保留。', { source: 'save', level: 'warning', details: offline.reason });
      }
      this.activeSaveProof = proof;
      this.lastPersistedClock = clock;
      this.publishContentReport(build.report, saved.head.sources);
      this.reportRestoreHolds(plan.holds);
      this.restoredProgress = presentation;
      this.currentPresentation = presentation;
      this.coldShouldRun = startup && clock.mode === 'running';
      this.authorityLost = false;
      this.setWriteBarrier(false);
      return { kind: 'restored', holds: plan.holds };
    } catch (error) {
      if (committed) {
        this.loseAuthority();
        throw Object.assign(new Error('WorldTransitionIndeterminate: 正式离线进度已写入，需重新打开。'), { cause: error });
      }
      throw error;
    } finally {
      if (submitted) this.durableOperation = false;
      this.discardGame(candidate);
    }
  }

  /**
   * The current checkpoint is the sole startup progress authority. Queue saves against
   * their live owner, not an arbitrary old payload captured by a dialog.
   */
  async persistProgress(presented?: DetachedPresentation): Promise<void> {
    this.assertCommandAvailable();
    const store = this.adoption;
    if (!store || !this.progressHead || !this.adoptedHead || this.adoptedInstanceId !== this.active.id) throw new Error('临时会话没有正式存档权限。');
    if (this.runtimeMod || this.runningStoryContents.size || this.adoptedHead.adoptionId !== this.progressHead.adoptionId) {
      throw new Error('当前有未采用的运行时修改，不能覆盖正式存档。');
    }
    const owner = this.active;
    const prev = this.progressWrite;
    const task = (async () => {
      if (prev) await prev;
      if (this.destroyed || this.authorityLost || this.active !== owner || !this.progressHead) {
        throw new Error('保存请求属于已退出的游戏实例。');
      }
      const expected = this.progressHead;
      const proof = this.activeSaveProof;
      if (!proof) throw new Error('当前实例缺少可恢复的内容依据。');
      const presentation = detachedPresentation(presented) ?? this.currentPresentation;
      const clock = this.clockFor(Boolean(owner.game.state.activeInit), owner.game.running);
      const checkpoint = currentCheckpoint((...args) => owner.game.captureCurrentCheckpoint(...args), proof, clock);
      const integrity = await progressIntegrity(checkpoint, presentation);
      if (this.destroyed || this.active !== owner || this.progressHead !== expected || this.authorityLost) {
        throw new Error('保存请求属于已退出的游戏实例。');
      }
      try {
        const next = await this.submitProgress(expected, { checkpoint, presentation, integrity, operationId: crypto.randomUUID() });
        this.lastPersistedClock = clock;
        this.currentPresentation = presentation;
        this.progressCommitted(next);
      } catch (error) {
        if (error instanceof AdoptionConflict) this.loseAuthority();
        throw error;
      }
    })();
    this.progressWrite = task;
    try { await task; }
    catch(error){
      if(this.active===owner&&!this.destroyed){this.lastProgressSaveError=error instanceof Error?error.message:String(error);this.notifySavedProgress();}
      throw error;
    }
    finally { if (this.progressWrite === task) this.progressWrite = undefined; }
  }

  async restoreProgress(selected?:DurableHead): Promise<{ readonly presentation?: DetachedPresentation;
    readonly holds: readonly Pick<RestoreHold, 'domain' | 'reason'>[] }> {
    this.assertCommandAvailable();
    if (!this.adoption || !this.progressHead) throw new Error('没有当前正式进度。');
    const old = this.active;
    this.beginWriteBarrier(old);
    const wasPresenting = old.game.storyService.suspendPlayback();
    const wasRunning = old.game.pauseForAuthoring();
    try {
      await this.progressWrite;
      if(selected&&!sameDurableHead(selected,this.progressHead))throw new Error('存档在确认期间已更新，请重新检查后读取。');
      const saved = await this.adoption.read();
      if (!saved || !sameDurableHead(durableHead(saved), this.progressHead)) {
        this.loseAuthority();
        throw new Error('本窗口保存凭据已过期。');
      }
      const restored = await this.restoreCommittedGame(saved);
      this.restoredProgress = undefined;
      if (this.state.activeInit) this.currentGame.resumeAfterAuthoring(saved.progress.checkpoint.clock.mode === 'running');
      return { presentation: detachedPresentation(saved.progress.presentation),
        holds: restored.holds.map(({ domain, reason }) => ({ domain, reason })) };
    } catch (error) {
      if (error instanceof AdoptionConflict) this.loseAuthority();
      throw error;
    } finally {
      if (!this.destroyed && !this.authorityLost) {
        this.setWriteBarrier(false);
        if (!this.destroyed && this.active === old && (wasRunning || wasPresenting)) {
          old.game.resumeAfterAuthoring(wasRunning);
        }
      }
    }
  }

  /** Clearing is a new Lobby checkpoint under the same adoption, not deleting its authority. */
  async resetSavedProgress(selected?:DurableHead): Promise<void> {
    this.assertCommandAvailable();
    const store = this.adoption;
    if (!store || !this.progressHead || !this.activeContent || this.adoptedInstanceId !== this.active.id) {
      throw new Error('没有可以重置的正式进度。');
    }
    const old = this.active;
    this.beginWriteBarrier(old);
    const wasPresenting = old.game.storyService.suspendPlayback();
    const wasRunning = old.game.pauseForAuthoring();
    let candidate: CandidateGame | undefined;
    let committed = false;
    try {
      await this.progressWrite;
      const expected = this.progressHead;
      if(selected&&!sameDurableHead(selected,expected))throw new Error('存档在确认期间已更新，请重新检查后重置。');
      if (!expected || this.authorityLost || this.destroyed || this.active !== old) throw new Error('游戏授权已变化。');
      candidate = this.stageGame(this.activeContent, this.activeDatapacks, this.activeRecords, { kind: 'lobby' });
      const candidateGame = candidate.owner.game;
      const proof = this.activeSaveProof;
      if (!proof) throw new Error('当前实例缺少可恢复的内容依据。');
      candidate.owner.game.bindCurrentCheckpointRules(proof.basis, proof.bindingOf);
      const clock = this.clockFor(Boolean(candidate.owner.game.state.activeInit), false);
      const checkpoint = currentCheckpoint((...args) => candidateGame.captureCurrentCheckpoint(...args), proof, clock);
      const integrity = await progressIntegrity(checkpoint);
      this.durableOperation = true;
      const next = await this.submitProgress(expected, { checkpoint, integrity, operationId: crypto.randomUUID() });
      committed = true;
      this.activateGame(candidate);
      this.noteAdoptedHead(this.adoptedHead!);
      this.lastPersistedClock = clock;
      this.currentPresentation = undefined;
      this.progressCommitted(next);
    } catch (error) {
      if (committed || error instanceof AdoptionConflict) this.loseAuthority();
      throw error;
    } finally {
      this.durableOperation = false;
      if (candidate) this.discardGame(candidate);
      if (!this.destroyed && !this.authorityLost) {
        this.setWriteBarrier(false);
        if (!this.destroyed && this.active === old && (wasRunning || wasPresenting)) {
          old.game.resumeAfterAuthoring(wasRunning);
        }
      }
    }
  }

  /** Package directory and author working sessions belong to the host, not a game. */
  get packManager(): PackageLibrary { return this.packageLibrary; }
  private packOrganizationStage?: PackOrganizationStatus['stage'];
  private readonly packOrganizationListeners = new Set<(status: PackOrganizationStatus) => void>();
  private runningPackRevision = 0;
  private runningPackSources?: readonly RunningPackSource[];
  private formalEditorRecords: readonly StoredPack[] = [];
  private editorSourcesCache?: { adopted:readonly StoredPack[]; current:readonly (StoredPack|undefined)[]; rows:readonly EditorPackSource[] };
  private readonly runningStoryContents = new Map<Datapack, Datapack>();
  private activeDatapacks: readonly Datapack[] = [];
  readonly workingCopies = new PackWorkingCopies();
  private readonly workingContentQueries = new WorkingContentQueries(this.workingCopies);
  private fileOnlyAuthoring = false;
  get legacyAuthoringRetired(): boolean { return this.fileOnlyAuthoring; }
  retireLegacyAuthoring(): void { this.fileOnlyAuthoring = true; }
  private applyingWorkspace = false;
  private deletingPack = false;
  private authoringCheckpoint?: { revision: number; instanceId: number };
  private workspaceEditors?: { owner: OwnedGame; borrowers: number; release: () => void; versions: AuthorContentSession;
    sources: Map<string, () => void>; port?: ReturnType<AronaClickerRuntime['getAuthorContentSession']> };
  private preparationSerial = 0;
  private authorContentSources?: AuthorContentSources;

  getAuthorContentSession(): Pick<AuthorContentSession, 'read' | 'probe' | 'listSources' | 'choose' | 'choice' | 'choices' | 'selection' | 'selections' | 'restoration' | 'clear' | 'subscribe' | 'subscribeChanges'> | undefined {
    const group = this.workspaceEditors;
    if (!group) return;
    const records = this.getEditorPackSources().flatMap(source => {
      const record = this.packageLibrary.getPack(source.packRecordId);
      return record ? [record] : [];
    });
    const ids = new Set(records.map(record => record.id));
    for (const [id, unsubscribe] of group.sources) if (!ids.has(id)) { unsubscribe(); group.sources.delete(id); }
    for (const record of records) {
      if (!group.sources.has(record.id) && this.workingCopies.isAuthorView(record.id)) {
        group.sources.set(record.id, this.workingCopies.subscribe(record.id, () => group.versions.currentChanged(record.id)));
      }
    }
    const { versions } = group;
    void versions.restore(this.authorVersionOwners(records));
    return group.port ??= Object.freeze({
      read: versions.read.bind(versions), choose: versions.choose.bind(versions), choices: versions.choices.bind(versions),
      choice: versions.choice.bind(versions), clear: versions.clear.bind(versions), listSources: versions.listSources.bind(versions),
      subscribe: versions.subscribe.bind(versions), subscribeChanges: versions.subscribeChanges.bind(versions),
      selection: versions.selection.bind(versions), selections: versions.selections.bind(versions),
      restoration: versions.restoration.bind(versions), probe: versions.probe.bind(versions),
    });
  }

  private authorVersionOwner(key: ContentId): StoredPack | undefined {
    const id = this.getEditorPackSources().find(source => source.modName === key.mod)?.packRecordId;
    return id && this.packageLibrary.getPack(id) || undefined;
  }

  private authorVersionOwners(records: readonly StoredPack[]): AuthorContentPreferenceOwner[] {
    return records.flatMap(({ id }) => {
      const record = this.packageLibrary.getPack(id);
      if (!record?.authorFiles || !record.authorRecordEpoch || packEditingMode(record) !== 'editing') return [];
      const { modName: mod, name, version } = record.manifest;
      return [{ recordId: id, recordEpoch: record.authorRecordEpoch, mod, label: name + ' · ' + version }];
    });
  }

  private createAuthorContentSession(editorScope = false) {
    const owner = (key: ContentId) => this.authorVersionOwner(key);
    const sources = this.authorContentSources ??= new AuthorContentSources({
      owner, library: this.packageLibrary, workingCopies: this.workingCopies,
    });
    return new AuthorContentSession({ sources, owner: key => {
      const record = owner(key);
      return record?.authorRecordEpoch && packEditingMode(record) === 'editing'
        ? { recordId: record.id, recordEpoch: record.authorRecordEpoch } : undefined;
    }, validOwner: (source, mod) => {
      if (editorScope && !this.getEditorPackSources().some(row => row.packRecordId === source.recordId)) return false;
      const record = this.packageLibrary.getPack(source.recordId);
      return !!record?.authorFiles && record.authorRecordEpoch === source.recordEpoch
        && record.manifest.modName === mod && packEditingMode(record) === 'editing';
    }, preferences: {
      read: ({ recordId, recordEpoch, mod }) => this.packageLibrary.readAuthorContentModes(recordId, recordEpoch, mod),
      save: ({ recordId, recordEpoch }, key, mode) => this.packageLibrary.saveAuthorContentMode(recordId, recordEpoch, key, mode),
    } });
  }

  private captureAuthorVersions(inputs: readonly StoredPack[], session = this.workspaceEditors?.versions):
    AuthorCandidateCapture | Promise<AuthorCandidateCapture> | undefined {
    const owners = this.authorVersionOwners(inputs);
    if (!owners.length) return;
    const admitted = new Set(this.getEditorPackSources().map(source => source.packRecordId));
    const versions = session && owners.every(owner => admitted.has(owner.recordId)) ? session : this.createAuthorContentSession();
    const byId = new Map(owners.map(owner => [owner.recordId, owner.recordEpoch]));
    const capture = () => {
      for (const owner of owners) {
        const status = versions.restoration(owner.recordId);
        if (status) throw new Error(owner.label + '：' + (status.kind === 'unavailable' ? status.message : '仍在加载版本选择。'));
      }
      return versions.capture({ include: choice => byId.get(choice.source.recordId) === choice.source.recordEpoch });
    };
    const ready = versions.restore(owners, true);
    return ready ? ready.then(capture) : capture();
  }

  private disposeAuthorContentSession(group: NonNullable<AronaClickerRuntime['workspaceEditors']>): void {
    for (const unsubscribe of group.sources.values()) unsubscribe();
    group.sources.clear();
    group.versions.dispose();
  }

  private readonly runningPackRecords = new WeakMap<Datapack, string | undefined>();
  private readonly storyOverlaySources = new WeakMap<Datapack, string | undefined>();
  private readonly loadedStoryPackMetadata = new WeakMap<Datapack, Pick<StoredPack, 'manifest' | 'images'>>();
  private runtimeMod: RuntimeModDraft | null = null;
  private runtimeEditorPackRecordId: string | null = null;
  private get runtimeContent(): RuntimeContentCoordinator { return this.active.runtimeContent; }
  private get runtimeWorldContent(): RuntimeWorldContentCoordinator { return this.active.runtimeWorldContent; }
  get runtimeDefinitionEditor(): RuntimeDefinitionEditor { return this.active.runtimeDefinitionEditor; }
  get themeContentEditor(): ThemeContentEditorService { return this.active.themeContentEditor; }

  constructor(options: AronaClickerRuntimeOptions = {}) {
    super();
    this.gameOptions = { ...options, saveCodec: options.saveCodec ?? buildSaveData };
    this.packageLibrary = options.packageLibrary ?? createProductPackageLibrary(options.packStore, error => {
      this.devLog.record(`包库快照保存失败：${error instanceof Error ? error.message : String(error)}`, { source: 'datapack', level: 'error' });
    });
    const write = new GameWriteGate('preparing');
    this.ownership.initialize(new GameInstance(this.gameOptions, write),write);
  }

  private ownGame(game: GameInstance, write: GameWriteGate, id:number): OwnedGame {
    game.initService.bindWorldEntryRoute((mode, initId,selection) => this.adoption ? this.changeOwnedWorld(game, mode, initId,selection) : undefined);
    game.attachWitnessAuthority(() => {
      const active = this.ownership.currentOrUndefined?.id === id && !this.authorityLost && !this.destroyed;
      const binding = active ? this.getAppliedContent() : undefined;
      return { generation: active ? (binding?.generation ?? id) : null, contentRevision: active ? this.runningPackRevision : null,
        adoptionId: binding?.adoptionId ?? null, reportId: binding?.reportId ?? null };
    }, (table, key) => {
      if (this.ownership.currentOrUndefined?.id !== id) return undefined;
      const applied = this.getAppliedContent();
      if (!applied) return undefined;
      const index = this.activeBuildReport?.index;
      const declaration = index?.link?.chain(table, key).at(-1);
      if (!declaration || !index?.link?.effective.has(declaration)) return undefined;
      const selected = index.address(declaration);
      if (!selected) return undefined;
      const { recordId } = selected;
      const actual = this.adoptedHead?.adoptionId === applied.adoptionId ? this.adoptedHead : undefined;
      const proof = actual?.sources.find(row => row.recordId === recordId);
      const materialDigest = actual?.identity.materialDigest;
      const { source, ordinal } = declaration.record;
      const file = proof?.kind === 'saved' ? proof.files.find(file => file.path === source.path) : undefined;
      const compiled = declaration.packageRef.startsWith('compiled:');
      const location = file && source.documentPointer !== undefined
        ? { kind: 'file' as const, path: file.path, pointer: source.documentPointer, fileRevision: file.fileRevision }
        : compiled && materialDigest ? { kind: 'compiled' as const, materialDigest, ordinal }
          : materialDigest && source.documentPointer !== undefined
            ? { kind: 'fixed-file' as const, materialDigest, path: source.path, pointer: source.documentPointer }
            : { kind: 'location-unavailable' as const };
      return { recordId, table, key, occurrence: declaration.occurrenceId, recordEpoch: proof?.recordEpoch, location };
    });
    const assertOwner = () => {
      this.assertCommandAvailable();
      if (this.active.id !== id) throw new Error('编辑入口属于已退出的游戏实例。');
    };
    const themeContentEditor = new ThemeContentEditorService({
      packRecords: {
        getPack: recordId => this.active.id===id && this.getEditorPackSources().some(row=>row.packRecordId===recordId && row.editingMode==='editing') ? this.packageLibrary.getPack(recordId) : undefined,
        savePack: (...args) => { assertOwner(); return this.packageLibrary.savePack(...args); },
      },
      colorSystem: game.colorSystem,
      workingCopies: this.workingCopies, assertOwner,
    });
    const runtimeContent = new RuntimeContentCoordinator({
      registry: game.registry,
      sourceId: 'runtime-editor',
      onCommitted: commit => {
        game.eventBus.emit({
          type: 'spotDefinitionChanged',
          spotId: commit.spotId,
          operation: commit.operation,
          ...(commit.previousSpot ? { previousAreaId: commit.previousSpot.areaId } : {}),
          ...(commit.currentSpot ? { nextAreaId: commit.currentSpot.areaId } : {}),
        });
      },
    });
    const runtimeWorldContent = new RuntimeWorldContentCoordinator({
      registry: game.registry,
      sourceId: 'runtime-editor-world',
      onCommitted: commit => {
        game.setRuntimeAreaTopology(commit.topology);
        game.initService.reconcileAfterWorldDefinitionChange(true);
        for (const initId of commit.changedInitIds) game.eventBus.emit({ type: 'initDefinitionChanged', initId });
        for (const areaId of commit.changedAreaIds) game.eventBus.emit({ type: 'areaDefinitionChanged', areaId });
        for (const areaMapId of commit.changedAreaMapIds) game.eventBus.emit({ type: 'areaMapDefinitionChanged', areaMapId });
        if (commit.topologyAreaIds.length > 0) {
          game.eventBus.emit({ type: 'areaTopologyChanged', areaIds: [...commit.topologyAreaIds] });
        }
      },
    });
    game.spotService.setContentService(new SpotContentService({
      getState: () => { assertOwner(); return this.getRuntimeContentState(); },
      setModMetadata: metadata => { assertOwner(); return this.setRuntimeModMetadata(metadata); },
      applyMutation: mutation => { assertOwner(); return this.applyRuntimeSpotMutation(mutation); },
    }));
    const runtimeDefinitionEditor = new RuntimeDefinitionEditor({
      getState: () => { assertOwner(); return this.getRuntimeContentState(); },
      getEditingModName: () => { assertOwner(); return this.runtimeMod?.modName ?? this.getRuntimeContentState().modName; },
      getEditingPackRecordId: () => { assertOwner(); return this.runtimeEditorPackRecordId; },
      applyMutation: mutation => { assertOwner(); return this.applyRuntimeSpotMutation(mutation); },
    });
    const disconnect = game.eventBus.relayObservations(event => {
      if (this.destroyed || this.active.id !== id) return [];
      this.observing++;
      try { return this.eventBus.publishObservation(event); }
      finally { this.observing--; }
    }, 'host');
    return { id, game, write, runtimeContent, runtimeWorldContent, runtimeDefinitionEditor, themeContentEditor, disconnect };
  }


  /**
   * A formal Init transition uses another unpublished instance with the same immutable adopted content.
   * No world transition lifecycle runs against the accepted owner; its old timer/Story/Map sessions
   * remain valid if staged preparation is rejected. Retiring a run and accepting offline income
   * write durably before publication so a cold start cannot resurrect a run or repay its income.
   */
  private changeOwnedWorld(game: GameInstance, mode: WorldTransitionMode, initId: string,selection?:import('../../engine/contracts/functionality-identity').FunctionalityIdentity): boolean | Promise<boolean> {
    this.assertCommandAvailable();
    const old = this.active;
    if (old.game !== game) throw new Error('世界线入口属于已退出的游戏实例。');
    if (this.observing || this.applyingWorkspace || this.authoringCheckpoint || this.progressWrite || this.durableOperation
      || this.runtimeMod || this.runningStoryContents.size) {
      old.game.devLog.record('当前游戏阶段不能切换世界线；本局未改变。', { source: 'init', level: 'warning' });
      return false;
    }
    const proof = this.activeSaveProof;
    const content = this.activeContent;
    if (!proof || !content || !this.progressHead || !this.adoptedHead || this.adoptedInstanceId !== old.id
        || this.progressHead.adoptionId !== this.adoptedHead.adoptionId) return false;
    if ((mode === 'new' || mode === 'enter') && !old.game.registry.inits.has(initId)) return false;
    return switchOwnedWorld(this.ownership,old,proof,this.progressHead,mode,initId,this.gameOptions.offlinePolicy,{
      stage: () => this.stageGame(content,this.activeDatapacks,this.activeRecords,{kind:'lobby'}),
      activate: candidate => this.activateGame(candidate),
      adopted: id => { this.adoptedInstanceId=id; },
      progressCommitted: head => this.progressCommitted(head),
      rememberOffline: offline => this.rememberOfflineActivation(offline),
      beginObservation: () => { this.observing++; },
      endObservation: () => { this.observing--; },
      publishObservation: event => this.eventBus.publishObservation(event),
      loseAuthority: () => this.loseAuthority(),
      authorityLost: () => this.authorityLost,
      destroyed: () => this.destroyed,
      durableOperation: on => { this.durableOperation=on; },
      sampleClock: () => this.sampleWorldClock(),
      clockFor: (hasActiveWorld,running,now) => this.clockFor(hasActiveWorld,running,now),
      presentation: () => this.currentPresentation,
      isExpectedHead: expected => this.progressHead===expected,
      submitProgress: (expected,row) => this.submitProgress(expected,row),
      persistedClock: clock => { this.lastPersistedClock=clock; },
    },selection);
  }

  private stageGame(content:PreparedContent,datapacks:readonly Datapack[],sources:readonly StoredPack[],start:GameStart,
    pictures:readonly PreparedPictures[]=sources.map(pack=>({mod:pack.manifest.modName,entries:pack.images}))):CandidateGame{
    return this.ownership.stage(content,datapacks,sources,start,this.gameOptions,pictures,this.destroyed);
  }
  private discardGame(candidate:CandidateGame):void{this.ownership.discard(candidate);}
  private activateGame(candidate:CandidateGame,keepAuthorSession=false):void{
    this.ownership.activate(candidate,this.destroyed,Boolean(this.observing),old=>{
    if (this.workspaceEditors?.owner === old) {
      if (!keepAuthorSession) this.disposeAuthorContentSession(this.workspaceEditors);
      this.workspaceEditors = undefined;
      this.authoringCheckpoint = undefined;
    }
    if (this.activeContent !== candidate.content) {
      this.activeBuildReport = undefined;
      this.activeContentReportId = undefined;
      this.activeContentSources = [];
    }
    this.appliedQuery?.query.close();
    this.appliedQuery = undefined;
    this.activeContent = candidate.content;
    this.activeRecords = candidate.sources;
    this.runningStoryContents.clear();
    this.activeDatapacks = candidate.datapacks;
    for (const pack of candidate.sources) {
      this.runningPackRecords.set(pack.datapack, pack.id);
      this.loadedStoryPackMetadata.set(pack.datapack, { manifest: pack.manifest, images: pack.images });
    }
    this.invalidateRunningPackProjection();
    });
  }

  private knownSources(datapacks: readonly Datapack[]): StoredPack[] {
    const catalog = this.packageLibrary.listPacks();
    return datapacks.flatMap(datapack => {
      if (this.storyOverlaySources.has(datapack)) return [];
      const record = catalog.find(pack => pack.datapack === datapack)
        ?? catalog.find(pack => pack.sourceKind === 'bundle' && pack.manifest.modName === (datapack.modName ?? 'base')
          && pack.manifest.version === datapack.version);
      return record ? [{ ...record, datapack }] : [];
    });
  }

  /** Explicit, temporary boot for embedded callers. Product adoption uses the pinned package request. */
  init(datapacks: Datapack[], options: RuntimeInitOptions = {}): void {
    this.installTemporary(datapacks, options.enterDefaultInit === false ? { kind: 'lobby' } : { kind: 'default-init' });
  }

  reload(datapacks: Datapack[], options: RuntimeInitOptions = {}): void {
    this.init(datapacks, { enterDefaultInit: options.enterDefaultInit ?? Boolean(this.state.activeInit) });
  }

  reloadPreservingState(datapacks: Datapack[]): void {
    this.assertTemporaryGamePort();
    this.installTemporary(datapacks, { kind: 'continue', checkpoint: this.active.game.captureSaveData() });
  }

  private installTemporary(datapacks: readonly Datapack[], start: GameStart): void {
    this.assertTemporaryGamePort();
    this.assertCommandAvailable();
    if (this.observing || this.applyingWorkspace) throw new Error('游戏正在处理另一项变更。');
    const sources = this.knownSources(datapacks);
    const pictures = this.imageStore.snapshot()
      .filter(entry => datapacks.some(pack => (pack.modName ?? 'base') === entry.mod))
      .map(({ mod, path, url }) => ({ mod, entries: [{ path, url }] }));
    const candidate = this.stageGame(prepareCompiledDatapacks(datapacks), datapacks, sources, start,
      [...sources.map(pack => ({ mod: pack.manifest.modName, entries: pack.images })), ...pictures]);
    const wasRunning = this.running;
    try {
      this.activateGame(candidate);
      this.packageLibrary.adoptRuntimeDatapacks(datapacks, new Map(datapacks.map(pack => [
        pack, this.storyOverlaySources.has(pack) ? this.storyOverlaySources.get(pack) : this.runningPackRecords.get(pack),
      ])));
      if (this.state.activeInit) this.currentGame.resumeAfterAuthoring(wasRunning);
    } finally { this.discardGame(candidate); }
  }

  registerParsedPack(parsed: ParsedPack, id = parsed.manifest.modName + '@' + parsed.manifest.version): void {
    const stored: StoredPack = {
      id,
      packRecordId: id,
      manifest: parsed.manifest,
      datapack: parsed.datapack,
      images: parsed.images,
      sourceKind: 'zip',
      importedAt: Date.now(),
      editingMode: 'normal',
    };
    this.packageLibrary.importFixed(stored);
  }

  async registerZipSource(prepared: PreparedPackImport): Promise<string> {
    return (await this.packageLibrary.importZipSource(prepared)).id;
  }

  async registerEditableArchive(prepared: PreparedEditableArchive, version: string): Promise<string> {
    return (await this.packageLibrary.importEditableArchive(prepared, version)).id;
  }

  async savePackWorkForRelease(recordId: string, working: WorkingStamp): Promise<AuthorReleaseInput> {
    this.requireEditingPack(recordId);
    const copy = this.workingCopies.get(recordId);
    const current = copy && this.workingCopies.workingStamp(copy);
    if (!copy || !current || !sameAuthorRecord(current, working)
      || current.sessionId !== working.sessionId || current.revision !== working.revision) {
      throw new Error('当前编辑已变化，请重新核对后导出。');
    }
    if (copy.fieldInputs?.length) {
      const input = copy.fieldInputs[0];
      throw new Error(`[${input.path}] ${input.id}.${input.field} 有尚未修正的字段输入。`);
    }
    const { saved, outcome } = await this.workingCopies.saveAuthorTarget(copy);
    if (outcome && outcome.status !== 'saved') throw new AuthorActionNotSaved(outcome);
    if (!saved) throw new Error('未能确认本次保存的作者修订，请重新核对后导出。');
    return { savedRevision: saved.head, savedStamp: saved };
  }

  async exportAuthorArchive(recordId: string, format: 'editing' | 'runtime', input?: AuthorReleaseInput):
    Promise<{ bytes: Uint8Array; filename: string; savedRevision?: number; report?: PackReleaseReport }> {
    const pack = this.packageLibrary.getPack(recordId);
    if (!pack) throw new Error(`目标数据包记录不存在：${recordId}`);
    const fixedBase = packEditingMode(pack) !== 'editing' && isBundledBase(pack.manifest.modName, pack.sourceKind);
    if (packEditingMode(pack) !== 'editing' && !(fixedBase && format === 'runtime' && !input)) {
      throw new Error('仅编辑态包或内置基础包的运行版本可导出。');
    }
    if (fixedBase && !this.readAdoptedPicture && pack.datapack.pics?.some(pic => pic.src.startsWith('/src/data/'))) {
      throw new Error('内置基础包的图片尚不可读取，未导出 ZIP。');
    }
    const prefix = `${pack.manifest.modName}-${pack.manifest.version}`;
    if (!fixedBase && !pack.authorFiles) {
      throw new Error(`编辑态包「${prefix}」尚未建立作者文件记录。请在数据包管理打开「编辑文件」，保存实际修改后再导出。`);
    }
    if (format === 'editing') {
      const { bytes, snapshot } = await this.packageLibrary.exportEditableArchive(recordId);
      if (input) this.requireAuthorExportStamp(snapshot, input);
      return { bytes, filename: `${prefix}.editing.zip`, savedRevision: snapshot.root!.head,
        report: { targetRecordId: recordId, inputs: [releasePackReport(pack, snapshot)] } };
    }
    const reportInputs: ReleasePackReport[] = [];
    try {
      const inputs = this.publicationInputs(pack);
      const pinned = await this.packageLibrary.pinAuthorFiles(inputs.filter(record => record.authorFiles).map(record => record.id));
      const snapshot = pinned.get(recordId);
      if (!fixedBase && !snapshot?.root) throw new Error('未取得已保存作者文件的快照。请重新打开数据包管理后重试。');
      reportInputs.push(...inputs.map(record => releasePackReport(record, pinned.get(record.id))));
      if (snapshot && input) this.requireAuthorExportStamp(snapshot, input);
      const projected = [];
      for (const [index, record] of inputs.entries()) {
        let info = reportInputs[index];
        try {
          const author = pinned.get(record.id) ?? (record.sourcePath ? {
            recordId: record.id, source: {kind:'copied' as const},
            files: (await this.packageLibrary.workCopyAuthorMaterial(record.id)).files.map(file => ({...file,fileRevision:0})),
          } : undefined);
          const selection = author && await selectReleaseFiles(author);
          if (selection) reportInputs[index] = info = { ...info, decisions: selection.decisions };
          if (packEditingMode(record) === 'editing' && !author) throw new Error('编辑态依赖缺少已保存作者文件。');
          const output = await buildReleasePack(record, selection, this.readAdoptedPicture);
          reportInputs[index] = info = { ...info, paths: output.files.map(file => file.path) };
          projected.push({ ...output, info });
        } catch (error) {
          throw new Error(`${info.label}${info.savedRevision === undefined ? '' : ` r${info.savedRevision}`} · ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      const release = await buildReleaseContent(projected, recordId);
      const entries = await Promise.all(release.files.map(async file => file.path === 'datapack.json'
        ? jsonArchiveEntry(file.path, { ...JSON.parse(await file.bytes.text()), exportedAt: new Date().toISOString() })
        : { path: file.path, content: new Uint8Array(await file.bytes.arrayBuffer()) }));
      return { bytes: await writeZipArchive({ entries }), filename: `${prefix}.runtime.zip`, savedRevision: snapshot?.root?.head,
        report: { targetRecordId: recordId, inputs: reportInputs } };
    } catch (error) {
      throw new PackReleaseError({ targetRecordId: recordId, inputs: reportInputs,
        diagnostic: error instanceof Error ? error.message : String(error) });
    }
  }

  private requireAuthorExportStamp(snapshot: AuthorPackPreview, input: AuthorReleaseInput): void {
    const { root, recordId } = snapshot;
    if (!root || input.savedRevision !== root.head || !input.savedStamp || !sameSavedStamp(input.savedStamp, {
      recordId, recordEpoch: root.recordEpoch, head: root.head, auxiliaryVersion: root.auxiliaryVersion,
      files: snapshot.files.map(({ path, fileRevision }) => ({ path, fileRevision })),
    })) throw new Error('已保存作者修订已变化，请重新核对后导出。');
  }

  private publicationInputs(target: StoredPack): readonly StoredPack[] {
    const configuration = this.packageLibrary.configuration();
    const enabled = new Set(configuration.enabledIds);
    const selected = new Map([[target.manifest.modName, target.id]]);
    const required = configuration.order.flatMap(id => {
      const record = this.packageLibrary.getPack(id);
      return enabled.has(id) && record?.manifest.modName === 'base' && target.manifest.modName !== 'base' ? [record] : [];
    });
    for (const record of required) selected.set(record.manifest.modName, record.id);
    const pending = [target, ...required];
    for (const record of pending) {
      for (const mod of record.manifest.dependencies) {
        if (selected.has(mod)) continue;
        const candidates = configuration.order.map(id => this.packageLibrary.getPack(id)!)
          .filter(candidate => candidate.manifest.modName === mod);
        const dependency = candidates.find(candidate => enabled.has(candidate.id)) ?? (candidates.length === 1 ? candidates[0] : undefined);
        if (!dependency) throw new Error(candidates.length ? `依赖 ${mod} 有多个版本，请先选择启用版本。` : `缺少依赖：${mod}。`);
        selected.set(mod, dependency.id);
        pending.push(dependency);
      }
    }
    return this.packageLibrary.recordsForConfiguration({ ...configuration, enabledIds: [...selected.values()] });
  }

  private pinCandidateAuthors(inputs: readonly StoredPack[]) {
    return this.packageLibrary.pinAuthorFiles(inputs.filter(record => record.authorFiles
      && packEditingMode(record) === 'editing').map(record => record.id));
  }

  private async buildPackageCandidate(inputs: readonly StoredPack[], copies: Map<string, PackWorkingCopy>, beforeValidate?: () => void,
    savedOnly = false, expected = new Map<string, SavedStamp>(), beforeLane?: () => void,
    versions?: AuthorCandidateCapture) {
    const owner = this.active;
    const pinned = await this.pinCandidateAuthors(inputs);
    beforeLane?.();
    for (const [id, snapshot] of pinned) {
      const requested = expected.get(id);
      if (!requested) continue;
      const root = snapshot.root;
      if (!root || !sameSavedStamp(requested, { recordId: id, recordEpoch: root.recordEpoch,
        head: root.head, auxiliaryVersion: root.auxiliaryVersion,
        files: snapshot.files.map(({ path, fileRevision }) => ({ path, fileRevision })) })) {
        throw new Error(`选定的已保存文件已经改变：${id}`);
      }
      expected.delete(id);
    }
    if (expected.size) throw new Error('选择中的作者版本已不存在。');
    const sources = inputs.flatMap<CandidateSource>(record => {
      const snapshot = pinned.get(record.id);
      const copy = copies.get(record.id);
      if (snapshot?.root) {
        const input = savedAuthorProjectInput(record, snapshot, { savedOnly });
        return [{ record, input, epoch: snapshot.root.recordEpoch, revision: snapshot.root.head, compile: input.compile }];
      }
      if (copy) {
        const input = workingAuthorCandidateInput(this.workingCopies, copy, record);
        return [{ record, input, revision: copy.revision, epoch: undefined, compile: input.compile }];
      }
      return [];
    });
    const fixed = inputs.map(record => record.contentDigest ? record : { ...record, contentDigest: storedPackContentDigest(record) });
    const compiled = await this.adoptedBuildLane.run({
      inputs: sources.map(source => source.input),
      stillCurrent: () => !this.destroyed && this.active === owner && versions?.isActive() !== false,
      build: snapshots => compileAuthorCandidate(fixed, sources, snapshots, versions),
    });
    if (compiled.kind === 'failed') throw compiled.error;
    if (compiled.kind !== 'published') throw new Error('准备过程中作者会话或游戏实例已变化。');
    const { input: selected, declarations } = compiled.value;
    beforeValidate?.();
    const build = buildContent(selected, 'prepare');
    if (build.kind !== 'prepared') throw new StartupContentError(build.report.problems[0]);
    const applied: AppliedPackSnapshot = {
      packs: build.ordered,
      workingRevisions: Object.fromEntries(inputs.flatMap(record => {
        const revision = pinned.get(record.id)?.root?.head ?? copies.get(record.id)?.revision;
        return revision === undefined ? [] : [[record.id, revision]];
      })),
    };
    const byId = new Map(selected.map(input => [input.record.id, input]));
    const frozen = this.adoption ? freezeAdoptionInputs(build.ordered.map(record => byId.get(record.id)!)) : [];
    const sourceVector: AdoptionSource[] = build.ordered.map(record => {
      const author = pinned.get(record.id);
      if (!author?.root) return { kind: 'fixed', recordId: record.id, recordEpoch: record.authorRecordEpoch };
      return { kind: 'saved', recordId: record.id, recordEpoch: author.root.recordEpoch, head: author.root.head,
        auxiliaryVersion: author.root.auxiliaryVersion,
        files: author.files.map(({ path, fileRevision }) => ({ path, fileRevision })) };
    });
    return { applied, content: build.content, report: build.report, frozen, sourceVector,
      declarations: effectiveAuthorCandidate(build.report, declarations), selections: authorCandidateSelections(declarations) };
  }

  async convertAuthorPackToNormal(recordId: string, input?: AuthorReleaseInput): Promise<{ ok: boolean; packRecordId?: string; message: string; report?: PackReleaseReport }> {
    if (!this.hasStoredAuthorFilePack(recordId)) return this.convertEditingPackToNormal(recordId);
    let report: PackReleaseReport | undefined;
    try {
      const { bytes, savedRevision, report: builtReport } = await this.exportAuthorArchive(recordId, 'runtime', input);
      report = builtReport;
      const packRecordId = (await this.packageLibrary.importZipSource(await preparePackImport(new Blob([new Uint8Array(bytes)])), recordId)).id;
      return { ok: true, packRecordId, report, message: `已从已保存修订 r${savedRevision} 创建普通态包。` };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { ok: false, message, report: error instanceof PackReleaseError ? error.report
        : report && { ...report, diagnostic: message } };
    }
  }

  getPackOrganizationStatus(): PackOrganizationStatus {
    const loadedCount = this.publishedDatapacks.length;
    return { stage: this.packOrganizationStage ?? (loadedCount ? 'ready' : 'waiting'), loadedCount };
  }

  onPackOrganizationChange(listener: (status: PackOrganizationStatus) => void): () => void {
    this.packOrganizationListeners.add(listener);
    return () => { this.packOrganizationListeners.delete(listener); };
  }

  private setPackOrganizationStage(stage?: PackOrganizationStatus['stage']): void {
    if (this.packOrganizationStage === stage) return;
    this.packOrganizationStage = stage;
    if (!this.packOrganizationListeners.size) return;
    const status = this.getPackOrganizationStatus();
    for (const listener of this.packOrganizationListeners) {
      try { listener(status); }
      catch (error) { console.warn('[PackManager] 无法通知数据包组织状态：', error); }
    }
  }

  private organizePacks<T>(stage: 'validating' | 'registering', work: () => T,
    succeeded?: (result: T) => boolean): T {
    this.setPackOrganizationStage(stage);
    try {
      const result = work();
      this.setPackOrganizationStage(succeeded && !succeeded(result) ? 'failed' : undefined);
      return result;
    } catch (error) {
      this.setPackOrganizationStage('failed');
      throw error;
    }
  }

  private prepareFixed(records: readonly StoredPack[]): PreparedContent {
    const build = buildContent(records.map(record => ({ record })), 'prepare');
    if (build.kind !== 'prepared') throw new Error(build.report.problems[0] ?? '无法准备选中的数据包。');
    return build.content;
  }

  private installFixed(
    draft: PackConfigurationDraft,
    records: readonly StoredPack[],
    content: PreparedContent,
    accept: boolean,
  ): ReturnType<PackageLibrary['acceptPreparedConfiguration']> | undefined {
    this.assertTemporaryGamePort();
    this.assertCommandAvailable();
    if (this.applyingWorkspace || this.observing) throw new Error('游戏正在处理另一项变更。');
    const old = this.active.game;
    const resume = old.running;
    const start = old.state.activeInit ? { kind: 'continue' as const, checkpoint: old.captureSaveData() } : { kind: 'lobby' as const };
    const candidate = this.stageGame(content, records.map(record => record.datapack), records, start);
    try {
      this.activateGame(candidate);
      this.formalEditorRecords = [...records];
      this.runtimeMod = null;
      this.runtimeEditorPackRecordId = null;
      if (this.state.activeInit) this.currentGame.resumeAfterAuthoring(resume);
      return accept ? this.packageLibrary.acceptPreparedConfiguration(draft, records) : undefined;
    } finally { this.discardGame(candidate); }
  }

  applyEnabledPacks(): void {
    this.assertTemporaryGamePort();
    this.organizePacks('validating', () => {
      let draft = this.packageLibrary.configuration();
      let records = this.packageLibrary.recordsForConfiguration(draft);
      let content: PreparedContent;
      try { content = this.prepareFixed(records); }
      catch (error) {
        // Isolate an optional declaration failure only; never swallow a binding failure.
        const bad = this.packageLibrary.findInvalidOptionalPackIds(datapacks => this.validatePackDatapacks(datapacks));
        if (!bad.length) throw error;
        draft = { ...draft, enabledIds: draft.enabledIds.filter(id => !bad.includes(id)) };
        records = this.packageLibrary.recordsForConfiguration(draft);
        content = this.prepareFixed(records);
        this.devLog.record(`检测到失效数据包，首装未启用：${bad.join('、')}`, { source: 'datapack', level: 'warning' });
      }
      this.installFixed(draft, records, content, true);
    });
  }

  getPackCombinations(): import('../contracts/runtime/runtime').PackCombinations {
    type Item=import('../contracts/runtime/runtime').PackCombinationItem;
    const catalog=new Map(this.packageLibrary.listPacks().map(record=>[record.id,record]));
    const activeByPack=new Map(this.activeRecords.map(record=>[record.datapack,record]));
    const visible=(id:string|null,record:StoredPack|undefined,pack:Datapack):Item=>{
      const current=id?catalog.get(id):undefined,metadata=this.loadedStoryPackMetadata.get(pack)?.manifest;
      const known=record?.manifest??metadata;
      return {recordId:id,name:known?.name??pack.modName??'临时内容',modName:known?.modName??pack.modName??'base',
        version:known?.version??pack.version,temporary:this.storyOverlaySources.has(pack)||!id,
        match:!id?'unverified':!current?'missing':record
          ?(record.contentDigest??storedPackContentDigest(record))===(current.contentDigest??storedPackContentDigest(current))?'match':'changed'
          :'unverified'};
    };
    const formal=Boolean(this.adoptedHead&&this.adoptedInstanceId===this.active.id&&!this.runtimeMod&&!this.runningStoryContents.size);
    const running={kind:formal?'formal' as const:'temporary' as const,
      adoptionId:formal?this.adoptedHead?.adoptionId:undefined,
      items:this.publishedDatapacks.map(pack=>visible(this.runningPackRecords.get(pack)??null,activeByPack.get(pack),pack))};
    const head=this.adoptedHead;
    if(this.adoption){
      if(!head)return {running};
      const labels=new Map(this.adoptedPackLabels?.id===head.adoptionId?this.adoptedPackLabels.records.map(row=>[row.recordId,row]):[]);
      const sources=new Map(head.sources.map(source=>[source.recordId,source]));
      const items:Item[]=head.ordered.map(recordId=>{
        const label=labels.get(recordId),current=catalog.get(recordId),source=sources.get(recordId);
        // Saved author inputs may have advanced after adoption. Only a known root
        // proves the currently open working revision; preview remains authoritative.
        const root=this.workingCopies.authorSnapshot(recordId)?.root;
        const identity=!!current&&!!source&&(!source.recordEpoch||source.recordEpoch===current.authorRecordEpoch);
        const match:Item['match']=!identity?'missing':source?.kind==='saved'
          ?!root?'unverified':root.recordEpoch===source.recordEpoch&&root.head===source.head&&root.auxiliaryVersion===source.auxiliaryVersion?'match':'changed'
          :!label?.digest?'unverified':(current!.contentDigest??storedPackContentDigest(current!))===label.digest?'match':'changed';
        return {recordId,name:label?.name??recordId,modName:label?.modName??recordId,version:label?.version??'',
          ...(source?.kind==='saved'?{adoptedRevision:source.head}:{}),match};
      });
      return {running,lastSuccessful:{kind:'formal',adoptionId:head.adoptionId,items,
        ...(items.every(item=>item.match!=='missing')?{refill:[...head.ordered]}:{})}};
    }
    const applied=this.packageLibrary.getLastApplied();
    if(!applied)return {running};
    const items:Item[]=applied.packs.map(record=>{
      const current=catalog.get(record.id);
      const match:Item['match']=!current||record.authorRecordEpoch!==current.authorRecordEpoch?'missing':
        (record.contentDigest??storedPackContentDigest(record))!==(current.contentDigest??storedPackContentDigest(current))?'changed':
        applied.workingRevisions[record.id]===undefined?'match':'unverified';
      return {recordId:record.id,name:record.manifest.name,modName:record.manifest.modName,version:record.manifest.version,
        adoptedRevision:applied.workingRevisions[record.id],match};
    });
    return {running,lastSuccessful:{kind:'temporary',items,...(items.every(row=>row.match!=='missing')?{refill:applied.packs.map(record=>record.id)}:{})}};
  }

  getPackCatalog(): { entries: readonly PackCatalogEntry[]; dependencies: readonly PackCatalogDependencyHint[]; panes: readonly PackCatalogPane[] } {
    const enabled = new Set(this.packageLibrary.snapshot().enabledIds);
    const entries = this.packageLibrary.listPacks().map(pack => ({
      id: pack.id,
      packRecordId: pack.packRecordId ?? pack.id,
      modName: pack.manifest.modName,
      name: pack.manifest.name,
      version: pack.manifest.version,
      editingMode: packEditingMode(pack),
      ...(pack.sourcePackRecordId ? { sourcePackRecordId: pack.sourcePackRecordId } : {}),
      ...(pack.sourceDigest ? { sourceDigest: pack.sourceDigest } : {}),
      contentDigest: pack.contentDigest ?? storedPackContentDigest(pack),
      author: pack.manifest.author,
      ...(pack.manifest.color ? { color: pack.manifest.color } : {}),
      icon: pack.manifest.icon,
      iconUrl: pack.images.find(image => image.path === pack.manifest.icon)?.url,
      dependencies: [...pack.manifest.dependencies],
      contentCounts: { 世界线:pack.datapack.inits.length,区域:pack.datapack.areas.length,设施:pack.datapack.spots.length,
        剧情:pack.datapack.stories.length,物品:pack.datapack.items.length,角色:pack.datapack.characters.length },
      sourceKind: pack.sourceKind,
      ...(pack.sourcePath ? { sourcePath: pack.sourcePath } : {}),
      importedAt: pack.importedAt,
      exportedAt: pack.manifest.exportedAt,
      archiveExportedAt: pack.archiveExportedAt,
      localCopy: this.packageLibrary.localCopyKind(pack),
      enabled: enabled.has(pack.id),
      capabilities: {
        required: pack.manifest.modName === 'base',
        removable: !this.packRemovalReason(pack),
        removeReason: this.packRemovalReason(pack),
        ...(packEditingMode(pack) === 'editing' && this.hasFileAuthoringOwner(pack.id)
          ? { metadataReadOnlyReason: '名称和作者由作者文件管理，此处只读。' } : {}),
        reorderable: pack.manifest.modName === 'base'
          ? !enabled.has(pack.id)
          : pack.sourceKind !== 'bundle' && pack.sourceKind !== 'builtin',
        enableable: pack.manifest.modName !== 'base' || !enabled.has(pack.id),
      },
    } satisfies PackCatalogEntry));
    const entryByRecordId = new Map(entries.map(entry => [entry.packRecordId ?? entry.id, entry] as const));
    const selections = new Map(this.packageLibrary.selections().map(selection => [selection.paneKey, selection.selectedSlot] as const));
    const runtimeRecordForPane = (pane: ReturnType<PackageLibrary['panes']>[number]) => {
      const id = this.getRunningPackId(pane.identity.modId);
      return id && [pane.fixedSlot, pane.editingSlot].some(pack => (pack?.packRecordId ?? pack?.id) === id) ? id : undefined;
    };
    const panes: PackCatalogPane[] = this.packageLibrary.panes().map(pane => ({
      paneKey: pane.paneKey,
      modName: pane.identity.modId,
      version: pane.identity.versionId,
      ...(pane.fixedSlot ? { fixed: entryByRecordId.get(pane.fixedSlot.packRecordId ?? pane.fixedSlot.id) } : {}),
      ...(pane.editingSlot ? { editing: entryByRecordId.get(pane.editingSlot.packRecordId ?? pane.editingSlot.id) } : {}),
      selectedSlot: selections.get(pane.paneKey) ?? 'none',
      runtimePackRecordId: runtimeRecordForPane(pane),
    }));
    return {
      entries,
      dependencies: this.packageLibrary.dependencyHints(),
      panes,
    };
  }

  createEditingPack(sourcePackRecordId: string, versionId?: string): { ok: boolean; packRecordId?: string; message: string } {
    try {
      const result = versionId
        ? this.packageLibrary.createEditingPack(sourcePackRecordId, undefined, versionId)
        : this.packageLibrary.createEditingPack(sourcePackRecordId);
      return {
        ok: true,
        packRecordId: result.pack.id,
        message: result.kind === 'existing' ? '已打开现有编辑态数据包。' : '已从普通态数据包创建编辑态副本。',
      };
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : String(error) };
    }
  }

  async createAuthorEditingPack(sourceId: string, versionId?: string): Promise<{ ok: boolean; packRecordId?: string; message: string }> {
    if (!this.packageLibrary.hasAuthorFileStorage) return this.createEditingPack(sourceId, versionId);
    try {
      const { kind, pack } = await this.packageLibrary.createFileEditingPack(sourceId, versionId);
      return { ok: true, packRecordId: pack.id, message: kind === 'existing' ? '已打开现有编辑态数据包。' : '已创建编辑态副本及作者文件。' };
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : String(error) };
    }
  }

  convertEditingPackToNormal(sourcePackRecordId: string): { ok: boolean; packRecordId?: string; message: string } {
    try {
      const converted = this.packageLibrary.convertEditingPackToNormal(sourcePackRecordId);
      return { ok: true, packRecordId: converted.id, message: '已复制为独立普通态记录。' };
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : String(error) };
    }
  }

  createEmptyEditingPack(identity: { readonly modId: string; readonly versionId: string }): { ok: boolean; packRecordId?: string; message: string } {
    try {
      const { pack } = this.packageLibrary.createEmptyEditing(identity);
      return { ok: true, packRecordId: pack.id, message: '已创建空编辑态数据包；当前选择与 Runtime 未改变。' };
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : String(error) };
    }
  }

  async createEmptyAuthorEditingPack(identity: Parameters<AronaClickerRuntime['createEmptyEditingPack']>[0]): Promise<{ ok: boolean; packRecordId?: string; message: string }> {
    if (!this.packageLibrary.hasAuthorFileStorage) return this.createEmptyEditingPack(identity);
    try {
      const pack = await this.packageLibrary.createEmptyFileEditing(identity);
      return { ok: true, packRecordId: pack.id, message: '已创建空编辑态数据包及作者文件。' };
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : String(error) };
    }
  }

  async updateEditingPackMetadata(packRecordId: string, metadata: { readonly displayName: string; readonly author: string }): Promise<MetadataWriteResult> {
    if (this.hasFileAuthoringOwner(packRecordId)) {
      return { ok: false, status: 'rejected', message: '该包由文件工作副本管理，当前清单为只读。' };
    }
    const result = await this.packageLibrary.updateEditingPackMetadata(packRecordId, metadata);
    const current = this.packageLibrary.getPack(packRecordId);
    if (current && this.runtimeMod && this.runtimeEditorPackRecordId === packRecordId && result.status !== 'rejected') {
      this.runtimeMod = { ...this.runtimeMod, displayName: current.manifest.name, author: current.manifest.author ?? '' };
    }
    return result;
  }

  clonePackAsEditing(sourcePackRecordId: string, targetIdentity?: { readonly modId: string; readonly versionId: string }): { ok: boolean; packRecordId?: string; message: string } {
    try {
      const result = this.packageLibrary.cloneAsEditing(sourcePackRecordId, targetIdentity);
      return { ok: true, packRecordId: result.pack.id, message: result.kind === 'existing' ? '目标编辑态数据包已存在；当前选择与 Runtime 未改变。' : '已复制为编辑态数据包；当前选择与 Runtime 未改变。' };
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : String(error) };
    }
  }

  exportPackRecord(packRecordId: string, options: { readonly versionId?: string } = {}): { ok: boolean; pack?: StoredPack; message: string } {
    try {
      return { ok: true, pack: this.packageLibrary.exportPack(packRecordId, options), message: '已生成普通态数据包导出快照。' };
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : String(error) };
    }
  }

  getPackRecord(packRecordId: string): PackCatalogRecord | null {
    const pack = this.packageLibrary.getPack(packRecordId);
    if (!pack) return null;
    return {
      packRecordId: pack.packRecordId ?? pack.id,
      editingMode: packEditingMode(pack),
      ...(pack.sourcePackRecordId ? { sourcePackRecordId: pack.sourcePackRecordId } : {}),
      manifest: {
        modName: pack.manifest.modName,
        name: pack.manifest.name,
        version: pack.manifest.version,
        ...(pack.manifest.author ? { author: pack.manifest.author } : {}),
        ...(pack.manifest.color ? { color: pack.manifest.color } : {}),
        dependencies: [...pack.manifest.dependencies],
      },
      datapack: cloneJson(pack.datapack),
      images: cloneJson(pack.images),
    };
  }

  getRunningPackId(modName: string): string | undefined {
    const datapack = this.publishedDatapacks.find(pack => (pack.modName ?? 'base') === modName);
    if (!datapack) return undefined;
    return this.runningPackRecords.get(datapack);
  }

  getRunningStoryPackId(modName: string): string | undefined {
    return this.getRunningPackId(modName);
  }

  private invalidateRunningPackProjection(): void {
    this.runningPackRevision++;
    this.runningPackSources = undefined;
  }

  private get publishedDatapacks(): readonly Datapack[] {
    return this.activeDatapacks;
  }

  getRunningPackRevision(): number { return this.runningPackRevision; }

  isPackInteractionBlocked(): boolean { return this.writeBarrier || this.deletingPack; }

  async readPackWorkStates(recordIds: readonly string[]): Promise<readonly PackWorkState[]> {
    const records = recordIds.flatMap(id => {
      const pack = this.packageLibrary.getPack(id);
      return pack ? [pack] : [];
    });
    const [saved, restart] = await Promise.all([
      this.packageLibrary.readAuthorWorkStates(records.filter(pack =>
        pack.authorFiles && packEditingMode(pack) === 'editing').map(pack => pack.id)),
      this.adoption?.readRestartTarget().then(target => target ? { kind: 'target' as const, target } : { kind: 'missing' as const },
        error => ({ kind: 'unavailable' as const, message: error instanceof Error ? error.message : String(error) }))
        ?? { kind: 'session-only' as const },
    ]);
    const restartFor = (recordId: string): PackRestartTarget => {
      if (restart.kind !== 'target') return restart;
      const { head, saveRevision } = restart.target;
      const source = head.sources.find(source => source.recordId === recordId);
      return { kind: 'committed', adoptionId: head.adoptionId, saveRevision, included: Boolean(source),
        authorRevision: source?.kind === 'saved' ? source.head : undefined };
    };
    const running = new Map(this.publishedDatapacks.map(pack => [this.runningPackRecords.get(pack), pack]));
    const applied = this.adoption ? undefined : this.packageLibrary.getLastApplied();
    return records.map(pack => {
      const id = pack.id;
      const copy = this.workingCopies.get(id);
      const persisted = this.workingCopies.savedRevision(id);
      const author = saved.get(id);
      const loaded = running.get(id);
      const manifest = loaded && this.loadedStoryPackMetadata.get(loaded)?.manifest;
      const editing = packEditingMode(pack) === 'editing';
      const hasUnsavedInput = this.workingCopies.isDirty(id);
      return {
        recordId: id, name: pack.manifest.name, editing,
        workingRevision: copy?.revision, workingStamp: copy && this.workingCopies.workingStamp(copy), hasUnsavedInput,
        saveStatus: this.workingCopies.authorSaveState(id), savedStamp: author?.savedStamp,
        savedRevision: author?.root.head ?? (this.workingCopies.isAuthorView(id) ? undefined : persisted),
        baselineRevision: author?.root.baseline,
        pendingInputCount: copy?.fieldInputs?.length ?? (copy ? 0 : author?.pendingInputCount ?? 0),
        savedPendingInputCount: author?.pendingInputCount ?? 0,
        running: loaded && { name: manifest?.name ?? loaded.modName ?? 'base', modName: loaded.modName ?? 'base',
          version: manifest?.version ?? loaded.version, editing },
        runningRevision: loaded && (!this.adoption || this.adoptedInstanceId === this.active.id) ? this.getAppliedWorkingRevision(id) : undefined,
        restart: restartFor(id),
        lastSuccessfulRevision: this.getAppliedWorkingRevision(id) ?? applied?.lastSuccessfulRevisions?.[id],
      };
    });
  }

  getAppliedWorkingRevision(id: string): number | undefined {
    const chosen = this.adoptedHead?.sources.find(row => row.recordId === id);
    if (this.adoption) return chosen?.kind === 'saved' ? chosen.head : undefined;
    return this.packageLibrary.getLastApplied()?.workingRevisions[id];
  }

  async openPackWorkingCopy(id: string, zip?: Blob) {
    if (!this.getEditorPackSources().some(row=>row.packRecordId===id && row.editingMode==='editing')) throw new Error('数据包当前未正式采用或不可编辑。');
    if (this.fileOnlyAuthoring) throw new Error('请从包库打开作者文件。');
    const pack = this.requireEditingPack(id);
    if (pack.authorFiles) throw new Error('该包已有作者文件，请通过文件入口打开。');
    const material = zip ? { kind: 'original' as const, files: await forkAuthorFiles(await extractPackFiles(zip), pack) }
      : await this.packageLibrary.workCopyAuthorMaterial(id);
    return this.workingCopies.create(pack, material);
  }

  previewAuthorFilePack(id: string): Promise<AuthorPackPreview> {
    if (!this.getEditorPackSources().some(row=>row.packRecordId===id)) return Promise.reject(new Error('数据包当前未正式采用。'));
    return this.packageLibrary.previewAuthorFilePack(id);
  }

  authorPathContinues(id: string, path: string, from: number, through?: number): Promise<boolean> {
    if (!this.getEditorPackSources().some(row=>row.packRecordId===id)) return Promise.resolve(false);
    return this.packageLibrary.authorPathContinues(id, path, from, through);
  }

  canOpenAuthorFilePack(id: string): boolean {
    return this.packageLibrary.hasAuthorFileStorage && (!this.workingCopies.owns(id) || this.workingCopies.isAuthorView(id));
  }

  hasStoredAuthorFilePack(id: string): boolean {
    const pack = this.packageLibrary.getPack(id);
    return Boolean(pack?.authorFiles && packEditingMode(pack) === 'editing');
  }

  /** Exact adopted records supply both writable root and reference evidence.
   * A missing current source is not permission to substitute a library sibling. */
  private authorSelection(recordId?: string): readonly StoredPack[] {
    const sources = this.getEditorPackSources();
    if (recordId && !sources.some(source => source.packRecordId === recordId && source.editingMode === 'editing'))
      throw new Error('目标数据包未正式采用或不可编辑。');
    if (sources.length !== this.formalEditorRecords.length)
      throw new Error('正式采用来源缺失，无法核实完整引用。');
    return sources.map(source => {
      const record = this.packageLibrary.getPack(source.packRecordId);
      if (!record) throw new Error('正式采用来源已失效：' + source.packRecordId);
      return record;
    });
  }

  /** Capture exact current authors of the formally adopted package vector. */
  async openWorkingContentQuery(focus: readonly string[] = [], _configuration?: PackConfigurationDraft, renameRecordId?: string): Promise<WorkingQueryOpen> {
    const generation = this.workingContentQueries.begin();
    try {
      const sources = this.formalEditorRecords;
      const selected = this.authorSelection(renameRecordId);
      const active = new Set(selected.map(record => record.id));
      if (focus.some(id => !active.has(id))) throw new Error('未正式采用数据包不可进入编辑器查询。');
      const records = [...selected];
      const captured = records.map(record => ({ record, selected: active.has(record.id), copy: this.workingCopies.get(record.id) }));
      const current = () => this.formalEditorRecords === sources && !this.isPackInteractionBlocked()
        && captured.every(({ record, copy }) => this.packageLibrary.getPack(record.id) === record && this.workingCopies.get(record.id) === copy);
      let pinned = new Map<string, AuthorPackPreview>();
      try {
        pinned = await this.packageLibrary.pinAuthorFiles(captured.filter(row => !row.copy && row.record.authorFiles).map(row => row.record.id));
      } catch {
        // Already-captured work and fixed content may still be read, with an explicit source gap.
      }
      const selectionId = JSON.stringify([this.getRunningPackRevision(), selected.map(record => record.id)]);
      return this.workingContentQueries.publish(generation, selectionId,
        captured.map(row => ({ ...row, pinned: pinned.get(row.record.id) })), current, renameRecordId, builtinPictures.map(picture => picture.id));
    } catch (error) {
      if (!this.workingContentQueries.current(generation)) return { kind: 'stale', reason: '较新的编辑替换了此报告。' };
      return { kind: 'unavailable', reason: error instanceof Error ? error.message : String(error) };
    }
  }

  async openAuthoringWorkingView(id: string, canOpen: () => boolean = () => true) {
    const revision = this.getRunningPackRevision();
    const authorized = () => canOpen() && !this.isPackInteractionBlocked() && this.getRunningPackRevision() === revision
      && this.getEditorPackSources().some(source => source.packRecordId === id && source.editingMode === 'editing');
    if (!authorized()) throw new Error('数据包尚未正式采用或不可编辑，请先在包管理中采用。');
    const existing = this.workingCopies.get(id);
    if (existing) return existing;
    const owner = this.packageLibrary.getPack(id);
    const preview = await this.previewAuthorFilePack(id);
    if (!authorized() || this.packageLibrary.getPack(id) !== owner) throw new Error('数据包来源已变化，请重新打开。');
    return this.workingCopies.get(id) ?? this.workingCopies.attachAuthorPreview(preview, {
      save: (base, commit) => this.packageLibrary.saveAuthorFileAction(base, commit),
      readBatch: batch => this.packageLibrary.readAuthorBatch(batch),
      protectSwitchDraft: request => this.packageLibrary.protectAuthorSwitchDraft(request),
      reload: () => this.packageLibrary.previewAuthorFilePack(id),
    }, () => authorized() && this.packageLibrary.getPack(id) === owner);
  }

  async saveAuthorFilePack(preview: AuthorPackPreview, commit: AuthorFileCommit) {
    if (!this.canOpenAuthorFilePack(preview.recordId)) throw new Error('该包仍有旧工作副本，或作者文件存储不可用。');
    return this.packageLibrary.saveAuthorFilePack(preview, commit);
  }

  async listAuthorSwitchRecovery(id?: string) {
    const allowed = new Set(this.getEditorPackSources().map(row=>row.packRecordId));
    if (id && !allowed.has(id)) return [];
    const generation = this.formalEditorRecords;
    const drafts = id ? await this.packageLibrary.listAuthorSwitchDrafts(id)
      : (await Promise.all([...allowed].map(record=>this.packageLibrary.listAuthorSwitchDrafts(record)))).flat();
    if(this.formalEditorRecords!==generation)return [];
    return drafts.map(draft => {
      const owner = this.packageLibrary.getPack(draft.stamp.recordId);
      return { stamp: draft.stamp, createdAt: draft.createdAt, paths: draft.files.map(file => file.path),
        unfinishedCount: draft.unfinished?.fields.length ?? 0,
        orphaned: owner?.authorRecordEpoch !== draft.stamp.recordEpoch };
    });
  }

  /** A new author operation belongs to the formal adoption under which it was
   * requested. Accepted file tickets have their own lifetime and never use this guard. */
  captureAuthorWriteAuthority(id: string, isCurrent: () => boolean = () => true): () => boolean {
    const adopted = this.formalEditorRecords;
    return () => isCurrent() && adopted === this.formalEditorRecords && !this.isPackInteractionBlocked()
      && this.getEditorPackSources().some(row => row.packRecordId === id && row.editingMode === 'editing');
  }

  async restoreAuthorSwitchRecovery(stamp: AuthorSwitchDraftStamp, isCurrent: () => boolean = () => true) {
    const authorized = this.captureAuthorWriteAuthority(stamp.recordId, isCurrent);
    if (!authorized()) throw new Error('数据包当前未正式采用或不可编辑。');
    const draft = (await this.packageLibrary.listAuthorSwitchDrafts(stamp.recordId))
      .find(item => sameAuthorSwitchDraft(item.stamp, stamp));
    if (!draft || (await sealAuthorSwitchDraftRequest(draft)).digest !== draft.stamp.digest) {
      throw new Error('所选草稿已变化或损坏，不恢复任何内容。');
    }
    if (!authorized()) throw new Error('恢复期间作者来源已变化，封存原件仍在。');
    if (!this.workingCopies.isAuthorView(stamp.recordId)) await this.openAuthoringWorkingView(stamp.recordId, authorized);
    const copy = await this.workingCopies.restoreSwitchDraft(draft, authorized);
    return { copy, unfinished: draft.unfinished };
  }

  async exportAuthorSwitchRecovery(stamp: AuthorSwitchDraftStamp) {
    const draft = (await this.packageLibrary.listAuthorSwitchDrafts(stamp.recordId))
      .find(item => sameAuthorSwitchDraft(item.stamp, stamp));
    if (!draft) throw new Error('所选草稿已变化，无法导出。');
    const stored = async (prefix: string, file: { path: string; bytes: Blob }) => ({
      path: prefix + file.path, content: new Uint8Array(await file.bytes.arrayBuffer()),
    });
    return writeZipArchive({ entries: [
      { path: 'switch-draft.json', content: JSON.stringify({ stamp: draft.stamp, base: draft.base,
        source: draft.source, files: draft.files.map(({ path, file, expectedFileRevision }) => ({
          path, expectedFileRevision, operation: file ? 'replace' : 'remove', kind: file?.kind,
        })), recovery: draft.recovery, unfinished: draft.unfinished }, null, 2) },
      ...await Promise.all(draft.baseFiles.map(file => stored('base/', file))),
      ...await Promise.all(draft.files.flatMap(({ file }) => file ? [stored('changes/', file)] : [])),
    ] });
  }

  async discardAuthorSwitchRecovery(stamp: AuthorSwitchDraftStamp) {
    return this.packageLibrary.discardAuthorSwitchDraft(stamp);
  }

  private authorEditorFileVersion(recordId: string, path: string, source: AuthorEditorFileSource): AuthorEditorFileVersion {
    if (!this.getEditorPackSources().some(row => row.packRecordId === recordId)) throw new Error('数据包当前未正式采用。');
    if (source !== 'baseline') throw new Error('文件工具只能查看原版文件或明确指定的修订。上次可运行只按声明记录。');
    const root = this.workingCopies.authorSnapshot(recordId)?.root;
    if (this.destroyed || !root) throw new Error('当前工作文件还没有可核对的作者基线。');
    return { source, recordId, path, recordEpoch: root.recordEpoch, revision: root.baseline };
  }

  /** Metadata proves a missing baseline without loading its bytes; the read still verifies the record. */
  hasAuthorEditorFileVersion(recordId: string, path: string, source: AuthorEditorFileSource): boolean | undefined {
    if (!this.getEditorPackSources().some(row => row.packRecordId === recordId) || source !== 'baseline') return false;
    const snapshot = this.workingCopies.authorSnapshot(recordId);
    if (!snapshot?.root) return false;
    const files = snapshot.baselineFiles ?? (snapshot.root.baseline === snapshot.root.head ? snapshot.files : undefined);
    return files?.some(file => file.path === path);
  }

  async readAuthorEditorFileVersion(recordId: string, path: string, source: AuthorEditorFileSource):
  Promise<{ version: AuthorEditorFileVersion; file: AuthorFile }> {
    const generation = this.formalEditorRecords;
    const version = this.authorEditorFileVersion(recordId, path, source);
    const file = await this.packageLibrary.readAuthorFileAt(recordId, path, version.revision, version);
    if (this.formalEditorRecords !== generation || !sameAuthorFileVersion(version, this.authorEditorFileVersion(recordId, path, source))) {
      throw new Error('读取期间版本已变化，请重新查看。');
    }
    return { version, file };
  }

  async makeAuthorEditorFileVersionCurrent(version: AuthorEditorFileVersion, copy: PackWorkingCopy, isCurrent: () => boolean) {
    const { recordId, path, source, revision } = version;
    const authorized = this.captureAuthorWriteAuthority(recordId, isCurrent);
    const matches = () => authorized() && sameAuthorFileVersion(version, this.authorEditorFileVersion(recordId, path, source));
    if (copy.recordId !== recordId || !copy.baseline.some(file => file.path === path) || !matches()) {
      throw new Error('当前文档或所选版本已变化，未替换工作稿。');
    }
    return this.workingCopies.restoreAuthorBytes(copy, path, async () => {
      const file = await this.packageLibrary.readAuthorFileAt(recordId, path, revision, version);
      if (!matches()) throw new Error('读取期间所选版本已变化，未替换工作稿。');
      return file;
    }, matches, { stageOnly: true });
  }

  async restoreAuthorEditorFile(id: string, path: string, source: number | 'baseline',
    isCurrent: () => boolean = () => true): Promise<PackWorkingCopy> {
    const authorized = this.captureAuthorWriteAuthority(id, isCurrent);
    if (!authorized()) throw new Error('数据包当前未正式采用或不可编辑。');
    const copy = this.workingCopies.get(id);
    if (!copy || !this.workingCopies.isAuthorView(id)) throw new Error('请先打开作者文件。');
    const currentRevision = () => source === 'baseline' ? this.workingCopies.authorBaseline(id) : source;
    const revision = currentRevision();
    if (revision === undefined || !Number.isSafeInteger(revision) || revision < 0) throw new Error('当前文件没有可取回的指定修订。');
    const recordEpoch = this.workingCopies.authorSnapshot(id)?.root?.recordEpoch;
    if (!recordEpoch) throw new Error('作者文件记录不可用或已经变化。');
    return this.workingCopies.restoreAuthorBytes(copy, path,
      () => this.packageLibrary.readAuthorFileAt(id, path, revision, { recordEpoch }),
      () => authorized() && currentRevision() === revision && this.workingCopies.authorSnapshot(id)?.root?.recordEpoch === recordEpoch);
  }

  /** Temporary fixture bootstrap; a formal session is restored only by bootAdoptedSession. */
  restoreAppliedWorkspace(): boolean {
    if (this.adoption) throw new Error('正式会话只能从当前采用记录恢复。');
    const applied = this.packageLibrary.getLastApplied();
    if (!applied) return false;
    try {
      for (const pack of applied.packs) {
        if (pack.contentDigest && storedPackContentDigest(pack) !== pack.contentDigest) {
          throw new Error(`内容与记录不符：${pack.id}`);
        }
      }
      // Existing startup reads only the recorded inputs. There is no read of the working copy.
      this.installFixed(this.packageLibrary.configuration(), applied.packs, this.prepareFixed(applied.packs), false);
      return true;
    } catch (error) {
      throw new Error(`无法恢复上次应用的数据包，请保留本机数据并重试。${error instanceof Error ? error.message : String(error)}`);
    }
  }

  override acquireWorkspaceAuthoring(): () => void {
    this.assertCommandAvailable();
    let group = this.workspaceEditors;
    if (!group || group.owner !== this.active) {
      const owner = this.active;
      group = { owner, borrowers: 0, release: this.holdAuthoringOwner(owner, owner.game.running),
        versions: this.createAuthorContentSession(true), sources: new Map() };
      this.workspaceEditors = group;
      void group.versions.restore(this.authorVersionOwners(this.formalEditorRecords));
      this.authoringCheckpoint = { revision: this.runningPackRevision, instanceId: owner.id };
    }
    const acquired = group;
    acquired.borrowers++;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      acquired.borrowers--;
      if (this.workspaceEditors === acquired && !this.applyingWorkspace) this.finishWorkspaceAuthoring();
    };
  }

  private holdAuthoringOwner(owner: OwnedGame, running: boolean): () => void {
    return owner.game.acquireWorkspaceAuthoring(running, () =>
      !this.destroyed && !this.authorityLost && !this.writeBarrier && this.active === owner);
  }

  private finishWorkspaceAuthoring(): void {
    const group = this.workspaceEditors;
    if (!group || group.borrowers !== 0) return;
    this.workspaceEditors = undefined;
    this.authoringCheckpoint = undefined;
    this.disposeAuthorContentSession(group);
    group.release();
  }

  /** Inspect the same fixed sources and assets as adoption without creating a game or writing storage. */
  async preflightSavedConfiguration(draft: PackConfigurationDraft, selected: readonly SavedStamp[]): Promise<WorkspaceApplyResult> {
    if (this.destroyed || this.authorityLost || this.writeBarrier || this.applyingWorkspace) {
      return { ok: false, message: '当前运行环境不能预检。' };
    }
    const owner = this.active;
    const revision = this.packageLibrary.currentDirectoryRevision;
    try {
      const inputs = this.packageLibrary.recordsForConfiguration(draft);
      const expected = this.expectedWorkspaceSources(inputs, selected);
      const check = () => {
        if (this.destroyed || this.authorityLost || this.active !== owner || this.applyingWorkspace
          || revision !== this.packageLibrary.currentDirectoryRevision
          || inputs.some(record => this.packageLibrary.getPack(record.id) !== record)) {
          throw new Error('准备期间运行版本或包目录已变化，请重新预检。');
        }
      };
      const selection = this.captureAuthorVersions(inputs);
      const versions = selection instanceof Promise ? await selection : selection;
      const { report, frozen, selections } = await this.buildPackageCandidate(inputs, new Map(), check, true, expected, check, versions);
      if (this.adoption) await captureAdoptedPictures(frozen, report, this.readAdoptedPicture);
      check();
      return { ok: true, message: '已保存材料通过预检。正式采用仍需重新核对来源和续局进度。'
        + (selections.length ? ' 本次候选使用历史内容：' + selections.join('、') : '') };
    } catch (error) {
      return { ok: false, phase: 'validate-candidate', message: error instanceof Error ? error.message : String(error) };
    }
  }

  private expectedWorkspaceSources(inputs: readonly StoredPack[], selected?: readonly SavedStamp[]): Map<string, SavedStamp> {
    const expected = new Map(selected?.map(stamp => [stamp.recordId, stamp]));
    if (selected && inputs.some(record => record.authorFiles && packEditingMode(record) === 'editing' && !expected.has(record.id))) {
      throw new Error('缺少所选作者文件的已保存凭据，请重新核对采用范围。');
    }
    return expected;
  }

  async applySavedConfiguration(draft: PackConfigurationDraft, selected: readonly SavedStamp[], startNewTest = false) {
    return this.applyWorkspaceConfiguration(draft, startNewTest, { source: 'saved', selected });
  }

  applyWorkspaceConfiguration(draft: PackConfigurationDraft, startNewTest = false,
    options: WorkspaceApplySource = { source: 'save' }): Promise<WorkspaceApplyResult> {
    return this.applyWorkspaceConfigurationInternal(draft, startNewTest, options);
  }

  private async applyWorkspaceConfigurationInternal(draft: PackConfigurationDraft, startNewTest: boolean,
    { source, selected }: WorkspaceApplySource, retainPrevious?: DurableHead): Promise<WorkspaceApplyResult & { contentBlocked?: true }> {
    if (this.deletingPack || this.applyingWorkspace || this.writeBarrier || this.observing || this.destroyed) {
      return { ok: false, message: '正在应用工作版本或游戏已退出。' };
    }
    this.applyingWorkspace = true;
    const serial = ++this.preparationSerial;
    const old = this.active;
    const revision = this.runningPackRevision;
    let candidate: CandidateGame | undefined;
    let wasRunning = false;
    let wasPresenting = false;
    let barrierEntered = false;
    let committed = false;
    let handedOver = false;
    let pendingOperationId: string | undefined;
    let restoreHolds: readonly RestoreHold[] = [];
    let phase: WorkspaceApplyPhase = 'resolve-inputs';
    const startedAt = performance.now();
    try {
      const plan = { enabledIds: [...draft.enabledIds], order: [...draft.order] };
      let inputs = this.packageLibrary.recordsForConfiguration(plan);
      const selection = retainPrevious ? undefined : this.captureAuthorVersions(inputs);
      const versions = selection instanceof Promise ? await selection : selection;
      const authorFiles = this.packageLibrary.hasAuthorFileStorage;
      if (this.authoringCheckpoint &&
        (this.authoringCheckpoint.revision !== revision || this.authoringCheckpoint.instanceId !== old.id)) {
        throw new Error('进入编辑器后运行版本已变化，请返回游戏后重新进入。');
      }
      const copies = this.workingCopies.capture();
      const enabled = new Set(inputs.map(record => record.id));
      const buildCopies = new Map(source === 'saved' ? [] : [...copies].filter(([id]) =>
        enabled.has(id) && !this.workingCopies.isAuthorView(id)));
      const saving = source === 'saved' ? [] : [...copies.values()].filter(copy => enabled.has(copy.recordId)
        && this.workingCopies.isDirty(copy.recordId));
      const expectedSaved = this.expectedWorkspaceSources(inputs, selected);
      phase = 'save-working-files';
      const working = await prepareAdoptionWorking(this.workingCopies,copies,enabled,saving,expectedSaved,Boolean(this.adoption),
        () => { phase = 'protect-working-drafts'; });
      if (!working.ok) return working;
      const { protectedDrafts, authorsStillClear, draftsStillCurrent } = working;

      phase = 'build-candidate';
      if (authorFiles) {
        const current = this.packageLibrary.recordsForConfiguration(plan);
        // The first save of a generated preview may add its owner marker without changing the catalog content.
        if (current.length !== inputs.length || current.some((pack, i) => pack.id !== inputs[i].id || pack.contentDigest !== inputs[i].contentDigest)) {
          throw new Error('准备工作文件时启用包目录已变化，请重新应用。');
        }
        inputs = current;
      }
      for (const copy of source === 'saved' ? [] : copies.values()) {
        const input = copy.fieldInputs?.[0];
        if (enabled.has(copy.recordId) && input) throw new Error(`[${input.path}] ${input.id}.${input.field} 有尚未修正的字段输入。`);
      }
      const directoryRevision = this.packageLibrary.currentDirectoryRevision;
      const { applied: inspection, content, report, frozen: material, sourceVector, declarations, selections } = await this.buildPackageCandidate(inputs, buildCopies, () => {
        if (this.destroyed || this.active !== old || revision !== this.runningPackRevision
          || inputs.some(record => this.packageLibrary.getPack(record.id) !== record)) {
          throw new Error('运行版本或包记录已发生变化，请重试。');
        }
        phase = 'validate-candidate';
      }, source === 'saved', expectedSaved, undefined, versions);
      const versionNote = selections.length ? ' 使用历史内容：' + selections.join('、') + '。' : '';
      const frozen = this.adoption ? await captureAdoptedPictures(material, report, this.readAdoptedPicture) : material;
      const applied = this.adoption ? { ...inspection, packs: frozen.map(input => input.record) } : inspection;
      const identity: AdoptionIdentity | undefined = this.adoption ? await adoptionIdentity(content, frozen) : undefined;
      const builtAt = performance.now();
      if (identity && !startNewTest && (source === 'saved' || saving.length === 0) && protectedDrafts.length === 0) {
        phase = 'record-applied-version';
        const unchanged = await this.confirmUnchangedAdoption(old, { identity, selection: plan,
          ordered: applied.packs.map(pack => pack.id), sources: sourceVector }, directoryRevision,
        () => !this.destroyed && this.runningPackRevision === revision && draftsStillCurrent()
          && this.packageLibrary.currentDirectoryRevision === directoryRevision
          && inputs.every(record => this.packageLibrary.getPack(record.id) === record));
        if (unchanged) return { ok: true, unchanged: true, appliedRevisions: applied.workingRevisions,
          message: '内容与当前进度已采用，本次未改写记录或切换游戏。' + versionNote };
      }
      phase = 'install-candidate';
      this.setPackOrganizationStage('loading');
      candidate = this.stageGame(content, applied.packs.map(pack => pack.datapack), applied.packs, { kind: 'lobby' });
      const candidateGame = candidate.owner.game;
      if (this.active !== old || this.runningPackRevision !== revision || this.destroyed) {
        throw new Error('运行版本已发生变化，请重试。');
      }
      const candidateProof = identity
        ? await bindSaveProof({
        maps: candidateGame.registry.maps
      }, (...args) => candidateGame.bindCurrentCheckpointRules(...args), identity, report, sourceVector) : undefined;
      const boundAt = performance.now();
      const recordWarning = await this.recordPreparedAuthorDeclarations(declarations, () => !this.destroyed && !this.authorityLost
        && this.preparationSerial === serial && this.active === old && this.runningPackRevision === revision
        && versions?.isActive() !== false && this.packageLibrary.currentDirectoryRevision === directoryRevision);
      this.beginWriteBarrier(old);
      barrierEntered = true;
      wasPresenting = old.game.storyService.suspendPlayback();
      wasRunning = old.game.pauseForAuthoring();
      if (this.progressWrite) await this.progressWrite;
      if (this.destroyed || this.authorityLost || this.active !== old) throw new Error('当前游戏授权已经变化。');
      if (!draftsStillCurrent()) {
        phase = 'protect-working-drafts';
        throw new Error(authorsStillClear() ? '本次封存后又有新输入，请先保留新稿再采用。' : '启用包出现作者保存冲突，未开始采用。');
      }
      const intendedRunning = this.workspaceEditors?.owner === old
        ? old.game.authoringRunningIntent : wasRunning;
      if (!startNewTest) {
        phase = 'resume-current-test';
        if (candidateProof) {
          const oldProof = this.activeSaveProof;
          if (!oldProof || this.adoptedInstanceId !== old.id) throw new Error('原局没有可恢复的正式依据。');
          const checkpoint = currentCheckpoint((...args) => old.game.captureCurrentCheckpoint(...args), oldProof, this.clockFor(Boolean(old.game.state.activeInit), intendedRunning));
          restoreHolds = restoreCheckpoint((...args) => candidateGame.prepareCurrentRestore(...args), (...args) => candidateGame.installCurrentRestore(...args), candidateProof, checkpoint,
            { kind: 'adopt-continue', source: oldProof.basis }).holds;
        } else {
          candidate.owner.game.load(old.game.captureSaveData(), { strictResume: true });
        }
      }

      phase = 'record-applied-version';
      const restoredAt = performance.now();
      const takeover = () => {
        committed = true;
        const editors = this.workspaceEditors;
        this.activateGame(candidate!, !startNewTest && editors?.owner === old);
        // Only this explicit continue-test operation authorizes transferring the
        // hold. Other swaps and a deliberate restart retire the prior game.
        if (!startNewTest && editors?.owner === old) {
          editors.owner = this.active;
          editors.release = this.holdAuthoringOwner(this.active, intendedRunning);
          this.workspaceEditors = editors;
          this.authoringCheckpoint = { revision: this.runningPackRevision, instanceId: this.active.id };
        }
        this.runtimeMod = null;
        this.runtimeEditorPackRecordId = null;
        this.publishContentReport(report, sourceVector);
        this.formalEditorRecords = [...this.activeRecords];
        handedOver = true;
      };
      if (this.adoption && identity && candidateProof) {
        const store = this.adoption;
        const clock = this.clockFor(Boolean(candidate.owner.game.state.activeInit), intendedRunning && !startNewTest);
        const checkpoint = currentCheckpoint((...args) => candidateGame.captureCurrentCheckpoint(...args), candidateProof, clock);
        const oldProgress = retainPrevious ?? this.progressHead;
        const operationId = crypto.randomUUID();
        const adoptionId = crypto.randomUUID();
        const heading: Omit<AdoptionHead, 'format' | 'directoryRevisionAtCommit'> = {
          adoptionId, operationId, selection: plan, ordered: applied.packs.map(pack => pack.id), sources: sourceVector, identity,
        };
        const requestDigest = await adoptionDigest({ source, startNewTest, oldProgress, identity, plan, sourceVector, protectedDrafts,
          ...(retainPrevious ? { retainPrevious: true } : {}) });
        // Continuing an edited game can retain detached chat histories, but a
        // view location only describes the adoption in which it was captured.
        const presentation = !startNewTest && this.currentPresentation?.chatHistories!==undefined
          ? {chatHistories:this.currentPresentation.chatHistories} : undefined;
        const progressDigest = await progressIntegrity(checkpoint, presentation);
        this.durableOperation = true;
        try {
          await publishPreparedAdoption(this.packageLibrary,store,plan,inputs,applied.packs,
            { operationId, requestDigest, expected: oldProgress, directoryRevision,
              head: heading, material: { adoptionId, inputs: frozen }, checkpoint, progressDigest, protectedDrafts, presentation,
              ...(retainPrevious ? { retainPrevious: true } : {}) },
            { draftsStillCurrent, authorsStillClear }, {
              takeover: receipt => {
                takeover();
                this.noteAdoptedHead({ ...heading, format: 'ac-adoption-1', directoryRevisionAtCommit: receipt.directoryRevision });
                this.activeSaveProof = candidateProof;
                this.lastPersistedClock = clock;
                this.currentPresentation = presentation;
                this.progressCommitted(receipt.after);
              },
              markCommitted: () => { committed = true; },
              isCommitted: () => committed,
              loseAuthority: () => this.loseAuthority(),
              markPending: id => { pendingOperationId = id; },
            });
        } finally { this.durableOperation = false; }
      } else {
        if (this.adoption) throw new Error('缺少正式采用凭据，未写入当前版本。');
        // Temporary test hosts may exercise the author directory adapter without writing any formal checkpoint.
        await this.packageLibrary.publishConfiguration(plan, inputs, applied, takeover);
      }
      if (handedOver) this.reportRestoreHolds(restoreHolds);
      if (handedOver && !startNewTest && !this.authoringCheckpoint && !this.destroyed && !this.authorityLost) {
        // The owner is already durable and published. Resume only that owner;
        // a driver fault is not an uncommitted attempt, nor a reason to revive the old one.
        this.setWriteBarrier(false);
        try {
          this.currentGame.resumeAfterAuthoring(wasRunning);
        } catch (error) {
          this.loseAuthority();
          this.devLog.record(`采用已提交，但运行恢复未完成：${error instanceof Error ? error.message : String(error)}`,
            { source: 'save', level: 'error' });
          return { ok: false, phase, committed: true, recoverable: false,
            message: '工作版本已写入，但帧或故事播放未能恢复。请重新打开游戏继续。' };
        }
      }
      const ms = (end: number, from: number) => Math.round(end - from);
      this.devLog.record(`工作版本已应用 · ${applied.packs.length} 个包 · 准备及校验 ${ms(builtAt, startedAt)} ms · 绑定 ${ms(boundAt, builtAt)} ms · 恢复 ${ms(restoredAt, boundAt)} ms · 提交 ${ms(performance.now(), restoredAt)} ms`,
        { source: 'datapack', level: 'info' });
      return { ok: true, appliedRevisions: applied.workingRevisions, ...(recordWarning ? { authorHistoryWarning: true } : {}), message: (startNewTest
        ? '已应用工作版本，可以选择世界线开始新测试。' : '已应用工作版本。') + versionNote + (recordWarning ?? '') };
    } catch (error) {
      if (handedOver) return { ok: true, committed: true, observationWarning: true, message: '工作版本已采用，部分界面更新失败。' };
      if (pendingOperationId) return { ok: false, phase, pendingOperationId, recoverable: false,
        message: '无法核定本次采用是否写入，已停止旧局。重新打开会从正式采用记录恢复。' };
      if (committed) {
        return { ok: false, phase, committed: true, recoverable: false,
          message: '工作版本已写入，当前实例未完成接管。请重新打开游戏恢复。' };
      }
      return { ok: false, phase, message: error instanceof Error ? error.message : String(error),
        ...(error instanceof StartupContentError ? { contentBlocked: true as const } : {}),
        ...(phase === 'resume-current-test' ? { resumeIncompatible: true } : {}) };
    } finally {
      if (candidate) this.discardGame(candidate);
      this.applyingWorkspace = false;
      if (barrierEntered && !this.destroyed && !this.authorityLost && !pendingOperationId && (!committed || handedOver)) this.setWriteBarrier(false);
      if (barrierEntered && !this.authoringCheckpoint && !this.destroyed && !this.authorityLost && !pendingOperationId
        && !committed && this.active === old && (wasRunning || wasPresenting)) {
        try { old.game.resumeAfterAuthoring(wasRunning); }
        catch (error) {
          this.loseAuthority();
          this.devLog.record(`原局运行恢复未完成：${error instanceof Error ? error.message : String(error)}`,
            { source: 'save', level: 'error' });
        }
      }
      try { this.finishWorkspaceAuthoring(); }
      catch (error) { this.loseAuthority(); this.devLog.record(String(error), { source: 'save', level: 'error' }); }
      this.setPackOrganizationStage(this.authorityLost || pendingOperationId || committed && !handedOver ? 'failed' : undefined);
    }
  }

  /** Editor authority follows the successfully adopted record vector, not the
   * library configuration draft or a temporary preview overlay. */
  getEditorPackSources(): readonly EditorPackSource[] {
    if (this.destroyed || this.authorityLost) return [];
    const records = this.formalEditorRecords;
    const currentRecords = records.map(record => this.packageLibrary.getPack(record.id));
    // An incomplete formal vector cannot stand in for a complete reference scope.
    if (currentRecords.some((current,i)=>!current || current.authorRecordEpoch!==records[i].authorRecordEpoch)) return [];
    const cache = this.editorSourcesCache;
    if (cache?.adopted === records && currentRecords.every((record,i)=>cache.current[i]===record)) return cache.rows;
    const rows: readonly EditorPackSource[] = records.flatMap((record,i) => {
      const current = currentRecords[i];
      if (!current || current.authorRecordEpoch !== record.authorRecordEpoch) return [];
      // A row witnesses the exact published and library record, not just the
      // Mod/version string. Saving a different pack must not replace it.
      if (cache?.adopted === records && cache.current[i] === current) return [cache.rows[i]];
      const pack = record.datapack;
      return [{packRecordId:record.id, modName:record.manifest.modName, name:current.manifest.name,
        version:current.manifest.version, temporary:false, dependencies:[...record.manifest.dependencies],
        editingMode:packEditingMode(current), contentDigest:current.contentDigest,
        stories:pack.stories.map(row => ({id:row.id,label:row.name || row.id})),
        entries:[...pack.activeStories.map(row=>({id:row.id,label:row.openingTitle || row.id,type:'active' as const})),
          ...pack.passiveStories.map(row=>({id:row.id,label:row.openingTitle || row.id,type:'passive' as const}))]}];
    });
    this.editorSourcesCache = {adopted:records,current:currentRecords,rows};
    return rows;
  }

  getRunningPackSources(): readonly RunningPackSource[] {
    return this.runningPackSources ??= this.publishedDatapacks.flatMap(pack => {
      const modName = pack.modName ?? 'base';
      const packRecordId = this.getRunningPackId(modName);
      if (!packRecordId) return [];
      const manifest = this.loadedStoryPackMetadata.get(pack)?.manifest;
      const content = this.runningStoryContents.get(pack) ?? pack;
      return [{ packRecordId, modName, name: manifest?.name ?? modName,
        version: manifest?.version ?? pack.version, temporary: this.storyOverlaySources.has(pack),
        dependencies: [...(manifest?.dependencies ?? [])],
        stories: content.stories.map(row => ({ id: row.id, label: row.name || row.id })),
        entries: [
          ...content.activeStories.map(row => ({ id: row.id, label: row.openingTitle || row.id, type: 'active' as const })),
          ...content.passiveStories.map(row => ({ id: row.id, label: row.openingTitle || row.id, type: 'passive' as const })),
        ] }];
    });
  }

  getStoryPackSources(source: StoryPackSource, view: 'prototype' | 'effective' = 'prototype') {
    const content = this.resolveStoryPackSources(source);
    const stories = this.runningStoryContents;
    if (view === 'effective') content.datapacks = content.datapacks.map(pack => stories.get(pack) ?? pack);
    return structuredClone(content);
  }

  private resolveStoryPackSources(source: StoryPackSource) {
    const root = this.publishedDatapacks.find(pack => (pack.modName ?? 'base') === source.modName);
    if (!root || this.getRunningPackId(source.modName) !== source.packRecordId) {
      return { datapacks: [], issues: [`来源 Mod「${source.modName}」当前未载入，请先在数据包管理中应用所需版本。`], images: [] };
    }
    const metadata = this.loadedStoryPackMetadata.get(root);
    const content = this.resolveLoadedStoryDependencies(source.modName, metadata?.manifest.dependencies ?? source.dependencies);
    content.datapacks.push(root);
    if (metadata) content.images.push(metadata);
    return content;
  }

  private resolveLoadedStoryDependencies(modName: string, dependencies: readonly string[]) {
    const issues: string[] = [];
    const datapacks: Datapack[] = [];
    const images: Pick<StoredPack, 'manifest' | 'images'>[] = [];
    const visited = new Set([modName]);
    const visit = (name: string): void => {
      if (visited.has(name)) return;
      visited.add(name);
      const active = this.publishedDatapacks.find(pack => (pack.modName ?? 'base') === name);
      if (!active) {
        issues.push(`依赖 Mod「${name}」当前未载入，请先在数据包管理中应用。`);
        return;
      }
      const selected = this.loadedStoryPackMetadata.get(active);
      for (const dependency of selected?.manifest.dependencies ?? []) visit(dependency);
      datapacks.push(active);
      if (selected) images.push(selected);
    };
    visit('base');
    for (const dependency of dependencies) visit(dependency);
    return { datapacks, issues, images };
  }

  getEditingPackDraft(packRecordId: string): RuntimeModDraft | null {
    if (!this.getEditorPackSources().some(row=>row.packRecordId===packRecordId && row.editingMode==='editing')) return null;
    const pack = this.packageLibrary.getPack(packRecordId);
    if (!pack || packEditingMode(pack) !== 'editing') return null;
    return datapackToRuntimeModDraft(pack);
  }

  openEditingPack(packRecordId: string): RuntimeModApplyResult {
    if (!this.getEditorPackSources().some(row=>row.packRecordId===packRecordId && row.editingMode==='editing')) return {ok:false,message:'数据包当前未正式采用或不可编辑。'};
    return this.organizePacks('validating', () => {
      if (this.legacyRuntimeWriteBlocked(packRecordId)) return { ok: false, message: '该包已使用统一工作副本，请从数据包管理打开编辑文件。' };
      const pack = this.packageLibrary.getPack(packRecordId);
      if (!pack || packEditingMode(pack) !== 'editing') return { ok: false, message: '目标记录不存在，或不是编辑态数据包。' };
      const draft = datapackToRuntimeModDraft(pack);
      const previousTarget = this.runtimeEditorPackRecordId;
      const previousRuntimeMod = this.runtimeMod;
      try {
        const active = this.activeDatapacks.length ? this.activeDatapacks : this.packageLibrary.enabledPacks();
        const overlay = cloneJson(pack.datapack);
        this.storyOverlaySources.set(overlay, packRecordId);
        const datapacks = replaceRuntimeDatapack(active, overlay, this.runtimeMod ? [this.runtimeMod.modName] : []);
        validateSaveLocation(this.state, this.validatePackDatapacks(datapacks));
        this.setPackOrganizationStage('loading');
        this.reloadPreservingState(datapacks);
        this.runtimeMod = draft;
        this.runtimeEditorPackRecordId = packRecordId;
        this.runtimeContent.adoptRuntimeMod(
          draft.modName,
          draft.spots.map(spot => `${draft.modName}:spot:${spot.idName}`),
          draft.suspendedSpotIds ?? [],
        );
        this.runtimeWorldContent.adoptRuntimeMod(
          draft.modName,
          pack.datapack.inits.map(init => init.id),
          pack.datapack.areas.map(area => area.id),
          pack.datapack.areaMaps?.map(areaMap => areaMap.id) ?? [],
        );
        return { ok: true, message: `已打开编辑态数据包：${draft.displayName}。` };
      } catch (error) {
        this.runtimeMod = previousRuntimeMod;
        this.runtimeEditorPackRecordId = previousTarget;
        return { ok: false, message: error instanceof Error ? error.message : String(error) };
      }
    }, result => result.ok);
  }

  getPackConfiguration(): PackConfigurationDraft {
    return this.packageLibrary.configuration();
  }

  getPackConfigurationPersistence() {
    return this.packageLibrary.configurationPersistence();
  }

  private readonly packSubscriptions = new Set<() => void>();

  dispose(releaseUi?: () => void): void {
    this.progressObservers.clear();
    if (this.destroyed) { releaseUi?.(); return; }
    this.destroyed = true;
    if (this.workspaceEditors) this.disposeAuthorContentSession(this.workspaceEditors);
    this.workspaceEditors = undefined;
    this.authoringCheckpoint = undefined;
    this.active.write.revoke();
    try { releaseUi?.(); }
    catch (error) { console.warn('[AronaClicker] 界面退出清理失败：', error); }
    this.workingContentQueries.close();
    this.appliedQuery?.query.close();
    this.appliedQuery = undefined;
    for (const disconnect of this.packSubscriptions) disconnect();
    this.packOrganizationListeners.clear();
    this.adoptedBuildLane.close();
    this.workingStoryPreview.close();
    this.active.disconnect();
    this.peerUpdates?.close();
    this.currentGame.dispose();
    this.eventBus.clear();
  }

  subscribePackLibrary(listener: () => void): () => void {
    const unsubscribe = this.packageLibrary.subscribe(listener);
    const disconnect = () => {
      if (this.packSubscriptions.delete(disconnect)) unsubscribe();
    };
    this.packSubscriptions.add(disconnect);
    return disconnect;
  }

  validatePackConfiguration(draft: PackConfigurationDraft): { ok: boolean; errors: readonly string[]; warnings: readonly string[] } {
    try {
      const result = buildContent(this.packageLibrary.recordsForConfiguration(draft).map(record => ({ record })), 'check');
      if (result.kind === 'blocked') return { ok: false, errors: result.report.problems, warnings: [] };
      return { ok: true, errors: [], warnings: [] };
    } catch (error) {
      return { ok: false, errors: [error instanceof Error ? error.message : String(error)], warnings: [] };
    }
  }

  applyPackConfiguration(draft: PackConfigurationDraft): PackApplyResult {
    if (this.adoption) {
      const message = '正式会话请使用可等待的采用请求；启用集不通过同步入口写入。';
      return { ok: false, message, validation: { ok: false, errors: [message], warnings: [] } };
    }
    if (this.deletingPack || this.applyingWorkspace || draft.enabledIds.some(id => this.needsAuthoringApply(id))) {
      const message = '启用方案包含文件工作副本，请从高级编辑器返回游戏时统一应用。';
      return { ok: false, message, validation: { ok: false, errors: [message], warnings: [] } };
    }
    return this.organizePacks('validating', () => {
      try {
        const records = this.packageLibrary.recordsForConfiguration(draft);
        const content = this.prepareFixed(records);
        const persistence = this.installFixed(draft, records, content, true)!.catch(error => {
          this.devLog.record(`包库快照保存失败：${error instanceof Error ? error.message : String(error)}`,
            { source: 'datapack', level: 'error' });
          return 'failed' as const;
        });
        const validation = { ok: true, errors: [], warnings: [] } as const;
        return { ok: true, message: '数据包启用集已应用。', validation, persistence };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { ok: false, message, validation: { ok: false, errors: [message], warnings: [] } };
      }
    }, result => result.ok);
  }

  setPackSelection(paneKey: string, selectedSlot: DatapackSelectionSlot): void {
    if (this.deletingPack) throw new PackManagerError('数据包正在移除，请稍后再选择。');
    this.packageLibrary.setSelectedSlot(paneKey, selectedSlot);
  }

  applyPackSelection(): { ok: boolean; message: string; validation: { ok: boolean; errors: readonly string[]; warnings: readonly string[] }; plan?: import('../../data-services/datapack/pack-manager').RuntimeApplyPlan } {
    try {
      const plan = this.packageLibrary.buildRuntimeApplyPlan();
      const draft = { ...this.packageLibrary.configuration(), enabledIds: plan.entries.map(entry => entry.packRecordId) };
      const result = this.applyPackConfiguration(draft);
      return result.ok ? { ...result, plan } : result;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { ok: false, message, validation: { ok: false, errors: [message], warnings: [] } };
    }
  }

  /** 设置热 Spot 编辑会话使用的临时 Mod 元信息；不触发 Registry 或 Runtime 重载。 */
  setRuntimeModMetadata(metadata: Pick<RuntimeModDraft, 'modName' | 'displayName' | 'version' | 'author' | 'description'> & { readonly targetPackRecordId?: string }): RuntimeModApplyResult {
    const modName = metadata.modName.trim();
    const displayName = metadata.displayName.trim();
    if (!/^[a-z0-9-]+$/.test(modName)) return { ok: false, message: 'modName 只能包含小写字母、数字和连字符。' };
    if (!displayName) return { ok: false, message: '请填写 Mod 显示名称。' };
    const contentState = this.runtimeContent.getRuntimeModState();
    const worldState = this.runtimeWorldContent.getState();
    const currentModName = contentState.modName ?? worldState.modName;
    if (currentModName && currentModName !== modName) {
      return { ok: false, message: `当前已有临时 Mod：${currentModName}，请先删除后再创建其他 Mod。` };
    }
    const targetPackRecordId = metadata.targetPackRecordId ?? this.runtimeEditorPackRecordId;
    if (this.legacyRuntimeWriteBlocked(targetPackRecordId)) {
      return { ok: false, message: '该包已使用统一工作副本，请从数据包管理打开编辑文件。' };
    }
    const targetPack = targetPackRecordId ? this.requireEditingPack(targetPackRecordId) : undefined;
    if (targetPack && (targetPack.manifest.modName !== modName || targetPack.manifest.version !== metadata.version.trim())) {
      return { ok: false, message: '编辑态数据包的 ModId 与版本不可在编辑器内修改；请复制为新的数据包记录。' };
    }
    if (!contentState.modName && !this.runtimeMod && !targetPack && this.registry.loadedModNames.has(modName)) {
      return { ok: false, message: `modName 已被当前运行时占用：${modName}` };
    }
    try {
      this.runtimeWorldContent.setModName(modName);
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : String(error) };
    }
    const current = this.runtimeMod;
    this.runtimeMod = {
      ...(current ?? {}),
      modName,
      displayName,
      version: metadata.version.trim(),
      author: metadata.author.trim(),
      description: metadata.description.trim(),
      spots: current?.spots ?? [],
      ...(targetPackRecordId ? { targetPackRecordId } : {}),
      ...(current?.suspendedSpotIds !== undefined ? { suspendedSpotIds: current.suspendedSpotIds } : {}),
    };
    if (targetPackRecordId) this.runtimeEditorPackRecordId = targetPackRecordId;
    const persisted = this.persistRuntimeEditingPack();
    if (!persisted.ok) return persisted;
    return { ok: true, message: `临时 Mod 元信息已保存：${displayName}。` };
  }

  /** 提交一个 Spot 内容 mutation；热路径只触及该 Spot 及其派生节点。 */
  private applyRuntimeSpotMutation(mutation: RuntimeSpotMutation): RuntimeSpotMutationResult {
    const target = this.resolveRuntimeEditorTarget(mutation.targetPackRecordId);
    if (target.error) {
      return {
        ok: false,
        revision: this.runtimeContent.getRevision(),
        spotId: 'idName' in mutation ? mutation.idName : mutation.spot.idName,
        operation: mutation.operation,
        diagnostics: [{ code: target.error.code, message: target.error.message }],
        message: target.error.message,
      };
    }
    if (!this.runtimeMod && mutation.operation !== 'create') {
      return {
        ok: false,
        revision: this.runtimeContent.getRevision(),
        spotId: '',
        operation: mutation.operation,
        diagnostics: [{ code: 'spot-not-found', message: '当前没有可操作的临时 Mod Spot' }],
        message: '当前没有可操作的临时 Mod Spot',
      };
    }
    const result = this.runtimeContent.submit(mutation);
    if (!result.ok) return result;
    this.initService.reconcileInformationRevealWatches();
    this.syncRuntimeModFromContent();
    const persisted = this.persistRuntimeEditingPack();
    if (!persisted.ok) return { ...result, ok: false, message: persisted.message };
    if (result.operation === 'delete' && mutation.operation === 'delete' && mutation.playerData === 'purge') {
      this.mutations.purgeSpotData(result.spotId);
    }
    return result;
  }

  getRuntimeContentState(): RuntimeModStateSnapshot {
    return this.runtimeContent.getRuntimeModState();
  }

  getRuntimeWorldState(): RuntimeWorldStateSnapshot {
    return this.runtimeWorldContent.getState();
  }

  /** Init / Area 的局部热 Apply；不会调用 reloadPreservingState。 */
  applyRuntimeWorldDraft(draft: RuntimeWorldDraft): RuntimeWorldApplyResult {
    const target = this.resolveRuntimeEditorTarget(draft.targetPackRecordId);
    if (target.error) {
      return {
        ok: false,
        revision: this.runtimeWorldContent.getState().revision,
        diagnostics: [{ code: target.error.code, message: target.error.message }],
        message: target.error.message,
      };
    }
    const result = this.runtimeWorldContent.applyWorldDraft(draft);
    if (!result.ok) return result;
    this.initService.reconcileInformationRevealWatches();
    const current = this.runtimeMod;
    this.runtimeMod = {
      ...(current ?? {
        modName: draft.modName,
        displayName: draft.modName,
        version: '1.0.0',
        author: '',
        description: '',
        spots: [],
      }),
      modName: draft.modName,
      inits: draft.inits.map(init => ({ ...init, defaultAreas: [...init.defaultAreas] })),
      areas: draft.areas.map(area => ({
        ...area,
        defaultSpots: [...area.defaultSpots],
        ...(area.adjacentAreaIds ? { adjacentAreaIds: [...area.adjacentAreaIds] } : {}),
        ...(area.topology ? { topology: area.topology.map(item => ({ ...item })) } : {}),
      })),
      ...(draft.areaMaps !== undefined ? { areaMaps: draft.areaMaps.map(areaMap => structuredClone(areaMap)) } : current?.areaMaps ? { areaMaps: current.areaMaps.map(areaMap => structuredClone(areaMap)) } : {}),
      ...(this.runtimeEditorPackRecordId ? { targetPackRecordId: this.runtimeEditorPackRecordId } : {}),
    };
    const persisted = this.persistRuntimeEditingPack();
    if (!persisted.ok) return { ...result, ok: false, message: persisted.message };
    return result;
  }

  applyRuntimeMod(draft: RuntimeModDraft): RuntimeModApplyResult {
    return this.organizePacks('validating', () => this.applyRuntimeModContents(draft), result => result.ok);
  }

  private applyRuntimeModContents(draft: RuntimeModDraft): RuntimeModApplyResult {
    try {
      const targetPackRecordId = draft.targetPackRecordId ?? this.runtimeEditorPackRecordId;
      if (this.legacyRuntimeWriteBlocked(targetPackRecordId)) {
        return { ok: false, message: '该包已使用统一工作副本，请在文件中编辑并返回游戏。' };
      }
      const targetPack = targetPackRecordId ? this.requireEditingPack(targetPackRecordId) : undefined;
      if (targetPack && (targetPack.manifest.modName !== draft.modName || targetPack.manifest.version !== draft.version)) {
        throw new Error('编辑态数据包的 ModId 与版本不可在编辑器内修改；请复制为新的数据包记录。');
      }
      if (this.runtimeMod && this.runtimeMod.modName !== draft.modName) {
        throw new Error(`当前已有临时 Mod：${this.runtimeMod.modName}，请先删除后再创建其他 Mod。`);
      }
      if (!this.runtimeMod && !targetPack && this.registry.loadedModNames.has(draft.modName)) {
        throw new Error(`modName 已被当前运行时占用：${draft.modName}`);
      }
      const context = addDatapackValidationRefs(
        runtimeAuthoringValidationContext(this.registry),
        targetPack?.datapack,
      );
      const suspendedSpotIds = new Set(draft.suspendedSpotIds ?? []);
      const suspendedInitIds = new Set(draft.suspendedInitIds ?? []);
      const suspendedAreaIds = new Set(draft.suspendedAreaIds ?? []);
      const suspendedAreaMapIds = new Set(draft.suspendedAreaMapIds ?? []);
      const suspendedEnhancementIds = new Set(draft.suspendedEnhancementIds ?? []);
      const seenSpotIds = new Set<string>();
      const seenInitIds = new Set<string>();
      const seenAreaIds = new Set<string>();
      const seenAreaMapIds = new Set<string>();
      const seenEnhancementIds = new Set<string>();
      const spots: SpotDef[] = [];
      const inits: InitDef[] = [];
      const areas: AreaDef[] = [];
      const areaMaps: AreaMapDef[] = [];
      const enhancements: EnhancementDef[] = [];

      for (const draftSpot of draft.spots) {
        const {
          metadata: _metadata,
          unsupportedFunctionalityIds: _unsupportedFunctionalityIds,
          unsupportedPaymentOptionPaths: _unsupportedPaymentOptionPaths,
          ...authoringSpot
        } = draftSpot;
        const input = {
          ...authoringSpot,
          functionalities: authoringSpot.functionalities ?? [],
          levelUpgrades: authoringSpot.levelUpgrades ?? [],
          revealTriggers: authoringSpot.revealTriggers ?? [],
          tags: authoringSpot.tags ?? [],
          gachaPools: authoringSpot.gachaPools ?? [],
        };
        validateRuntimeDraftRecord(requireContentPolicy('spots'), input, context, seenSpotIds);
        if (!suspendedSpotIds.has(draftSpot.idName)) spots.push(buildAuthoringDef(requireContentPolicy('spots'), draft.modName, input) as SpotDef);
      }
      for (const draftInit of draft.inits ?? []) {
        const input = { ...draftInit, defaultAreas: draftInit.defaultAreas ?? [] };
        validateRuntimeDraftRecord(requireContentPolicy('inits'), input, context, seenInitIds);
        if (!suspendedInitIds.has(draftInit.idName)) inits.push(buildAuthoringDef(requireContentPolicy('inits'), draft.modName, input) as InitDef);
      }
      for (const draftArea of draft.areas ?? []) {
        const input = { ...draftArea, defaultSpots: draftArea.defaultSpots ?? [] };
        validateRuntimeDraftRecord(requireContentPolicy('areas'), input, context, seenAreaIds);
        if (!suspendedAreaIds.has(draftArea.idName)) areas.push(buildAuthoringDef(requireContentPolicy('areas'), draft.modName, input) as AreaDef);
      }
      for (const draftAreaMap of draft.areaMaps ?? []) {
        const input = { ...draftAreaMap };
        validateRuntimeDraftRecord(requireContentPolicy('areaMaps'), input, context, seenAreaMapIds);
        if (!suspendedAreaMapIds.has(draftAreaMap.idName)) areaMaps.push(buildAuthoringDef(requireContentPolicy('areaMaps'), draft.modName, input) as AreaMapDef);
      }
      for (const draftEnhancement of draft.enhancements ?? []) {
        const input = { ...draftEnhancement };
        validateRuntimeDraftRecord(requireContentPolicy('enhancements'), input, context, seenEnhancementIds);
        if (!suspendedEnhancementIds.has(draftEnhancement.idName)) enhancements.push(buildAuthoringDef(requireContentPolicy('enhancements'), draft.modName, input) as EnhancementDef);
      }
      const previousDatapack = targetPack?.datapack;
      const runtimePack: Datapack = {
        ...(previousDatapack ? cloneJson(previousDatapack) : {
          inits: [],
          areas: [],
          spots: [],
          enhancements: [],
          activeStories: [],
          passiveStories: [],
          stories: [],
          items: [],
          funcletDefs: [],
          characters: [],
        }),
        modName: draft.modName,
        name: draft.displayName,
        version: draft.version,
        inits: previousDatapack ? mergeAuthoringRecords(previousDatapack.inits, inits) : inits,
        areas: previousDatapack ? mergeAuthoringRecords(previousDatapack.areas, areas) : areas,
        areaMaps: draft.areaMaps === undefined ? previousDatapack?.areaMaps ?? []
          : previousDatapack ? mergeOwnedAuthoringRecords(previousDatapack.areaMaps ?? [], areaMaps, draft.modName, 'area-map') : areaMaps,
        spots: previousDatapack ? mergeAuthoringRecords(previousDatapack.spots, spots) : spots,
        enhancements: previousDatapack ? mergeAuthoringRecords(previousDatapack.enhancements, enhancements) : enhancements,
      };
      const active = this.activeDatapacks.length ? this.activeDatapacks : this.packageLibrary.enabledPacks();
      const replacedModNames = this.runtimeMod ? [this.runtimeMod.modName] : [];
      const background = active.filter(datapack => datapack.modName !== draft.modName
        && (!datapack.modName || !replacedModNames.includes(datapack.modName)));
      this.storyOverlaySources.set(runtimePack, targetPackRecordId ?? undefined);
      const datapacks = replaceRuntimeDatapack(active, runtimePack, replacedModNames);
      const backgroundRegistry = new Registry();
      for (const datapack of background) backgroundRegistry.load(datapack);
      assertRuntimeDefinitionConflicts(backgroundRegistry, draft, this.runtimeMod);
      validateSaveLocation(this.state, this.validatePackDatapacks(datapacks));
      this.setPackOrganizationStage('loading');
      this.reloadPreservingState(datapacks);
      this.runtimeMod = {
        ...draft,
        ...(targetPackRecordId ? { targetPackRecordId } : {}),
        spots: draft.spots.map(spot => ({ ...spot })),
        suspendedSpotIds: [...suspendedSpotIds].filter(id => seenSpotIds.has(id)),
        ...(draft.inits !== undefined ? { inits: draft.inits.map(init => ({ ...init, defaultAreas: [...init.defaultAreas] })) } : {}),
        ...(draft.areas !== undefined ? { areas: draft.areas.map(area => ({ ...area, defaultSpots: [...area.defaultSpots] })) } : {}),
        ...(draft.areaMaps !== undefined ? { areaMaps: draft.areaMaps.map(areaMap => structuredClone(areaMap)) } : {}),
        ...(draft.enhancements !== undefined ? { enhancements: draft.enhancements.map(enhancement => ({ ...enhancement })) } : {}),
        ...(draft.suspendedInitIds !== undefined || suspendedInitIds.size > 0 ? { suspendedInitIds: [...suspendedInitIds].filter(id => seenInitIds.has(id)) } : {}),
        ...(draft.suspendedAreaIds !== undefined || suspendedAreaIds.size > 0 ? { suspendedAreaIds: [...suspendedAreaIds].filter(id => seenAreaIds.has(id)) } : {}),
        ...(draft.suspendedAreaMapIds !== undefined || suspendedAreaMapIds.size > 0 ? { suspendedAreaMapIds: [...suspendedAreaMapIds].filter(id => seenAreaMapIds.has(id)) } : {}),
        ...(draft.suspendedEnhancementIds !== undefined || suspendedEnhancementIds.size > 0 ? { suspendedEnhancementIds: [...suspendedEnhancementIds].filter(id => seenEnhancementIds.has(id)) } : {}),
      };
      this.runtimeContent.adoptRuntimeMod(
        draft.modName,
        draft.spots.map(spot => `${draft.modName}:spot:${spot.idName}`),
        draft.suspendedSpotIds ?? [],
      );
      this.runtimeWorldContent.adoptRuntimeMod(
        draft.modName,
        inits.map(init => init.id),
        areas.map(area => area.id),
        areaMaps.map(areaMap => areaMap.id),
      );
      this.runtimeEditorPackRecordId = targetPackRecordId ?? null;
      const persisted = this.persistRuntimeEditingPack();
      if (!persisted.ok) return persisted;
      const activeCount = inits.length + areas.length + areaMaps.length + spots.length + enhancements.length;
      return { ok: true, message: `运行时 Mod 已载入：${draft.displayName}；已应用 ${activeCount} 条内容。` };
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : String(error) };
    }
  }

  getRuntimeMod(): RuntimeModDraft | null {
    return this.runtimeMod;
  }

  validateStoryAuthoring(patch: StoryAuthoringPatch, packRecordId?: string): StoryAuthoringResult {
    return packRecordId ? this.saveStoryAuthoringToPack(packRecordId, patch, true) : this.currentGame.validateStoryAuthoring(patch);
  }

  private async recordPreparedAuthorDeclarations(
    declarations: Parameters<typeof authorLastRunnable>[0], current: () => boolean,
  ): Promise<string | undefined> {
    const records = authorLastRunnable(declarations, performance.timeOrigin + performance.now());
    if (!records.length || !current()) return;
    try {
      const accepted = await this.packageLibrary.recordAuthorLastRunnable(records, current);
      if (accepted) {
        if (current()) {
          try {
            const keys = records.map(record => record.key);
            if (this.workspaceEditors) this.workspaceEditors.versions.sourcesChanged(keys,records);
            else for(const record of records)this.authorContentSources?.invalidateLastRunnable([record.key],record);
          }
          catch (error) { this.devLog.record('上次可运行记录已保存，但编辑器通知失败。', { source: 'datapack', level: 'error',
            details: error instanceof Error ? error.message : String(error) }); }
        }
        return;
      }
      if (!current()) return;
      throw new Error('作者来源或既有成功凭据已变化。');
    } catch (error) {
      if (!current()) return;
      this.devLog.record('引擎已组织此候选，但未保存上次可运行记录。', { source: 'datapack', level: 'error',
        details: error instanceof Error ? error.message : String(error) });
      return '引擎预备成功，但上次可运行记录未更新。';
    }
  }

  async createWorkingStoryAuthoringPreview(copy: PackWorkingCopy, target: StoryAuthoringPreviewTarget,
    tracked?: TrackedStoryPreview): Promise<StoryAuthoringPreviewResult> {
    if (this.applyingWorkspace || this.isPackInteractionBlocked()) {
      return { ok: false, message: '另一个内容采用正在进行，请结束后重新试播。' };
    }
    if (!this.getEditorPackSources().some(source => source.packRecordId === copy.recordId && source.editingMode === 'editing'))
      return { ok:false, message:'目标数据包未正式采用或不可编辑。' };
    const serial = ++this.preparationSerial;
    return this.workingStoryPreview.create({
      getPack:id=>this.packageLibrary.getPack(id),
      beginLease:root=>{
        const owner = this.active, revision = this.getRunningPackRevision();
        const selectionRevision = this.packageLibrary.configurationPersistence().acceptedRevision;
        return { activeRecords:this.authorSelection(root.id),
          isCurrent:()=>!this.destroyed && !this.authorityLost && !this.applyingWorkspace && !this.isPackInteractionBlocked()
            && serial===this.preparationSerial && this.active===owner && revision===this.getRunningPackRevision()
            && this.packageLibrary.configurationPersistence().acceptedRevision===selectionRevision,
          preview:(...args)=>owner.game.previewStoryWithContent(...args),
        };
      },
      workingCopies:this.workingCopies,
      captureVersions:inputs=>this.captureAuthorVersions(inputs),
      pinAuthors:inputs=>this.pinCandidateAuthors(inputs),
      recordPrepared:(declarations,current)=>this.recordPreparedAuthorDeclarations(declarations,current),
    },copy,target,tracked);
  }

  createStoryAuthoringPreview(patch: StoryAuthoringPatch, target: StoryAuthoringPreviewTarget, source?: StoryPackSource) {
    if (!source) return this.currentGame.createStoryAuthoringPreview(patch, target);
    const content = this.resolveStoryPackSources(source);
    if (content.issues.length) return { ok: false as const, message: content.issues.join(' ') };
    return this.currentGame.previewStoryWithContent(patch, target, content);
  }

  applyStoryAuthoring(patch: StoryAuthoringPatch, packRecordId?: string): StoryAuthoringResult {
    try {
      const pack = this.requireRunningStoryPack(packRecordId, patch);
      const result = this.writableGame.applyStoryAuthoring(patch);
      if (result.ok) this.updateRunningStoryContent(pack, patch);
      return result;
    } catch (error) { return { ok: false, message: error instanceof Error ? error.message : String(error) }; }
  }

  saveStoryDefinition(story: StoryDef, packRecordId?: string): StoryDefinitionSaveResult {
    try {
      const patch = { ...emptyStoryAuthoring(), stories: [story] };
      const pack = this.requireRunningStoryPack(packRecordId, patch);
      const result = this.writableGame.saveStoryDefinition(story);
      if (result.ok) this.updateRunningStoryContent(pack, patch);
      return result;
    } catch (error) { return { ok: false, message: error instanceof Error ? error.message : String(error) }; }
  }

  restoreStoryDefinition(storyId: string, packRecordId?: string): StoryDefinitionRestoreResult {
    try {
      const story = this.registry.stories.get(storyId);
      if (!story) throw new Error('当前游戏中找不到该 Story。');
      const pack = this.requireRunningStoryPack(packRecordId, { ...emptyStoryAuthoring(), stories: [story] });
      const result = this.writableGame.restoreStoryDefinition(storyId);
      if (result.ok) {
        const restored = this.registry.stories.get(storyId);
        this.updateRunningStoryContent(pack, { ...emptyStoryAuthoring(),
          stories: restored ? [restored] : [], removed: restored ? undefined : { stories: [storyId] } });
      }
      return result;
    } catch (error) { return { ok: false, message: error instanceof Error ? error.message : String(error) }; }
  }

  private updateRunningStoryContent(pack: Datapack, patch: StoryAuthoringPatch): void {
    const current = this.runningStoryContents.get(pack) ?? pack;
    const next = { ...current };
    for (const table of STORY_AUTHORING_TABLES) {
      const removed = patch.removed?.[table] ?? [];
      if (!removed.length && !patch[table].length) continue;
      const updates = patch[table].flatMap(row => {
        const effective = this.registry[table].get(row.id);
        return effective ? [effective as { id: string }] : [];
      });
      Object.assign(next, { [table]: mergeStoryRows<{ id: string }>((current[table] ?? []).filter(row => !removed.includes(row.id)), updates) });
    }
    this.runningStoryContents.set(pack, next);
    this.invalidateRunningPackProjection();
  }

  private requireRunningStoryPack(packRecordId: string | undefined, patch: StoryAuthoringPatch): Datapack {
    if (packRecordId) this.checkLegacyPackWrite(packRecordId);
    const pack = this.requireEditingPack(packRecordId ?? '');
    const mod = pack.manifest.modName;
    if (this.getRunningStoryPackId(mod) !== packRecordId) throw new Error('目标编辑态数据包当前未运行。可保存到包库，或应用该包后再更新当前游戏。');
    const active = this.activeDatapacks.find(item => (item.modName ?? 'base') === mod)!;
    this.assertStoryPackOwnership(pack, patch);
    for (const table of STORY_AUTHORING_TABLES) {
      for (const id of [...patch[table].map(row => row.id), ...(patch.removed?.[table] ?? [])]) {
        const exists = this.registry[table].has(id);
        const owner = table !== 'passivePools'
          ? this.registry.storyDirectoryContentOwner(id, table === 'stories' ? 'story' : 'entry') : undefined;
        const foreign = this.activeDatapacks.some(item => item !== active && (item[table] ?? []).some(row => row.id === id));
        if (exists && (foreign || owner && owner !== mod)) throw new Error(`当前运行内容 ${id} 属于其他 Mod。`);
      }
    }
    return active;
  }

  private assertStoryPackOwnership(pack: StoredPack, patch: StoryAuthoringPatch): void {
    for (const table of STORY_AUTHORING_TABLES) {
      const rows = pack.datapack[table] ?? [];
      for (const row of patch[table]) {
        if (!row.id.startsWith(`${pack.manifest.modName}:`) && !rows.some(item => item.id === row.id)) {
          throw new Error(`目标包不拥有 ${row.id}；请先另存为目标命名空间的身份。`);
        }
      }
      for (const id of patch.removed?.[table] ?? []) {
        if (!rows.some(item => item.id === id)) throw new Error(`目标包不拥有待删除内容 ${id}`);
      }
    }
  }

  private validateStoryPackCandidate(pack: StoredPack, datapack: Datapack, patch?: StoryAuthoringPatch): void {
    const { datapacks, issues } = this.resolveLoadedStoryDependencies(pack.manifest.modName, pack.manifest.dependencies);
    if (issues.length) throw new Error(issues.join(' '));
    const registry = this.validatePackDatapacks(replaceRuntimeDatapack(datapacks, datapack));
    if (patch) {
      for (const foreign of datapacks) {
        if (foreign.modName === datapack.modName) continue;
        for (const table of STORY_AUTHORING_TABLES) for (const row of patch[table]) {
          if ((foreign[table] ?? []).some(existing => existing.id === row.id) && !(pack.datapack[table] ?? []).some(existing => existing.id === row.id)) {
            throw new Error(`目标包不能覆盖其他 Mod 的内容：${row.id}`);
          }
        }
      }
      registry.saveStoryAuthoring(patch, true);
    }
  }

  saveStoryAuthoringToPack(packRecordId: string, patch: StoryAuthoringPatch, checkOnly = false): StoryAuthoringResult {
    try {
      if (!checkOnly) this.checkLegacyPackWrite(packRecordId);
      const pack = this.requireEditingPack(packRecordId);
      validateStoryAuthoringShape(patch);
      this.assertStoryPackOwnership(pack, patch);
      const datapack = patchStoryDatapack(pack.datapack, patch);
      this.validateStoryPackCandidate(pack, datapack, patch);
      if (checkOnly) return { ok: true, message: '作者内容和目标 Mod 的目录位置校验通过。' };
      this.packageLibrary.savePack({ ...pack, datapack, contentDigest: undefined });
      return { ok: true, message: '已保存到编辑态数据包；重新载入该包后生效。可从包管理导出。' };
    } catch (error) { return { ok: false, message: error instanceof Error ? error.message : String(error) }; }
  }

  /** @deprecated Compatibility for pre-Workbench runtime consumers. */
  saveStoryDirectoryToPack(packRecordId: string, directory: StoryDirectoryDef | readonly StoryDirectoryDef[], remove = false): StoryAuthoringResult {
    try {
      this.checkLegacyPackWrite(packRecordId);
      const pack = this.requireEditingPack(packRecordId);
      const updates = 'id' in directory ? [directory] : directory;
      const current = new Map((pack.datapack.storyDirectories ?? []).map(row => [row.id, row]));
      if (!updates.length || new Set(updates.map(row => row.id)).size !== updates.length) throw new Error('目录提交不能为空或包含重复目录。');
      for (const update of updates) {
        const existing = current.get(update.id);
        if (existing && (existing.initId !== update.initId || existing.characterId !== update.characterId)) throw new Error('目录身份和 Init 在建立后固定。');
        if (remove) {
          if (!existing) throw new Error('所选编辑态 Mod 没有这条目录配置。');
        }
        if (remove || existing?.acceptExternalEntries && !update.acceptExternalEntries) {
          for (const source of this.packageLibrary.listPacks()) {
            const own = source.id === pack.id;
            if (own ? !remove || existing?.characterId : source.manifest.modName === pack.manifest.modName) continue;
            const reference = storyDirectoryReferences(update.id, source.datapack)[0];
            if (reference) throw new Error(`目录仍被引用：${source.manifest.name} · ${reference.title}（${reference.id}）。`);
          }
          const runtimeReference = storyDirectoryReferences(update.id, {
            stories: [...this.registry.stories.values()].filter(row => this.registry.storyDirectoryContentOwner(row.id, 'story') !== pack.manifest.modName),
            activeStories: [...this.registry.activeStories.values()].filter(row => this.registry.storyDirectoryContentOwner(row.id) !== pack.manifest.modName),
            passiveStories: [...this.registry.passiveStories.values()].filter(row => this.registry.storyDirectoryContentOwner(row.id) !== pack.manifest.modName),
          })[0];
          if (runtimeReference) throw new Error(`当前运行内容仍引用此目录：${runtimeReference.title}（${runtimeReference.id}）。`);
        }
        if (remove) current.delete(update.id);
        else current.set(update.id, structuredClone(update));
      }
      const datapack = { ...pack.datapack, storyDirectories: [...current.values()] };
      this.validateStoryPackCandidate(pack, datapack);
      this.packageLibrary.savePack({ ...pack, datapack, contentDigest: undefined });
      return { ok: true, message: '目录配置已保存到编辑态 Mod，重新载入该包后对玩家生效。' };
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : String(error) };
    }
  }

  /** The old non-browser draft path may only change its own editing record.
   * It uses the same selected scope, never a sweep of historical versions. */
  checkLegacyStoryRenameScope(packRecordId: string, fromId: string, toId: string): void {
    const target = this.requireEditingPack(packRecordId);
    if (target.authorFiles || this.workingCopies.isAuthorView(packRecordId)) throw new Error('请通过作者文件改名计划操作。');
    for (const other of this.authorSelection(packRecordId)) {
      if (other.id === packRecordId) continue;
      const copy = this.workingCopies.get(other.id);
      const project = copy && cachedWorkingProject(copy);
      if (copy && project?.status !== 'complete' || other.authorFiles && !copy)
        throw new Error('无法核对相关数据包的当前文件：' + other.manifest.name + ' · ' + other.manifest.version);
      const content = project?.status === 'complete' ? project.datapack : other.datapack;
      if (content.stories?.some(story=>story.id===toId)) throw new Error('Story ID 已存在于其他包：' + toId);
      const reference = packStoryIdentityReferences(content,fromId)[0];
      if (reference) throw new Error('其他 Mod 仍引用此 Story：' + other.manifest.name + ' / ' + reference.id + ' ' + reference.path);
    }
  }

  renameStoryInPack(packRecordId: string, change: StoryIdentityChange): StoryAuthoringResult {
    try {
      this.checkLegacyPackWrite(packRecordId);
      const pack = this.requireEditingPack(packRecordId);
      if (!change.expectedDigest || change.expectedDigest !== (pack.contentDigest ?? storedPackContentDigest(pack))) throw new Error('目标 Mod 已变化，请重新打开更改 ID 对话框。');
      if (!pack.datapack.stories?.some(story=>story.id===change.fromId)) throw new Error('目标 Mod 不拥有原 Story。');
      if (pack.datapack.stories?.some(story => story.id === change.toId)) throw new Error(`Story ID 已存在：${change.toId}`);
      for (const table of STORY_AUTHORING_TABLES) {
        for (const row of change.patch[table]) if (!(pack.datapack[table] ?? []).some(item=>item.id===row.id)) throw new Error(`改名不能顺带创建内容：${row.id}`);
        if (change.patch.removed?.[table]?.length) throw new Error('改名不能顺带删除其他内容。');
      }
      this.checkLegacyStoryRenameScope(packRecordId, change.fromId, change.toId);
      const {datapack} = planStoryIdentityChange(pack.datapack,change.patch,change.fromId,change.toId);
      this.validateStoryPackCandidate(pack, datapack);
      this.packageLibrary.savePack({...pack,datapack,contentDigest:undefined});
      return {ok:true,message:'Story ID 与引用已保存到编辑态 Mod；重新载入该包后生效。'};
    } catch (error) { return {ok:false,message:error instanceof Error ? error.message : String(error)}; }
  }

  private requireEditingPack(packRecordId: string): StoredPack {
    const pack = this.packageLibrary.getPack(packRecordId);
    if (!pack) throw new Error(`目标数据包记录不存在：${packRecordId}`);
    if (packEditingMode(pack) !== 'editing') throw new Error('新建或修改内容必须指定编辑态数据包。');
    return pack;
  }

  private hasFileAuthoringOwner(id: string): boolean {
    const pack = this.packageLibrary.getPack(id);
    return this.workingCopies.owns(id) || Boolean(pack && (pack.authorFiles
      || this.fileOnlyAuthoring && packEditingMode(pack) === 'editing'));
  }

  private needsAuthoringApply(id: string): boolean {
    const pack = this.packageLibrary.getPack(id);
    return this.workingCopies.owns(id) || Boolean(pack?.authorFiles && packEditingMode(pack) === 'editing');
  }

  private checkLegacyPackWrite(id: string): void {
    if (!this.getEditorPackSources().some(row=>row.packRecordId===id && row.editingMode==='editing')) throw new Error('数据包当前未正式采用或不可编辑。');
    if (this.workingCopies.owns(id)) throw new Error('该包已使用统一工作副本，请在文件中编辑并返回游戏。');
    if (this.hasFileAuthoringOwner(id)) throw new Error('该包已使用作者文件，请从数据包的文件入口编辑。');
  }

  private legacyRuntimeWriteBlocked(targetId?: string | null): boolean {
    return this.fileOnlyAuthoring || Boolean(targetId && (!this.getEditorPackSources().some(row=>row.packRecordId===targetId && row.editingMode==='editing') || this.hasFileAuthoringOwner(targetId))
      || this.runtimeEditorPackRecordId && this.hasFileAuthoringOwner(this.runtimeEditorPackRecordId));
  }

  private resolveRuntimeEditorTarget(packRecordId?: string): { pack?: StoredPack; error?: { code: 'target-datapack-required' | 'target-must-be-editing'; message: string } } {
    const targetId = packRecordId ?? this.runtimeEditorPackRecordId;
    if (this.legacyRuntimeWriteBlocked(targetId)) {
      return { error: { code: 'target-must-be-editing', message: '该包已使用统一工作副本，请在文件中编辑并返回游戏。' } };
    }
    if (!targetId) return {};
    const pack = this.packageLibrary.getPack(targetId);
    if (!pack) return { error: { code: 'target-datapack-required', message: `指定的编辑态数据包不存在：${targetId}` } };
    if (packEditingMode(pack) !== 'editing') return { error: { code: 'target-must-be-editing', message: '新建或修改内容必须指定编辑态数据包。' } };
    this.runtimeEditorPackRecordId = targetId;
    return { pack };
  }

  private persistRuntimeEditingPack(): RuntimeModApplyResult {
    const targetId = this.runtimeEditorPackRecordId;
    const draft = this.runtimeMod;
    if (!targetId || !draft) return { ok: true, message: '' };
    try {
      this.checkLegacyPackWrite(targetId);
      const existing = this.requireEditingPack(targetId);
      const datapack = runtimeModToDatapack(draft, existing.datapack, this.registry);
      this.packageLibrary.savePack({
        ...existing,
        manifest: {
          ...existing.manifest,
          name: draft.displayName,
          author: draft.author || existing.manifest.author,
        },
        datapack,
        contentDigest: undefined,
      });
      return { ok: true, message: '' };
    } catch (error) {
      return { ok: false, message: `编辑态数据包保存失败：${error instanceof Error ? error.message : String(error)}` };
    }
  }

  private syncRuntimeModFromContent(): void {
    const state = this.runtimeContent.getRuntimeModState();
    if (!state.modName) {
      this.runtimeMod = null;
      this.runtimeEditorPackRecordId = null;
      return;
    }
    const current = this.runtimeMod;
    this.runtimeMod = {
      ...(current ?? {}),
      modName: state.modName,
      displayName: current?.displayName ?? state.modName,
      version: current?.version ?? '1.0.0',
      author: current?.author ?? '',
      description: current?.description ?? '',
      spots: [...state.spots.values()].map(spot => ({
        idName: spot.id.split(':').slice(2).join(':'),
        areaId: spot.areaId,
        name: spot.name,
        description: spot.description,
        ...(spot.maxLevel !== undefined ? { maxLevel: spot.maxLevel } : {}),
        ...(spot.conditionText ? { conditionText: spot.conditionText } : {}),
        ...(spot.global ? { global: spot.global } : {}),
        ...decodeSpotContent(spot),
      })),
      suspendedSpotIds: [...state.suspendedSpotIds].map(id => id.split(':').slice(2).join(':')),
    };
  }

  removeRuntimeSpotData(spotId: string): RuntimeModApplyResult {
    if (!this.runtimeMod) return { ok: false, message: '当前没有可清理的临时 Mod。' };
    try {
      const saved = this.save();
      delete saved.playerState.spotLevels[spotId];
      for (const snapshot of Object.values(saved.playerState.initSnapshots ?? {})) {
        delete snapshot.spotLevels[spotId];
      }
      if (saved.playerState.spotTagOverrides) delete saved.playerState.spotTagOverrides[spotId];
      this.load(saved);
      return { ok: true, message: `已清理 Spot 对应 PlayerData：${spotId}。` };
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : String(error) };
    }
  }

  removeRuntimeMod(preservePlayerData = true): RuntimeModApplyResult {
    if (this.runtimeEditorPackRecordId && this.hasFileAuthoringOwner(this.runtimeEditorPackRecordId)) {
      return { ok: false, message: '该包已使用统一工作副本，请从高级编辑器返回游戏时应用启用方案。' };
    }
    if (!this.runtimeMod) return { ok: false, message: '当前没有可删除的临时 Mod。' };
    try {
      const modName = this.runtimeMod.modName;
      const background = (this.activeDatapacks.length ? this.activeDatapacks : this.packageLibrary.enabledPacks())
        .filter(datapack => datapack.modName !== modName);
      const saved = this.save();
      if (!preservePlayerData) {
        for (const draftSpot of this.runtimeMod.spots) {
          const spotId = `${modName}:spot:${draftSpot.idName}`;
          delete saved.playerState.spotLevels[spotId];
          for (const snapshot of Object.values(saved.playerState.initSnapshots ?? {})) {
            delete snapshot.spotLevels[spotId];
          }
          if (saved.playerState.spotTagOverrides) delete saved.playerState.spotTagOverrides[spotId];
        }
      }
      this.installTemporary(background, { kind: 'continue', checkpoint: saved });
      this.runtimeMod = null;
      this.runtimeEditorPackRecordId = null;
      this.runtimeContent.reset();
      this.runtimeWorldContent.reset();
      return { ok: true, message: preservePlayerData ? `临时 Mod 已删除，PlayerData 已保留：${modName}。` : `临时 Mod 与对应 PlayerData 已删除：${modName}。` };
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : String(error) };
    }
  }

  setPackEnabled(id: string, enabled: boolean): void {
    const draft = this.packageLibrary.configuration();
    const selected = new Set(draft.enabledIds);
    if (enabled) selected.add(id);
    else selected.delete(id);
    const outcome = this.applyPackConfiguration({ ...draft, enabledIds: [...selected] });
    if (!outcome.ok) throw new PackManagerError(outcome.message);
  }

  reorderPacks(ids: readonly string[]): void {
    const outcome = this.applyPackConfiguration({ ...this.packageLibrary.configuration(), order: ids });
    if (!outcome.ok) throw new PackManagerError(outcome.message);
  }

  removePack(id: string, options: { readonly editorDirty?: boolean } = {}): void {
    const pack = this.requireRemovablePack(id, options);
    if (this.packageLibrary.hasAuthorFileStorage || pack.authorFiles) throw new PackManagerError('该包须从具备持久化确认的包库入口移除。');
    this.packageLibrary.removePack(id);
  }

  private packRemovalReason(pack: StoredPack): string | undefined {
    if (this.packageLibrary.hasAuthorFileStorage
      && (!this.packageLibrary.localCopyKind(pack) || !pack.authorFiles)) return '原件和来源不明的记录受保护，只能删除已确认的本地副本。';
    try { this.requireRemovablePack(pack.id, {}); }
    catch (error) { return error instanceof Error ? error.message : String(error); }
  }

  async reviewPackRemoval(id: string, options: { readonly editorDirty?: boolean } = {}) {
    try {
      const pack = this.requireRemovablePack(id, options);
      if (this.packageLibrary.hasAuthorFileStorage) return await this.packageLibrary.reviewBrowserCopyRemoval(id);
      if (pack.authorFiles) throw new Error('浏览器作者文件存储不可用。');
      return { allowed: true as const, token: JSON.stringify([pack.id, pack.importedAt, pack.contentDigest]) };
    } catch (error) { return { allowed: false as const, reason: error instanceof Error ? error.message : String(error) }; }
  }

  async removePackFromDirectory(id: string, options: { readonly editorDirty?: boolean; readonly expectedToken?: string } = {}): Promise<void> {
    const pack = this.requireRemovablePack(id, options);
    if (this.deletingPack) throw new PackManagerError('已有数据包正在移除。');
    const review = await this.reviewPackRemoval(id, options);
    if (!review.allowed) throw new PackManagerError(review.reason);
    if (options.expectedToken !== undefined && options.expectedToken !== review.token) throw new PackManagerError('记录已变化，请重新确认移除。');
    if (this.deletingPack || this.requireRemovablePack(id, options) !== pack) throw new PackManagerError('记录已变化，请重新确认移除。');
    if (!pack.authorFiles) {
      this.packageLibrary.removePack(id);
      return;
    }
    const open = this.workingCopies.get(id);
    if (open && this.workingCopies.isDirty(id)) {
      throw new PackManagerError('请先处理该包未保存的文件。', 'editor-dirty');
    }
    this.deletingPack = true;
    try {
      await this.workingCopies.removeClosedAuthorRecord(id, () => this.packageLibrary.removeFilePack(id, review.token, () => {
        if (this.requireRemovablePack(id, options) !== pack) throw new PackManagerError('记录已变化，请重新确认移除。');
      }));
    } finally { this.deletingPack = false; }
  }

  private requireRemovablePack(id: string, options: { readonly editorDirty?: boolean }): StoredPack {
    const pack = this.packageLibrary.getPack(id);
    if (!pack) throw new PackManagerError('不存在的数据包：' + id);
    if (pack.sourceKind === 'builtin' || pack.sourceKind === 'bundle') throw new PackManagerError('发布基础包不可从包库移除：' + id);
    if (this.applyingWorkspace || this.writeBarrier) throw new PackManagerError('应用候选使用的数据包暂不能移除。');
    if (options.editorDirty || this.workingCopies.isDirty(id) || this.workingCopies.get(id)?.fieldInputs?.length) {
      throw new PackManagerError('该编辑态存在未保存修改；请先放弃编辑或保存后再删除。', 'editor-dirty');
    }
    if (this.getRunningPackId(pack.manifest.modName) === (pack.packRecordId ?? pack.id)
      || this.adoptedHead?.sources.some(source => source.recordId === id)) {
      throw new PackManagerError('请先将该数据包移出启用集并应用；当前 Runtime 正在使用该数据包，请先切换选择并 Apply 后再删除。', 'datapack-in-use');
    }
    if (this.packageLibrary.snapshot().enabledIds.includes(id)) {
      throw new PackManagerError('请先将该数据包移出启用集并应用，再移除。');
    }
    return pack;
  }

  async restorePackManager(store: AsyncPackSnapshotStore): Promise<void> {
    this.setPackOrganizationStage('restoring');
    try {
      await this.packageLibrary.restore(store);
      this.setPackOrganizationStage();
    } catch (error) {
      this.setPackOrganizationStage('failed');
      throw error;
    }
  }

  reconcileDevelopmentPacks(...args: Parameters<typeof this.packageLibrary.reconcileDevelopmentPacks>): void {
    this.organizePacks('registering', () => {
      this.packageLibrary.reconcileDevelopmentPacks(...args);
    });
  }

  async savePackManager(store: AsyncPackSnapshotStore): Promise<void> {
    await this.packageLibrary.save(store);
  }

  private persistPackManagerSnapshot(): void {
    void this.packageLibrary.persist().catch(error => {
      this.devLog.record(`包库快照保存失败：${error instanceof Error ? error.message : String(error)}`, { source: 'datapack', level: 'error' });
    });
  }

  private validatePackDatapacks(datapacks: readonly Datapack[]): Registry {
    return validateDatapacks(datapacks);
  }


}

function runtimeAuthoringValidationContext(registry: Registry): AuthoringValidationContext {
  return {
    resourceIds: new Set(registry.resourceDefinitions.keys()),
    itemIds: new Set(registry.items.keys()),
    gachaPoolIds: new Set(registry.gachaPools.keys()),
    shopIds: new Set(registry.shops.keys()),
  };
}

/**
 * 已存在数据包中的引用即使暂未被 Registry 注册，也必须允许原样回流；
 * 编辑器只对新增或实际替换的字段做能力校验，不能因未开放表阻断整包编辑。
 */
function addDatapackValidationRefs(context: AuthoringValidationContext, datapack?: Datapack): AuthoringValidationContext {
  if (!datapack) return context;
  const resourceIds = new Set(context.resourceIds ?? []);
  const itemIds = new Set(context.itemIds ?? []);
  const gachaPoolIds = new Set(context.gachaPoolIds ?? []);
  const shopIds = new Set(context.shopIds ?? []);
  for (const resource of datapack.resourceDefinitions ?? []) resourceIds.add(resource.resourceId);
  for (const item of datapack.items ?? []) itemIds.add(item.id);
  for (const pool of datapack.gachaPools ?? []) gachaPoolIds.add(pool.id);
  for (const shop of datapack.shops ?? []) shopIds.add(shop.id);
  for (const spot of datapack.spots) {
    for (const poolId of spot.gachaPools ?? []) gachaPoolIds.add(poolId);
  }
  return { ...context, resourceIds, itemIds, gachaPoolIds, shopIds };
}

function validateRuntimeDraftRecord(
  policy: ContentAuthoringPolicy,
  input: object,
  context: AuthoringValidationContext,
  seenIds: Set<string>,
): void {
  const raw = input as Record<string, unknown>;
  const idName = typeof raw.idName === 'string' ? raw.idName : '';
  if (seenIds.has(idName)) throw new Error(`临时 Mod 中存在重复 ${policy.label} ID：${idName}`);
  seenIds.add(idName);
  const issue = validateAuthoringInput(policy, input, context);
  if (issue) throw new Error(`${policy.label}「${idName || '未命名'}」：${issue.message}`);
}

function assertRuntimeDefinitionConflicts(
  registry: Registry,
  draft: RuntimeModDraft,
  previous: RuntimeModDraft | null,
): void {
  const check = (
    label: string,
    type: string,
    table: ReadonlyMap<string, unknown>,
    records: readonly { idName: string }[],
    previousRecords: readonly { idName: string }[],
  ): void => {
    const previousIds = new Set(previousRecords.map(record => `${draft.modName}:${type}:${record.idName}`));
    for (const record of records) {
      const fullId = `${draft.modName}:${type}:${record.idName}`;
      if (table.has(fullId) && !previousIds.has(fullId)) {
        throw new Error(`${label} ID 已被当前运行时占用：${fullId}`);
      }
    }
  };
  check('Init', 'init', registry.inits, draft.inits ?? [], previous?.inits ?? []);
  check('Area', 'area', registry.areas, draft.areas ?? [], previous?.areas ?? []);
  check('Spot', 'spot', registry.spots, draft.spots, previous?.spots ?? []);
  check('Enhancement', 'enhancement', registry.enhancements, draft.enhancements ?? [], previous?.enhancements ?? []);
}

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function localDefinitionId(id: string, modName: string, type: string): string {
  const prefix = `${modName}:${type}:`;
  return id.startsWith(prefix) ? id.slice(prefix.length) : id.split(':').slice(2).join(':');
}

function tagDraft(tags: readonly string[][] | undefined): string[] | undefined {
  return tags?.map(tag => tag.join('/'));
}

function revealDraft(reveals: readonly { readonly reveal: RuntimeSpotRevealTriggerDraft['reveal']; readonly condition?: unknown }[] | undefined): RuntimeSpotRevealTriggerDraft[] | undefined {
  if (!reveals) return undefined;
  return reveals.map(item => ({
    reveal: item.reveal,
    ...(item.condition && typeof item.condition === 'object' && 'conditions' in item.condition ? { condition: item.condition as RuntimeSpotRevealTriggerDraft['condition'] } : {}),
  }));
}

function numericResourceDraft(costs: readonly { readonly resourceId: string; readonly amount: unknown }[] | undefined): RuntimeInitDraft['purchaseCost'] | undefined {
  if (!costs) return undefined;
  const result = costs.flatMap(cost => typeof cost.amount === 'number' && Number.isFinite(cost.amount)
    ? [{ resourceId: cost.resourceId, amount: cost.amount }]
    : []);
  return result.length === costs.length ? result : undefined;
}

function datapackToRuntimeModDraft(pack: StoredPack): RuntimeModDraft {
  const datapack = pack.datapack;
  const modName = datapack.modName ?? pack.manifest.modName;
  return {
    targetPackRecordId: pack.packRecordId ?? pack.id,
    modName,
    displayName: datapack.name || pack.manifest.name,
    version: datapack.version || pack.manifest.version,
    author: pack.manifest.author ?? '',
    description: '',
    spots: datapack.spots.map(spot => ({
      idName: localDefinitionId(spot.id, modName, 'spot'),
      metadata: spot.metadata,
      areaId: spot.areaId,
      name: spot.name,
      description: spot.description,
      ...(spot.maxLevel !== undefined ? { maxLevel: spot.maxLevel } : {}),
      ...(spot.conditionText !== undefined ? { conditionText: spot.conditionText } : {}),
      ...(spot.global !== undefined ? { global: spot.global } : {}),
      ...decodeSpotContent(spot),
    })),
    inits: datapack.inits.map(init => ({
      idName: localDefinitionId(init.id, modName, 'init'),
      name: init.name,
      description: init.description,
      defaultAreas: [...init.defaultAreas],
      ...(init.startStoryId ? { startStoryId: init.startStoryId } : {}),
      ...(numericResourceDraft(init.purchaseCost) ? { purchaseCost: numericResourceDraft(init.purchaseCost) } : {}),
      ...(init.worldTilt !== undefined ? { worldTilt: init.worldTilt } : {}),
      ...(init.worldTiltAlias !== undefined ? { worldTiltAlias: init.worldTiltAlias } : {}),
      ...(tagDraft(init.tags) ? { tags: tagDraft(init.tags) } : {}),
      ...(revealDraft(init.revealTriggers) ? { revealTriggers: revealDraft(init.revealTriggers) } : {}),
    })),
    areas: datapack.areas.map(area => ({
      idName: localDefinitionId(area.id, modName, 'area'),
      initId: area.initId,
      name: area.name,
      description: area.description,
      defaultSpots: [...area.defaultSpots],
      ...(area.navigationMapId ? { navigationMapId: area.navigationMapId } : {}),
      ...(area.quickPassage !== undefined ? { quickPassage: area.quickPassage } : {}),
      ...(area.adjacentAreaIds ? { adjacentAreaIds: [...area.adjacentAreaIds] } : {}),
      ...(area.adjacentAreaIds ? { topology: area.adjacentAreaIds.map(areaId => ({ areaId, type: 'oneWay' as const })) } : {}),
      ...(tagDraft(area.tags) ? { tags: tagDraft(area.tags) } : {}),
      ...(area.reveal ? { reveal: cloneJson(area.reveal) } : {}),
      ...(area.enterCondition ? { enterCondition: cloneJson(area.enterCondition) } : {}),
      ...(area.onVisitReveal ? { onVisitReveal: [...area.onVisitReveal] } : {}),
    })),
    areaMaps: (datapack.areaMaps ?? []).map(areaMap => ({
      idName: localDefinitionId(areaMap.id, modName, 'area-map'),
      name: areaMap.name,
      ...(areaMap.description !== undefined ? { description: areaMap.description } : {}),
      ...(areaMap.reveal ? { reveal: cloneJson(areaMap.reveal) } : {}),
      ...(areaMap.openCondition ? { openCondition: cloneJson(areaMap.openCondition) } : {}),
      ...(areaMap.collection ? { collection: areaMap.collection } : {}),
      nodes: cloneJson(areaMap.nodes), edges: cloneJson(areaMap.edges),
    })),
    enhancements: datapack.enhancements.map(enhancement => ({
      idName: localDefinitionId(enhancement.id, modName, 'enhancement'),
      name: enhancement.name,
      description: enhancement.description,
      autoApply: enhancement.autoApply,
      ...(enhancement.maxStacks !== undefined ? { maxStacks: enhancement.maxStacks } : {}),
      ...(enhancement.irreversible !== undefined ? { irreversible: enhancement.irreversible } : {}),
      ...(enhancement.attachment ? { attachment: cloneJson(enhancement.attachment) } : {}),
      ...(numericResourceDraft(enhancement.price) ? { price: numericResourceDraft(enhancement.price) } : {}),
      ...(tagDraft(enhancement.tags) ? { tags: tagDraft(enhancement.tags) } : {}),
      ...(revealDraft(enhancement.revealTriggers) ? { revealTriggers: revealDraft(enhancement.revealTriggers) } : {}),
    })),
  };
}

function mergeAuthoringRecords<T extends { id: string }>(
  previous: readonly T[],
  next: readonly T[],
): T[] {
  const byId = new Map(previous.map(record => [record.id, record]));
  return next.map(record => ({ ...(byId.get(record.id) ?? {}), ...record } as T));
}

function mergeOwnedAuthoringRecords<T extends { id: string }>(previous: readonly T[], next: readonly T[], modName: string, type: string): T[] {
  const owned = `${modName}:${type}:`;
  const kept = previous.filter(record => !record.id.startsWith(owned));
  const replacements = mergeAuthoringRecords(previous.filter(record => record.id.startsWith(owned)), next);
  return [...kept, ...replacements];
}

function runtimeModToDatapack(draft: RuntimeModDraft, previous: Datapack, registry: Registry): Datapack {
  const context = addDatapackValidationRefs(runtimeAuthoringValidationContext(registry), previous);
  const active = <T extends { idName: string }>(records: readonly T[], suspended: readonly string[] | undefined): T[] => {
    const ignored = new Set(suspended ?? []);
    return records.filter(record => !ignored.has(record.idName));
  };
  const spots = active(draft.spots, draft.suspendedSpotIds).map(spot => {
    const { metadata: _metadata, unsupportedFunctionalityIds: _unsupportedFunctionalityIds, unsupportedPaymentOptionPaths: _unsupportedPaymentOptionPaths, ...input } = spot;
    const built = buildAuthoringDef(requireContentPolicy('spots'), draft.modName, {
      ...input,
      functionalities: input.functionalities ?? [],
      levelUpgrades: input.levelUpgrades ?? [],
      revealTriggers: input.revealTriggers ?? [],
      tags: input.tags ?? [],
      gachaPools: input.gachaPools ?? [],
    }) as SpotDef;
    validateAuthoringInput(requireContentPolicy('spots'), { ...input, functionalities: input.functionalities ?? [], levelUpgrades: input.levelUpgrades ?? [], revealTriggers: input.revealTriggers ?? [], tags: input.tags ?? [], gachaPools: input.gachaPools ?? [] }, context);
    return built;
  });
  const inits = draft.inits === undefined ? previous.inits : active(draft.inits, draft.suspendedInitIds).map(init => buildAuthoringDef(requireContentPolicy('inits'), draft.modName, init) as InitDef);
  const areas = draft.areas === undefined ? previous.areas : active(draft.areas, draft.suspendedAreaIds).map(area => buildAuthoringDef(requireContentPolicy('areas'), draft.modName, area) as AreaDef);
  const areaMaps = draft.areaMaps === undefined ? previous.areaMaps ?? [] : active(draft.areaMaps, draft.suspendedAreaMapIds).map(areaMap => {
    const policy = requireContentPolicy('areaMaps');
    validateAuthoringInput(policy, areaMap, context);
    return buildAuthoringDef(policy, draft.modName, areaMap) as AreaMapDef;
  });
  const enhancements = draft.enhancements === undefined ? previous.enhancements : active(draft.enhancements, draft.suspendedEnhancementIds).map(enhancement => buildAuthoringDef(requireContentPolicy('enhancements'), draft.modName, enhancement) as EnhancementDef);
  return {
    ...cloneJson(previous),
    modName: draft.modName,
    name: draft.displayName,
    version: draft.version,
    spots: mergeAuthoringRecords(previous.spots, spots),
    inits: mergeAuthoringRecords(previous.inits, inits),
    areas: mergeAuthoringRecords(previous.areas, areas),
    areaMaps: draft.areaMaps === undefined ? previous.areaMaps ?? [] : mergeOwnedAuthoringRecords(previous.areaMaps ?? [], areaMaps, draft.modName, 'area-map'),
    enhancements: mergeAuthoringRecords(previous.enhancements, enhancements),
  };
}

export type { SaveData } from '../contracts/runtime/save-data';
