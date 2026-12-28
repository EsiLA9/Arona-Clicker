import { isContentType, type ContentId } from '../authoring/content-id';
import type { AuthorLastRunnable } from './author-last-runnable';
import type { AdoptReceipt } from './adoption-store';
import { attestAuthorPin } from './author-source-proof';
import type { AuthorSwitchDraftRequest, AuthorSwitchDraftStamp } from './author-switch-draft';
import { scopeCommit } from './manifest-scope';
import { PackManager, packEditingMode, storedPackContentDigest, type AppliedPackSnapshot, type PackConfigurationDraft, type PackManagerSnapshot, type StoredPack } from './pack-manager';
import type { AuthorFileStore, AsyncPackSnapshotStore, PackSnapshotStore } from './pack-storage-contract';
import type { AuthorDirectoryChange, AuthorFile, AuthorFileCommit, AuthorPackRoot } from './pack-file-storage';
import { forkAuthorFiles, generateAuthorFiles, prepareRuntimeImport, type PreparedPackImport, type ReadGeneratedPicture } from './pack-authoring-source';
import type { AuthorPackPreview } from './author-pack-preview';
import { archiveAuthorRevision, type PreparedEditableArchive } from './pack-editable-archive';
import { AuthorWriteConflict, type AuthorBatch, type AuthorSaveReceipt, type SavedStamp } from './author-save-contract';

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
  private readonly developmentSources = new Map<string, () => Promise<AuthorFile[]>>();
  private lastApplied?: AppliedPackSnapshot;
  private readonly pendingMetadata = new Set<string>();
  private readonly generatedOwners = new WeakMap<AuthorPackPreview, StoredPack>();
  private readGeneratedPicture?:ReadGeneratedPicture;
  setGeneratedPictureReader(reader:ReadGeneratedPicture|undefined):void{this.readGeneratedPicture=reader;}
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

  private async saveDirectory(snapshot: PackManagerSnapshot, change?: AuthorDirectoryChange): Promise<void> {
    if (change) {
      this.directoryRevision = await this.authorStore().save(snapshot, this.directoryRevision, change);
    } else if (this.asyncStore) {
      const next = await this.asyncStore.save(snapshot, this.directoryRevision);
      if (next !== undefined) this.directoryRevision = next;
    } else {
      this.options.store?.save(snapshot);
    }
  }

  get hasAuthorFileStorage(): boolean { return this.asyncStore?.authorFiles !== undefined; }

  private authorStore(): AuthorFileStore {
    if (!this.asyncStore?.authorFiles) throw new Error('浏览器作者文件存储不可用。');
    return this.asyncStore.authorFiles;
  }

  private async publishFiles(pack: StoredPack, change: Extract<AuthorDirectoryChange, { kind: 'create' }>): Promise<StoredPack> {
    const current = this.manager.snapshot();
    const recordEpoch = change.recordEpoch ?? crypto.randomUUID();
    const record = { ...pack, contentDigest: pack.contentDigest ?? storedPackContentDigest(pack),
      authorFiles: true as const, authorRecordEpoch: recordEpoch };
    const existing = this.manager.getPack(record.id);
    const packs = existing ? current.packs.map(item => item === existing ? record : item) : [...current.packs, record];
    const order = existing ? current.order : [...current.order, record.id];
    await this.saveDirectory({ ...current, packs, order, lastApplied: this.lastApplied }, { ...change, recordEpoch });
    // Publish only the affected record. Other synchronous catalog mutations still belong to the live manager.
    this.manager.savePack(record);
    this.changed();
    return this.manager.getPack(record.id)!;
  }

  importZipSource(prepared: PreparedPackImport, releaseFrom?: string): Promise<StoredPack> {
    return this.enqueue(async () => {
      const { manifest, datapack, images } = prepared.parsed;
      const releaseOwner = releaseFrom && this.manager.getPack(releaseFrom);
      if (releaseFrom && (!releaseOwner || packEditingMode(releaseOwner) !== 'editing' || !releaseOwner.authorFiles
        || releaseOwner.manifest.modName !== manifest.modName || releaseOwner.manifest.version !== manifest.version)) {
        throw new Error('发行副本没有可确认的本地作者来源。');
      }
      const id = `${manifest.modName}@${manifest.version}`;
      const stage = new PackManager(this.manager.snapshot());
      const decision = stage.importFixed({ id, packRecordId: id, manifest, datapack, images,
        sourceKind: 'zip', importedAt: Date.now(), editingMode: 'normal' });
      const store = this.authorStore();
      const conflict = this.manager.panes().find(pane => pane.identity.modId === manifest.modName
        && pane.identity.versionId === manifest.version)?.fixedSlot;
      if (conflict && conflict.id !== id) throw new Error(`数据包 ${id} 的普通态槽位已被占用。`);
      const root = await store.readAuthorPack(decision.packRecordId);
      const pack = stage.getPack(decision.packRecordId)!;
      if (root) {
        const current = this.manager.getPack(pack.id);
        if (!current?.authorFiles) throw new Error('包库目录已在另一窗口更新，请重新打开后重试。');
        const archive = await store.readAuthorArchive(pack.id);
        const newBytes = new Uint8Array(await prepared.archive.arrayBuffer());
        const currentBytes = archive && new Uint8Array(await archive.arrayBuffer());
        if (currentBytes?.length !== newBytes.length || !currentBytes.every((byte, index) => byte === newBytes[index])) {
          throw new Error(`数据包 ${id} 的 ZIP 已存在，来源字节不同。`);
        }
        return current;
      }
      return this.publishFiles(releaseFrom ? { ...pack, localCopy: 'release' } : pack, { kind: 'create', recordId: pack.id, mode: 'source',
        source: releaseFrom ? { kind: 'released-archive', originalRecordId: releaseFrom } : { kind: 'imported-archive' }, files: prepared.files, archive: prepared.archive });
    });
  }

  createFileEditingPack(sourceId: string, versionId?: string): Promise<{ kind: 'created' | 'existing'; pack: StoredPack }> {
    return this.enqueue(async () => {
      const stage = new PackManager(this.manager.snapshot());
      const source = this.manager.getPack(sourceId);
      if (!source || packEditingMode(source) === 'editing' && !source.authorFiles) throw new Error('编辑态源包须先保存到作者文件。');
      const version = versionId?.trim() ?? source.manifest.version;
      if (!version || /\s/.test(version) || (versionId !== undefined && version === source.manifest.version)) {
        throw new Error('新版本不能为空、不能含空白字符，并须与源版本不同。');
      }
      const result = stage.cloneAsEditing(sourceId, { modId: source.manifest.modName, versionId: version }, `editing:${crypto.randomUUID()}`);
      if (result.kind === 'existing') return result;
      const material = await this.readAuthorMaterial(source);
      const files=await forkAuthorFiles(material.files,result.pack);
      const generated=material.kind==='generated' ? (await prepareRuntimeImport(new Blob(),files)).parsed : undefined;
      const pack = await this.publishFiles({ ...result.pack, ...generated, contentDigest: undefined }, {
        kind: 'create', recordId: result.pack.id, mode: 'editing',
        source: { kind: material.kind === 'original' ? 'copied' : 'generated-from-record',
          originalRecordId: sourceId, sourceRevision: material.revision, predecessor: authorPredecessor(source.manifest) },
        files,
      });
      return { kind: 'created', pack };
    });
  }

  createEmptyFileEditing(identity: Parameters<PackManager['createEmptyEditing']>[0]): Promise<StoredPack> {
    return this.enqueue(async () => {
      const stage = new PackManager(this.manager.snapshot());
      const { pack } = stage.createEmptyEditing(identity, `editing:${crypto.randomUUID()}`);
      const record = { ...pack, manifest: { ...pack.manifest, formatVersion: 2 as const, definitions: [], order: {} } };
      return this.publishFiles(record, { kind: 'create', recordId: pack.id, mode: 'editing',
        source: { kind: 'generated-from-record' }, files: [{ path: 'datapack.json', kind: 'json', bytes: new Blob([JSON.stringify(record.manifest, null, 2)]) }] });
    });
  }

  importEditableArchive(archive: PreparedEditableArchive, version: string): Promise<StoredPack> {
    return this.enqueue(async () => {
      if (!version || /\s/.test(version)) throw new Error('目标版本不能为空或包含空白字符。');
      const stage = new PackManager(this.manager.snapshot());
      const { pack } = stage.createEmptyEditing({ modId: archive.manifest.modName, versionId: version }, `editing:${crypto.randomUUID()}`);
      const manifest = { ...archive.manifest, version };
      const record = { ...pack, localCopy: undefined, archiveExportedAt: archive.archiveExportedAt, manifest, datapack: { ...pack.datapack, name: manifest.name }, contentDigest: undefined };
      const [baseline, current] = await Promise.all([
        forkAuthorFiles(archive.baseline, { manifest: { ...archive.baselineManifest, version } }),
        forkAuthorFiles(archive.files, { manifest }),
      ]);
      const originals = new Map(baseline.map(file => [file.path, file]));
      const files: AuthorFileCommit['files'][number][] = [];
      for (const file of current) {
        const previous = originals.get(file.path);
        originals.delete(file.path);
        const bytes = new Uint8Array(await file.bytes.arrayBuffer());
        const old = previous && new Uint8Array(await previous.bytes.arrayBuffer());
        if (!old || old.length !== bytes.length || !old.every((byte, index) => byte === bytes[index])) {
          files.push({ path: file.path, expectedFileRevision: previous ? 0 : null, file });
        }
      }
      for (const path of originals.keys()) files.push({ path, expectedFileRevision: 0, file: null });
      const changed = new Set(files.map(file => file.path));
      const recovery = archive.recovery.map(input => ({ kind: 'set' as const, input: { ...input,
        baseRevision: Number(files.length > 0), baseFileRevision: Number(changed.has(input.path)) } }));
      return this.publishFiles(record, { kind: 'create', recordId: record.id, mode: 'editing',
        source: { kind: 'imported-editing', originalRecordId: archive.sourceRecordId, sourceRevision: archive.sourceRevision,
          predecessor: archive.predecessor ?? (archive.baselineManifest.version !== archive.manifest.version
            ? authorPredecessor(archive.baselineManifest) : undefined) },
        files: baseline, firstCommit: files.length || recovery.length ? { expected: { head: 0, auxiliaryVersion: 0 }, files, recovery } : undefined });
    });
  }

  async exportEditableArchive(recordId: string) {
    const snapshot = (await this.pinAuthorFiles([recordId], true)).get(recordId)!;
    if (snapshot.root?.mode !== 'editing' || !snapshot.baselineFiles) throw new Error('请选择已保存的编辑态包。');
    return { bytes: await archiveAuthorRevision(snapshot, snapshot.baselineFiles), snapshot };
  }

  /** Catalog provenance excludes imports. Old copied file records have an explicit parent ID;
   * ambiguous old ZIP releases stay protected. */
  localCopyKind(pack: StoredPack): StoredPack['localCopy'] {
    if (pack.sourceKind === 'builtin' || pack.sourceKind === 'bundle' || pack.sourcePath) return;
    if (pack.localCopy) return pack.localCopy;
    if (pack.sourceKind === 'editing' && pack.sourcePackRecordId && packEditingMode(pack) === 'editing') return 'editing';
    if (pack.sourceKind === 'editing' && packEditingMode(pack) === 'normal') return 'release';
  }

  private removalIdentity(record: StoredPack, root?: AuthorPackRoot): string {
    return JSON.stringify([record.id, record.manifest.modName, record.manifest.version, record.importedAt,
      record.contentDigest, this.persistence.acceptedRevision, root?.recordEpoch, root?.head, root?.auxiliaryVersion]);
  }

  /** Re-read the durable record at confirmation. No mutation and no automatically selected replacement. */
  async reviewBrowserCopyRemoval(recordId: string): Promise<{ allowed: true; token: string } | { allowed: false; reason: string }> {
    const record = this.manager.getPack(recordId);
    if (!record || !this.localCopyKind(record) || !record.authorFiles || !this.hasAuthorFileStorage)
      return { allowed: false, reason: '此来源不是可确认的浏览器本地副本，原件和来源不明的记录受保护。' };
    if (this.manager.snapshot().enabledIds.includes(recordId))
      return { allowed: false, reason: '请先将此包移出启用集并应用。' };
    const store = this.authorStore();
    const saved = (await store.readAuthorWorkStates([recordId])).get(recordId);
    const root = saved?.root;
    const local = this.localCopyKind(record);
    if (!root || root.recordEpoch !== record.authorRecordEpoch
      || (local === 'editing' ? root.mode !== 'editing' || !['copied', 'generated-from-record'].includes(root.source.kind)
        : root.mode !== 'source' || root.source.kind !== 'released-archive'))
      return { allowed: false, reason: '无法核对该记录的本地生成身份。' };
    if (saved.pendingInputCount || (await store.listAuthorSwitchDrafts(recordId)).some(draft => draft.stamp.recordEpoch === root.recordEpoch))
      return { allowed: false, reason: '此包仍有待修正输入或未处理的恢复稿，请先处理。' };
    if (this.manager.getPack(recordId) !== record || this.manager.snapshot().enabledIds.includes(recordId))
      return { allowed: false, reason: '记录或启用选择已变化，请重新检查。' };
    return { allowed: true, token: this.removalIdentity(record, root) };
  }

  removeFilePack(recordId: string, expectedToken?: string, stillAllowed?: () => void): Promise<void> {
    return this.enqueue(async () => {
      const record = this.manager.getPack(recordId);
      const root = await this.authorStore().readAuthorPack(recordId);
      if (!record?.authorFiles || !root) throw new Error('该数据包没有可移除的文件记录。');
      const review = await this.reviewBrowserCopyRemoval(recordId);
      if (!review.allowed) throw new Error(review.reason);
      if (expectedToken !== undefined && review.token !== expectedToken || this.removalIdentity(record, root) !== review.token)
        throw new Error('记录已变化，请重新确认移除。');
      stillAllowed?.();
      const stage = new PackManager(this.manager.snapshot());
      if (stage.snapshot().enabledIds.includes(recordId)) throw new Error('请先将该数据包移出启用集并应用。');
      stage.removePack(recordId);
      await this.saveDirectory({ ...stage.snapshot(), lastApplied: this.lastApplied }, { kind: 'delete', recordId, expected: root });
      this.manager.removePack(recordId);
      this.changed();
    });
  }

  async previewAuthorFilePack(recordId: string): Promise<AuthorPackPreview> {
    const pack = this.manager.getPack(recordId);
    if (!pack || packEditingMode(pack) !== 'editing') throw new Error('请选择一个编辑态数据包。');
    const store = this.authorStore();
    if (pack.authorFiles) {
      const pinned = (await store.pinAuthorFiles([recordId], true)).get(recordId)!;
      if (this.manager.getPack(recordId) !== pack || pinned.root?.recordEpoch !== pack.authorRecordEpoch) {
        throw new AuthorWriteConflict('record-replaced', '包目录引用的作者文件已变化，请重新打开包库。');
      }
      return attestAuthorPin(pinned, pack);
    }
    if (await store.readAuthorPack(recordId)) throw new AuthorWriteConflict('record-replaced', '作者文件已建立，请重新打开包库。');
    const material = await this.readAuthorMaterial(pack);
    const predecessor = pack.sourcePackRecordId ? this.manager.getPack(pack.sourcePackRecordId)?.manifest : undefined;
    const preview: AuthorPackPreview = { recordId, proposedRecordEpoch: crypto.randomUUID(), recordDigest: pack.contentDigest ?? storedPackContentDigest(pack),
      source: { kind: material.kind === 'original' ? 'copied' : 'generated-from-record',
        originalRecordId: pack.sourcePackRecordId, sourceRevision: material.revision,
        predecessor: predecessor?.modName === pack.manifest.modName ? authorPredecessor(predecessor) : undefined },
      files: material.files.map(file => ({...file, fileRevision: 0})) };
    this.generatedOwners.set(preview, pack);
    return preview;
  }

  private async readAuthorMaterial(pack: StoredPack, trail = new Set<string>()): Promise<{
    kind: 'original' | 'generated'; files: readonly AuthorFile[]; revision?: number;
  }> {
    const requireOwner = () => {
      if (pack !== this.manager.getPack(pack.id)) throw new Error('读取期间包记录已变化，请重新打开。');
    };
    requireOwner();
    if (trail.has(pack.id)) throw new Error('作者包来源记录包含循环。');
    trail.add(pack.id);
    if (pack.authorFiles) {
      const pinned = (await this.pinAuthorFiles([pack.id])).get(pack.id)!;
      return { kind:'original', files:pinned.files, revision:pinned.root?.head };
    }
    if (pack.sourcePackRecordId) {
      const origin = this.manager.getPack(pack.sourcePackRecordId);
      if (!origin) throw new Error(`记录 ${pack.id} 的原始源文件记录已丢失。`);
      const input = await this.readAuthorMaterial(origin, trail);
      const files = await forkAuthorFiles(input.files, pack);
      requireOwner();
      if (origin !== this.manager.getPack(origin.id)) throw new Error('读取期间源包记录已变化，请重新打开。');
      return { ...input, files };
    }
    const development = this.developmentSources.get(pack.id);
    if (development) {
      const files = await development();
      const { parsed } = await prepareRuntimeImport(new Blob(), files);
      if (this.developmentSources.get(pack.id) !== development
        || storedPackContentDigest(parsed) !== storedPackContentDigest(pack)) throw new Error('开发包的原始源文件已变化，请重新扫描。');
      requireOwner();
      return { kind:'original', files };
    }
    const files = await generateAuthorFiles(pack,this.readGeneratedPicture);
    requireOwner();
    return { kind:'generated', files };
  }

  async workCopyAuthorMaterial(recordId: string) {
    const record = this.manager.getPack(recordId);
    if (!record) throw new Error('作者包记录不存在。');
    return this.readAuthorMaterial(record);
  }

  async readAuthorWorkStates(recordIds: readonly string[]) {
    return recordIds.length ? this.authorStore().readAuthorWorkStates(recordIds) : new Map<string, {
      root: AuthorPackRoot; pendingInputCount: number; savedStamp: SavedStamp;
    }>();
  }

  async pinAuthorFiles(recordIds: readonly string[], includeBaseline = false): Promise<Map<string, AuthorPackPreview>> {
    if (!recordIds.length) return new Map();
    const owners = recordIds.map(id => this.manager.getPack(id));
    const pinned = await this.authorStore().pinAuthorFiles(recordIds, includeBaseline);
    for (const [index, id] of recordIds.entries()) {
      const owner = owners[index];
      if (!owner?.authorFiles || owner !== this.manager.getPack(id) || owner.authorRecordEpoch !== pinned.get(id)?.root?.recordEpoch) {
        throw new AuthorWriteConflict('record-replaced', `包目录引用的作者文件已变化：${id}`);
      }
      pinned.set(id, attestAuthorPin(pinned.get(id)!, owner));
    }
    return pinned;
  }

  async readAuthorFileAt(recordId: string, path: string, revision: number,
    expected?: { readonly recordEpoch: string; readonly fileRevision?: number }): Promise<AuthorFile> {
    const owner = this.manager.getPack(recordId);
    if (!owner?.authorRecordEpoch || expected && owner.authorRecordEpoch !== expected.recordEpoch) {
      throw new Error('作者文件记录不可用或已经变化。');
    }
    const file = await this.authorStore().readAuthorFileAt(recordId, path, revision, owner.authorRecordEpoch, expected?.fileRevision);
    if (owner !== this.manager.getPack(recordId)) throw new Error('读取期间作者文件记录已变化。');
    if (!file) throw new Error(`修订 r${revision} 中没有文件：${path}`);
    return file;
  }

  async readAuthorContentModes(recordId: string, recordEpoch: string, mod: string) {
    const owner = this.packForContentMode(recordId, recordEpoch, mod);
    const directory = this.asyncStore;
    const store = this.authorStore();
    const rows = await store.readAuthorContentModes(recordId, recordEpoch);
    if (owner !== this.manager.getPack(recordId) || directory !== this.asyncStore || store !== this.asyncStore?.authorFiles) {
      throw new AuthorWriteConflict('record-replaced', '读取期间编辑包已变化。');
    }
    if (rows.some(({ key, mode }) => key.mod !== mod || !key.id || !isContentType(key.type)
      || (mode !== 'baseline' && mode !== 'lastRunnable'))) {
      throw new Error('编辑包的版本选择记录无效。');
    }
    return rows;
  }

  saveAuthorContentMode(recordId: string, recordEpoch: string, key: ContentId, mode: 'baseline' | 'lastRunnable' | 'current') {
    this.packForContentMode(recordId, recordEpoch, key.mod);
    return this.authorStore().saveAuthorContentMode(recordId, recordEpoch, key, mode);
  }

  private packForContentMode(recordId: string, recordEpoch: string, mod: string) {
    const owner = this.manager.getPack(recordId);
    if (!owner?.authorFiles || owner.authorRecordEpoch !== recordEpoch
      || owner.manifest.modName !== mod || packEditingMode(owner) !== 'editing') {
      throw new AuthorWriteConflict('record-replaced', '编辑包已删除或重建。');
    }
    return owner;
  }

  async readAuthorLastRunnable(recordId: string, key: ContentId): Promise<AuthorLastRunnable | undefined> {
    const owner = this.manager.getPack(recordId);
    if (!owner?.authorFiles || owner.manifest.modName !== key.mod || !this.hasAuthorFileStorage) return;
    const directory = this.asyncStore;
    const store = this.authorStore();
    const result = await store.readAuthorLastRunnable(recordId, key);
    return this.manager.getPack(recordId) === owner && directory === this.asyncStore && store === this.asyncStore?.authorFiles && result?.recordEpoch === owner.authorRecordEpoch
      ? result : undefined;
  }

  async recordAuthorLastRunnable(rows: readonly AuthorLastRunnable[], isCurrent: () => boolean): Promise<boolean> {
    if (!rows.length) return isCurrent();
    if (!this.hasAuthorFileStorage) return false;
    const directory = this.asyncStore;
    const store = this.authorStore();
    const vector = rows.map(({ recordId, recordEpoch, key }) => ({ recordId, recordEpoch, mod: key.mod }));
    const owners = new Map(vector.map(row => [row.recordId, this.manager.getPack(row.recordId)]));
    const same = () => directory === this.asyncStore && store === this.asyncStore?.authorFiles && isCurrent() && vector.every(({ recordId, recordEpoch, mod }) => {
      const owner = owners.get(recordId);
      return Boolean(owner?.authorFiles && packEditingMode(owner) === 'editing' && owner.authorRecordEpoch === recordEpoch
        && owner.manifest.modName === mod && owner === this.manager.getPack(recordId));
    });
    return same() && store.recordAuthorLastRunnable(rows, same);
  }

  authorPathContinues(recordId: string, path: string, from: number, through?: number): Promise<boolean> {
    return this.authorStore().authorPathContinues(recordId, path, from, through);
  }

  /** Direct import/metadata callers still require the same stored owner, but do not issue edit tickets. */
  async saveAuthorFilePack(preview: AuthorPackPreview, commit: AuthorFileCommit): Promise<AuthorPackRoot> {
    if (commit.batch) throw new Error('带动作身份的保存必须读取本次提交回执。');
    if (preview.root) {
      this.requireAuthorOwner(preview);
      return this.authorStore().commitAuthorFiles(preview.recordId, await scopeCommit(preview, {
        ...commit, expected: { ...commit.expected, recordEpoch: preview.root.recordEpoch },
      }));
    }
    await this.createAuthorOnFirstWrite(preview, commit);
    const root = await this.authorStore().readAuthorPack(preview.recordId);
    if (!root) throw new Error('作者文件发布后不可读。');
    return root;
  }

  async saveAuthorFileAction(preview: AuthorPackPreview, commit: AuthorFileCommit & { batch: AuthorBatch }): Promise<AuthorSaveReceipt> {
    const recordEpoch = preview.root?.recordEpoch ?? preview.proposedRecordEpoch;
    if (commit.batch.recordId !== preview.recordId || commit.batch.recordEpoch !== recordEpoch) {
      throw new AuthorWriteConflict('record-replaced', '作者保存请求已不属于当前包。');
    }
    const write = { ...commit, expected: { ...commit.expected, recordEpoch } };
    if (preview.root) {
      this.requireAuthorOwner(preview);
      // The working action has already determined the complete file delta, including datapack.json.
      return this.authorStore().commitAuthorAction(preview.recordId, write);
    }
    await this.createAuthorOnFirstWrite(preview, write);
    const receipt = await this.readAuthorBatch(commit.batch);
    if (!receipt) throw new Error('作者保存未能取得事务回执。');
    return receipt;
  }

  protectAuthorSwitchDraft(request: AuthorSwitchDraftRequest) {
    const owner = this.manager.getPack(request.work.recordId);
    if (!owner?.authorFiles || owner.authorRecordEpoch !== request.work.recordEpoch || packEditingMode(owner) !== 'editing') {
      throw new AuthorWriteConflict('record-replaced', '切换草稿不属于当前作者记录。');
    }
    return this.authorStore().protectAuthorSwitchDraft(request);
  }

  listAuthorSwitchDrafts(recordId?: string) {
    return this.authorStore().listAuthorSwitchDrafts(recordId);
  }

  discardAuthorSwitchDraft(stamp: AuthorSwitchDraftStamp) {
    return this.authorStore().discardAuthorSwitchDraft(stamp);
  }

  readAuthorBatch(batch: Pick<AuthorBatch, 'recordId' | 'recordEpoch' | 'batchId'>) {
    return this.authorStore().readAuthorBatch(batch);
  }

  private requireAuthorOwner(preview: AuthorPackPreview): StoredPack {
    const pack = this.manager.getPack(preview.recordId);
    if (!pack || packEditingMode(pack) !== 'editing'
      || (preview.root && pack.authorRecordEpoch !== preview.root.recordEpoch)) {
      throw new AuthorWriteConflict('record-replaced', '编辑态记录已不存在或已重建。');
    }
    return pack;
  }

  private createAuthorOnFirstWrite(preview: AuthorPackPreview, commit: AuthorFileCommit): Promise<StoredPack> {
    return this.enqueue(async () => {
      const pack = this.requireAuthorOwner(preview);
      if (pack.authorFiles) throw new AuthorWriteConflict('record-replaced', '作者文件已建立，请重新打开后再编辑。');
      if (this.generatedOwners.get(preview) !== pack || preview.recordDigest !== (pack.contentDigest ?? storedPackContentDigest(pack))) {
        throw new AuthorWriteConflict('record-replaced', '生成基线的包记录已变化，请重新打开后再编辑。');
      }
      if (!commit.files.length && !commit.recovery?.length) throw new Error('需要实际编辑才建立作者文件。');
      return this.publishFiles(pack, { kind: 'create', recordId: pack.id, mode: 'editing',
        recordEpoch: preview.proposedRecordEpoch, source: preview.source, files: preview.files, firstCommit: commit });
    });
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

  get currentDirectoryRevision(): number { return this.directoryRevision; }

  /**
   * The caller has fixed author inputs and prepared the game outside this directory queue.
   * A completed transaction may not be reported as failed because an in-memory observer threw.
   */
  publishAdoption(
    draft: PackConfigurationDraft,
    selected: readonly StoredPack[],
    actualOrder: readonly StoredPack[],
    directoryRevision: number,
    write: (directory: PackManagerSnapshot) => Promise<{ receipt: AdoptReceipt; replay: boolean }>,
    takeover: (receipt: AdoptReceipt) => void,
  ): Promise<{ receipt: AdoptReceipt; replay: boolean; activationError?: unknown }> {
    return this.enqueue(async () => {
      const current = this.manager.recordsForConfiguration(draft);
      if (this.directoryRevision !== directoryRevision || current.length !== selected.length
        || current.some((record, i) => record !== selected[i])) {
        throw new Error('启用方案已发生变化，请重试。');
      }
      const snapshot = this.manager.snapshot();
      const enabled = new Set(draft.enabledIds);
      const ordered = actualOrder.map(pack => pack.id)[Symbol.iterator]();
      const order = draft.order.map(id => enabled.has(id) ? ordered.next().value! : id);
      const { lastApplied: _old, ...directory } = snapshot;
      const proof = await write({ ...directory, enabledIds: [...draft.enabledIds], order });
      if (proof.replay) return proof;
      this.directoryRevision = proof.receipt.directoryRevision;
      try {
        this.manager.acceptConfiguration(draft, actualOrder);
        this.runtimeHasUsedLibrary = true;
        takeover(proof.receipt);
      } catch (activationError) {
        return { ...proof, activationError };
      }
      this.changed(true);
      this.persistence = { acceptedRevision: this.persistence.acceptedRevision,
        persistedRevision: this.persistence.acceptedRevision, status: 'persisted' };
      this.changed();
      return proof;
    });
  }

  /** Reflect an already-bound fixed selection, never call back into the active game. */
  acceptPreparedConfiguration(draft: PackConfigurationDraft, ordered: readonly StoredPack[]) {
    this.manager.acceptConfiguration(draft, ordered);
    this.lastApplied = undefined;
    this.runtimeHasUsedLibrary = true;
    this.changed(true, true);
    return this.persistConfiguration();
  }

  getLastApplied(): AppliedPackSnapshot | undefined { return this.lastApplied; }

  recordsForConfiguration(draft: PackConfigurationDraft): readonly StoredPack[] {
    return this.manager.recordsForConfiguration(draft);
  }

  publishConfiguration(draft: PackConfigurationDraft, inputs: readonly StoredPack[], applied: AppliedPackSnapshot, onPublished?: () => void): Promise<void> {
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
      const successful = { ...this.lastApplied?.lastSuccessfulRevisions, ...this.lastApplied?.workingRevisions, ...applied.workingRevisions };
      const lastApplied = { ...applied, lastSuccessfulRevisions: Object.fromEntries(snapshot.packs.flatMap(pack =>
        Object.prototype.hasOwnProperty.call(successful, pack.id) ? [[pack.id, successful[pack.id]]] : [])) };
      await this.saveDirectory({ ...snapshot, enabledIds: draft.enabledIds, order, lastApplied });
      this.lastApplied = lastApplied;
      this.manager.acceptConfiguration(draft, applied.packs);
      this.runtimeHasUsedLibrary = true;
      onPublished?.();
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

  /** A recovery draft only. Keep all user records in the catalog and disable their selection. */
  bundledStartupConfiguration(): PackConfigurationDraft {
    const { order } = this.configuration();
    const enabledIds = this.options.bundled.filter(pack =>
      pack.manifest.modName === 'base' || this.options.enabledBundleIds.includes(pack.id)
    ).map(pack => pack.id);
    return { enabledIds, order };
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

  reconcileDevelopmentPacks(discovered: readonly StoredPack[], scan?: Parameters<PackManager['reconcileDevelopmentPacks']>[1]
    & { readonly sources?: ReadonlyMap<string, () => Promise<AuthorFile[]>> }) {
    const result = this.manager.reconcileDevelopmentPacks(discovered, scan);
    for (const [id] of this.developmentSources) {
      if (!this.manager.getPack(id)) this.developmentSources.delete(id);
    }
    for (const record of discovered) {
      const read = scan?.sources?.get(record.id);
      if (read) this.developmentSources.set(record.id, read);
      else this.developmentSources.delete(record.id);
    }
    return this.recordChange(result);
  }

  removePack(...args: Parameters<PackManager['removePack']>) {
    if (this.hasAuthorFileStorage) throw new Error('浏览器数据包必须从可确认本地副本身份的持久化入口移除。');
    return this.recordChange(this.manager.removePack(...args));
  }

  reorder(...args: Parameters<PackManager['reorder']>) {
    return this.recordChange(this.manager.reorder(...args), false);
  }

  runtimeState(...args: Parameters<PackManager['runtimeState']>) {
    return this.manager.runtimeState(...args);
  }

  savePack(...args: Parameters<PackManager['savePack']>) {
    const current = this.manager.getPack(args[0].id);
    if (current?.authorFiles || current && packEditingMode(current) === 'editing'
      && this.asyncStore?.authorFiles?.legacyAuthoringRetired) {
      throw new Error('请通过该包的作者文件保存内容。');
    }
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

function authorPredecessor({ modName, name, version }: StoredPack['manifest']) {
  return { modName, name, version };
}
