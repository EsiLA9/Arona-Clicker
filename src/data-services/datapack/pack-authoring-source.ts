import { assertAuthorJsonRewrite } from '../authoring/json-source';
import { declarationOrder } from './declarations';
import { isAuthorControl } from './author-organization';
import { DATAPACK_LIST_FIELDS, DATAPACK_SINGLETON_FIELDS, isListField, isSingletonField, parseFragmentValue } from './fragment-parser';
import { normalizeProjectPath } from './source-snapshot';
import { serializeArchiveJson } from '../archive/archive-writer';
import type { AuthorFile, AuthorPackRoot, AuthorPackSource, AuthorRecoveryInput } from './pack-file-storage';
import type { StoredPack } from './pack-manager';
import { isPackImagePath, parsePack, type ParsedPack } from './pack-parser';
import { validateAuthorPaths } from './pack-file-storage';
import { snapshotSource } from './source-snapshot';
import { FolderPackSource, openZipPackSource, type PackSource } from './source';

export interface PreparedPackImport {
  readonly archive: Blob;
  readonly files: readonly AuthorFile[];
  readonly parsed: ParsedPack;
}

export interface AuthorPackPreview {
  readonly recordId: string;
  readonly root?: AuthorPackRoot;
  /** Proposed only for a new lazy root. The first directory CAS must claim it. */
  readonly proposedRecordEpoch?: string;
  readonly recordDigest?: string;
  readonly recovery?: readonly AuthorRecoveryInput[];
  readonly source: AuthorPackSource;
  readonly files: readonly (AuthorFile & { readonly fileRevision: number })[];
  readonly baselineFiles?: AuthorPackPreview['files'];
}

/** JSZip indexes by name. Check the directory count before trusting that index. */
function zipEntryCount(bytes: ArrayBuffer): number {
  const data = new DataView(bytes);
  for (let end = data.byteLength - 22; end >= Math.max(0, data.byteLength - 22 - 0xffff); end--) {
    if (data.getUint32(end, true) !== 0x06054b50 || end + 22 + data.getUint16(end + 20, true) !== data.byteLength) continue;
    const count = data.getUint16(end + 10, true);
    if (count !== 0xffff) return count;
    const locator = end - 20;
    if (locator < 0 || data.getUint32(locator, true) !== 0x07064b50) return count;
    const offset = Number(data.getBigUint64(locator + 8, true));
    if (offset <= locator - 56 && data.getUint32(offset, true) === 0x06064b50) {
      const largeCount = Number(data.getBigUint64(offset + 32, true));
      if (Number.isSafeInteger(largeCount)) return largeCount;
    }
    break;
  }
  throw new Error('ZIP 缺少可验证的文件目录。');
}

export async function preparePackImport(archive: Blob, onProgress?: (completed: number, total: number) => void): Promise<PreparedPackImport> {
  return prepareRuntimeImport(archive, await extractPackFiles(archive), onProgress);
}

export async function extractPackFiles(archive: Blob): Promise<AuthorFile[]> {
  const bytes = await archive.arrayBuffer();
  const count = zipEntryCount(bytes);
  const source = await openZipPackSource(bytes, true);
  if (source.entryCount !== count) throw new Error('ZIP 包含重复或冲突的文件路径。');
  return readPackSourceFiles(source);
}

export async function readPackSourceFiles(source: PackSource): Promise<AuthorFile[]> {
  const snapshot = await snapshotSource(source);
  const { entries } = snapshot;
  const paths = entries.map(entry => entry.path);
  validateAuthorPaths(paths);
  const files = await Promise.all(entries.map(async (entry, index): Promise<AuthorFile> => {
    const path = paths[index];
    const kind = /\.json$/i.test(path) ? 'json' : isPackImagePath(path) ? 'asset' : 'other';
    return { path, kind, bytes: new Blob([new Uint8Array(await entry.read())]) };
  }));
  await snapshot.verify();
  return files;
}

export async function prepareRuntimeImport(archive: Blob, files: readonly AuthorFile[],
  onProgress?: (completed: number, total: number) => void): Promise<PreparedPackImport> {
  const parsed = await parsePack(new FolderPackSource(files.map(file => ({
    path: file.path, read: async () => new Uint8Array(await file.bytes.arrayBuffer()),
  })), true), onProgress);
  return { archive, files, parsed };
}

function jsonFile(path: string, value: unknown): AuthorFile {
  return { path, kind: 'json', bytes: new Blob([serializeArchiveJson(value)]) };
}

/** A provenance claim is not disproved by a missing file. Never replace it with inferred JSON. */
export function expectsAuthorSource(pack: StoredPack): boolean {
  return Boolean(pack.authorFiles || pack.authorRecordEpoch || pack.sourcePath || pack.sourcePackRecordId
    || pack.sourceKind === 'zip' || pack.sourceKind === 'folder' || pack.sourceKind === 'file');
}

/** One ordinary fragment per populated table, without pretending to recover names/comments. */
export function planGeneratedAuthorFiles(pack: StoredPack): AuthorFile[] {
  if (expectsAuthorSource(pack)) throw new Error(`记录 ${pack.id} 的原始源文件不可读取；不会生成替代文件。`);
  const { datapack, manifest } = pack;
  const unsupported = Object.entries(datapack).filter(([field, value]) => value !== undefined
    && !['name', 'version', 'modName', 'extras'].includes(field) && !isListField(field) && !isSingletonField(field));
  if (unsupported.length) throw new Error(`解析记录含无法分册的字段：${unsupported.map(([field]) => field).sort().join('、')}。`);
  const definitions: AuthorFile[] = [];
  for (const table of [...DATAPACK_LIST_FIELDS, ...DATAPACK_SINGLETON_FIELDS]) {
    const value: unknown = datapack[table];
    if (value === undefined || Array.isArray(value) && value.length === 0) continue;
    const path = `${table}/${table}.json`;
    const fragment = { [table]: value };
    parseFragmentValue(path, fragment);
    definitions.push(jsonFile(path, fragment));
  }
  if (datapack.extras !== undefined && Object.keys(datapack.extras).length) {
    definitions.push(jsonFile('metadata/extras.json', { extras: datapack.extras }));
  }
  const paths = ['datapack.json', ...definitions.map(file => file.path)];
  for (const { path } of pack.images) {
    if (isAuthorControl(path) || !isPackImagePath(path)) throw new Error(`资产路径非法或为保留名称：${path}`);
    paths.push(path);
  }
  validateAuthorPaths(paths.map(path => normalizeProjectPath(path).normalize('NFC').toLowerCase()));
  const order = declarationOrder(datapack);
  return [jsonFile('datapack.json', { ...manifest, formatVersion: 2, definitions: definitions.map(file => file.path), order }), ...definitions];
}

export async function generateAuthorFiles(pack: StoredPack): Promise<AuthorFile[]> {
  const files = planGeneratedAuthorFiles(pack);
  for (const { path, url } of [...pack.images].sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0)) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`无法读取包记录中的资产：${path}`);
    files.push({ path, kind: 'asset', bytes: await response.blob() });
  }
  // Use the same scope, ordering and asset references as ordinary ZIP loading.
  await parsePack(new FolderPackSource(files.map(file => ({
    path: file.path, read: async () => new Uint8Array(await file.bytes.arrayBuffer()),
  })), true));
  return files;
}

export async function forkAuthorFiles(files: readonly AuthorFile[], target: Pick<StoredPack, 'manifest'>): Promise<AuthorFile[]> {
  const manifest = files.find(file => file.path === 'datapack.json');
  if (!manifest) throw new Error('原始源文件缺少 datapack.json。');
  const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await manifest.bytes.arrayBuffer());
  const raw = JSON.parse(text.replace(/^\uFEFF/, ''));
  if (raw.name === target.manifest.name && raw.version === target.manifest.version) return [...files];
  // Current fragments derive identity from the manifest. Even private JSON may
  // contain a name/version unrelated to pack identity; never rewrite it during a fork.
  assertAuthorJsonRewrite(text.replace(/^\uFEFF/, ''), manifest.path);
  return files.map(file => file === manifest ? jsonFile(file.path,
    { ...raw, name: target.manifest.name, version: target.manifest.version }) : file);
}
