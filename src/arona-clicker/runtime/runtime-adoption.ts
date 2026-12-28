import { adoptionDigest } from '../../data-services/datapack/adoption-digest';
import {
  buildContent, preparedFacts, CONTENT_RULE_VERSION, type ContentInput, type PreparedContent,
} from '../../data-services/datapack/content-build';
import { isZipPicSrc, parsePicId } from '../../data-services/contracts/pic';
import type { AdoptionIdentity } from '../../data-services/datapack/adoption-store';

import type { SaveBasis, SaveCheckpoint, SaveClock, SessionBinding, SessionDomain } from '../contracts/runtime/save-checkpoint';
import type { ProgressPresentation } from '../contracts/runtime/progress-port';
import type { CaptureCheckpointResult, CheckpointIssue } from './current-save-codec';
import type { RestoreIntent } from './restore-plan';
import type { AdoptionSource } from '../../data-services/datapack/adoption-store';
import { createRegistryMapContentResolver } from '../services/map/registry-map-content-resolver';
import { buildSessionRestoreBindings, readSelectedOrigins } from './session-restore-bindings';

export type DetachedPresentation = ProgressPresentation;
export type SessionBindingReader = (domain: SessionDomain, key: string) => SessionBinding | null;

export interface BoundSaveProof {
  readonly basis: SaveBasis;
  readonly bindingOf: SessionBindingReader;
}

export type SaveProofCatalog = Parameters<typeof createRegistryMapContentResolver>[0];
type BindCheckpointRules = (basis: SaveBasis, binding: SessionBindingReader) => void;
type CaptureCheckpoint = (basis: SaveBasis, clock: SaveClock, binding: SessionBindingReader) => CaptureCheckpointResult;
type PrepareCheckpoint<P> = (checkpoint: unknown, basis: SaveBasis, intent: RestoreIntent, binding: SessionBindingReader) =>
  {readonly status:'ready'; readonly plan:P} | {readonly status:'rejected'; readonly issue:CheckpointIssue};

export async function bindSaveProof(catalog: SaveProofCatalog, bindRules: BindCheckpointRules, basis: SaveBasis, report: BuildReport,
  selected: readonly AdoptionSource[]): Promise<BoundSaveProof> {
  if (!report.index) throw new Error('当前采用缺少有效来源报告。');
  const epochs = new Map(selected.flatMap(row => row.recordEpoch ? [[row.recordId, row.recordEpoch] as const] : []));
  const map = createRegistryMapContentResolver(catalog);
  const bindingOf = await buildSessionRestoreBindings({ ruleVersion: basis.ruleVersion, digest: adoptionDigest,
    originOf: readSelectedOrigins(report.index, epochs), map, mapIds: catalog.maps.keys() });
  bindRules(basis, bindingOf);
  return { basis, bindingOf };
}

export function currentCheckpoint(capture: CaptureCheckpoint, proof: BoundSaveProof, clock: SaveClock): SaveCheckpoint {
  const result = capture(proof.basis, clock, proof.bindingOf);
  if (result.status === 'captured') return result.checkpoint;
  if ('issue' in result) throw new Error(`${result.issue.path}：${result.issue.message}`);
  throw new Error('本局尚未到可保存的完整提交边界。');
}

export function restoreCheckpoint<P>(prepare: PrepareCheckpoint<P>, install: (plan:P) => void, proof: BoundSaveProof, checkpoint: SaveCheckpoint, intent: RestoreIntent) {
  const result = prepare(checkpoint, proof.basis, intent, proof.bindingOf);
  if (result.status !== 'ready') throw new Error(`${result.issue.path}：${result.issue.message}`);
  install(result.plan);
  return result.plan;
}

export function progressIntegrity(checkpoint: SaveCheckpoint, presentation?: unknown): Promise<string> {
  return adoptionDigest({ checkpoint, ...(presentation === undefined ? {} : { presentation }) });
}

export function detachedPresentation(value: unknown): DetachedPresentation | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const { chatHistories,uiLocation } = value as DetachedPresentation;
  if (chatHistories !== undefined && (!chatHistories || typeof chatHistories !== 'object' || Array.isArray(chatHistories)
    || Object.values(chatHistories).some(events => !Array.isArray(events)))) {
    throw new Error('会话附属记录格式无效。');
  }
  // The hint is presentation metadata, not a condition of valid game recovery.
  const location=uiLocation && typeof uiLocation==='object' && !Array.isArray(uiLocation)
    ? structuredClone(uiLocation) : undefined;
  if(chatHistories===undefined&&location===undefined)return undefined;
  return {...(chatHistories===undefined?{}:{chatHistories:structuredClone(chatHistories)}),
    ...(location===undefined?{}:{uiLocation:location})};
}

export type BuildReport = ReturnType<typeof buildContent>['report'];
export type ReadLocalPicture = (path: string) => Promise<string>;

function isFrozenPicture(url: string): boolean {
  return /^data:image\/[a-z0-9.+-]+(?:;[a-z0-9=._-]+)*,/i.test(url);
}

/** Store the exact compile projection and source positions, not a writable author project. */
export function freezeAdoptionInputs(inputs: readonly ContentInput[]): ContentInput[] {
  return structuredClone(inputs.map(({ record, project, revision }) => ({
    record,
    ...(revision === undefined ? {} : { revision }),
    ...(project ? { project: {
      ...project,
      files: project.files.map(({ path, writable, role }) => ({ path, writable, role })),
    } } : {}),
  })));
}

/**
 * The packaged baseline currently has local direct image URLs. Keep its effective
 * definition untouched, but copy their bytes into the same sealed material as ZIP
 * pictures. A changing URL cannot serve as reproducible adoption evidence.
 */
export async function captureAdoptedPictures(
  frozen: readonly ContentInput[], report: BuildReport, readLocal?: ReadLocalPicture,
): Promise<ContentInput[]> {
  const copies = new Map<string, Map<string, string>>();
  const loaded = new Map<string, Promise<string>>();
  for (const input of frozen) {
    const entries = new Map<string, string>();
    for (const image of input.record.images) {
      if (entries.has(image.path) || !isFrozenPicture(image.url)) {
        throw new Error(`图片不能稳定写入采用材料：${input.record.id} / ${image.path}`);
      }
      entries.set(image.path, image.url);
    }
    copies.set(input.record.id, entries);
  }
  const pending: Promise<void>[] = [];
  const byModule = new Map(frozen.map(({ record }) => [record.manifest.modName, record.id]));
  for (const row of report.index?.link?.effective ?? []) {
    if (row.record.table !== 'pics') continue;
    const pic = row.record.value as { id?: string; src?: string };
    if (typeof pic.src !== 'string' || typeof pic.id !== 'string' || isZipPicSrc(pic.src) || isFrozenPicture(pic.src)) continue;
    const mod = parsePicId(pic.id)?.mod;
    const id = mod && byModule.get(mod);
    const entries = id ? copies.get(id) : undefined;
    if(entries?.has(pic.src))continue;
    if (!entries || !readLocal || !pic.src.startsWith('/src/data/')) {
      throw new Error(`图片没有可固定的本地来源：${pic.id} / ${pic.src}`);
    }
    const path = pic.src;
    let work = loaded.get(path);
    if (!work) { work = readLocal(path); loaded.set(path, work); }
    pending.push(work.then(url => {
      if (!isFrozenPicture(url)) throw new Error(`图片不能稳定写入采用材料：${path}`);
      entries.set(path, url);
    }));
  }
  await Promise.all(pending);
  return frozen.map(input => ({
    ...input,
    record: { ...input.record, images: [...copies.get(input.record.id)!].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
      .map(([path, url]) => ({ path, url })) },
  }));
}

function adoptionAssetsDigest(inputs: readonly ContentInput[]): Promise<string> {
  return adoptionDigest(inputs.map(({ record }) => [record.id, [...record.images]
    .sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0)]));
}

export async function adoptionIdentity(content: PreparedContent, frozen: readonly ContentInput[]): Promise<AdoptionIdentity> {
  const [materialDigest, effectiveDigest, assetDigest] = await Promise.all([
    adoptionDigest(frozen),
    adoptionDigest(preparedFacts(content)),
    adoptionAssetsDigest(frozen),
  ]);
  return { ruleVersion: content.ruleVersion, materialDigest, effectiveDigest, assetDigest };
}

/** A verified adoption that cannot run under current rules. Only development startup may replace it. */
export class StartupContentError extends Error {}

/** Damaged material or assets are not a development restart signal. */
export async function verifyAdoptionMaterial(expected: AdoptionIdentity, inputs: readonly ContentInput[]): Promise<void> {
  if (await adoptionDigest(inputs) !== expected.materialDigest) {
    throw new Error('采用材料与提交摘要不匹配；原件已保留。');
  }
  if (await adoptionAssetsDigest(inputs) !== expected.assetDigest) {
    throw new Error('采用资源与提交摘要不匹配；原件已保留。');
  }
}

export async function rebuildAdoption(expected: AdoptionIdentity, inputs: readonly ContentInput[]) {
  await verifyAdoptionMaterial(expected, inputs);
  if (expected.ruleVersion !== CONTENT_RULE_VERSION) {
    throw new StartupContentError('已采用的规则版本不再适用；原件已保留。');
  }
  const build = buildContent(inputs, 'prepare');
  if (build.kind !== 'prepared') throw new StartupContentError(build.report.problems[0] ?? '采用材料不能构建。');
  if (await adoptionDigest(preparedFacts(build.content)) !== expected.effectiveDigest) {
    throw new StartupContentError('采用材料不能复现已提交的规则摘要；原件已保留。');
  }
  return build;
}
