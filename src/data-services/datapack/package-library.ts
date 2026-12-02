import { PackManager, packEditingMode, type AppliedPackSnapshot, type PackApplyTarget, type PackConfigurationDraft, type PackManagerSnapshot, type StoredPack } from './pack-manager';
import type { AsyncPackSnapshotStore, PackSnapshotStore } from './pack-storage';

interface PackageLibraryOptions {
  store?: PackSnapshotStore;
  onPersistenceError?: (error: unknown) => void;
  bundled: readonly StoredPack[];
  enabledBundleIds: readonly string[];
  retiredBundleIds: readonly string[];
}

export interface ConfigurationPersistenceState {
  readonly acceptedRevision: number;
  readonly persistedRevision?: number;
  readonly status: 'pending' | 'persisted' | 'failed' | 'session-only';
  readonly error?: string;
}

export type MetadataWriteResult =
  | { ok: false; message: string; status: 'rejected' | 'compensated' | 'not-compensated' }
  | { ok: true; message: string; status: 'saved' | 'saved-record-changed'; previousDigest?: string };

export class PackageLibrary {
  private manager: PackManager;
  private asyncStore?: AsyncPackSnapshotStore;
  private directoryRevision = 0;
  private tail?: Promise<void>;
  private runtimeHasUsedLibrary = false;
  private lastApplied?: AppliedPackSnapshot;
  private readonly pendingMetadata = new Set<string>();
  private readonly listeners = new Set<() => void>();
  private configurationKey: string;
  private persistence: ConfigurationPersistenceState;

  constructor(private readonly options: PackageLibraryOptions) {
    this.manager = this.createManager();
    this.configurationKey = JSON.stringify(this.manager.configuration());
    this.persistence = options.store
      ? { acceptedRevision: 0, persistedRevision: 0, status: 'persisted' }
      : { acceptedRevision: 0, status: 'session-only' };
  }

  configurationPersistence(): ConfigurationPersistenceState {
    return { ...this.persistence };
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  private changed(forceRevision = false, deferPersistence = false): void {
    const key = JSON.stringify(this.manager.configuration());
    if (forceRevision || key !== this.configurationKey) {
      this.configurationKey = key;
      const acceptedRevision = this.persistence.acceptedRevision + 1;
      this.persistence = this.asyncStore || (deferPersistence && this.options.store)
        ? { acceptedRevision, persistedRevision: this.persistence.persistedRevision, status: 'pending' }
        : this.options.store
          ? { acceptedRevision, persistedRevision: acceptedRevision, status: 'persisted' }
          : { acceptedRevision, status: 'session-only' };
    }
    for (const listener of this.listeners) {
      try { listener(); }
      catch (error) { console.error('Package Library change listener failed', error); }
    }
  }

  private async saveDirectory(snapshot: PackManagerSnapshot): Promise<void> {
    if (this.asyncStore) {
      const next = await this.asyncStore.save(snapshot, this.directoryRevision);
      if (next !== undefined) this.directoryRevision = next;
    } else {
      this.options.store?.save(snapshot);
    }
  }

  private async writeSnapshot(): Promise<void> {
    const revision = this.persistence.acceptedRevision;
    try {
      await this.saveDirectory({ ...this.manager.snapshot(), lastApplied: this.lastApplied });
    } catch (error) {
      if (this.persistence.acceptedRevision === revision) {
        this.persistence = { ...this.persistence, status: 'failed', error: error instanceof Error ? error.message : String(error) };
      }
      throw error;
    }
    this.persistence = this.persistence.acceptedRevision === revision
      ? { acceptedRevision: revision, persistedRevision: revision, status: 'persisted' }
      : { ...this.persistence, persistedRevision: revision };
  }

  private recordChange<T>(result: T, persist = true): T {
    this.changed();
    if (persist && this.asyncStore) {
      void this.persist().catch(error => {
        if (this.options.onPersistenceError) this.options.onPersistenceError(error);
        else console.error('Package Library snapshot save failed', error);
      });
    }
    return result;
  }

  private createManager(snapshot?: PackManagerSnapshot): PackManager {
    return new PackManager(snapshot, this.options.store, this.options.bundled,
      this.options.enabledBundleIds, this.options.retiredBundleIds);
  }

  private enqueue<T>(work: () => Promise<T>): Promise<T> {
    const result = this.tail ? this.tail.then(work) : work();
    const tail = result.then(() => undefined, () => undefined);
    this.tail = tail;
    void tail.then(() => {
      if (this.tail === tail) this.tail = undefined;
    });
    return result;
  }

  restore(store: AsyncPackSnapshotStore): Promise<void> {
    return this.enqueue(async () => {
      const before = this.manager.snapshot();
      const snapshot = await store.load();
      if (snapshot && this.runtimeHasUsedLibrary) throw new Error('游戏已开始使用包库，整库恢复只允许在启动阶段执行。');
      if (!snapshot) {
        this.asyncStore = store;
        this.directoryRevision = 0;
        return;
      }
      const current = this.manager.snapshot();
      const { packs: beforePacks, ...beforeConfig } = before;
      const { packs: currentPacks, ...currentConfig } = current;
      if (currentPacks.length !== beforePacks.length || currentPacks.some((pack, index) => pack !== beforePacks[index])
        || JSON.stringify(currentConfig) !== JSON.stringify(beforeConfig)) {
        throw new Error('恢复期间包库已有修改，保留当前记录。');
      }
      this.manager = this.createManager(snapshot);
      this.lastApplied = snapshot.lastApplied;
      this.asyncStore = store;
      this.directoryRevision = snapshot.directoryRevision ?? 0;
      this.changed(true);
      // Opening an unchanged directory should not invalidate another window's revision.
      const { directoryRevision, ...previous } = snapshot;
      const normalized = { ...this.manager.snapshot(), lastApplied: this.lastApplied };
      if (JSON.stringify(previous) !== JSON.stringify(normalized)) await this.writeSnapshot();
      else {
        const revision = this.persistence.acceptedRevision;
        this.persistence = { acceptedRevision: revision, persistedRevision: revision, status: 'persisted' };
        this.changed();
      }
    });
  }

  save(store: AsyncPackSnapshotStore): Promise<void> {
    return this.enqueue(async () => {
      if (this.asyncStore !== store) this.directoryRevision = 0;
      this.asyncStore = store;
      await this.writeSnapshot();
    });
  }

  persist(): Promise<void> {
    return this.enqueue(async () => {
      if (this.asyncStore) await this.writeSnapshot();
    });
  }

  private persistConfiguration(): Promise<'persisted' | 'session-only' | 'superseded'> {
    const revision = this.persistence.acceptedRevision;
    return this.enqueue(async () => {
      if (this.persistence.acceptedRevision !== revision) return 'superseded';
      if (this.asyncStore || this.options.store) {
        await this.writeSnapshot();
        return 'persisted';
      }
      return 'session-only';
    });
  }

  async updateEditingPackMetadata(
    packRecordId: string, metadata: { readonly displayName: string; readonly author: string },
  ): Promise<MetadataWriteResult> {
    const displayName = metadata.displayName.trim();
    const author = metadata.author.trim() || undefined;
    const rejected = (message: string) => ({ ok: false, status: 'rejected', message } as const);
    if (!displayName) return rejected('请填写显示名称。');
    if (this.pendingMetadata.has(packRecordId)) return rejected('该记录正在保存。');
    const pack = this.manager.getPack(packRecordId);
    if (!pack) return rejected(`目标数据包记录不存在：${packRecordId}`);
    if (packEditingMode(pack) !== 'editing') return rejected('新建或修改内容必须指定编辑态数据包。');
    if (pack.sourceKind === 'builtin' || pack.sourceKind === 'bundle' || pack.sourcePath) {
      return rejected('该来源的元信息不可在包库中修改。');
    }
    this.pendingMetadata.add(packRecordId);
    try {
      return await this.enqueue(async () => {
        const manager = this.manager;
        if (manager.getPack(packRecordId) !== pack) return rejected('保存前目标记录已变化，请重新核对。');
        try {
          manager.savePack({
            ...pack, manifest: { ...pack.manifest, name: displayName, author },
            datapack: { ...pack.datapack, name: displayName }, contentDigest: undefined,
          });
        } catch (error) {
          return { ok: false, status: 'compensated', message: '元信息保存失败，原字段已恢复：' + String(error) };
        }
        const updated = manager.getPack(packRecordId)!;
        try {
          if (this.asyncStore) await this.writeSnapshot();
        } catch (error) {
          const current = manager.getPack(packRecordId);
          let compensated = false;
          if (current === updated) {
            manager.savePack(pack);
            compensated = true;
          } else if (current?.manifest === updated.manifest && current.datapack.name === updated.datapack.name) {
            // A content-only save kept the same manifest; preserve its newer datapack fields.
            manager.savePack({ ...current, manifest: pack.manifest,
              datapack: { ...current.datapack, name: pack.datapack.name }, contentDigest: undefined });
            compensated = true;
          }
          this.changed();
          return compensated
            ? { ok: false, status: 'compensated', message: '元信息保存失败，原字段已恢复：' + String(error) }
            : { ok: false, status: 'not-compensated', message: '元信息保存失败，记录已有后继变更，请重新核对当前字段：' + String(error) };
        }
        this.changed();
        return manager.getPack(packRecordId) === updated
          ? { ok: true, status: 'saved', message: '已保存数据包元信息。', previousDigest: pack.contentDigest }
          : { ok: true, status: 'saved-record-changed', message: '元信息写入成功，记录随后发生变更，请核对当前内容。' };
      });
    } finally {
      this.pendingMetadata.delete(packRecordId);
    }
  }

  adoptRuntimeDatapacks(...args: Parameters<PackManager['adoptRuntimeDatapacks']>) {
    this.manager.adoptRuntimeDatapacks(...args);
    this.runtimeHasUsedLibrary = true;
    this.changed();
  }

  applyConfiguration(draft: PackConfigurationDraft, target: PackApplyTarget) {
    this.manager.applyConfiguration(draft, target, false);
    this.lastApplied = undefined;
    this.runtimeHasUsedLibrary = true;
    this.changed(true, true);
    return this.persistConfiguration();
  }

  applyEnabled(...args: Parameters<PackManager['applyEnabled']>) {
    this.manager.applyEnabled(...args);
    this.runtimeHasUsedLibrary = true;
    this.changed();
  }

  applySelection(...args: Parameters<PackManager['applySelection']>) {
    const plan = this.manager.applySelection(...args);
    this.lastApplied = undefined;
    this.runtimeHasUsedLibrary = true;
    this.changed();
    return plan;
  }

  getLastApplied(): AppliedPackSnapshot | undefined { return this.lastApplied; }

  recordsForConfiguration(draft: PackConfigurationDraft): readonly StoredPack[] {
    return this.manager.recordsForConfiguration(draft);
  }

  publishConfiguration(draft: PackConfigurationDraft, inputs: readonly StoredPack[], applied: AppliedPackSnapshot): Promise<void> {
    return this.enqueue(async () => {
      const current = this.manager.recordsForConfiguration(draft);
      if (current.length !== inputs.length || current.some((record, index) => record !== inputs[index])) {
        throw new Error('启用方案已发生变化，请重试。');
      }
      const store = this.asyncStore ?? this.options.store;
      if (!store) throw new Error('无法记录下次启动的内容版本，包库存储不可用。');
      const snapshot = this.manager.snapshot();
      const enabled = new Set(draft.enabledIds);
      const ordered = applied.packs.map(pack => pack.id)[Symbol.iterator]();
      const order = draft.order.map(id => enabled.has(id) ? ordered.next().value! : id);
      await this.saveDirectory({ ...snapshot, enabledIds: draft.enabledIds, order, lastApplied: applied });
      this.lastApplied = applied;
      this.manager.acceptConfiguration(draft, applied.packs);
      this.runtimeHasUsedLibrary = true;
      this.changed(true);
      this.persistence = { acceptedRevision: this.persistence.acceptedRevision,
        persistedRevision: this.persistence.acceptedRevision, status: 'persisted' };
      this.changed();
    });
  }

  buildRuntimeApplyPlan(...args: Parameters<PackManager['buildRuntimeApplyPlan']>) {
    return this.manager.buildRuntimeApplyPlan(...args);
  }

  cloneAsEditing(...args: Parameters<PackManager['cloneAsEditing']>) {
    return this.recordChange(this.manager.cloneAsEditing(...args));
  }

  configuration(...args: Parameters<PackManager['configuration']>) {
    return this.manager.configuration(...args);
  }

  convertEditingPackToNormal(...args: Parameters<PackManager['convertEditingPackToNormal']>) {
    return this.recordChange(this.manager.convertEditingPackToNormal(...args));
  }

  createEditingPack(...args: Parameters<PackManager['createEditingPack']>) {
    return this.recordChange(this.manager.createEditingPack(...args));
  }

  createEmptyEditing(...args: Parameters<PackManager['createEmptyEditing']>) {
    return this.recordChange(this.manager.createEmptyEditing(...args));
  }

  datapacksForConfiguration(...args: Parameters<PackManager['datapacksForConfiguration']>) {
    return this.manager.datapacksForConfiguration(...args);
  }

  dependencyHints(...args: Parameters<PackManager['dependencyHints']>) {
    return this.manager.dependencyHints(...args);
  }

  disableOptionalPacks(...args: Parameters<PackManager['disableOptionalPacks']>) {
    return this.recordChange(this.manager.disableOptionalPacks(...args), false);
  }

  enabledPacks(...args: Parameters<PackManager['enabledPacks']>) {
    return this.manager.enabledPacks(...args);
  }

  exportPack(...args: Parameters<PackManager['exportPack']>) {
    return this.manager.exportPack(...args);
  }

  findInvalidOptionalPackIds(...args: Parameters<PackManager['findInvalidOptionalPackIds']>) {
    return this.manager.findInvalidOptionalPackIds(...args);
  }

  getPack(...args: Parameters<PackManager['getPack']>) {
    return this.manager.getPack(...args);
  }

  importFixed(...args: Parameters<PackManager['importFixed']>) {
    return this.recordChange(this.manager.importFixed(...args));
  }

  importPack(...args: Parameters<PackManager['importPack']>) {
    return this.recordChange(this.manager.importPack(...args));
  }

  listPacks(...args: Parameters<PackManager['listPacks']>) {
    return this.manager.listPacks(...args);
  }

  panes(...args: Parameters<PackManager['panes']>) {
    return this.manager.panes(...args);
  }

  reconcileDevelopmentPacks(...args: Parameters<PackManager['reconcileDevelopmentPacks']>) {
    return this.recordChange(this.manager.reconcileDevelopmentPacks(...args));
  }

  removePack(...args: Parameters<PackManager['removePack']>) {
    return this.recordChange(this.manager.removePack(...args));
  }

  reorder(...args: Parameters<PackManager['reorder']>) {
    return this.recordChange(this.manager.reorder(...args), false);
  }

  runtimeState(...args: Parameters<PackManager['runtimeState']>) {
    return this.manager.runtimeState(...args);
  }

  savePack(...args: Parameters<PackManager['savePack']>) {
    return this.recordChange(this.manager.savePack(...args));
  }

  selections(...args: Parameters<PackManager['selections']>) {
    return this.manager.selections(...args);
  }

  setEnabled(...args: Parameters<PackManager['setEnabled']>) {
    return this.recordChange(this.manager.setEnabled(...args), false);
  }

  setSelectedSlot(...args: Parameters<PackManager['setSelectedSlot']>) {
    return this.recordChange(this.manager.setSelectedSlot(...args));
  }

  snapshot(...args: Parameters<PackManager['snapshot']>) {
    return this.manager.snapshot(...args);
  }
}
