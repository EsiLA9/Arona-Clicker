import { PackManager, packEditingMode, type PackManagerSnapshot, type StoredPack } from './pack-manager';
import type { AsyncPackSnapshotStore, PackSnapshotStore } from './pack-storage';

interface PackageLibraryOptions {
  store?: PackSnapshotStore;
  bundled: readonly StoredPack[];
  enabledBundleIds: readonly string[];
  retiredBundleIds: readonly string[];
}

type MetadataResult =
  | { ok: false; message: string }
  | { ok: true; message: string; record: StoredPack; previousDigest?: string };

export class PackageLibrary {
  private manager: PackManager;
  private asyncStore?: AsyncPackSnapshotStore;
  private tail?: Promise<void>;
  private runtimeHasUsedLibrary = false;
  private readonly pendingMetadata = new Set<string>();

  constructor(private readonly options: PackageLibraryOptions) {
    this.manager = this.createManager();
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
      this.asyncStore = store;
      await store.save(this.manager.snapshot());
    });
  }

  save(store: AsyncPackSnapshotStore): Promise<void> {
    return this.enqueue(async () => {
      this.asyncStore = store;
      await store.save(this.manager.snapshot());
    });
  }

  persist(): Promise<void> {
    return this.enqueue(async () => {
      await this.asyncStore?.save(this.manager.snapshot());
    });
  }

  persistConfiguration(): Promise<'persisted' | 'session-only' | 'superseded'> {
    const formal = JSON.stringify(this.manager.configuration());
    return this.enqueue(async () => {
      if (JSON.stringify(this.manager.configuration()) !== formal) return 'superseded';
      if (this.asyncStore) {
        await this.asyncStore.save(this.manager.snapshot());
        return 'persisted';
      }
      return this.options.store ? 'persisted' : 'session-only';
    });
  }

  async updateEditingPackMetadata(
    packRecordId: string, metadata: { readonly displayName: string; readonly author: string },
  ): Promise<MetadataResult> {
    const displayName = metadata.displayName.trim();
    const author = metadata.author.trim() || undefined;
    if (!displayName) return { ok: false, message: '请填写显示名称。' };
    if (this.pendingMetadata.has(packRecordId)) return { ok: false, message: '该记录正在保存。' };
    const pack = this.manager.getPack(packRecordId);
    if (!pack) return { ok: false, message: `目标数据包记录不存在：${packRecordId}` };
    if (packEditingMode(pack) !== 'editing') return { ok: false, message: '新建或修改内容必须指定编辑态数据包。' };
    if (pack.sourceKind === 'builtin' || pack.sourceKind === 'bundle' || pack.sourcePath) {
      return { ok: false, message: '该来源的元信息不可在包库中修改。' };
    }
    this.pendingMetadata.add(packRecordId);
    const stale = { ok: false, message: '保存期间目标记录已变化，请重新核对。' } as const;
    try {
      return await this.enqueue(async () => {
        const manager = this.manager;
        if (manager.getPack(packRecordId) !== pack) return stale;
        manager.savePack({
          ...pack, manifest: { ...pack.manifest, name: displayName, author },
          datapack: { ...pack.datapack, name: displayName }, contentDigest: undefined,
        });
        const updated = manager.getPack(packRecordId)!;
        try {
          await this.asyncStore?.save(manager.snapshot());
        } catch (error) {
          // An intervening write owns its replacement record, even when it reused this ID.
          if (manager.getPack(packRecordId) === updated) manager.savePack(pack);
          throw error;
        }
        if (manager.getPack(packRecordId) !== updated) return stale;
        return { ok: true, message: '已保存数据包元信息。', record: updated, previousDigest: pack.contentDigest };
      });
    } catch (error) {
      return { ok: false, message: '数据包元信息保存失败：' + (error instanceof Error ? error.message : String(error)) };
    } finally {
      this.pendingMetadata.delete(packRecordId);
    }
  }

  adoptRuntimeDatapacks(...args: Parameters<PackManager['adoptRuntimeDatapacks']>) {
    this.manager.adoptRuntimeDatapacks(...args);
    this.runtimeHasUsedLibrary = true;
  }

  applyConfiguration(...args: Parameters<PackManager['applyConfiguration']>) {
    this.manager.applyConfiguration(...args);
    this.runtimeHasUsedLibrary = true;
  }

  applyEnabled(...args: Parameters<PackManager['applyEnabled']>) {
    this.manager.applyEnabled(...args);
    this.runtimeHasUsedLibrary = true;
  }

  applySelection(...args: Parameters<PackManager['applySelection']>) {
    const plan = this.manager.applySelection(...args);
    this.runtimeHasUsedLibrary = true;
    return plan;
  }

  buildRuntimeApplyPlan(...args: Parameters<PackManager['buildRuntimeApplyPlan']>) {
    return this.manager.buildRuntimeApplyPlan(...args);
  }

  cloneAsEditing(...args: Parameters<PackManager['cloneAsEditing']>) {
    return this.manager.cloneAsEditing(...args);
  }

  configuration(...args: Parameters<PackManager['configuration']>) {
    return this.manager.configuration(...args);
  }

  convertEditingPackToNormal(...args: Parameters<PackManager['convertEditingPackToNormal']>) {
    return this.manager.convertEditingPackToNormal(...args);
  }

  createEditingPack(...args: Parameters<PackManager['createEditingPack']>) {
    return this.manager.createEditingPack(...args);
  }

  createEmptyEditing(...args: Parameters<PackManager['createEmptyEditing']>) {
    return this.manager.createEmptyEditing(...args);
  }

  datapacksForConfiguration(...args: Parameters<PackManager['datapacksForConfiguration']>) {
    return this.manager.datapacksForConfiguration(...args);
  }

  dependencyHints(...args: Parameters<PackManager['dependencyHints']>) {
    return this.manager.dependencyHints(...args);
  }

  disableOptionalPacks(...args: Parameters<PackManager['disableOptionalPacks']>) {
    return this.manager.disableOptionalPacks(...args);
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
    return this.manager.importFixed(...args);
  }

  importPack(...args: Parameters<PackManager['importPack']>) {
    return this.manager.importPack(...args);
  }

  listPacks(...args: Parameters<PackManager['listPacks']>) {
    return this.manager.listPacks(...args);
  }

  panes(...args: Parameters<PackManager['panes']>) {
    return this.manager.panes(...args);
  }

  reconcileDevelopmentPacks(...args: Parameters<PackManager['reconcileDevelopmentPacks']>) {
    return this.manager.reconcileDevelopmentPacks(...args);
  }

  removePack(...args: Parameters<PackManager['removePack']>) {
    return this.manager.removePack(...args);
  }

  reorder(...args: Parameters<PackManager['reorder']>) {
    return this.manager.reorder(...args);
  }

  runtimeState(...args: Parameters<PackManager['runtimeState']>) {
    return this.manager.runtimeState(...args);
  }

  savePack(...args: Parameters<PackManager['savePack']>) {
    return this.manager.savePack(...args);
  }

  selections(...args: Parameters<PackManager['selections']>) {
    return this.manager.selections(...args);
  }

  setEnabled(...args: Parameters<PackManager['setEnabled']>) {
    return this.manager.setEnabled(...args);
  }

  setSelectedSlot(...args: Parameters<PackManager['setSelectedSlot']>) {
    return this.manager.setSelectedSlot(...args);
  }

  snapshot(...args: Parameters<PackManager['snapshot']>) {
    return this.manager.snapshot(...args);
  }
}
