import { normalizeArchivePath } from '../archive/archive-writer';

export const authorStores = {
  pack: 'author-pack',
  revision: 'author-revision',
  file: 'author-file',
  recovery: 'author-recovery',
  archive: 'author-archive',
} as const;

export interface AuthorPackSource {
  readonly kind: 'imported-archive' | 'generated-from-record' | 'copied' | 'imported-editing';
  readonly originalRecordId?: string;
  readonly sourceRevision?: number;
}

export interface AuthorPackRoot {
  readonly recordId: string;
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
  readonly head: number;
  readonly auxiliaryVersion: number;
}

export type AuthorFileChange = { readonly path: string; readonly expectedFileRevision: number | null }
  & ({ readonly file: AuthorFile } | { readonly file: null });

export interface AuthorFileCommit {
  readonly expected: AuthorVersion;
  readonly files: readonly AuthorFileChange[];
  readonly recovery?: readonly (
    { readonly kind: 'set'; readonly input: AuthorRecoveryInput }
    | { readonly kind: 'clear'; readonly address: AuthorFieldAddress }
  )[];
}

export type AuthorDirectoryChange =
  | { readonly kind: 'create'; readonly recordId: string; readonly mode: AuthorPackRoot['mode'];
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

/** Keys in the child stores start with recordId, then a string or number. */
export function authorRecordRange(recordId: string): IDBKeyRange {
  return IDBKeyRange.bound([recordId], [recordId, []], false, true);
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
  if (!root) throw new Error('作者文件记录不存在。');
  if (root.head !== expected.head || root.auxiliaryVersion !== expected.auxiliaryVersion) {
    throw new Error('作者文件或待修正输入已在另一窗口更新，请重新读取后重试。');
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
  const root = requireAuthorVersion(await requestResult<AuthorPackRoot | undefined>(packs.get(recordId)), commit.expected);
  if (root.mode !== 'editing') throw new Error('该包的源文件为只读。');
  const current: AuthorPackRevision | undefined = await requestResult(revisions.get([recordId, root.head]));
  if (!current) throw new Error('作者文件清单缺失。');

  const manifest = new Map(current.files.map(file => [file.path, file.fileRevision]));
  const head = commit.files.length ? nextRevision(root.head) : root.head;
  const removed = new Set<string>();
  for (const change of commit.files) {
    const old = manifest.get(change.path) ?? null;
    if (change.expectedFileRevision !== old) throw new Error(`作者文件版本冲突：${change.path}`);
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
    };
    revisions.add(revision, [recordId, head]);
  }
  if (head === root.head && !recoveryChanged) return root;
  const next = { ...root, head, auxiliaryVersion: recoveryChanged ? nextRevision(root.auxiliaryVersion) : root.auxiliaryVersion };
  packs.put(next, recordId);
  return next;
}
