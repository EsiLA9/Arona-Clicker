import type { Datapack } from '../contracts/datapack';
import { parsePackManifest, type PackManifest } from './manifest';
import { mergeFragments, parseFragmentValue, type DatapackFragment } from './fragment-parser';
import { validateEntityFile } from './entity-file-layout';
import { openZipPackSource, PROJECT_LAYOUT_PATH, type PackSource } from './source';

const IMAGE_EXT_RE = /\.(png|jpe?g|gif|webp|svg|apng|avif|bmp|ico)$/i;
export const isPackImagePath = (path: string): boolean => IMAGE_EXT_RE.test(path);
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
  constructor(message: string, path?: string) {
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

async function readJson(entry: { path: string; read(): Promise<Uint8Array> }): Promise<unknown> {
  try {
    return JSON.parse(new TextDecoder().decode(await entry.read()));
  } catch (error) {
    if (error instanceof SyntaxError) throw new PackParseError('JSON 解析失败：' + error.message, entry.path);
    throw error;
  }
}

export async function parsePack(source: PackSource, onProgress?: PackProgressReporter): Promise<ParsedPack> {
  const entries = await source.list();
  if (entries.some(entry => entry.path === PROJECT_LAYOUT_PATH)) {
    throw new PackParseError('这是作者布局副本，请先生成旧版兼容发行包。', PROJECT_LAYOUT_PATH);
  }
  const manifestEntry = entries.find(entry => entry.path === 'datapack.json');
  if (!manifestEntry) throw new PackParseError('缺少根目录 datapack.json。', 'datapack.json');
  const jsonEntries = entries.filter(entry => entry.path !== 'datapack.json' && /\.json$/i.test(entry.path));
  const imageEntries = entries.filter(entry => isPackImagePath(entry.path));
  const total = jsonEntries.length + imageEntries.length + 2;
  let completed = 0;
  const advance = () => onProgress?.(++completed, total);
  onProgress?.(completed, total);
  const manifest = parsePackManifest(await readJson(manifestEntry), manifestEntry.path);
  advance();
  const ignoredCount = entries.length - 1 - jsonEntries.length - imageEntries.length;
  if (manifest.formatVersion) {
    const asset = entries.find(entry => !/\.json$/i.test(entry.path) && !entry.path.startsWith('assets/'));
    if (asset) throw new PackParseError('资产须位于 assets/。', asset.path);
  }
  if (jsonEntries.length === 0 && !manifest.formatVersion) throw new PackParseError('除 manifest 外未找到任何 .json 分片。');
  if (manifest.formatVersion) jsonEntries.sort((left, right) => left.path.localeCompare(right.path, 'en'));
  const fragments = await Promise.all(jsonEntries.map(async entry => {
    const raw = await readJson(entry);
    if (manifest.formatVersion) {
      try { validateEntityFile(entry.path, raw, manifest.modName); }
      catch (error) { throw new PackParseError((error as Error).message, entry.path); }
    }
    const fragment = parseFragmentValue(entry.path, raw);
    advance();
    return fragment;
  }));
  const images = await Promise.all(imageEntries.map(async entry => {
    const url = 'data:' + mimeOfPath(entry.path) + ';base64,' + base64Of(await entry.read());
    advance();
    return { path: entry.path, url };
  }));
  const datapack = mergePackFragments(fragments, manifest);
  advance();
  return { manifest, datapack, images, jsonFileCount: jsonEntries.length, ignoredCount };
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
