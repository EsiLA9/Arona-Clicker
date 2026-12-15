import { describe, expect, it, vi } from 'vitest';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { gameplayBShieldExampleMap } from '../../src/arona-clicker/content/gameplay-b/gameplay-b-map-datapack';
import type { OperationRunStartInput } from '../../src/arona-clicker/contracts/operation/operation';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { MapRunService } from '../../src/arona-clicker/services/map/map-run-service';
import { OperationRuntimeService } from '../../src/arona-clicker/services/operation/operation-runtime-service';

const map = gameplayBShieldExampleMap;
const party = [
  { characterId: 'shiroko', variantId: 'test-shiroko' },
  { characterId: 'serika', variantId: 'test-serika' },
];
const makeMap = () => new MapRunService(
  { resolve: id => id === map.id ? map : null },
  id => party.find(member => member.variantId === id)?.characterId,
);

const operation = {
  eventDefinition: {
    id: 'test:operation:recover', initId: 'base:init:schale_office', resumeVersion: 1,
    initialLocationId: 'std', maxLocationVisits: 2, playerRouteState: { playerCost: 0 },
    tracks: [{ id: 'progress', initial: 0, min: 0, max: 2 }], factIds: [], knownFactIds: [], itemIds: [], heldItemIds: [],
    actors: [{ id: 'world', type: 'environment', hp: { initial: 1, min: 0, max: 1 } }],
    locations: [{
      id: 'std', stage: 'scene', enabledActionIds: [], combinationRules: [], routeEdges: [],
      objectives: [{
        id: 'work', description: '未到终局', kind: 'primary',
        predicate: { kind: 'track', trackId: 'progress', operator: 'gte', value: 1 },
      }],
    }],
  },
  actors: [{ actorId: 'world', participantKind: 'environment', candidateActionIds: [] }],
  actionDefinitions: [], studentSkillRules: [],
} satisfies OperationRunStartInput;

const serial = (id: string) => Number(id.slice(id.lastIndexOf('-') + 1));

describe('0567 domain preflight on real owners', () => {
  it('verifies real map state without allocating IDs, replacing owners or spending RNG', () => {
    const live = makeMap();
    const first = live.start(map.id, party);
    const saved = live.createSaveSnapshot()!;
    const candidate = makeMap();
    const futureId = 'map-run-' + (serial(first.runId) + 10_000);
    const speculated = candidate.prepareRestoreSnapshot({ ...saved, run: { ...saved.run, runId: futureId } });
    expect(speculated.status).toBe('prepared');
    const other = makeMap();
    expect(serial(other.start(map.id, party).runId)).toBe(serial(first.runId) + 1);
    expect(candidate.getSnapshot()).toBeNull();
    expect(live.getSnapshot()).toEqual(first);

    const whileInEncounter = live.move(first.runId, 'practice');
    expect(whileInEncounter.activeEncounter).not.toBeNull();
    const nextSaved = live.createSaveSnapshot()!;
    const failed = candidate.prepareRestoreSnapshot({
      ...nextSaved, run: { ...nextSaved.run, currentNodeId: 'does-not-exist' },
    });
    expect(failed).toMatchObject({ status: 'rejected', reason: 'invalid-run' });
    expect(live.createSaveSnapshot()).toEqual(nextSaved);
    const ready = candidate.prepareRestoreSnapshot(nextSaved);
    expect(ready.status).toBe('prepared');
    if (ready.status !== 'prepared') return;
    expect(makeMap().installPreparedRestore(ready.plan)).toMatchObject({ status: 'rejected' });
    expect(candidate.installPreparedRestore(ready.plan)).toMatchObject({ status: 'restored', runId: first.runId });
    expect(candidate.getSnapshot()).toEqual(whileInEncounter);
    expect(candidate.installPreparedRestore(ready.plan)).toMatchObject({ status: 'rejected' });
  });

  it('restores actual operation state without starting or resolving another action', () => {
    const live = new OperationRuntimeService();
    const first = live.start(operation);
    expect(first.status).toBe('inProgress');
    const saved = live.createSaveSnapshot()!;
    const candidate = new OperationRuntimeService();
    const observed = vi.fn();
    candidate.subscribe(observed);
    const futureId = 'operation-run-' + (serial(first.runId) + 10_000);
    candidate.prepareRestoreSnapshot({ ...saved, run: { ...saved.run, runId: futureId } }, operation);
    const other = new OperationRuntimeService();
    expect(serial(other.start(operation).runId)).toBe(serial(first.runId) + 1);
    expect(candidate.getSnapshot()).toBeNull();
    expect(() => candidate.prepareRestoreSnapshot({
      ...saved, run: { ...saved.run, currentLocationId: 'missing-location' },
    }, operation)).toThrow();
    expect(live.getSnapshot()).toEqual(first);
    const prepared = candidate.prepareRestoreSnapshot(saved, operation);
    expect(() => other.installPreparedRestore(prepared)).toThrow();
    expect(candidate.installPreparedRestore(prepared)).toEqual(first);
    expect(observed).not.toHaveBeenCalled();
    candidate.reset();
    expect(() => candidate.installPreparedRestore(prepared)).toThrow();
  });

  it('rejects a real active Story whose source is missing or changed before touching the live game', () => {
    const game = new GameInstance();
    try {
      game.init([structuredClone(defaultDatapack)]);
      game.inits.startNewGame('base:init:schale_office');
      game.mutations.changeResource('base:resource:credit', 15);
      const saved = game.save();
      const { global } = saved.storyPlayback;
      const run = global.playback.run!;
      expect(run).toBeTruthy();
      const state = game.state;
      const before = game.story.getCurrentStoryId();
      const missing = {
        ...global, playback: { ...global.playback, run: { ...run, source: { ...run.source, entryId: 'test:active:missing' } } },
      };
      expect(() => game.load({ ...saved, storyPlayback: { ...saved.storyPlayback, global: missing } })).toThrow('StoryCursorSourceNotFound');
      expect(() => game.load({
        ...saved, storyPlayback: { ...saved.storyPlayback, global: { ...global, documents: { [run.storyId]: 'changed' } } },
      })).toThrow('DocumentMismatch');
      expect(game.state).toBe(state);
      expect(game.story.getCurrentStoryId()).toBe(before);
      expect(game.state.resources['base:resource:credit']).toBe(15);
      const frame = game.tick();
      expect(frame.status).toBe('committed');
      if (frame.status === 'committed') expect(frame.result.frame).toBeGreaterThan(saved.playerState.totalFrames);
    } finally {
      game.dispose();
    }
  });
});
