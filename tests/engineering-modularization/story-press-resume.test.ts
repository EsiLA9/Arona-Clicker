import pressTrace from '../../ai/initiatives/story-domain-decomposition/baseline/story-press.json';

import { afterEach, expect, it, vi } from 'vitest';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { storyPressUnit } from '../../src/arona-clicker/services/story/story-press-random';
import type { SaveBasis } from '../../src/arona-clicker/contracts/runtime/save-checkpoint';
import type { StoryPressAddress } from '../../src/arona-clicker/contracts/runtime/story-node-playback';
import { and } from '../../src/engine/types';

const rootId = 'test:story:press-root';
const sideId = 'test:story:press-inserted';
const entryId = 'test:activestory:press-root';
const nodeId = 'press-target';
const base = 2;
const rand = 17;
const office = 'base:init:schale_office';
const area = { type: 'area', areaId: 'base:area:schale_main' } as const;
const basis = { ruleVersion: 'press-rule-v1', materialDigest: 'material', effectiveDigest: 'content', assetDigest: 'assets' } satisfies SaveBasis;
const clock = { mode: 'paused', savedAt: 1000, offlineEligible: false } as const;
const games: GameInstance[] = [];
afterEach(() => { for (const game of games.splice(0)) game.dispose(); vi.restoreAllMocks(); });

function fresh(): GameInstance {
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  const pack = structuredClone(defaultDatapack);
  pack.stories!.push({ id: rootId, name: 'Two insertions', startContext: area, stages: { one: { advance: 'input' } },
    nodes: [
      { type: 'talklet', id: 'begin', stageId: 'one', content: { kind: 'narration', text: 'Before asking for the count.' } },
      { type: 'transfer', id: 'first', transfer: { mode: 'insert', storyId: sideId } },
      { type: 'transfer', id: 'second', transfer: { mode: 'insert', storyId: sideId } },
      { type: 'talklet', id: 'after', stageId: 'one', content: { kind: 'narration', text: 'Both interruptions are finished.' } },
    ] },
  { id: sideId, name: 'Single pressure gate', startContext: area, stages: { one: { advance: 'input' } }, nodes: [
    { type: 'click', id: nodeId, stageId: 'one', interaction: { kind: 'button', text: 'Work', press: { base, rand } } },
  ] });
  pack.activeStories!.push({ id: entryId, storyId: rootId, availableInits: [], activation: { kind: 'active' },
    triggerCondition: and(), replayable: true });
  const game = new GameInstance();
  games.push(game);
  game.init([pack], { enterDefaultInit: false });
  return game;
}

const address = (historyId: string, waitSequence: number, drawOrdinal = 0): StoryPressAddress => ({
  historyId, waitSequence, drawOrdinal, storyId: sideId, nodeId, purpose: 'button-press-count',
});
function readPress(game: GameInstance) {
  const run = game.story.saveCursors().global.playback.run;
  if (!run || run.storyId !== sideId || run.pending.kind !== 'input' || !run.pending.press || !run.source.historyId) {
    throw Error('Expected a real pending press: ' + JSON.stringify(run));
  }
  return { address: address(run.source.historyId, run.waitSequence), ...run.pending.press };
}

function capture(game: GameInstance) {
  const result = game.captureCurrentCheckpoint(basis, clock, () => null);
  if (result.status !== 'captured') throw Error(JSON.stringify(result));
  return result.checkpoint;
}

function reopen(checkpoint: unknown) {
  const game = fresh();
  const ready = game.prepareCurrentRestore(checkpoint, basis, { kind: 'startup', sampledNow: 12_000 }, () => null);
  if (ready.status !== 'ready') throw Error(JSON.stringify(ready));
  game.installCurrentRestore(ready.plan);
  game.storyService.resumePlayback();
  return game;
}

it('has independent repeatable words for the same node at two occurrences, two worlds and distinct draw ordinals', () => {
  const seed = 0x34e7f0d1;
  const first = storyPressUnit(seed, 'world-A', address('history-one', 2));
  // Five actual draws from b1796308: retain addresses and bit-exact final numbers across extraction.
  expect([
    first, storyPressUnit(seed,'world-A',address('history-one',3)),
    storyPressUnit(seed,'world-B',address('history-one',2)), storyPressUnit(seed,'world-A',address('history-two',2)),
    storyPressUnit(seed,'world-A',address('history-one',2,1)),
  ]).toEqual(pressTrace);
  expect(storyPressUnit(seed, 'world-A', address('history-one', 2))).toBe(first);
  expect(storyPressUnit(seed, 'world-A', address('history-one', 3))).not.toBe(first);
  expect(storyPressUnit(seed, 'world-B', address('history-one', 2))).not.toBe(first);
  expect(storyPressUnit(seed, 'world-A', address('history-two', 2))).not.toBe(first);
  expect(storyPressUnit(seed, 'world-A', address('history-one', 2, 1))).not.toBe(first);
});

it('draws the identical next amount online and cold, even at two insertions, and rejects a forged in-range pending total', () => {
  const live = fresh();
  expect(live.inits.startNewGame(office)).toBe(true);
  const commands = createGameCommands(live);
  expect(commands.startCardStory(entryId, null).success).toBe(true);
  const priorToken = live.story.getPlaybackView(null).token!;
  const before = capture(live);
  expect(before.worlds[0].story.pressAlgorithm).toBe('ac-story-press-address-v1');
  const cold = reopen(JSON.stringify(before));
  const coldCommands = createGameCommands(cold);
  expect(coldCommands.continueStory(null, priorToken).success).toBe(false);
  expect(cold.story.saveCursors().global.playback.run?.waitSequence).toBe(1);
  expect(commands.continueStory(null, priorToken).success).toBe(true);
  expect(coldCommands.continueStory(null, cold.story.getPlaybackView(null).token!).success).toBe(true);
  const first = readPress(live);
  expect(readPress(cold)).toEqual(first);
  expect(first.total).toBe(base + Math.floor(storyPressUnit(live.state.gachaSeed, live.state.worldProgressId!, first.address) * rand));

  const press = (game: GameInstance) =>
    createGameCommands(game).submitStoryInput(null, game.story.getPlaybackView(null).token!);
  expect(press(live).success).toBe(true);
  const mid = capture(live);
  const midCold = reopen(JSON.stringify(mid));
  expect(readPress(midCold)).toEqual({ ...first, done: 1 });
  const broken = JSON.parse(JSON.stringify(mid));
  const badPress = broken.worlds[0].story.storyCursors.global.playback.run.pending.press;
  badPress.total = badPress.total === base ? base + 1 : base;
  expect(fresh().prepareCurrentRestore(broken, basis, { kind: 'manual-import' }, () => null)).toMatchObject({
    status: 'rejected', issue: { code: 'story-press-total' },
  });

  for (let step = 1; step < first.total; step++) {
    expect(press(live).success).toBe(true);
    expect(press(midCold).success).toBe(true);
  }
  const second = readPress(live);
  expect(readPress(midCold)).toEqual(second);
  expect(second.address.nodeId).toBe(first.address.nodeId);
  expect(second.address.waitSequence).toBeGreaterThan(first.address.waitSequence);
  expect(second.total).toBe(base + Math.floor(storyPressUnit(live.state.gachaSeed, live.state.worldProgressId!, second.address) * rand));
});
