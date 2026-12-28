import { jsonArchiveEntry, writeZipArchive, type ArchiveEntry } from '../archive/archive-writer';
import type { AuthorFile, AuthorPackPredecessor, AuthorRecoveryInput } from './pack-file-storage';
import { parsePackManifest, type PackManifest } from './manifest';
import { extractPackFiles, prepareRuntimeImport, type PreparedPackImport } from './pack-authoring-source';
import type { AuthorPackPreview } from './author-pack-preview';
import { validateAuthorPaths } from './pack-file-storage';

const manifestPath = 'editing-package.json';
const recoveryPath = 'recovery/fields.json';

export interface PreparedEditableArchive {
  readonly manifest: PackManifest;
  readonly baselineManifest: PackManifest;
  readonly files: readonly AuthorFile[];
  readonly baseline: readonly AuthorFile[];
  readonly recovery: readonly AuthorRecoveryInput[];
  readonly sourceRecordId: string;
  readonly archiveExportedAt?: string;
  readonly sourceRevision: number;
  readonly predecessor?: AuthorPackPredecessor;
}

function validRecovery(value: unknown): value is AuthorRecoveryInput {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<AuthorRecoveryInput>;
  return typeof item.path === 'string' && typeof item.table === 'string' && typeof item.declarationId === 'string'
    && typeof item.fieldPath === 'string' && item.fieldPath.startsWith('/') && typeof item.rawInput === 'string'
    && Number.isSafeInteger(item.baseRevision) && Number.isSafeInteger(item.baseFileRevision) && typeof item.updatedAt === 'number'
    && (item.original === undefined || typeof item.original === 'string');
}

async function packManifest(files: readonly AuthorFile[]): Promise<PackManifest> {
  const manifest = files.find(file => file.path === 'datapack.json');
  if (!manifest) throw new Error('编辑归档缺少 datapack.json。');
  const parsed = parsePackManifest(JSON.parse(await manifest.bytes.text()));
  if (parsed.formatVersion !== 2) throw new Error('编辑归档内的 datapack.json 必须使用 formatVersion 2。');
  return parsed;
}

export async function prepareLibraryImport(archive: Blob, progress?: (completed: number, total: number) => void):
Promise<{ kind: 'runtime'; prepared: PreparedPackImport } | { kind: 'editable'; prepared: PreparedEditableArchive }> {
  const records = await extractPackFiles(archive);
  const descriptor = records.find(file => file.path === manifestPath);
  if (!descriptor) return { kind: 'runtime', prepared: await prepareRuntimeImport(archive, records, progress) };
  const metadata = JSON.parse(await descriptor.bytes.text());
  if (metadata?.formatVersion !== 1 || typeof metadata.recordId !== 'string'
    || !Number.isSafeInteger(metadata.savedRevision) || metadata.savedRevision < 0) {
    throw new Error('编辑归档描述无效或版本不受支持。');
  }
  if (records.some(file => file.path !== manifestPath && file.path !== recoveryPath
    && !file.path.startsWith('files/') && !file.path.startsWith('baseline/'))) {
    throw new Error('编辑归档包含未声明的路径。');
  }
  const group = (prefix: string) => records.filter(file => file.path.startsWith(prefix))
    .map(file => ({ ...file, path: file.path.slice(prefix.length) }));
  const files = group('files/');
  const baseline = group('baseline/');
  validateAuthorPaths(files.map(file => file.path));
  validateAuthorPaths(baseline.map(file => file.path));
  const [manifest, baselineManifest] = await Promise.all([packManifest(files), packManifest(baseline)]);
  if (baselineManifest.modName !== manifest.modName) throw new Error('编辑归档的当前文件与基线属于不同 Mod。');
  const fieldFile = records.find(file => file.path === recoveryPath);
  const recovery: unknown = fieldFile ? JSON.parse(await fieldFile.bytes.text()) : [];
  if (!Array.isArray(recovery) || !recovery.every(item => validRecovery(item) && files.some(file => file.path === item.path))) {
    throw new Error('编辑归档包含无效的待修正字段地址。');
  }
  const prior = metadata.source?.predecessor;
  const predecessor = prior?.modName === baselineManifest.modName
    && typeof prior.name === 'string' && prior.name.trim() && typeof prior.version === 'string' && prior.version.trim()
    ? { modName: prior.modName, name: prior.name, version: prior.version } : undefined;
  return { kind: 'editable', prepared: { manifest, baselineManifest, files, baseline, recovery, predecessor,
    archiveExportedAt: typeof metadata.exportedAt === 'string' ? metadata.exportedAt : undefined,
    sourceRecordId: metadata.recordId, sourceRevision: metadata.savedRevision } };
}

export async function archiveAuthorRevision(snapshot: AuthorPackPreview, baseline: readonly AuthorFile[]): Promise<Uint8Array> {
  if (!snapshot.root) throw new Error('无法生成编辑 ZIP：未取得此包的已保存作者修订。');
  const entries = await Promise.all([
    ...snapshot.files.map(file => ({ file, prefix: 'files/' })),
    ...baseline.map(file => ({ file, prefix: 'baseline/' })),
  ].map(async ({ file, prefix }): Promise<ArchiveEntry> => ({
    path: prefix + file.path, content: new Uint8Array(await file.bytes.arrayBuffer()),
  })));
  return writeZipArchive({ entries: [
    jsonArchiveEntry(manifestPath, { formatVersion: 1, exportedAt: new Date().toISOString(), recordId: snapshot.recordId, savedRevision: snapshot.root.head,
      auxiliaryVersion: snapshot.root.auxiliaryVersion, source: snapshot.source }),
    jsonArchiveEntry(recoveryPath, snapshot.recovery ?? []),
    ...entries,
  ] });
}
