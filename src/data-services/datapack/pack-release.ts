import { snapshotSource } from './source-snapshot';
import { serializeArchiveJson } from '../archive/archive-writer';
import { createAuthoringProjectIndex } from '../authoring/authoring-project-index';
import { matchesDefinitionTable } from '../authoring/definition-catalog';
import { isZipPicSrc, parsePicId, zipPathOf } from '../contracts/pic';
import { isAuthorControl, readReleaseMarks, RELEASE_RULE_PATH } from './author-organization';
import { generateAuthorFiles, type AuthorPackPreview } from './pack-authoring-source';
import { validateAuthorPaths, type AuthorFile } from './pack-file-storage';
import { parsePack, parsePackWithProject } from './pack-parser';
import { storedPackContentDigest, type StoredPack } from './pack-manager';
import { normalizeProjectPath, projectEntityKey, projectRecord, readProject, type ProjectRead } from './project-source';
import { FolderPackSource } from './source';
import { storedPackFromParsed } from './working-copy';

export interface ReleaseFileDecision {
  readonly path: string;
  readonly action: 'include' | 'exclude' | 'merge';
  readonly reason: 'fixed' | 'marked' | 'documentation' | 'compatibility';
}

export interface ReleasePackReport {
  readonly recordId: string;
  readonly label: string;
  readonly savedRevision?: number;
  readonly contentDigest?: string;
  readonly decisions: readonly ReleaseFileDecision[];
}

export interface PackReleaseReport {
  readonly targetRecordId: string;
  readonly inputs: readonly ReleasePackReport[];
  readonly diagnostic?: string;
}

export class PackReleaseError extends Error {
  constructor(readonly report: PackReleaseReport) {
    super(report.diagnostic);
    this.name = 'PackReleaseError';
  }
}

const isDocumentation = (path: string) => /\.(md|markdown)$/i.test(path);

/** Author-only metadata and notes outside assets are available to the editor. */
export function runtimeAuthorFiles(snapshot: AuthorPackPreview): AuthorPackPreview {
  const files = snapshot.files.filter(file => !isAuthorControl(file.path)
    && !(isDocumentation(file.path) && !file.path.startsWith('assets/')));
  return { ...snapshot, files };
}

function source(files: readonly AuthorFile[]) {
  return new FolderPackSource(files.map(file => ({ path: file.path,
    read: async () => new Uint8Array(await file.bytes.arrayBuffer()) })), true);
}

function jsonFile(path: string, value: unknown): AuthorFile {
  return { path, kind: 'json', bytes: new Blob([serializeArchiveJson(value)]) };
}

export function releasePackReport(record: StoredPack, snapshot?: AuthorPackPreview): ReleasePackReport {
  const { modName, version } = record.manifest;
  return {
    recordId: record.id, label: `${modName}@${version}`,
    ...(snapshot?.root ? { savedRevision: snapshot.root.head }
      : { contentDigest: record.contentDigest ?? storedPackContentDigest(record) }),
    decisions: [],
  };
}

export async function selectReleaseFiles(snapshot: AuthorPackPreview, aggregate: boolean) {
  const marks = await readReleaseMarks(snapshot.files);
  const paths = new Set(snapshot.files.map(file => file.path));
  for (const path of marks.keys()) {
    if (!paths.has(path)) throw new Error(`[${RELEASE_RULE_PATH}] 标注引用的文件不存在：${path}。`);
  }
  const decisions: ReleaseFileDecision[] = [];
  const kept: AuthorFile[] = [];
  const excluded: AuthorFile[] = [];
  for (const file of snapshot.files) {
    const { path } = file;
    const mark = marks.get(path);
    if (isAuthorControl(path)) {
      decisions.push({ path, action: 'exclude', reason: 'fixed' });
      continue;
    }
    if (mark === 'exclude' || (!mark && isDocumentation(path))) {
      decisions.push({ path, action: 'exclude', reason: mark ? 'marked' : 'documentation' });
      excluded.push(file);
      continue;
    }
    if (aggregate && /\.json$/i.test(path) && path !== 'datapack.json') {
      decisions.push({ path, action: 'merge', reason: mark ? 'marked' : 'compatibility' });
    } else if (mark) decisions.push({ path, action: 'include', reason: 'marked' });
    kept.push(file);
  }
  return { kept, excluded, decisions };
}

export async function buildReleasePack(record: StoredPack, selection?: Awaited<ReturnType<typeof selectReleaseFiles>>) {
  if (!selection && record.manifest.formatVersion === 2) {
    selection = { kept: await generateAuthorFiles(record), excluded: [], decisions: [] };
  }
  if (!selection) {
    const { formatVersion: _, ...manifest } = record.manifest;
    const images = record.images.map(({ path }): AuthorFile => ({ path, kind: 'asset', bytes: new Blob() }));
    const project = await readProject(source([jsonFile('datapack.json', manifest), jsonFile('content.json', record.datapack), ...images]), false);
    return { record, project, files: [], excluded: [] };
  }
  const { kept, excluded } = selection;
  const input = await snapshotSource(source(kept));
  const build = await parsePackWithProject(input);
  const parsed = storedPackFromParsed(build.parsed, record);
  if (build.project) {
    const paths = new Set(['datapack.json', ...parsed.manifest.definitions!]);
    const files = kept.filter(file => !/\.json$/i.test(file.path) || paths.has(file.path));
    validateAuthorPaths(files.map(file => normalizeProjectPath(file.path)));
    return { record: parsed, project: build.project, files, excluded };
  }
  const files = parsed.manifest.formatVersion ? kept : [
    jsonFile('datapack.json', parsed.manifest), jsonFile('content.json', parsed.datapack),
    ...kept.filter(file => !/\.json$/i.test(file.path)),
  ];
  validateAuthorPaths(files.map(file => normalizeProjectPath(file.path)));
  const output = files === kept ? input : await snapshotSource(source(files));
  const project = await readProject(output, false);
  if (parsed.manifest.formatVersion) return { record: parsed, project, files, excluded };
  const ordinary = await parsePack(output);
  return { record: { ...parsed, manifest: ordinary.manifest, datapack: ordinary.datapack, images: ordinary.images },
    project, files, excluded };
}

export async function validateReleaseReferences(packs: readonly (Awaited<ReturnType<typeof buildReleasePack>> & {
  readonly info: ReleasePackReport;
})[]): Promise<void> {
  const byMod = new Map(packs.map(pack => [pack.record.manifest.modName, pack]));
  const byId = new Map(packs.map(pack => [pack.record.id, pack]));
  const label = (info: ReleasePackReport) => info.label + (info.savedRevision === undefined ? '' : ` r${info.savedRevision}`);
  for (const { record, project, info } of packs) {
    if (info.savedRevision === undefined) continue;
    const icon = record.manifest.icon;
    if (icon && !record.images.some(image => image.path === icon)) {
      throw new Error(`${label(info)} · datapack.json#/icon 引用的图片未进入发行投影：${icon}`);
    }
    for (const row of project.definitions) {
      const pic = row.table === 'pics' ? projectRecord(row.value) : undefined;
      if (typeof pic?.src !== 'string' || !isZipPicSrc(pic.src) || typeof pic.id !== 'string') continue;
      const owner = byMod.get(parsePicId(pic.id)?.mod ?? record.manifest.modName);
      const path = zipPathOf(pic.src);
      if (!owner?.record.images.some(image => image.path === path)) {
        throw new Error(`${label(info)} · ${row.source.path}#${row.source.documentPointer}/src 引用的图片未进入发行投影：${path}`);
      }
    }
  }

  const references = createAuthoringProjectIndex(packs.map(({ project, info }) => ({
    project, recordId: info.recordId, label: label(info), revision: info.savedRevision ?? 0,
  })));
  const missing = references?.referenceDiagnostics().filter(({ reference }) =>
    reference.scope === 'global' && reference.confidence === 'declared' && reference.targetKinds?.length
      && (reference.status === 'missing' || reference.status === 'unverified')) ?? [];
  if (!missing.length) return;

  // Read excluded definition files only for diagnostics. They never enter the candidate.
  const removed = (await Promise.all(packs.map(async pack => {
    const files = pack.excluded.filter(file => /\.json$/i.test(file.path));
    const project: ProjectRead | undefined = files.length ? await readProject(source(files), false) : undefined;
    return (project?.definitions ?? []).map(row => ({ row, info: pack.info }));
  }))).flat();
  for (const issue of missing) {
    const ref = issue.reference;
    const excluded = removed.find(({ row }) => projectEntityKey(row.value) === ref.value && ref.targetKinds?.some(kind => matchesDefinitionTable(kind, row.table)));
    if (!excluded && (ref.status !== 'missing' || byId.get(issue.recordId)?.info.savedRevision === undefined)) continue;
    throw new Error(`${issue.label} · ${ref.source.source.path}#${ref.source.source.documentPointer ?? ''}`
      + ` 的${ref.relation}缺少发行声明 ${ref.value}`
      + (excluded ? `（${label(excluded.info)} · ${excluded.row.source.path} 已排除）` : ''));
  }
}
