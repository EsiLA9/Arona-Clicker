import { afterEach, expect, it, vi } from 'vitest';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { VariantTranslationService } from '../../src/arona-clicker/services/character/variant-translation-service';
import { variantTrainingContent, variantTrainingRequest } from '../../src/arona-clicker/content/gameplay-b/variant-training-content';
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

function start(currency?: string, options?: ConstructorParameters<typeof GameInstance>[0]) {
  const game = new GameInstance(options);
  games.push(game);
  if (!currency) {
    game.init([defaultDatapack]);
    return game;
  }
  const paid = { id: 'test:init:paid', name: 'Paid', description: '', defaultAreas: [],
    purchaseCost: [10, 10].map(amount => ({ resourceId: currency, amount })) };
  const definitions = defaultDatapack.resourceDefinitions ?? [];
  game.init([{ ...defaultDatapack, inits: [...defaultDatapack.inits, paid],
    resourceDefinitions: definitions.some(row => row.resourceId === currency) ? definitions
      : [...definitions, { resourceId: currency, label: currency }],
  }]);
  return game;
}

it.each([15, 19, 20])('authorizes the total once with balance %i', balance => {
  const id = 'test:init:paid', currency = 'test:resource:credit';
  const game = start(currency);
  game.mutations.changeResource(currency, balance);
  const write = vi.spyOn(game.mutations, 'applyAuthorizedPayment');
  const command = createGameCommands(game);
  const quote = command.quoteInit(id);
  if (balance < 20) {
    expect(quote).toMatchObject({ status: 'blocked', reason: 'InsufficientFunds' });
  } else {
    if (quote.status !== 'ready') throw Error(quote.reason);
    const receipt = command.purchaseInit({ accepted: quote.terms });
    expect(receipt).toMatchObject({ status: 'committed', replayed: false });
    expect(command.purchaseInit({ accepted: quote.terms })).toMatchObject({ status: 'committed', replayed: true });
    expect(command.quoteInit(id)).toMatchObject({ status: 'blocked', reason: 'AlreadyUnlocked' });
  }
  expect(game.state.resources[currency]).toBe(balance < 20 ? balance : 0);
  expect(game.state.unlockedInits.includes(id)).toBe(balance >= 20);
  expect(write).toHaveBeenCalledTimes(balance >= 20 ? 1 : 0);
});

it('does not fund global costs from stale local balances', () => {
  const game = start(Resource.Pyroxene);
  game.state.resources[Resource.Pyroxene] = 100;
  const commands = createGameCommands(game);
  expect(commands.quoteInit('test:init:paid')).toMatchObject({ status: 'blocked', reason: 'InsufficientFunds' });
  game.mutations.changeResource(Resource.Pyroxene, 20);
  const quote = commands.quoteInit('test:init:paid');
  if (quote.status !== 'ready') throw Error(quote.reason);
  expect(commands.purchaseInit({ accepted: quote.terms }).status).toBe('committed');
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
  let game: GameInstance;
  const pool = defaultDatapack.gachaPools![0];
  game = start(undefined, { gachaRandomUnit: () => {
    if (game.gachaService.countersOf(pool.id).pulls === completed) throw Error('bad rng');
    return 0.25;
  } });
  game.mutations.changeResource(pool.currency, pool.costPerPull * 3);
  const balance = () => game.initService.getResourceAmount(pool.currency);
  const before = balance();
  const counters = () => game.gachaService.countersOf(pool.id);
  const grant = vi.spyOn(game.mutations, 'acquireCharacter');
  const offer = game.gachaService.quotePull({poolId:pool.id,count:3,via:{kind:'general'}});
  if (offer.status !== 'ready') throw Error(offer.reason);
  const result = createGameCommands(game).pullGacha({accepted: offer.terms});
  if (completed === 0) expect(result).toMatchObject({ status: 'rejected', category: 'rule-fault', diagnostic: { message: 'bad rng' } });
  else expect(result).toMatchObject({ status: 'committed', result: { stop: { reason: 'CommandPreparationFailed', at: 3 } } });
  if (result.status === 'committed') expect(result.result.results).toHaveLength(completed);
  expect(balance()).toBe(before - pool.costPerPull * completed);
  expect(counters().pulls).toBe(completed);
  if (!completed) expect(counters().pity).toBe(0);
  expect(grant).toHaveBeenCalledTimes(completed);
});

it('rejects bad saves before resetting live training', () => {
  const game = start(), save = game.save();
  const reset = vi.spyOn(game['variantTrainingService'], 'reset');
  const validateCursors = game.storyService.validateCursors.bind(game.storyService);
  const phases: { proposed: unknown; live: unknown; resetCalls: number }[] = [];
  const validate = vi.spyOn(game.storyService, 'validateCursors').mockImplementation((collection, proposed) => {
    phases.push({ proposed, live: game.state, resetCalls: reset.mock.calls.length });
    // Keep real validation: distinguish the proposed-state check from the installed-world check.
    return validateCursors(collection, proposed);
  });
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
  const previousLive = game.state;
  validate.mockClear();
  phases.length = 0;
  game.load(save);
  expect(reset).toHaveBeenCalledTimes(1);
  expect(game.state.totalFrames).toBe(frame);
  expect(validate).toHaveBeenCalledTimes(2);
  expect(phases[0]?.proposed).toBe(save.playerState);
  expect(phases[0]?.live).toBe(previousLive);
  expect(phases[0]?.resetCalls).toBe(0);
  expect(phases[1]?.proposed).toBeUndefined();
  expect(phases[1]?.live).toBe(game.state);
  expect(phases[1]?.live).not.toBe(previousLive);
  expect(phases[1]?.resetCalls).toBe(1);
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
  const game = start('test:resource:credit');
  game.mutations.changeResource('test:resource:credit', 40);
  const id = 'test:init:paid';
  const command = createGameCommands(game);
  const quote = command.quoteInit(id);
  if (quote.status !== 'ready') throw Error(quote.reason);
  const confirmation = { accepted: quote.terms };
  const later = vi.fn();
  const off = game.eventBus.observe('resourceChanged', event => {
    if (event.resource !== 'test:resource:credit') return;
    off();
    expect(game.state.unlockedInits).toContain(id);
    expect(command.purchaseInit(confirmation)).toMatchObject({ status: 'rejected', reason: 'Busy' });
    throw Error('nonbusiness');
  });
  game.eventBus.observe('initUnlocked', later);
  const settled = command.purchaseInit(confirmation);
  expect(settled).toMatchObject({ status: 'committed', result: { initId: id }, notificationWarnings: [{ message: 'nonbusiness' }] });
  if (settled.status === 'committed') expect(command.lookupCommand(settled.operationId)).toMatchObject({ state: 'committed', result: settled.result });
  expect(later).toHaveBeenCalledTimes(1);
  expect(game.state.resources['test:resource:credit']).toBe(20);
});

it('does not leave a paid but ungranted pull on notification failure', () => {
  const game = start(undefined, {gachaRandomUnit: () => 0.25}), pool = defaultDatapack.gachaPools![0];
  game.mutations.changeResource(pool.currency, pool.costPerPull);
  const grant = vi.spyOn(game.mutations, 'acquireCharacter');
  const off = game.eventBus.observe('resourceChanged', () => { throw Error('observer'); });
  const offer = game.gachaService.quotePull({poolId:pool.id,count:1,via:{kind:'general'}});
  if (offer.status !== 'ready') throw Error(offer.reason);
  const result = createGameCommands(game).pullGacha({accepted: offer.terms});
  expect(result).toMatchObject({ status: 'committed', notificationWarnings: [{ message: 'observer' }] });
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

it('publishes complete inventory, stock and spending through the real shop command despite an observer fault', () => {
  const game = start();
  const commands = createGameCommands(game);
  const shopId = 'base:shop:abydos-cafe';
  const spotId = 'base:spot:abydos_cafe';
  const item = 'base:item:energy_drink';
  commands.unlockInit('base:init:abydos');
  expect(commands.startNewGame('base:init:abydos')).toBe(true);
  game.mutations.setSpotLevel(spotId, 1);
  game.mutations.setResource(Resource.Credit, 75);
  const later = vi.fn();
  game.eventBus.observe('resourceChanged', () => {
    expect(game.state.resources[Resource.Credit]).toBe(25);
    expect(game.state.inventory[item]).toBe(2);
    expect(game.shopService.availability(shopId, spotId, 'energy-drink')).toMatchObject({ stockRemaining: 1 });
    throw Error('stock UI');
  });
  game.eventBus.observe('shopPurchased', later);
  const preview = game.shopService.quote({ shopId, spotId, lines: [{ entryId: 'energy-drink', quantity: 2 }] });
  expect(preview.status).toBe('ready');
  if (preview.status !== 'ready') throw Error(preview.reason);
  const confirmation = { accepted: preview.terms };
  const result = commands.checkoutShop(confirmation);
  expect(result, JSON.stringify(result)).toMatchObject({
    status: 'committed',
    result: { lines: [{ entryId: 'energy-drink', quantity: 2 }] },
    notificationWarnings: [{ message: 'stock UI' }],
  });
  expect(commands.checkoutShop(confirmation)).toMatchObject({ status: 'committed', replayed: true });
  expect(game.state.resources[Resource.Credit]).toBe(25);
  expect(later).toHaveBeenCalledTimes(1);
});

it('prepares each formal training source once while keeping the confirmed builds and the real Spot run', () => {
  vi.spyOn(console,'debug').mockImplementation(() => {});
  const game = start();
  const commands = createGameCommands(game);
  expect(game.state.activeInit).toBe('base:init:schale_office');
  game.mutations.acquireCharacter('Hoshino','event');
  const spot = 'base:spot:variant_training', functionality = 'base:funclet:variant_training_entry';
  game.mutations.setSpotLevel(spot,1);
  const translation = new VariantTranslationService({
    content:variantTrainingContent, getState:()=>game.state, getVariant:id=>game.registry.characterVariants.get(id),
  });
  const sources = ['owned','normal','enhanced'] as const;
  const previouslyConfirmed = sources.map(source => {
    const preview = translation.preview(variantTrainingRequest(source));
    if (preview.status !== 'ready') throw Error(preview.issues[0]?.message);
    const result = translation.confirm(preview.token);
    if (result.status !== 'confirmed') throw Error(result.issues[0]?.message);
    return result.snapshot;
  });
  const preparation = vi.spyOn(VariantTranslationService.prototype as unknown as {
    prepare(request: ReturnType<typeof variantTrainingRequest>): typeof previouslyConfirmed[number];
  },'prepare');
  const run = commands.enterVariantTraining(spot,functionality);
  expect(run.currentNodeId).toBe('battle-owned');
  expect(run.activeEncounter).not.toBeNull();
  expect(preparation.mock.calls.map(([request]) => request.members[0].source))
    .toEqual(sources.map(source=>variantTrainingRequest(source).members[0].source));
  expect(game.save().mapRun?.scenario?.stages.map(stage=>stage.translation)).toEqual(previouslyConfirmed);
  expect(commands.enterVariantTraining(spot,functionality).runId).toBe(run.runId);
  expect(preparation).toHaveBeenCalledTimes(3);
});

it('keeps interactive training tokens single use and only requires re-preview when the build actually changed', () => {
  vi.spyOn(console,'debug').mockImplementation(() => {});
  const game = start();
  const commands = createGameCommands(game);
  const training = commands.variantTraining;
  game.mutations.acquireCharacter('Hoshino','event');
  game.mutations.acquireCharacter('Hoshino','event',{shards:1000});
  const unchanged = training.preview('normal');
  if (unchanged.status !== 'ready') throw Error(unchanged.issues[0]?.message);
  expect(commands.tick()).toMatchObject({status:'committed'});
  expect(training.start(unchanged.token)).toMatchObject({phase:'battle'});
  expect(() => training.start(unchanged.token)).toThrow(/missing|expired|consumed/);
  const changed = training.preview('owned');
  const star = commands.quoteStar('Hoshino');
  if (changed.status !== 'ready' || star.status !== 'ready') throw Error('Missing owned build or star quote');
  expect(commands.breakthroughStar({accepted:star.terms})).toMatchObject({status:'committed'});
  expect(() => training.start(changed.token)).toThrow(/inputs or authorization changed/);
  expect(training.getView().translation?.members).toEqual(unchanged.members);
});
