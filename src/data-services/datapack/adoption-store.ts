import { canonicalAdoptionJson } from './adoption-digest';
import type { ContentInput } from './content-input';
import type { PackConfigurationDraft, PackManagerSnapshot, StoredPack } from './pack-record';
import { authorSwitchDraftKey, sameAuthorSwitchDraft, type AuthorSwitchDraft, type AuthorSwitchDraftStamp } from './author-switch-draft';
import { authorStores, nextRevision, requestResult, type AuthorPackRevision, type AuthorPackRoot } from './pack-file-storage';

export const CURRENT_ADOPTION_FORMAT = 'ac-adoption-1';
export const adoptionStores = {
  head: 'adoption',
  material: 'adoption-material',
  progress: 'progress',
  receipt: 'adoption-receipts',
} as const;

type Tx = <T>(stores: string[], mode: IDBTransactionMode, work: (tx: IDBTransaction) => Promise<T>) => Promise<T>;

export type DurableHead = Readonly<{ adoptionId: string; saveRevision: number }>;

export type AdoptionSource =
  | Readonly<{ kind: 'fixed'; recordId: string; recordEpoch?: string }>
  | Readonly<{ kind: 'saved'; recordId: string; recordEpoch: string; head: number; auxiliaryVersion: number;
    files: readonly { path: string; fileRevision: number }[] }>;

export interface AdoptionIdentity {
  readonly ruleVersion: string;
  readonly effectiveDigest: string;
  readonly assetDigest: string;
  readonly materialDigest: string;
}

export interface AdoptionHead {
  readonly format: typeof CURRENT_ADOPTION_FORMAT;
  readonly adoptionId: string;
  readonly operationId: string;
  readonly directoryRevisionAtCommit: number;
  readonly selection: PackConfigurationDraft;
  readonly ordered: readonly string[];
  readonly sources: readonly AdoptionSource[];
  readonly identity: AdoptionIdentity;
}

export interface AdoptionMaterial {
  readonly adoptionId: string;
  readonly inputs: readonly ContentInput[];
}

export interface ProgressSlot<Checkpoint> {
  readonly adoptionId: string;
  readonly saveRevision: number;
  readonly operationId: string;
  readonly checkpoint: Checkpoint;
  readonly integrity: string;
  readonly presentation?: unknown;
}

export interface AdoptReceipt {
  readonly operationId: string;
  readonly requestDigest: string;
  readonly after: DurableHead;
  readonly directoryRevision: number;
  readonly materialDigest: string;
}

export interface AdoptionSnapshot<Checkpoint> {
  readonly head: AdoptionHead;
  readonly material: AdoptionMaterial;
  readonly progress: ProgressSlot<Checkpoint>;
}

export interface AdoptionWrite<Checkpoint> {
  readonly operationId: string;
  readonly requestDigest: string;
  readonly expected: DurableHead | null;
  readonly directoryRevision: number;
  readonly directory: PackManagerSnapshot;
  readonly head: Omit<AdoptionHead, 'directoryRevisionAtCommit' | 'format'>;
  readonly material: AdoptionMaterial;
  readonly checkpoint: Checkpoint;
  readonly progressDigest: string;
  readonly presentation?: unknown;
  readonly protectedDrafts?: readonly AuthorSwitchDraftStamp[];
  readonly retainPrevious?: true;
  /** Development-only refresh replaces already adopted fixed bundles, not author revisions or directory choices. */
  readonly refreshFixedSources?: readonly { previousId: string; currentId: string }[];
}

export class AdoptionConflict extends Error {
  readonly code = 'stale' as const;
  constructor(message: string, readonly actual: DurableHead | null) {
    super(message);
    this.name = 'AdoptionConflict';
  }
}

export const durableHead = <T>(value: AdoptionSnapshot<T> | null): DurableHead | null => value
  ? { adoptionId: value.head.adoptionId, saveRevision: value.progress.saveRevision } : null;

export function sameDurableHead(left: DurableHead | null, right: DurableHead | null): boolean {
  return left === right || Boolean(left && right && left.adoptionId === right.adoptionId && left.saveRevision === right.saveRevision);
}

type AdoptionTarget = Pick<AdoptionHead, 'selection' | 'ordered' | 'sources' | 'identity'>;

function targetOf(head: AdoptionTarget): AdoptionTarget {
  return { selection: head.selection, ordered: head.ordered, sources: head.sources, identity: head.identity };
}

function isRevision(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}

function assertSnapshot<T>(
  head: AdoptionHead | undefined, material: AdoptionMaterial | undefined, progress: ProgressSlot<T> | undefined,
): AdoptionSnapshot<T> | null {
  if (head === undefined && material === undefined && progress === undefined) return null;
  if (!head || !material || !progress || head.format !== CURRENT_ADOPTION_FORMAT
    || typeof head.adoptionId !== 'string' || !head.adoptionId || typeof head.operationId !== 'string'
    || material.adoptionId !== head.adoptionId || progress.adoptionId !== head.adoptionId
    || !isRevision(progress.saveRevision) || !isRevision(head.directoryRevisionAtCommit)
    || !Array.isArray(head.ordered) || !Array.isArray(head.sources) || !Array.isArray(material.inputs)
    || typeof progress.integrity !== 'string' || progress.checkpoint === undefined
    || !head.identity || !head.selection
    || head.ordered.length !== material.inputs.length || head.sources.length !== head.ordered.length
    || material.inputs.some(({ record }, index) => !record || record.id !== head.ordered[index])
    || head.sources.some((row, index) => row.recordId !== head.ordered[index])) {
    throw new Error('本机采用记录不完整或不支持；原件已保留。');
  }
  return { head, material, progress };
}

function assertHead(current: AdoptionHead | undefined, progress: ProgressSlot<unknown> | undefined,
  expected: DurableHead | null): DurableHead | null {
  if (current === undefined && progress === undefined) {
    if (expected) throw new AdoptionConflict('本机采用记录已改变。', null);
    return null;
  }
  if (!current || !progress || current.format !== CURRENT_ADOPTION_FORMAT || !isRevision(progress.saveRevision)
    || typeof current.adoptionId !== 'string' || current.adoptionId !== progress.adoptionId) {
    throw new Error('采用指针与游戏进度不匹配；拒绝覆盖原记录。');
  }
  const actual = { adoptionId: current.adoptionId, saveRevision: progress.saveRevision };
  if (!sameDurableHead(actual, expected)) throw new AdoptionConflict('另一个窗口已经保存或采用了更新的游戏记录。', actual);
  return actual;
}

function directoryRecordEpoch(record?: StoredPack): string | undefined {
  return record?.authorRecordEpoch;
}

function rootRecordEpoch(root: AuthorPackRoot): string | undefined {
  return root.recordEpoch;
}

const normalizeFiles = (files: readonly { path: string; fileRevision: number }[]) =>
  [...files].sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);

/**
 * All port methods run using the caller's one package-library IDB connection.
 * The transaction runner MUST return only after the transaction completes or aborts.
 */
export class AdoptionStore<Checkpoint> {
  constructor(private readonly run: Tx, private readonly directoryStore: string, private readonly directoryKey: string) {}

  read(): Promise<AdoptionSnapshot<Checkpoint> | null> {
    return this.run(Object.values(adoptionStores), 'readonly', async tx => {
      const [current, material, progress] = await Promise.all([
        requestResult<AdoptionHead | undefined>(tx.objectStore(adoptionStores.head).get('current')),
        requestResult<AdoptionMaterial | undefined>(tx.objectStore(adoptionStores.material).get('current')),
        requestResult<ProgressSlot<Checkpoint> | undefined>(tx.objectStore(adoptionStores.progress).get('current')),
      ]);
      const snapshot = assertSnapshot(current, material, progress);
      if (!snapshot) return null;
      const committed = await requestResult<AdoptReceipt | undefined>(
        tx.objectStore(adoptionStores.receipt).get(snapshot.head.operationId));
      if (!committed || committed.after.adoptionId !== snapshot.head.adoptionId
        || committed.materialDigest !== snapshot.head.identity.materialDigest
        || committed.after.saveRevision > snapshot.progress.saveRevision) {
        throw new Error('采用指针缺少匹配的提交凭据。');
      }
      return snapshot;
    });
  }

  /** Exact frozen recovery material, never a current runtime input. */
  readRetired(adoptionId: string): Promise<AdoptionSnapshot<unknown> | undefined> {
    return this.run([adoptionStores.material], 'readonly', tx =>
      requestResult<AdoptionSnapshot<unknown> | undefined>(tx.objectStore(adoptionStores.material).get(['retired', adoptionId])));
  }

  /** Verify the persisted restart pointer without materializing the frozen package bodies. */
  readRestartTarget(): Promise<{ readonly head: AdoptionHead; readonly saveRevision: number } | null> {
    return this.run([adoptionStores.head, adoptionStores.progress, adoptionStores.receipt], 'readonly', async tx => {
      const [head, progress] = await Promise.all([
        requestResult<AdoptionHead | undefined>(tx.objectStore(adoptionStores.head).get('current')),
        requestResult<ProgressSlot<Checkpoint> | undefined>(tx.objectStore(adoptionStores.progress).get('current')),
      ]);
      if (!head && !progress) return null;
      if (!head || !progress || head.format !== CURRENT_ADOPTION_FORMAT || head.adoptionId !== progress.adoptionId
        || !isRevision(progress.saveRevision) || !head.identity || !Array.isArray(head.sources)
        || !Array.isArray(head.ordered) || head.sources.length !== head.ordered.length
        || head.sources.some((source, index) => source.recordId !== head.ordered[index])) {
        throw new Error('本机采用指针未能核对。');
      }
      const receipt = await requestResult<AdoptReceipt | undefined>(tx.objectStore(adoptionStores.receipt).get(head.operationId));
      if (!receipt || receipt.after.adoptionId !== head.adoptionId || receipt.after.saveRevision > progress.saveRevision
        || receipt.materialDigest !== head.identity.materialDigest) throw new Error('本机采用缺少匹配的提交凭据。');
      return { head, saveRevision: progress.saveRevision };
    });
  }

  readHead(): Promise<DurableHead | null> {
    return this.run([adoptionStores.head, adoptionStores.progress], 'readonly', async tx => {
      const [head, progress] = await Promise.all([
        requestResult<AdoptionHead | undefined>(tx.objectStore(adoptionStores.head).get('current')),
        requestResult<ProgressSlot<Checkpoint> | undefined>(tx.objectStore(adoptionStores.progress).get('current')),
      ]);
      if (head === undefined && progress === undefined) return null;
      if (!head || !progress || head.format !== CURRENT_ADOPTION_FORMAT || head.adoptionId !== progress.adoptionId
        || !isRevision(progress.saveRevision)) throw new Error('采用指针与游戏进度不匹配。');
      return { adoptionId: head.adoptionId, saveRevision: progress.saveRevision };
    });
  }

  receipt(operationId: string): Promise<AdoptReceipt | undefined> {
    return this.run([adoptionStores.receipt], 'readonly',
      tx => requestResult(tx.objectStore(adoptionStores.receipt).get(operationId)));
  }

  /** Read after the attempted transaction settles; never rewrite a historical success as current. */
  async settle(operationId: string, requestDigest: string) {
    return this.run([adoptionStores.head, adoptionStores.progress, adoptionStores.receipt], 'readonly', async tx => {
      const [head, progress, receipt] = await Promise.all([
        requestResult<AdoptionHead | undefined>(tx.objectStore(adoptionStores.head).get('current')),
        requestResult<ProgressSlot<Checkpoint> | undefined>(tx.objectStore(adoptionStores.progress).get('current')),
        requestResult<AdoptReceipt | undefined>(tx.objectStore(adoptionStores.receipt).get(operationId)),
      ]);
      if (receipt && receipt.requestDigest !== requestDigest) throw new Error('采用操作号与请求摘要不匹配。');
      if (head === undefined && progress === undefined && !receipt) return { head: null, receipt };
      if (!head || !progress || head.format !== CURRENT_ADOPTION_FORMAT || head.adoptionId !== progress.adoptionId
        || !isRevision(progress.saveRevision) || (head.operationId === operationId && !receipt)) {
        throw new Error('无法核定采用记录，请保留本机数据。');
      }
      return { head: { adoptionId: head.adoptionId, saveRevision: progress.saveRevision }, receipt };
    });
  }

  /** One linearization point for proving that no new write or instance is needed. */
  confirmUnchanged(expected: DurableHead, directoryRevision: number, target: AdoptionTarget,
    integrity: string): Promise<AdoptionSnapshot<Checkpoint> | null> {
    const scope = [this.directoryStore, ...Object.values(adoptionStores), authorStores.pack, authorStores.revision];
    return this.run(scope, 'readonly', async tx => {
      const { snapshot, directory, actual } = await this.verifySelection(tx, expected, directoryRevision, target.sources);
      if (!snapshot || !directory
        || canonicalAdoptionJson(targetOf(snapshot.head)) !== canonicalAdoptionJson(targetOf(target))
        || canonicalAdoptionJson({ enabledIds: directory.enabledIds, order: directory.order })
          !== canonicalAdoptionJson(target.selection)) {
        throw new AdoptionConflict('当前采用与配置已不再完全相同。', actual);
      }
      if (snapshot.progress.integrity !== integrity) return null;
      const proof = await requestResult<AdoptReceipt | undefined>(
        tx.objectStore(adoptionStores.receipt).get(snapshot.head.operationId));
      if (!proof || proof.after.adoptionId !== expected.adoptionId
        || proof.materialDigest !== snapshot.head.identity.materialDigest || proof.after.saveRevision > expected.saveRevision) {
        throw new Error('现有采用缺少匹配的提交凭据，不能确认不变。');
      }
      return snapshot;
    });
  }

  private async verifySelection(tx: IDBTransaction, expected: DurableHead | null, directoryRevision: number,
    sources: readonly AdoptionSource[], protectedDrafts: readonly AuthorSwitchDraftStamp[] = [], fallbackDirectory?: PackManagerSnapshot) {
    const [raw, head, material, progress] = await Promise.all([
      requestResult<string | undefined>(tx.objectStore(this.directoryStore).get(this.directoryKey)),
      requestResult<AdoptionHead | undefined>(tx.objectStore(adoptionStores.head).get('current')),
      requestResult<AdoptionMaterial | undefined>(tx.objectStore(adoptionStores.material).get('current')),
      requestResult<ProgressSlot<Checkpoint> | undefined>(tx.objectStore(adoptionStores.progress).get('current')),
    ]);
    const snapshot = assertSnapshot(head, material, progress);
    const actual = assertHead(head, progress, expected);
    const directory = raw === undefined ? undefined
      : JSON.parse(raw) as PackManagerSnapshot & { directoryRevision: number };
    if ((directory?.directoryRevision ?? 0) !== directoryRevision) {
      throw new AdoptionConflict('包库目录已经变化，请更新选择后重试。', actual);
    }
    const previousPacks = new Map((directory?.packs ?? fallbackDirectory?.packs ?? []).map(pack => [pack.id, pack]));
    for (const stamp of sources) {
      const previousPack = previousPacks.get(stamp.recordId);
      if (!previousPack || directoryRecordEpoch(previousPack) !== stamp.recordEpoch) {
        throw new AdoptionConflict(`所选包记录已变化：${stamp.recordId}`, actual);
      }
      if (stamp.kind === 'fixed') continue;
      const root = await requestResult<AuthorPackRoot | undefined>(tx.objectStore(authorStores.pack).get(stamp.recordId));
      const manifest = await requestResult<AuthorPackRevision | undefined>(
        tx.objectStore(authorStores.revision).get([stamp.recordId, stamp.head]));
      if (!root || rootRecordEpoch(root) !== stamp.recordEpoch || root.head !== stamp.head
        || root.auxiliaryVersion !== stamp.auxiliaryVersion || root.mode !== 'editing' || !manifest
        || JSON.stringify(normalizeFiles(manifest.files)) !== JSON.stringify(normalizeFiles(stamp.files))) {
        throw new AdoptionConflict(`所选作者保存版本已变化：${stamp.recordId}`, actual);
      }
    }
    for (const stamp of protectedDrafts) {
      const saved = await requestResult<AuthorSwitchDraft | undefined>(
        tx.objectStore(authorStores.switchDraft).get(authorSwitchDraftKey(stamp)));
      if (!saved || !sameAuthorSwitchDraft(stamp, saved.stamp)) {
        throw new AdoptionConflict(`作者恢复袋已变化：${stamp.recordId}`, actual);
      }
    }
    return { snapshot, directory, actual };
  }

  async adopt(write: AdoptionWrite<Checkpoint>): Promise<{ receipt: AdoptReceipt; replay: boolean }> {
    const refresh = write.refreshFixedSources;
    const nextDirectoryRevision = refresh ? write.directoryRevision : nextRevision(write.directoryRevision);
    const nextSaveRevision = nextRevision(write.expected?.saveRevision ?? 0);
    const nextHead: AdoptionHead = { ...write.head, format: CURRENT_ADOPTION_FORMAT,
      directoryRevisionAtCommit: nextDirectoryRevision };
    if (nextHead.operationId !== write.operationId || !write.operationId || !write.requestDigest) {
      throw new Error('采用操作凭据无效。');
    }
    const nextProgress: ProgressSlot<Checkpoint> = { adoptionId: nextHead.adoptionId, operationId: write.operationId,
      saveRevision: nextSaveRevision, checkpoint: write.checkpoint, integrity: write.progressDigest,
      ...(write.presentation === undefined ? {} : { presentation: write.presentation }) };
    assertSnapshot(nextHead, write.material, nextProgress);
    // All JSON encoding, cryptographic hashing and game preparation are outside the IDB short write region.
    const nextDirectory = refresh ? undefined : JSON.stringify({ ...write.directory, directoryRevision: nextDirectoryRevision });
    const receipt: AdoptReceipt = {
      operationId: write.operationId, requestDigest: write.requestDigest, directoryRevision: nextDirectoryRevision,
      after: { adoptionId: nextHead.adoptionId, saveRevision: nextSaveRevision }, materialDigest: nextHead.identity.materialDigest,
    };
    const scope = [this.directoryStore, ...Object.values(adoptionStores), authorStores.pack, authorStores.revision,
      ...(write.protectedDrafts?.length ? [authorStores.switchDraft] : [])];
    return this.run(scope, 'readwrite', async tx => {
      const proofs = tx.objectStore(adoptionStores.receipt);
      const old = await requestResult<AdoptReceipt | undefined>(proofs.get(write.operationId));
      if (old) {
        if (old.requestDigest !== write.requestDigest) throw new Error('同一采用操作号不能用于不同请求。');
        return { receipt: old, replay: true };
      }
      const freshIds = refresh && new Set(refresh.map(row => row.currentId));
      const { snapshot, directory } = await this.verifySelection(tx, write.expected, write.directoryRevision,
        freshIds ? nextHead.sources.filter(source => freshIds.has(source.recordId)) : nextHead.sources,
        write.protectedDrafts ?? [], write.directory);
      if (refresh) {
        if (!snapshot || !directory || !refresh.length || freshIds!.size !== refresh.length
          || new Set(refresh.map(row => row.previousId)).size !== refresh.length
          || snapshot.head.sources.length !== nextHead.sources.length
          || new Set(nextHead.ordered).size !== nextHead.ordered.length) throw new Error('本地内置刷新缺少原采用依据。');
        const replacements = new Map(refresh.map(row => [row.previousId, row.currentId]));
        for (const [index, original] of snapshot.head.sources.entries()) {
          const currentId = replacements.get(original.recordId) ?? original.recordId;
          const nextIndex = nextHead.sources.findIndex(source => source.recordId === currentId);
          const next = nextHead.sources[nextIndex];
          const previousInput = snapshot.material.inputs[index];
          const nextInput = write.material.inputs[nextIndex];
          if (!next || !nextInput) throw new Error('本地内置刷新遗漏原采用来源。');
          if (replacements.has(original.recordId)) {
            const record = directory.packs.find(pack => pack.id === currentId);
            if (original.kind !== 'fixed' || next.kind !== 'fixed' || original.recordEpoch || next.recordEpoch
              || previousInput.record.sourceKind !== 'bundle' || previousInput.record.authorFiles || record?.sourceKind !== 'bundle'
              || nextInput.record.sourceKind !== 'bundle' || record.authorFiles || nextInput.record.authorFiles
              || record.manifest.modName !== previousInput.record.manifest.modName
              || nextInput.record.contentDigest !== record.contentDigest) {
              throw new Error('本地内置刷新不能替换外部来源或作者文件。');
            }
            replacements.delete(original.recordId);
          } else if (canonicalAdoptionJson(original) !== canonicalAdoptionJson(next)
            || canonicalAdoptionJson(previousInput) !== canonicalAdoptionJson(nextInput)) {
            throw new Error('本地内置刷新不得重新采用其他数据包。');
          }
        }
        if (replacements.size) throw new Error('本地内置刷新指向非当前采用来源。');
      }
      if (write.retainPrevious) {
        if (!snapshot) throw new Error('没有可归档的原游戏会话，未切换版本。');
        // Preserve the head, its exact material, and its latest checkpoint together.
        // The old receipt remains at its original key.
        tx.objectStore(adoptionStores.material).add(snapshot, ['retired', snapshot.head.adoptionId]);
      }
      if (nextDirectory !== undefined) tx.objectStore(this.directoryStore).put(nextDirectory, this.directoryKey);
      tx.objectStore(adoptionStores.material).put(write.material, 'current');
      tx.objectStore(adoptionStores.progress).put(nextProgress, 'current');
      tx.objectStore(adoptionStores.head).put(nextHead, 'current');
      proofs.add(receipt, write.operationId);
      return { receipt, replay: false };
    });
  }

  saveProgress(expected: DurableHead, row: Omit<ProgressSlot<Checkpoint>, 'adoptionId' | 'saveRevision'>): Promise<DurableHead> {
    const next = { ...expected, saveRevision: nextRevision(expected.saveRevision) };
    return this.run([adoptionStores.head, adoptionStores.progress], 'readwrite', async tx => {
      const saves = tx.objectStore(adoptionStores.progress);
      const [current, progress] = await Promise.all([
        requestResult<AdoptionHead | undefined>(tx.objectStore(adoptionStores.head).get('current')),
        requestResult<ProgressSlot<Checkpoint> | undefined>(saves.get('current')),
      ]);
      assertHead(current, progress, expected);
      saves.put({ ...row, ...next }, 'current');
      return next;
    });
  }
}
