import { progressOwner } from '../../src/arona-clicker/state/progress-owner';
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
      expect(game.inits.enterInit(MILLENNIUM)).toBe(true);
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

it('0606 gives an active run one owner, not a second writable parked image', () => {
  const a = new GameInstance(), b = new GameInstance();
  try {
    for (const game of [a, b]) {
      game.init([structuredClone(defaultDatapack)]);
      expect(game.inits.startNewGame(OFFICE)).toBe(true);
    }
    expect(a.state.progressId).not.toBe(b.state.progressId);
    const idA = a.state.worldProgressId!, idBFile = b.state.worldProgressId!;
    const ownerA = { scope: 'InitRun', progressId: a.state.progressId, initId: OFFICE, worldProgressId: idA };
    expect(progressOwner(a.state, 'Global')).toEqual({ scope: 'Global', progressId: a.state.progressId });
    expect(progressOwner(a.state, 'Init', OFFICE)).toEqual({ scope: 'Init', progressId: a.state.progressId, initId: OFFICE });
    expect(progressOwner(a.state, 'InitRun')).toEqual(ownerA);
    expect(progressOwner(b.state, 'InitRun')).not.toEqual(ownerA);
    a.mutations.changeResource(CREDIT, 37);
    expect(a.inits.enterInit(MILLENNIUM)).toBe(true);
    const idB = a.state.worldProgressId!;
    expect(progressOwner(a.state, 'InitRun', OFFICE)).toEqual(ownerA);
    expect(a.state.initSnapshots?.[OFFICE]?.worldProgressId).toBe(idA);
    expect(idB).not.toBe(idA);
    expect(a.inits.enterInit(OFFICE)).toBe(true);
    expect(a.state.worldProgressId).toBe(idA);
    expect(a.state.initSnapshots?.[OFFICE]).toBeUndefined();
    expect(a.state.initSnapshots?.[MILLENNIUM]?.worldProgressId).toBe(idB);
    expect(a.state.resources[CREDIT]).toBe(37);
    expect(b.state.worldProgressId).toBe(idBFile);
    expect(b.state.resources[CREDIT] ?? 0).toBe(0);
  } finally { a.dispose(); b.dispose(); }
});

it('1125 parks discoveries with their InitRun and retires only the selected discoveries',async()=>{
  const game=new GameInstance();
  try{
    const pack=structuredClone(defaultDatapack);
    const a=pack.areaMaps!.find(m=>m.initId===OFFICE)!;
    const b=pack.areaMaps!.find(m=>m.initId===MILLENNIUM)!;
    const atlas=pack.areaMaps!.find(m=>m.type==='atlas'&&m.atlasRoot)!;
    const prepare=(map:typeof a)=>{
      const n=map.nodes[0];
      n.reveal={...n.reveal,utility:{mode:'explicit'}};
      return {entityKind:'areaMapNode' as const,mapId:map.id,nodeId:n.id,target:'utility' as const};
    };
    const ka=prepare(a),kb=prepare(b),kg=prepare(atlas);
    game.init([pack]);expect(game.inits.startNewGame(OFFICE)).toBe(true);
    expect(game.mutations.grantInformationTarget(ka)).toBe(true);
    expect(game.mutations.grantInformationTarget(kg)).toBe(true);
    expect(game.mutations.grantInformationTarget(kb)).toBe(false);
    expect(game.inits.enterInit(MILLENNIUM)).toBe(true);
    expect(game.mutations.grantInformationTarget(kb)).toBe(true);
    expect(game.state.initInformationRevealProgress?.revealed).toContainEqual(kb);
    expect(game.state.initSnapshots?.[OFFICE]?.initInformationRevealProgress?.revealed).toContainEqual(ka);
    expect(game.state.informationRevealProgress?.revealed).toContainEqual(kg);
    const snapshot=game.state.initSnapshots![OFFICE];
    const facts=captureParkedWorldFacts(snapshot,game.registry,{passiveCooldowns:{entries:{},pools:{},edges:[]},studentBlocks:{}});
    expect(worldPlayerFacts(facts).initInformationRevealProgress?.revealed).toContainEqual(ka);
    expect(game.inits.enterInit(OFFICE)).toBe(true);
    expect(game.state.initInformationRevealProgress?.revealed).toContainEqual(ka);
    expect(await game.inits.confirmRetireInitRun(game.inits.previewRetireInitRun(OFFICE))).toMatchObject({status:'retired'});
    expect(game.inits.enterInit(OFFICE)).toBe(true);
    expect(game.state.initInformationRevealProgress?.revealed).not.toContainEqual(ka);
    expect(game.state.initSnapshots?.[MILLENNIUM]?.initInformationRevealProgress?.revealed).toContainEqual(kb);
    expect(game.state.informationRevealProgress?.revealed).toContainEqual(kg);
  }finally{game.dispose();}
});