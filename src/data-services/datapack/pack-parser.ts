import { readDeclaredProject } from './declared-project';
import type { ProjectDiagnostic } from './project-source';
import type { Datapack } from '../contracts/datapack';
import { parsePackManifest, type PackManifest } from './manifest';
import { mergeFragments, parseFragmentValue, type DatapackFragment } from './fragment-parser';
import { validateEntityFile } from './entity-file-layout';
import { openZipPackSource, PROJECT_LAYOUT_PATH, type PackSource } from './source';

import { SourceError, isPackImagePath, snapshotSource, type SourceSnapshot } from './source-snapshot';
export { isPackImagePath } from './source-snapshot';
const IMAGE_MIME: Record<string, string> = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.apng': 'image/apng',
  '.avif': 'image/avif', '.bmp': 'image/bmp', '.ico': 'image/x-icon',
};

export interface ParsedPack {
  manifest: PackManifest;
  datapack: Datapack;
  images: { path: string; url: string }[];
  jsonFileCount: number;
  ignoredCount: number;
}

type PackProgressReporter = (completed: number, total: number) => void;

export class PackParseError extends Error {
  readonly path?: string;
  constructor(message: string, path?: string, readonly diagnostics?: ProjectDiagnostic[]) {
    super(path ? '[' + path + '] ' + message : message);
    this.name = 'PackParseError';
    this.path = path;
  }
}

function mimeOfPath(path: string): string {
  return IMAGE_MIME[path.slice(path.lastIndexOf('.')).toLowerCase()] ?? 'application/octet-stream';
}

function base64Of(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

export async function readPackImage(entry: {path: string; read(): Promise<Uint8Array>}) {
  return { path: entry.path, url: 'data:' + mimeOfPath(entry.path) + ';base64,' + base64Of(await entry.read()) };
}

export async function parsePack(source: PackSource | SourceSnapshot, onProgress?: PackProgressReporter): Promise<ParsedPack> {
  return (await parsePackWithProject(source, onProgress)).parsed;
}

export async function parsePackWithProject(source: PackSource | SourceSnapshot, onProgress?: PackProgressReporter) {
  const snapshot = await snapshotSource(source);
  const { entries } = snapshot;
  if (snapshot.kind === 'file') throw new PackParseError('单文件仅供编辑。');
  const manifestEntry = entries.find(entry => entry.path === 'datapack.json');
  if (!manifestEntry) throw new SourceError('manifest', 'datapack.json', '缺少根目录 datapack.json。');
  const rawManifest = await manifestEntry.decode();
  if ((rawManifest as PackManifest | null)?.formatVersion === 2) {
    const project = await readDeclaredProject(snapshot, rawManifest, 'images');
    if (project.status !== 'complete' || !project.manifest) {
      const first = project.diagnostics[0];
      throw new PackParseError(first.message, first.path, project.diagnostics);
    }
    const images = await Promise.all(entries.filter(e => isPackImagePath(e.path)).map(readPackImage));
    const jsonFileCount = project.manifest.definitions!.length;
    const total = jsonFileCount + images.length + 2;
    onProgress?.(total, total);
    return { project, parsed: { manifest: project.manifest, datapack: project.datapack, images, jsonFileCount,
      ignoredCount: entries.length - 1 - jsonFileCount - images.length } };
  }
  if (entries.some(entry => entry.path === PROJECT_LAYOUT_PATH)) {
    throw new PackParseError('这是作者布局副本，请先生成旧版兼容发行包。', PROJECT_LAYOUT_PATH);
  }
  const jsonEntries = entries.filter(entry => entry.role === 'definition');
  const imageEntries = entries.filter(entry => isPackImagePath(entry.path));
  const total = jsonEntries.length + imageEntries.length + 2;
  let completed = 0;
  const advance = () => onProgress?.(++completed, total);
  onProgress?.(completed, total);
  const manifest = parsePackManifest(rawManifest, manifestEntry.path);
  advance();
  const ignoredCount = entries.length - 1 - jsonEntries.length - imageEntries.length;
  if (manifest.formatVersion) {
    const asset = entries.find(entry => !/\.json$/i.test(entry.path) && !entry.path.startsWith('assets/'));
    if (asset) throw new PackParseError('资产须位于 assets/。', asset.path);
  }
  if (jsonEntries.length === 0 && !manifest.formatVersion) throw new PackParseError('除 manifest 外未找到任何 .json 分片。');
  if (manifest.formatVersion) jsonEntries.sort((left, right) => left.path.localeCompare(right.path, 'en'));
  const fragments = await Promise.all(jsonEntries.map(async entry => {
    const raw = structuredClone(await entry.decode());
    if (manifest.formatVersion) {
      try { validateEntityFile(entry.path, raw, manifest.modName); }
      catch (error) { throw new PackParseError((error as Error).message, entry.path); }
    }
    const fragment = parseFragmentValue(entry.path, raw);
    advance();
    return fragment;
  }));
  const images = await Promise.all(imageEntries.map(async entry => {
    const image = await readPackImage(entry);
    advance();
    return image;
  }));
  await snapshot.verify();
  const datapack = mergePackFragments(fragments, manifest);
  advance();
  return { project: undefined, parsed: { manifest, datapack, images, jsonFileCount: jsonEntries.length, ignoredCount } };
}

export function mergePackFragments(fragments: readonly DatapackFragment[], manifest: PackManifest): Datapack {
  const datapack = { ...mergeFragments(fragments), modName: manifest.modName };
  if (manifest.formatVersion) return { ...datapack, name: manifest.name, version: manifest.version };
  if (datapack.name !== manifest.name || datapack.version !== manifest.version) {
    throw new PackParseError('manifest 与 Datapack 分片的 name/version 不一致。', 'datapack.json');
  }
  return datapack;
}

export async function parsePackFromZipBuffer(input: ArrayBuffer | Uint8Array | Blob, onProgress?: PackProgressReporter): Promise<ParsedPack> {
  return parsePack(await openZipPackSource(input), onProgress);
}

export async function parsePackFromZipFile(file: File | Blob, onProgress?: PackProgressReporter): Promise<ParsedPack> {
  return parsePackFromZipBuffer(file, onProgress);
}
