import type { Effect } from '../../../engine/types/expression';
import type { Registry } from '../../../data-services/registry/registry';
import { isDeferredStoryPresentationEffect } from './story-node-action-host';

const numeric = new Set<Effect['op']>([
  'setResource', 'addResource', 'setSpotLevel', 'addSpotLevel', 'addItem', 'addAffectionExp', 'addExtra',
]);

export function completionEffectKind(effect: Effect, registry: Registry): 'state' | 'presentation' | 'start' {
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
      case 'setSpotLevel': case 'addSpotLevel': case 'setManager': return registry.spots.has(effect.target);
      case 'addEnhancement': return registry.enhancements.has(String(effect.value));
      case 'unlockInit': return registry.inits.has(String(effect.value));
      case 'addItem': return registry.items.has(effect.target);
      case 'grantCharacter': case 'addAffectionExp': return registry.characterVariants.has(effect.target);
      case 'acquireAreaMap': return registry.areaMaps.has(effect.target);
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
