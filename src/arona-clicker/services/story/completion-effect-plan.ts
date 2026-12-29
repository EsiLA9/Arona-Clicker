import { areaOnly } from '../../../data-services/contracts/area-map';
import type { RewardItem } from './story-rewards';
import type { StoryAward } from '../../types/story-state';
import type { StoryNodePresentationData } from '../../../engine/contracts/story-node-snapshot';
import type { EffectReceipt } from '../../../engine/contracts/effect-receipt';
import type { Effect } from '../../../engine/types/expression';
import type { Registry } from '../../../data-services/registry/registry';
import { isDeferredStoryPresentationEffect } from './story-presentation-effect-policy';

const numeric = new Set<Effect['op']>([
  'setResource', 'addResource', 'setSpotLevel', 'addSpotLevel', 'addItem', 'addAffectionExp', 'addExtra',
]);

export type CompletionEffectCatalog = Pick<Registry,'storyEntries'|'spots'|'enhancements'|'inits'|'items'|'characterVariants'|'areaMaps'>;

export function completionEffectKind(effect: Effect, registry: CompletionEffectCatalog): 'state' | 'presentation' | 'start' {
  if (isDeferredStoryPresentationEffect(effect)) return 'presentation';
  if (effect.op === 'triggerStory') {
    if (!registry.storyEntries.has(effect.target)) throw new Error('CompletionStoryTargetMissing');
    return 'start';
  }
  const validTarget = (() => {
    switch (effect.op) {
      case 'setResource': case 'addResource': case 'setFlag': case 'setExtra': case 'addExtra': case 'removeExtra':
        return typeof effect.target === 'string' && effect.target !== '' && effect.target !== '__proto__'
          && effect.target !== 'constructor' && effect.target !== 'prototype';
      case 'setSpotLevel': case 'addSpotLevel': return registry.spots.has(effect.target);
      case 'addEnhancement': return registry.enhancements.has(String(effect.value));
      case 'unlockInit': return registry.inits.has(String(effect.value));
      case 'addItem': return registry.items.has(effect.target);
      case 'grantCharacter': case 'addAffectionExp': return registry.characterVariants.has(effect.target);
      case 'acquireAreaMap': return Boolean(areaOnly(registry.areaMaps.get(effect.target)));
      default: return false;
    }
  })();
  if (!validTarget) throw new Error('InvalidCompletionEffect:' + effect.op + ':' + effect.target);
  if (numeric.has(effect.op)) {
    if (typeof effect.value !== 'number' || !Number.isFinite(effect.value)
      || (effect.op === 'addItem' && (!Number.isSafeInteger(effect.value) || effect.value < 0))) {
      throw new Error('InvalidCompletionEffectAmount:' + effect.op);
    }
  }
  return 'state';
}

/** All numeric amounts and targets are admitted before any award writes. */
export function prepareCompletionEffects(items: readonly RewardItem[], registry: CompletionEffectCatalog, resolve: (effect: Effect) => Effect) {
  return items.map(({ origin, effect }) => {
    const readyEffect = numeric.has(effect.op) ? resolve(effect) : effect;
    return { origin, effect:readyEffect, kind:completionEffectKind(readyEffect, registry) };
  });
}

interface AwardExecution {
  apply(effect: Effect): readonly EffectReceipt[];
  requestStart(effect: Effect): { requestId: string } | { error: string };
}

/** Apply the admitted sequence in declaration order, preserving receipts and deferred display ids. */
export function executeCompletionEffects(values: ReturnType<typeof prepareCompletionEffects>, historyId: string, port: AwardExecution): {
  awards: StoryAward[]; data: StoryNodePresentationData;
} {
  const awards: StoryAward[] = [];
  const receipts: StoryNodePresentationData['receipts'][number][] = [];
  const presentation: StoryNodePresentationData['presentation'][number][] = [];
  const order: StoryNodePresentationData['order'][number][] = [];
  for (const [ordinal,row] of values.entries()) {
    const { origin, effect } = row;
    if (row.kind === 'presentation') {
      order.push({kind:'presentation',index:presentation.length});
      presentation.push(effect);
      awards.push({ordinal,origin,op:effect.op,target:effect.target,result:{kind:'presentation',displayId:historyId + ':reward:' + ordinal}});
    } else if (row.kind === 'start') {
      const queued = port.requestStart(effect);
      if ('error' in queued) throw new Error(queued.error);
      awards.push({ordinal,origin,op:effect.op,target:effect.target,result:{kind:'requested',requestId:queued.requestId}});
    } else {
      const [executed] = port.apply(effect);
      if (!executed) throw new Error('MissingStoryRewardEffectReceipt');
      const receipt = { ...executed, effectIndex:ordinal };
      order.push({kind:'receipt',index:receipts.length});
      receipts.push(receipt);
      awards.push({ordinal,origin,op:effect.op,target:effect.target,result:{kind:'effect',receipt}});
    }
  }
  return { awards, data:{ receipts, presentation, order } };
}
