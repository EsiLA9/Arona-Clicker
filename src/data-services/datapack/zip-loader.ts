import type { Datapack } from '../contracts/datapack';
import type JSZip from 'jszip';
import { PROJECT_LAYOUT_PATH, ZipPackSource } from './source';
import { mergeFragments, parseFragmentValue } from './fragment-parser';
import { isPackImagePath, snapshotSource } from './source-snapshot';
import { readPackImage } from './pack-parser';

export { DATAPACK_LIST_FIELDS, type DatapackListField } from './fragment-parser';

export class ZipLoadError extends Error {
  readonly path?: string;
  constructor(message: string, path?: string) {
    super(path !== undefined ? '[' + path + '] ' + message : message);
    this.name = 'ZipLoadError';
    this.path = path;
  }
}

export interface ZipLoadResult {
  datapack: Datapack;
  jsonFileCount: number;
  ignoredCount: number;
  images: { path: string; url: string }[];
}

export async function loadDatapackFromZip(zip: JSZip): Promise<ZipLoadResult> {
  const source = new ZipPackSource(zip);
  const { entries } = await snapshotSource(source);
  if (entries.some(entry => entry.path === PROJECT_LAYOUT_PATH)) {
    throw new ZipLoadError('这是作者布局副本，请先生成旧版兼容发行包。', PROJECT_LAYOUT_PATH);
  }
  const jsonEntries = entries.filter(entry => /\.json$/i.test(entry.path));
  const imageEntries = entries.filter(entry => isPackImagePath(entry.path));
  const ignoredCount = entries.length - jsonEntries.length - imageEntries.length;
  if (jsonEntries.length === 0) {
    throw new ZipLoadError('压缩包内未找到任何 .json 文件' + (ignoredCount > 0 ? '（另有 ' + ignoredCount + ' 个非 json 文件被忽略）' : '') + '。');
  }
  try {
    const fragments = await Promise.all(jsonEntries.map(async entry =>
      parseFragmentValue(entry.path, structuredClone(await entry.decode()))));
    const images = await Promise.all(imageEntries.map(readPackImage));
    return { datapack: mergeFragments(fragments), jsonFileCount: jsonEntries.length, ignoredCount, images };
  } catch (error) {
    throw new ZipLoadError(error instanceof Error ? error.message : String(error));
  }
}

export async function loadDatapackFromZipBuffer(input: ArrayBuffer | Uint8Array | Blob): Promise<ZipLoadResult> {
  const { default: ZipLibrary } = await import('jszip');
  return loadDatapackFromZip(await ZipLibrary.loadAsync(input));
}

export async function loadDatapackFromZipFile(file: File | Blob): Promise<ZipLoadResult> {
  return loadDatapackFromZipBuffer(file);
}
