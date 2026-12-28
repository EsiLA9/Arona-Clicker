import { contentIdKey, isContentType, type ContentId } from '../authoring/content-id';
import { declarationKey } from './declarations';
import { authorStores, requestResult, type AuthorPackRoot } from './pack-file-storage';
import { freezeDocument } from './source-snapshot';
import { safePictureUrl } from '../contracts/pic';

export interface AuthorLastRunnable {
  readonly key: ContentId;
  readonly recordId: string;
  readonly recordEpoch: string;
  readonly value: unknown;
  readonly path: string;
  readonly documentPointer: string;
  readonly label: string;
  /** The success instant, captured before any asynchronous publication work. */
  readonly preparedAt: number;
  /** Optional immutable bytes proven to be the picture used by this prepared declaration. */
  readonly pictureUrl?: string;
}

const namespace = ['last-runnable'];
const prefix = (recordId: string, epoch: string): IDBValidKey[] => [namespace, recordId, epoch];
const keyFor = (recordId: string, epoch: string, key: ContentId): IDBValidKey =>
  [...prefix(recordId, epoch), key.mod, key.type, key.id];

export function authorLastRunnableRange(recordId: string, epoch: string): IDBKeyRange {
  const start = prefix(recordId, epoch);
  return IDBKeyRange.bound(start, [...start, []], false, true);
}

function valid(row: AuthorLastRunnable | undefined, recordId: string, epoch: string, key: ContentId): row is AuthorLastRunnable {
  return Boolean(row?.key && row.recordId === recordId && row.recordEpoch === epoch
    && contentIdKey(row.key) === contentIdKey(key) && isContentType(key.type) && key.mod && key.id
    && typeof row.path === 'string' && row.path && typeof row.documentPointer === 'string' && row.documentPointer.startsWith('/')
    && typeof row.label === 'string' && row.label && Number.isFinite(row.preparedAt) && row.preparedAt >= 0
    && (row.pictureUrl===undefined || key.type==='pics' && safePictureUrl(row.pictureUrl) && /^data:image\//i.test(row.pictureUrl))
    && (key.type === 'extras' ? row.value !== undefined : declarationKey(key.type, row.value) === key.id));
}

export function captureAuthorLastRunnable(rows: readonly AuthorLastRunnable[]): readonly AuthorLastRunnable[] {
  // The value is JSON from the exact prepared candidate, not a late read of a working file.
  return structuredClone(rows);
}

export async function readAuthorLastRunnable(tx: IDBTransaction, recordId: string, key: ContentId): Promise<AuthorLastRunnable | undefined> {
  const root = await requestResult<AuthorPackRoot | undefined>(tx.objectStore(authorStores.pack).get(recordId));
  if (root?.mode !== 'editing' || !root.recordEpoch) return;
  const row = await requestResult<AuthorLastRunnable | undefined>(
    tx.objectStore(authorStores.receipt).get(keyFor(recordId, root.recordEpoch, key)));
  if (valid(row, recordId, root.recordEpoch, key)) return freezeDocument(row) as AuthorLastRunnable;
}

export async function recordAuthorLastRunnable(tx: IDBTransaction, rows: readonly AuthorLastRunnable[], isCurrent: () => boolean): Promise<boolean> {
  if (!isCurrent()) return false;
  const packs = tx.objectStore(authorStores.pack);
  const receipts = tx.objectStore(authorStores.receipt);
  const owners = new Map<string, Promise<AuthorPackRoot | undefined>>();
  const keys = new Set<string>();
  const identified = rows.map(row => {
    const { recordId, recordEpoch, key } = row;
    if (!valid(row, recordId, recordEpoch, key)) throw new Error('成功预备清单中的声明身份或内容无效。');
    const storageKey = keyFor(recordId, recordEpoch, key);
    const encoded = JSON.stringify(storageKey);
    if (keys.has(encoded)) throw new Error('成功预备清单重复登记同一声明。');
    keys.add(encoded);
    return { row, storageKey };
  });
  const checked = await Promise.all(identified.map(async ({ row, storageKey }) => {
    const { recordId, recordEpoch, key } = row;
    let root = owners.get(recordId);
    if (!root) {
      root = requestResult<AuthorPackRoot | undefined>(packs.get(recordId));
      owners.set(recordId, root);
    }
    const [owner, previous] = await Promise.all([
      root, requestResult<AuthorLastRunnable | undefined>(receipts.get(storageKey)),
    ]);
    if (owner?.mode !== 'editing' || owner.recordEpoch !== recordEpoch) return 'reject';
    if (valid(previous, recordId, recordEpoch, key) && previous.preparedAt >= row.preparedAt) {
      return previous.preparedAt > row.preparedAt || JSON.stringify(previous) !== JSON.stringify(row) ? 'reject' : 'unchanged';
    }
    return 'replace';
  }));
  if (checked.includes('reject')) return false;
  // Do not publish parts of a dismissed or obsolete build; a peer cannot interleave a write in this transaction.
  if (!isCurrent()) return false;
  await Promise.all(identified.flatMap(({ row, storageKey }, i) => checked[i] === 'replace'
    ? [requestResult(receipts.put(row, storageKey))] : []));
  return true;
}
