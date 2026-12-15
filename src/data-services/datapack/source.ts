import type JSZip from 'jszip';

export const PROJECT_LAYOUT_PATH = '.datapack-layout';

export interface PackEntry {
  path: string;
  originalPath?: string;
  read(): Promise<Uint8Array>;
  readJson?(): unknown;
}

export interface PackSource {
  /** Every listed reader is pinned to immutable bytes for this request, including lazy assets. */
  readonly fixed?: boolean;
  /** Must change on any edit, including deletion followed by recreation. */
  revision?(): string | number;
  readonly kind: 'file' | 'folder' | 'zip';
  list(): Promise<PackEntry[]>;
}

export class SingleFilePackSource implements PackSource {
  readonly kind = 'file' as const;

  constructor(private readonly entry: PackEntry) {}

  async list(): Promise<PackEntry[]> { return [this.entry]; }
}

/** 将构建资源或浏览器文件提供的相对条目视为展开的包目录。 */
export class FolderPackSource implements PackSource {
  readonly kind = 'folder' as const;

  constructor(private readonly entries: readonly PackEntry[], readonly fixed = false) {}

  async list(): Promise<PackEntry[]> {
    return this.entries.map(entry => ({ path: entry.path, originalPath: entry.originalPath, read: () => entry.read(),
      ...(entry.readJson && { readJson: () => entry.readJson!() }) }));
  }
}

/** 将 ZIP 视为不可变虚拟文件夹，向上层提供统一条目读取接口。 */
export class ZipPackSource implements PackSource {
  readonly fixed = true;
  readonly kind = 'zip' as const;

  constructor(private readonly zip: JSZip) {}

  get entryCount(): number { return Object.keys(this.zip.files).length; }

  async list(): Promise<PackEntry[]> {
    const entries: PackEntry[] = [];
    this.zip.forEach((path, file) => {
      if (file.dir || path.endsWith('/')) return;
      entries.push({
        path,
        originalPath: file.unsafeOriginalName,
        read: () => file.async('uint8array'),
      });
    });
    return entries;
  }
}

export async function openZipPackSource(input: ArrayBuffer | Uint8Array | Blob, checkCRC32 = false): Promise<ZipPackSource> {
  const { default: JSZip } = await import('jszip');
  return new ZipPackSource(await JSZip.loadAsync(input, { checkCRC32 }));
}
