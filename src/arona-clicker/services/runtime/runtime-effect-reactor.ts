import type { EntityPresentationEffectValue } from '../../../engine/types/index';
import type { EntityPresentationKey } from '../../../data-services/contracts/entity-presentation';
import type { ChatTextEffectValue } from '../../../engine/contracts/chat-presentation';
import type { ChatFlowPort } from '../../../engine/contracts/chat-flow';
import type { EventBus } from '../../../engine/core/event-bus';
import type { ColorEffectPort } from '../../../engine/contracts/color-runtime';
import type { EntityPresentationService } from '../presentation/entity-presentation-service';

/**
 * Only transient presentation is admitted here. GameInstance disposes its bus
 * after stopping the owned runtime; the observers cannot initiate game writes.
 */
export class RuntimeEffectReactor {
  constructor(
    eventBus: EventBus,
    colorSystem: ColorEffectPort,
    entityPresentation: EntityPresentationService,
    chatFlowService: ChatFlowPort,
  ) {
    eventBus.observe('themeEffectRequested', ({ effect }) => {
      if (!colorSystem.handleThemeEffect(effect)) throw new Error('ThemePresentationUnavailable');
    }, 'theme-presentation');
    eventBus.observe('entityPresentationEffectRequested', ({ effect }) => {
      const value = effect.value as EntityPresentationEffectValue;
      const key = effect.target as EntityPresentationKey;
      const owner = value.owner ?? effect.owner;
      if (!owner) throw new Error('PresentationOwnerMissing');
      if (effect.op === 'setEntityPresentation' && value.optionId) {
        if (!entityPresentation.setRuntimeOverride(key, value.optionId, owner, value.lifetime ?? 'manual')) {
          throw new Error('EntityPresentationUnavailable');
        }
      } else if (effect.op === 'clearEntityPresentation') {
        entityPresentation.clearRuntimeOverride(key, owner);
      }
    }, 'entity-presentation');
    eventBus.observe('storyCompleted', event => {
      entityPresentation.clearRuntimeOverrides({ owner: event.storyId, lifetime: 'story' });
    }, 'present-story-completion');
    eventBus.observe('areaEntered', () => { entityPresentation.clearRuntimeOverrides({ lifetime: 'area' }); }, 'present-area');
    eventBus.observe('initEntered', () => {
      for (const lifetime of ['story', 'init', 'area'] as const) entityPresentation.clearRuntimeOverrides({ lifetime });
    }, 'present-init');
    eventBus.observe('chatFlowEffectRequested', ({ effect }) => {
      if (effect.op === 'clearAllChatFlow') chatFlowService.clearAll();
      else if (effect.op === 'showChatText') chatFlowService.showText(effect.target, effect.value as ChatTextEffectValue);
      else if (effect.op === 'clearIdChatFlow') chatFlowService.clearId(effect.target);
      else if (effect.op === 'clearAllChatText') chatFlowService.clearAllTexts();
      else if (effect.op === 'showOpeningTitle') chatFlowService.showOpeningTitle(typeof effect.value === 'string' && effect.value ? effect.value : undefined);
    }, 'chat-presentation');
  }
}
