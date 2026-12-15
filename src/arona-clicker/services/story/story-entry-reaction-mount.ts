import type { Registry } from '../../../data-services/registry/registry';
import type { StoryEntryDef, StoryEntryReaction } from '../../../data-services/contracts/story-entry';
import type { TriggerDef } from '../../../engine/types/trigger';
import type { PlayerState } from '../../types/state';
import { EventBus } from '../../../engine/core/event-bus';
import { TriggerSystem } from '../../../engine/effect/trigger-system';

/**
 * StoryEntry reactions 的运行时投影。
 * 数据包只保存 Entry.reactions；这里按当前 Init 和完成记录派生、挂载 TriggerDef。
 */
export class StoryEntryReactionMount {
  private currentInitId: string | null = null;
  private readonly groups = new Set<string>();

  constructor(
    private readonly registry: Registry,
    private readonly triggerSystem: TriggerSystem,
    eventBus: EventBus,
    private readonly getState: () => PlayerState,
  ) {
    eventBus.on('storyCompleted', event => this.mountForEntryCompletion(event.entryId));
  }

  mountForInit(initId: string): void {
    this.unmountAll();
    this.currentInitId = initId;
    for (const entry of this.entries()) {
      if (!this.isAvailableInInit(entry, initId)) continue;
      if (!this.hasCompletedEntry(entry.id)) continue;
      this.mountEntry(entry);
    }
  }

  unmountAll(): void {
    for (const group of this.groups) this.triggerSystem.unmountGroup(group);
    this.groups.clear();
    this.currentInitId = null;
  }

  /** Required rule registration tickets roll back with TriggerSystem. */
  reconcileGroupsAfterDiscard(): void {
    this.groups.clear();
    const initId = this.currentInitId;
    if (!initId) return;
    for (const entry of this.entries()) if (this.isAvailableInInit(entry,initId) && this.hasCompletedEntry(entry.id)) {
      this.groups.add(`story-entry:${entry.id}`);
    }
  }

  private mountForEntryCompletion(entryId: string): void {
    const initId = this.currentInitId;
    if (!initId) return;
    for (const entry of this.entries()) {
      if (entry.id !== entryId || !this.isAvailableInInit(entry, initId)) continue;
      this.mountEntry(entry);
    }
  }

  private mountEntry(entry: StoryEntryDef): void {
    const group = `story-entry:${entry.id}`;
    if (this.groups.has(group)) return;
    this.groups.add(group);
    let firstOrder = 0;
    for (const known of this.entries()) {
      if (known.id === entry.id) break;
      firstOrder += known.reactions?.length ?? 0;
    }
    for (const [index,reaction] of (entry.reactions ?? []).entries()) {
      if (reaction.activation && reaction.activation !== 'after-completion') continue;
      this.triggerSystem.mountForOrigin(this.toTrigger(entry,reaction),
        {kind:'reaction',entryId:entry.id,id:reaction.id,order:firstOrder+index},group);
    }
  }

  private toTrigger(entry: StoryEntryDef, reaction: StoryEntryReaction): TriggerDef {
    return {
      id: `${entry.id}#reaction:${reaction.id}`,
      on: reaction.on,
      condition: reaction.condition,
      effects: reaction.effects,
      once: reaction.once ?? true,
    };
  }

  private hasCompletedEntry(entryId: string): boolean {
    return this.getState().storyLog.some(story => story.entryId === entryId);
  }

  private isAvailableInInit(entry: StoryEntryDef, initId: string): boolean {
    return entry.availableInits.length === 0 || entry.availableInits.includes(initId);
  }

  private *entries(): Iterable<StoryEntryDef> {
    yield* this.registry.activeStories.values();
    yield* this.registry.passiveStories.values();
  }
}
