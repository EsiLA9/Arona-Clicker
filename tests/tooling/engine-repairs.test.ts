import { afterEach, expect, it, vi } from 'vitest';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { Resource } from '../../src/arona-clicker/types/ids';
import { Registry } from '../../src/data-services/registry/registry';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { discoverDevelopmentDatapacks } from '../../src/ui/development/development-datapack-loader';

const games: Array<{ dispose(): void }> = [];
afterEach(() => {
  vi.restoreAllMocks();
  for (const game of games.splice(0)) game.dispose();
});

function start(currency?: string) {
  const game = new GameInstance();
  games.push(game);
  if (!currency) {
    game.init([defaultDatapack]);
    return game;
  }
  const paid = { id: 'test:init:paid', name: 'Paid', description: '', defaultAreas: [],
    purchaseCost: [10, 10].map(amount => ({ resourceId: currency, amount })) };
  game.init([{ ...defaultDatapack, inits: [...defaultDatapack.inits, paid] }]);
  return game;
}

it.each([15, 19, 20])('authorizes the total once with balance %i', balance => {
  const id = 'test:init:paid', currency = 'test:credit';
  const game = start(currency);
  game.mutations.changeResource(currency, balance);
  const write = vi.spyOn(game.mutations, 'changeResource');
  for (let i = 0; i < 2; i++) expect(game.initService.purchaseInit(id).success).toBe(balance >= 20);
  expect(game.state.resources[currency]).toBe(balance < 20 ? balance : 0);
  expect(game.state.unlockedInits.includes(id)).toBe(balance >= 20);
  expect(write).toHaveBeenCalledTimes(balance >= 20 ? 1 : 0);
});

it('does not fund global costs from stale local balances', () => {
  const game = start(Resource.Pyroxene);
  game.state.resources[Resource.Pyroxene] = 100;
  expect(game.initService.purchaseInit('test:init:paid').success).toBe(false);
  game.mutations.changeResource(Resource.Pyroxene, 20);
  expect(game.initService.purchaseInit('test:init:paid').success).toBe(true);
  expect(game.state.globalResources?.[Resource.Pyroxene]).toBe(0);
});

it('keeps one Area position across replacement and reparenting', () => {
  const registry = new Registry();
  registry.load(defaultDatapack);
  const area = defaultDatapack.areas[0];
  const ids = registry.areasOfInit(area.initId);
  for (const modName of ['one', 'two', 'three']) registry.load({ ...defaultDatapack, modName });
  expect(registry.areasOfInit(area.initId)).toEqual(ids);
  expect(registry.areaOwnerOf(area.id)).toBe('three');
  const other = defaultDatapack.inits.find(row => row.id !== area.initId)?.id ?? 'test:init:other';
  registry.load({ ...defaultDatapack, modName: 'last', areas: [{ ...area, initId: other }] });
  expect(registry.areasOfInit(area.initId)).not.toContain(area.id);
  expect(registry.areasOfInit(other).filter(id => id === area.id)).toHaveLength(1);
});

it.each([0, 2])('keeps only %i complete draws when random fails', completed => {
  const game = start(), pool = defaultDatapack.gachaPools![0];
  game.mutations.changeResource(pool.currency, pool.costPerPull * 3);
  const balance = () => game.initService.getResourceAmount(pool.currency);
  const before = balance();
  const counters = () => game.gachaService.countersOf(pool.id);
  const grant = vi.spyOn(game.mutations, 'acquireCharacter');
  game.gachaService.setRng(() => {
    if (counters().pulls === completed) throw Error('bad rng');
    return 0.25;
  });
  expect(() => game.gachaService.roll(pool.id, 3)).toThrow('bad rng');
  expect(balance()).toBe(before - pool.costPerPull * completed);
  expect(counters().pulls).toBe(completed);
  if (!completed) expect(counters().pity).toBe(0);
  expect(grant).toHaveBeenCalledTimes(completed);
});

it('rejects bad saves before resetting live training', () => {
  const game = start(), save = game.save();
  const reset = vi.spyOn(game['variantTrainingService'], 'reset');
  const validate = vi.spyOn(game.storyService, 'validateCursors');
  expect(() => game.load({ ...save, version: 'unsupported' })).toThrow();
  expect(() => game.load({ ...save, storyPlayback: { ...save.storyPlayback!, pendingStarts: null } } as unknown as typeof save)).toThrow();
  const current = game.state;
  expect(() => game.load({ ...save, playerState: { ...save.playerState, activeInit: 'test:init:missing' } })).toThrow('MissingSaveInit');
  expect(() => game.load({ ...save, playerState: { ...save.playerState, currentAreaId: 'test:area:missing' } })).toThrow('MissingSaveArea');
  expect(game.state).toBe(current);
  expect(reset).not.toHaveBeenCalled();
  const frame = game.state.totalFrames;
  game.tick();
  expect(game.state.totalFrames).toBeGreaterThan(frame);
  validate.mockClear();
  game.load(save);
  expect(reset).toHaveBeenCalledTimes(1);
  expect(game.state.totalFrames).toBe(frame);
  expect(validate).toHaveBeenCalledTimes(2);
});

it('keeps failed sources, updates good ones and removes confirmed absences', async () => {
  const { game, library } = createAppRuntimeWithLibrary();
  games.push(game);
  let snapshot: import('../../src/data-services/datapack/pack-manager').PackManagerSnapshot | null = null;
  const store = {
    load: async () => snapshot,
    save: async (value: NonNullable<typeof snapshot>) => { snapshot = structuredClone(value); },
    clear: async () => { snapshot = null; },
  };
  await library.restore(store);
  const scan = (broken: boolean) => {
    const files: Record<string, string> = {};
    for (const modName of ['alpha', 'beta']) {
      const dir = '../../../datapack-dev/' + modName + '@1@finished/';
      files[dir+'datapack.json'] = JSON.stringify({ formatVersion: 2, definitions: ['data.json'], modName, name: broken && modName === 'beta' ? 'Updated' : modName, version: '1', dependencies: [] });
      files[dir+'data.json'] = broken && modName === 'alpha' ? '{' : JSON.stringify({ name: broken && modName === 'beta' ? 'Updated' : modName, version: '1', spots: [], items: [], stories: [] });
    }
    return discoverDevelopmentDatapacks(files, async value => new TextEncoder().encode(value));
  };
  const first = await scan(false);
  expect(first.packs).toHaveLength(2);
  library.reconcileDevelopmentPacks(first.packs, first);
  const enabled = library.configuration().enabledIds;
  await game.applyWorkspaceConfiguration(library.configuration(), true);
  const pinned = library.getLastApplied();
  expect(pinned?.packs.some(pack => pack.sourcePath === 'alpha@1@finished/')).toBe(true);
  const next = await scan(true);
  expect(next.issues.map(issue => issue.sourcePath)).toEqual(['alpha@1@finished/']);
  library.reconcileDevelopmentPacks(next.packs, next);
  const count = () => library.listPacks().filter(p => p.sourcePath).length;
  expect(count()).toBe(2);
  expect(library.configuration().enabledIds).toEqual(enabled);
  await library.persist();
  const restarted = createAppRuntimeWithLibrary();
  games.push(restarted.game);
  await restarted.library.restore(store);
  const restored = restarted.library.listPacks().filter(p => p.sourcePath);
  expect(restored).toHaveLength(2);
  expect(restarted.library.getLastApplied()).toEqual(pinned);
  expect(restored.find(p => p.manifest.modName === 'beta')?.manifest.name).toBe('Updated');
  expect(restarted.library.configuration().enabledIds).toEqual(enabled);
  library.reconcileDevelopmentPacks([], { complete: false, issues: [] });
  expect(count()).toBe(2);
  library.reconcileDevelopmentPacks([]);
  expect(count()).toBe(0);
});

it('releases only the disposed runtime subscription on a borrowed library', () => {
  const a = createAppRuntimeWithLibrary();
  const old = vi.spyOn(a.configuration, 'synchronize');
  const outside = vi.fn(), off = a.library.subscribe(outside);
  a.game.dispose();
  a.game.dispose();
  const b = createAppRuntimeWithLibrary({ packageLibrary: a.library });
  games.push(b.game);
  const current = vi.spyOn(b.configuration, 'synchronize');
  old.mockClear();
  outside.mockClear();
  a.library.reconcileDevelopmentPacks([]);
  expect(old).not.toHaveBeenCalled();
  expect(current).toHaveBeenCalledTimes(1);
  expect(outside).toHaveBeenCalledTimes(1);
  off();
});

it('publishes the unlocked state before a listener can repeat the purchase', () => {
  const game = start('test:credit');
  game.mutations.changeResource('test:credit', 40);
  const id = 'test:init:paid';
  const off = game.eventBus.on('resourceChanged', event => {
    if (event.resource !== 'test:credit') return;
    off();
    expect(game.state.unlockedInits).toContain(id);
    game.initService.purchaseInit(id);
  });
  game.initService.purchaseInit(id);
  expect(game.state.resources['test:credit']).toBe(20);
});

it('does not leave a paid but ungranted pull on notification failure', () => {
  const game = start(), pool = defaultDatapack.gachaPools![0];
  game.mutations.changeResource(pool.currency, pool.costPerPull);
  game.gachaService.setRng(() => 0.25);
  const grant = vi.spyOn(game.mutations, 'acquireCharacter');
  const off = game.eventBus.on('resourceChanged', () => { throw Error('observer'); });
  expect(() => game.gachaService.roll(pool.id, 1)).toThrow('observer');
  off();
  expect(game.gachaService.countersOf(pool.id).pulls).toBe(1);
  expect(grant).toHaveBeenCalledTimes(1);
  expect(game.state.roster?.[grant.mock.calls[0][0]]).toBeDefined();
});

it('disposes an interrupted configuration binding without losing borrowed listeners', () => {
  const owner = createAppRuntimeWithLibrary();
  games.push(owner.game);
  const notify = vi.fn();
  const off = owner.library.subscribe(notify);
  vi.spyOn(owner.library, 'subscribe').mockImplementationOnce(() => { throw Error('assembly'); });
  expect(() => createAppRuntimeWithLibrary({ packageLibrary: owner.library })).toThrow('assembly');
  owner.library.reconcileDevelopmentPacks([]);
  expect(notify).toHaveBeenCalledTimes(1);
  off();
});
