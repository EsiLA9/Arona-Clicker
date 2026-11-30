import { normalizeArchivePath, serializeArchiveJson } from '../archive/archive-writer';
import { parsePack } from './pack-parser';
import { storedPackContentDigest, type StoredPack } from './pack-manager';
import { FolderPackSource, type PackSource } from './source';

export interface WorkingFile {
  readonly path: string;
  readonly content: string | Uint8Array;
}

export interface PackWorkingCopy {
  readonly originalId: string;
  readonly recordId: string;
  readonly source: 'zip' | 'generated';
  readonly sourceVersion?: string;
  readonly baseline: readonly WorkingFile[];
  readonly changes: Readonly<Record<string, string>>;
  readonly revision: number;
}

export interface WorkingCopyStore {
  loadWorkingCopies(): Promise<readonly PackWorkingCopy[]>;
  saveWorkingCopy(copy: PackWorkingCopy, expectedRevision: number | null): Promise<void>;
}

const decoder = new TextDecoder();
const encoder = new TextEncoder();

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
    read: async () => Object.prototype.hasOwnProperty.call(copy.changes, file.path) || typeof file.content === 'string'
      ? encoder.encode(workingFileText(copy, file)) : file.content,
  })));
}

export async function buildWorkingPack(copy: PackWorkingCopy, record: StoredPack): Promise<StoredPack> {
  try {
    const parsed = await parsePack(asSource(copy));
    if (parsed.manifest.modName !== record.manifest.modName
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
  private readonly undoHistory = new Map<string, Array<{ path: string; text: string }>>();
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
    const copy = this.copies.get(id);
    const file = copy?.baseline.find(entry => entry.path === path);
    if (!copy || !file || !editableWorkingFile(path)) throw new Error('此工作文件不可编辑。');
    const before = workingFileText(copy, file);
    if (before === text) return copy;
    const history = this.undoHistory.get(id) ?? [];
    history.push({ path, text: before });
    if (history.length > 30) history.shift();
    this.undoHistory.set(id, history);
    return this.replace(copy, path, text);
  }

  undo(id: string): { copy: PackWorkingCopy; path: string } | undefined {
    const copy = this.copies.get(id);
    const last = this.undoHistory.get(id)?.pop();
    if (copy && last) return { copy: this.replace(copy, last.path, last.text), path: last.path };
  }

  private replace(copy: PackWorkingCopy, path: string, text: string): PackWorkingCopy {
    const next = { ...copy, changes: { ...copy.changes, [path]: text }, revision: copy.revision + 1 };
    this.copies.set(copy.recordId, next);
    return next;
  }

  flush(copy: PackWorkingCopy): Promise<void> {
    const { recordId } = copy;
    const previous = this.writes.get(recordId);
    const task = (previous?.catch(() => {}) ?? Promise.resolve()).then(async () => {
      const expected = this.persisted.get(recordId) ?? null;
      if (expected !== null && expected >= copy.revision) return;
      if (!this.store) throw new Error('工作文件存储不可用。');
      await this.store.saveWorkingCopy(copy, expected);
      this.persisted.set(recordId, copy.revision);
    });
    this.writes.set(recordId, task);
    void task.finally(() => { if (this.writes.get(recordId) === task) this.writes.delete(recordId); }).catch(() => {});
    return task;
  }

  async freeze(): Promise<ReadonlyMap<string, PackWorkingCopy>> {
    const copies = new Map(this.copies);
    await Promise.all([...copies.values()].map(copy => this.flush(copy)));
    return copies;
  }
}
