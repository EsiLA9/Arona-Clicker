import type { Datapack } from '../contracts/datapack';
import type { PackManifest } from './manifest';
import type { PackSource } from './source';

export interface StoredPack {
  readonly id: string;
  /** Catalog 内部记录身份；旧快照缺失时以 id 作为记录身份。 */
  readonly packRecordId?: string;
  readonly manifest: PackManifest;
  readonly datapack: Datapack;
  readonly images: readonly { path: string; url: string }[];
  readonly sourceKind: PackSource['kind'] | 'builtin' | 'bundle' | 'editing';
  /** 仓库开发包目录中的相对路径；仅用于自动来源对账，不表示可写文件路径。 */
  readonly sourcePath?: string;
  readonly importedAt: number;
  readonly archiveExportedAt?: string;
  readonly editingMode?: EditingMode;
  readonly sourcePackRecordId?: string;
  readonly sourceDigest?: string;
  /** Proven locally created record; imported ZIPs and imported editing archives never inherit this mark. */
  readonly localCopy?: 'editing' | 'release';
  readonly contentDigest?: string;
  /** This catalog record owns an IndexedDB file root. */
  readonly authorFiles?: true;
  readonly authorRecordEpoch?: string;
}

export type EditingMode = 'normal' | 'editing';
export type PackSourceKind = PackSource['kind'] | 'builtin' | 'bundle' | 'editing';
export type DatapackSlotKind = 'fixed' | 'editing';
export type DatapackSelectionSlot = DatapackSlotKind | 'none';
export type PackConflictCode =
  | 'target-datapack-required'
  | 'target-must-be-editing'
  | 'datapack-record-conflict'
  | 'modid-runtime-conflict'
  | 'source-not-found'
  | 'stale-source'
  | 'runtime-plan-invalid'
  | 'runtime-apply-failed'
  | 'datapack-in-use'
  | 'editor-dirty'
  | 'configuration-invalid';

export interface DatapackIdentity {
  readonly modId: string;
  readonly versionId: string;
}

export interface DatapackRecord extends StoredPack {
  readonly modId: string;
  readonly versionId: string;
  readonly kind: DatapackSlotKind;
  readonly content: Datapack;
}

export interface DatapackPane {
  readonly paneKey: string;
  readonly identity: DatapackIdentity;
  readonly fixedSlot?: DatapackRecord;
  readonly editingSlot?: DatapackRecord;
}

export interface DatapackSelection {
  readonly paneKey: string;
  readonly selectedSlot: DatapackSelectionSlot;
}

export interface RuntimeApplyPlanEntry {
  readonly paneKey: string;
  readonly selectedSlot: DatapackSlotKind;
  readonly packRecordId: string;
  readonly modId: string;
  readonly versionId: string;
}

export interface RuntimeApplyPlan {
  readonly entries: readonly RuntimeApplyPlanEntry[];
}

export type PackImportDecision =
  | { readonly kind: 'added'; readonly packRecordId: string; readonly packId: string; readonly editingMode: EditingMode }
  | { readonly kind: 'idempotent'; readonly packRecordId: string; readonly packId: string; readonly editingMode: EditingMode }
  | { readonly kind: 'identity-conflict'; readonly packRecordId: string; readonly packId: string; readonly editingMode: EditingMode; readonly existingDigest: string; readonly incomingDigest: string };

export interface PackManagerSnapshot {
  readonly packs: readonly StoredPack[];
  readonly enabledIds: readonly string[];
  readonly order: readonly string[];
  /** 管理页下一次 Apply 的选择；不包含 Runtime 上一次成功应用的状态。 */
  readonly selectedSlots?: Readonly<Record<string, DatapackSelectionSlot>>;
  readonly lastApplied?: AppliedPackSnapshot;
}

export interface AppliedPackSnapshot {
  readonly packs: readonly StoredPack[];
  readonly workingRevisions: Readonly<Record<string, number>>;
  /** Most recent successful author revision for records still in the library, including stopped packs. */
  readonly lastSuccessfulRevisions?: Readonly<Record<string, number>>;
}

export interface PackConfigurationDraft {
  readonly enabledIds: readonly string[];
  readonly order: readonly string[];
}

export type PackDependencyStatus = 'enabled' | 'available' | 'missing';

export interface PackDependencyHint {
  readonly packId: string;
  readonly dependency: string;
  readonly status: PackDependencyStatus;
}

export function packEditingMode(pack: Pick<StoredPack, 'editingMode' | 'sourceKind'>): EditingMode {
  return pack.editingMode ?? (pack.sourceKind === 'editing' ? 'editing' : 'normal');
}

/** Only the shipped Base can publish a runtime ZIP directly, without an author revision. */
export function isBundledBase(mod: string, kind: PackSourceKind): boolean {
  return mod === 'base' && (kind === 'bundle' || kind === 'builtin');
}

export function packLogicalId(pack: Pick<StoredPack, 'manifest'>): string {
  return `${pack.manifest.modName}@${pack.manifest.version}`;
}

export function datapackPaneKey(identity: DatapackIdentity): string {
  return `${identity.modId}@${identity.versionId}`;
}

export function packSlotKind(pack: Pick<StoredPack, 'editingMode' | 'sourceKind'>): DatapackSlotKind {
  return packEditingMode(pack) === 'editing' ? 'editing' : 'fixed';
}

export function storedPackIdentity(pack: Pick<StoredPack, 'manifest'>): DatapackIdentity {
  return { modId: pack.manifest.modName, versionId: pack.manifest.version };
}

export function toDatapackRecord(pack: StoredPack): DatapackRecord {
  const identity = storedPackIdentity(pack);
  return {
    ...pack,
    packRecordId: pack.packRecordId ?? pack.id,
    modId: identity.modId,
    versionId: identity.versionId,
    kind: packSlotKind(pack),
    content: pack.datapack,
  };
}

export function projectDatapackPanes(packs: readonly StoredPack[]): readonly DatapackPane[] {
  const grouped = new Map<string, { identity: DatapackIdentity; fixedSlot?: DatapackRecord; editingSlot?: DatapackRecord }>();
  for (const pack of packs) {
    const identity = storedPackIdentity(pack);
    const paneKey = datapackPaneKey(identity);
    const pane = grouped.get(paneKey) ?? { identity };
    const record = toDatapackRecord(pack);
    if (record.kind === 'fixed') pane.fixedSlot = record;
    else pane.editingSlot = record;
    grouped.set(paneKey, pane);
  }
  return [...grouped.entries()].map(([paneKey, pane]) => ({ paneKey, ...pane }));
}

export function packRecordKey(pack: Pick<StoredPack, 'manifest' | 'editingMode' | 'sourceKind'>): string {
  return `${packLogicalId(pack)}#${packEditingMode(pack)}`;
}

function canonicalValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(item => canonicalValue(item));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => [key, canonicalValue(item)]));
  }
  return value;
}

/** 稳定的语义内容摘要；不包含导入时间、来源类型或 ZIP 压缩细节。 */
export function storedPackContentDigest(pack: Pick<StoredPack, 'manifest' | 'datapack' | 'images'>): string {
  const payload = JSON.stringify(canonicalValue({
    manifest: pack.manifest,
    datapack: pack.datapack,
    images: [...pack.images].sort((left, right) => left.path.localeCompare(right.path)),
  }));
  let hash = 2166136261;
  for (let index = 0; index < payload.length; index += 1) {
    hash ^= payload.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv1a-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}
