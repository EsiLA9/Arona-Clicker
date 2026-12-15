import { normalizeArchivePath } from '../archive/archive-writer';
import type { PackEntry, PackSource } from './source';
import { PROJECT_LAYOUT_PATH } from './source';

export const isPackImagePath = (path: string): boolean => /\.(png|jpe?g|gif|webp|svg|apng|avif|bmp|ico)$/i.test(path);

function roleOf(path: string, kind: PackSource['kind']) {
  if (kind === 'file') return 'definition';
  if (path === PROJECT_LAYOUT_PATH) return 'layout';
  if (path === 'datapack.json') return 'manifest';
  if (/\.json$/i.test(path)) return 'definition';
  if (isPackImagePath(path) || /\.(mp3|ogg|wav|m4a|webm|mp4)$/i.test(path)) return 'asset';
  return 'other';
}

export class SourceError extends Error {
  constructor(readonly code: 'path' | 'collision' | 'changed' | 'json' | 'manifest', readonly path: string, message: string) {
    super('[' + path + '] ' + message);
  }
}

const immutableDocuments = new WeakSet<object>();
export function isFrozenDocument(value: object): boolean {
  return immutableDocuments.has(value);
}
export function freezeDocument(value: unknown): unknown {
  if (value && typeof value === 'object' && !isFrozenDocument(value)) {
    immutableDocuments.add(value);
    Object.freeze(value);
    for (const nested of Object.values(value)) freezeDocument(nested);
  }
  return value;
}

export interface SourceCounts {
  enumerations: number;
  byteReads: number;
  decodes: number;
  objectReads: number;
}

/** Internal fixed-source reuse. The producer is always this module's decoder. */
export type DocumentMemo = (path: string, decode: () => Promise<unknown>) => Promise<unknown>;

function capture(counts: SourceCounts, entry: PackEntry, role: ReturnType<typeof roleOf>, fixed: boolean,
  sealed: () => boolean, memo?: DocumentMemo) {
  const path = entry.path;
  let bytes: Promise<Uint8Array> | undefined;
  let decoded: Promise<unknown> | undefined;
  function read() {
    if (!bytes && sealed()) return Promise.reject(new SourceError('changed', path, '未固定的资产须在新请求中读取。'));
    return bytes ??= Promise.resolve().then(() => { counts.byteReads++; return entry.read(); }).then(value => new Uint8Array(value));
  }
  async function decode() {
    try {
      if (fixed && entry.readJson) {
        counts.objectReads++;
        const value = entry.readJson();
        return value && typeof value === 'object' && isFrozenDocument(value) ? value : structuredClone(value);
      }
      const text = new TextDecoder('utf-8', { fatal: true }).decode(await read());
      counts.decodes++;
      return JSON.parse(text) as unknown;
    } catch (error) {
      if (error instanceof SyntaxError) throw new SourceError('json', path, 'JSON 解析失败：' + error.message);
      throw error;
    }
  }
  const produce = () => decode().then(freezeDocument);
  return Object.freeze({ path, originalPath: entry.originalPath ?? path, comparisonKey: path.toLowerCase(), role,
    read: async () => (await read()).slice(),
    decode: () => decoded ??= memo && !entry.readJson ? memo(path, produce) : produce(),
    hasBytes: () => !!bytes });
}

export interface SourceSnapshot {
  readonly counts: Readonly<SourceCounts>;
  readonly kind: PackSource['kind'];
  readonly entries: readonly ReturnType<typeof capture>[];
  readonly revision?: string | number;
  verify(): Promise<void>;
}

const sourceBySnapshot = new WeakMap<SourceSnapshot, PackSource>();

export function isSnapshotOf(snapshot: SourceSnapshot, source: PackSource): boolean {
  return sourceBySnapshot.get(snapshot) === source;
}

function paths(entries: PackEntry[]) {
  const seen = new Set<string>();
  for (const {path, originalPath = path} of entries) {
    try {
      if (normalizeProjectPath(originalPath) !== path) throw new Error('文件路径越界。');
    } catch (error) { throw new SourceError('path', path, String(error)); }
    const key = path.toLowerCase();
    if (seen.has(key)) throw new SourceError('collision', path, '文件路径重复或大小写冲突。');
    seen.add(key);
  }
  return entries;
}

/** Mutable sources without a revision are verified by a second observation at publication. */
export async function snapshotSource(source: PackSource | SourceSnapshot, memo?: DocumentMemo): Promise<SourceSnapshot> {
  if ('entries' in source && 'verify' in source) return source;
  const revision = source.revision?.();
  const fixed = source.fixed === true;
  let sealed = false;
  let verification: Promise<void> | undefined;
  const counts = { enumerations: 1, byteReads: 0, decodes: 0, objectReads: 0 };
  const entries = Object.freeze(paths(await source.list()).map(entry =>
    capture(counts, entry, roleOf(entry.path, source.kind), fixed, () => sealed, fixed ? memo : undefined)));
  const changed = (path: string) => new SourceError('changed', path, '读取期间来源版本已变化，请重新读取。');
  const checkVersion = () => { if (source.revision?.() !== revision) throw changed('.'); };
  checkVersion();
  const verifyBytes = async () => {
    sealed = true;
    counts.enumerations++;
    const current = new Map(paths(await source.list()).map(entry => [entry.path, entry]));
    if (current.size !== entries.length) throw changed('.');
    for (const entry of entries) {
      const next = current.get(entry.path);
      if (!next) throw changed(entry.path);
      if (!entry.hasBytes()) continue;
      const original = await entry.read();
      counts.byteReads++;
      const now = await next.read();
      if (original.length !== now.length || original.some((byte, i) => byte !== now[i])) throw changed(entry.path);
    }
  };
  const snapshot: SourceSnapshot = Object.freeze({
    kind: source.kind, entries, revision, get counts() { return { ...counts }; },
    async verify() {
      checkVersion();
      if (!fixed && revision === undefined) await (verification ??= verifyBytes());
    },
  });
  sourceBySnapshot.set(snapshot, source);
  return snapshot;
}

export function normalizeProjectPath(path: string): string {
  const normalized = normalizeArchivePath(path);
  if (normalized.split('/').some(part => /[<>:"|?*\x00-\x1f]|[. ]$/u.test(part)
    || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part))) {
    throw new Error('路径包含不可移植的文件名。');
  }
  return normalized;
}
