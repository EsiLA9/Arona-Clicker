import {collectDefinitionReferences} from '../registry/runtime-content-reference-rules';
import {nodeArtPicturePath} from '../contracts/map-node-art-migration';
import {isZipPicSrc, zipPathOf} from '../contracts/pic';
import { assertAuthorJsonRewrite } from '../authoring/json-source';
import { declarationOrder } from './declarations';
import { isAuthorControl } from './author-organization';
import { planEntityFragments } from './entity-file-layout';
import { normalizeProjectPath } from './source-snapshot';
import { serializeArchiveJson } from '../archive/archive-writer';
import type { AuthorFile, AuthorPackRoot, AuthorPackSource, AuthorRecoveryInput } from './pack-file-storage';
import type { StoredPack } from './pack-record';
import { isPackImagePath, parsePack, type ParsedPack } from './pack-parser';
import { validateAuthorPaths } from './pack-file-storage';
import { snapshotSource } from './source-snapshot';
import { FolderPackSource, openZipPackSource, type PackSource } from './source';

export interface PreparedPackImport {
  readonly archive: Blob;
  readonly files: readonly AuthorFile[];
  readonly parsed: ParsedPack;
}

import type { AuthorPackPreview } from './author-pack-preview';
export type { AuthorPackPreview } from './author-pack-preview';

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

// Reconstruct values only; never infer missing source paths or comments.
export function planGeneratedAuthorFiles(pack: StoredPack): AuthorFile[] {
  if (expectsAuthorSource(pack)) throw new Error(`记录 ${pack.id} 的原始源文件不可读取；不会生成替代文件。`);
  const { datapack, manifest } = pack;
  const definitions = planEntityFragments(datapack).map(({path,value})=>jsonFile(path,value));
  const paths = ['datapack.json', ...definitions.map(file => file.path)];
  for (const { path } of pack.images) {
    if (isAuthorControl(path) || !isPackImagePath(path)) throw new Error(`资产路径非法或为保留名称：${path}`);
    paths.push(path);
  }
  validateAuthorPaths(paths.map(path => normalizeProjectPath(path).normalize('NFC').toLowerCase()));
  const order = declarationOrder(datapack);
  return [jsonFile('datapack.json', { ...manifest, formatVersion: 2, definitions: definitions.map(file => file.path), order }), ...definitions];
}

/** Built-in compiled carriers use local URLs; generated author sources use actual package bytes. */
export type ReadGeneratedPicture = (source:string) => Promise<string>;
async function generatedPictureMaterial(pack:StoredPack, readLocal?:ReadGeneratedPicture):Promise<StoredPack> {
  if (expectsAuthorSource(pack) || !readLocal || !['builtin','bundle'].includes(pack.sourceKind)) return pack;
  const images=new Map(pack.images.map(image=>[image.path,image.url] as const));
  const mapped=new Map<string,string>();
  const pics=[];
  for(const pic of pack.datapack.pics??[]){
    const source=pic.src;
    if(!source.startsWith('/src/data/')){pics.push(pic);continue;}
    let path=mapped.get(source);
    if(!path){
      path=normalizeProjectPath('images/'+source.slice('/src/data/'.length));
      if(!isPackImagePath(path)||!path.startsWith('images/'))throw new Error('Invalid built-in picture source: '+source);
      const url=images.get(source)??await readLocal(source);
      if(!/^data:image\//i.test(url))throw new Error('Built-in picture bytes unavailable: '+source);
      if(images.has(path)&&images.get(path)!==url)throw new Error('Conflicting generated asset: '+path);
      images.delete(source);images.set(path,url);mapped.set(source,path);
    }
    pics.push({...pic,src:'zip:'+path});
  }
  return mapped.size?{...pack,datapack:{...pack.datapack,pics},images:[...images].map(([path,url])=>({path,url}))}:pack;
}

export async function generateAuthorFiles(pack: StoredPack, readLocal?:ReadGeneratedPicture): Promise<AuthorFile[]> {
  pack=await generatedPictureMaterial(pack,readLocal);
  const files = planGeneratedAuthorFiles(pack);
  const imagePaths = new Set(pack.images.map(image=>image.path));
  for (const pic of pack.datapack.pics ?? []) {
    if (isZipPicSrc(pic.src) && !imagePaths.has(zipPathOf(pic.src))) {
      const refs=Object.entries(pack.datapack).flatMap(([table,rows])=>(Array.isArray(rows)?rows:[rows]).flatMap(row=>
        collectDefinitionReferences({definitionKind:table,fullId:row?.id??null},row,[])
          .filter(ref=>ref.value===pic.id).map(ref=>({table,path:ref.path}))));
      if(refs.length&&refs.every(ref=>nodeArtPicturePath(ref.table,ref.path)))continue;
      throw new Error(`Missing Pic asset: ${pic.id} -> ${zipPathOf(pic.src)}`);
    }
  }
  if (pack.manifest.icon && !imagePaths.has(pack.manifest.icon)) throw new Error('Missing pack icon: '+pack.manifest.icon);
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
