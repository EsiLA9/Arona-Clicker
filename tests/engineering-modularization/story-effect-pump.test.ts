import { StoryEffectQueue } from '../../src/arona-clicker/services/story/story-effect-queue';
import { afterEach, expect, it, vi } from 'vitest';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { GameWriteGate } from '../../src/arona-clicker/runtime/game-write-gate';
import type { StoryEffectStart } from '../../src/arona-clicker/types/story-state';
import type { SaveBasis, SaveCheckpoint } from '../../src/arona-clicker/contracts/runtime/save-checkpoint';
import type { Datapack } from '../../src/data-services/contracts/datapack';
import { ready } from '../../src/arona-clicker/runtime/command-commit';
import { loadAreaMapDemoPack } from '../../src/ui/development/area-map-demo-pack';
const entry = 'area-map-demo:activestory:arrival';
const basis = { ruleVersion: 'fixture', effectiveDigest: 'fixture', assetDigest: 'fixture', materialDigest: 'fixture' } satisfies SaveBasis;
const clock = { mode: 'paused', offlineEligible: false, savedAt: 100 } as const;
const bindingOf = () => null;
const instances: GameInstance[] = [];
afterEach(() => { for (const instance of instances.splice(0)) instance.dispose(); vi.restoreAllMocks(); });
const settledTurns = async () => { for (let i = 0; i < 12; i++) await new Promise<void>(resolve => setTimeout(resolve, 0)); };

async function fixture(pack?: Datapack, start = true, gate?: GameWriteGate) {
  const game = new GameInstance({}, gate);
  instances.push(game);
  game.init([pack ?? (await loadAreaMapDemoPack()).datapack], { enterDefaultInit: start });
  if (start) {
    game.inits.unlockInit('area-map-demo:init:demo');
    expect(game.inits.enterInit('area-map-demo:init:demo')).toBe(true);
  }
  return game;
}
function queue(game: GameInstance, count: number, dependent?: number) {
  const ids: string[] = [];
  const outcome = game.mutations.commandCommit.execute('fixture.story.pump', () => {
    for (let i = 0; i < count; i++) {
      const result = game.storyService.prepareEffectStart({ op: 'triggerStory', target: entry, value: 0 });
      if ('error' in result) throw new Error(result.error);
      ids.push(result.requestId);
      if (i === dependent) {
        // Only the test pins a synthetic causal dependency, using the genuine
        // locked Entry and the already staged queue in this same CommandCommit.
        const staged = game.mutations.stateForRules().storyEffectStarts!;
        const index = staged.findIndex(row => row.requestId === result.requestId);
        staged[index] = { ...staged[index]!, causalChainId: ids[0]!, handoffCount: 2 };
      }
    }
    return ready(ids);
  });
  expect(outcome).toMatchObject({ status: 'committed' });
  expect(new Set(game.state.storyEffectStarts!.map(row => row.causalChainId)).size).toBe(count - (dependent === undefined ? 0 : 1));
  return ids;
}

it.each([7, 8, 9, 16])('reaches the independent tail after %i rejected start rules without external wake', async failures => {
  const game = await fixture();
  const accepted = vi.fn();
  let tries = 0;
  game.eventBus.on('storyTriggered', () => { if (++tries <= failures) throw new Error('fixture-necessary-start-rule'); });
  game.eventBus.observe('storyTriggered', accepted);
  const ids = queue(game, failures + 1);
  await Promise.resolve();
  expect(tries).toBe(8); // initial wake submits at most the command budget, not a recursive microtask drain
  await settledTurns();
  expect({ tries, pending: game.state.storyEffectStarts?.map(r => r.requestId),
    active: game.storyService.saveCursors().global.playback.run?.source.historyId, accepted: accepted.mock.calls.length })
    .toEqual({ tries: failures + 1, pending: ids.slice(0, -1), active: ids.at(-1), accepted: 1 });
});

it('never converts a failed launch to an automatic retry during ordinary busy, release, or resume', async () => {
  const game = await fixture();
  const accepted = vi.fn();
  let tries = 0, allow = false;
  game.eventBus.on('storyTriggered', () => { if (++tries !== 8 && !allow) throw new Error('fixture-necessary-start-rule'); });
  game.eventBus.observe('storyTriggered', accepted);
  const ids = queue(game, 8);
  await settledTurns();
  expect(game.storyService.saveCursors().global.playback.run?.source.historyId).toBe(ids[7]);
  expect(tries).toBe(8);
  game.storyService.resumePlayback(); // busy observations must not change authorization
  await settledTurns();
  const busy = game.storyService.getEffectStartDiagnostics().filter(row => ids.slice(0, -1).includes(row.requestId));
  expect(busy).toHaveLength(7);
  expect(busy.every(row => row.state === 'busy')).toBe(true);
  game.storyService.clearCurrentStory();
  await settledTurns();
  game.storyService.resumePlayback();
  await settledTurns();
  expect({ tries, queued: game.state.storyEffectStarts?.map(r => r.requestId), published: accepted.mock.calls.length })
    .toEqual({ tries: 8, queued: ids.slice(0, -1), published: 1 });
  expect(game.state.storyEffectStarts!.map(row => row.retryPolicy)).toEqual(Array(7).fill('explicit-only'));
  expect(game.storyService.clickSend('other-owner')).toMatchObject({ started: false });
  expect(tries).toBe(8);
  expect(game.storyService.clickSend(null)).toMatchObject({ started: false });
  await settledTurns();
  expect(tries).toBe(9);
  expect(game.state.storyEffectStarts?.map(row => row.requestId)).toEqual(ids.slice(0, -1));
  allow = true;
  expect(game.storyService.clickSend(null)).toMatchObject({ started: true });
  await settledTurns();
  expect(tries).toBe(10);
  expect(game.storyService.saveCursors().global.playback.run?.source.historyId).toBe(ids[0]);
  expect(game.state.storyEffectStarts?.map(row => row.requestId)).toEqual(ids.slice(1, -1));
  expect(accepted).toHaveBeenCalledTimes(2);
  game.storyService.resumePlayback();
  await settledTurns();
  expect(tries).toBe(10);
});

function capture(game: GameInstance) {
  const saved = game.captureCurrentCheckpoint(basis, clock, bindingOf);
  if (saved.status !== 'captured') throw new Error(JSON.stringify(saved));
  return saved.checkpoint;
}

function install(game: GameInstance, checkpoint: SaveCheckpoint, intent: Parameters<GameInstance['prepareCurrentRestore']>[2]) {
  const staged = game.prepareCurrentRestore(checkpoint, basis, intent, bindingOf);
  if (staged.status !== 'ready') throw new Error(JSON.stringify(staged));
  game.installCurrentRestore(staged.plan);
}

it('carries only the durable retry gate through cold v4, foreign same-name adoption, then the exact original winner', async () => {
  const original = await fixture();
  const fail = vi.fn(() => { throw new Error('first real rule failure'); });
  original.eventBus.on('storyTriggered', fail);
  const [id] = queue(original, 1);
  await settledTurns();
  const checkpoint = capture(original);
  expect(fail).toHaveBeenCalledTimes(1);
  original.dispose();

  const wire = JSON.parse(JSON.stringify(checkpoint));
  const row = wire.worlds.find((world: { initId: string }) => world.initId === 'area-map-demo:init:demo').story.storyEffectStarts[0];
  expect(row).toMatchObject({ requestId: id, retryPolicy: 'explicit-only' });
  const malformed = structuredClone(wire);
  malformed.worlds[0].story.storyEffectStarts[0].retryPolicy = 'free-retry';
  const cold = await fixture(undefined, false);
  expect(cold.prepareCurrentRestore(malformed, basis, { kind: 'startup', sampledNow: 100 }, bindingOf))
    .toMatchObject({ status: 'rejected', issue: { code: 'story-request-retry-policy' } });
  const observedCold = vi.fn();
  cold.eventBus.observe('storyTriggered', observedCold);
  install(cold, wire, { kind: 'startup', sampledNow: 100 });
  cold.resumeAfterAuthoring(false);
  await settledTurns();
  expect(observedCold).not.toHaveBeenCalled();
  expect(cold.state.storyEffectStarts?.[0]).toMatchObject({ requestId: id, retryPolicy: 'explicit-only' });
  expect(cold.storyService.getEffectStartDiagnostics()[0]).toMatchObject({ state: 'retry' });

  const otherPack = (await loadAreaMapDemoPack()).datapack;
  const foreign = await fixture({ ...otherPack, modName: 'fixture-other-origin' }, false);
  const observedForeign = vi.fn();
  foreign.eventBus.observe('storyTriggered', observedForeign);
  install(foreign, capture(cold), { kind: 'adopt-continue', source: basis });
  foreign.resumeAfterAuthoring(false);
  await settledTurns();
  expect(foreign.storyService.getEffectStartDiagnostics()[0]).toMatchObject({ state: 'held-source' });
  expect(foreign.storyService.clickSend(null)).toMatchObject({ started: false, error: 'StoryStartWaitingForSource' });
  expect(observedForeign).not.toHaveBeenCalled();
  expect(foreign.state.storyEffectStarts?.[0]).toMatchObject({ requestId: id, retryPolicy: 'explicit-only' });

  const restored = await fixture(undefined, false);
  const observedRestored = vi.fn();
  restored.eventBus.observe('storyTriggered', observedRestored);
  install(restored, capture(foreign), { kind: 'adopt-continue', source: basis });
  restored.resumeAfterAuthoring(false);
  await settledTurns();
  expect(observedRestored).not.toHaveBeenCalled();
  expect(restored.storyService.clickSend(null)).toMatchObject({ started: true });
  expect(observedRestored).toHaveBeenCalledTimes(1);
  expect(restored.storyService.saveCursors().global.playback.run?.source.historyId).toBe(id);
  expect(restored.state.storyEffectStarts).toEqual([]);
});

it('never retries an indeterminate handoff or certifies its save under a live owner', async () => {
  const game = await fixture();
  const attempts = vi.fn(), published = vi.fn();
  game.eventBus.on('storyTriggered', attempts);
  game.eventBus.observe('storyTriggered', published);
  queue(game, 2);
  game.mutations.commandCommit.addParticipant(() => ({
    discard() {},
    install() { throw new Error('fixture: lost authority after installation began'); },
  }));
  await settledTurns();
  expect(attempts).toHaveBeenCalledTimes(1);
  expect(published).not.toHaveBeenCalled();
  expect(game.mutations.commandCommit.isQuarantined).toBe(true);
  expect(game.captureCurrentCheckpoint(basis, clock, bindingOf)).toMatchObject({ status: 'indeterminate' });
  game.storyService.resumePlayback();
  expect(game.storyService.clickSend(null)).toMatchObject({ started: false });
  await settledTurns();
  expect(attempts).toHaveBeenCalledTimes(1);
});

it('carries a live causal barrier between bounded slices without blocking independent work', async () => {
  const game = await fixture();
  let attempts = 0;
  game.eventBus.on('storyTriggered', () => { if (++attempts <= 16) throw new Error('fixture-dependent-head'); });
  const ids = queue(game, 18, 16);
  await settledTurns();
  expect(attempts).toBe(17);
  expect(game.storyService.saveCursors().global.playback.run?.source.historyId).toBe(ids[17]);
  const follower = game.state.storyEffectStarts?.find(row => row.requestId === ids[16]);
  expect(follower).toMatchObject({ causalChainId: ids[0], handoffCount: 2 });
  expect(follower).not.toHaveProperty('retryPolicy');
  expect(game.state.storyEffectStarts?.find(row => row.requestId === ids[0])).toMatchObject({ retryPolicy: 'explicit-only' });
});

it('abandons a yield from an expired write lease and accepts only a new ordinary wake after reopen', async () => {
  const gate = new GameWriteGate('preparing');
  gate.activate(false);
  const game = await fixture(undefined, true, gate);
  let attempts = 0;
  game.eventBus.on('storyTriggered', () => { if (++attempts <= 9) throw new Error('fixture-before-fence'); });
  const ids = queue(game, 10);
  await Promise.resolve();
  expect(attempts).toBe(8);
  gate.fence();
  gate.reopen();
  await settledTurns();
  expect(attempts).toBe(8);
  expect(game.storyService.getCurrentStoryId()).toBeNull();
  game.storyService.resumePlayback();
  await settledTurns();
  expect(attempts).toBe(10);
  expect(game.storyService.saveCursors().global.playback.run?.source.historyId).toBe(ids[9]);
});

it('treats diagnostic eviction as history, never as another start authorization', async () => {
  const game = await fixture();
  const rejected = vi.fn(() => { throw new Error('fixture-explicit-only'); });
  game.eventBus.on('storyTriggered', rejected);
  const [id] = queue(game, 1);
  await settledTurns();
  const request = game.state.storyEffectStarts![0]!;
  expect(request.retryPolicy).toBe('explicit-only');
  // Controlled churn injects presentation history only: the actual bounded
  // writer evicts this record; no synthetic gameplay operation is asserted.
  const history = game.storyService as unknown as { stageOutcome(row: StoryEffectStart, state: 'accepted'): void };
  for (let i = 0; i < 65; i++) history.stageOutcome({ ...request, requestId: 'fixture:history:' + i }, 'accepted');
  expect(game.storyService.getEffectStartDiagnostics()).toHaveLength(64);
  expect(game.storyService.getEffectStartDiagnostics().some(row => row.requestId === id)).toBe(false);
  game.storyService.resumePlayback();
  await settledTurns();
  expect(rejected).toHaveBeenCalledTimes(1);
  expect(game.state.storyEffectStarts![0]).toEqual(request);
});

it('stops after every remaining identity has been inspected and all are waiting', async () => {
  const game = await fixture();
  const slices = vi.spyOn(StoryEffectQueue.prototype, 'processCommittedStarts');
  const attempts = vi.fn(() => { throw new Error('fixture-all-waiting'); });
  game.eventBus.on('storyTriggered', attempts);
  queue(game, 17);
  await settledTurns();
  expect(attempts).toHaveBeenCalledTimes(17);
  expect(slices).toHaveBeenCalledTimes(3);
  expect(game.state.storyEffectStarts?.every(row => row.retryPolicy === 'explicit-only')).toBe(true);
  await settledTurns();
  expect(attempts).toHaveBeenCalledTimes(17);
  expect(slices).toHaveBeenCalledTimes(3);
});

it('fails closed if the known rejection cannot record its separate retry gate', async () => {
  const game = await fixture();
  const attempts = vi.fn(() => { throw new Error('fixture-known-rule-rejection'); });
  game.eventBus.on('storyTriggered', attempts);
  queue(game, 2);
  game.mutations.commandCommit.addParticipant(() => {
    if (attempts.mock.calls.length) throw new Error('fixture-preparing-retry-record-failed');
    return { discard() {}, install() {} };
  });
  await settledTurns();
  expect(attempts).toHaveBeenCalledTimes(1);
  expect(game.mutations.commandCommit.isQuarantined).toBe(false); // failure while still preparing, no installation began
  expect(game.storyService.hasUnrecordedRetryGate).toBe(true);
  expect(game.captureCurrentCheckpoint(basis, clock, bindingOf)).toMatchObject({ status: 'indeterminate' });
  game.storyService.resumePlayback();
  expect(game.storyService.clickSend(null)).toMatchObject({ started: false });
  await settledTurns();
  expect(attempts).toHaveBeenCalledTimes(1);
});
