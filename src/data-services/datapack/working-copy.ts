import { assertAuthorJsonRewrite, parseAuthorJsonForRewrite } from '../authoring/json-source';
import { declarationOrder } from './declarations';
import { updateScope } from './manifest-scope';
import type { PackManifest } from './manifest';
import { freezeDocument, snapshotSource } from './source-snapshot';
import { normalizeArchivePath, serializeArchiveJson } from '../archive/archive-writer';
import { PackParseError, parsePackWithProject, type ParsedPack } from './pack-parser';
import { storedPackContentDigest, type StoredPack } from './pack-manager';
import { FolderPackSource, type PackSource } from './source';
import { normalizeProjectPath, readProject, type ProjectRead } from './project-source';
import type { AuthorPackPreview } from './pack-authoring-source';
import { nextRevision, validateAuthorPaths, type AuthorFile, type AuthorFileChange, type AuthorFileCommit, type AuthorPackRoot, type AuthorFieldAddress } from './pack-file-storage';
import { isOrganizationControl } from './author-organization';
import { authorConflict, mergeAuthorFile, mergeAuthorText } from './author-file-merge';
import { AuthorSaveQueue, type AuthorLeafScope } from './author-save-queue';
import { decodeLeafAddress, replayAuthorLeaves, type LeafAddress } from './author-leaf-replay';
import type { AuthorSwitchDraft, AuthorSwitchDraftRequest, AuthorSwitchDraftStamp, AuthorUnfinishedInputs } from './author-switch-draft';
import { AuthorActionNotSaved, AuthorWriteConflict, sameSavedStamp, type ActionTicket, type AuthorBatch,
  type AuthorSaveOutcome, type AuthorSaveReceipt, type SavedStamp } from './author-save-contract';

export interface WorkingFile {
  readonly path: string;
  readonly content: string | Uint8Array;
  readonly blob?: Blob;
  readonly kind?: AuthorFile['kind'];
}

export interface PackWorkingCopy {
  readonly originalId: string;
  readonly recordId: string;
  readonly source: 'zip' | 'generated';
  readonly sourceVersion?: string;
  readonly entityFileMod?: string;
  readonly baseline: readonly WorkingFile[];
  readonly changes: Readonly<Record<string, string>>;
  readonly revision: number;
  readonly fieldInputs?: readonly WorkingFieldInput[];
}

export interface WorkingDeclarationAddress {
  readonly path: string;
  readonly table: string;
  readonly key: string;
}
export type WorkingDeclarationEffect =
  | { readonly kind: 'break'; readonly address: WorkingDeclarationAddress }
  | { readonly kind: 'move'; readonly address: WorkingDeclarationAddress; readonly toPath: string };
export interface WorkingDeclarationChanges {
  readonly coveredPaths: readonly string[];
  readonly effects: readonly WorkingDeclarationEffect[];
}
declare const witnessBrand: unique symbol;
export type WorkingDeclarationWitness = { readonly [witnessBrand]: true };
type Transition = { before: WorkingDeclarationWitness; unknownPaths: readonly string[]; effects: readonly WorkingDeclarationEffect[] };
type Lineage = { witness: WorkingDeclarationWitness; tail: readonly Transition[] };
const lineages = new WeakMap<PackWorkingCopy, Lineage>();

function lineage(copy: PackWorkingCopy): Lineage {
  let current = lineages.get(copy);
  if (!current) {
    current = { witness: Object.freeze({}) as WorkingDeclarationWitness, tail: [] };
    lineages.set(copy, current);
  }
  return current;
}

export function workingDeclarationWitness(copy: PackWorkingCopy): WorkingDeclarationWitness {
  return lineage(copy).witness;
}

/** Proof against exact working snapshots in the same session, without retaining document bytes. */
export function traceWorkingDeclaration(copy: PackWorkingCopy, witness: WorkingDeclarationWitness, address: WorkingDeclarationAddress):
  { status: 'continuous'; path: string } | { status: 'broken' | 'unknown' } {
  const latest = lineage(copy);
  if (latest.witness === witness) return { status: 'continuous', path: address.path };
  const start = latest.tail.findIndex(transition => transition.before === witness);
  if (start < 0) return { status: 'unknown' };
  let path = address.path;
  for (let i = start; i < latest.tail.length; i++) {
    const step = latest.tail[i];
    if (step.unknownPaths.includes(path)) return { status: 'unknown' };
    const effect = step.effects.find(effect => effect.address.path === path
      && effect.address.table === address.table && effect.address.key === address.key);
    if (effect?.kind === 'break') return { status: 'broken' };
    if (effect?.kind === 'move') path = effect.toPath;
  }
  return { status: 'continuous', path };
}

function publishDeclarationChange(before: PackWorkingCopy, after: PackWorkingCopy, paths: readonly string[],
  structured?: WorkingDeclarationChanges): void {
  const previous = lineage(before);
  const unknownPaths = paths.filter(path => !structured?.coveredPaths.includes(path));
  const effects = (structured?.effects ?? []).map(effect => ({ ...effect, address: { ...effect.address } }));
  // Expired evidence requires confirmation; never infer continuity from equal bytes.
  lineages.set(after, { witness: Object.freeze({}) as WorkingDeclarationWitness,
    tail: [...previous.tail.slice(-63), { before: previous.witness, unknownPaths, effects }] });
}

function changedDeclarationPaths(from: PackWorkingCopy, to: PackWorkingCopy): string[] {
  const old = new Map(from.baseline.map(file => [file.path, file]));
  const next = new Map(to.baseline.map(file => [file.path, file]));
  return [...new Set([...old.keys(), ...next.keys()])].filter(path => contentsAt(from, old.get(path)) !== contentsAt(to, next.get(path)));
}
// A whole-copy replacement (restore, undo or rebase) starts a new evidence boundary.
const fileRevisions = new WeakMap<PackWorkingCopy, { base: number; changed: Map<string, number> }>();

export function matchesWorkingFile(copy: PackWorkingCopy, path: string, revision: number): boolean {
  const versions = fileRevisions.get(copy);
  const lastChange = versions?.changed.get(path) ?? versions?.base ?? copy.revision;
  return lastChange <= revision && revision <= copy.revision;
}

export interface WorkingFieldInput {
  readonly path: string;
  readonly table: string;
  readonly id: string;
  readonly field: string;
  readonly baseRevision: number;
  readonly original: string | undefined;
  readonly raw: string;
}

type WorkingTextChange = { readonly path: string; readonly text: string | null; readonly create?: true };

export interface WorkingCopyStore {
  loadWorkingCopies(): Promise<readonly PackWorkingCopy[]>;
  saveWorkingCopy(copy: PackWorkingCopy, expectedRevision: number | null): Promise<void>;
}

function fieldAddress(input: WorkingFieldInput) {
  return { path: input.path, table: input.table, declarationId: input.id,
    fieldPath: '/' + input.field.replace(/~/g, '~0').replace(/\//g, '~1') };
}

function addressKey(address: AuthorFieldAddress): string {
  return JSON.stringify([address.path, address.table, address.declarationId, address.fieldPath]);
}

function fieldKey(input: WorkingFieldInput): string {
  return addressKey(fieldAddress(input));
}

function fieldValueAt(text: string | undefined, input: WorkingFieldInput): string | undefined | typeof authorConflict {
  if (text === undefined) return authorConflict;
  try {
    const rows = (parseAuthorJsonForRewrite(text, input.path) as Record<string, unknown> | null)?.[input.table];
    const matches = Array.isArray(rows) ? rows.filter(row => row && row.id === input.id) : [];
    if (matches.length !== 1) return authorConflict;
    return Object.prototype.hasOwnProperty.call(matches[0], input.field) ? JSON.stringify(matches[0][input.field]) : undefined;
  } catch { return authorConflict; }
}

/** Convert one fixed author revision to the existing declaration and project readers. */
export async function workingViewFromAuthor(preview: AuthorPackPreview): Promise<PackWorkingCopy> {
  const changes: Record<string, string> = Object.create(null);
  const originals = new Map(preview.baselineFiles?.map(file => [file.path, file]));
  const baseline = await Promise.all(preview.files.map(async file => {
    if (isWorkingMarkdown(file.path)) {
      try { return { path: file.path, content: await readWorkingMarkdown(file.path, file.bytes) }; }
      catch { return { path: file.path, content: '', blob: file.bytes }; }
    }
    if (file.kind !== 'json') return { path: file.path, content: '', blob: file.bytes, kind: file.kind };
    const origin = originals.get(file.path) ?? file;
    try {
      if (file.fileRevision !== origin.fileRevision) {
        const text = await readWorkingUtf8(file.bytes);
        try {
          const original = await readWorkingUtf8(origin.bytes);
          changes[file.path] = text;
          return { path: file.path, content: original };
        } catch { return { path: file.path, content: text }; }
      }
      return { path: file.path, content: await readWorkingUtf8(origin.bytes) };
    } catch { return { path: file.path, content: '', blob: file.bytes }; }
  }));
  const copy: PackWorkingCopy = { recordId: preview.recordId, originalId: preview.source.originalRecordId ?? preview.recordId,
    source: preview.source.kind === 'generated-from-record' ? 'generated' : 'zip',
    baseline, changes, revision: preview.root?.head ?? 0,
    fieldInputs: preview.recovery?.map(input => ({
      path: input.path, table: input.table, id: input.declarationId,
      field: input.fieldPath.slice(1).replace(/~1/g, '/').replace(/~0/g, '~'),
      baseRevision: input.baseRevision, original: input.original, raw: input.rawInput,
    })) };
  const manifest = baseline.find(file => file.path === 'datapack.json');
  if (!manifest) return copy;
  try {
    const identity = !manifest.blob && readWorkingJson(copy, manifest) as { formatVersion?: unknown; modName?: unknown } | null;
    return identity && identity.formatVersion === 2 && typeof identity.modName === 'string'
      ? { ...copy, entityFileMod: identity.modName } : copy;
  } catch { return copy; }
}

const decoder = new TextDecoder();
const encoder = new TextEncoder();
const parsedFiles = new WeakMap<WorkingFile, { text: string; value: unknown }>();

function readWorkingJson(copy: PackWorkingCopy, file: WorkingFile): unknown {
  const text = workingFileText(copy, file);
  const previous = parsedFiles.get(file);
  if (previous?.text === text) return previous.value;
  const value = freezeDocument(JSON.parse(text.replace(/^\uFEFF/, '')));
  parsedFiles.set(file, { text, value });
  return value;
}

export function workingFileText(copy: PackWorkingCopy, file: WorkingFile): string {
  return Object.prototype.hasOwnProperty.call(copy.changes, file.path) ? copy.changes[file.path]
    : typeof file.content === 'string' ? file.content : decoder.decode(file.content);
}

export function workingJsonRewriteText(copy: PackWorkingCopy, file: WorkingFile): string {
  try {
    if (Object.hasOwnProperty.call(copy.changes, file.path)) return copy.changes[file.path];
    if (file.blob) throw new Error();
    return typeof file.content === 'string' ? file.content
      : new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(file.content);
  } catch { throw new Error(`[${file.path}] 无法无损读取原始字节；请从原文修复。`); }
}

export function editableWorkingFile(path: string): boolean {
  return path !== 'datapack.json' && /\.json$/i.test(path);
}

export function isWorkingMarkdown(path: string): boolean {
  return /\.md$/i.test(path);
}

async function readWorkingUtf8(bytes: Blob): Promise<string> {
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await bytes.arrayBuffer());
}

export async function readWorkingMarkdown(path: string, bytes: Blob): Promise<string> {
  try { return await readWorkingUtf8(bytes); }
  catch { throw new Error(`[${path}] 无法读取有效的 UTF-8 文本。`); }
}

export function workingScope(copy: PackWorkingCopy) {
  const root = copy.baseline.find(file => file.path === 'datapack.json');
  if (!root) return;
  try {
    const manifest = readWorkingJson(copy, root) as PackManifest;
    return manifest?.formatVersion === 2 ? manifest : undefined;
  } catch { return; }
}

function syncScope(previous: PackWorkingCopy, next: PackWorkingCopy, paths: readonly string[]) {
  const manifest = workingScope(previous);
  if (!manifest) return next;
  const prior = new Map(previous.baseline.map(file => [file.path, file]));
  const current = new Map(next.baseline.map(file => [file.path, file]));
  const updated = updateScope(manifest, paths.filter(path => editableWorkingFile(path)).map(path => {
    const before = prior.get(path);
    const after = current.get(path);
    return { path, before: before && workingFileText(previous, before), after: after && workingFileText(next, after) };
  }));
  if (JSON.stringify(updated) === JSON.stringify(manifest)) return next;
  const file = previous.baseline.find(row => row.path === 'datapack.json')!;
  assertAuthorJsonRewrite(workingJsonRewriteText(previous, file), file.path);
  return { ...next, changes: { ...next.changes, ['datapack.json']: serializeArchiveJson(updated) } };
}

export function workingPackSource(copy: PackWorkingCopy, includeMarkdown = true, useDecodedEntries = true): PackSource {
  const files = includeMarkdown ? copy.baseline : copy.baseline.filter(file => !isWorkingMarkdown(file.path) && !isOrganizationControl(file.path));
  const source = new FolderPackSource(files.map(file => ({
    path: file.path,
    read: async () => file.blob ? new Uint8Array(await file.blob.arrayBuffer())
      : Object.prototype.hasOwnProperty.call(copy.changes, file.path) || typeof file.content === 'string'
      ? encoder.encode(workingFileText(copy, file)) : file.content,
    ...(useDecodedEntries && /\.json$/i.test(file.path) && !file.blob && { readJson: () => readWorkingJson(copy, file) }),
  })), true);
  return Object.assign(source, { revision: () => copy.revision });
}

const projectReads = new WeakMap<PackWorkingCopy, Promise<ProjectRead>>();
const completedProjectReads = new WeakMap<PackWorkingCopy, ProjectRead>();
const failedProjectReads = new WeakSet<PackWorkingCopy>();

/** Read the immutable files and declarations belonging to this exact working revision. */
export function readWorkingProject(copy: PackWorkingCopy): Promise<ProjectRead> {
  let result = projectReads.get(copy);
  if (!result) {
    result = readProject(workingPackSource(copy, false), false).then(project => {
      completedProjectReads.set(copy, project);
      return project;
    }, error => {
      failedProjectReads.add(copy);
      throw error;
    });
    projectReads.set(copy, result);
  }
  return result;
}

/** Evict only a failed exact read; consumers of successful or pending reads keep sharing it. */
export function retryWorkingProject(copy: PackWorkingCopy): Promise<ProjectRead> {
  if (failedProjectReads.delete(copy)) projectReads.delete(copy);
  return readWorkingProject(copy);
}

export function cachedWorkingProject(copy: PackWorkingCopy): ProjectRead | undefined {
  return completedProjectReads.get(copy);
}

export async function buildWorkingPack(copy: PackWorkingCopy, record: StoredPack): Promise<StoredPack> {
  return (await buildWorkingInput(copy, record)).record;
}

export async function buildWorkingInput(copy: PackWorkingCopy, record: StoredPack) {
  try {
    const input = copy.fieldInputs?.[0];
    if (input) throw new Error(`[${input.path}] ${input.id}.${input.field} 有尚未修正的字段输入。`);
    const snapshot = await snapshotSource(workingPackSource(copy));
    const { parsed, project } = await parsePackWithProject(snapshot);
    return { record: storedPackFromParsed(parsed, record, copy.sourceVersion), revision: copy.revision,
      project };
  } catch (error) {
    const message = `${record.manifest.modName}@${record.manifest.version}：${String(error instanceof Error ? error.message : error)}`;
    if (error instanceof PackParseError && error.diagnostics) throw new PackParseError(message, undefined, error.diagnostics);
    throw new Error(message);
  }
}

export function storedPackFromParsed(parsed: ParsedPack, record: StoredPack, sourceVersion?: string): StoredPack {
  if (parsed.manifest.modName !== record.manifest.modName || parsed.manifest.formatVersion !== record.manifest.formatVersion
    || (parsed.manifest.version !== record.manifest.version && parsed.manifest.version !== sourceVersion)
    || JSON.stringify(parsed.manifest.dependencies) !== JSON.stringify(record.manifest.dependencies)) {
    throw new Error('datapack.json 的 Mod、版本与依赖须与编辑态记录一致。');
  }
  const version = record.manifest.version;
  const pack = { ...record, manifest: { ...parsed.manifest, version },
    datapack: { ...parsed.datapack, version }, images: parsed.images };
  return { ...pack, contentDigest: storedPackContentDigest(pack) };
}

export interface AuthorWorkingPort {
  save(preview: AuthorPackPreview, commit: AuthorFileCommit & { batch: AuthorBatch }): Promise<AuthorSaveReceipt>;
  readBatch(batch: AuthorBatch): Promise<AuthorSaveReceipt | undefined>;
  protectSwitchDraft?(input: AuthorSwitchDraftRequest): Promise<AuthorSwitchDraftStamp>;
  readLeafReplay?(preview: AuthorPackPreview, before: SavedStamp, leaves: readonly string[]): Promise<AuthorPackPreview | undefined>;
  reload(): Promise<AuthorPackPreview>;
}

type AuthorSession = {
  preview: AuthorPackPreview;
  disk: PackWorkingCopy;
  port: AuthorWorkingPort;
  queue: AuthorSaveQueue<PackWorkingCopy>;
};

export type AuthorSaveTarget = { readonly copy: PackWorkingCopy; readonly outcome?: AuthorSaveOutcome; readonly saved?: SavedStamp };

function ownAuthorView(copy: PackWorkingCopy): void {
  if (!Object.isFrozen(copy.baseline)) {
    for (const file of copy.baseline) Object.freeze(file);
    Object.freeze(copy.baseline);
  }
  if (copy.fieldInputs && !Object.isFrozen(copy.fieldInputs)) {
    for (const input of copy.fieldInputs) Object.freeze(input);
    Object.freeze(copy.fieldInputs);
  }
  Object.freeze(copy.changes);
  Object.freeze(copy);
}

interface HistoryEntry {
  readonly before: PackWorkingCopy;
  readonly after: PackWorkingCopy;
  readonly path: string;
  readonly scope?: AuthorLeafScope;
  readonly declarations?: WorkingDeclarationChanges;
}

function leafPaths(tokens: readonly string[]) {
  const result = new Map<string, LeafAddress[]>();
  for (const token of tokens) {
    const address = decodeLeafAddress(token);
    result.set(address[0], [...(result.get(address[0]) ?? []), address]);
  }
  return result;
}

function contentsAt(copy: PackWorkingCopy, file: WorkingFile | undefined) {
  return file && (file.blob ?? workingFileText(copy, file));
}

/** Keep all remote or later values that this particular forward/inverse never touched. */
function projectAttachment(from: PackWorkingCopy, to: PackWorkingCopy, current: PackWorkingCopy, scope?: AuthorLeafScope) {
  const old = new Map(from.baseline.map(file => [file.path, file]));
  const next = new Map(to.baseline.map(file => [file.path, file]));
  const baseline = new Map(current.baseline.map(file => [file.path, file]));
  const changes = { ...current.changes };
  const leafWrites = leafPaths(scope?.leaves ?? []);
  for (const path of new Set([...old.keys(), ...next.keys()])) {
    const before = contentsAt(from, old.get(path));
    const after = contentsAt(to, next.get(path));
    if (before === after) continue;
    const live = contentsAt(current, baseline.get(path));
    const leaves = leafWrites.get(path);
    if (live !== before && leaves && typeof before === 'string' && typeof after === 'string' && typeof live === 'string') {
      Object.defineProperty(changes, path, { value: replayAuthorLeaves(before, after, live, leaves), enumerable: true, configurable: true });
      continue;
    }
    if (live !== before) throw new AuthorWriteConflict('file-moved', `文件已有其他修改，不能直接恢复：${path}`, path);
    delete changes[path];
    const file = next.get(path);
    if (file) {
      baseline.set(path, file);
      if (!file.blob && Object.prototype.hasOwnProperty.call(to.changes, path)) {
        Object.defineProperty(changes, path, { value: to.changes[path], enumerable: true, configurable: true });
      }
    } else baseline.delete(path);
  }
  const oldInputs = new Map(from.fieldInputs?.map(input => [fieldKey(input), input]));
  const nextInputs = new Map(to.fieldInputs?.map(input => [fieldKey(input), input]));
  const inputs = new Map(current.fieldInputs?.map(input => [fieldKey(input), input]));
  for (const key of new Set([...oldInputs.keys(), ...nextInputs.keys()])) {
    const before = JSON.stringify(oldInputs.get(key));
    const after = nextInputs.get(key);
    if (before === JSON.stringify(after)) continue;
    if (JSON.stringify(inputs.get(key)) !== before) throw new Error('待修正输入已有其他修改，不能直接恢复。');
    if (after) inputs.set(key, after);
    else inputs.delete(key);
  }
  return { ...current, baseline: [...baseline.values()], changes, fieldInputs: [...inputs.values()], revision: current.revision + 1 };
}

export class PackWorkingCopies {
  private readonly copies = new Map<string, PackWorkingCopy>();
  private readonly persisted = new Map<string, number>();
  private readonly writes = new Map<string, Promise<void>>();
  private readonly authorTransactions = new Set<string>();
  private readonly undoHistory = new Map<string, HistoryEntry[]>();
  private readonly redoHistory = new Map<string, HistoryEntry[]>();
  private readonly listeners = new Map<string, Set<(copy: PackWorkingCopy) => void>>();
  private readonly persistenceListeners = new Map<string, Set<(copy: PackWorkingCopy, error?: unknown) => void>>();
  private readonly flushTimers = new Map<string, { copy: PackWorkingCopy; timer: ReturnType<typeof setTimeout> }>();
  private readonly authors = new Map<string, AuthorSession>();
  private readonly authorOwners = new WeakMap<PackWorkingCopy, AuthorSession>();
  private readonly pendingHistory = new Map<string, { copy: PackWorkingCopy; accept: () => void }>();
  private store?: WorkingCopyStore;
  get available(): boolean { return Boolean(this.store); }

  async restore(store: WorkingCopyStore): Promise<void> {
    for (const copy of await store.loadWorkingCopies()) {
      this.copies.set(copy.recordId, copy);
      this.persisted.set(copy.recordId, copy.revision);
    }
    this.store = store;
  }

  get(id: string): PackWorkingCopy | undefined { return this.copies.get(id); }
  savedRevision(id: string): number | undefined { return this.persisted.get(id); }
  owns(id: string): boolean { return this.copies.has(id); }
  isAuthorView(id: string): boolean { return this.authors.has(id); }
  authorHead(id: string): number | undefined { return this.authors.get(id)?.preview.root?.head; }
  authorBaseline(id: string): number | undefined { return this.authors.get(id)?.preview.root?.baseline; }
  authorSnapshot(id: string): AuthorPackPreview | undefined { return this.authors.get(id)?.preview; }

  authorSaveState(id: string) { return this.authors.get(id)?.queue.state; }

  workingStamp(copy: PackWorkingCopy) {
    const queue = this.authorOwners.get(copy)?.queue;
    return queue && Object.freeze({ ...queue.record, sessionId: queue.sessionId, revision: copy.revision });
  }

  /** Private-session byte tokens cannot be confused with a durable IDB file revision. */
  workingFileVector(copy: PackWorkingCopy) {
    const owner = this.authorOwners.get(copy);
    if (!owner) return;
    const versions = fileRevisions.get(copy);
    return Object.freeze({ ...owner.queue.record, files: Object.freeze(copy.baseline.map(({ path }) => ({
      path, fileRevision: JSON.stringify([owner.queue.sessionId, versions?.changed.get(path) ?? versions?.base ?? copy.revision]),
    })).sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0)) });
  }

  isDirty(id: string): boolean {
    const open = this.copies.get(id);
    const author = this.authors.get(id);
    return author ? author.queue.dirty : Boolean(open && open.revision !== this.persisted.get(id));
  }

  savedStamp(id: string): SavedStamp | undefined {
    const preview = this.authors.get(id)?.preview;
    if (!preview?.root) return;
    const { recordId, recordEpoch, head, auxiliaryVersion } = preview.root;
    return Object.freeze({ recordId, recordEpoch, head, auxiliaryVersion,
      files: Object.freeze(preview.files.map(({ path, fileRevision }) => Object.freeze({ path, fileRevision }))
        .sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0)) });
  }

  actionTicket(copy: PackWorkingCopy): ActionTicket | undefined {
    return this.authorOwners.get(copy)?.queue.ticket(copy);
  }

  saveAction(ticket: ActionTicket): Promise<AuthorSaveOutcome> {
    const queue = this.authors.get(ticket.requested.recordId)?.queue;
    return queue?.owns(ticket) ? queue.save(ticket) : ticket.result;
  }

  retryAction(ticket: ActionTicket): ActionTicket {
    const queue = this.authors.get(ticket.requested.recordId)?.queue;
    if (!queue?.owns(ticket)) throw new Error('作者保存票已不属于当前会话。');
    return queue.retry(ticket);
  }

  /** Seal a copy of the pending input without advancing its author file or auxiliary heads. */
  async protectSwitchDraft(id: string, unfinished?: AuthorUnfinishedInputs): Promise<
    { readonly kind: 'clean' } | { readonly kind: 'protected'; readonly stamp: AuthorSwitchDraftStamp }
  > {
    if (!this.isDirty(id) && !unfinished?.fields.length) return { kind: 'clean' };
    const copy = this.get(id);
    const author = this.authors.get(id);
    const base = this.savedStamp(id);
    const work = copy && this.workingStamp(copy);
    if (!copy || !author?.port.protectSwitchDraft || !base || !work || !author.preview.root) {
      throw new Error('当前输入无法单独封存，请先保留原稿，不执行此次切换。');
    }
    const preview = author.preview;
    const { files } = this.authorFileDelta(copy, author.disk, preview);
    const stamp = await author.port.protectSwitchDraft({ work, base, source: preview.source,
      baseFiles: preview.files, files, recovery: copy.fieldInputs ?? [], unfinished });
    if (!this.switchDraftStillCurrent(stamp, unfinished?.generation)) {
      throw new Error('封存期间工作稿仍在变化，请为最新输入重新封存。');
    }
    return { kind: 'protected', stamp };
  }

  switchDraftStillCurrent(stamp: AuthorSwitchDraftStamp, inputGeneration = stamp.inputGeneration): boolean {
    const copy = this.get(stamp.recordId);
    const current = copy && this.workingStamp(copy);
    return Boolean(current && current.recordEpoch === stamp.recordEpoch && current.sessionId === stamp.sessionId
      && current.revision === stamp.revision && inputGeneration === stamp.inputGeneration);
  }

  async restoreSwitchDraft(capsule: AuthorSwitchDraft): Promise<PackWorkingCopy> {
    const id = capsule.stamp.recordId;
    const copy = this.get(id);
    const author = this.authors.get(id);
    if (!copy || !author || author.queue.dirty || this.authorTransactions.has(id)) {
      throw new Error('请先处理当前作者输入，不能用恢复草稿覆盖。');
    }
    const preview = await author.port.reload();
    const root = preview.root;
    const stamp = root && { recordId: id, recordEpoch: root.recordEpoch, head: root.head, auxiliaryVersion: root.auxiliaryVersion,
      files: preview.files.map(({ path, fileRevision }) => ({ path, fileRevision })) };
    const observed = this.savedStamp(id);
    if (!stamp || !observed || !sameSavedStamp(stamp, capsule.base) || !sameSavedStamp(stamp, observed)) {
      throw new Error('切换草稿的底本已变化。原稿保留，可另存或人工核对。');
    }
    const versions = new Map(capsule.baseFiles.map(file => [file.path, file]));
    for (const { path, file } of capsule.files) {
      if (file) versions.set(path, { ...file, fileRevision: nextRevision(stamp.head) });
      else versions.delete(path);
    }
    const candidate = await workingViewFromAuthor({ ...preview, baselineFiles: capsule.baseFiles, files: [...versions.values()] });
    if (this.get(id) !== copy || this.authors.get(id) !== author || author.queue.dirty) {
      throw new Error('恢复期间编辑已变化，当前原稿未替换。');
    }
    const next = { ...candidate, fieldInputs: capsule.recovery.map(field => ({ ...field })), revision: copy.revision + 1 };
    if (!capsule.files.length && JSON.stringify(next.fieldInputs) === JSON.stringify(copy.fieldInputs ?? [])) return copy;
    this.recordHistory(id, copy, next, capsule.files[0]?.path ?? next.fieldInputs[0]?.path ?? 'datapack.json');
    return this.replace(next, undefined, undefined, capsule.files.map(file => file.path));
  }

  /** Fix the action prefix synchronously. Later input cannot extend this target. */
  async saveAuthorTarget(copy: PackWorkingCopy): Promise<AuthorSaveTarget> {
    const author = this.authorOwners.get(copy);
    if (!author || this.authors.get(copy.recordId) !== author) throw new Error('该文件会话已关闭或所属包已移除。');
    const outcome = await author.queue.saveCopy(copy);
    if (outcome) return { copy, outcome, ...(outcome.status === 'saved' && { saved: outcome.receipt.saved }) };
    if (this.copies.get(copy.recordId) !== copy) throw new Error('浏览中的作者版本已变化，请重新读取。');
    return { copy, saved: this.savedStamp(copy.recordId) };
  }

  async commitAuthorOrganization(id: string, expected: AuthorPackPreview,
    plan: (preview: AuthorPackPreview) => Promise<readonly AuthorFileChange[]>,
    isCurrent: () => boolean = () => true): Promise<AuthorPackRoot> {
    if (this.authorTransactions.has(id)) throw new Error('正在提交作者文件事务。');
    const author = this.authors.get(id);
    const copy = this.get(id);
    if (!author || !copy || !expected.root) throw new Error('请先保存包内文件。');
    this.authorTransactions.add(id);
    try {
      if (author.queue.dirty) throw new Error('当前包有待保存编辑，请先保存。');
      if (author.preview !== expected || !isCurrent()) throw new Error('作者文件已变化，请重新读取并核对。');
      const edits = await plan(expected);
      if (!isCurrent() || this.authors.get(id) !== author || this.copies.get(id) !== copy || author.preview !== expected) {
        throw new Error('数据包来源已变化，请重新打开。');
      }
      if (!edits.length) return expected.root;
      const versions = new Map(expected.files.map(file => [file.path, file]));
      const paths = new Set<string>();
      for (const { path, expectedFileRevision, file } of edits) {
        if (paths.has(path) || (!isOrganizationControl(path) && !isWorkingMarkdown(path))
          || expectedFileRevision !== (versions.get(path)?.fileRevision ?? null)
          || (file === null ? !versions.has(path) : file.path !== path)) throw new Error(`组织操作的文件地址已变化：${path}`);
        paths.add(path);
        if (file) versions.set(path, { ...file, fileRevision: expected.root.head + 1 });
        else versions.delete(path);
      }
      validateAuthorPaths([...versions.keys()].map(path => path.toLowerCase()));
      const next = { ...await workingViewFromAuthor({ ...expected, files: [...versions.values()] }), revision: copy.revision + 1 };
      if (!isCurrent() || this.authors.get(id) !== author || this.copies.get(id) !== copy || author.preview !== expected) {
        throw new Error('数据包来源已变化，请重新打开。');
      }
      this.recordHistory(id, copy, next, edits[0].path);
      this.replace(next);
      await this.flush(next);
      return author.preview.root!;
    } finally {
      this.authorTransactions.delete(id);
    }
  }

  async restoreBaselineFile(copy: PackWorkingCopy, path: string): Promise<void> {
    await this.restoreAuthorBytes(copy, path, async () => {
      const original = this.authors.get(copy.recordId)?.preview.baselineFiles?.find(file => file.path === path);
      if (!original) throw new Error('包的基线中没有此文件。');
      return original;
    });
  }

  /** The history/restore action owns a whole file, not a parsed leaf or a lossy text buffer. */
  async restoreAuthorBytes(copy: PackWorkingCopy, path: string, read: () => Promise<AuthorFile>,
    isCurrent: () => boolean = () => true): Promise<PackWorkingCopy> {
    const id = copy.recordId;
    const author = this.authors.get(id);
    const requireCurrent = () => {
      if (!author || this.authors.get(id) !== author || this.get(id) !== copy || !isCurrent()) {
        throw new Error('读取期间作者文件或来源已变化。');
      }
      if (this.pendingHistory.has(id) || this.authorTransactions.has(id) || this.authorSaveState(id) === 'conflict') {
        throw new Error('请先处理正在提交或冲突的作者文件操作。');
      }
      if (copy.fieldInputs?.some(input => input.path === path)) throw new Error('请先处理此文件的待修正输入。');
    };
    normalizeArchivePath(path);
    requireCurrent();
    const file = await read();
    if (file.path !== path || !(file.bytes instanceof Blob)) throw new Error(`无法读取此文件的原始字节：${path}`);
    const prior = copy.baseline.find(entry => entry.path === path);
    let content: string | undefined;
    if (file.kind === 'json' || isWorkingMarkdown(path)) {
      try { content = await readWorkingUtf8(file.bytes); } catch { /* Preserve the Blob, never U+FFFD. */ }
    }
    if (path === 'datapack.json') {
      const previous = workingScope(copy);
      const restored = content === undefined ? undefined : JSON.parse(content.replace(/^\uFEFF/, '')) as PackManifest;
      if (!previous || !restored || previous.formatVersion !== restored.formatVersion
        || previous.modName !== restored.modName || previous.name !== restored.name || previous.version !== restored.version) {
        throw new Error('不能通过还原更改数据包身份。');
      }
    }
    const priorKind = prior && (prior.kind ?? (isWorkingMarkdown(path) ? 'other' : 'json'));
    let unchanged = false;
    if (prior && priorKind === file.kind) {
      if (content !== undefined && !prior.blob) unchanged = workingFileText(copy, prior) === content;
      else if (prior.blob && prior.blob.size === file.bytes.size) {
        const [a, b] = await Promise.all([prior.blob.arrayBuffer(), file.bytes.arrayBuffer()]);
        const bytes = new Uint8Array(b);
        unchanged = new Uint8Array(a).every((byte, index) => byte === bytes[index]);
      }
    }
    requireCurrent();
    if (unchanged) return copy;
    const restored: WorkingFile = content === undefined ? { path, content: '', blob: file.bytes, kind: file.kind }
      : { path, content, kind: file.kind };
    const baseline = prior ? copy.baseline.map(entry => entry === prior ? restored : entry) : [...copy.baseline, restored];
    validateAuthorPaths(baseline.map(entry => entry.path.toLowerCase()));
    const changes = { ...copy.changes };
    delete changes[path];
    const next = syncScope(copy, { ...copy, baseline, changes, revision: copy.revision + 1 }, [path]);
    const paths = [path];
    if (next.changes['datapack.json'] !== copy.changes['datapack.json']) paths.push('datapack.json');
    const previous = fileRevisions.get(copy);
    const changed = new Map(previous?.changed);
    for (const changedPath of paths) changed.set(changedPath, next.revision);
    fileRevisions.set(next, { base: previous?.base ?? copy.revision, changed });
    this.recordHistory(id, copy, next, path);
    this.replace(next, undefined, undefined, paths);
    await this.flush(next);
    return next;
  }

  async removeClosedAuthorRecord<T>(id: string, remove: () => Promise<T>): Promise<T> {
    if (this.authorTransactions.has(id) || this.isDirty(id)) throw new Error('请先处理该包未保存的文件。');
    this.authorTransactions.add(id);
    try {
      const result = await remove();
      this.forgetAuthorView(id);
      return result;
    } finally {
      this.authorTransactions.delete(id);
    }
  }

  forgetAuthorView(id: string): void {
    const author = this.authors.get(id);
    if (!author) return;
    this.authors.delete(id);
    this.pendingHistory.delete(id);
    author.queue.close();
    clearTimeout(this.flushTimers.get(id)?.timer);
    this.flushTimers.delete(id);
    this.copies.delete(id);
    this.persisted.delete(id);
    this.undoHistory.delete(id);
    this.redoHistory.delete(id);
  }

  async attachAuthorPreview(preview: AuthorPackPreview, port: AuthorWorkingPort,
    isCurrent: () => boolean = () => true): Promise<PackWorkingCopy> {
    const copy = await workingViewFromAuthor(preview);
    if (!isCurrent()) throw new Error('数据包来源已变化，请重新打开。');
    const existing = this.get(preview.recordId);
    if (existing) return existing;
    const recordEpoch = preview.root?.recordEpoch ?? preview.proposedRecordEpoch;
    if (!recordEpoch || preview.root?.mode === 'source') throw new Error('当前作者文件没有可写身份。');
    const record = Object.freeze({ recordId: preview.recordId, recordEpoch });
    const author: AuthorSession = { preview, disk: copy, port,
      queue: new AuthorSaveQueue(record, crypto.randomUUID(), (saved, batch, leaves) => this.freezeAuthor(saved, author, batch, leaves),
        (saved, outcome) => {
          if (this.authors.get(copy.recordId) !== author || outcome.status === 'superseded') return;
          this.notifyPersistence(saved, outcome.status === 'saved' ? undefined : new AuthorActionNotSaved(outcome));
        }, () => Boolean(author.preview.root)) };
    ownAuthorView(copy);
    this.authors.set(copy.recordId, author);
    this.authorOwners.set(copy, author);
    this.copies.set(copy.recordId, copy);
    this.persisted.set(copy.recordId, copy.revision);
    return copy;
  }

  async reconcileAuthorView(id: string, selection?: { head: number; auxiliaryVersion: number; localRevision: number; keepLocal: boolean },
    isCurrent: () => boolean = () => true) {
    if (this.authorTransactions.has(id)) throw new Error('正在提交作者文件事务。');
    const author = this.authors.get(id);
    const local = this.get(id);
    if (!author || !local) throw new Error('请先打开作者文件。');
    if (author.queue.state === 'pending' || author.queue.state === 'checking') {
      await this.flush(local).catch(() => {});
    }
    if (this.get(id) !== local) throw new Error('核对期间编辑已变化，请重新核对。');
    const original = author.disk;
    const preview = await author.port.reload();
    if (!preview.root || preview.root.recordEpoch !== author.queue.record.recordEpoch) {
      throw new AuthorWriteConflict('record-replaced', '作者文件已被删除和重建，请导出旧工作稿后重新打开。');
    }
    const saved = await workingViewFromAuthor(preview);
    if (!isCurrent()) throw new Error('数据包来源已变化，请重新打开。');
    if (this.authorTransactions.has(id) || this.get(id) !== local || author.disk !== original) throw new Error('核对期间编辑已变化，请重新核对。');
    const head = preview.root?.head ?? 0;
    const auxiliaryVersion = preview.root?.auxiliaryVersion ?? 0;
    if (selection && (selection.head !== head || selection.auxiliaryVersion !== auxiliaryVersion || selection.localRevision !== local.revision)) {
      throw new Error('作者版本已再次变化，请重新核对。');
    }
    const mapFiles = (copy: PackWorkingCopy) => new Map(copy.baseline.map(file => [file.path, file]));
    const baseFiles = mapFiles(original);
    const localFiles = mapFiles(local);
    const savedFiles = mapFiles(saved);
    const baseline = new Map(savedFiles);
    const changes: Record<string, string> = { ...saved.changes };
    const conflicts = new Map<string, { path: string; local?: string; saved?: string }>();
    const content = (copy: PackWorkingCopy, files: Map<string, WorkingFile>, path: string) => {
      const file = files.get(path);
      return file && workingFileText(copy, file);
    };
    const originalVersions = new Map(author.preview.files.map(file => [file.path, file.fileRevision]));
    const savedVersions = new Map(preview.files.map(file => [file.path, file.fileRevision]));
    const display = (value: string | Blob | undefined) => value instanceof Blob ? '原始字节文件' : value;
    let markdownChanged = false;
    for (const path of new Set([...baseFiles.keys(), ...localFiles.keys()])) {
      const markdown = isWorkingMarkdown(path);
      const opaque = [baseFiles, localFiles, savedFiles].some(files => files.get(path)?.blob);
      if (!opaque && !markdown && !editableWorkingFile(path)) continue;
      const old = content(original, baseFiles, path);
      const pending = content(local, localFiles, path);
      const current = content(saved, savedFiles, path);
      const oldBytes = baseFiles.get(path)?.blob;
      const pendingBytes = localFiles.get(path)?.blob;
      const savedBytes = savedFiles.get(path)?.blob;
      if ((oldBytes ?? old) === (pendingBytes ?? pending)) continue;
      const latest = savedBytes && originalVersions.get(path) === savedVersions.get(path) ? oldBytes ?? savedBytes : savedBytes ?? current;
      const stableVersion = originalVersions.get(path) === savedVersions.get(path);
      const choose = (keepLocal?: boolean) => {
        // An unseen rewrite may have changed this value and changed it back.
        // Without a leaf proof, require explicit review even if the current texts happen to agree.
        if (!stableVersion && keepLocal === undefined) return authorConflict;
        return markdown || opaque ? mergeAuthorText(oldBytes ?? old, pendingBytes ?? pending, latest, keepLocal)
          : mergeAuthorFile(old, pending, current, keepLocal, path);
      };
      let merged = choose();
      if (merged === authorConflict) {
        conflicts.set(path, { path, local: display(pendingBytes ?? pending), saved: display(latest) });
        merged = !selection || !selection.keepLocal ? latest : choose(true);
        if (merged === authorConflict) throw new Error(`无法解决作者文件冲突：${path}。`);
      }
      if (merged === latest) continue;
      markdownChanged ||= markdown;
      if (merged === undefined) {
        baseline.delete(path);
        delete changes[path];
      } else if (merged instanceof Blob || savedBytes) {
        baseline.set(path, typeof merged === 'string' ? { path, content: merged } : { path, content: '', blob: merged, kind: localFiles.get(path)?.kind ?? savedFiles.get(path)?.kind });
        delete changes[path];
      } else if (baseline.has(path)) {
        Object.defineProperty(changes, path, { value: merged, enumerable: true, configurable: true, writable: true });
      } else {
        baseline.set(path, { path, content: merged });
      }
    }
    if (markdownChanged) validateAuthorPaths([...baseline.keys()].map(path => path.toLowerCase()));
    const inputs = (copy: PackWorkingCopy) => new Map((copy.fieldInputs ?? []).map(input => [fieldKey(input), input]));
    const originalInputs = inputs(original);
    const localInputs = inputs(local);
    const mergedInputs = inputs(saved);
    for (const key of new Set([...originalInputs.keys(), ...localInputs.keys()])) {
      const old = originalInputs.get(key);
      const pending = localInputs.get(key);
      if (JSON.stringify(old) === JSON.stringify(pending)) continue;
      const current = mergedInputs.get(key);
      const address = (pending ?? old)!;
      const path = address.path;
      const storedValue = fieldValueAt(content(saved, savedFiles, path), address);
      const changedInStorage = JSON.stringify(current) !== JSON.stringify(old)
        || storedValue !== fieldValueAt(content(original, baseFiles, path), address);
      if (changedInStorage) {
        if (!conflicts.has(path)) conflicts.set(path, { path, local: pending?.raw, saved: current?.raw ?? content(saved, savedFiles, path) });
        if (!selection?.keepLocal) continue;
        if (storedValue === authorConflict) throw new Error(`待修正输入的声明已无法定位：${path}。请采用已保存版本。`);
      }
      if (pending) mergedInputs.set(key, changedInStorage ? { ...pending, original: storedValue as string | undefined } : pending);
      else mergedInputs.delete(key);
    }
    if (conflicts.size && !selection) return { head, auxiliaryVersion, localRevision: local.revision, conflicts: [...conflicts.values()] };

    const next = syncScope(saved, { ...saved, baseline: [...baseline.values()], changes, fieldInputs: [...mergedInputs.values()],
      revision: Math.max(saved.revision, local.revision) + 1 }, [...new Set([...savedFiles.keys(), ...baseline.keys()])]);
    const unknownPaths = new Set(changedDeclarationPaths(local, next));
    // Equal file bytes do not certify an externally replaced file version.
    for (const path of new Set([...originalVersions.keys(), ...savedVersions.keys()])) {
      if (originalVersions.get(path) !== savedVersions.get(path)) unknownPaths.add(path);
    }
    const unsaved = new Set(author.queue.reconcile());
    for (const history of [this.undoHistory, this.redoHistory]) {
      history.set(id, (history.get(id) ?? []).filter(entry => !unsaved.has(entry.after)));
    }
    this.pendingHistory.delete(id);
    author.disk = saved;
    author.preview = preview;
    this.persisted.set(id, saved.revision);
    if (!this.authorFileDelta(next, saved, preview).files.length
      && JSON.stringify(next.fieldInputs ?? []) === JSON.stringify(saved.fieldInputs ?? [])) {
      ownAuthorView(next);
      this.copies.set(id, next);
      this.authorOwners.set(next, author);
      this.persisted.set(id, next.revision);
      publishDeclarationChange(local, next, [...unknownPaths]);
      this.notifyWorkChange(next);
    } else {
      this.recordHistory(id, saved, next, conflicts.keys().next().value ?? next.fieldInputs?.[0]?.path ?? 'datapack.json');
      this.replace(next, undefined, undefined, [...unknownPaths]);
      await this.flush(next);
    }
    return { head, auxiliaryVersion, localRevision: next.revision, conflicts: [] };
  }
  subscribe(id: string, listener: (copy: PackWorkingCopy) => void): () => void {
    const listeners = this.listeners.get(id) ?? new Set();
    this.listeners.set(id, listeners);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (!listeners.size) this.listeners.delete(id);
    };
  }
  subscribePersistence(id: string, listener: (copy: PackWorkingCopy, error?: unknown) => void): () => void {
    const listeners = this.persistenceListeners.get(id) ?? new Set();
    this.persistenceListeners.set(id, listeners);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (!listeners.size) this.persistenceListeners.delete(id);
    };
  }
  get hasUnsavedWork(): boolean {
    return [...this.copies.keys()].some(id => this.isDirty(id));
  }

  async create(record: StoredPack, source?: PackSource, sourceVersion?: string): Promise<PackWorkingCopy> {
    const originalId = record.sourcePackRecordId ?? record.id;
    const existing = this.copies.get(record.id);
    if (existing) { await this.flush(existing); return existing; }
    if (!this.store) throw new Error('工作文件存储不可用。');
    const snapshot = source && await snapshotSource(source);
    const baseline: WorkingFile[] = snapshot
      ? await Promise.all(snapshot.entries.map(async entry => ({
        path: normalizeArchivePath(entry.originalPath ?? entry.path), content: await entry.read(),
      })))
      : [
        { path: 'datapack.json', content: serializeArchiveJson({ ...record.manifest, formatVersion: 2,
          definitions: ['content.json'], order: declarationOrder(record.datapack) }) },
        { path: 'content.json', content: serializeArchiveJson(record.datapack) },
        ...record.images.map(image => ({
          path: image.path,
          content: Uint8Array.from(atob(image.url.split(',')[1] ?? ''), char => char.charCodeAt(0)),
        })),
      ];
    await snapshot?.verify();
    if (baseline.length !== new Set(baseline.map(file => file.path)).size) throw new Error('源包含有重复文件路径。');
    const copy: PackWorkingCopy = { originalId, recordId: record.id, source: source ? 'zip' : 'generated',
      sourceVersion: source ? sourceVersion : undefined, baseline, changes: {}, revision: 0 };
    await buildWorkingPack(copy, record);
    if ([...this.copies.values()].some(item => item.originalId === originalId)) {
      throw new Error('该原始包已有工作副本，请打开原来绑定的编辑态记录。');
    }
    this.copies.set(copy.recordId, copy);
    try { await this.flush(copy); } catch (error) {
      this.copies.delete(copy.recordId);
      throw error;
    }
    return copy;
  }

  edit(id: string, path: string, text: string): PackWorkingCopy {
    const copy = this.get(id);
    if (!copy) throw new Error('工作副本不可用。');
    return this.write(id, copy.revision, [{ path, text }]);
  }

  writeFrom(copy: PackWorkingCopy, files: readonly WorkingTextChange[],
    fieldInputs?: readonly WorkingFieldInput[], scope?: AuthorLeafScope, declarations?: WorkingDeclarationChanges): PackWorkingCopy {
    if (this.get(copy.recordId) !== copy) throw new Error('作者工作会话或文件已变化，请重新读取。');
    return this.write(copy.recordId, copy.revision, files, fieldInputs, scope, declarations);
  }

  write(id: string, expectedRevision: number, files: readonly WorkingTextChange[],
    fieldInputs?: readonly WorkingFieldInput[], scope?: AuthorLeafScope, declarations?: WorkingDeclarationChanges): PackWorkingCopy {
    if (this.pendingHistory.has(id)) throw new Error('请先保存或核对待处理的撤销／重做。');
    if (this.authorTransactions.has(id)) throw new Error('正在提交作者文件事务。');
    const copy = this.get(id);
    if (!copy || copy.revision !== expectedRevision) throw new Error('工作文件已变化，请重新读取后重试。');
    if (new Set(files.map(file => file.path)).size !== files.length) throw new Error('同一事务内的文件路径不能重复。');
    const changes = { ...copy.changes };
    let baseline = copy.baseline;
    let changedPath: string | undefined;
    const changedPaths = new Set<string>();
    for (const { path, text, create } of files) {
      const file = baseline.find(entry => entry.path === path);
      const markdown = isWorkingMarkdown(path) && this.authors.has(id);
      if (!markdown && !editableWorkingFile(path)) throw new Error(`此工作文件不可编辑：${path}`);
      if (create || text === null) {
        if (!markdown && (!copy.entityFileMod || !this.authors.has(id))) throw new Error('当前包不支持独立实体文件操作。');
        if (markdown) normalizeProjectPath(path);
        else normalizeArchivePath(path);
        if (create && text !== null) {
          if (baseline.some(entry => entry.path.toLowerCase() === path.toLowerCase())) throw new Error(`文件路径已存在：${path}`);
          if (markdown) validateAuthorPaths([...baseline.map(entry => entry.path), path].map(candidate => candidate.toLowerCase()));
          baseline = [...baseline, { path, content: text }];
        } else {
          if (!file) throw new Error(`文件不存在：${path}`);
          if ((fieldInputs ?? copy.fieldInputs)?.some(input => input.path === path)) throw new Error('请先处理此文件的待修正输入。');
          baseline = baseline.filter(entry => entry !== file);
          delete changes[path];
        }
        changedPaths.add(path);
        changedPath ??= path;
        continue;
      }
      if (!file) throw new Error(`此工作文件不可编辑：${path}`);
      if (markdown && file.blob) throw new Error(`[${path}] 无法编辑无效的 UTF-8 文本。`);
      if (!file.blob && workingFileText(copy, file) === text) continue;
      if (file.blob) {
        // Raw JSON replacement is explicit; never write the lossy decoded form automatically.
        baseline = baseline.map(entry => entry === file ? { path, content: text } : entry);
        delete changes[path];
      } else Object.defineProperty(changes, path, { value: text, enumerable: true, configurable: true, writable: true });
      changedPaths.add(path);
      changedPath ??= path;
    }
    const changedFields = fieldInputs !== undefined && JSON.stringify(fieldInputs) !== JSON.stringify(copy.fieldInputs ?? []);
    if (!changedPath && !changedFields && !declarations?.effects.length) return copy;
    if (this.authors.has(id)) validateAuthorPaths(baseline.map(file => file.path.toLowerCase()));
    const next = syncScope(copy, { ...copy, baseline, changes, fieldInputs: fieldInputs ?? copy.fieldInputs, revision: copy.revision + 1 }, files.map(file => file.path));
    const scopeChanged = next.changes['datapack.json'] !== copy.changes['datapack.json'];
    const leaves = !changedFields && !scopeChanged && files.every(file => !file.create && file.text !== null) ? scope : undefined;
    if (scopeChanged) changedPaths.add('datapack.json');
    this.recordHistory(id, copy, next, changedPath ?? declarations?.effects[0]?.address.path
      ?? fieldInputs?.[0]?.path ?? copy.fieldInputs![0].path, leaves, declarations);
    const previous = fileRevisions.get(copy);
    const changed = new Map(previous?.changed);
    for (const file of files) changed.set(file.path, next.revision);
    if (scopeChanged) changed.set('datapack.json', next.revision);
    fileRevisions.set(next, { base: previous?.base ?? copy.revision, changed });
    return this.replace(next, leaves, declarations, [...changedPaths]);
  }

  private recordHistory(id: string, before: PackWorkingCopy, after: PackWorkingCopy, path: string, scope?: AuthorLeafScope, declarations?: WorkingDeclarationChanges): void {
    const history = this.undoHistory.get(id) ?? [];
    history.push({ path, before, after, scope, declarations });
    if (history.length > 30) history.shift();
    this.undoHistory.set(id, history);
    this.redoHistory.delete(id);
  }

  undo(id: string): { copy: PackWorkingCopy; path: string } | undefined {
    return this.moveHistory(id, this.undoHistory, this.redoHistory, false);
  }

  redo(id: string): { copy: PackWorkingCopy; path: string } | undefined {
    return this.moveHistory(id, this.redoHistory, this.undoHistory, true);
  }

  private moveHistory(id: string, source: typeof this.undoHistory, target: typeof this.undoHistory, forward: boolean) {
    if (this.authorTransactions.has(id) || this.pendingHistory.has(id) || this.authorSaveState(id) === 'conflict') return undefined;
    const copy = this.copies.get(id);
    const stack = source.get(id);
    const last = stack?.[stack.length - 1];
    if (!copy || !stack || !last) return undefined;
    const [from, to] = forward ? [last.before, last.after] : [last.after, last.before];
    const next = projectAttachment(from, to, copy, last.scope);
    validateAuthorPaths(next.baseline.map(file => file.path.toLowerCase()));
    const accept = () => {
      stack.pop();
      const history = target.get(id) ?? [];
      history.push(last);
      target.set(id, history);
    };
    const original = last.declarations;
    const declarations = forward || !original ? original : { coveredPaths: original.coveredPaths,
      effects: original.effects.map(effect => effect.kind === 'break' ? effect : {
        kind: 'move' as const, toPath: effect.address.path, address: { ...effect.address, path: effect.toPath } }) };
    if (!this.authors.has(id)) {
      accept();
      return { copy: this.replace(next, undefined, declarations), path: last.path };
    }
    this.pendingHistory.set(id, { copy: next, accept });
    this.replace(next, undefined, declarations);
    const ticket = this.actionTicket(next)!;
    void this.saveAction(ticket);
    return { copy: next, path: last.path };
  }

  private notifyWorkChange(next: PackWorkingCopy): void {
    for (const listener of this.listeners.get(next.recordId) ?? []) {
      try { listener(next); }
      catch (error) { console.error('Author working-change observer failed', error); }
    }
  }

  private replace(next: PackWorkingCopy, scope?: AuthorLeafScope, declarations?: WorkingDeclarationChanges, paths?: readonly string[]): PackWorkingCopy {
    const before = this.copies.get(next.recordId);
    this.copies.set(next.recordId, next);
    const author = this.authors.get(next.recordId);
    if (author) {
      ownAuthorView(next);
      this.authorOwners.set(next, author);
      author.queue.accept(next, scope);
    } else {
      const pending = this.flushTimers.get(next.recordId);
      if (pending) clearTimeout(pending.timer);
      const timer = setTimeout(() => {
        this.flushTimers.delete(next.recordId);
        void this.flush(next).catch(() => {});
      }, 150);
      this.flushTimers.set(next.recordId, { copy: next, timer });
    }
    if (before) publishDeclarationChange(before, next, paths ?? changedDeclarationPaths(before, next), declarations);
    this.notifyWorkChange(next);
    return next;
  }

  private notifyPersistence(copy: PackWorkingCopy, error?: unknown): void {
    for (const listener of this.persistenceListeners.get(copy.recordId) ?? []) {
      try { listener(copy, error); }
      catch (cause) { console.error('Author persistence observer failed', cause); }
    }
  }

  async flush(copy: PackWorkingCopy): Promise<void> {
    const { recordId } = copy;
    if (this.authorOwners.has(copy)) {
      const { outcome } = await this.saveAuthorTarget(copy);
      if (outcome && outcome.status !== 'saved') throw new AuthorActionNotSaved(outcome);
      return;
    }
    if (this.authors.has(recordId)) throw new Error('作者工作会话已变化，请重新打开。');
    const scheduled = this.flushTimers.get(recordId);
    if (scheduled?.copy === copy) {
      clearTimeout(scheduled.timer);
      this.flushTimers.delete(recordId);
    }
    const previous = this.writes.get(recordId);
    const task = (previous?.catch(() => {}) ?? Promise.resolve()).then(async () => {
      if (!this.copies.has(recordId)) throw new Error('该文件会话已关闭或所属包已移除。');
      const expected = this.persisted.get(recordId) ?? null;
      if (expected !== null && expected >= copy.revision) return;
      if (this.authors.has(recordId)) throw new Error('作者工作会话已变化，请重新打开。');
      if (!this.store) throw new Error('工作文件存储不可用。');
      await this.store.saveWorkingCopy(copy, expected);
      this.persisted.set(recordId, copy.revision);
    }).then(() => this.notifyPersistence(copy), error => {
      this.notifyPersistence(copy, error);
      throw error;
    });
    this.writes.set(recordId, task);
    void task.finally(() => { if (this.writes.get(recordId) === task) this.writes.delete(recordId); }).catch(() => {});
    return task;
  }

  private freezeAuthor(copy: PackWorkingCopy, author: AuthorSession, batch: AuthorBatch, leaves: readonly string[]) {
    let frozen = this.prepareAuthorWrite(copy, author, batch, leaves);
    const original = author.preview;
    return {
      write: async () => {
        try { return await frozen.write(); }
        catch (cause) {
          const stamp = this.savedStamp(copy.recordId);
          if (!(cause instanceof AuthorWriteConflict) || cause.reason !== 'head-moved' || !frozen.leaves.length
            || !stamp || !author.port.readLeafReplay || original !== author.preview || this.get(copy.recordId) !== copy) throw cause;
          const fresh = await author.port.readLeafReplay(original, stamp, frozen.leaves);
          if (!fresh) throw cause;
          const disk = await workingViewFromAuthor(fresh);
          if (original !== author.preview || this.get(copy.recordId) !== copy || this.authors.get(copy.recordId) !== author) throw cause;
          let merged: PackWorkingCopy;
          try { merged = { ...projectAttachment(author.disk, copy, disk, { leaves: frozen.leaves }), revision: copy.revision + 1 }; }
          catch { throw cause; }
          const previous = fileRevisions.get(copy);
          const touches = new Map(previous?.changed);
          const beforePaths = new Map(original.files.map(row => [row.path, row.fileRevision]));
          const freshPaths = new Map(fresh.files.map(row => [row.path, row.fileRevision]));
          const changedPaths = [...new Set([...beforePaths.keys(), ...freshPaths.keys()])]
            .filter(path => beforePaths.get(path) !== freshPaths.get(path));
          for (const path of changedPaths) touches.set(path, merged.revision);
          fileRevisions.set(merged, { base: previous?.base ?? copy.revision, changed: touches });
          author.queue.rebaseInFlight(copy, merged);
          author.preview = fresh;
          author.disk = disk;
          ownAuthorView(merged);
          this.copies.set(copy.recordId, merged);
          this.authorOwners.set(merged, author);
          frozen = this.prepareAuthorWrite(merged, author, batch, leaves);
          // The storage transaction proves leaf-only intervening changes for these paths only.
          const coveredPaths = [...leafPaths(frozen.leaves).keys()];
          publishDeclarationChange(copy, merged, changedPaths, { coveredPaths, effects: [] });
          this.notifyWorkChange(merged);
          return frozen.write();
        }
      },
      inspect: () => author.port.readBatch(batch),
      accept: (receipt: AuthorSaveReceipt) => frozen.accept(receipt),
    };
  }

  private prepareAuthorWrite(copy: PackWorkingCopy, author: AuthorSession, batch: AuthorBatch, leaves: readonly string[]) {
    const { preview, disk } = author;
    const { files, versions, removed } = this.authorFileDelta(copy, disk, preview);
    const expected = preview.root ?? { head: 0, auxiliaryVersion: 0 };
    const head = expected.head + Number(files.length > 0);
    const fileVersions = new Map(preview.files.map(file => [file.path, file.fileRevision]));
    for (const file of files) {
      if (file.file) fileVersions.set(file.path, head);
      else fileVersions.delete(file.path);
    }
    const before = new Map((disk.fieldInputs ?? []).map(input => [fieldKey(input), input]));
    const after = new Map((copy.fieldInputs ?? []).map(input => [fieldKey(input), input]));
    const recovery: NonNullable<AuthorFileCommit['recovery']>[number][] = [];
    for (const [key, input] of before) {
      if (!after.has(key)) recovery.push({ kind: 'clear', address: fieldAddress(input) });
    }
    for (const [key, input] of after) {
      if (JSON.stringify(before.get(key)) === JSON.stringify(input)) {
        const changed = files.find(file => file.path === input.path)?.file;
        const underlying = changed && copy.baseline.find(file => file.path === input.path);
        if (!underlying || underlying.blob || fieldValueAt(workingFileText(copy, underlying), input) !== input.original) continue;
      }
      const baseFileRevision = fileVersions.get(input.path);
      if (baseFileRevision === undefined) throw new Error(`待修正输入的文件不存在：${input.path}`);
      recovery.push({ kind: 'set', input: { ...fieldAddress(input), rawInput: input.raw, original: input.original,
        baseRevision: head, baseFileRevision, updatedAt: Date.now() } });
    }
    const paths = new Set(files.map(file => file.path));
    const scoped = leaves.filter(leaf => paths.has(decodeLeafAddress(leaf)[0]));
    const authoredLeaves = !recovery.length && scoped.length && files.every(file =>
      file.file !== null && file.expectedFileRevision !== null && scoped.some(leaf => decodeLeafAddress(leaf)[0] === file.path)) ? scoped : [];
    const commit = { expected, files, recovery, batch, authoredLeaves };
    return {
      leaves: authoredLeaves,
      write: () => author.port.save(preview, commit),
      accept: ({ saved }: AuthorSaveReceipt) => {
        for (const { path, file } of files) {
          if (file) versions.set(path, { ...file, fileRevision: saved.head });
          else versions.delete(path);
        }
        const savedRecovery = new Map(preview.recovery?.filter(input => !removed.has(input.path))
          .map(input => [addressKey(input), input]));
        for (const change of recovery) {
          if (change.kind === 'set') savedRecovery.set(addressKey(change.input), change.input);
          else savedRecovery.delete(addressKey(change.address));
        }
        const root = { ...(preview.root ?? { recordId: preview.recordId, recordEpoch: saved.recordEpoch,
          mode: 'editing' as const, baseline: 0, source: { ...preview.source, archiveAvailable: false } }),
        head: saved.head, auxiliaryVersion: saved.auxiliaryVersion };
        author.preview = { ...preview, root, files: [...versions.values()], recovery: [...savedRecovery.values()] };
        author.disk = copy;
        if (this.authors.get(copy.recordId) === author) {
          this.persisted.set(copy.recordId, copy.revision);
          const history = this.pendingHistory.get(copy.recordId);
          if (history?.copy === copy) {
            this.pendingHistory.delete(copy.recordId);
            history.accept();
          }
        }
      },
    };
  }

  private authorFileDelta(copy: PackWorkingCopy, disk: PackWorkingCopy, preview: AuthorPackPreview) {
    const onDisk = new Map(disk.baseline.map(file => [file.path, file]));
    const versions = new Map(preview.files.map(file => [file.path, file]));
    const removed = new Set(onDisk.keys());
    const files: AuthorFileChange[] = [];
    for (const file of copy.baseline) {
      removed.delete(file.path);
      const markdown = isWorkingMarkdown(file.path);
      const previous = onDisk.get(file.path);
      if (previous === file && copy.changes[file.path] === disk.changes[file.path]) continue;
      const text = workingFileText(copy, file);
      if (previous && (file.blob ? previous.blob === file.blob : !previous.blob && workingFileText(disk, previous) === text)) continue;
      files.push({ path: file.path, expectedFileRevision: versions.get(file.path)?.fileRevision ?? null,
        file: { path: file.path, kind: file.kind ?? versions.get(file.path)?.kind ?? (markdown ? 'other' : 'json'), bytes: file.blob ?? new Blob([text]) } });
    }
    for (const path of removed) files.push({ path, expectedFileRevision: versions.get(path)!.fileRevision, file: null });
    return { files, versions, removed };
  }

  capture(): ReadonlyMap<string, PackWorkingCopy> { return new Map(this.copies); }

  async freeze(): Promise<ReadonlyMap<string, PackWorkingCopy>> {
    const copies = this.capture();
    await Promise.all([...copies.values()].map(copy => this.flush(copy)));
    return copies;
  }
}
