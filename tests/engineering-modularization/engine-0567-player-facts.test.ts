import { describe, expect, it } from 'vitest';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import {
  captureCurrentWorldFacts, captureGlobalFacts, captureParkedWorldFacts, globalPlayerFacts, worldPlayerFacts,
} from '../../src/arona-clicker/runtime/player-checkpoint-facts';

const OFFICE = 'base:init:schale_office';
const MILLENNIUM = 'base:init:millennium';
const CREDIT = 'base:resource:credit';
const PYROXENE = 'base:resource:pyroxene';

describe('0567 product fact ownership', () => {
  it('partitions actual global and world facts without touching the runtime', () => {
    const game = new GameInstance();
    try {
      game.init([structuredClone(defaultDatapack)]);
      game.inits.startNewGame(OFFICE);
      game.mutations.changeResource(PYROXENE, 50);
      game.mutations.changeResource(CREDIT, 17);
      const globalSpot = [...game.registry.spots.values()].find(spot => spot.global)!;
      game.mutations.setSpotLevel(globalSpot.id, 1);
      const activeStory = game.story.getCurrentStoryId();
      const state = game.state;
      const global = captureGlobalFacts(state, game.registry, 37);
      const world = captureCurrentWorldFacts(state, game.registry, {
        passiveCooldowns: { entries: {}, pools: {}, edges: [] }, studentBlocks: {},
      });
      expect(global.resources).toEqual({ [PYROXENE]: 50 });
      expect(global.gachaSeed).toBe(37);
      expect(world.resources).toEqual({ [CREDIT]: 17 });
      expect(global.spotLevels[globalSpot.id]).toBe(1);
      expect(world.spotLevels[globalSpot.id]).toBeUndefined();
      expect(world.spotLevels['base:spot:credit_printer']).toBe(1);
      expect(global.spotLevels['base:spot:credit_printer']).toBeUndefined();
      expect(global.characters.roster).toBeDefined();
      expect(world.characters.roster).toBeUndefined();
      expect(global.characters.chatRead).toBeUndefined();
      expect(world.characters.chatRead).toBeDefined();
      expect(globalPlayerFacts(global)).toMatchObject({ globalResources: { [PYROXENE]: 50 }, gachaSeed: 37 });
      expect(worldPlayerFacts(world)).toMatchObject({ resources: { [CREDIT]: 17 }, currentAreaId: state.currentAreaId });
      expect(game.state).toBe(state);
      expect(game.story.getCurrentStoryId()).toBe(activeStory);
      game.mutations.changeResource(CREDIT, 2);
      expect(world.resources[CREDIT]).toBe(17);
    } finally {
      game.dispose();
    }
  });

  it('reports the real parked snapshot without collecting live-world fields', () => {
    const game = new GameInstance();
    try {
      game.init([structuredClone(defaultDatapack)]);
      game.inits.startNewGame(OFFICE);
      const officeArea = game.state.currentAreaId;
      game.mutations.changeResource(CREDIT, 8);
      expect(game.inits.resumeInit(MILLENNIUM)).toBe(true);
      const parked = game.state.initSnapshots?.[OFFICE];
      expect(parked).toBeTruthy();
      if (!parked) return;
      game.mutations.changeResource(CREDIT, 23);
      const world = captureParkedWorldFacts(parked, game.registry, {
        passiveCooldowns: { entries: {}, pools: {}, edges: [] }, studentBlocks: {},
      });
      expect(world.resources).toEqual({ [CREDIT]: 8 });
      expect(world.currentAreaId).toBe(officeArea);
      const materialized = worldPlayerFacts(world);
      materialized.resources[CREDIT] = 99;
      expect(parked.resources[CREDIT]).toBe(8);
      expect(game.state.resources[CREDIT]).not.toBe(99);
    } finally {
      game.dispose();
    }
  });
});
