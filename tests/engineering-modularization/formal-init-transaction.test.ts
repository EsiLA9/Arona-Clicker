import { afterEach, expect, it, vi } from 'vitest';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { readFile } from 'node:fs/promises';
import { createAppRuntimeWithLibrary, DEFAULT_INIT_ID } from '../../src/app/runtime-bootstrap';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { StoryService } from '../../src/arona-clicker/services/story/story-service';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { loadAreaMapDemoPack } from '../../src/ui/development/area-map-demo-pack';

const init = 'area-map-demo:init:demo', area = 'area-map-demo:area:a';
const entry = 'area-map-demo:activestory:arrival', intro = 'area-map-demo:activestory:world-intro';
const introDoc = 'area-map-demo:story:world-intro';
const permit = 'area-map-demo:resource:permit', credit = 'base:resource:credit';
const opened: ReturnType<typeof createAppRuntimeWithLibrary>[] = [];
afterEach(() => { for (const row of opened.splice(0)) row.game.dispose(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function makeSetup() {
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  const factory = new IDBFactory();
  vi.stubGlobal('IDBKeyRange', IDBKeyRange);
  vi.stubGlobal('BroadcastChannel', undefined);
  const startup = async (register = false) => {
    const app = createAppRuntimeWithLibrary();
    opened.push(app);
    const store = IndexedDbPackSnapshotStore.openGameLibrary('review-init-transition', factory as unknown as globalThis.IDBFactory);
    await app.library.restore(store);
    if (register) {
      const parsed = await loadAreaMapDemoPack();
      const id = 'area-map-demo@1.0.0';
      const datapack = { ...parsed.datapack,
        resourceDefinitions: [...(parsed.datapack.resourceDefinitions ?? []),
          { resourceId: 'area-map-demo:resource:mall_guide', label: 'Guide', showWhen: 'hasAmount' as const }],
      };
      const next = datapack.inits.find(row => row.id === init)!;
      next.startStoryId = intro;
      next.enterEffects = [{ first: true, effects: [
        { op: 'addResource', target: permit, value: 8 }, { op: 'triggerStory', target: entry, value: 0 },
      ] }];
      datapack.stories.push({ id: introDoc, name: 'World intro', startContext: { type: 'area', areaId: area },
        stages: { first: { advance: 'input' } }, nodes: [{ type: 'talklet', id: 'first', stageId: 'first',
          content: { kind: 'narration', text: '成功步入新世界' } }] });
      datapack.activeStories.push({ ...datapack.activeStories.find(row => row.id === entry)!, id: intro, storyId: introDoc });
      expect(app.library.importFixed({ ...parsed, datapack, id, packRecordId: id, sourceKind: 'zip', importedAt: 100 }).kind).toBe('added');
      await app.library.persist();
    }
    app.game.attachAdoptionStorage(store, async path =>
      'data:image/' + (path.endsWith('.png') ? 'png' : 'svg+xml') + ';base64,' + (await readFile('.' + path)).toString('base64'));
    return { ...app, store };
  };
  return startup;
}

it('keeps the authorized old world, cursor and resources on rejected staged Init, then publishes B once with ordered launch ownership', async () => {
  const startup = makeSetup();
  const live = await startup(true);
  await live.game.bootAdoptedSession();
  const selection = live.library.configuration();
  const chosen = { ...selection, enabledIds: [...new Set([...selection.enabledIds, 'area-map-demo@1.0.0'])] };
  const applied = await live.game.applyWorkspaceConfiguration(chosen, true, undefined, 'saved');
  expect(applied, applied.message).toMatchObject({ ok: true });
  const commands = createGameCommands(live.game);
  expect(commands.enterInit(DEFAULT_INIT_ID)).toBe(true);
  await Promise.resolve();
  live.game.mutations.changeResource(credit, 13);
  const previous = structuredClone(live.game.state);
  const contentScope = live.game.getAppliedContent()!;
  const disk = live.store.openAdoption<import('../../src/arona-clicker/contracts/runtime/save-checkpoint').SaveCheckpoint>();
  const storedBefore = await disk.read();
  const previousOwner = live.game.instanceId, previousRegistry = live.game.registry, previousInit = live.game.inits;
  const priorStory = live.game.story.getPlaybackView(null);
  const notices: unknown[] = [];
  live.game.eventBus.observe('initEntered', event => {
    notices.push({ id: event.initId, current: live.game.state.activeInit,
      credit: live.game.state.resources[permit],
      requests: live.game.state.storyEffectStarts?.map(row => row.entryId) });
  });
  const original = StoryService.prototype.prepareEffectStart;
  const fault = vi.spyOn(StoryService.prototype, 'prepareEffectStart');
  let stoppedAfterWrite = false;
  fault.mockImplementation(function (this: StoryService, effect) {
    if (effect.target === entry) {
      stoppedAfterWrite = true;
      expect(live.game.state.activeInit).toBe(DEFAULT_INIT_ID);
      throw new Error('necessary second-world rule failed');
    }
    return original.call(this, effect);
  });
  expect(commands.enterInit(init)).toBe(false);
  expect(stoppedAfterWrite, JSON.stringify(live.game.getDevLogs().slice(0,8))).toBe(true);
  expect(live.game.state).toEqual(previous);
  expect(live.game.instanceId).toBe(previousOwner);
  expect(live.game.registry).toBe(previousRegistry);
  expect(live.game.story.getPlaybackView(null)).toEqual(priorStory);
  expect(notices).toEqual([]);
  expect(live.game.tick()).toMatchObject({ status: 'committed' });
  const parkedCredit = live.game.state.resources[credit];
  fault.mockRestore();

  expect(commands.enterInit(init)).toBe(true);
  expect(live.game.instanceId).not.toBe(previousOwner);
  expect(live.game.getAppliedContent()).toMatchObject({ adoptionId: contentScope.adoptionId, contentRevision: contentScope.contentRevision });
  expect(JSON.parse(live.game.getAppliedContent()!.reportId!)[0]).toBe(JSON.parse(contentScope.reportId!)[0]);
  expect(await disk.read()).toEqual(storedBefore);
  expect(live.game.state.activeInit).toBe(init);
  expect(live.game.state.currentAreaId).toBe(area);
  expect(live.game.state.initSnapshots?.[DEFAULT_INIT_ID]?.resources[credit]).toBe(parkedCredit);
  expect(notices).toEqual([{ id: init, current: init, credit: 8, requests: [intro, entry] }]);
  expect(() => previousInit.enterInit(DEFAULT_INIT_ID)).toThrow('GameWriteOwnerRevoked');
  await vi.waitFor(() => expect(live.game.story.getCurrentStoryView()?.storyId).toBe(intro));
  expect(live.game.state.storyEffectStarts?.map(row => row.entryId)).toEqual([entry]);
  await live.game.persistProgress();
  live.game.dispose();

  const cold = await startup();
  const reentered = vi.fn();
  cold.game.eventBus.observe('initEntered', reentered);
  expect(await cold.game.bootAdoptedSession()).toBe('restored');
  cold.game.startColdDriver();
  expect(reentered).not.toHaveBeenCalled();
  expect(cold.game.state.activeInit).toBe(init);
  expect(cold.game.state.resources[permit]).toBe(8);
  expect(cold.game.state.storyEffectStarts?.map(row => row.entryId)).toEqual([entry]);
  expect(cold.game.story.getCurrentStoryView()?.storyId).toBe(intro);
  const worldB = cold.game.state.worldProgressId;
  const introHistory = cold.game.story.getCurrentStoryView()?.historyId;
  const coldCommands = createGameCommands(cold.game);
  expect(await coldCommands.enterInit(DEFAULT_INIT_ID)).toBe(true);
  expect(cold.game.state.resources[credit]).toBe(parkedCredit);
  expect(await coldCommands.enterInit(init)).toBe(true);
  expect(cold.game.state.worldProgressId).toBe(worldB);
  expect(cold.game.state.resources[permit]).toBe(8);
  expect(cold.game.story.getCurrentStoryView()?.historyId).toBe(introHistory);
  expect(cold.game.state.storyEffectStarts?.map(row => row.entryId)).toEqual([entry]);
}, 30_000);


it('a standalone Init requiring a durable start is refused before retiring the old world', async () => {
  const { GameInstance } = await import('../../src/arona-clicker/runtime/runtime-game-instance');
  const { defaultDatapack } = await import('../../src/arona-clicker/content/default-datapack');
  const demo = (await loadAreaMapDemoPack()).datapack;
  demo.inits[0]!.enterEffects = [{ effects: [
    { op: 'addResource', target: permit, value: 8 }, { op: 'triggerStory', target: entry, value: 0 },
  ] }];
  const game = new GameInstance();
  try {
    game.init([defaultDatapack, demo], { enterDefaultInit: false });
    const commands = createGameCommands(game);
    expect(commands.startNewGame(DEFAULT_INIT_ID)).toBe(true);
    game.mutations.changeResource(credit, 13);
    const prior = structuredClone(game.state);
    const arrival = vi.fn();
    game.eventBus.observe('initEntered', arrival);
    expect(commands.enterInit(init)).toBe(false);
    expect(commands.startNewGame(init)).toBe(false);
    expect(game.state).toEqual(prior);
    expect(arrival).not.toHaveBeenCalled();
    expect(game.tick()).toMatchObject({ status: 'committed' });
  } finally { game.dispose(); }
});

it('previews a particular parked run without writing and retires that run exactly once after confirmation', async () => {
  const startup = makeSetup();
  const live = await startup();
  await live.game.bootAdoptedSession();
  const commands = createGameCommands(live.game);
  const a = DEFAULT_INIT_ID, b = 'base:init:millennium';
  expect(commands.enterInit(a)).toBe(true);
  live.game.mutations.changeResource(credit, 17);
  const originalA = live.game.state.worldProgressId;
  expect(commands.enterInit(b)).toBe(true);
  const originalB = live.game.state.worldProgressId;
  const original = structuredClone(live.game.state);
  const disk = live.store.openAdoption<import('../../src/arona-clicker/contracts/runtime/save-checkpoint').SaveCheckpoint>();
  const before = await disk.read();
  const cancelled = commands.previewRetireInitRun(a);
  expect(cancelled).toMatchObject({ status: 'ready', owner: { worldProgressId: originalA }, location: 'parked' });
  expect(live.game.state).toEqual(original);
  expect(await disk.read()).toEqual(before);
  expect(live.game.tick()).toMatchObject({ status: 'committed' });
  expect(commands.confirmRetireInitRun(cancelled)).toMatchObject({ status: 'rejected', reason: 'stale-preview' });
  const confirmed = commands.previewRetireInitRun(a);
  expect(commands.confirmRetireInitRun(confirmed)).toMatchObject({ status: 'retired', owner: { worldProgressId: originalA } });
  expect(commands.confirmRetireInitRun(confirmed)).toMatchObject({ status: 'rejected', reason: 'stale-preview' });
  expect(live.game.state.worldProgressId).toBe(originalB);
  expect(live.game.state.globalResources).toEqual(original.globalResources);
  expect(live.game.state.initSnapshots?.[a]).toBeUndefined();
  expect(commands.parkInit()).toBe(true);
  expect(live.game.state.activeInit).toBe('');
  expect(live.game.state.initSnapshots?.[b]?.worldProgressId).toBe(originalB);
  expect(commands.enterInit(a)).toBe(true);
  expect(live.game.state.worldProgressId).not.toBe(originalA);
}, 30_000);
