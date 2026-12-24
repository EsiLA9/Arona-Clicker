import type { Effect } from '../../../engine/types/expression';

/** Only run-owned visual effects may survive as deferred presentation instructions. */
export function isDeferredStoryPresentationEffect(effect: Effect): boolean {
  switch (effect.op) {
    case 'showChatText': case 'clearIdChatFlow': case 'clearAllChatText': case 'clearAllChatFlow': case 'showOpeningTitle': return true;
    case 'setTheme': {
      if (!effect.value || typeof effect.value !== 'object' || Array.isArray(effect.value)) return false;
      const scope = 'scope' in effect.value ? effect.value.scope : undefined;
      return scope === undefined || scope === 'ephemeral';
    }
    case 'setEntityPresentation': return Boolean(effect.value && typeof effect.value === 'object' && 'lifetime' in effect.value && effect.value.lifetime === 'story');
    // clearEntityPresentation can fall back to manual/area/init ownership, so it commits logically.
    default: return false;
  }
}
