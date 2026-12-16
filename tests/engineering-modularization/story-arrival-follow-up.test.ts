import { afterEach, expect, it, vi } from 'vitest';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import type { PassiveStoryEntry, StoryFollowUp } from '../../src/data-services/contracts/story-entry';
import { and } from '../../src/engine/types';

const a = 'base:area:schale_main', b = 'base:area:schale_library';
const parent = 'review:activestory:follow_parent';
const one = 'review:passivestory:follow_first', two = 'review:passivestory:follow_second';
const games: GameInstance[] = [];
afterEach(() => { for (const game of games.splice(0)) game.dispose(); vi.restoreAllMocks(); });

function fixture(includeSecond = true) {
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  const pack = structuredClone(defaultDatapack);
  const followUps: StoryFollowUp[] = [one, ...(includeSecond ? [two] : [])].map((id, index) => ({
    id: 'follow-' + index, waitFor: { kind: 'next-enter-area', areaId: b }, outcome: { kind: 'start-story-entry', storyEntryId: id },
  }));
  function addDocument(id: string, areaId: string) {
    const storyId = id.replace(/active|passive/, '');
    pack.stories.push({ id: storyId, name: id, startContext: { type: 'area', areaId }, stages: { first: { advance: 'input' } },
      nodes: [{ type: 'talklet', id: 'first', stageId: 'first', content: { kind: 'narration', text: id } }] });
    return storyId;
  }
  pack.activeStories.push({ id: parent, storyId: addDocument(parent, a), availableInits: [], triggerCondition: and(), activation: { kind: 'active' }, followUps });
  for (const entry of [one, two]) {
    const row: PassiveStoryEntry = { id: entry, storyId: addDocument(entry, b), availableInits: [],
      triggerCondition: and(), activation: { kind: 'random', weight: 1, repeatable: true } };
    pack.passiveStories.push(row);
  }
  const game = new GameInstance(); games.push(game);
  game.init([pack], { enterDefaultInit: false });
  const commands = createGameCommands(game);
  expect(commands.startNewGame('base:init:schale_office')).toBe(true);
  game.storyService.clearAllCurrentStories();
  expect(commands.startCardStory(parent, null)).toMatchObject({ success: true });
  expect(commands.continueStory(null, game.storyService.getPlaybackView(null).token!)).toMatchObject({ success: true, finished: true });
  return { game, commands };
}

it('a required optional-start rule fault cannot mark the first follow-up fulfilled or roll back the arrival', async () => {
  const { game, commands } = fixture();
  const captures: unknown[] = [];
  game.eventBus.observe('areaEntered', () => captures.push({ area: game.state.currentAreaId, events: (game.state.triggersCompleted ?? []).filter(key => key.startsWith(parent + '#follow-up:')) }));
  game.eventBus.on('storyTriggered', event => { if (event.storyId === one) throw new Error('optional-bad-target'); });
  const starts = vi.fn();
  game.eventBus.observe('storyTriggered', starts);
  expect(commands.travelToArea(b)).toMatchObject({ status: 'committed' });
  expect(starts).not.toHaveBeenCalled();
  await Promise.resolve();
  expect(captures).toEqual([{ area: b, events: [] }]);
  expect(game.storyService.getCurrentStoryId()).toBe(two);
  expect(game.storyFollowUps.getDiagnostics().filter(row => row.sourceStoryEntryId === parent).map(r => r.state)).toEqual(['waiting', 'fulfilled']);
  expect(starts).toHaveBeenCalledTimes(1);
});

it('an unaccepted optional follow-up remains available on a later valid arrival', async () => {
  const { game, commands } = fixture(false);
  const fault = game.eventBus.on('storyTriggered', () => { throw new Error('optional-target-unavailable-now'); });
  expect(commands.travelToArea(b)).toMatchObject({ status: 'committed' });
  await Promise.resolve();
  expect(game.storyService.getCurrentStoryId()).toBeNull();
  expect(game.storyFollowUps.getDiagnostics().find(row => row.sourceStoryEntryId === parent)?.state).toBe('waiting');
  fault();
  expect(commands.travelToArea(a)).toMatchObject({ status: 'committed' });
  expect(commands.travelToArea(b)).toMatchObject({ status: 'committed' });
  await Promise.resolve();
  expect(game.storyService.getCurrentStoryId()).toBe(one);
  expect(game.storyFollowUps.getDiagnostics().find(row => row.sourceStoryEntryId === parent)?.state).toBe('fulfilled');
});
