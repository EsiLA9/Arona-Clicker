import type { TriggerDef } from '../../engine/types/trigger';
import type { TimedAffectorEffectValue } from '../../engine/contracts/timed-affector';
import { deriveAnonymousId } from '../../engine/core/anonymous-id';
import { affectorBundleSemantics } from '../../engine/effect/timed-affector';

/** Keep the existing anonymous trigger identity, excluding display-only inline rule labels. */
export function effectiveGlobalTriggerId(trigger: TriggerDef): string {
  if (trigger.id?.trim()) return trigger.id;
  const effects = trigger.effects.map(effect => {
    if (effect.op !== 'applyAffector' || !effect.value || typeof effect.value !== 'object' || !('rule' in effect.value)) return effect;
    const value = effect.value as TimedAffectorEffectValue;
    return { ...effect, value: { ...value, rule: affectorBundleSemantics(value.rule) } };
  });
  return deriveAnonymousId('anon:trigger:global', { ...trigger, effects });
}
