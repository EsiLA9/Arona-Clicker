import type { StorageAdapter } from '../persistence/storage-adapter';
import type { PackManagerSnapshot } from './pack-manager';
import { migrateLegacyStoryEntries } from '../authoring/story-entry-migration';
import type { PackWorkingCopy, WorkingCopyStore } from './working-copy';

function migrateSnapshot(snapshot: PackManagerSnapshot): boolean {
  let changed = false;
  for (const pack of snapshot.packs) changed = migrateLegacyStoryEntries(pack.datapack) || changed;
  return changed;
}

export interface PackSnapshotStore {
  load(): PackManagerSnapshot | null;
  save(snapshot: PackManagerSnapshot): void;
  clear(): void;
}

export interface AsyncPackSnapshotStore {
  load(): Promise<PackManagerSnapshot | null>;
  save(snapshot: PackManagerSnapshot): Promise<void>;
  clear(): Promise<void>;
}

/** 将包库快照序列化到任意 StorageAdapter；介质可替换为 IndexedDB。 */
export class JsonPackSnapshotStore implements PackSnapshotStore {
  constructor(
    private readonly storage: StorageAdapter,
    private readonly key = 'arona-clicker.pack-manager',
  ) {}

  load(): PackManagerSnapshot | null {
    const raw = this.storage.get(this.key);
    if (!raw) return null;
    let value: unknown;
    try { value = JSON.parse(raw); } catch { return null; }
    if (!isSnapshot(value)) return null;
    if (migrateSnapshot(value)) {
      const backupKey = `${this.key}_before_entry_activation`;
      if (this.storage.get(backupKey) === null) this.storage.set(backupKey, raw);
    }
    return value;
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
  const selectionValid = selectedSlots === undefined
    || (selectedSlots !== null
      && typeof selectedSlots === 'object'
      && !Array.isArray(selectedSlots)
      && Object.values(selectedSlots as Record<string, unknown>).every(slot => slot === 'fixed' || slot === 'editing' || slot === 'none'));
  return Array.isArray(snapshot.packs)
    && Array.isArray(snapshot.enabledIds)
    && Array.isArray(snapshot.order)
    && selectionValid;
}

/** IndexedDB 后端；异步生命周期由应用启动层负责，PackManager 本身保持同步纯逻辑。 */
export class IndexedDbPackSnapshotStore implements AsyncPackSnapshotStore, WorkingCopyStore {
  private readonly dbPromise: Promise<IDBDatabase>;

  constructor(
    private readonly dbName = 'arona-clicker',
    private readonly storeName = 'pack-snapshots',
    private readonly key = 'current',
    factory: IDBFactory | undefined = globalThis.indexedDB,
  ) {
    if (!factory) {
      this.dbPromise = Promise.reject(new Error('当前环境不支持 IndexedDB。'));
    } else {
      this.dbPromise = new Promise((resolve, reject) => {
        const request = factory.open(dbName, 1);
        request.onupgradeneeded = () => request.result.createObjectStore(storeName);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('IndexedDB 打开失败。'));
      });
    }
  }

  async load(): Promise<PackManagerSnapshot | null> {
    const raw = await this.request('readonly', objectStore => objectStore.get(this.key));
    if (typeof raw !== 'string') return null;
    let value: unknown;
    try { value = JSON.parse(raw); } catch { return null; }
    if (!isSnapshot(value)) return null;
    if (migrateSnapshot(value)) {
      const backupKey = `${this.key}_before_entry_activation`;
      const existing = await this.request('readonly', objectStore => objectStore.get(backupKey));
      if (existing === undefined) await this.request('readwrite', objectStore => objectStore.put(raw, backupKey));
    }
    return value;
  }

  async save(snapshot: PackManagerSnapshot): Promise<void> {
    await this.request('readwrite', objectStore => objectStore.put(JSON.stringify(snapshot), this.key));
  }

  async clear(): Promise<void> {
    await this.request('readwrite', objectStore => objectStore.delete(this.key));
  }

  async loadWorkingCopies(): Promise<readonly PackWorkingCopy[]> {
    return this.request('readonly', store => store.getAll(IDBKeyRange.bound('work:', 'work;')));
  }

  async saveWorkingCopy(copy: PackWorkingCopy, expectedRevision: number | null): Promise<void> {
    const db = await this.dbPromise;
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(this.storeName, 'readwrite');
      const store = transaction.objectStore(this.storeName);
      const key = 'work:' + copy.originalId;
      const read = store.get(key);
      let conflict = false;
      read.onsuccess = () => {
        const latest = read.result as PackWorkingCopy | undefined;
        if ((latest?.revision ?? null) !== expectedRevision || (latest && latest.recordId !== copy.recordId)) {
          conflict = true;
          transaction.abort();
        } else store.put(copy, key);
      };
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(conflict ? new Error('工作副本已在另一窗口更新，请重新打开并核对修改。')
        : transaction.error ?? new Error('工作文件保存失败。'));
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
