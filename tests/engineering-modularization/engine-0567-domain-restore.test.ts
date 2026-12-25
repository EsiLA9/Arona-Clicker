import { describe, expect, it } from 'vitest';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { ruinsFieldTripMap as map } from '../../src/arona-clicker/content/gameplay-b/ruins-field-trip';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { MapRunService } from '../../src/arona-clicker/services/map/map-run-service';

const party = [
  { characterId: 'shiroko', variantId: 'test-shiroko', name:'白子' },
  { characterId: 'serika', variantId: 'test-serika', name:'芹香' },
];
const makeMap = () => new MapRunService({ resolveFieldTrip: id => id === map.id ? map : null });

describe('0567 domain preflight on real owners', () => {
  it('verifies a detached field trip without replacing owners or spending hand RNG', () => {
    const live = makeMap();
    const first = live.prepareFieldTripStart(map.id,party);
    expect(first.preflight()).toBe(true);
    first.install();
    const saved = live.createFieldTripSave()!;
    const candidate = makeMap();
    const futureId='map-run-'+globalThis.crypto.randomUUID();
    // Start/restore plans are provisional and do not mutate the owner.
    const other = makeMap();
    expect(other.prepareFieldTripStart(map.id,party).result.runId).not.toBe(first.result.runId);
    expect(candidate.getFieldTrip()).toBeNull();
    expect(live.getFieldTrip()).toEqual(first.result);

    const advanced=live.prepareFieldTripAdvance(first.result.runId,first.result.revision,futureId);
    expect(advanced.preflight()).toBe(true);
    advanced.install();
    const nextSaved=live.createFieldTripSave()!;
    expect(()=>candidate.prepareFieldTripRestore({
      ...nextSaved,run:{...nextSaved.run,sceneId:'does-not-exist'},
    })).toThrow();
    expect(candidate.getFieldTrip()).toBeNull();
    expect(live.createFieldTripSave()).toEqual(nextSaved);

    const prepared=candidate.prepareFieldTripRestore(nextSaved);
    expect(prepared.preflight()).toBe(true);
    expect(candidate.getFieldTrip()).toBeNull();
    prepared.install();
    expect(candidate.getFieldTrip()).toEqual(advanced.result);
    expect(candidate.createFieldTripSave()).toEqual(nextSaved);
    expect(prepared.preflight()).toBe(false);
    const stale=makeMap();
    const stalePlan=stale.prepareFieldTripRestore(saved);
    stale.dispose();
    expect(stalePlan.preflight()).toBe(false);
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
