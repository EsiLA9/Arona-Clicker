import { normalizeArchivePath, serializeArchiveJson } from '../archive/archive-writer';
import { parsePack } from './pack-parser';
import { storedPackContentDigest, type StoredPack } from './pack-manager';
import { FolderPackSource, type PackSource } from './source';
import { readProject, type ProjectRead } from './project-source';
import type { AuthorPackPreview } from './pack-authoring-source';
import type { AuthorFileChange, AuthorFileCommit, AuthorPackRoot } from './pack-file-storage';
import { authorConflict, mergeAuthorFile } from './author-file-merge';

export interface WorkingFile {
  readonly path: string;
  readonly content: string | Uint8Array;
  readonly blob?: Blob;
}

export interface PackWorkingCopy {
  readonly originalId: string;
  readonly recordId: string;
  readonly source: 'zip' | 'generated';
  readonly sourceVersion?: string;
  readonly entityFileMod?: string;
  readonly baseline: readonly WorkingFile[];
  readonly changes: Readonly<Record<string, string>>;
  readonly revision: number;
  readonly fieldInputs?: readonly WorkingFieldInput[];
}

export interface WorkingFieldInput {
  readonly path: string;
  readonly table: string;
  readonly id: string;
  readonly field: string;
  readonly baseRevision: number;
  readonly original: string | undefined;
  readonly raw: string;
}

export interface WorkingCopyStore {
  loadWorkingCopies(): Promise<readonly PackWorkingCopy[]>;
  saveWorkingCopy(copy: PackWorkingCopy, expectedRevision: number | null): Promise<void>;
}

function fieldAddress(input: WorkingFieldInput) {
  return { path: input.path, table: input.table, declarationId: input.id,
    fieldPath: '/' + input.field.replace(/~/g, '~0').replace(/\//g, '~1') };
}

function fieldKey(input: WorkingFieldInput): string {
  return JSON.stringify(fieldAddress(input));
}

function fieldValueAt(text: string | undefined, input: WorkingFieldInput): string | undefined | typeof authorConflict {
  if (text === undefined) return authorConflict;
  try {
    const rows: unknown = JSON.parse(text)?.[input.table];
    const matches = Array.isArray(rows) ? rows.filter(row => row && row.id === input.id) : [];
    if (matches.length !== 1) return authorConflict;
    return Object.prototype.hasOwnProperty.call(matches[0], input.field) ? JSON.stringify(matches[0][input.field]) : undefined;
  } catch { return authorConflict; }
}

/** Convert one fixed author revision to the existing declaration and project readers. */
export async function workingViewFromAuthor(preview: AuthorPackPreview): Promise<PackWorkingCopy> {
  const changes: Record<string, string> = Object.create(null);
  const originals = new Map(preview.baselineFiles?.map(file => [file.path, file]));
  const baseline = await Promise.all(preview.files.map(async file => {
    const origin = originals.get(file.path) ?? file;
    if (file.kind === 'json' && file.fileRevision !== origin.fileRevision) changes[file.path] = await file.bytes.text();
    return origin.kind === 'json' ? { path: file.path, content: await origin.bytes.text() }
      : { path: file.path, content: '', blob: origin.bytes };
  }));
  const manifest = preview.files.find(file => file.path === 'datapack.json');
  const identity = manifest && JSON.parse(await manifest.bytes.text());
  return { recordId: preview.recordId, originalId: preview.source.originalRecordId ?? preview.recordId,
    source: preview.source.kind === 'generated-from-record' ? 'generated' : 'zip',
    ...(identity?.formatVersion === 1 ? { entityFileMod: identity.modName } : {}),
    baseline, changes, revision: preview.root?.head ?? 0,
    fieldInputs: preview.recovery?.map(input => ({
      path: input.path, table: input.table, id: input.declarationId,
      field: input.fieldPath.slice(1).replace(/~1/g, '/').replace(/~0/g, '~'),
      baseRevision: input.baseRevision, original: input.original, raw: input.rawInput,
    })) };
}

const decoder = new TextDecoder();
const encoder = new TextEncoder();
const parsedFiles = new WeakMap<WorkingFile, { text: string; value: unknown }>();

function readWorkingJson(copy: PackWorkingCopy, file: WorkingFile): unknown {
  const text = workingFileText(copy, file);
  const previous = parsedFiles.get(file);
  if (previous?.text === text) return previous.value;
  const value = JSON.parse(text);
  parsedFiles.set(file, { text, value });
  return value;
}

export function workingFileText(copy: PackWorkingCopy, file: WorkingFile): string {
  return Object.prototype.hasOwnProperty.call(copy.changes, file.path) ? copy.changes[file.path]
    : typeof file.content === 'string' ? file.content : decoder.decode(file.content);
}

export function editableWorkingFile(path: string): boolean {
  return path !== 'datapack.json' && /\.json$/i.test(path);
}

function asSource(copy: PackWorkingCopy): PackSource {
  return new FolderPackSource(copy.baseline.map(file => ({
    path: file.path,
    read: async () => file.blob ? new Uint8Array(await file.blob.arrayBuffer())
      : Object.prototype.hasOwnProperty.call(copy.changes, file.path) || typeof file.content === 'string'
      ? encoder.encode(workingFileText(copy, file)) : file.content,
    ...(!file.blob && { readJson: () => readWorkingJson(copy, file) }),
  })));
}

const projectReads = new WeakMap<PackWorkingCopy, Promise<ProjectRead>>();
const completedProjectReads = new WeakMap<PackWorkingCopy, ProjectRead>();

/** Read the immutable files and declarations belonging to this exact working revision. */
export function readWorkingProject(copy: PackWorkingCopy): Promise<ProjectRead> {
  let result = projectReads.get(copy);
  if (!result) {
    result = readProject(asSource(copy), false).then(project => {
      completedProjectReads.set(copy, project);
      return project;
    });
    projectReads.set(copy, result);
  }
  return result;
}

export function cachedWorkingProject(copy: PackWorkingCopy): ProjectRead | undefined {
  return completedProjectReads.get(copy);
}

export async function buildWorkingPack(copy: PackWorkingCopy, record: StoredPack): Promise<StoredPack> {
  try {
    const input = copy.fieldInputs?.[0];
    if (input) throw new Error(`[${input.path}] ${input.id}.${input.field} 有尚未修正的字段输入。`);
    const parsed = await parsePack(asSource(copy));
    if (parsed.manifest.modName !== record.manifest.modName || parsed.manifest.formatVersion !== record.manifest.formatVersion
      || (parsed.manifest.version !== record.manifest.version && parsed.manifest.version !== copy.sourceVersion)
      || JSON.stringify(parsed.manifest.dependencies) !== JSON.stringify(record.manifest.dependencies)) {
      throw new Error('datapack.json 的 Mod、版本与依赖须与编辑态记录一致。');
    }
    const version = record.manifest.version;
    const pack = { ...record, manifest: { ...parsed.manifest, version },
      datapack: { ...parsed.datapack, version }, images: parsed.images };
    return { ...pack, contentDigest: storedPackContentDigest(pack) };
  } catch (error) {
    throw new Error(`${record.manifest.modName}@${record.manifest.version}：${String(error instanceof Error ? error.message : error)}`);
  }
}

export class PackWorkingCopies {
  private readonly copies = new Map<string, PackWorkingCopy>();
  private readonly persisted = new Map<string, number>();
  private readonly writes = new Map<string, Promise<void>>();
  private readonly undoHistory = new Map<string, Array<{ copy: PackWorkingCopy; path: string }>>();
  private readonly redoHistory = new Map<string, Array<{ copy: PackWorkingCopy; path: string }>>();
  private readonly listeners = new Map<string, Set<(copy: PackWorkingCopy) => void>>();
  private readonly persistenceListeners = new Map<string, Set<(copy: PackWorkingCopy, error?: unknown) => void>>();
  private readonly flushTimers = new Map<string, { copy: PackWorkingCopy; timer: ReturnType<typeof setTimeout> }>();
  private readonly authors = new Map<string, {
    preview: AuthorPackPreview;
    disk: PackWorkingCopy;
    save: (preview: AuthorPackPreview, commit: AuthorFileCommit) => Promise<AuthorPackRoot>;
    reload: () => Promise<AuthorPackPreview>;
  }>();
  private store?: WorkingCopyStore;
  get available(): boolean { return Boolean(this.store); }

  async restore(store: WorkingCopyStore): Promise<void> {
    for (const copy of await store.loadWorkingCopies()) {
      this.copies.set(copy.recordId, copy);
      this.persisted.set(copy.recordId, copy.revision);
    }
    this.store = store;
  }

  get(id: string): PackWorkingCopy | undefined { return this.copies.get(id); }
  savedRevision(id: string): number | undefined { return this.persisted.get(id); }
  owns(id: string): boolean { return this.copies.has(id); }
  isAuthorView(id: string): boolean { return this.authors.has(id); }
  authorHead(id: string): number | undefined { return this.authors.get(id)?.preview.root?.head; }
  authorBaseline(id: string): number | undefined { return this.authors.get(id)?.preview.root?.baseline; }

  async restoreBaselineFile(copy: PackWorkingCopy, path: string): Promise<void> {
    const original = this.authors.get(copy.recordId)?.preview.baselineFiles?.find(file => file.path === path);
    if (!original || !copy.entityFileMod) throw new Error('包的基线中没有此实体文件。');
    if (copy.fieldInputs?.some(input => input.path === path)) throw new Error('请先处理此实体的待修正输入。');
    const next = this.write(copy.recordId, copy.revision, [{ path, text: await original.bytes.text() }]);
    await this.flush(next);
  }

  forgetAuthorView(id: string): void {
    if (!this.authors.delete(id)) return;
    clearTimeout(this.flushTimers.get(id)?.timer);
    this.flushTimers.delete(id);
    this.copies.delete(id);
    this.persisted.delete(id);
    this.undoHistory.delete(id);
    this.redoHistory.delete(id);
  }

  async attachAuthorPreview(preview: AuthorPackPreview,
    save: (preview: AuthorPackPreview, commit: AuthorFileCommit) => Promise<AuthorPackRoot>,
    reload: () => Promise<AuthorPackPreview>): Promise<PackWorkingCopy> {
    const copy = await workingViewFromAuthor(preview);
    const existing = this.get(preview.recordId);
    if (existing) return existing;
    this.authors.set(copy.recordId, { preview, disk: copy, save, reload });
    this.copies.set(copy.recordId, copy);
    this.persisted.set(copy.recordId, copy.revision);
    return copy;
  }

  async reconcileAuthorView(id: string, selection?: { head: number; auxiliaryVersion: number; localRevision: number; keepLocal: boolean }) {
    await this.writes.get(id)?.catch(() => {});
    const author = this.authors.get(id);
    const local = this.get(id);
    if (!author || !local) throw new Error('请先打开作者文件。');
    const original = author.disk;
    const preview = await author.reload();
    const saved = await workingViewFromAuthor(preview);
    if (this.get(id) !== local || author.disk !== original) throw new Error('核对期间编辑已变化，请重新核对。');
    const head = preview.root?.head ?? 0;
    const auxiliaryVersion = preview.root?.auxiliaryVersion ?? 0;
    if (selection && (selection.head !== head || selection.auxiliaryVersion !== auxiliaryVersion || selection.localRevision !== local.revision)) {
      throw new Error('作者版本已再次变化，请重新核对。');
    }
    const mapFiles = (copy: PackWorkingCopy) => new Map(copy.baseline.map(file => [file.path, file]));
    const baseFiles = mapFiles(original);
    const localFiles = mapFiles(local);
    const savedFiles = mapFiles(saved);
    const baseline = new Map(savedFiles);
    const changes: Record<string, string> = { ...saved.changes };
    const conflicts = new Map<string, { path: string; local?: string; saved?: string }>();
    const content = (copy: PackWorkingCopy, files: Map<string, WorkingFile>, path: string) => {
      const file = files.get(path);
      return file && workingFileText(copy, file);
    };
    for (const path of new Set([...baseFiles.keys(), ...localFiles.keys()])) {
      if (!editableWorkingFile(path)) continue;
      const old = content(original, baseFiles, path);
      const pending = content(local, localFiles, path);
      if (old === pending) continue;
      const current = content(saved, savedFiles, path);
      let merged = mergeAuthorFile(old, pending, current);
      if (merged === authorConflict) {
        conflicts.set(path, { path, local: pending, saved: current });
        merged = selection ? mergeAuthorFile(old, pending, current, selection.keepLocal) : current;
        if (merged === authorConflict) throw new Error(`无法解决作者文件冲突：${path}。`);
      }
      if (merged === current) continue;
      if (merged === undefined) {
        baseline.delete(path);
        delete changes[path];
      } else if (baseline.has(path)) {
        Object.defineProperty(changes, path, { value: merged, enumerable: true, configurable: true, writable: true });
      } else {
        baseline.set(path, { path, content: merged });
      }
    }
    const inputs = (copy: PackWorkingCopy) => new Map((copy.fieldInputs ?? []).map(input => [fieldKey(input), input]));
    const originalInputs = inputs(original);
    const localInputs = inputs(local);
    const mergedInputs = inputs(saved);
    for (const key of new Set([...originalInputs.keys(), ...localInputs.keys()])) {
      const old = originalInputs.get(key);
      const pending = localInputs.get(key);
      if (JSON.stringify(old) === JSON.stringify(pending)) continue;
      const current = mergedInputs.get(key);
      const address = (pending ?? old)!;
      const path = address.path;
      const storedValue = fieldValueAt(content(saved, savedFiles, path), address);
      const changedInStorage = JSON.stringify(current) !== JSON.stringify(old)
        || storedValue !== fieldValueAt(content(original, baseFiles, path), address);
      if (changedInStorage) {
        if (!conflicts.has(path)) conflicts.set(path, { path, local: pending?.raw, saved: current?.raw ?? content(saved, savedFiles, path) });
        if (!selection?.keepLocal) continue;
        if (storedValue === authorConflict) throw new Error(`待修正输入的声明已无法定位：${path}。请采用已保存版本。`);
      }
      if (pending) mergedInputs.set(key, changedInStorage ? { ...pending, original: storedValue as string | undefined } : pending);
      else mergedInputs.delete(key);
    }
    if (conflicts.size && !selection) return { head, auxiliaryVersion, localRevision: local.revision, conflicts: [...conflicts.values()] };

    author.disk = saved;
    author.preview = preview;
    this.persisted.set(id, saved.revision);
    this.undoHistory.delete(id);
    this.redoHistory.delete(id);
    const next = this.replace({ ...saved, baseline: [...baseline.values()], changes, fieldInputs: [...mergedInputs.values()],
      revision: Math.max(saved.revision, local.revision) + 1 });
    await this.flush(next);
    this.notifyPersistence(next);
    return { head, auxiliaryVersion, localRevision: next.revision, conflicts: [] };
  }
  subscribe(id: string, listener: (copy: PackWorkingCopy) => void): () => void {
    const listeners = this.listeners.get(id) ?? new Set();
    this.listeners.set(id, listeners);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (!listeners.size) this.listeners.delete(id);
    };
  }
  subscribePersistence(id: string, listener: (copy: PackWorkingCopy, error?: unknown) => void): () => void {
    const listeners = this.persistenceListeners.get(id) ?? new Set();
    this.persistenceListeners.set(id, listeners);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (!listeners.size) this.persistenceListeners.delete(id);
    };
  }
  get hasUnsavedWork(): boolean {
    return [...this.copies.values()].some(copy => this.persisted.get(copy.recordId) !== copy.revision);
  }

  async create(record: StoredPack, source?: PackSource, sourceVersion?: string): Promise<PackWorkingCopy> {
    const originalId = record.sourcePackRecordId ?? record.id;
    const existing = this.copies.get(record.id);
    if (existing) { await this.flush(existing); return existing; }
    if (!this.store) throw new Error('工作文件存储不可用。');
    const baseline: WorkingFile[] = source
      ? await Promise.all((await source.list()).map(async entry => ({
        path: normalizeArchivePath(entry.originalPath ?? entry.path), content: await entry.read(),
      })))
      : [
        { path: 'datapack.json', content: serializeArchiveJson(record.manifest) },
        { path: 'content.json', content: serializeArchiveJson(record.datapack) },
        ...record.images.map(image => ({
          path: image.path,
          content: Uint8Array.from(atob(image.url.split(',')[1] ?? ''), char => char.charCodeAt(0)),
        })),
      ];
    if (baseline.length !== new Set(baseline.map(file => file.path)).size) throw new Error('源包含有重复文件路径。');
    const copy: PackWorkingCopy = { originalId, recordId: record.id, source: source ? 'zip' : 'generated',
      sourceVersion: source ? sourceVersion : undefined, baseline, changes: {}, revision: 0 };
    await buildWorkingPack(copy, record);
    if ([...this.copies.values()].some(item => item.originalId === originalId)) {
      throw new Error('该原始包已有工作副本，请打开原来绑定的编辑态记录。');
    }
    this.copies.set(copy.recordId, copy);
    try { await this.flush(copy); } catch (error) {
      this.copies.delete(copy.recordId);
      throw error;
    }
    return copy;
  }

  edit(id: string, path: string, text: string): PackWorkingCopy {
    const copy = this.get(id);
    if (!copy) throw new Error('工作副本不可用。');
    return this.write(id, copy.revision, [{ path, text }]);
  }

  write(id: string, expectedRevision: number, files: readonly ({ path: string; text: string | null; create?: true })[],
    fieldInputs?: readonly WorkingFieldInput[]): PackWorkingCopy {
    const copy = this.get(id);
    if (!copy || copy.revision !== expectedRevision) throw new Error('工作文件已变化，请重新读取后重试。');
    if (new Set(files.map(file => file.path)).size !== files.length) throw new Error('同一事务内的文件路径不能重复。');
    const changes = { ...copy.changes };
    let baseline = copy.baseline;
    let changedPath: string | undefined;
    for (const { path, text, create } of files) {
      const file = baseline.find(entry => entry.path === path);
      if (!editableWorkingFile(path)) throw new Error(`此工作文件不可编辑：${path}`);
      if (create || text === null) {
        if (!copy.entityFileMod || !this.authors.has(id)) throw new Error('当前包不支持独立实体文件操作。');
        normalizeArchivePath(path);
        if (create && text !== null) {
          if (baseline.some(entry => entry.path.toLowerCase() === path.toLowerCase())) throw new Error(`文件路径已存在：${path}`);
          baseline = [...baseline, { path, content: text }];
        } else {
          if (!file) throw new Error(`文件不存在：${path}`);
          if ((fieldInputs ?? copy.fieldInputs)?.some(input => input.path === path)) throw new Error('请先处理此文件的待修正输入。');
          baseline = baseline.filter(entry => entry !== file);
          delete changes[path];
        }
        changedPath ??= path;
        continue;
      }
      if (!file) throw new Error(`此工作文件不可编辑：${path}`);
      if (workingFileText(copy, file) === text) continue;
      Object.defineProperty(changes, path, { value: text, enumerable: true, configurable: true, writable: true });
      changedPath ??= path;
    }
    const changedFields = fieldInputs !== undefined && JSON.stringify(fieldInputs) !== JSON.stringify(copy.fieldInputs ?? []);
    if (!changedPath && !changedFields) return copy;
    const history = this.undoHistory.get(id) ?? [];
    history.push({ path: changedPath ?? fieldInputs?.[0]?.path ?? copy.fieldInputs![0].path, copy });
    if (history.length > 30) history.shift();
    this.undoHistory.set(id, history);
    this.redoHistory.delete(id);
    return this.replace({ ...copy, baseline, changes, fieldInputs: fieldInputs ?? copy.fieldInputs, revision: copy.revision + 1 });
  }

  undo(id: string): { copy: PackWorkingCopy; path: string } | undefined {
    return this.moveHistory(id, this.undoHistory, this.redoHistory);
  }

  redo(id: string): { copy: PackWorkingCopy; path: string } | undefined {
    return this.moveHistory(id, this.redoHistory, this.undoHistory);
  }

  private moveHistory(id: string, source: typeof this.undoHistory, target: typeof this.undoHistory) {
    const copy = this.copies.get(id);
    const last = source.get(id)?.pop();
    if (!copy || !last) return undefined;
    const history = target.get(id) ?? [];
    history.push({ copy, path: last.path });
    target.set(id, history);
    return { copy: this.replace({ ...last.copy, revision: copy.revision + 1 }), path: last.path };
  }

  private replace(next: PackWorkingCopy): PackWorkingCopy {
    this.copies.set(next.recordId, next);
    for (const listener of this.listeners.get(next.recordId) ?? []) listener(next);
    const pending = this.flushTimers.get(next.recordId);
    if (pending) clearTimeout(pending.timer);
    const timer = setTimeout(() => {
      this.flushTimers.delete(next.recordId);
      void this.flush(next).then(() => this.notifyPersistence(next), error => this.notifyPersistence(next, error));
    }, 150);
    this.flushTimers.set(next.recordId, { copy: next, timer });
    return next;
  }

  private notifyPersistence(copy: PackWorkingCopy, error?: unknown): void {
    for (const listener of this.persistenceListeners.get(copy.recordId) ?? []) listener(copy, error);
  }

  flush(copy: PackWorkingCopy): Promise<void> {
    const { recordId } = copy;
    const scheduled = this.flushTimers.get(recordId);
    if (scheduled?.copy === copy) {
      clearTimeout(scheduled.timer);
      this.flushTimers.delete(recordId);
    }
    const previous = this.writes.get(recordId);
    const task = (previous?.catch(() => {}) ?? Promise.resolve()).then(async () => {
      if (!this.copies.has(recordId)) throw new Error('该文件会话已关闭或所属包已移除。');
      const expected = this.persisted.get(recordId) ?? null;
      if (expected !== null && expected >= copy.revision) return;
      const author = this.authors.get(recordId);
      if (author) await this.flushAuthor(copy, author);
      else {
        if (!this.store) throw new Error('工作文件存储不可用。');
        await this.store.saveWorkingCopy(copy, expected);
      }
      this.persisted.set(recordId, copy.revision);
    });
    this.writes.set(recordId, task);
    void task.finally(() => { if (this.writes.get(recordId) === task) this.writes.delete(recordId); }).catch(() => {});
    return task;
  }

  private async flushAuthor(copy: PackWorkingCopy, author: NonNullable<ReturnType<typeof this.authors.get>>): Promise<void> {
    const { preview, disk } = author;
    const onDisk = new Map(disk.baseline.map(file => [file.path, file]));
    const versions = new Map(preview.files.map(file => [file.path, file]));
    const removed = new Set(onDisk.keys());
    const files: AuthorFileChange[] = [];
    for (const file of copy.baseline) {
      removed.delete(file.path);
      if (!editableWorkingFile(file.path)) continue;
      const previous = onDisk.get(file.path);
      if (previous === file && copy.changes[file.path] === disk.changes[file.path]) continue;
      const text = workingFileText(copy, file);
      if (previous && workingFileText(disk, previous) === text) continue;
      files.push({ path: file.path, expectedFileRevision: versions.get(file.path)?.fileRevision ?? null,
        file: { path: file.path, kind: 'json', bytes: new Blob([text]) } });
    }
    for (const path of removed) files.push({ path, expectedFileRevision: versions.get(path)!.fileRevision, file: null });
    const expected = preview.root ?? { head: 0, auxiliaryVersion: 0 };
    const head = expected.head + Number(files.length > 0);
    const fileVersions = new Map(preview.files.map(file => [file.path, file.fileRevision]));
    for (const file of files) {
      if (file.file) fileVersions.set(file.path, head);
      else fileVersions.delete(file.path);
    }
    const before = new Map((disk.fieldInputs ?? []).map(input => [fieldKey(input), input]));
    const after = new Map((copy.fieldInputs ?? []).map(input => [fieldKey(input), input]));
    const recovery: NonNullable<AuthorFileCommit['recovery']>[number][] = [];
    for (const [key, input] of before) {
      if (!after.has(key)) recovery.push({ kind: 'clear', address: fieldAddress(input) });
    }
    for (const [key, input] of after) {
      if (JSON.stringify(before.get(key)) === JSON.stringify(input)) continue;
      const baseFileRevision = fileVersions.get(input.path);
      if (baseFileRevision === undefined) throw new Error(`待修正输入的文件不存在：${input.path}`);
      recovery.push({ kind: 'set', input: { ...fieldAddress(input), rawInput: input.raw, original: input.original,
        baseRevision: head, baseFileRevision, updatedAt: Date.now() } });
    }
    if (!files.length && !recovery.length) return;
    const root = await author.save(preview, { expected, files, recovery });
    for (const { path, file } of files) {
      if (file) versions.set(path, { ...file, fileRevision: root.head });
      else versions.delete(path);
    }
    author.preview = { ...preview, root, files: [...versions.values()] };
    author.disk = copy;
  }

  capture(): ReadonlyMap<string, PackWorkingCopy> { return new Map(this.copies); }

  async freeze(): Promise<ReadonlyMap<string, PackWorkingCopy>> {
    const copies = this.capture();
    await Promise.all([...copies.values()].map(copy => this.flush(copy)));
    return copies;
  }
}
