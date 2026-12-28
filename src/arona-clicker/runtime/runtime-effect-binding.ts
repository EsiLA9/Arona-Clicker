import type { EffectRuntimeHandler,RuntimeEffectResult } from '../../engine/contracts/effect-runtime';
import type { Effect } from '../../engine/contracts/effect';
import { decodeTimedAffectorTemplate } from '../../engine/effect/timed-affector';
import type { AffectorEngine } from '../../engine/effect/affector-engine';
import type { StoryService } from '../services/story/story-service';

interface RuntimeEffectPort {
  activeInit():string;
  hasRuleDraft():boolean;
  emitPresentation(type:'themeEffectRequested'|'entityPresentationEffectRequested'|'chatFlowEffectRequested',effect:Effect):void;
  timedOrigin(origin: readonly string[]): string;
  prepareTimedGrant:AffectorEngine['prepareTimedGrant'];
  queueTimedGrant:AffectorEngine['queueTimedGrant'];
  themeTargetExists(scope:'area'|'student',id:string):boolean;
  applyTheme(effect:Effect):boolean;
  storyExists(id:string):boolean;
  prepareStory:StoryService['prepareEffectStart'];
}

/** Product-owned Effect actions, separate from constructor ordering. Delayed
 * operations still run only after the original engine prepare boundary. */
export function createRuntimeEffectHandler(port:RuntimeEffectPort):EffectRuntimeHandler{
  return (effect,context)=>{
    const present = (type: 'themeEffectRequested' | 'entityPresentationEffectRequested' | 'chatFlowEffectRequested') => () => {
      port.emitPresentation(type,effect);
      return { status: 'requested' as const, details: { channel: 'presentation' } };
    };
    switch (effect.op) {
      case 'applyAffector': {
        const { host, target, rule, ...terms } = decodeTimedAffectorTemplate(effect.value);
        const origin = context.origin;
        const activeInit = port.activeInit();
        if (!origin?.length || context.effectIndex === undefined || !host || !target || !activeInit) throw new Error('TimedGrantOriginOrRuleUnavailable');
        const owner = origin.map(String);
        const grantKey = String(context.effectIndex);
        const { request, startsAt } = port.prepareTimedGrant({
          source: { ownerScope: { kind: 'init', initId: activeInit }, family: 'trigger', owner, grantKey },
          rule, host, target, terms: { ...terms, grantKey }, originMod: port.timedOrigin(owner),
        });
        return () => {
          const serial = port.queueTimedGrant(request);
          return { status: 'scheduled', details: { serial, startsAt } };
        };
      }
      case 'setTheme': {
        const value = effect.value as import('../../engine/types/expression').ThemeEffectValue;
        if (!value || typeof value !== 'object' || !['ephemeral', 'area', 'student'].includes(value.scope ?? 'ephemeral')) throw new Error('ThemeEffectShape');
        if (value.scope === 'area' || value.scope === 'student') {
          if (!port.hasRuleDraft()) throw new Error('ScopedThemeNotPrepared');
          const prefix = value.scope === 'area' ? 'area:' : 'variant:';
          if (!value.entityKey?.startsWith(prefix) || !port.themeTargetExists(value.scope,value.entityKey.slice(prefix.length))) throw new Error('ThemeEffectTargetMissing');
          return () => {
            if (!port.applyTheme(effect)) throw new Error('ThemeEffectRejected');
            return { status: 'changed' };
          };
        }
        return present('themeEffectRequested');
      }
      case 'setEntityPresentation':
      case 'clearEntityPresentation': {
        const value = effect.value as import('../../engine/types/expression').EntityPresentationEffectValue;
        if (!value || typeof value !== 'object' || !(value.owner ?? effect.owner) || !effect.target
          || effect.op === 'setEntityPresentation' && !value.optionId) throw new Error('PresentationEffectTargetMissing');
        return present('entityPresentationEffectRequested');
      }
      case 'triggerStory':
        if (!port.hasRuleDraft()) throw new Error('StoryStartNotPrepared');
        if (!port.storyExists(effect.target)) throw new Error('StoryEffectTargetUnavailable');
        return (): RuntimeEffectResult => {
          const prepared = port.prepareStory(effect);
          if ('error' in prepared) {
            if (prepared.error === 'StoryEffectAlreadyCompleted') return { status: 'noop', details: { reason: prepared.error } };
            throw new Error(prepared.error);
          }
          return { status: 'requested', details: { channel: 'story', deliveryKey: prepared.requestId } };
        };
      case 'clearAllChatFlow':
      case 'showChatText':
      case 'clearIdChatFlow':
      case 'clearAllChatText':
      case 'showOpeningTitle': return present('chatFlowEffectRequested');
      default:
        return undefined;
    }
  };
}
