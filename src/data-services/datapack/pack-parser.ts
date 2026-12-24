import { readDeclaredProject, type DeclaredProjectOverlay } from './declared-project';
import { formatProjectDiagnostic, type ProjectDiagnostic } from './project-contract';
import type { Datapack } from '../contracts/datapack';
import type { PackManifest } from './manifest';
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
    const first=diagnostics?.[0];
    super(first && first.path===path && first.message===message
      ? formatProjectDiagnostic(first) : path ? '[' + path + '] ' + message : message);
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

export async function parsePackWithProject(source: PackSource | SourceSnapshot, onProgress?: PackProgressReporter,
  overlay?: DeclaredProjectOverlay) {
  const snapshot = await snapshotSource(source);
  const { entries } = snapshot;
  if (snapshot.kind === 'file') throw new PackParseError('单文件仅供编辑。');
  const manifestEntry = entries.find(entry => entry.path === 'datapack.json');
  if (!manifestEntry) throw new SourceError('manifest', 'datapack.json', '缺少根目录 datapack.json。');
  const rawManifest = await manifestEntry.decode();
  if ((rawManifest as PackManifest | null)?.formatVersion !== 2) {
    if (entries.some(entry => entry.path === PROJECT_LAYOUT_PATH)) throw new PackParseError('作者布局副本不能直接安装。', PROJECT_LAYOUT_PATH);
    throw new PackParseError('仅支持 formatVersion 2，请先转换包清单。', manifestEntry.path);
  }
  const imageEntries = entries.filter(entry => isPackImagePath(entry.path));
  const paths = (rawManifest as PackManifest).definitions;
  const total = (Array.isArray(paths) ? paths.length : 0) + imageEntries.length + 2;
  let completed = 0;
  const advance = () => onProgress?.(++completed, total);
  onProgress?.(completed, total);
  advance();
  const project = await readDeclaredProject(snapshot, rawManifest, 'images', advance, overlay);
  if (project.status !== 'complete' || !project.manifest) {
    const first = project.diagnostics[0];
    throw new PackParseError(first.message, first.path, project.diagnostics);
  }
  const images = await Promise.all(imageEntries.map(readPackImage));
  const jsonFileCount = project.manifest.definitions!.length;
  advance();
  return { project, parsed: { manifest: project.manifest, datapack: project.datapack, images, jsonFileCount,
    ignoredCount: entries.length - 1 - jsonFileCount - images.length } };
}

export async function parsePackFromZipBuffer(input: ArrayBuffer | Uint8Array | Blob, onProgress?: PackProgressReporter): Promise<ParsedPack> {
  return parsePack(await openZipPackSource(input), onProgress);
}

export async function parsePackFromZipFile(file: File | Blob, onProgress?: PackProgressReporter): Promise<ParsedPack> {
  return parsePackFromZipBuffer(file, onProgress);
}
