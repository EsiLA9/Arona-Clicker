import { canonicalAdoptionJson, adoptionDigest } from '../../data-services/datapack/adoption-digest';
import type { AdoptionSnapshot, AdoptionSource } from '../../data-services/datapack/adoption-store';
import type { StoredPack } from '../../data-services/datapack/pack-record';
import { buildContent } from '../../data-services/datapack/content-build';
import { CHECKPOINT_VERSION, type SaveCheckpoint } from '../contracts/runtime/save-checkpoint';
import { StartupContentError, adoptionIdentity, captureAdoptedPictures, detachedPresentation, freezeAdoptionInputs, type ReadLocalPicture } from './runtime-adoption';
import { verifyCommittedIntegrity } from './committed-progress';

/** Use the newly registered product bundle, without adopting any unrelated saved author changes. */
export async function prepareDevelopmentBundleRefresh(saved: AdoptionSnapshot<SaveCheckpoint>,
  installed: readonly StoredPack[], readLocal?: ReadLocalPicture) {
  if (saved.progress.checkpoint.version !== CHECKPOINT_VERSION) return;
  const changes = new Map<string, StoredPack>();
  const pictureReads = new Map<string, Promise<string>>();
  const read = readLocal && ((path: string) => {
    let pending = pictureReads.get(path);
    if (!pending) { pending = readLocal(path); pictureReads.set(path, pending); }
    return pending;
  });
  const definition = (pack: StoredPack) => canonicalAdoptionJson({
    manifest: pack.manifest, datapack: pack.datapack,
    images: [...pack.images].filter(image => !image.path.startsWith('/src/data/')).sort((a,b)=>a.path.localeCompare(b.path)),
  });
  for (const [index, {record}] of saved.material.inputs.entries()) {
    if (record.sourceKind !== 'bundle' || record.authorFiles || saved.head.sources[index].kind !== 'fixed') continue;
    const current = installed.find(pack => pack.sourceKind === 'bundle' && !pack.authorFiles
      && pack.manifest.modName === record.manifest.modName);
    if (!current) continue;
    let changed = current.id !== record.id || definition(current) !== definition(record);
    if (!changed && read) {
      for (const image of record.images) {
        if (image.path.startsWith('/src/data/') && current.datapack.pics?.some(pic => pic.src === image.path)
          && await read(image.path) !== image.url) { changed = true; break; }
      }
    }
    if (changed) changes.set(record.id,current);
  }
  if (!changes.size) return;
  await verifyCommittedIntegrity(saved);
  if (await adoptionDigest(saved.material.inputs) !== saved.head.identity.materialDigest)
    throw new Error('上一版采用材料与提交摘要不匹配；原件已保留。');
  const inputs = saved.material.inputs.map(input => {
    const current = changes.get(input.record.id);
    return current ? {record: current} : input;
  });
  const build = buildContent(inputs, 'prepare');
  if (build.kind !== 'prepared') throw new StartupContentError(build.report.problems[0] ?? '最新内置数据包无法构建；原件已保留。');
  const byId = new Map(inputs.map(input => [input.record.id,input]));
  const frozen = await captureAdoptedPictures(freezeAdoptionInputs(build.ordered.map(record => byId.get(record.id)!)),build.report,read);
  const sources = new Map<string, AdoptionSource>(saved.head.sources.map(source => {
    const record = changes.get(source.recordId);
    const replacement: AdoptionSource = record ? {kind:'fixed',recordId:record.id} : source;
    return [replacement.recordId,replacement];
  }));
  const replaceId = (id: string) => changes.get(id)?.id ?? id;
  return {
    build, frozen, sources: build.ordered.map(record => sources.get(record.id)!),
    identity: await adoptionIdentity(build.content,frozen),
    selection: {enabledIds:saved.head.selection.enabledIds.map(replaceId),order:[...new Set(saved.head.selection.order.map(replaceId))]},
    refreshFixedSources: [...changes].map(([previousId,record]) => ({previousId,currentId:record.id})),
    presentation: detachedPresentation(saved.progress.presentation),
  };
}
