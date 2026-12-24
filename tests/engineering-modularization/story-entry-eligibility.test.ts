import { expect, it, vi } from 'vitest';
import type { ActiveStoryEntry, PassiveStoryEntry } from '../../src/data-services/contracts/story-entry';
import type { StoryDef } from '../../src/data-services/contracts/story';
import { and } from '../../src/engine/types';
import { checkStartEligibility, resolveStartDocument, type StartEligibilityFacts } from '../../src/arona-clicker/services/story/story-entry-eligibility';
import { availableInInit } from '../../src/arona-clicker/services/story/story-entry-facts';

const root: StoryDef = { id: 'fixture:story:root', name: 'Fixture', startContext: { type: 'chara', characterId: 'Shiroko' },
  stages: { one: { advance: 'input' } }, nodes: [{ type: 'talklet', id: 'read', stageId: 'one', content: { kind: 'narration', text: 'read' } }] };
const active: ActiveStoryEntry = { id: 'fixture:activestory:one', storyId: root.id, availableInits: ['fixture:init:current'],
  activation: { kind: 'active' }, triggerCondition: and(), travelToStartContext: true };
const repeatable: PassiveStoryEntry = { ...active, id: 'fixture:passivestory:one', activation: { kind: 'random', weight: 1, repeatable: true } };
const facts = (): StartEligibilityFacts => ({
  activeInit: () => 'fixture:init:current', meetsTrigger: () => true,
  completedStory: () => false, blockedByNestedRun: () => false, isKizunaEntry: () => false,
  occupancy: () => undefined, causeHandoffCount: () => 0,
});

it('explains the real start gate in order without consulting later facts for a denied Init or type', () => {
  const reads = facts();
  const condition = vi.spyOn(reads, 'meetsTrigger');
  const completed = vi.spyOn(reads, 'completedStory');
  reads.activeInit = () => 'wrong-world';
  expect(availableInInit(active, reads.activeInit())).toBe(false);
  expect(checkStartEligibility({ entry: active, root }, 'active', null, undefined, false, reads)).toMatchObject({ error: { error: 'ConditionNotMet' } });
  expect(condition).not.toHaveBeenCalled();
  expect(completed).not.toHaveBeenCalled();
  const catalog = { entries: new Map([[active.id, active]]), documents: new Map([[root.id, root]]), areas: [] };
  expect(resolveStartDocument(catalog, active.id, 'passive')).toMatchObject({ error: { error: 'WrongStoryType' } });
  expect(resolveStartDocument(catalog, active.id, 'active')).toMatchObject({ entry: active, root });
});

it('retains intentional card/replay bypasses without bypassing nested-run or continuation occupancy', () => {
  const reads = facts();
  reads.activeInit = () => 'wrong-world';
  reads.completedStory = () => true;
  const card = { force: true, replaceAny: true, skipConditions: true };
  expect(checkStartEligibility({ entry: active, root }, 'active', null, card, false, reads)).toEqual({ contextOwner: 'Shiroko', handoffCount: 0 });
  reads.blockedByNestedRun = () => true;
  expect(checkStartEligibility({ entry: active, root }, 'active', null, card, false, reads)).toMatchObject({ error: { error: 'AlreadyActive' } });
  reads.blockedByNestedRun = () => false;
  reads.occupancy = () => ({ continuationWait: true, type: 'passive', blocksInteraction: false });
  expect(checkStartEligibility({ entry: active, root }, 'active', null, card, false, reads)).toMatchObject({ error: { error: 'AlreadyActive' } });
  expect(checkStartEligibility({ entry: active, root }, 'active', null, { skipConditions: true }, true, reads)).toEqual({ contextOwner: 'Shiroko', handoffCount: 0 });
});

it('does not reject a completed repeatable random Entry but still enforces the chain limit', () => {
  const reads = facts();
  reads.completedStory = () => true;
  expect(checkStartEligibility({ entry: active, root }, 'active', null, undefined, false, reads)).toMatchObject({ error: { error: 'AlreadyCompleted' } });
  expect(checkStartEligibility({ entry: repeatable, root }, 'passive', null, undefined, false, reads)).toEqual({ contextOwner: 'Shiroko', handoffCount: 0 });
  reads.causeHandoffCount = () => 65;
  expect(checkStartEligibility({ entry: repeatable, root }, 'passive', null, undefined, false, reads)).toMatchObject({ error: { error: 'PlaybackFailed', detail: 'StoryHandoffLimitExceeded' } });
});
