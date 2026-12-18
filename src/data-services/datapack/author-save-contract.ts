/** The directory key can be reused; its incarnation cannot. */
export interface AuthorRecordRef {
  readonly recordId: string;
  readonly recordEpoch: string;
}

export interface SavedStamp extends AuthorRecordRef {
  readonly head: number;
  readonly auxiliaryVersion: number;
  readonly files: readonly { readonly path: string; readonly fileRevision: number }[];
}

export interface WorkingStamp extends AuthorRecordRef {
  readonly sessionId: string;
  readonly revision: number;
}

export interface ActionRef {
  readonly actionId: string;
  readonly sessionId: string;
  readonly attempt: number;
  readonly requested: WorkingStamp;
}

/** An internal, frozen submission; a receipt is created only inside a real storage transaction. */
export interface AuthorBatch extends AuthorRecordRef {
  readonly batchId: string;
  readonly actions: readonly ActionRef[];
}

export interface AuthorSaveReceipt extends AuthorBatch {
  readonly before: SavedStamp;
  readonly saved: SavedStamp;
  readonly proof: 'commit' | 'verified-no-change';
  /** Digest of the frozen path guards, file bytes, and recovery operations. */
  readonly requestDigest: string;
}

export type AuthorSaveOutcome = ActionRef & (
  | { readonly status: 'saved'; readonly receipt: AuthorSaveReceipt }
  | { readonly status: 'superseded'; readonly replacement: string }
  | { readonly status: 'conflict'; readonly reason: AuthorConflictCode; readonly message: string; readonly path?: string }
  | { readonly status: 'failed'; readonly reason: 'session-closed' | 'storage'; readonly message: string; readonly retryable: boolean }
);

export interface ActionTicket extends ActionRef {
  readonly result: Promise<AuthorSaveOutcome>;
}

export type AuthorConflictCode = 'record-replaced' | 'head-moved' | 'file-moved' | 'blocked-by-prior-action';

export class AuthorWriteConflict extends Error {
  constructor(readonly reason: AuthorConflictCode, message: string, readonly path?: string) {
    super(message);
    this.name = 'AuthorWriteConflict';
  }
}


export class AuthorStorageAbort extends Error {
  constructor(readonly cause: unknown) {
    super(cause instanceof Error ? cause.message : String(cause));
    this.name = 'AuthorStorageAbort';
    // Keep useful platform error types in older direct storage clients.
    if (cause instanceof DOMException) this.name = cause.name;
  }
}

export class AuthorSaveUnconfirmed extends Error {
  constructor() {
    super('原保存结果尚未核定。请保留工作稿并重新检查原保存凭据。');
    this.name = 'AuthorSaveUnconfirmed';
  }
}

export class AuthorActionNotSaved extends Error {
  constructor(readonly outcome: Exclude<AuthorSaveOutcome, { status: 'saved' }>) {
    super(outcome.status === 'superseded' ? '此编辑已被后续输入替代。' : outcome.message);
    this.name = 'AuthorActionNotSaved';
  }
}

export function sameAuthorRecord(left: AuthorRecordRef, right: AuthorRecordRef): boolean {
  return left.recordId === right.recordId && left.recordEpoch === right.recordEpoch;
}

export function sameSavedStamp(left: SavedStamp, right: SavedStamp): boolean {
  return sameAuthorRecord(left, right) && left.head === right.head && left.auxiliaryVersion === right.auxiliaryVersion
    && left.files.length === right.files.length && left.files.every((row, index) => row.path === right.files[index].path
      && row.fileRevision === right.files[index].fileRevision);
}

export function sameAction(a: ActionRef, b: ActionRef): boolean {
  return a.actionId === b.actionId && a.sessionId === b.sessionId && a.attempt === b.attempt
    && a.requested.revision === b.requested.revision && a.requested.sessionId === b.requested.sessionId
    && sameAuthorRecord(a.requested, b.requested);
}

export function sameBatch(left: AuthorBatch, right: AuthorBatch): boolean {
  return sameAuthorRecord(left, right) && left.batchId === right.batchId && left.actions.length === right.actions.length
    && left.actions.every((action, index) => sameAction(action, right.actions[index]));
}

export function freezeReceipt(receipt: AuthorSaveReceipt): AuthorSaveReceipt {
  const stamp = (item: SavedStamp) => Object.freeze({ ...item, files: Object.freeze(item.files.map(row => Object.freeze({ ...row }))) });
  return Object.freeze({ ...receipt, before: stamp(receipt.before), saved: stamp(receipt.saved),
    actions: Object.freeze(receipt.actions.map(action => Object.freeze({ ...action, requested: Object.freeze({ ...action.requested }) }))) });
}

function validId(value: unknown): value is string { return typeof value === 'string' && value.length > 0; }

export function assertAuthorBatch(batch: AuthorBatch, recordId: string): void {
  const seen = new Set<string>();
  if (batch.recordId !== recordId || !validId(batch.recordEpoch) || !validId(batch.batchId) || !batch.actions.length) {
    throw new Error('作者保存批次身份无效。');
  }
  const sessionId = batch.actions[0].sessionId;
  let revision = -1;
  for (const action of batch.actions) {
    if (!validId(action.actionId) || !validId(action.sessionId) || action.sessionId !== sessionId
      || action.requested.sessionId !== sessionId || !sameAuthorRecord(action.requested, batch)
      || !Number.isSafeInteger(action.attempt) || action.attempt < 1
      || !Number.isSafeInteger(action.requested.revision) || action.requested.revision <= revision
      || seen.has(action.actionId)) throw new Error('作者保存动作身份或顺序无效。');
    seen.add(action.actionId);
    revision = action.requested.revision;
  }
}

export function authorBatchKey(batch: Pick<AuthorBatch, 'recordId' | 'recordEpoch' | 'batchId'>): IDBValidKey[] {
  return [batch.recordId, batch.recordEpoch, 'batch', batch.batchId];
}

export function authorActionKey(action: ActionRef): IDBValidKey[] {
  return [action.requested.recordId, action.requested.recordEpoch, 'action', action.actionId, action.attempt];
}
