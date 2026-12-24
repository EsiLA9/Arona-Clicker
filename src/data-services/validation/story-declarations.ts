import type { Datapack } from '../contracts/datapack';
import type { StoryNodeDocument } from '../contracts/story-node';
import type { StoryEntryDef } from '../contracts/story-entry';
import type { PassivePoolDef } from '../contracts/passive-pool';
import { RegistryError } from './registry-error';
import { validateStoryEntryActivation } from './story-entry';
import { isStoryCardGradient } from './story-card-gradient';
import { validateStoryContinuations } from './story-continuations';

export interface StoryDeclarationReferences {
  readonly storyEntries?: ReadonlyMap<string, StoryEntryDef>;
  readonly passivePools?: ReadonlyMap<string, PassivePoolDef>;
  readonly characterVariantIds?: ReadonlySet<string>;
  readonly storyIds?: ReadonlySet<string>;
  readonly storyDocuments?: ReadonlyMap<string, StoryNodeDocument>;
}

export function validateStoryDeclarations(dp: Pick<Datapack, 'activeStories' | 'passiveStories' | 'passivePools' | 'stories' | 'characterVariants'>, context: StoryDeclarationReferences,
  areaIds: ReadonlySet<string>, storyEntryIds: ReadonlySet<string>): void {
  for (const entry of dp.activeStories) validateStoryEntryActivation(entry,'active');
  for (const entry of dp.passiveStories) validateStoryEntryActivation(entry,'passive');
  const knownEntries=new Map(context.storyEntries),knownPools=new Map(context.passivePools);
  for(const entry of [...dp.activeStories,...dp.passiveStories])knownEntries.set(entry.id,entry);
  for(const pool of dp.passivePools ?? [])knownPools.set(pool.id,pool);
  for (const pool of knownPools.values()) for (const child of pool.children) {
    if (!knownPools.has(child.id) && knownEntries.get(child.id)?.activation.kind!=='random') throw new RegistryError('闲聊池只能引用随机入口或池：'+child.id);
  }
  // StoryEntry.storyId 引用完整性：必须能解析到 stories 表中的纯演出 Story
  const storyIds = new Set([...(context.storyIds ?? []),...dp.stories.map(s => s.id)]);
  const ownerIds=new Set([...(context.characterVariantIds ?? []),...(dp.characterVariants ?? []).map(role=>role.id)]);
  for (const entry of [...dp.activeStories, ...dp.passiveStories]) {
    if (entry.publicDescription !== undefined && typeof entry.publicDescription !== 'string') throw new RegistryError(entry.id + '.publicDescription 必须是文字');
    if (entry.cardGradient !== undefined && !isStoryCardGradient(entry.cardGradient)) throw new RegistryError(entry.id + '.cardGradient 的起色和止色必须为 #RRGGBB');
    if(entry.activation.kind==='affection'&&!ownerIds.has(entry.owner!))throw new RegistryError(entry.id+'.owner 未知角色差分');
    if (!storyIds.has(entry.storyId)) {
      throw new RegistryError(`Story entry "${entry.id}" references unknown story: "${entry.storyId}"`);
    }
    if (entry.activation.kind==='active' && entry.activation.fallback?.kind==='fixed-area' && !areaIds.has(entry.activation.fallback.areaId)) throw new RegistryError(entry.id+'.activation.fallback.areaId 未知地区');
    if (entry.activation.kind==='affection' && entry.activation.when.kind==='after-story' && !storyIds.has(entry.activation.when.storyId)) throw new RegistryError(entry.id+'.activation.when.storyId 未知故事');
    const followUpIds = new Set<string>();
    for (const followUp of entry.followUps ?? []) {
      if (!followUp.id || followUpIds.has(followUp.id)) {
        throw new RegistryError(`Story entry "${entry.id}" contains duplicate or missing FollowUp id: "${followUp.id ?? ''}"`);
      }
      followUpIds.add(followUp.id);
      if (followUp.waitFor?.kind !== 'next-enter-area' || !areaIds.has(followUp.waitFor.areaId)) {
        throw new RegistryError(`Story entry "${entry.id}" FollowUp "${followUp.id}" references an invalid area: "${followUp.waitFor?.areaId ?? ''}"`);
      }
      if (followUp.outcome?.kind !== 'start-story-entry' || !storyEntryIds.has(followUp.outcome.storyEntryId)) {
        throw new RegistryError(`Story entry "${entry.id}" FollowUp "${followUp.id}" references an invalid StoryEntry: "${followUp.outcome?.storyEntryId ?? ''}"`);
      }
    }
  }

  const storyDocuments = new Map(context.storyDocuments);
  for (const story of dp.stories) storyDocuments.set(story.id, story);
  validateStoryContinuations([...dp.activeStories, ...dp.passiveStories], [...storyDocuments.values()], areaIds, knownEntries);

}
