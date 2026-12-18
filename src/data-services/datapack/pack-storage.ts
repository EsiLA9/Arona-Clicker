import type { ContentId } from '../authoring/content-id';
import { authorLastRunnableRange, captureAuthorLastRunnable, readAuthorLastRunnable, recordAuthorLastRunnable,
  type AuthorLastRunnable } from './author-last-runnable';
import { AdoptionConflict, AdoptionStore, adoptionStores } from './adoption-store';
import { authorSwitchDraftKey, sameAuthorSwitchDraft, sealAuthorSwitchDraftRequest, type AuthorSwitchDraft,
  type AuthorSwitchDraftRequest, type AuthorSwitchDraftStamp } from './author-switch-draft';
import { decodeLeafAddress, verifyAuthorLeafDelta, type LeafAddress } from './author-leaf-replay';
import type { StorageAdapter } from '../persistence/storage-adapter';
import { packEditingMode, type PackManagerSnapshot, type StoredPack } from './pack-manager';
import { validateStoryEntryActivation } from '../validation/story-entry';
import type { PackWorkingCopy, WorkingCopyStore } from './working-copy';
import type { AuthorPackPreview } from './pack-authoring-source';
import { parsePackManifest } from './manifest';
import { normalizeArchivePath } from '../archive/archive-writer';
import { authorActionKey, authorBatchKey, AuthorStorageAbort, AuthorWriteConflict, freezeReceipt, sameAction, sameBatch, type ActionRef,
  type AuthorBatch, type AuthorSaveReceipt, type SavedStamp } from './author-save-contract';
import { authorPreviewRunRange, authorRecordRange, authorStores, commitAuthorFiles, nextRevision, prepareAuthorCommit,
  readAuthorPreviewRun, recordAuthorPreviewRun, requestResult, requireAuthorVersion, validateAuthorPaths,
  type AuthorDirectoryChange, type AuthorFile, type AuthorFileCommit, type AuthorPackRevision, type AuthorPackRoot,
  type AuthorPreviewRun, type AuthorRecoveryInput } from './pack-file-storage';

function decodeSnapshot(raw: unknown, validateContent = true): PackManagerSnapshot {
  try {
    const value: unknown = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (typeof raw !== 'string' || !isSnapshot(value)) throw new Error('包库快照结构不受支持');
    if (!validateContent) return value;
    for (const pack of [...value.packs, ...(value.lastApplied?.packs ?? [])]) {
      for (const [table, partition] of [['activeStories', 'active'], ['passiveStories', 'passive']] as const) {
        const rows = pack?.datapack?.[table];
        if (!Array.isArray(rows)) throw new Error(`${pack?.id ?? '数据包'}.${table} 应为数组`);
        for (const row of rows) validateStoryEntryActivation(row, partition);
      }
    }
    return value;
  } catch (error) {
    throw new Error(`包库原件已保留，请重新导入当前格式的数据包或重建包库：${error instanceof Error ? error.message : String(error)}`);
  }
}

export interface PackSnapshotStore {
  load(): PackManagerSnapshot | null;
  save(snapshot: PackManagerSnapshot): void;
  clear(): void;
}

export interface AsyncPackSnapshotStore {
  load(): Promise<(PackManagerSnapshot & { readonly directoryRevision?: number }) | null>;
  save(snapshot: PackManagerSnapshot, expectedDirectoryRevision: number): Promise<number | void>;
  clear(expectedDirectoryRevision: number): Promise<number | void>;
}

export type PackageDirectorySnapshot = PackManagerSnapshot & { readonly directoryRevision: number };

function readDirectoryRevision(snapshot: PackManagerSnapshot & { directoryRevision?: number } | null): number {
  const revision = snapshot?.directoryRevision === undefined ? 0 : snapshot.directoryRevision;
  if (!Number.isSafeInteger(revision) || revision < 0) throw new Error('包库目录修订无效。');
  return revision;
}

function packById(snapshot: PackManagerSnapshot | null): Map<string, StoredPack> {
  return new Map(snapshot?.packs.map(pack => [pack.id, pack]));
}

function sameFileOwner(previous: StoredPack, next: StoredPack): boolean {
  return (previous.packRecordId ?? previous.id) === (next.packRecordId ?? next.id)
    && packEditingMode(previous) === packEditingMode(next)
    && previous.authorFiles === next.authorFiles && previous.authorRecordEpoch === next.authorRecordEpoch
    && previous.sourceKind === next.sourceKind && previous.sourcePath === next.sourcePath
    && previous.sourcePackRecordId === next.sourcePackRecordId && previous.sourceDigest === next.sourceDigest;
}

function manifestKey(manifest: unknown): string {
  // The author revision owns file membership and order. The directory owns identity and metadata.
  const { definitions, order, ...identity } = parsePackManifest(manifest);
  return JSON.stringify(identity);
}

/** 将包库快照序列化到任意 StorageAdapter；介质可替换为 IndexedDB。 */
export class JsonPackSnapshotStore implements PackSnapshotStore {
  constructor(
    private readonly storage: StorageAdapter,
    private readonly key = 'arona-clicker.pack-manager',
  ) {}

  load(): PackManagerSnapshot | null {
    const raw = this.storage.get(this.key);
    return raw === null ? null : decodeSnapshot(raw);
  }

  save(snapshot: PackManagerSnapshot): void {
    this.storage.set(this.key, JSON.stringify(snapshot));
  }

  clear(): void {
    this.storage.remove(this.key);
  }
}

function isSnapshot(value: unknown): value is PackManagerSnapshot {
  if (!value || typeof value !== 'object') return false;
  const snapshot = value as Record<string, unknown>;
  const selectedSlots = snapshot.selectedSlots;
  const lastApplied = snapshot.lastApplied as Record<string, unknown> | null | undefined;
  const selectionValid = selectedSlots === undefined
    || (selectedSlots !== null
      && typeof selectedSlots === 'object'
      && !Array.isArray(selectedSlots)
      && Object.values(selectedSlots as Record<string, unknown>).every(slot => slot === 'fixed' || slot === 'editing' || slot === 'none'));
  const workingRevisions = lastApplied?.workingRevisions;
  const appliedValid = lastApplied === undefined || Boolean(lastApplied && Array.isArray(lastApplied.packs)
    && workingRevisions && typeof workingRevisions === 'object' && !Array.isArray(workingRevisions)
    && Object.values(workingRevisions).every(revision => Number.isSafeInteger(revision) && revision >= 0)
    && (lastApplied.lastSuccessfulRevisions === undefined || (lastApplied.lastSuccessfulRevisions
      && typeof lastApplied.lastSuccessfulRevisions === 'object' && !Array.isArray(lastApplied.lastSuccessfulRevisions)
      && Object.values(lastApplied.lastSuccessfulRevisions).every(revision => Number.isSafeInteger(revision) && revision >= 0))));
  return Array.isArray(snapshot.packs)
    && Array.isArray(snapshot.enabledIds)
    && Array.isArray(snapshot.order)
    && selectionValid && appliedValid;
}

/** IndexedDB 后端；异步生命周期由应用启动层负责，PackManager 本身保持同步纯逻辑。 */
export const PRODUCT_LIBRARY_DB = 'arona-clicker-engine';

export class IndexedDbPackSnapshotStore implements AsyncPackSnapshotStore, WorkingCopyStore {
  private readonly dbPromise: Promise<IDBDatabase>;

  /** A clean break for browser data; the historical database is never opened or upgraded by product startup. */
  static openGameLibrary(dbName = PRODUCT_LIBRARY_DB, factory = globalThis.indexedDB): IndexedDbPackSnapshotStore {
    return new IndexedDbPackSnapshotStore(dbName, undefined, undefined, factory, true, true);
  }

  openAdoption<Checkpoint>(): AdoptionStore<Checkpoint> {
    if (!this.adoptionEnabled) throw new Error('当前数据库没有正式采用空间。');
    return new AdoptionStore((stores, mode, work) => this.transaction(stores, mode, work), this.storeName, this.key);
  }

  get namespace(): string { return this.dbName; }

  get legacyAuthoringRetired(): boolean { return this.retireLegacyAuthoring; }

  constructor(
    private readonly dbName = 'arona-clicker',
    private readonly storeName = 'pack-snapshots',
    private readonly key = 'current',
    factory: IDBFactory | undefined = globalThis.indexedDB,
    private readonly retireLegacyAuthoring = false,
    private readonly adoptionEnabled = false,
  ) {
    if (!factory) {
      this.dbPromise = Promise.reject(new Error('当前环境不支持 IndexedDB。'));
    } else {
      this.dbPromise = new Promise((resolve, reject) => {
        const request = factory.open(dbName, adoptionEnabled ? 1 : retireLegacyAuthoring ? 7 : 6);
        let blocked = false;
        request.onupgradeneeded = () => {
          const db = request.result;
          if (blocked) {
            request.transaction!.abort();
            return;
          }
          if (!db.objectStoreNames.contains(storeName)) db.createObjectStore(storeName);
          for (const name of Object.values(authorStores)) {
            if (!db.objectStoreNames.contains(name)) db.createObjectStore(name);
          }
          if (adoptionEnabled) for (const name of Object.values(adoptionStores)) {
            if (!db.objectStoreNames.contains(name)) db.createObjectStore(name);
          }
          if (retireLegacyAuthoring && !adoptionEnabled) {
            request.transaction!.objectStore(storeName).delete(IDBKeyRange.bound('work:', 'work;', false, true));
          }
        };
        request.onblocked = () => {
          blocked = true;
          reject(new Error('包库升级被其他窗口占用，请关闭旧窗口后重开。'));
        };
        request.onsuccess = () => {
          const db = request.result;
          db.onversionchange = () => db.close();
          resolve(db);
        };
        request.onerror = () => reject(request.error ?? new Error('IndexedDB 打开失败。'));
      });
    }
  }

  async load(): Promise<PackageDirectorySnapshot | null> {
    const raw = await this.request('readonly', objectStore => objectStore.get(this.key));
    if (raw === undefined) return null;
    const snapshot = decodeSnapshot(raw);
    return { ...snapshot, directoryRevision: readDirectoryRevision(snapshot) };
  }

  async save(snapshot: PackManagerSnapshot, expectedDirectoryRevision: number, change?: AuthorDirectoryChange): Promise<number> {
    const directoryRevision = nextRevision(expectedDirectoryRevision);
    const serialized = JSON.stringify({ ...snapshot, directoryRevision });
    const next = decodeSnapshot(serialized, false);
    const target = change && packById(next).get(change.recordId);
    if (change?.kind === 'create' || change?.kind === 'update-manifest') {
      if (!target || (target.packRecordId ?? target.id) !== change.recordId) throw new Error('作者文件必须与目录中的包记录绑定。');
      const manifestChange = change.kind === 'create'
        ? change.firstCommit?.files.find(file => file.path === 'datapack.json')
        : change.commit.files.find(file => file.path === 'datapack.json');
      const entries = change.kind === 'create' && !manifestChange ? change.files : manifestChange?.file ? [manifestChange.file] : [];
      const manifest = entries.find(file => file.path === 'datapack.json' && file.kind === 'json');
      if (!manifest || manifestKey(JSON.parse(await manifest.bytes.text())) !== manifestKey(target.manifest)) {
        throw new Error('作者 manifest 与目录记录不一致。');
      }
      if (change.kind === 'create') {
        validateAuthorPaths(change.files.map(file => file.path));
        if (change.firstCommit) {
          this.validateCommit(change.firstCommit, Boolean(manifestChange));
          if (manifestChange) {
            const initial = change.files.find(file => file.path === 'datapack.json');
            const identity = initial && parsePackManifest(JSON.parse(await initial.bytes.text()));
            if (identity?.modName !== target.manifest.modName || identity.version !== target.manifest.version) {
              throw new Error('归档基线与当前清单的包身份不同。');
            }
          }
        }
      }
      else {
        this.validateCommit(change.commit, true);
        if (change.commit.files.length !== 1) throw new Error('元信息提交只能更新 manifest。');
      }
    }
    if (change?.kind === 'create' && change.firstCommit?.batch) {
      // Nothing before the first author root can supply a cross-session continuity proof.
      change = { ...change, firstCommit: await prepareAuthorCommit({ ...change.firstCommit, authoredLeaves: undefined }) };
    }
    const stores = change ? [this.storeName, ...Object.values(authorStores)] : [this.storeName, authorStores.pack];
    return this.transaction(stores, 'readwrite', async tx => {
      const directory = tx.objectStore(this.storeName);
      const raw = await requestResult(directory.get(this.key));
      const previous = raw === undefined ? null : decodeSnapshot(raw, false);
      if (readDirectoryRevision(previous) !== expectedDirectoryRevision) {
        throw new Error('包库目录已在另一窗口更新，请重新打开后重试。');
      }
      const oldPacks = packById(previous);
      const newPacks = packById(next);
      const roots = tx.objectStore(authorStores.pack);
      for (const recordId of await requestResult(roots.getAllKeys())) {
        if (recordId === change?.recordId) continue;
        const oldPack = oldPacks.get(String(recordId));
        const newPack = newPacks.get(String(recordId));
        if (!oldPack || !newPack || !sameFileOwner(oldPack, newPack) || manifestKey(oldPack.manifest) !== manifestKey(newPack.manifest)
          || oldPack.contentDigest !== newPack.contentDigest) {
          throw new Error(`包记录与作者文件必须一起更新：${String(recordId)}`);
        }
      }
      if (change?.kind === 'update-manifest') {
        const oldPack = oldPacks.get(change.recordId);
        if (!oldPack || !target || !sameFileOwner(oldPack, target)) throw new Error('作者文件所属包记录已变化。');
      }
      if (change) await this.writeAuthorDirectoryChange(tx, change, target);
      directory.put(serialized, this.key);
      return directoryRevision;
    });
  }

  clear(expectedDirectoryRevision: number): Promise<number> {
    // Keep the revision after clearing so a previously valid writer cannot publish again.
    return this.save({ packs: [], enabledIds: [], order: [] }, expectedDirectoryRevision);
  }

  async close(): Promise<void> {
    (await this.dbPromise).close();
  }

  private async writeAuthorDirectoryChange(tx: IDBTransaction, change: AuthorDirectoryChange, target: StoredPack | undefined): Promise<void> {
    const packs = tx.objectStore(authorStores.pack);
    if (change.kind === 'create') {
      if (change.mode !== (packEditingMode(target!) === 'editing' ? 'editing' : 'source')) {
        throw new Error('包记录和作者文件的编辑权限不一致。');
      }
      if (change.mode === 'editing') {
        const prior: PackWorkingCopy | undefined = await requestResult(tx.objectStore(this.storeName)
          .get('work:' + (target!.sourcePackRecordId ?? target!.id)));
        if (prior?.recordId === change.recordId) throw new Error('该包仍有旧工作副本，不能同时建立作者文件。');
      }
      const recordEpoch = change.recordEpoch ?? crypto.randomUUID();
      if (target?.authorRecordEpoch !== undefined && target.authorRecordEpoch !== recordEpoch) {
        throw new Error('作者文件记录身份必须与包目录一起建立。');
      }
      const root: AuthorPackRoot = { recordId: change.recordId, recordEpoch, mode: change.mode, head: 0, baseline: 0, auxiliaryVersion: 0,
        source: { ...change.source, archiveAvailable: change.archive !== undefined } };
      const entries = new Map(change.files.map(file => [file.path, file]));
      const revision: AuthorPackRevision = { recordId: root.recordId, revision: 0, parentRevision: null,
        files: [...entries.keys()].sort().map(path => ({ path, fileRevision: 0 })), changedPaths: [...entries.keys()].sort() };
      packs.add(root, root.recordId);
      tx.objectStore(authorStores.revision).add(revision, [root.recordId, 0]);
      for (const file of entries.values()) tx.objectStore(authorStores.file).add(file, [root.recordId, file.path, 0]);
      if (change.archive) tx.objectStore(authorStores.archive).add(change.archive, root.recordId);
      if (change.firstCommit) await commitAuthorFiles(tx, root.recordId, { ...change.firstCommit,
        expected: { ...change.firstCommit.expected, recordEpoch } });
    } else if (change.kind === 'update-manifest') {
      if (packEditingMode(target!) !== 'editing') throw new Error('只有编辑态包可以修改作者 manifest。');
      await commitAuthorFiles(tx, change.recordId, change.commit);
    } else {
      if (target) throw new Error('删除作者文件时必须同时移除目录记录。');
      const root = requireAuthorVersion(await requestResult(packs.get(change.recordId)), change.expected);
      packs.delete(change.recordId);
      tx.objectStore(authorStores.receipt).delete(authorPreviewRunRange(change.recordId, root.recordEpoch));
      tx.objectStore(authorStores.receipt).delete(authorLastRunnableRange(change.recordId, root.recordEpoch));
      tx.objectStore(authorStores.archive).delete(change.recordId);
      const range = authorRecordRange(change.recordId);
      for (const store of [authorStores.revision, authorStores.file, authorStores.recovery]) tx.objectStore(store).delete(range);
    }
  }

  readAuthorWorkStates(recordIds: readonly string[]) {
    return this.transaction([authorStores.pack, authorStores.revision, authorStores.recovery], 'readonly', async tx =>
      new Map(await Promise.all(recordIds.map(async recordId => {
        const [root, pendingInputCount] = await Promise.all([
          requestResult<AuthorPackRoot | undefined>(tx.objectStore(authorStores.pack).get(recordId)),
          requestResult<number>(tx.objectStore(authorStores.recovery).count(authorRecordRange(recordId))),
        ]);
        if (!root?.recordEpoch) throw new AuthorWriteConflict('record-replaced', `作者文件记录不存在或身份格式已退出：${recordId}`);
        const revision = await requestResult<AuthorPackRevision | undefined>(tx.objectStore(authorStores.revision).get([recordId, root.head]));
        if (!revision) throw new Error(`作者修订清单不存在：${recordId}`);
        const savedStamp: SavedStamp = { recordId, recordEpoch: root.recordEpoch, head: root.head,
          auxiliaryVersion: root.auxiliaryVersion, files: revision.files };
        return [recordId, { root, pendingInputCount, savedStamp }] as const;
      }))));
  }

  readAuthorPack(recordId: string): Promise<AuthorPackRoot | undefined> {
    return this.transaction([authorStores.pack], 'readonly', tx => requestResult(tx.objectStore(authorStores.pack).get(recordId)));
  }

  readAuthorRevision(recordId: string, revision: number): Promise<AuthorPackRevision | undefined> {
    return this.transaction([authorStores.revision], 'readonly',
      tx => requestResult(tx.objectStore(authorStores.revision).get([recordId, revision])));
  }

  authorPathContinues(recordId: string, path: string, from: number, through?: number): Promise<boolean> {
    return this.transaction([authorStores.pack, authorStores.revision], 'readonly', async tx => {
      const root = await requestResult<AuthorPackRoot | undefined>(tx.objectStore(authorStores.pack).get(recordId));
      if (!root) return false;
      const end = through ?? root.head;
      if (from < 0 || from > end || end > root.head) return false;
      const revisions = tx.objectStore(authorStores.revision);
      let revision = end;
      while (revision >= from) {
        const manifest = await requestResult<AuthorPackRevision | undefined>(revisions.get([recordId, revision]));
        const file = manifest?.files.find(entry => entry.path === path);
        if (!file || file.fileRevision > revision) return false;
        if (file.fileRevision <= from) return true;
        // Unrelated commits keep the file's version. Check the revision immediately before each write.
        revision = file.fileRevision - 1;
      }
      return false;
    });
  }

  readAuthorFile(recordId: string, path: string, fileRevision: number): Promise<AuthorFile | undefined> {
    return this.transaction([authorStores.file], 'readonly',
      tx => requestResult(tx.objectStore(authorStores.file).get([recordId, normalizeArchivePath(path), fileRevision])));
  }

  readAuthorFileAt(recordId: string, path: string, revision: number, recordEpoch: string, fileRevision?: number): Promise<AuthorFile | undefined> {
    const normalized = normalizeArchivePath(path);
    return this.transaction([authorStores.pack, authorStores.revision, authorStores.file], 'readonly', async tx => {
      const root = await requestResult<AuthorPackRoot | undefined>(tx.objectStore(authorStores.pack).get(recordId));
      if (!root || root.recordEpoch !== recordEpoch) throw new AuthorWriteConflict('record-replaced', '作者文件记录已变化。');
      const manifest = await requestResult<AuthorPackRevision | undefined>(tx.objectStore(authorStores.revision).get([recordId, revision]));
      const file = manifest?.files.find(row => row.path === normalized);
      if (fileRevision !== undefined && file?.fileRevision !== fileRevision) {
        throw new Error('采用记录与作者文件版本不符。');
      }
      return file && requestResult<AuthorFile | undefined>(tx.objectStore(authorStores.file).get([recordId, normalized, file.fileRevision]));
    });
  }

  readAuthorPreviewRun(recordId: string, path: string): Promise<AuthorPreviewRun | undefined> {
    const normalized = normalizeArchivePath(path);
    return this.transaction([authorStores.pack, authorStores.revision, authorStores.file, authorStores.receipt], 'readonly',
      tx => readAuthorPreviewRun(tx, recordId, normalized));
  }

  recordAuthorPreviewRun(run: AuthorPreviewRun, isCurrent: () => boolean): Promise<boolean> {
    const { recordId, recordEpoch, revision, fileRevision } = run;
    const path = normalizeArchivePath(run.path);
    return this.transaction([authorStores.pack, authorStores.revision, authorStores.file, authorStores.receipt], 'readwrite',
      tx => recordAuthorPreviewRun(tx, { recordId, recordEpoch, path, revision, fileRevision }, isCurrent));
  }

  readAuthorLastRunnable(recordId: string, key: ContentId): Promise<AuthorLastRunnable | undefined> {
    const requested = { ...key };
    return this.transaction([authorStores.pack, authorStores.receipt], 'readonly',
      tx => readAuthorLastRunnable(tx, recordId, requested));
  }

  recordAuthorLastRunnable(rows: readonly AuthorLastRunnable[], isCurrent: () => boolean): Promise<boolean> {
    const frozen = captureAuthorLastRunnable(rows);
    return this.transaction([authorStores.pack, authorStores.receipt], 'readwrite',
      tx => recordAuthorLastRunnable(tx, frozen, isCurrent));
  }

  readAuthorRecovery(recordId: string): Promise<AuthorRecoveryInput[]> {
    return this.transaction([authorStores.recovery], 'readonly',
      tx => requestResult(tx.objectStore(authorStores.recovery).getAll(authorRecordRange(recordId))));
  }

  readAuthorFilesAt(recordId: string, revision: number): Promise<AuthorPackPreview['files']> {
    return this.transaction([authorStores.revision, authorStores.file], 'readonly', tx => this.filesAtRevision(tx, recordId, revision));
  }

  private async filesAtRevision(tx: IDBTransaction, recordId: string, revision: number): Promise<AuthorPackPreview['files']> {
    const manifest = await requestResult<AuthorPackRevision>(tx.objectStore(authorStores.revision).get([recordId, revision]));
    if (!manifest) throw new Error(`作者文件清单不存在：${recordId} r${revision}`);
    const files = tx.objectStore(authorStores.file);
    return Promise.all(manifest.files.map(async ({ path, fileRevision }) => {
      const file = await requestResult<AuthorFile>(files.get([recordId, path, fileRevision]));
      if (!file) throw new Error(`作者文件不存在：${recordId} ${path} r${fileRevision}`);
      return { ...file, fileRevision };
    }));
  }

  pinAuthorFiles(recordIds: readonly string[], includeBaseline = false): Promise<Map<string, AuthorPackPreview>> {
    return this.transaction([authorStores.pack, authorStores.revision, authorStores.file, authorStores.recovery], 'readonly', async tx => {
      const packs = tx.objectStore(authorStores.pack);
      const recovery = tx.objectStore(authorStores.recovery);
      const snapshots = await Promise.all(recordIds.map(async (recordId): Promise<AuthorPackPreview> => {
        const root = await requestResult<AuthorPackRoot>(packs.get(recordId));
        if (!root?.recordEpoch) throw new AuthorWriteConflict('record-replaced', `作者文件记录不存在或身份格式已退出：${recordId}`);
        const [pinned, pending, baseline] = await Promise.all([
          this.filesAtRevision(tx, recordId, root.head),
          requestResult<AuthorRecoveryInput[]>(recovery.getAll(authorRecordRange(recordId))),
          includeBaseline && root.baseline !== root.head ? this.filesAtRevision(tx, recordId, root.baseline) : undefined,
        ]);
        return { recordId, root, files: pinned, recovery: pending, source: root.source,
          ...(includeBaseline && { baselineFiles: baseline || pinned }) };
      }));
      return new Map(snapshots.map(snapshot => [snapshot.recordId, snapshot]));
    });
  }

  /** One conservative replay window: no opaque touch to a target file, no scope/recovery/owner change. */
  readAuthorLeafReplay(before: SavedStamp, leaves: readonly string[]): Promise<AuthorPackPreview | undefined> {
    if (!leaves.length) return Promise.resolve(undefined);
    const targets = new Set(leaves.map(token => decodeLeafAddress(token)[0]));
    const protectedLeaves = new Set(leaves);
    return this.transaction([authorStores.pack, authorStores.revision, authorStores.recovery, authorStores.file],
      'readonly', async tx => {
        const { recordId } = before;
        const root = await requestResult<AuthorPackRoot | undefined>(tx.objectStore(authorStores.pack).get(recordId));
        if (!root || root.mode !== 'editing' || root.recordEpoch !== before.recordEpoch
          || root.auxiliaryVersion !== before.auxiliaryVersion || root.head <= before.head || root.head - before.head > 32) return;
        const manifest = tx.objectStore(authorStores.revision);
        for (let current = root.head; current > before.head; current--) {
          const row = await requestResult<AuthorPackRevision | undefined>(manifest.get([recordId, current]));
          if (!row || row.parentRevision !== current - 1 || row.changedPaths.includes('datapack.json')) return;
          const overlaps = row.changedPaths.filter(path => targets.has(path));
          if (!overlaps.length) continue;
          const evident = new Set((row.authoredLeaves ?? []).map(token => decodeLeafAddress(token)[0]));
          if (overlaps.some(path => !evident.has(path)) || row.authoredLeaves?.some(token => protectedLeaves.has(token))) return;
        }
        const [files, baselineFiles, recovery] = await Promise.all([
          this.filesAtRevision(tx, recordId, root.head), this.filesAtRevision(tx, recordId, root.baseline),
          requestResult<AuthorRecoveryInput[]>(tx.objectStore(authorStores.recovery).getAll(authorRecordRange(recordId))),
        ]);
        return { recordId, root, source: root.source, files, baselineFiles, recovery };
      });
  }

  async protectAuthorSwitchDraft(input: AuthorSwitchDraftRequest): Promise<AuthorSwitchDraftStamp> {
    const { request, digest } = await sealAuthorSwitchDraftRequest(input);
    const { recordId, recordEpoch, sessionId, revision } = request.work;
    const saved = new Map(request.base.files.map(file => [file.path, file.fileRevision]));
    if (saved.size !== request.baseFiles.length || request.baseFiles.some(file => saved.get(file.path) !== file.fileRevision)) {
      throw new Error('切换草稿没有完整的不可变底本。');
    }
    validateAuthorPaths(request.baseFiles.map(file => file.path));
    if (new Set(request.files.map(file => file.path)).size !== request.files.length) throw new Error('切换草稿包含重复路径。');
    const resulting = new Set(saved.keys());
    for (const change of request.files) {
      if (change.expectedFileRevision !== (saved.get(change.path) ?? null)
        || (change.file ? change.file.path !== change.path : !saved.has(change.path))) {
        throw new Error(`切换草稿的底本路径已变化：${change.path}`);
      }
      if (change.file) resulting.add(change.path);
      else resulting.delete(change.path);
    }
    validateAuthorPaths(resulting);
    return this.transaction([authorStores.pack, authorStores.revision, authorStores.switchDraft], 'readwrite', async tx => {
      const root = await requestResult<AuthorPackRoot | undefined>(tx.objectStore(authorStores.pack).get(recordId));
      if (!root || root.mode !== 'editing' || root.recordEpoch !== recordEpoch) {
        throw new AuthorWriteConflict('record-replaced', '切换草稿所属的作者记录已重建。');
      }
      const manifest = await requestResult<AuthorPackRevision | undefined>(
        tx.objectStore(authorStores.revision).get([recordId, request.base.head]));
      if (!manifest || manifest.files.length !== saved.size || manifest.files.some(file => saved.get(file.path) !== file.fileRevision)) {
        throw new Error('不能核对用于封存切换草稿的历史清单。');
      }
      const drafts = tx.objectStore(authorStores.switchDraft);
      const key = authorSwitchDraftKey({ recordId, recordEpoch, sessionId });
      const current = await requestResult<AuthorSwitchDraft | undefined>(drafts.get(key));
      if (current && (current.stamp.revision > revision
        || (current.stamp.inputGeneration ?? -1) > (request.unfinished?.generation ?? -1))) {
        throw new Error('已经存在更新的切换草稿，旧请求不能覆盖。');
      }
      if (current?.stamp.digest === digest) return Object.freeze(current.stamp);
      const stamp = Object.freeze({ ...request.work, draftRevision: nextRevision(current?.stamp.draftRevision ?? 0),
        inputGeneration: request.unfinished?.generation, digest });
      const capsule: AuthorSwitchDraft = { ...request, stamp, createdAt: Date.now() };
      drafts.put(capsule, key);
      return stamp;
    });
  }

  listAuthorSwitchDrafts(recordId?: string): Promise<readonly AuthorSwitchDraft[]> {
    return this.transaction([authorStores.switchDraft], 'readonly', tx =>
      requestResult(tx.objectStore(authorStores.switchDraft).getAll(recordId ? authorRecordRange(recordId) : undefined)));
  }

  discardAuthorSwitchDraft(stamp: AuthorSwitchDraftStamp): Promise<boolean> {
    return this.transaction([authorStores.switchDraft], 'readwrite', async tx => {
      const drafts = tx.objectStore(authorStores.switchDraft);
      const key = authorSwitchDraftKey(stamp);
      const found = await requestResult<AuthorSwitchDraft | undefined>(drafts.get(key));
      if (!found || !sameAuthorSwitchDraft(stamp, found.stamp)) return false;
      drafts.delete(key);
      return true;
    });
  }

  readAuthorArchive(recordId: string): Promise<Blob | undefined> {
    return this.transaction([authorStores.archive], 'readonly', tx => requestResult(tx.objectStore(authorStores.archive).get(recordId)));
  }

  async commitAuthorFiles(recordId: string, commit: AuthorFileCommit): Promise<AuthorPackRoot> {
    if (commit.batch) throw new Error('带动作身份的保存必须读取本次提交回执。');
    return this.writeAuthorFiles(recordId, commit, (_tx, root) => Promise.resolve(root!));
  }

  async commitAuthorAction(recordId: string, commit: AuthorFileCommit & { batch: AuthorBatch }): Promise<AuthorSaveReceipt> {
    return this.writeAuthorFiles(recordId, commit, async tx => {
      const receipt = await requestResult<AuthorSaveReceipt>(tx.objectStore(authorStores.receipt).get(authorBatchKey(commit.batch)));
      return freezeReceipt(receipt);
    });
  }

  async readAuthorBatch(batch: Pick<AuthorBatch, 'recordId' | 'recordEpoch' | 'batchId'>): Promise<AuthorSaveReceipt | undefined> {
    const receipt = await this.transaction([authorStores.receipt], 'readonly', tx =>
      requestResult<AuthorSaveReceipt | undefined>(tx.objectStore(authorStores.receipt).get(authorBatchKey(batch))));
    return receipt && freezeReceipt(receipt);
  }

  async readAuthorAction(action: ActionRef): Promise<AuthorSaveReceipt | undefined> {
    const receipt = await this.transaction([authorStores.receipt], 'readonly', async tx => {
      const receipts = tx.objectStore(authorStores.receipt);
      const key = await requestResult<IDBValidKey | undefined>(receipts.get(authorActionKey(action)));
      return key && requestResult<AuthorSaveReceipt | undefined>(receipts.get(key));
    });
    return receipt && receipt.actions.some(row => sameAction(row, action)) ? freezeReceipt(receipt) : undefined;
  }

  private async writeAuthorFiles<T>(recordId: string, incoming: AuthorFileCommit,
    readResult: (tx: IDBTransaction, root?: AuthorPackRoot) => Promise<T>): Promise<T> {
    const commit = await prepareAuthorCommit(incoming);
    const edit = commit.files.find(change => change.path === 'datapack.json');
    if (edit) {
      const old = edit.expectedFileRevision === null ? undefined : await this.readAuthorFile(recordId, edit.path, edit.expectedFileRevision);
      const next = edit.file?.kind === 'json' && JSON.parse(await edit.file.bytes.text());
      if (!old || next?.formatVersion !== 2 || manifestKey(JSON.parse(await old.bytes.text())) !== manifestKey(next)) {
        throw new Error('manifest 身份与元信息必须与包目录一起提交。');
      }
    }
    if (commit.authoredLeaves?.length) {
      const byPath = new Map<string, LeafAddress[]>();
      for (const token of commit.authoredLeaves) {
        const address = decodeLeafAddress(token);
        byPath.set(address[0], [...(byPath.get(address[0]) ?? []), address]);
      }
      if (commit.recovery?.length || byPath.size !== commit.files.length
        || commit.files.some(change => !byPath.has(change.path) || !change.file || change.expectedFileRevision === null)) {
        throw new Error('不能将结构、清单或恢复修改伪装为字段修改。');
      }
      await Promise.all(commit.files.map(async change => {
        const old = await this.readAuthorFile(recordId, change.path, change.expectedFileRevision!);
        if (!old) throw new AuthorWriteConflict('file-moved', `作者文件版本冲突：${change.path}`, change.path);
        verifyAuthorLeafDelta(await old.bytes.text(), await change.file!.bytes.text(), byPath.get(change.path)!);
      }));
    }
    this.validateCommit(commit, !!edit);
    const stores: string[] = [authorStores.pack, authorStores.revision, authorStores.file, authorStores.recovery];
    if (commit.batch) stores.push(authorStores.receipt);
    return this.transaction(stores, 'readwrite', async tx => {
      if (commit.batch) {
        const existing = await requestResult<AuthorSaveReceipt | undefined>(
          tx.objectStore(authorStores.receipt).get(authorBatchKey(commit.batch)));
        if (existing) {
          if (!sameBatch(commit.batch, existing) || commit.requestDigest !== existing.requestDigest) {
            throw new Error('同一作者保存批次不能用于不同的材料。');
          }
          return readResult(tx);
        }
      }
      const root = await commitAuthorFiles(tx, recordId, commit);
      return readResult(tx, root);
    });
  }

  private validateCommit(commit: AuthorFileCommit, manifestUpdate = false): void {
    const paths = commit.files.map(change => change.path);
    for (const change of commit.files) {
      normalizeArchivePath(change.path);
      if (change.file && change.file.path !== change.path) throw new Error(`作者文件地址不一致：${change.path}`);
    }
    if (new Set(paths).size !== paths.length) throw new Error('同一次提交的作者文件路径不能重复。');
    if (paths.includes('datapack.json') && !manifestUpdate) throw new Error('manifest 必须与包目录一起提交。');
  }

  private async transaction<T>(stores: string[], mode: IDBTransactionMode, work: (tx: IDBTransaction) => Promise<T>): Promise<T> {
    const db = await this.dbPromise;
    const tx = db.transaction(stores, mode);
    const done = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB 事务中止。'));
    });
    try {
      // work may await IndexedDB requests only. Archive reads and JSON preparation precede the transaction.
      const [result] = await Promise.all([work(tx), done]);
      return result;
    } catch (error) {
      try { tx.abort(); } catch { /* The storage engine already ended the transaction. */ }
      const aborted = await done.then(() => false, () => true);
      // An intentional CAS rejection knows whether the game authority moved;
      // keep that proof even though the IndexedDB transaction is then aborted.
      if (aborted && !(error instanceof AuthorWriteConflict) && !(error instanceof AdoptionConflict)) {
        throw new AuthorStorageAbort(error);
      }
      throw error;
    }
  }

  async loadWorkingCopies(): Promise<readonly PackWorkingCopy[]> {
    if (this.retireLegacyAuthoring) return [];
    return this.request('readonly', store => store.getAll(IDBKeyRange.bound('work:', 'work;')));
  }

  async saveWorkingCopy(copy: PackWorkingCopy, expectedRevision: number | null): Promise<void> {
    if (this.retireLegacyAuthoring) throw new Error('旧工作副本写入入口已退出。');
    await this.transaction([this.storeName, authorStores.pack], 'readwrite', async transaction => {
      const store = transaction.objectStore(this.storeName);
      const key = 'work:' + copy.originalId;
      const root = await requestResult(transaction.objectStore(authorStores.pack).get(copy.recordId));
      if (root) throw new Error('该包已拥有作者文件，不能再写入旧工作副本。');
      const latest: PackWorkingCopy | undefined = await requestResult(store.get(key));
      if ((latest?.revision ?? null) !== expectedRevision || (latest && latest.recordId !== copy.recordId)) {
        throw new Error('工作副本已在另一窗口更新，请重新打开并核对修改。');
      }
      store.put(copy, key);
    });
  }

  private async request<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await this.dbPromise;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(this.storeName, mode);
      const request = operation(transaction.objectStore(this.storeName));
      transaction.oncomplete = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('IndexedDB 操作失败。'));
      transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB 事务失败。'));
      transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB 事务中止。'));
    });
  }
}
