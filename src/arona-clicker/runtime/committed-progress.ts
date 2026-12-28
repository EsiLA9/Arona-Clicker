import { AdoptionConflict, durableHead, sameDurableHead, type AdoptionStore, type DurableHead, type ProgressSlot } from '../../data-services/datapack/adoption-store';
import { CHECKPOINT_VERSION, type SaveCheckpoint } from '../contracts/runtime/save-checkpoint';
import { retiredGameplayIssue } from '../../data-services/validation/retired-gameplay';
import type { StoredPack } from '../../data-services/datapack/pack-record';
import { detachedPresentation, progressIntegrity, rebuildAdoption, StartupContentError, verifyAdoptionMaterial } from './runtime-adoption';

type CommittedSave = NonNullable<Awaited<ReturnType<AdoptionStore<SaveCheckpoint>['read']>>>;

/** Resolve exact durable acknowledgment, never retry from an ambiguous old head. */
export async function saveCommittedProgress(
  store:AdoptionStore<SaveCheckpoint>, expected:DurableHead,
  row:Omit<ProgressSlot<SaveCheckpoint>,'adoptionId'|'saveRevision'>, onAuthorityLost:()=>void,
):Promise<DurableHead>{
    try {
      return await store.saveProgress(expected, row);
    } catch (error) {
      if (error instanceof AdoptionConflict) throw error;
      let stored: Awaited<ReturnType<typeof store.read>>;
      try { stored = await store.read(); }
      catch (readError) {
        onAuthorityLost();
        throw Object.assign(new Error('无法确认进度是否写入，已阻止旧局写入，请重新打开。'), { cause: readError });
      }
      const actual = durableHead(stored);
      if (stored && actual && actual.adoptionId === expected.adoptionId && actual.saveRevision === expected.saveRevision + 1
        && stored.progress.operationId === row.operationId && stored.progress.integrity === row.integrity) return actual;
      if (sameDurableHead(actual, expected)) throw error; // Exact old authority proves no durable replacement.
      onAuthorityLost();
      throw new AdoptionConflict('当前进度已被替换，不能用旧局继续。', actual);
    }
}

export async function verifyCommittedIntegrity(saved:CommittedSave):Promise<void>{
    if (await progressIntegrity(saved.progress.checkpoint, saved.progress.presentation) !== saved.progress.integrity) {
      throw new Error('当前游戏进度与已提交摘要不匹配；原件已保留。');
    }
}

/**
 * 开发阶段存档策略：命中已退役的格式或声明时，允许启动器直接开新局，不迁移旧进度。
 * 新局提交时一并归档旧档。一般读取、校验或内容错误仍走原错误路径。
 * 正式发行前重新评估自动重开的适用范围。
 */
export function retiredCommittedReason(saved: CommittedSave, installed: readonly StoredPack[]): string | undefined {
  const version = (saved.progress.checkpoint as { version?: unknown } | null)?.version;
  if (version === '4.0.0') return '旧 v4 存档';
  if (version !== CHECKPOINT_VERSION) return undefined;
  for (const { record } of saved.material.inputs) {
    // The bundled 1.0.0 material was sealed before authored card grades.
    // Imported packs and saved author forks are not the obsolete built-in release.
    if (record.sourceKind === 'bundle' && record.manifest.modName === 'gameplay-b' && record.manifest.version === '1.0.0'
        && installed.some(pack => pack.sourceKind === 'bundle' && pack.manifest.modName === 'gameplay-b' && pack.manifest.version !== '1.0.0')) {
      return '内置 Gameplay B 1.0.0 已退役；当前 1.0.1 提供正式卡牌等级与属性规则';
    }
    const issue = retiredGameplayIssue(record.datapack);
    if (issue) return issue;
  }
  return undefined;
}

/** Verify detached material before requesting any candidate allocation. */
export async function readCommittedRestore(saved:CommittedSave){
    await verifyCommittedIntegrity(saved);
    if (saved.progress.checkpoint?.version !== CHECKPOINT_VERSION) {
      await verifyAdoptionMaterial(saved.head.identity, saved.material.inputs);
      throw new StartupContentError('只支持恢复当前 v' + CHECKPOINT_VERSION + ' 存档；原件已保留。');
    }
    const presentation = detachedPresentation(saved.progress.presentation);
    const build = await rebuildAdoption(saved.head.identity, saved.material.inputs);
    if (build.ordered.length !== saved.head.ordered.length
      || build.ordered.some((record, i) => record.id !== saved.head.ordered[i])) {
      throw new Error('保存的采用顺序与实际严格构建顺序不符。');
    }
    return {build,presentation};
}
