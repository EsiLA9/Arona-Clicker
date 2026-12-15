import { declarationKey, usesManifestOrder } from './declarations';
import { DATAPACK_LIST_FIELDS } from './fragment-parser';
import { serializeArchiveJson } from '../archive/archive-writer';
import type { AuthorFile, AuthorPackRoot, AuthorPackSource, AuthorRecoveryInput } from './pack-file-storage';
import type { StoredPack } from './pack-manager';
import { isPackImagePath, parsePack, type ParsedPack } from './pack-parser';
import { validateAuthorPaths } from './pack-file-storage';
import { snapshotSource } from './source-snapshot';
import { FolderPackSource, openZipPackSource } from './source';

export interface PreparedPackImport {
  readonly archive: Blob;
  readonly files: readonly AuthorFile[];
  readonly parsed: ParsedPack;
}

export interface AuthorPackPreview {
  readonly recordId: string;
  readonly root?: AuthorPackRoot;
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
  const { entries } = await snapshotSource(source);
  const paths = entries.map(entry => entry.path);
  validateAuthorPaths(paths);
  return Promise.all(entries.map(async (entry, index): Promise<AuthorFile> => {
    const path = paths[index];
    const kind = /\.json$/i.test(path) ? 'json' : isPackImagePath(path) ? 'asset' : 'other';
    return { path, kind, bytes: new Blob([new Uint8Array(await entry.read())]) };
  }));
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

export async function generateAuthorFiles(pack: StoredPack): Promise<AuthorFile[]> {
  const assets = await Promise.all(pack.images.map(async ({ path, url }): Promise<AuthorFile> => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`无法读取包记录中的资产：${path}`);
    return { path, kind: 'asset', bytes: await response.blob() };
  }));
  if (pack.manifest.formatVersion === 2) {
    const order: Record<string, string[]> = {};
    for (const table of DATAPACK_LIST_FIELDS) {
      const rows = pack.datapack[table];
      if (!rows?.length || !usesManifestOrder(table)) continue;
      order[table] = rows.map(row => {
        const key = declarationKey(table, row);
        if (!key) throw new Error(table + ' 声明缺少稳定键。');
        return key;
      });
    }
    const path = 'content.json';
    return [jsonFile('datapack.json', { ...pack.manifest, definitions: [path], order }),
      jsonFile(path, pack.datapack), ...assets];
  }
  return [jsonFile('datapack.json', pack.manifest),
    ...(!pack.manifest.formatVersion ? [jsonFile('content.json', pack.datapack)] : []), ...assets];
}

export async function forkAuthorFiles(files: readonly AuthorFile[], target: Pick<StoredPack, 'manifest'>): Promise<AuthorFile[]> {
  return Promise.all(files.map(async file => {
    if (file.path === 'datapack.json') {
      const raw = JSON.parse(await file.bytes.text());
      return raw.name === target.manifest.name && raw.version === target.manifest.version
        ? file
        : jsonFile(file.path, { ...raw, name: target.manifest.name, version: target.manifest.version });
    }
    if (file.kind !== 'json') return file;
    let raw;
    const text = await file.bytes.text();
    try { raw = JSON.parse(text); }
    catch { return file; }
    const nameChanged = typeof raw?.name === 'string' && raw.name !== target.manifest.name;
    const versionChanged = typeof raw?.version === 'string' && raw.version !== target.manifest.version;
    return nameChanged || versionChanged
      ? jsonFile(file.path, { ...raw, ...(nameChanged && { name: target.manifest.name }),
        ...(versionChanged && { version: target.manifest.version }) })
      : file;
  }));
}
