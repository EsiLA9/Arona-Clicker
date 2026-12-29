import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { StoryEffectQueue } from '../../src/arona-clicker/services/story/story-effect-queue';
import { afterEach, expect, it, vi } from 'vitest';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { readFile } from 'node:fs/promises';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import type { SaveBasis, SaveCheckpoint } from '../../src/arona-clicker/contracts/runtime/save-checkpoint';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { loadAreaMapDemoPack } from '../../src/ui/development/area-map-demo-pack';

const init = 'area-map-demo:init:demo', area = 'area-map-demo:area:b';
const entry = 'area-map-demo:activestory:arrival', story = 'area-map-demo:story:arrival', map = 'area-map-demo:area-map:b';
const basis = { ruleVersion: 'fixture', effectiveDigest: 'fixture', assetDigest: 'fixture', materialDigest: 'fixture' } satisfies SaveBasis;
const clock = { mode: 'paused', offlineEligible: false, savedAt: 100 } as const;
const binding = () => null;
const games: Array<{ dispose(): void }> = [];
afterEach(() => {
  for (const game of games.splice(0)) game.dispose();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function standalone(pack?: Awaited<ReturnType<typeof loadAreaMapDemoPack>>['datapack'], enterDefaultInit = true) {
  const game = new GameInstance();
  games.push(game);
  game.init([pack ?? (await loadAreaMapDemoPack()).datapack], { enterDefaultInit });
  if (enterDefaultInit) game.inits.unlockInit(init);
  return game;
}

function capture(game: GameInstance): SaveCheckpoint {
  const saved = game.captureCurrentCheckpoint(basis, clock, binding);
  if (saved.status !== 'captured') throw new Error(JSON.stringify(saved));
  return saved.checkpoint;
}

function restore(game: GameInstance, checkpoint: SaveCheckpoint) {
  const staged = game.prepareCurrentRestore(checkpoint, basis, { kind: 'startup', sampledNow: 100 }, binding);
  if (staged.status !== 'ready') throw new Error(JSON.stringify(staged));
  game.installCurrentRestore(staged.plan);
}

it('keeps the exact request after a required start rule fails, then retries it without another arrival', async () => {
  const game = await standalone();
  const failed = game.eventBus.on('storyTriggered', () => { throw new Error('start rule failed'); });
  const observed = vi.fn();
  game.eventBus.observe('storyTriggered', observed);
  expect(game.travelToArea(area)).toMatchObject({ status: 'committed' });
  const request = game.state.storyEffectStarts![0]!;
  await Promise.resolve();
  expect(game.state.storyEffectStarts).toEqual([{ ...request, retryPolicy: 'explicit-only' }]);
  expect(game.state.currentAreaId).toBe(area);
  expect(observed).not.toHaveBeenCalled();
  expect(game.storyService.getEffectStartDiagnostics()).toMatchObject([{ requestId: request.requestId, state: 'retry', detail: 'start rule failed' }]);
  expect(game.storyService.getSendState(null)).toMatchObject({ mode: 'idle', pendingStart: true });
  failed();
  const started = game.storyService.clickSend(null);
  expect(started).toMatchObject({ type: 'idle', started: true });
  expect(observed).toHaveBeenCalledTimes(1);
  expect(game.state.storyEffectStarts).toEqual([]);
  expect(game.storyService.saveCursors().global.playback.run?.source.historyId).toBe(request.requestId);
  expect(game.state.collectedAreaMapIds).toContain(map);
});

it('cold v4 queues survive a foreign winner or changed definition, then resume the verified source; cosmetic change is allowed', async () => {
  const game = await standalone();
  expect(game.travelToArea(area)).toMatchObject({ status: 'committed' });
  const original = game.state.storyEffectStarts![0]!;
  const queued = capture(game);
  game.dispose();

  const foreignPack = (await loadAreaMapDemoPack()).datapack;
  const alteredWinner = await standalone({ ...foreignPack, modName: 'fixture-foreign-origin' }, false);
  restore(alteredWinner, queued);
  alteredWinner.resumeAfterAuthoring(false);
  await Promise.resolve();
  expect(alteredWinner.state.storyEffectStarts).toEqual([original]);
  expect(alteredWinner.storyService.getEffectStartDiagnostics()).toMatchObject([{ state: 'held-source' }]);
  expect(alteredWinner.storyService.getCurrentStoryId()).toBeNull();

  const modifiedPack = (await loadAreaMapDemoPack()).datapack;
  const sourceDoc = modifiedPack.stories.find(row => row.id === story)!;
  const altered = { ...sourceDoc, nodes: sourceDoc.nodes.map(node => node.type === 'talklet'
    ? { ...node, requiresFlag: 'different-authored-operation' } : node) };
  const alteredDefinition = await standalone({ ...modifiedPack, stories: [altered] }, false);
  restore(alteredDefinition, capture(alteredWinner));
  alteredDefinition.resumeAfterAuthoring(false);
  await Promise.resolve();
  expect(alteredDefinition.state.storyEffectStarts).toEqual([original]);
  expect(alteredDefinition.storyService.getEffectStartDiagnostics()).toMatchObject([{ state: 'held-source' }]);

  const cosmeticPack = (await loadAreaMapDemoPack()).datapack;
  const cosmetic = await standalone({ ...cosmeticPack, stories: cosmeticPack.stories.map(row =>
    row.id === story ? { ...row, name: '整理目录：广场前记', publicDescription: '不影响判定' } : row) }, false);
  restore(cosmetic, capture(alteredDefinition));
  const observed = vi.fn();
  cosmetic.eventBus.observe('storyTriggered', observed);
  cosmetic.resumeAfterAuthoring(false);
  await Promise.resolve();
  expect(observed).toHaveBeenCalledTimes(1);
  expect(cosmetic.state.storyEffectStarts).toEqual([]);
  expect(cosmetic.storyService.saveCursors().global.playback.run?.source.historyId).toBe(original.requestId);
});

it('product boot from independent IDB connections restores a pending arrival and does not reacquire its map after another cold boot', async () => {
  const factory = new IDBFactory();
  vi.stubGlobal('IDBKeyRange', IDBKeyRange);
  vi.stubGlobal('BroadcastChannel', undefined);
  const startup = async (register = false) => {
    const app = createAppRuntimeWithLibrary();
    games.push(app.game);
    const store = IndexedDbPackSnapshotStore.openGameLibrary('story-start-cold-v4-r1', factory as unknown as globalThis.IDBFactory);
    await app.library.restore(store);
    if (register) {
      const parsed = await loadAreaMapDemoPack();
      const id = 'area-map-demo@1.0.0';
      expect(app.library.importFixed({ ...parsed, id, packRecordId: id, sourceKind: 'zip', importedAt: 100 }).kind).toBe('added');
      await app.library.persist();
    }
    app.game.attachAdoptionStorage(store, async path =>
      'data:image/' + (path.endsWith('.png') ? 'png' : 'svg+xml') + ';base64,' + (await readFile('.' + path)).toString('base64'));
    return { ...app, store };
  };
  const live = await startup(true);
  await live.game.bootAdoptedSession();
  const selection = live.library.configuration();
  const chosen = { ...selection, enabledIds: [...new Set([...selection.enabledIds, 'area-map-demo@1.0.0'])] };
  const applied = await live.game.applyWorkspaceConfiguration(chosen, true, { source: 'saved' });
  expect(applied, applied.message).toMatchObject({ ok: true });
  expect(live.game.inits.enterInit(init)).toBe(true);
  const hold = vi.spyOn(StoryEffectQueue.prototype, 'processCommittedStarts').mockReturnValueOnce(undefined);
  expect(createGameCommands(live.game).travelToArea(area)).toMatchObject({ status: 'committed' });
  await Promise.resolve();
  const original = live.game.state.storyEffectStarts![0]!;
  await live.game.persistProgress();
  expect(hold).toHaveBeenCalledTimes(1);
  hold.mockRestore(); live.game.dispose();

  const resumed = await startup();
  const started = vi.fn();
  const maps = vi.fn();
  resumed.game.eventBus.observe('storyTriggered', started);
  resumed.game.eventBus.observe('areaMapCollected', maps);
  expect(await resumed.game.bootAdoptedSession()).toBe('restored');
  resumed.game.startColdDriver();
  await vi.waitFor(() => expect(maps).toHaveBeenCalledTimes(1));
  expect(started).toHaveBeenCalledTimes(1);
  expect(resumed.game.state.collectedAreaMapIds).toContain(map);
  expect(resumed.game.state.storyEffectStarts).toEqual([]);
  expect(resumed.game.story.getCurrentStoryView()?.historyId).toBe(original.requestId);
  await vi.waitFor(() => expect(resumed.game.story.getPlaybackView(null).entries.some(row => row.text === '你穿过街道，抵达了中央广场。')).toBe(true));
  const first = resumed.game.story.getPlaybackView(null).token!;
  createGameCommands(resumed.game).continueStory(null, first);
  await vi.waitFor(() => expect(resumed.game.story.getPlaybackView(null).entries.some(row => row.text === '接下来，去哪里看看呢？')).toBe(true));
  await resumed.game.persistProgress();
  resumed.game.dispose();

  const again = await startup();
  const repeated = vi.fn();
  again.game.eventBus.observe('areaMapCollected', repeated);
  expect(await again.game.bootAdoptedSession()).toBe('restored');
  again.game.startColdDriver();
  await Promise.resolve();
  expect(repeated).not.toHaveBeenCalled();
  expect(again.game.state.collectedAreaMapIds).toContain(map);
  expect(again.game.state.storyEffectStarts).toEqual([]);
  expect(again.game.story.getCurrentStoryView()?.historyId).toBe(original.requestId);
}, 30_000);

it('an installed run retries only its failed presentation step after v4 reload, without opening or collecting twice', async () => {
  async function makeContent() {
    const { datapack } = await loadAreaMapDemoPack();
    return { ...datapack, stories: datapack.stories.map(row => row.id !== story ? row : {
      ...row, nodes: [row.nodes[0]!, {
        type: 'operation' as const, id: 'arrival-title',
        action: { kind: 'presentation' as const, command: { command: 'openingTitle' as const, title: '抵达' } },
      }, ...row.nodes.slice(1)],
    }) };
  }
  const live = await standalone(await makeContent());
  const maps = vi.fn(), starts = vi.fn();
  live.eventBus.observe('areaMapCollected', maps);
  live.eventBus.observe('storyTriggered', starts);
  const renderer = live.storyPresentation.execute.bind(live.storyPresentation);
  vi.spyOn(live.storyPresentation, 'execute').mockImplementation((action, source) => {
    if (action.kind === 'presentation' && action.command.command === 'openingTitle') throw new Error('first-title-failed');
    return renderer(action, source);
  });
  expect(live.travelToArea(area)).toMatchObject({ status: 'committed' });
  await vi.waitFor(() => expect(live.storyService.getPlaybackView(null).error).toBe('first-title-failed'));
  expect(starts).toHaveBeenCalledTimes(1);
  expect(maps).toHaveBeenCalledTimes(1);
  expect(live.state.storyEffectStarts).toEqual([]);
  const acceptedRun = live.storyService.saveCursors().global.playback.run!.source.historyId;
  const saved = capture(live);
  live.dispose();

  const cold = await standalone(await makeContent(), false);
  const title = vi.fn(), restarted = vi.fn(), recounted = vi.fn();
  cold.eventBus.observe('openingTitleShown', title);
  cold.eventBus.observe('storyTriggered', restarted);
  cold.eventBus.observe('areaMapCollected', recounted);
  restore(cold, saved);
  cold.resumeAfterAuthoring(false);
  expect(cold.storyService.getPlaybackView(null)).toMatchObject({ phase: 'continue', error: 'first-title-failed' });
  expect(cold.storyService.getSendState(null)).toMatchObject({ text: '重试刚才的剧情表现' });
  expect(title).not.toHaveBeenCalled();
  const token = cold.storyService.getPlaybackView(null).token!;
  expect(cold.storyService.continueStory(null, token).success).toBe(true);
  expect(title).toHaveBeenCalledTimes(1);
  expect(restarted).not.toHaveBeenCalled();
  expect(recounted).not.toHaveBeenCalled();
  expect(cold.state.collectedAreaMapIds).toContain(map);
  expect(cold.storyService.saveCursors().global.playback.run!.source.historyId).toBe(acceptedRun);
});

it('restores an old collection without treating a star map as an area map or dropping absent third-party maps',async()=>{
 const source=(await loadAreaMapDemoPack()).datapack,atlas='area-map-demo:graph:demo',absent='absent:area-map:other';
 const pack={...source,areaMaps:[...(source.areaMaps??[]),{id:atlas,type:'atlas' as const,name:'旧测试星图',nodes:[],edges:[]}]};
 const first=await standalone(pack);const seed=capture(first);
 const old:SaveCheckpoint={...seed,worlds:seed.worlds.map(w=>({...w,facts:{...w.facts,collectedAreaMapIds:[atlas,map,absent]}}))};
 const next=await standalone(pack,false);restore(next,old);
 expect(next.state.collectedAreaMapIds).toEqual([map,absent]);
});

it('does not let a real arrival story grant an atlas as a collectible area map',async()=>{
 const source=(await loadAreaMapDemoPack()).datapack,atlas='area-map-demo:graph:story-test';
 const pack={...source,areaMaps:[...(source.areaMaps??[]),{id:atlas,type:'atlas' as const,name:'星图',nodes:[],edges:[]}],
   stories:JSON.parse(JSON.stringify(source.stories).replace('"mapId":"'+map+'"','"mapId":"'+atlas+'"'))};
 const game=await standalone(pack),grants:string[]=[];
 game.eventBus.observe('areaMapCollected',e=>grants.push(e.mapId));
 const starts=vi.fn();game.eventBus.observe('storyTriggered',starts);
 expect(game.travelToArea(area)).toMatchObject({status:'committed'});
 await vi.waitFor(()=>expect(starts).toHaveBeenCalled());
 expect(game.state.collectedAreaMapIds??[]).not.toContain(atlas);expect(grants).not.toContain(atlas);
});
