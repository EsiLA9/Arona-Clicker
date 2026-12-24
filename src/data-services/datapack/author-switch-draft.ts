import { normalizeArchivePath } from '../archive/archive-writer';
import type { AuthorRecordRef, SavedStamp, WorkingStamp } from './author-save-contract';
import type { AuthorFile, AuthorFileChange, AuthorPackSource } from './pack-file-storage';
import type { WorkingFieldInput } from './working-copy-contract';

/** Inputs not yet submitted by the view; retaining them does not make them valid source fields. */
export interface AuthorUnfinishedInputs {
  readonly generation: number;
  readonly fields: readonly { readonly path: string; readonly documentPointer: string; readonly raw: string }[];
}

export interface AuthorSwitchDraftStamp extends WorkingStamp {
  readonly draftRevision: number;
  readonly inputGeneration?: number;
  readonly digest: string;
}

export interface AuthorSwitchDraftRequest {
  readonly work: WorkingStamp;
  readonly base: SavedStamp;
  readonly source: AuthorPackSource;
  readonly baseFiles: readonly (AuthorFile & { readonly fileRevision: number })[];
  readonly files: readonly AuthorFileChange[];
  readonly recovery: readonly WorkingFieldInput[];
  readonly unfinished?: AuthorUnfinishedInputs;
}

export interface AuthorSwitchDraft extends AuthorSwitchDraftRequest {
  readonly stamp: AuthorSwitchDraftStamp;
  readonly createdAt: number;
}

export function authorSwitchDraftKey(scope: AuthorRecordRef & { readonly sessionId: string }): IDBValidKey[] {
  return [scope.recordId, scope.recordEpoch, scope.sessionId];
}

export function sameAuthorSwitchDraft(left: AuthorSwitchDraftStamp, right: AuthorSwitchDraftStamp): boolean {
  return left.recordId === right.recordId && left.recordEpoch === right.recordEpoch && left.sessionId === right.sessionId
    && left.revision === right.revision && left.draftRevision === right.draftRevision
    && left.digest === right.digest && left.inputGeneration === right.inputGeneration;
}

export async function sealAuthorSwitchDraftRequest(input: AuthorSwitchDraftRequest) {
  // Blob is immutable. Clone metadata before hashing; the caller may continue editing during the digest.
  const request: AuthorSwitchDraftRequest = { work: { ...input.work }, base: { ...input.base, files: input.base.files.map(file => ({ ...file })) },
    source: { ...input.source }, baseFiles: input.baseFiles.map(file => ({ ...file })),
    files: input.files.map(change => ({ ...change, file: change.file && { ...change.file } })),
    recovery: input.recovery.map(field => ({ ...field })),
    unfinished: input.unfinished && { generation: input.unfinished.generation, fields: input.unfinished.fields.map(field => ({ ...field })) } };
  const digest = async (bytes: ArrayBuffer) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    byte => byte.toString(16).padStart(2, '0')).join('');
  if (!request.work.sessionId || !Number.isSafeInteger(request.work.revision) || request.work.revision < 0
    || request.work.recordId !== request.base.recordId || request.work.recordEpoch !== request.base.recordEpoch) {
    throw new Error('切换草稿缺少可核对的来源。');
  }
  if (request.unfinished && (!Number.isSafeInteger(request.unfinished.generation) || request.unfinished.generation < 0)) {
    throw new Error('切换草稿的输入代次无效。');
  }
  const sources: [string, number, AuthorFile['kind'], string][] = [];
  for (const file of request.baseFiles) sources.push([normalizeArchivePath(file.path), file.fileRevision, file.kind,
    await digest(await file.bytes.arrayBuffer())]);
  const changes: [string, number | null, AuthorFile['kind'] | null, string | null][] = [];
  for (const change of request.files) changes.push([normalizeArchivePath(change.path), change.expectedFileRevision,
    change.file?.kind ?? null, change.file ? await digest(await change.file.bytes.arrayBuffer()) : null]);
  for (const field of request.unfinished?.fields ?? []) {
    normalizeArchivePath(field.path);
    if (field.documentPointer !== '' && !field.documentPointer.startsWith('/') || typeof field.raw !== 'string') throw new Error('切换草稿的输入定位无效。');
  }
  const signature = new TextEncoder().encode(JSON.stringify({ sources, changes, work: request.work, base: request.base,
    source: request.source, recovery: request.recovery, unfinished: request.unfinished }));
  return { request, digest: await digest(signature.buffer) };
}
