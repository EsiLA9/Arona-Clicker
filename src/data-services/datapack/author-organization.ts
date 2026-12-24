import { AuthorJsonRewriteError, parseAuthorJsonForRewrite } from '../authoring/json-source';
import { serializeArchiveJson } from '../archive/archive-writer';
import type { AuthorPackPreview } from './author-pack-preview';
import { validateAuthorPaths, type AuthorFile, type AuthorFileChange } from './pack-file-storage';
import { normalizeProjectPath, readProject } from './project-source';
import { projectEntityKey, projectRecord } from './project-value';
import { FolderPackSource, PROJECT_LAYOUT_PATH } from './source';

export const RELEASE_RULE_PATH = '.author/release.json';
export const ASSOCIATIONS_PATH = '.author/associations.json';
export const ANNOTATIONS_PATH = '.author/annotations.json';
const GROUPS_PATH = '.author/groups/';

export function isOrganizationControl(path: string): boolean {
  const key = path.toLowerCase();
  return [RELEASE_RULE_PATH, ASSOCIATIONS_PATH, ANNOTATIONS_PATH, '.author/bookmarks.json'].includes(key) || key.startsWith(GROUPS_PATH);
}

export function isAuthorControl(path: string): boolean {
  const key = path.toLowerCase();
  return key === PROJECT_LAYOUT_PATH || key === 'editing-package.json' || key === 'recovery/fields.json' || isOrganizationControl(path);
}

export interface AuthorAddress {
  readonly path: string;
  readonly table?: string;
  readonly id?: string;
  readonly documentPointer?: string;
}

interface Association {
  readonly id: string;
  readonly source: AuthorAddress;
  readonly target: AuthorAddress;
}

export type ReleaseMark = 'allow' | 'exclude';

function address(value: unknown): AuthorAddress {
  const raw = projectRecord(value);
  if (typeof raw?.path !== 'string' || raw.packRecordId !== undefined) throw new Error('地址需要包内相对路径。');
  const path = normalizeProjectPath(raw.path);
  if (raw.table === undefined && raw.id === undefined && raw.documentPointer === undefined) return { ...raw, path };
  if (typeof raw.table !== 'string' || !raw.table || typeof raw.id !== 'string' || !raw.id
    || (raw.documentPointer !== undefined && (typeof raw.documentPointer !== 'string' || !raw.documentPointer.startsWith('/')))) {
    throw new Error(`声明地址无效：${path}`);
  }
  return { ...raw, path, table: raw.table, id: raw.id, documentPointer: raw.documentPointer };
}

function rows<T>(raw: Record<string, unknown>, decode: (row: Record<string, unknown>, id: string) => T): T[] {
  if (!Array.isArray(raw.entries) || Object.keys(raw).some(key => key !== 'entries')) throw new Error('需要 entries 数组。');
  const ids = new Set<string>();
  return raw.entries.map(value => {
    const row = projectRecord(value);
    if (typeof row?.id !== 'string' || !row.id || ids.has(row.id)) throw new Error('条目 ID 缺失或重复。');
    ids.add(row.id);
    return decode(row, row.id);
  });
}

function associationRows(raw: Record<string, unknown>): Association[] {
  return rows(raw, (row, id) => {
    const source = address(row.source);
    const target = address(row.target);
    if (source.table !== 'stories' || target.table || !/\.md$/i.test(target.path)) {
      throw new Error(`关联 ${id} 需要 Story 源地址及 Markdown 目标地址。`);
    }
    return { ...row, id, source, target };
  });
}

async function readControl<T>(files: readonly AuthorFile[], path: string,
  decode: (raw: Record<string, unknown>) => T, fallback: T): Promise<T> {
  const variants = files.filter(candidate => candidate.path.toLowerCase() === path.toLowerCase());
  if (!variants.length) return fallback;
  try {
    if (variants.length !== 1 || variants[0].path !== path) throw new Error('保留路径发生大小写冲突。');
    const bytes = await variants[0].bytes.arrayBuffer();
    const raw = projectRecord(parseAuthorJsonForRewrite(new TextDecoder('utf-8', { fatal: true }).decode(bytes), path));
    if (!raw || raw.formatVersion !== undefined) throw new Error('作者文件格式不受支持。');
    return decode(raw);
  } catch (error) {
    if (error instanceof AuthorJsonRewriteError) throw error;
    throw new Error(`[${path}] ${error instanceof Error ? error.message : String(error)}`);
  }
}

export function readReleaseMarks(files: readonly AuthorFile[]): Promise<Map<string, ReleaseMark>> {
  return readControl(files, RELEASE_RULE_PATH, raw => {
    const marks = projectRecord(raw.files);
    if (!marks || Object.keys(raw).some(key => key !== 'files')) throw new Error('需要 {"files":{"规范相对路径":"allow 或 exclude"}}。');
    const entries = Object.entries(marks);
    validateAuthorPaths(entries.map(([path]) => normalizeProjectPath(path).toLowerCase()));
    return new Map(entries.map(([path, rule]) => {
      if (rule !== 'allow' && rule !== 'exclude') throw new Error(`路径 ${path} 的标注须为 allow 或 exclude。`);
      return [path, rule];
    }));
  }, new Map());
}

const readAssociations = (files: readonly AuthorFile[]) => readControl(files, ASSOCIATIONS_PATH, associationRows, []);

const readAnnotations = (files: readonly AuthorFile[]) => readControl(files, ANNOTATIONS_PATH, raw => rows(raw, (row, id) => {
  if (typeof row.text !== 'string') throw new Error(`注释 ${id} 缺少文本。`);
  return { ...row, id, source: address(row.source), text: row.text };
}), []);

function groupPaths(files: readonly AuthorFile[]): string[] {
  return files.flatMap(file => file.path.toLowerCase().startsWith(GROUPS_PATH) && /\.json$/i.test(file.path) ? [file.path] : []);
}

function readGroup(files: readonly AuthorFile[], path: string) {
  return readControl(files, path, raw => {
    if (typeof raw.id !== 'string' || !raw.id || !Array.isArray(raw.members)) throw new Error('意群文件需要 id 和 members 数组。');
    return { ...raw, id: raw.id, name: raw.name, stage: raw.stage, members: raw.members.map(address) };
  }, undefined);
}

async function readDeclarations(snapshot: AuthorPackPreview) {
  const project = await readProject(new FolderPackSource(snapshot.files.filter(file => file.kind === 'json' && !isAuthorControl(file.path))
    .map(file => ({ path: file.path, read: async () => new Uint8Array(await file.bytes.arrayBuffer()) })), true), false);
  return project.definitions.flatMap(row => {
    const id = projectEntityKey(row.value);
    if (!id) return [];
    const raw = projectRecord(row.value);
    return [{ address: { path: row.source.path, table: row.table, id, documentPointer: row.source.documentPointer },
      label: typeof raw?.name === 'string' && raw.name ? raw.name : id }];
  });
}

function resolveStory(stories: Awaited<ReturnType<typeof readDeclarations>>, source: AuthorAddress) {
  const candidates = stories.filter(story => story.address.id === source.id);
  const located = candidates.filter(story => story.address.path === source.path
    && (!source.documentPointer || story.address.documentPointer === source.documentPointer));
  const matches = located.length ? located : candidates;
  return matches.length === 1 ? matches[0] : undefined;
}

function hasMarkdown(files: readonly AuthorFile[], path: string): boolean {
  return !isAuthorControl(path) && /\.md$/i.test(path) && files.some(file => file.path === path);
}

function declarationKey(member: AuthorAddress): string {
  return JSON.stringify([member.table, member.id]);
}

function memberKey(member: AuthorAddress): string {
  return JSON.stringify([member.path, member.table, member.id, member.documentPointer]);
}

function groupStage(value: unknown): string | undefined {
  return typeof value === 'string' ? value.trim().normalize('NFC') || undefined : undefined;
}

function groupMemberIndex(declarations: Awaited<ReturnType<typeof readDeclarations>>, markdownPaths: readonly string[]) {
  const members = [...declarations, ...markdownPaths.map(path => ({ address: { path } as AuthorAddress, label: path }))];
  const byAddress = new Map<string, typeof members>();
  const byDeclaration = new Map<string, typeof members>();
  for (const member of members) {
    const key = memberKey(member.address);
    byAddress.set(key, [...byAddress.get(key) ?? [], member]);
    if (member.address.table) {
      const key = declarationKey(member.address);
      byDeclaration.set(key, [...byDeclaration.get(key) ?? [], member]);
    }
  }
  return {
    members,
    resolve(address: AuthorAddress) {
      const exact = byAddress.get(memberKey(address));
      if (exact) return exact.length === 1 ? exact[0] : undefined;
      if (!address.table) return;
      const candidates = byDeclaration.get(declarationKey(address)) ?? [];
      const sameFile = candidates.filter(row => row.address.path === address.path);
      const matches = sameFile.length ? sameFile : candidates;
      return matches.length === 1 ? matches[0] : undefined;
    },
  };
}

export function queryAuthorGroups(organization: Awaited<ReturnType<typeof readAuthorOrganization>>, stage?: string | null) {
  return organization.groups.filter(group => stage === undefined || (group.stage ?? null) === stage);
}

const organizationReads = new WeakMap<AuthorPackPreview, ReturnType<typeof readOrganization>>();

export function readAuthorOrganization(snapshot: AuthorPackPreview) {
  let pending = organizationReads.get(snapshot);
  if (!pending) {
    pending = readOrganization(snapshot);
    organizationReads.set(snapshot, pending);
  }
  return pending;
}

async function readOrganization(snapshot: AuthorPackPreview) {
  const { files, recordId } = snapshot;
  const diagnostics: string[] = [];
  const recover = async <T>(value: Promise<T>, fallback: T): Promise<T> => {
    try { return await value; }
    catch (error) {
      diagnostics.push(error instanceof Error ? error.message : String(error));
      return fallback;
    }
  };
  const [declarations, entries, marks, annotations, groupFiles] = await Promise.all([
    readDeclarations(snapshot),
    recover(readAssociations(files), []),
    recover(readReleaseMarks(files), new Map<string, ReleaseMark>()),
    recover(readAnnotations(files), []),
    Promise.all(groupPaths(files).map(async path => ({ path, group: await recover(readGroup(files, path), undefined) }))),
  ]);
  const stories = declarations.filter(row => row.address.table === 'stories');
  const associations = entries.map(entry => {
    const story = resolveStory(stories, entry.source);
    const targetExists = hasMarkdown(files, entry.target.path);
    if (!story || !targetExists) diagnostics.push(`[${ASSOCIATIONS_PATH}] ${entry.id} · ${!story
      ? `无法唯一定位 Story ${entry.source.id}（${entry.source.path}）` : `资料不存在：${entry.target.path}`}`);
    return { ...entry, story, targetExists };
  });
  for (const path of marks.keys()) {
    if (!files.some(file => file.path === path)) diagnostics.push(`[${RELEASE_RULE_PATH}] 标注引用的文件不存在：${path}`);
  }
  const savedPaths = new Set(files.map(file => file.path));
  for (const entry of annotations) {
    if (!savedPaths.has(entry.source.path)) diagnostics.push(`[${ANNOTATIONS_PATH}] ${entry.id} 的文件不存在：${entry.source.path}`);
  }
  const markdownPaths = files.flatMap(file => !isAuthorControl(file.path) && /\.md$/i.test(file.path) ? [file.path] : []);
  const memberIndex = groupMemberIndex(declarations, markdownPaths);
  const groups = groupFiles.flatMap(({ path, group }) => group ? [{
    path, id: group.id, name: typeof group.name === 'string' && group.name.trim() ? group.name : group.id,
    stage: groupStage(group.stage),
    members: group.members.map(address => {
      const resolved = memberIndex.resolve(address);
      if (!resolved) diagnostics.push(`[${path}] 无法唯一定位成员：${address.path}${address.id ? ` · ${address.id}` : ''}`);
      return { address, resolved };
    }),
  }] : []);
  const stages = [...new Set(groups.flatMap(group => group.stage ? [group.stage] : []))].sort((a, b) => a.localeCompare(b, 'zh-CN'));
  return { recordId, stories, associations, marks, annotations, groups, stages, memberIndex,
    diagnostics: diagnostics.sort(), markdownPaths };
}

function controlChange(snapshot: AuthorPackPreview, path: string, value: unknown): AuthorFileChange {
  const existing = snapshot.files.find(file => file.path === path);
  return { path, expectedFileRevision: existing?.fileRevision ?? null,
    file: { path, kind: 'json', bytes: new Blob([serializeArchiveJson(value)]) } };
}

export type AuthorGroupEdit =
  | { readonly kind: 'create'; readonly id: string; readonly name: string; readonly stage: string }
  | { readonly kind: 'update'; readonly path: string; readonly name: string; readonly stage: string }
  | { readonly kind: 'add'; readonly path: string; readonly member: AuthorAddress }
  | { readonly kind: 'remove'; readonly path: string; readonly index: number }
  | { readonly kind: 'delete'; readonly path: string };

async function planGroupEdit(snapshot: AuthorPackPreview, edit: AuthorGroupEdit): Promise<AuthorFileChange[]> {
  const { files } = snapshot;
  if (edit.kind === 'create') {
    if (!/^[a-z0-9-]+$/.test(edit.id)) throw new Error('意群 ID 无效。');
    const path = `${GROUPS_PATH}${edit.id}.json`;
    validateAuthorPaths([...files.map(file => file.path), path].map(path => path.toLowerCase()));
    const organization = await readAuthorOrganization(snapshot);
    if (organization.groups.some(group => group.id === edit.id)) throw new Error('意群 ID 已存在。');
    return [controlChange(snapshot, path, { id: edit.id, ...groupMetadata(edit), members: [] })];
  }
  const path = normalizeProjectPath(edit.path);
  const file = files.find(file => file.path === path);
  if (!file || !groupPaths([file]).length) throw new Error('意群文件已不存在，请重新读取。');
  const group = await readGroup(files, path);
  if (!group) throw new Error('找不到已保存的意群。');
  if (edit.kind === 'delete') return [{ path, expectedFileRevision: file.fileRevision, file: null }];
  if (edit.kind === 'update') {
    const metadata = groupMetadata(edit);
    if (group.name === metadata.name && group.stage === metadata.stage) return [];
    return [controlChange(snapshot, path, { ...group, ...metadata })];
  }
  if (edit.kind === 'remove') {
    if (!Number.isInteger(edit.index) || edit.index < 0 || edit.index >= group.members.length) throw new Error('意群成员已变化。');
    return [controlChange(snapshot, path, { ...group, members: group.members.filter((_, index) => index !== edit.index) })];
  }
  const { memberIndex } = await readAuthorOrganization(snapshot);
  const candidate = memberIndex.resolve(address(edit.member));
  if (!candidate) throw new Error('找不到唯一且已保存的成员。');
  if (group.members.some(member => memberIndex.resolve(member) === candidate)) return [];
  return [controlChange(snapshot, path, { ...group, members: [...group.members, candidate.address] })];
}

function groupMetadata(edit: { name: string; stage: string }) {
  const name = edit.name.trim();
  if (!name) throw new Error('请填写意群名称。');
  return { name, stage: groupStage(edit.stage) };
}

export type AuthorOrganizationAction =
  | { readonly kind: 'group'; readonly edit: AuthorGroupEdit }
  | { readonly kind: 'associate'; readonly source: AuthorAddress; readonly targetPath: string }
  | { readonly kind: 'unlink'; readonly id: string }
  | { readonly kind: 'mark'; readonly path: string; readonly mark?: ReleaseMark }
  | { readonly kind: 'move'; readonly from: string; readonly to: string };

export async function planAuthorOrganization(snapshot: AuthorPackPreview, action: AuthorOrganizationAction): Promise<AuthorFileChange[]> {
  const { files } = snapshot;
  if (action.kind === 'group') return planGroupEdit(snapshot, action.edit);
  if (action.kind === 'move') return planMarkdownMove(snapshot, action.from, action.to);
  if (action.kind === 'mark') {
    const path = normalizeProjectPath(action.path);
    if (action.mark && !hasMarkdown(files, path)) throw new Error(`找不到已保存的 Markdown：${path}`);
    const marks = await readReleaseMarks(files);
    if (marks.get(path) === action.mark) return [];
    if (action.mark) marks.set(path, action.mark);
    else marks.delete(path);
    return [controlChange(snapshot, RELEASE_RULE_PATH, { files: Object.fromEntries(marks) })];
  }
  const entries = await readAssociations(files);
  if (action.kind === 'unlink') {
    const remaining = entries.filter(row => row.id !== action.id);
    return remaining.length === entries.length ? [] : [controlChange(snapshot, ASSOCIATIONS_PATH, { entries: remaining })];
  }
  const { stories } = await readAuthorOrganization(snapshot);
  const story = resolveStory(stories, action.source);
  const path = normalizeProjectPath(action.targetPath);
  if (!story) throw new Error('找不到唯一且已保存的 Story。');
  if (!hasMarkdown(files, path)) throw new Error(`找不到已保存的 Markdown：${path}`);
  if (entries.some(entry => entry.target.path === path && resolveStory(stories, entry.source) === story)) return [];
  return [controlChange(snapshot, ASSOCIATIONS_PATH, { entries: [...entries, { id: crypto.randomUUID(),
    source: story.address, target: { path } }] })];
}

async function planMarkdownMove(snapshot: AuthorPackPreview, from: string, to: string): Promise<AuthorFileChange[]> {
  from = normalizeProjectPath(from);
  to = normalizeProjectPath(to);
  const source = snapshot.files.find(file => file.path === from);
  if (!source || !/\.md$/i.test(from) || !/\.md$/i.test(to)) throw new Error('移动需要已保存的 Markdown 和有效的 .md 目标路径。');
  if (from === to) return [];
  if (isAuthorControl(to)) throw new Error(`目标路径为作者控制文件保留：${to}`);
  if (snapshot.recovery?.some(input => input.path === from)) throw new Error(`请先处理待修正输入：${from}`);
  validateAuthorPaths([...snapshot.files.filter(file => file.path !== from).map(file => file.path), to].map(path => path.toLowerCase()));
  const updates: AuthorFileChange[] = [
    { path: from, expectedFileRevision: source.fileRevision, file: null },
    { path: to, expectedFileRevision: null, file: { path: to, kind: source.kind, bytes: source.bytes } },
  ];
  const move = (value: AuthorAddress): AuthorAddress => !value.table && value.path === from ? { ...value, path: to } : value;
  const entries = await readAssociations(snapshot.files);
  if (entries.some(entry => move(entry.target) !== entry.target)) {
    updates.push(controlChange(snapshot, ASSOCIATIONS_PATH, { entries: entries.map(entry => ({ ...entry, target: move(entry.target) })) }));
  }
  const marks = await readReleaseMarks(snapshot.files);
  if ([...marks.keys()].some(path => path !== from && path.toLowerCase() === to.toLowerCase())) throw new Error(`目标路径已有发行标注：${to}`);
  if (marks.has(from)) {
    marks.set(to, marks.get(from)!);
    marks.delete(from);
    updates.push(controlChange(snapshot, RELEASE_RULE_PATH, { files: Object.fromEntries(marks) }));
  }
  const annotations = await readAnnotations(snapshot.files);
  if (annotations.some(entry => move(entry.source) !== entry.source)) {
    updates.push(controlChange(snapshot, ANNOTATIONS_PATH, { entries: annotations.map(entry => ({ ...entry, source: move(entry.source) })) }));
  }
  for (const path of groupPaths(snapshot.files)) {
    const group = await readGroup(snapshot.files, path);
    if (group?.members.some(member => move(member) !== member)) {
      updates.push(controlChange(snapshot, path, { ...group, members: group.members.map(move) }));
    }
  }
  return updates;
}
