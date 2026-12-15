import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { gameplayBMapDatapack, gameplayBShieldExampleMap } from '../../src/arona-clicker/content/gameplay-b/gameplay-b-map-datapack';
import { Resource } from '../../src/arona-clicker/types/ids';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import type { SaveBasis } from '../../src/arona-clicker/contracts/runtime/save-checkpoint';

const basis = { ruleVersion: 'rules-fixture', effectiveDigest: 'effects-fixture', assetDigest: 'assets-fixture',
  materialDigest: 'materials-fixture' } satisfies SaveBasis;
const binding = () => null;
const clock = { mode: 'paused', offlineEligible: false, savedAt: 100 } as const;
const worldId = 'base:init:schale_office';
const games: GameInstance[] = [];
function fixture(withMap = false) {
  const game = new GameInstance();
  games.push(game);
  game.init([structuredClone(defaultDatapack), ...(withMap ? [structuredClone(gameplayBMapDatapack)] : [])], { enterDefaultInit: false });
  return game;
}
afterEach(() => { for (const game of games.splice(0)) game.dispose(); vi.restoreAllMocks(); });

describe('0567 v4 actual isolated GameInstance', () => {
  it('restores exact world/clock and open Story without travel, repaying effects or publishing recipe events', () => {
    vi.spyOn(console, 'debug').mockImplementation(() => {});
    const live = fixture();
    expect(live.inits.startNewGame(worldId)).toBe(true);
    const event = vi.fn();
    live.eventBus.observeAny(event);
    live.mutations.changeResource(Resource.Credit, 15);
    expect(live.tick().status).toBe('committed');
    event.mockClear();
    const liveStory = live.story.getCurrentStoryId();
    expect(liveStory).not.toBeNull();

    const captured = live.captureCurrentCheckpoint(basis, clock, binding);
    expect(captured.status).toBe('captured');
    if (captured.status !== 'captured') throw Error(JSON.stringify(captured));
    const save = captured.checkpoint;
    expect(save.version).toBe('4.0.0');
    expect(save).not.toHaveProperty('playerState');
    expect(save).not.toHaveProperty('visibility');
    expect(event).not.toHaveBeenCalled();

    const target = fixture();
    const observed = vi.fn();
    target.eventBus.observeAny(observed);
    expect(target.state.activeInit).toBe('');
    const sourceState = target.state;
    const result = target.prepareCurrentRestore(JSON.stringify(save), basis, { kind: 'startup', sampledNow: 7_100 }, binding);
    if (result.status !== 'ready') throw Error(JSON.stringify(result));
    expect(result.plan.offline).toEqual({ kind: 'none', reason: 'paused' });
    expect(target.state).toBe(sourceState);
    expect(target.story.getCurrentStoryId()).toBeNull();
    expect(observed).not.toHaveBeenCalled();
    expect(() => fixture().installCurrentRestore(result.plan)).toThrow('StaleCurrentRestorePlan');

    target.installCurrentRestore(result.plan);
    expect(target.state.activeInit).toBe(live.state.activeInit);
    expect(target.state.currentAreaId).toBe(live.state.currentAreaId);
    expect(target.state.progressId).toBe(live.state.progressId);
    expect(target.state.worldProgressId).toBe(live.state.worldProgressId);
    expect(target.state.totalFrames).toBe(live.state.totalFrames);
    expect(target.state.resources).toEqual(live.state.resources);
    expect(target.story.getCurrentStoryId()).toBe(liveStory);
    expect(target.mutations.commandCommit.readSaveRevision()).toBe(save.progressRevision);
    expect(observed.mock.calls.map(([row]) => row.type)).not.toContain('initEntered');
    expect(observed.mock.calls.map(([row]) => row.type)).not.toContain('areaEntered');
    expect(() => target.installCurrentRestore(result.plan)).toThrow('StaleCurrentRestorePlan');
    expect(target.captureCurrentCheckpoint(basis, clock, binding)).toEqual(captured);
    expect(target.tick()).toMatchObject({ status: 'committed', result: { frame: live.state.totalFrames + 1 } });
  });

  it('rejects an incompatible version or wrong-world location before candidate writes', () => {
    vi.spyOn(console, 'debug').mockImplementation(() => {});
    const live = fixture();
    live.inits.startNewGame(worldId);
    const captured = live.captureCurrentCheckpoint(basis, clock, binding);
    if (captured.status !== 'captured') throw Error(JSON.stringify(captured));
    const target = fixture();
    const tampered = structuredClone(captured.checkpoint);
    const world = tampered.worlds[0];
    const candidate = { ...tampered, worlds: [{ ...world, facts: { ...world.facts, currentAreaId: 'unavailable:area' } }] };
    expect(target.prepareCurrentRestore(candidate, basis, { kind: 'manual-import' }, binding)).toMatchObject({
      status: 'rejected', issue: { code: 'area-scope' },
    });
    expect(target.state.activeInit).toBe('');
    expect(target.running).toBe(false);
    expect(target.prepareCurrentRestore({ version: '3.1.0' }, basis, { kind: 'manual-import' }, binding)).toMatchObject({
      status: 'rejected', issue: { code: 'unsupported-save-format' },
    });
    expect(candidate.worlds[0].facts.currentAreaId).toBe('unavailable:area');
  });
  it('isolates an existing battle without its rule, carries the raw run and rebinds only its original source', () => {
    vi.spyOn(console, 'debug').mockImplementation(() => {});
    const live = fixture(true);
    live.inits.startNewGame(worldId);
    const example = gameplayBShieldExampleMap;
    for (const character of example.partyCharacterIds) {
      const variant = [...live.registry.characterVariants.values()].find(row => row.proto === character);
      if (!variant) throw Error(character);
      live.mutations.acquireCharacter(variant.id, 'story');
    }
    const run = live.startMap(example.id);
    live.moveMap(run.runId, 'practice');
    const exact = (domain: string, key: string) => domain === 'map' && key === example.id
      ? { key, logicalOrigin: 'same-author-file', declaredVersion: example.resumeVersion,
        rulesDigest: 'identical-map-rules', dependencies: {} } : null;
    const save = live.captureCurrentCheckpoint(basis, clock, exact);
    if (save.status !== 'captured') throw Error(JSON.stringify(save));
    expect(save.checkpoint.worlds[0].map).toMatchObject({ kind: 'active', data: { run: { runId: run.runId } } });
    const without = { ...basis, effectiveDigest: 'other-rules' };
    const parked = fixture(false);
    const intent = { kind: 'adopt-continue', source: basis } as const;
    // Apparent equivalent input is not live producer proof.
    expect(parked.prepareCurrentRestore(JSON.stringify(save.checkpoint), without, intent, binding)).toMatchObject({
      status: 'rejected', issue: { code: 'session-unproven' },
    });
    const staged = parked.prepareCurrentRestore(save.checkpoint, without, intent, binding);
    if (staged.status !== 'ready') throw Error(JSON.stringify(staged));
    expect(staged.plan.holds).toEqual([{ domain: 'map', initId: worldId, worldProgressId: live.state.worldProgressId,
      reason: 'missing-content', key: example.id }]);
    parked.installCurrentRestore(staged.plan);
    expect(parked.mapRun.getSnapshot()).toBeNull();
    expect(live.mapRun.getSnapshot()?.runId).toBe(run.runId);
    const frozen = parked.captureCurrentCheckpoint(without, clock, binding);
    if (frozen.status !== 'captured') throw Error(JSON.stringify(frozen));
    expect(frozen.checkpoint.worlds[0].map).toMatchObject({ kind: 'held', material: save.checkpoint.worlds[0].map });

    const renamed = fixture(true);
    const differentOrigin = (domain: string, key: string) => {
      const original = exact(domain, key);
      return original && { ...original, logicalOrigin: 'different-source-same-id-and-version' };
    };
    const different = renamed.prepareCurrentRestore(frozen.checkpoint, basis,
      { kind: 'adopt-continue', source: without }, differentOrigin);
    expect(different).toMatchObject({ status: 'ready', plan: { holds: [{ reason: 'changed-content' }] } });

    const recovered = fixture(true);
    const ready = recovered.prepareCurrentRestore(frozen.checkpoint, basis,
      { kind: 'adopt-continue', source: without }, exact);
    if (ready.status !== 'ready') throw Error(JSON.stringify(ready));
    recovered.installCurrentRestore(ready.plan);
    expect(ready.plan.holds).toEqual([]);
    expect(recovered.mapRun.getSnapshot()).toEqual(live.mapRun.getSnapshot());
  });

});

