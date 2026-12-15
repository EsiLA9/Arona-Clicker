import { validateSaveLocation } from './runtime-save';
import { emptyStoryAuthoring, mergeStoryRows, patchStoryDatapack, STORY_AUTHORING_TABLES, validateStoryAuthoringShape, type StoryAuthoringPatch, type StoryAuthoringResult } from '../../data-services/authoring/story-authoring';
import type { StoryDef } from '../../data-services/contracts/story';
import type { StoryDefinitionRestoreResult, StoryDefinitionSaveResult, StoryPackSource, PackOrganizationStatus, RunningPackSource, PackApplyResult, PackWorkState, AuthorReleaseInput } from '../contracts/runtime/runtime';
import type { StoryAuthoringPreviewTarget } from '../contracts/runtime/story-authoring';
import { packStoryIdentityReferences, planStoryIdentityChange, type StoryIdentityChange } from '../../data-services/authoring/story-identity';
import { storyDirectoryReferences } from '../../data-services/authoring/story-directory-references';
import type { StoryDirectoryDef } from '../../data-services/contracts/story-directory';
import { GameInstance } from './runtime-game-instance';
import { buildSaveData } from './runtime-save-codec';
import type { GameInstanceOptions } from './runtime-options';
import { PackManagerError, packEditingMode, packLogicalId, storedPackContentDigest, type AppliedPackSnapshot, type DatapackSelectionSlot, type PackConfigurationDraft, type StoredPack } from '../../data-services/datapack/pack-manager';
import { buildWorkingPack, isWorkingMarkdown, PackWorkingCopies, readWorkingMarkdown, readWorkingProject, workingViewFromAuthor, type PackWorkingCopy } from '../../data-services/datapack/working-copy';
import { openZipPackSource } from '../../data-services/datapack/source';
import { preparePackImport, type AuthorPackPreview, type PreparedPackImport } from '../../data-services/datapack/pack-authoring-source';
import type { PreparedEditableArchive } from '../../data-services/datapack/pack-editable-archive';
import type { AuthorFileCommit } from '../../data-services/datapack/pack-file-storage';
import { writeZipArchive } from '../../data-services/archive/archive-writer';
import { buildReleasePack, PackReleaseError, releasePackReport, runtimeAuthorFiles, selectReleaseFiles, validateReleaseReferences,
  type PackReleaseReport, type ReleasePackReport } from '../../data-services/datapack/pack-release';
import type { ParsedPack } from '../../data-services/datapack/pack-parser';
import type { ProjectRead } from '../../data-services/datapack/project-source';
import { createProductPackageLibrary } from '../content/package-library';
import type { MetadataWriteResult, PackageLibrary } from '../../data-services/datapack/package-library';
import type { AsyncPackSnapshotStore, PackSnapshotStore } from '../../data-services/datapack/pack-storage';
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
import { retainStoryDirectoryProgress } from '../read-model/story-directory-view';
import { isValidOrdinaryClickButtonText, projectStoryDefinition } from '../../data-services/authoring/story-definition-projection';

export interface AronaClickerRuntimeOptions extends GameInstanceOptions {
  packStore?: PackSnapshotStore;
  packageLibrary?: PackageLibrary;
}

export interface WorkspaceSaveFailure {
  readonly failed: readonly { readonly recordId: string; readonly revision: number; readonly reason: string }[];
  readonly canContinue: boolean;
}

export type WorkspaceApplyPhase = 'resolve-inputs' | 'save-working-files' | 'build-candidate' | 'validate-candidate'
  | 'install-candidate' | 'resume-current-test' | 'record-applied-version' | 'restore-previous-version';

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
export class AronaClickerRuntime extends GameInstance implements PackCatalogReadModel, PackCatalogCommands {
  private readonly packageLibrary: PackageLibrary;

  /** Compatibility for existing test and embedding callers. */
  get packManager(): PackageLibrary { return this.packageLibrary; }
  private packOrganizationStage?: PackOrganizationStatus['stage'];
  private readonly packOrganizationListeners = new Set<(status: PackOrganizationStatus) => void>();
  private runningPackRevision = 0;
  private runningPackSources?: readonly RunningPackSource[];
  private applyingPackScope?: {
    revision: number;
    datapacks: readonly Datapack[];
    storyContents: ReadonlyMap<Datapack, Datapack>;
    sources: readonly RunningPackSource[];
  };
  private packRollbackFailed = false;
  private readonly runningStoryContents = new Map<Datapack, Datapack>();
  private activeDatapacks: readonly Datapack[] = [];
  readonly workingCopies = new PackWorkingCopies();
  private fileOnlyAuthoring = false;
  get legacyAuthoringRetired(): boolean { return this.fileOnlyAuthoring; }
  retireLegacyAuthoring(): void { this.fileOnlyAuthoring = true; }
  private applyingWorkspace = false;
  private authoringCheckpoint?: { revision: number; save: ReturnType<GameInstance['save']> };
  private pendingWorkspaceSave?: {
    failure: WorkspaceSaveFailure;
    plan: string;
    runningRevision: number;
    inputs: readonly StoredPack[];
    copies: ReadonlyMap<string, PackWorkingCopy>;
  };
  private readonly runningPackRecords = new WeakMap<Datapack, string | undefined>();
  private readonly storyOverlaySources = new WeakMap<Datapack, string | undefined>();
  private readonly loadedStoryPackMetadata = new WeakMap<Datapack, Pick<StoredPack, 'manifest' | 'images'>>();
  private runtimeMod: RuntimeModDraft | null = null;
  private runtimeEditorPackRecordId: string | null = null;
  private readonly runtimeContent: RuntimeContentCoordinator;
  private readonly runtimeWorldContent: RuntimeWorldContentCoordinator;
  readonly runtimeDefinitionEditor: RuntimeDefinitionEditor;
  readonly themeContentEditor: ThemeContentEditorService;

  constructor(options: AronaClickerRuntimeOptions = {}) {
    super({ ...options, saveCodec: options.saveCodec ?? buildSaveData });
    this.packageLibrary = options.packageLibrary ?? createProductPackageLibrary(options.packStore, error => {
      this.devLog.record(`包库快照保存失败：${error instanceof Error ? error.message : String(error)}`, { source: 'datapack', level: 'error' });
    });
    this.themeContentEditor = new ThemeContentEditorService({
      packRecords: this.packageLibrary,
      colorSystem: this.colorSystem,
    });
    this.runtimeContent = new RuntimeContentCoordinator({
      registry: this.registry,
      sourceId: 'runtime-editor',
      onCommitted: commit => {
        this.eventBus.emit({
          type: 'spotDefinitionChanged',
          spotId: commit.spotId,
          operation: commit.operation,
          ...(commit.previousSpot ? { previousAreaId: commit.previousSpot.areaId } : {}),
          ...(commit.currentSpot ? { nextAreaId: commit.currentSpot.areaId } : {}),
        });
      },
    });
    this.runtimeWorldContent = new RuntimeWorldContentCoordinator({
      registry: this.registry,
      sourceId: 'runtime-editor-world',
      onCommitted: commit => {
        this.setRuntimeAreaTopology(commit.topology);
        this.initService.reconcileAfterWorldDefinitionChange(true);
        for (const initId of commit.changedInitIds) {
          this.eventBus.emit({ type: 'initDefinitionChanged', initId });
        }
        for (const areaId of commit.changedAreaIds) {
          this.eventBus.emit({ type: 'areaDefinitionChanged', areaId });
        }
        for (const areaMapId of commit.changedAreaMapIds) this.eventBus.emit({ type: 'areaMapDefinitionChanged', areaMapId });
        if (commit.topologyAreaIds.length > 0) {
          this.eventBus.emit({ type: 'areaTopologyChanged', areaIds: [...commit.topologyAreaIds] });
        }
      },
    });
    this.spotService.setContentService(new SpotContentService({
      getState: () => this.getRuntimeContentState(),
      setModMetadata: metadata => this.setRuntimeModMetadata(metadata),
      applyMutation: mutation => this.applyRuntimeSpotMutation(mutation),
    }));
    this.runtimeDefinitionEditor = new RuntimeDefinitionEditor({
      getState: () => this.getRuntimeContentState(),
      getEditingModName: () => this.runtimeMod?.modName ?? this.getRuntimeContentState().modName,
      getEditingPackRecordId: () => this.runtimeEditorPackRecordId,
      applyMutation: mutation => this.applyRuntimeSpotMutation(mutation),
    });
  }

  override init(datapacks: Datapack[], options = {}): void {
    const retained = new Map(this.activeDatapacks.filter(pack => datapacks.includes(pack)).map(pack =>
      [pack, this.runningPackRecords.get(pack)] as const));
    super.init(datapacks, options);
    if (this.runningStoryContents.size || datapacks.length !== this.activeDatapacks.length
      || datapacks.some((pack, index) => pack !== this.activeDatapacks[index])) this.invalidateRunningPackProjection();
    this.runningStoryContents.clear();
    this.activeDatapacks = [...datapacks];
    this.packageLibrary.adoptRuntimeDatapacks(datapacks, retained);
    const records = this.packageLibrary.listPacks();
    const packsByContent = new Map(records.map(pack => [pack.datapack, pack]));
    for (const datapack of datapacks) {
      const modName = datapack.modName ?? 'base';
      const direct = packsByContent.get(datapack);
      const record = direct ?? records.find(item => item.sourceKind === 'bundle'
        && item.manifest.modName === modName && item.manifest.version === datapack.version);
      const packId = this.storyOverlaySources.has(datapack) ? this.storyOverlaySources.get(datapack)
        : this.runningPackRecords.has(datapack) ? this.runningPackRecords.get(datapack)
        : record?.packRecordId ?? record?.id;
      this.runningPackRecords.set(datapack, packId);
      if (!packId || this.loadedStoryPackMetadata.has(datapack)) continue;
      const loaded = direct ?? this.packageLibrary.getPack(packId);
      if (loaded) this.loadedStoryPackMetadata.set(datapack, { manifest: loaded.manifest, images: loaded.images });
    }
    this.runtimeWorldContent.reset();
    this.clearRuntimeAreaTopology();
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

  async savePackWorkForRelease(recordId: string, workingRevision: number): Promise<AuthorReleaseInput> {
    this.requireEditingPack(recordId);
    const copy = this.workingCopies.get(recordId);
    if (!copy || copy.revision !== workingRevision) throw new Error('当前编辑已变化，请重新核对后导出。');
    if (copy.fieldInputs?.length) {
      const input = copy.fieldInputs[0];
      throw new Error(`[${input.path}] ${input.id}.${input.field} 有尚未修正的字段输入。`);
    }
    await this.workingCopies.flush(copy);
    const savedRevision = this.workingCopies.authorHead(recordId);
    if (savedRevision === undefined || this.workingCopies.get(recordId) !== copy) {
      throw new Error('未能确认本次保存的作者修订，请重新核对后导出。');
    }
    return { savedRevision };
  }

  async exportAuthorArchive(recordId: string, format: 'editing' | 'runtime', input?: AuthorReleaseInput):
    Promise<{ bytes: Uint8Array; filename: string; savedRevision?: number; report?: PackReleaseReport }> {
    const pack = this.requireEditingPack(recordId);
    const prefix = `${pack.manifest.modName}-${pack.manifest.version}`;
    if (!pack.authorFiles) {
      throw new Error(`编辑态包「${prefix}」尚未建立作者文件记录。请在数据包管理打开「编辑文件」，保存实际修改后再导出。`);
    }
    if (format === 'editing') {
      return { bytes: await this.packageLibrary.exportEditableArchive(recordId), filename: `${prefix}.editing.zip` };
    }
    const reportInputs: ReleasePackReport[] = [];
    try {
      const inputs = this.publicationInputs(pack);
      const pinned = await this.pinCandidateAuthors(inputs);
      const snapshot = pinned.get(recordId);
      if (!snapshot?.root) throw new Error('未取得已保存作者文件的快照。请重新打开数据包管理后重试。');
      reportInputs.push(...inputs.map(record => releasePackReport(record, pinned.get(record.id))));
      if (input && snapshot.root.head !== input.savedRevision) throw new Error('已保存作者修订已变化，请重新核对后导出。');
      const projected = [];
      for (const [index, record] of inputs.entries()) {
        let info = reportInputs[index];
        try {
          const author = pinned.get(record.id);
          const selection = author && await selectReleaseFiles(author, !record.manifest.formatVersion);
          if (selection) reportInputs[index] = info = { ...info, decisions: selection.decisions };
          if (packEditingMode(record) === 'editing' && !author) throw new Error('编辑态依赖缺少已保存作者文件。');
          const output = await buildReleasePack(record, selection);
          if (author) this.validateProjectStories(output.project, '发行文件');
          projected.push({ ...output, info });
        } catch (error) {
          throw new Error(`${info.label}${info.savedRevision === undefined ? '' : ` r${info.savedRevision}`} · ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      await validateReleaseReferences(projected);
      this.validatePackDatapacks(projected.map(pack => pack.record.datapack));
      const target = projected.find(item => item.record.id === recordId)!;
      const entries = await Promise.all(target.files.map(async file => ({
        path: file.path, content: new Uint8Array(await file.bytes.arrayBuffer()),
      })));
      return { bytes: await writeZipArchive({ entries }), filename: `${prefix}.runtime.zip`, savedRevision: snapshot.root.head,
        report: { targetRecordId: recordId, inputs: reportInputs } };
    } catch (error) {
      throw new PackReleaseError({ targetRecordId: recordId, inputs: reportInputs,
        diagnostic: error instanceof Error ? error.message : String(error) });
    }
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

  private async buildPackageCandidate(inputs: readonly StoredPack[], copies: Map<string, PackWorkingCopy>, beforeValidate?: () => void) {
    const pinned = await this.pinCandidateAuthors(inputs);
    for (const [id, snapshot] of pinned) {
      copies.set(id, await workingViewFromAuthor(runtimeAuthorFiles(snapshot)));
    }
    const applied: AppliedPackSnapshot = {
      packs: await Promise.all(inputs.map(async record => {
        const copy = copies.get(record.id);
        if (copy) return buildWorkingPack(copy, record);
        return record.contentDigest ? record : { ...record, contentDigest: storedPackContentDigest(record) };
      })),
      workingRevisions: Object.fromEntries(inputs.flatMap(record => {
        const copy = copies.get(record.id);
        return copy ? [[record.id, copy.revision]] : [];
      })),
    };
    beforeValidate?.();
    await this.validateWorkingStories(copies, inputs);
    return { applied, candidate: this.validatePackDatapacks(applied.packs.map(pack => pack.datapack)) };
  }

  async convertAuthorPackToNormal(recordId: string, input?: AuthorReleaseInput): Promise<{ ok: boolean; packRecordId?: string; message: string; report?: PackReleaseReport }> {
    if (!this.hasStoredAuthorFilePack(recordId)) return this.convertEditingPackToNormal(recordId);
    let report: PackReleaseReport | undefined;
    try {
      const { bytes, savedRevision, report: builtReport } = await this.exportAuthorArchive(recordId, 'runtime', input);
      report = builtReport;
      const packRecordId = await this.registerZipSource(await preparePackImport(new Blob([new Uint8Array(bytes)])));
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

  applyEnabledPacks(): void {
    this.organizePacks('validating', () => {
      const target = this.createPackApplyTarget();
      try {
        this.packageLibrary.applyEnabled(target);
      } catch (error) {
        const invalidIds = this.packageLibrary.findInvalidOptionalPackIds(datapacks => this.validatePackDatapacks(datapacks));
        if (invalidIds.length === 0) throw error;
        const disabledIds = this.packageLibrary.disableOptionalPacks(invalidIds);
        this.persistPackManagerSnapshot();
        try {
          this.packageLibrary.applyEnabled(target);
        } catch (recoveryError) {
          throw new Error(`自动卸载失效数据包后仍无法加载运行时：${recoveryError instanceof Error ? recoveryError.message : String(recoveryError)}`);
        }
        const names = disabledIds
          .map(id => this.packageLibrary.getPack(id)?.manifest.name ?? id)
          .join('、');
        this.devLog.record(`检测到失效数据包，已自动停用：${names}`, {
          source: 'datapack',
          level: 'warning',
          details: error instanceof Error ? error.message : String(error),
        });
      }
      // PackManager 在异步恢复模式下不直接持有存储器；启动时的补正结果
      // （包括 base 补入与失效可选包停用）也必须落回同一份策略快照。
      this.persistPackManagerSnapshot();
      this.runtimeMod = null;
      this.runtimeEditorPackRecordId = null;
      this.runtimeContent.reset();
      this.runtimeWorldContent.reset();
    });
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
      sourceKind: pack.sourceKind,
      ...(pack.sourcePath ? { sourcePath: pack.sourcePath } : {}),
      importedAt: pack.importedAt,
      enabled: enabled.has(pack.id),
      capabilities: {
        required: pack.manifest.modName === 'base',
        removable: pack.manifest.modName !== 'base' && pack.sourceKind !== 'bundle' && pack.sourceKind !== 'builtin',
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
    return this.packRollbackFailed ? [] : this.applyingPackScope?.datapacks ?? this.activeDatapacks;
  }

  getRunningPackRevision(): number { return this.applyingPackScope?.revision ?? this.runningPackRevision; }

  isPackInteractionBlocked(): boolean { return Boolean(this.applyingPackScope) || this.packRollbackFailed; }

  async readPackWorkStates(recordIds: readonly string[]): Promise<readonly PackWorkState[]> {
    const records = recordIds.flatMap(id => {
      const pack = this.packageLibrary.getPack(id);
      return pack ? [pack] : [];
    });
    const saved = await this.packageLibrary.readAuthorWorkStates(records.filter(pack =>
      pack.authorFiles && packEditingMode(pack) === 'editing').map(pack => pack.id));
    const running = new Map(this.publishedDatapacks.map(pack => [this.runningPackRecords.get(pack), pack]));
    const applied = this.packageLibrary.getLastApplied();
    return records.map(pack => {
      const id = pack.id;
      const copy = this.workingCopies.get(id);
      const persisted = this.workingCopies.savedRevision(id);
      const author = saved.get(id);
      const loaded = running.get(id);
      const manifest = loaded && this.loadedStoryPackMetadata.get(loaded)?.manifest;
      const editing = packEditingMode(pack) === 'editing';
      const hasUnsavedInput = Boolean(copy && copy.revision !== persisted);
      return {
        recordId: id, name: pack.manifest.name, editing,
        workingRevision: copy?.revision, hasUnsavedInput,
        savedRevision: author?.root.head ?? (this.workingCopies.isAuthorView(id) ? undefined : persisted),
        baselineRevision: author?.root.baseline,
        pendingInputCount: copy?.fieldInputs?.length ?? (copy ? 0 : author?.pendingInputCount ?? 0),
        savedPendingInputCount: author?.pendingInputCount ?? 0,
        running: loaded && { name: manifest?.name ?? loaded.modName ?? 'base', modName: loaded.modName ?? 'base',
          version: manifest?.version ?? loaded.version, editing },
        lastSuccessfulRevision: applied?.workingRevisions[id] ?? applied?.lastSuccessfulRevisions?.[id],
      };
    });
  }

  getAppliedWorkingRevision(id: string): number | undefined {
    return this.packageLibrary.getLastApplied()?.workingRevisions[id];
  }

  async openPackWorkingCopy(id: string, zip?: Blob) {
    if (this.fileOnlyAuthoring) throw new Error('请从包库打开作者文件。');
    const pack = this.requireEditingPack(id);
    if (pack.authorFiles) throw new Error('该包已有作者文件，请通过文件入口打开。');
    const source = pack.sourcePackRecordId ? this.packageLibrary.getPack(pack.sourcePackRecordId) : undefined;
    return this.workingCopies.create(pack, zip && await openZipPackSource(zip), source?.manifest.version);
  }

  previewAuthorFilePack(id: string): Promise<AuthorPackPreview> {
    return this.packageLibrary.previewAuthorFilePack(id);
  }

  authorPathContinues(id: string, path: string, from: number, through?: number): Promise<boolean> {
    return this.packageLibrary.authorPathContinues(id, path, from, through);
  }

  canOpenAuthorFilePack(id: string): boolean {
    return this.packageLibrary.hasAuthorFileStorage && (!this.workingCopies.owns(id) || this.workingCopies.isAuthorView(id));
  }

  hasStoredAuthorFilePack(id: string): boolean {
    const pack = this.packageLibrary.getPack(id);
    return Boolean(pack?.authorFiles && packEditingMode(pack) === 'editing');
  }

  async openAuthoringWorkingView(id: string, canOpen: () => boolean = () => true) {
    const existing = this.workingCopies.get(id);
    if (existing && canOpen()) return existing;
    const preview = await this.previewAuthorFilePack(id);
    if (!canOpen()) throw new Error('数据包来源已变化，请重新打开。');
    return this.workingCopies.get(id) ?? this.workingCopies.attachAuthorPreview(preview,
      (base, commit) => this.saveAuthorFilePack(base, commit), () => this.previewAuthorFilePack(id));
  }

  async saveAuthorFilePack(preview: AuthorPackPreview, commit: AuthorFileCommit) {
    if (!this.canOpenAuthorFilePack(preview.recordId)) throw new Error('该包仍有旧工作副本，或作者文件存储不可用。');
    return this.packageLibrary.saveAuthorFilePack(preview, commit);
  }

  async restoreAuthorEditorFile(id: string, path: string, revision: number): Promise<PackWorkingCopy> {
    const copy = this.workingCopies.get(id);
    if (!copy || !this.workingCopies.isAuthorView(id)) throw new Error('请先打开作者文件。');
    if (copy.fieldInputs?.some(input => input.path === path)) throw new Error('请先处理此文件的待修正输入。');
    const file = await this.packageLibrary.readAuthorFileAt(id, path, revision);
    const text = await (isWorkingMarkdown(path) ? readWorkingMarkdown(path, file.bytes) : file.bytes.text());
    const next = this.workingCopies.write(id, copy.revision, [{ path, text }]);
    await this.workingCopies.flush(next);
    return next;
  }

  private installPinnedPacks(records: readonly StoredPack[]): void {
    const datapacks = records.map(pack => {
      this.runningPackRecords.set(pack.datapack, pack.id);
      this.loadedStoryPackMetadata.set(pack.datapack, { manifest: pack.manifest, images: pack.images });
      return pack.datapack;
    });
    this.reload(datapacks, { enterDefaultInit: false });
    this.imageStore.clear();
    for (const pack of records) this.pics.register(pack.manifest.modName, pack.images);
  }

  restoreAppliedWorkspace(): boolean {
    const applied = this.packageLibrary.getLastApplied();
    if (!applied) return false;
    try {
      for (const pack of applied.packs) {
        if (pack.contentDigest && storedPackContentDigest(pack) !== pack.contentDigest) {
          throw new Error(`内容与记录不符：${pack.id}`);
        }
      }
      this.validatePackDatapacks(applied.packs.map(pack => pack.datapack));
      this.installPinnedPacks(applied.packs);
      return true;
    } catch (error) {
      throw new Error(`无法恢复上次应用的数据包，请保留本机数据并重试。${error instanceof Error ? error.message : String(error)}`);
    }
  }

  beginWorkspaceAuthoring(): void {
    this.authoringCheckpoint ??= { revision: this.runningPackRevision, save: this.save() };
  }

  endWorkspaceAuthoring(): void {
    this.authoringCheckpoint = undefined;
    this.pendingWorkspaceSave = undefined;
  }

  async applyWorkspaceConfiguration(draft: PackConfigurationDraft, startNewTest = false, approvedSave?: WorkspaceSaveFailure): Promise<{
    ok: boolean; message: string; phase?: WorkspaceApplyPhase; recoverable?: boolean; resumeIncompatible?: boolean; saveFailure?: WorkspaceSaveFailure;
    appliedRevisions?: AppliedPackSnapshot['workingRevisions'];
  }> {
    if (this.applyingWorkspace) return { ok: false, message: '正在应用工作版本。' };
    if (this.packRollbackFailed) return { ok: false, recoverable: false, message: '上次应用未能恢复旧版本，请重新打开游戏。' };
    this.applyingWorkspace = true;
    const before = this.activeDatapacks;
    const oldImages = this.imageStore.snapshot();
    const revision = this.runningPackRevision;
    const wasRunning = this.pauseForAuthoring();
    let checkpoint: ReturnType<GameInstance['save']> | undefined;
    let rollbackDatapacks = before;
    let startedInstall = false;
    let canResume = true;
    let resumeIncompatible = false;
    let newTestStarted = false;
    let phase: WorkspaceApplyPhase = 'resolve-inputs';
    const startedAt = performance.now();
    let validatedAt = startedAt;
    let installedAt = startedAt;
    const pendingSave = this.pendingWorkspaceSave;
    this.pendingWorkspaceSave = undefined;
    try {
      const plan = { enabledIds: [...draft.enabledIds], order: [...draft.order] };
      let inputs = this.packageLibrary.recordsForConfiguration(plan);
      const authorFiles = this.packageLibrary.hasAuthorFileStorage;
      if (this.authoringCheckpoint && this.authoringCheckpoint.revision !== revision) {
        throw new Error('进入编辑器后运行版本已变化，请返回游戏后重新进入。');
      }
      checkpoint = this.authoringCheckpoint?.save ?? this.save();
      const copies = this.workingCopies.capture();
      const enabled = new Set(inputs.map(record => record.id));
      const saving = [...copies.values()].filter(copy => !authorFiles || enabled.has(copy.recordId));
      phase = 'save-working-files';
      const outcomes = await Promise.allSettled(saving.map(copy => this.workingCopies.flush(copy)));
      const failed = outcomes.flatMap((outcome, index) => outcome.status === 'rejected'
        ? [{ recordId: saving[index].recordId, revision: saving[index].revision,
          reason: outcome.reason instanceof Error ? outcome.reason.message : String(outcome.reason) }] : []);
      if (failed.length) {
        const currentCopies = this.workingCopies.capture();
        const canContinue = failed.every(row => !plan.enabledIds.includes(row.recordId));
        const planKey = JSON.stringify({ plan, startNewTest });
        const approved = canContinue && approvedSave && pendingSave?.failure === approvedSave
          && pendingSave.plan === planKey && pendingSave.runningRevision === revision && inputs.length === pendingSave.inputs.length
          && inputs.every((record, index) => record === pendingSave.inputs[index])
          && copies.size === pendingSave.copies.size && copies.size === currentCopies.size
          && saving.every(copy => pendingSave.copies.get(copy.recordId) === copy && currentCopies.get(copy.recordId) === copy)
          && JSON.stringify(failed) === JSON.stringify(approvedSave.failed);
        if (!approved) {
          const saveFailure = { failed, canContinue };
          if (canContinue) this.pendingWorkspaceSave = { failure: saveFailure, plan: planKey, runningRevision: revision, inputs, copies };
          return { ok: false, phase, saveFailure, message: `工作文件保存失败：${failed.map(row => `${row.recordId}（${row.reason}）`).join('、')}` };
        }
      }
      phase = 'build-candidate';
      const buildCopies = new Map(saving.filter(copy => !this.workingCopies.isAuthorView(copy.recordId)).map(copy => [copy.recordId, copy]));
      if (authorFiles) {
        const current = this.packageLibrary.recordsForConfiguration(plan);
        // The first save of a generated preview may add its owner marker without changing the catalog content.
        if (current.length !== inputs.length || current.some((pack, i) => pack.id !== inputs[i].id || pack.contentDigest !== inputs[i].contentDigest)) {
          throw new Error('准备工作文件时启用包目录已变化，请重新应用。');
        }
        inputs = current;
      }
      for (const copy of saving) {
        const input = copy.fieldInputs?.[0];
        if (enabled.has(copy.recordId) && input) throw new Error(`[${input.path}] ${input.id}.${input.field} 有尚未修正的字段输入。`);
      }
      const { applied, candidate } = await this.buildPackageCandidate(inputs, buildCopies, () => {
        if (revision !== this.runningPackRevision || inputs.some(record => this.packageLibrary.getPack(record.id) !== record)) {
          throw new Error('运行版本或包记录已发生变化，请重试。');
        }
        phase = 'validate-candidate';
      });
      validatedAt = performance.now();
      const unchanged = !this.runtimeMod && !this.runningStoryContents.size && applied.packs.length === before.length
        && applied.packs.every((pack, index) => {
          const active = before[index];
          const metadata = this.loadedStoryPackMetadata.get(active);
          return metadata && this.runningPackRecords.get(active) === pack.id
            && storedPackContentDigest({ ...metadata, datapack: active }) === storedPackContentDigest(pack);
        });
      if (!unchanged || startNewTest) {
        const { activeInit, currentAreaId } = checkpoint.playerState;
        if (!startNewTest) {
          phase = 'resume-current-test';
          const missing = activeInit && !candidate.inits.has(activeInit) ? `新版本缺少测试世界线：${activeInit}`
            : currentAreaId && !candidate.areas.has(currentAreaId) ? `新版本缺少测试区域：${currentAreaId}` : undefined;
          if (missing) { resumeIncompatible = true; throw new Error(missing); }
        }
        const oldOverlay = this.runtimeMod;
        rollbackDatapacks = before.map(pack => {
          const story = this.runningStoryContents.get(pack) ?? pack;
          const effective = oldOverlay && oldOverlay.modName === pack.modName
            ? runtimeModToDatapack(oldOverlay, story, this.registry) : story;
          if (effective !== pack) {
            this.runningPackRecords.set(effective, this.runningPackRecords.get(pack));
            const metadata = this.loadedStoryPackMetadata.get(pack);
            if (metadata) this.loadedStoryPackMetadata.set(effective, metadata);
            if (this.storyOverlaySources.has(pack)) this.storyOverlaySources.set(effective, this.storyOverlaySources.get(pack));
          }
          return effective;
        });
        phase = 'install-candidate';
        this.applyingPackScope = {
          revision, datapacks: before, storyContents: new Map(this.runningStoryContents), sources: this.getRunningPackSources(),
        };
        this.setPackOrganizationStage('loading');
        startedInstall = true;
        this.installPinnedPacks(applied.packs);
        installedAt = performance.now();
        if (!startNewTest) {
          phase = 'resume-current-test';
          try { this.load(checkpoint, { strictResume: true }); }
          catch (error) { resumeIncompatible = true; throw error; }
        }
      }
      const resumedAt = performance.now();
      phase = 'record-applied-version';
      await this.packageLibrary.publishConfiguration(plan, inputs, applied, () => {
        this.applyingPackScope = undefined;
      });
      newTestStarted = startNewTest;
      if (startedInstall) {
        this.runtimeMod = null;
        this.runtimeEditorPackRecordId = null;
        this.runtimeContent.reset();
        this.runtimeWorldContent.reset();
      }
      const timings = startedInstall
        ? ` · 准备及校验 ${Math.round(validatedAt - startedAt)} ms · 重建 ${Math.round(installedAt - validatedAt)} ms · 恢复 ${Math.round(resumedAt - installedAt)} ms` : '';
      this.devLog.record(`工作版本已应用 · ${applied.packs.length} 个包 · ${Math.round(performance.now() - startedAt)} ms${timings}`,
        { source: 'datapack', level: 'info' });
      return { ok: true, appliedRevisions: applied.workingRevisions, message: startNewTest ? '已应用工作版本，可以选择世界线开始新测试。'
        : unchanged ? '工作版本已记录，已继续当前游戏。' : '已应用工作版本。' };
    } catch (error) {
      const failedPhase = phase;
      if (startedInstall) {
        phase = 'restore-previous-version';
        try {
          this.reload([...rollbackDatapacks], { enterDefaultInit: false });
          this.imageStore.clear();
          for (const { mod, path, url } of oldImages) this.imageStore.register(mod, path, url);
          if (checkpoint) this.load(checkpoint, { strictResume: true });
          const overlay = this.runtimeMod && rollbackDatapacks.find(pack => pack.modName === this.runtimeMod?.modName);
          if (overlay && this.runtimeMod) {
            this.runtimeContent.adoptRuntimeMod(this.runtimeMod.modName, overlay.spots.map(spot => spot.id), this.runtimeMod.suspendedSpotIds ?? []);
            this.runtimeWorldContent.adoptRuntimeMod(this.runtimeMod.modName, overlay.inits.map(init => init.id),
              overlay.areas.map(area => area.id), overlay.areaMaps?.map(map => map.id) ?? []);
          }
          this.runningPackRevision = revision;
          this.runningPackSources = undefined;
        } catch (rollbackError) {
          canResume = false;
          this.packRollbackFailed = true;
          this.invalidateRunningPackProjection();
          return { ok: false, phase, recoverable: false,
            message: `应用阶段 ${failedPhase} 失败，旧会话恢复也失败：${String(rollbackError)}` };
        }
      }
      return { ok: false, phase: failedPhase, message: error instanceof Error ? error.message : String(error),
        ...(resumeIncompatible ? { resumeIncompatible } : {}) };
    } finally {
      this.applyingPackScope = undefined;
      this.applyingWorkspace = false;
      if (wasRunning && canResume && !newTestStarted) this.resumeAfterAuthoring();
      if (startedInstall) this.setPackOrganizationStage(canResume ? undefined : 'failed');
    }
  }

  getRunningPackSources(): readonly RunningPackSource[] {
    if (this.applyingPackScope) return this.applyingPackScope.sources;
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
    const stories = this.applyingPackScope?.storyContents ?? this.runningStoryContents;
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
    const pack = this.packageLibrary.getPack(packRecordId);
    if (!pack || packEditingMode(pack) !== 'editing') return null;
    return datapackToRuntimeModDraft(pack);
  }

  openEditingPack(packRecordId: string): RuntimeModApplyResult {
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

  override dispose(): void {
    for (const disconnect of this.packSubscriptions) disconnect();
    super.dispose();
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
      const registry = new Registry();
      for (const datapack of this.packageLibrary.datapacksForConfiguration(draft)) registry.load(datapack);
      registry.validateAreaMapRefs();
      return { ok: true, errors: [], warnings: [] };
    } catch (error) {
      return { ok: false, errors: [error instanceof Error ? error.message : String(error)], warnings: [] };
    }
  }

  applyPackConfiguration(draft: PackConfigurationDraft): PackApplyResult {
    if (this.applyingWorkspace || draft.enabledIds.some(id => this.needsAuthoringApply(id))) {
      const message = '启用方案包含文件工作副本，请从高级编辑器返回游戏时统一应用。';
      return { ok: false, message, validation: { ok: false, errors: [message], warnings: [] } };
    }
    return this.organizePacks('validating', () => {
      const validation = this.validatePackConfiguration(draft);
      if (!validation.ok) return { ok: false, message: validation.errors[0] ?? '数据包配置校验失败。', validation };
      try {
        const persistence = this.packageLibrary.applyConfiguration(draft, this.createPackApplyTarget()).catch(error => {
          this.devLog.record(`包库快照保存失败：${error instanceof Error ? error.message : String(error)}`,
            { source: 'datapack', level: 'error' });
          return 'failed' as const;
        });
        return { ok: true, message: '数据包启用集已应用。', validation, persistence };
      } catch (error) {
        return { ok: false, message: error instanceof Error ? error.message : String(error), validation };
      }
    }, result => result.ok);
  }

  setPackSelection(paneKey: string, selectedSlot: DatapackSelectionSlot): void {
    this.packageLibrary.setSelectedSlot(paneKey, selectedSlot);
  }

  applyPackSelection(): { ok: boolean; message: string; validation: { ok: boolean; errors: readonly string[]; warnings: readonly string[] }; plan?: import('../../data-services/datapack/pack-manager').RuntimeApplyPlan } {
    return this.organizePacks('validating', () => {
      let plan: import('../../data-services/datapack/pack-manager').RuntimeApplyPlan;
      try {
        plan = this.packageLibrary.buildRuntimeApplyPlan();
        if (plan.entries.some(entry => this.needsAuthoringApply(entry.packRecordId))) {
          throw new Error('选中的包使用工作副本，请从高级编辑器返回游戏时统一应用。');
        }
        const registry = new Registry();
        for (const entry of plan.entries) registry.load(this.packageLibrary.getPack(entry.packRecordId)!.datapack);
        registry.validateAreaMapRefs();
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { ok: false, message, validation: { ok: false, errors: [message], warnings: [] } };
      }
      const validation = { ok: true, errors: [], warnings: [] } as const;
      try {
        plan = this.packageLibrary.applySelection(this.createPackApplyTarget());
        this.persistPackManagerSnapshot();
        this.runtimeMod = null;
        this.runtimeEditorPackRecordId = null;
        this.runtimeContent.reset();
        this.runtimeWorldContent.reset();
        return { ok: true, message: '已按 Pane 选择原子应用数据包。', validation, plan };
      } catch (error) {
        return { ok: false, message: error instanceof Error ? error.message : String(error), validation };
      }
    }, result => result.ok);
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

  override validateStoryAuthoring(patch: StoryAuthoringPatch, packRecordId?: string): StoryAuthoringResult {
    return packRecordId ? this.saveStoryAuthoringToPack(packRecordId, patch, true) : super.validateStoryAuthoring(patch);
  }

  async createWorkingStoryAuthoringPreview(copy: PackWorkingCopy, target: StoryAuthoringPreviewTarget) {
    try {
      const record = this.packageLibrary.getPack(copy.recordId);
      if (!record) throw new Error('找不到工作文件所属的数据包。');
      const revision = this.getRunningPackRevision();
      const checkSource = () => {
        if (this.isPackInteractionBlocked() || revision !== this.getRunningPackRevision()
          || this.getRunningPackId(record.manifest.modName) !== record.id) {
          throw new Error('试播的数据包来源已变化，请重新打开试播。');
        }
      };
      checkSource();
      if (this.workingCopies.isAuthorView(copy.recordId)) {
        const buffer = copy;
        await this.workingCopies.flush(buffer);
        const head = this.workingCopies.authorHead(buffer.recordId);
        if (this.workingCopies.get(buffer.recordId) !== buffer) throw new Error('试播文件修订已变化，请重新打开试播。');
        if (head !== undefined) {
          const pinned = (await this.packageLibrary.pinAuthorFiles([buffer.recordId])).get(buffer.recordId);
          if (pinned?.root?.head !== head) throw new Error('试播文件修订已变化，请重新打开试播。');
          copy = await workingViewFromAuthor(pinned);
        }
      }
      checkSource();
      const content = this.resolveLoadedStoryDependencies(record.manifest.modName, record.manifest.dependencies);
      if (content.issues.length) throw new Error(content.issues.join(' '));
      await this.validateWorkingStories(new Map([[record.id, copy]]), [record]);
      const pack = await buildWorkingPack(copy, record);
      checkSource();
      content.datapacks.push(pack.datapack);
      content.images.push(pack);
      return this.previewStoryWithContent(emptyStoryAuthoring(), target, content);
    } catch (error) {
      return { ok: false as const, message: error instanceof Error ? error.message : String(error) };
    }
  }

  override createStoryAuthoringPreview(patch: StoryAuthoringPatch, target: StoryAuthoringPreviewTarget, source?: StoryPackSource) {
    if (!source) return super.createStoryAuthoringPreview(patch, target);
    const content = this.resolveStoryPackSources(source);
    if (content.issues.length) return { ok: false as const, message: content.issues.join(' ') };
    return this.previewStoryWithContent(patch, target, content);
  }

  override applyStoryAuthoring(patch: StoryAuthoringPatch, packRecordId?: string): StoryAuthoringResult {
    try {
      const pack = this.requireRunningStoryPack(packRecordId, patch);
      const result = super.applyStoryAuthoring(patch);
      if (result.ok) this.updateRunningStoryContent(pack, patch);
      return result;
    } catch (error) { return { ok: false, message: error instanceof Error ? error.message : String(error) }; }
  }

  override saveStoryDefinition(story: StoryDef, packRecordId?: string): StoryDefinitionSaveResult {
    try {
      const patch = { ...emptyStoryAuthoring(), stories: [story] };
      const pack = this.requireRunningStoryPack(packRecordId, patch);
      const result = super.saveStoryDefinition(story);
      if (result.ok) this.updateRunningStoryContent(pack, patch);
      return result;
    } catch (error) { return { ok: false, message: error instanceof Error ? error.message : String(error) }; }
  }

  override restoreStoryDefinition(storyId: string, packRecordId?: string): StoryDefinitionRestoreResult {
    try {
      const story = this.registry.stories.get(storyId);
      if (!story) throw new Error('当前游戏中找不到该 Story。');
      const pack = this.requireRunningStoryPack(packRecordId, { ...emptyStoryAuthoring(), stories: [story] });
      const result = super.restoreStoryDefinition(storyId);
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

  renameStoryInPack(packRecordId: string, change: StoryIdentityChange): StoryAuthoringResult {
    try {
      this.checkLegacyPackWrite(packRecordId);
      const pack = this.requireEditingPack(packRecordId);
      if (!change.expectedDigest || change.expectedDigest !== (pack.contentDigest ?? storedPackContentDigest(pack))) throw new Error('目标 Mod 已变化，请重新打开更改 ID 对话框。');
      if (!pack.datapack.stories?.some(story=>story.id===change.fromId)) throw new Error('目标 Mod 不拥有原 Story。');
      if (this.registry.stories.has(change.toId)) throw new Error(`Story ID 已存在：${change.toId}`);
      for (const table of STORY_AUTHORING_TABLES) {
        for (const row of change.patch[table]) if (!(pack.datapack[table] ?? []).some(item=>item.id===row.id)) throw new Error(`改名不能顺带创建内容：${row.id}`);
        if (change.patch.removed?.[table]?.length) throw new Error('改名不能顺带删除其他内容。');
      }
      for (const other of this.packageLibrary.listPacks()) {
        if (other.id!==pack.id && other.datapack.stories?.some(story=>story.id===change.toId)) throw new Error(`Story ID 已存在于其他包：${change.toId}`);
        if ((other.datapack.modName ?? other.manifest.modName) === pack.datapack.modName) continue;
        const reference = packStoryIdentityReferences(other.datapack,change.fromId)[0];
        if (reference) throw new Error(`其他 Mod 仍引用此 Story：${other.manifest.modName} / ${reference.id} ${reference.path}`);
      }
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
    if (this.workingCopies.owns(id)) throw new Error('该包已使用统一工作副本，请在文件中编辑并返回游戏。');
    if (this.hasFileAuthoringOwner(id)) throw new Error('该包已使用作者文件，请从数据包的文件入口编辑。');
  }

  private legacyRuntimeWriteBlocked(targetId?: string | null): boolean {
    return this.fileOnlyAuthoring || Boolean(targetId && this.hasFileAuthoringOwner(targetId)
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
      delete saved.playerState.spotManagers[spotId];
      for (const snapshot of Object.values(saved.playerState.initSnapshots ?? {})) {
        delete snapshot.spotLevels[spotId];
        delete snapshot.spotManagers[spotId];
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
          delete saved.playerState.spotManagers[spotId];
          for (const snapshot of Object.values(saved.playerState.initSnapshots ?? {})) {
            delete snapshot.spotLevels[spotId];
            delete snapshot.spotManagers[spotId];
          }
          if (saved.playerState.spotTagOverrides) delete saved.playerState.spotTagOverrides[spotId];
        }
      }
      this.reload([...background], { enterDefaultInit: false });
      this.load(saved);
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
    this.packageLibrary.setEnabled(id, enabled);
    this.applyEnabledPacks();
  }

  reorderPacks(ids: readonly string[]): void {
    this.packageLibrary.reorder(ids);
    this.applyEnabledPacks();
  }

  removePack(id: string, options: { readonly editorDirty?: boolean } = {}): void {
    const pack = this.requireRemovablePack(id, options);
    if (pack.authorFiles) throw new PackManagerError('该包拥有文件修订，须从包库入口移除。');
    this.packageLibrary.removePack(id);
  }

  async removePackFromDirectory(id: string, options: { readonly editorDirty?: boolean } = {}): Promise<void> {
    const pack = this.requireRemovablePack(id, options);
    if (!pack.authorFiles) {
      this.packageLibrary.removePack(id);
      return;
    }
    if (this.applyingWorkspace) throw new PackManagerError('应用候选使用的数据包暂不能移除。');
    const open = this.workingCopies.get(id);
    if (open && open.revision !== this.workingCopies.savedRevision(id)) {
      throw new PackManagerError('请先处理该包未保存的文件。', 'editor-dirty');
    }
    await this.packageLibrary.removeFilePack(id);
    this.workingCopies.forgetAuthorView(id);
  }

  private requireRemovablePack(id: string, options: { readonly editorDirty?: boolean }): StoredPack {
    const pack = this.packageLibrary.getPack(id);
    if (!pack) throw new PackManagerError('不存在的数据包：' + id);
    if (pack.sourceKind === 'builtin' || pack.sourceKind === 'bundle') throw new PackManagerError('发布基础包不可从包库移除：' + id);
    if (options.editorDirty) {
      throw new PackManagerError('该编辑态存在未保存修改；请先放弃编辑或保存后再删除。', 'editor-dirty');
    }
    if (this.getRunningPackId(pack.manifest.modName) === (pack.packRecordId ?? pack.id)) {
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
    const registry = new Registry();
    for (const datapack of datapacks) {
      for (const story of datapack.stories) for (const node of story.nodes) {
        if (node.type === 'click' && node.interaction.kind === 'button'
          && !isValidOrdinaryClickButtonText(node.interaction.text)) {
          throw new Error(`${datapack.modName ?? 'base'} · ${story.id} · ${node.id} · interaction.text：按钮文案必须为非空文字。`);
        }
      }
      for (const story of datapack.stories) {
        const projected = projectStoryDefinition(story);
        if (!projected.ok) {
          const issue = projected.issues[0]!;
          const index = Number(issue.path.match(/^nodes\[(\d+)\]/)?.[1]);
          const nodeId = Number.isInteger(index) ? story.nodes[index]?.id : undefined;
          throw new Error(`${datapack.modName ?? 'base'} · ${story.id} · ${nodeId ?? issue.path} · ${issue.path}：${issue.message}`);
        }
      }
      registry.load(datapack);
    }
    registry.validateAreaMapRefs();
    return registry;
  }

  private async validateWorkingStories(copies: ReadonlyMap<string, PackWorkingCopy>, records: readonly StoredPack[]): Promise<void> {
    for (const record of records) {
      const copy = copies.get(record.id);
      if (!copy) continue;
      this.validateProjectStories(await readWorkingProject(copy), `工作文件 ${record.id}`);
    }
  }

  private validateProjectStories(project: ProjectRead, label: string): void {
    for (const definition of project.definitions) {
      if (definition.table !== 'stories' || !definition.value || typeof definition.value !== 'object') continue;
      const story = definition.value as { id?: unknown; nodes?: unknown };
      if (!Array.isArray(story.nodes)) continue;
      for (const node of story.nodes) {
        if (!node || typeof node !== 'object') continue;
        const click = node as { id?: unknown; type?: unknown; interaction?: unknown };
        if (click.type !== 'click' || !click.interaction || typeof click.interaction !== 'object') continue;
        const interaction = click.interaction as { kind?: unknown; text?: unknown };
        if (interaction.kind !== 'button' || isValidOrdinaryClickButtonText(interaction.text)) continue;
        throw new Error(`${label} · ${definition.source.path}#${definition.source.documentPointer} · ${String(story.id)} · ${String(click.id)} · interaction.text：按钮文案必须为非空文字。`);
      }
      const projected = projectStoryDefinition(definition.value);
      if (!projected.ok) {
        const issue = projected.issues[0]!;
        const index = Number(issue.path.match(/^nodes\[(\d+)\]/)?.[1]);
        const nodeId = Number.isInteger(index) && Array.isArray(story.nodes)
          ? (story.nodes[index] as { id?: unknown } | undefined)?.id : undefined;
        throw new Error(`${label} · ${definition.source.path}#${definition.source.documentPointer} · ${String(story.id)} · ${typeof nodeId === 'string' ? nodeId : issue.path} · ${issue.path}：${issue.message}`);
      }
    }
  }

  private createPackApplyTarget(): {
    validate: (datapacks: readonly Datapack[]) => void;
    capture: () => unknown;
    restore: (snapshot: unknown) => void;
    reload: (datapacks: readonly Datapack[]) => void;
    clearImages: () => void;
    registerImages: (modName: string, images: readonly { path: string; url: string }[]) => void;
  } {
    const shouldEnterDefaultInit = Boolean(this.state.activeInit);
    return {
      validate: datapacks => {
        this.setPackOrganizationStage('validating');
        this.validatePackDatapacks(datapacks);
      },
      capture: () => ({
        datapacks: [...this.activeDatapacks],
        saveData: this.state ? this.save() : null,
      }),
      restore: snapshot => {
        const checkpoint = snapshot as { readonly datapacks?: readonly Datapack[]; readonly saveData?: ReturnType<GameInstance['save']> | null };
        const datapacks = checkpoint.datapacks ?? [];
        if (datapacks.length > 0) this.reload([...datapacks], { enterDefaultInit: false });
        else this.imageStore.clear();
        if (checkpoint.saveData) this.load(checkpoint.saveData);
      },
      reload: datapacks => {
        this.setPackOrganizationStage('loading');
        const progress = retainStoryDirectoryProgress(this.registry, this.state);
        this.reload([...datapacks], { enterDefaultInit: shouldEnterDefaultInit });
        if (progress) this.mutations.retainStoryDirectoryProgress(progress);
      },
      clearImages: () => this.imageStore.clear(),
      registerImages: (modName, images) => this.pics.register(modName, images),
    };
  }
}

function runtimeAuthoringValidationContext(registry: Registry): AuthoringValidationContext {
  return {
    resourceIds: new Set(registry.resourceDisplays.keys()),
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
  for (const resource of datapack.resourceDisplays ?? []) resourceIds.add(resource.resourceId);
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
