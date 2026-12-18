import { normalizeArchivePath } from '../archive/archive-writer';
import { assertAuthorBatch, authorActionKey, authorBatchKey, AuthorWriteConflict,
  type AuthorBatch, type AuthorSaveReceipt, type SavedStamp } from './author-save-contract';

export const authorStores = {
  pack: 'author-pack',
  revision: 'author-revision',
  file: 'author-file',
  recovery: 'author-recovery',
  archive: 'author-archive',
  receipt: 'author-receipts',
  switchDraft: 'author-switch-draft',
} as const;

/** The name/version of the identified prior project before its immutable copy is renamed. */
export interface AuthorPackPredecessor {
  readonly modName: string;
  readonly name: string;
  readonly version: string;
}

export interface AuthorPackSource {
  readonly kind: 'imported-archive' | 'generated-from-record' | 'copied' | 'imported-editing';
  readonly originalRecordId?: string;
  readonly sourceRevision?: number;
  readonly predecessor?: AuthorPackPredecessor;
}

export interface AuthorPackRoot {
  readonly recordId: string;
  readonly recordEpoch: string;
  readonly mode: 'editing' | 'source';
  readonly head: number;
  readonly baseline: number;
  readonly auxiliaryVersion: number;
  readonly source: AuthorPackSource & { readonly archiveAvailable: boolean };
}

export interface AuthorFile {
  readonly path: string;
  readonly bytes: Blob;
  readonly kind: 'json' | 'asset' | 'other';
}

export interface AuthorPackRevision {
  readonly recordId: string;
  readonly revision: number;
  readonly parentRevision: number | null;
  readonly files: readonly { readonly path: string; readonly fileRevision: number }[];
  readonly changedPaths: readonly string[];
  /** Absent means a broad touch. These keys have been checked against the actual bytes. */
  readonly authoredLeaves?: readonly string[];
}

/** Last successful explicit editor run, pinned to immutable saved file bytes. */
export interface AuthorPreviewRun {
  readonly recordId: string;
  readonly recordEpoch: string;
  readonly path: string;
  readonly revision: number;
  readonly fileRevision: number;
}

export interface AuthorFieldAddress {
  readonly path: string;
  readonly table: string;
  readonly declarationId: string;
  readonly fieldPath: string;
}

export interface AuthorRecoveryInput extends AuthorFieldAddress {
  readonly rawInput: string;
  readonly original?: string;
  readonly baseRevision: number;
  readonly baseFileRevision: number;
  readonly updatedAt: number;
}

export interface AuthorVersion {
  readonly recordEpoch?: string;
  readonly head: number;
  readonly auxiliaryVersion: number;
}

export type AuthorFileChange = { readonly path: string; readonly expectedFileRevision: number | null }
  & ({ readonly file: AuthorFile } | { readonly file: null });

export interface AuthorFileCommit {
  readonly expected: AuthorVersion;
  readonly batch?: AuthorBatch;
  readonly authoredLeaves?: readonly string[];
  /** Supplied only after the storage adapter verifies the actual staged material. */
  readonly requestDigest?: string;
  readonly files: readonly AuthorFileChange[];
  readonly recovery?: readonly (
    { readonly kind: 'set'; readonly input: AuthorRecoveryInput }
    | { readonly kind: 'clear'; readonly address: AuthorFieldAddress }
  )[];
}

export type AuthorDirectoryChange =
  | { readonly kind: 'create'; readonly recordId: string; readonly recordEpoch?: string; readonly mode: AuthorPackRoot['mode'];
    readonly source: AuthorPackSource; readonly files: readonly AuthorFile[]; readonly archive?: Blob;
    readonly firstCommit?: AuthorFileCommit }
  | { readonly kind: 'update-manifest'; readonly recordId: string; readonly commit: AuthorFileCommit }
  | { readonly kind: 'delete'; readonly recordId: string; readonly expected: AuthorVersion };

export function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function prepareAuthorCommit(commit: AuthorFileCommit): Promise<AuthorFileCommit> {
  const files = commit.files.map(change => ({ ...change, file: change.file && { ...change.file } }));
  const recovery = commit.recovery?.map(change => change.kind === 'clear'
    ? { kind: 'clear' as const, address: { ...change.address } }
    : { kind: 'set' as const, input: { ...change.input } });
  const expected = { ...commit.expected };
  const authoredLeaves = commit.authoredLeaves && [...commit.authoredLeaves];
  const batch = commit.batch && { ...commit.batch,
    actions: commit.batch.actions.map(action => ({ ...action, requested: { ...action.requested } })) };
  if (!batch) return { expected, files, recovery };
  const digest = async (bytes: ArrayBuffer) =>
    Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), byte => byte.toString(16).padStart(2, '0')).join('');
  const payload = Promise.all(files.map(async ({ path, expectedFileRevision, file }) => [
    path, expectedFileRevision, file?.kind ?? null, file ? await digest(await file.bytes.arrayBuffer()) : null,
  ]));
  const encoded = new TextEncoder().encode(JSON.stringify({ expected, files: await payload, recovery, authoredLeaves }));
  return { expected, files, recovery, batch, authoredLeaves, requestDigest: await digest(encoded.buffer) };
}

/** Keys in the child stores start with recordId, then a string or number. */
export function authorRecordRange(recordId: string): IDBKeyRange {
  return IDBKeyRange.bound([recordId], [recordId, []], false, true);
}

// Batch and action keys start with a string recordId. The array namespace cannot collide even if a record is named 'preview-run'.
const previewRunNamespace = ['preview-run'];
function authorPreviewRunKey(recordId: string, recordEpoch: string, path: string): IDBValidKey {
  return [previewRunNamespace, recordId, recordEpoch, path];
}

export function authorPreviewRunRange(recordId: string, recordEpoch: string): IDBKeyRange {
  const prefix = [previewRunNamespace, recordId, recordEpoch];
  return IDBKeyRange.bound(prefix, [...prefix, []], false, true);
}

function validPreviewRun(run: AuthorPreviewRun | undefined, root: AuthorPackRoot, path: string): run is AuthorPreviewRun {
  return Boolean(run && run.recordId === root.recordId && run.recordEpoch === root.recordEpoch && run.path === path
    && Number.isSafeInteger(run.revision) && run.revision >= 0 && run.revision <= root.head
    && Number.isSafeInteger(run.fileRevision) && run.fileRevision >= 0 && run.fileRevision <= run.revision);
}

async function previewFileExists(tx: IDBTransaction, run: AuthorPreviewRun): Promise<boolean> {
  const snapshot = await requestResult<AuthorPackRevision | undefined>(
    tx.objectStore(authorStores.revision).get([run.recordId, run.revision]));
  return Boolean(snapshot?.recordId === run.recordId && snapshot.revision === run.revision
    && snapshot.files.some(file => file.path === run.path && file.fileRevision === run.fileRevision)
    && await requestResult(tx.objectStore(authorStores.file).getKey([run.recordId, run.path, run.fileRevision])) !== undefined);
}

export async function readAuthorPreviewRun(tx: IDBTransaction, recordId: string, path: string): Promise<AuthorPreviewRun | undefined> {
  const root = await requestResult<AuthorPackRoot | undefined>(tx.objectStore(authorStores.pack).get(recordId));
  if (root?.mode !== 'editing' || root.recordId !== recordId || !root.recordEpoch) return;
  const run = await requestResult<AuthorPreviewRun | undefined>(
    tx.objectStore(authorStores.receipt).get(authorPreviewRunKey(recordId, root.recordEpoch, path)));
  if (validPreviewRun(run, root, path) && await previewFileExists(tx, run)) return Object.freeze(run);
}

export async function recordAuthorPreviewRun(tx: IDBTransaction, run: AuthorPreviewRun, isCurrent: () => boolean): Promise<boolean> {
  if (!isCurrent()) return false;
  const root = await requestResult<AuthorPackRoot | undefined>(tx.objectStore(authorStores.pack).get(run.recordId));
  if (root?.mode !== 'editing' || !root.recordEpoch || !validPreviewRun(run, root, run.path) || root.head !== run.revision
    || !await previewFileExists(tx, run)) return false;
  const receipts = tx.objectStore(authorStores.receipt);
  const key = authorPreviewRunKey(run.recordId, run.recordEpoch, run.path);
  const prior = await requestResult<AuthorPreviewRun | undefined>(receipts.get(key));
  // Requests above yielded to other UI work; recheck the originating preview at the publication point.
  if (!isCurrent()) return false;
  if (validPreviewRun(prior, root, run.path) && prior.revision >= run.revision) {
    return prior.revision === run.revision && prior.fileRevision === run.fileRevision;
  }
  await requestResult(receipts.put(run, key));
  return true;
}

export function validateAuthorPaths(paths: Iterable<string>): void {
  const seen = new Set<string>();
  for (const path of paths) {
    normalizeArchivePath(path);
    if (seen.has(path)) throw new Error(`作者文件路径重复：${path}`);
    seen.add(path);
  }
  for (const path of seen) {
    for (let end = path.indexOf('/'); end !== -1; end = path.indexOf('/', end + 1)) {
      if (seen.has(path.slice(0, end))) throw new Error(`作者文件路径与目录冲突：${path}`);
    }
  }
}

export function nextRevision(revision: number): number {
  if (!Number.isSafeInteger(revision + 1)) throw new Error('修订号已达上限。');
  return revision + 1;
}

export function requireAuthorVersion(root: AuthorPackRoot | undefined, expected: AuthorVersion): AuthorPackRoot {
  if (!root || !root.recordEpoch || root.recordEpoch !== expected.recordEpoch) {
    throw new AuthorWriteConflict('record-replaced', '作者文件记录不存在或已重建，请重新打开。');
  }
  if (root.head !== expected.head || root.auxiliaryVersion !== expected.auxiliaryVersion) {
    throw new AuthorWriteConflict('head-moved', '作者文件或待修正输入已在另一窗口更新，请重新读取后重试。');
  }
  return root;
}

function recoveryKey(recordId: string, address: AuthorFieldAddress): IDBValidKey[] {
  return [recordId, address.path, address.table, address.declarationId, address.fieldPath];
}

export async function commitAuthorFiles(tx: IDBTransaction, recordId: string, commit: AuthorFileCommit): Promise<AuthorPackRoot> {
  const packs = tx.objectStore(authorStores.pack);
  const revisions = tx.objectStore(authorStores.revision);
  const files = tx.objectStore(authorStores.file);
  const recovery = tx.objectStore(authorStores.recovery);
  const batch = commit.batch;
  const receipts = batch && tx.objectStore(authorStores.receipt);
  if (batch && receipts) {
    assertAuthorBatch(batch, recordId);
    if (!commit.requestDigest) throw new Error('作者保存批次缺少冻结材料摘要。');
    if (await requestResult(receipts.getKey(authorBatchKey(batch))) !== undefined) throw new Error('作者保存批次已经使用。');
  }
  const root = requireAuthorVersion(await requestResult<AuthorPackRoot | undefined>(packs.get(recordId)), {
    ...commit.expected, recordEpoch: commit.expected.recordEpoch ?? batch?.recordEpoch,
  });
  if (batch && batch.recordEpoch !== root.recordEpoch) throw new AuthorWriteConflict('record-replaced', '作者文件记录已重建。');
  if (root.mode !== 'editing') throw new Error('该包的源文件为只读。');
  const current: AuthorPackRevision | undefined = await requestResult(revisions.get([recordId, root.head]));
  if (!current) throw new Error('作者文件清单缺失。');

  const manifest = new Map(current.files.map(file => [file.path, file.fileRevision]));
  const head = commit.files.length ? nextRevision(root.head) : root.head;
  const removed = new Set<string>();
  for (const change of commit.files) {
    const old = manifest.get(change.path) ?? null;
    if (change.expectedFileRevision !== old) throw new AuthorWriteConflict('file-moved', `作者文件版本冲突：${change.path}`, change.path);
    if (change.file) manifest.set(change.path, head);
    else {
      if (old === null) throw new Error(`待删除的文件不存在：${change.path}`);
      manifest.delete(change.path);
      removed.add(change.path);
    }
  }
  validateAuthorPaths(manifest.keys());
  let recoveryChanged = Boolean(commit.recovery?.length);
  if (removed.size) {
    const keys = await requestResult(recovery.getAllKeys(authorRecordRange(recordId)));
    for (const key of keys) {
      if (Array.isArray(key) && removed.has(String(key[1]))) {
        recovery.delete(key);
        recoveryChanged = true;
      }
    }
  }
  for (const change of commit.recovery ?? []) {
    if (change.kind === 'clear') recovery.delete(recoveryKey(recordId, change.address));
    else {
      const input = change.input;
      if (input.baseRevision !== head || input.baseFileRevision !== manifest.get(input.path)) {
        throw new Error(`待修正输入的基础文件版本不匹配：${input.path}`);
      }
      recovery.put(input, recoveryKey(recordId, input));
    }
  }
  for (const change of commit.files) {
    if (change.file) files.add(change.file, [recordId, change.path, head]);
  }
  if (head !== root.head) {
    const revision: AuthorPackRevision = {
      recordId, revision: head, parentRevision: root.head,
      files: [...manifest.keys()].sort().map(path => ({ path, fileRevision: manifest.get(path)! })),
      changedPaths: commit.files.map(change => change.path),
      ...(commit.authoredLeaves?.length && { authoredLeaves: commit.authoredLeaves }),
    };
    revisions.add(revision, [recordId, head]);
  }
  const changed = head !== root.head || recoveryChanged;
  const next = changed
    ? { ...root, head, auxiliaryVersion: recoveryChanged ? nextRevision(root.auxiliaryVersion) : root.auxiliaryVersion }
    : root;
  if (changed) packs.put(next, recordId);
  if (batch && receipts) {
    const key = authorBatchKey(batch);
    const stamp = (version: AuthorPackRoot, files: SavedStamp['files']): SavedStamp => ({
      recordId, recordEpoch: version.recordEpoch, head: version.head, auxiliaryVersion: version.auxiliaryVersion, files,
    });
    const receipt: AuthorSaveReceipt = { ...batch, before: stamp(root, current.files),
      saved: stamp(next, [...manifest].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
        .map(([path, fileRevision]) => ({ path, fileRevision }))),
      proof: changed ? 'commit' : 'verified-no-change', requestDigest: commit.requestDigest! };
    receipts.add(receipt, key);
    for (const action of batch.actions) receipts.add(key, authorActionKey(action));
  }
  return next;
}
