import type { Registry } from '../../../data-services/registry/registry';
import type { TriggerSystem } from '../../../engine/effect/trigger-system';
import type { StoryEntryReactionMount } from '../story/story-entry-reaction-mount';
import type { StoryFollowUpMount } from '../story/story-follow-up-mount';
import type { StoryAvailabilityDeliveryMount } from '../story/story-availability-delivery-mount';

export interface InitTriggerMountOpts {
  registry: Registry;
  triggerSystem: TriggerSystem;
  storyEntryReactions?: StoryEntryReactionMount;
  storyFollowUps?: StoryFollowUpMount;
  storyAvailabilityDeliveries?: StoryAvailabilityDeliveryMount;
}
export interface InitTriggerGroupState { group: string | null; }

export function mountInitTriggers(opts: InitTriggerMountOpts, gs: InitTriggerGroupState, initId: string): void {
  const group = `init:${initId}`;
  if (gs.group === group) return;
  if (gs.group) opts.triggerSystem.unmountGroup(gs.group);
  const init = opts.registry.inits.get(initId);
  for (const [order, trigger] of (init?.triggers ?? []).entries()) {
    opts.triggerSystem.mountForOrigin(trigger, { kind: 'init', initId, id: trigger.id, order }, group);
  }
  opts.storyEntryReactions?.mountForInit(initId);
  opts.storyFollowUps?.mountForInit(initId);
  opts.storyAvailabilityDeliveries?.mountForInit(initId);
  gs.group = group;
}

export function unmountInitTriggers(opts: InitTriggerMountOpts, gs: InitTriggerGroupState): void {
  if (gs.group) opts.triggerSystem.unmountGroup(gs.group);
  opts.storyEntryReactions?.unmountAll();
  opts.storyFollowUps?.unmountAll();
  opts.storyAvailabilityDeliveries?.unmountAll();
  gs.group = null;
}
