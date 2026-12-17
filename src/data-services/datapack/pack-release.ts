import { snapshotSource } from './source-snapshot';
import { serializeArchiveJson } from '../archive/archive-writer';
import { buildContent, compiledProject } from './content-build';
import { updateScope } from './manifest-scope';
import { matchesDefinitionTable } from '../authoring/definition-catalog';
import { isAuthorControl, readReleaseMarks, RELEASE_RULE_PATH } from './author-organization';
import { generateAuthorFiles, type AuthorPackPreview } from './pack-authoring-source';
import { validateAuthorPaths, type AuthorFile } from './pack-file-storage';
import { parsePackWithProject } from './pack-parser';
import { storedPackContentDigest, type StoredPack } from './pack-manager';
import { normalizeProjectPath } from './project-source';
import { FolderPackSource } from './source';
import { storedPackFromParsed } from './working-copy';

export interface ReleaseFileDecision {
  readonly path: string;
  readonly action: 'include' | 'exclude';
  readonly reason: 'fixed' | 'marked' | 'documentation';
}

export interface ReleasePackReport {
  readonly recordId: string;
  readonly label: string;
  readonly savedRevision?: number;
  readonly contentDigest?: string;
  readonly paths: readonly string[];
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
    paths: snapshot?.files.map(file => file.path) ?? [],
    decisions: [],
  };
}

export async function selectReleaseFiles(snapshot: AuthorPackPreview) {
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
    if (isDocumentation(path) && !path.startsWith('assets/')) {
      throw new Error(path + ' 发行文档须位于 assets/。');
    }
    if (mark) decisions.push({ path, action: 'include', reason: 'marked' });
    kept.push(file);
  }
  return { kept, excluded, decisions };
}

export async function buildReleasePack(record: StoredPack, selection?: Awaited<ReturnType<typeof selectReleaseFiles>>) {
  const removed: { path: string; table: string; key: string }[] = [];
  if (!selection && record.manifest.formatVersion === 2) {
    selection = { kept: await generateAuthorFiles(record), excluded: [], decisions: [] };
  }
  if (!selection) {
    return { record, project: compiledProject(record), files: [], excluded: [], removed };
  }
  const { excluded } = selection;
  let { kept } = selection;
  if (excluded.some(file => file.kind === 'json')) {
    const root = kept.find(file => file.path === 'datapack.json');
    if (!root) throw new Error('发行清单被排除。');
    const manifest = JSON.parse(await root.bytes.text());
    const declared = new Set<string>(manifest.definitions);
    const edits = await Promise.all(excluded.filter(file => file.kind === 'json' && declared.has(file.path))
      .map(async file => ({ path: file.path, before: await file.bytes.text() })));
    const updated = updateScope(manifest, edits, (path, table, key) => removed.push({ path, table, key }));
    kept = kept.map(file => file === root ? jsonFile(root.path, updated) : file);
  }
  const input = await snapshotSource(source(kept));
  const build = await parsePackWithProject(input);
  const parsed = storedPackFromParsed(build.parsed, record);
  const paths = new Set(['datapack.json', ...parsed.manifest.definitions!]);
  const files = kept.filter(file => !/\.json$/i.test(file.path) || paths.has(file.path));
  validateAuthorPaths(files.map(file => normalizeProjectPath(file.path)));
  return { record: parsed, project: build.project, files, excluded, removed };
}

export async function buildReleaseContent(packs: readonly (Awaited<ReturnType<typeof buildReleasePack>> & {
  readonly info: ReleasePackReport;
})[], targetId: string) {
  const result = buildContent(packs.map(pack => ({ ...pack, revision: pack.info.savedRevision })), 'release', targetId);
  if (result.kind === 'released') return result;
  const failure = result.report.problems[0];
  const missing = result.report.index?.referenceDiagnostics().filter(({ reference }) =>
    reference.confidence === 'declared' && reference.scope === 'global' && reference.status === 'missing') ?? [];
  if (!missing.length) throw new Error(failure);

  const removed = packs.flatMap(pack => pack.removed.map(row => ({ row, info: pack.info })));
  for (const issue of missing) {
    const ref = issue.reference;
    const excluded = removed.find(({ row }) => row.key === ref.value && ref.targetKinds?.some(kind => matchesDefinitionTable(kind, row.table)));
    if (!excluded) continue;
    throw new Error(`${issue.label} · ${ref.source.source.path}#${ref.source.source.documentPointer ?? ''}`
      + ` 的${ref.relation}缺少发行声明 ${ref.value}`
      + `（${excluded.info.label} · ${excluded.row.path} 已排除）`);
  }
  throw new Error(failure);
}
