import { afterEach, expect, it, vi } from 'vitest';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { readFile } from 'node:fs/promises';
import { createAppRuntimeWithLibrary, DEFAULT_INIT_ID as a } from '../../src/app/runtime-bootstrap';
import type { SaveCheckpoint } from '../../src/arona-clicker/contracts/runtime/save-checkpoint';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { AdoptionStore } from '../../src/data-services/datapack/adoption-store';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';

const credit = 'base:resource:credit';
const b = 'base:init:millennium';
const games: ReturnType<typeof createAppRuntimeWithLibrary>[] = [];
const ports: IndexedDbPackSnapshotStore[] = [];
afterEach(async () => {
  for (const app of games.splice(0)) app.game.dispose();
  for (const store of ports.splice(0)) await store.close();
  vi.restoreAllMocks(); vi.unstubAllGlobals();
});

function harness() {
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  vi.stubGlobal('BroadcastChannel', undefined);
  vi.stubGlobal('IDBKeyRange', IDBKeyRange);
  const factory = new IDBFactory();
  return async (time: () => number) => {
    const app = createAppRuntimeWithLibrary({ offlineNow: time });
    games.push(app);
    const store = IndexedDbPackSnapshotStore.openGameLibrary('offline-settlement', factory as unknown as globalThis.IDBFactory);
    ports.push(store);
    await app.library.restore(store);
    app.game.attachAdoptionStorage(store, async path =>
      'data:image/' + (path.endsWith('.png') ? 'png' : 'svg+xml') + ';base64,' + (await readFile('.' + path)).toString('base64'));
    await app.game.bootAdoptedSession();
    return { game: app.game, library: app.library, commands: createGameCommands(app.game), disk: store.openAdoption<SaveCheckpoint>() };
  };
}

it('competing windows with different clocks spend only one parked frontier and publish only the funded winner', async () => {
  const start = harness();
  const source = await start(() => 1000);
  expect(await source.commands.enterInit(a)).toBe(true);
  const run = source.game.state.worldProgressId;
  expect(source.commands.parkInit()).toBe(true);
  await source.game.persistProgress();
  const before = (await source.disk.read())!;
  source.game.dispose();
  const first = await start(() => 8000);
  const second = await start(() => 9000);
  const won = await Promise.all([first.commands.enterInit(a), second.commands.enterInit(a)]);
  expect(won.filter(Boolean)).toHaveLength(1);
  const winner = won[0] ? first : second;
  const loser = won[0] ? second : first;
  const amount = (won[0] ? 7 : 8) * 12;
  expect(winner.game.state.worldProgressId).toBe(run);
  expect(winner.game.state.totalFrames).toBe(0);
  expect(winner.game.state.resources[credit]).toBe(amount);
  expect(winner.game.statsService.getSnapshot().currentRun?.counters.produced[credit]).toBe(amount);
  expect(loser.game.state.activeInit).toBe('');
  const after = (await winner.disk.read())!;
  expect(after.progress.saveRevision).toBe(before.progress.saveRevision + 1);
  const reopened = await start(() => 9000);
  expect(reopened.game.state.resources[credit]).toBe(amount);
  expect((await reopened.disk.read())?.progress.saveRevision).toBe(after.progress.saveRevision);
}, 60_000);

it('rejects before a durable acknowledgment, preserves the original run, and never pays again after a lost success', async () => {
  let now = 1000;
  const start = harness();
  const live = await start(() => now);
  expect(await live.commands.enterInit(a)).toBe(true);
  const runA = live.game.state.worldProgressId;
  expect(await live.commands.enterInit(b)).toBe(true);
  const runB = live.game.state.worldProgressId;
  await live.game.persistProgress();
  const before = (await live.disk.read())!;
  now = 6500;
  const moved = vi.spyOn(AdoptionStore.prototype, 'saveProgress');
  moved.mockRejectedValueOnce(new Error('fixture aborts the write'));
  expect(await live.commands.enterInit(a)).toBe(false);
  expect(live.game.state.worldProgressId).toBe(runB);
  expect(live.game.state.initSnapshots?.[a]?.worldProgressId).toBe(runA);
  expect(await live.disk.read()).toEqual(before);
  expect(live.commands.tick()).toMatchObject({ status: 'committed' });
  moved.mockRestore();
  const save = AdoptionStore.prototype.saveProgress;
  vi.spyOn(AdoptionStore.prototype, 'saveProgress').mockImplementationOnce(async function (this: AdoptionStore<unknown>, expected, row) {
    await save.call(this, expected, row);
    throw new Error('durable response dropped');
  });
  expect(await live.commands.enterInit(a)).toBe(true);
  expect(live.game.state.worldProgressId).toBe(runA);
  expect(live.game.state.resources[credit]).toBe(60);
  expect(live.game.state.offline).toMatchObject({ since: now, eligibleMs: 0, remainderMs: 500 });
  const after = (await live.disk.read())!;
  expect(after.progress.saveRevision).toBe(before.progress.saveRevision + 1);
  live.game.dispose();
  const cold = await start(() => now);
  expect(cold.game.state.resources[credit]).toBe(60);
  expect((await cold.disk.read())?.progress.saveRevision).toBe(after.progress.saveRevision);
}, 60_000);

it('cold startup consumes only the selected running world, does not replay progression, and leaves parked windows intact', async () => {
  let now = 1000;
  const start = harness();
  const live = await start(() => now);
  await live.commands.enterInit(b);
  now = 2000;
  await live.commands.enterInit(a);
  live.commands.start();
  await live.game.persistProgress();
  const before = (await live.disk.read())!;
  live.game.dispose();
  now = 12_000;
  const cold = await start(() => now);
  expect(cold.game.state.resources[credit]).toBe(120);
  expect(cold.game.state.totalFrames).toBe(0);
  expect(cold.game.state.passiveDrawCursor ?? 0).toBe(0);
  const after = (await cold.disk.read())!;
  expect(after.progress.saveRevision).toBe(before.progress.saveRevision + 1);
  const snap = (value: typeof before) => value.progress.checkpoint.worlds.find(row => row.initId === b)?.offline;
  expect(snap(after)).toEqual(snap(before));
  const reopened = await start(() => now);
  expect(reopened.game.state.resources[credit]).toBe(120);
  expect((await reopened.disk.read())?.progress.saveRevision).toBe(after.progress.saveRevision);
}, 60_000);

it('applies distinct local and global credits on return without exposing online triggers or losing the visited Area', async () => {
  let now = 1000;
  const start = harness();
  const live = await start(() => now);
  const { loadAreaMapDemoPack } = await import('../../src/ui/development/area-map-demo-pack');
  const { spot } = await import('../../src/arona-clicker/content/def-factory/spot');
  const parsed = await loadAreaMapDemoPack();
  const packId = 'area-map-demo@1.0.0', line = 'area-map-demo:init:demo';
  const area = 'area-map-demo:area:a', visited = 'area-map-demo:area:b';
  const local = 'area-map-demo:resource:permit', global = 'area-map-demo:resource:shared';
  const device = spot('area-map-demo:spot:tower', area).name('Tower').desc('Fixture production tower').cost(0)
    .flow('area-map-demo:flow:permit', local, 2).flow('area-map-demo:flow:shared', global, 3).build();
  expect(parsed.datapack.resourceDefinitions?.filter(row => row.resourceId === 'area-map-demo:resource:mall_guide')).toHaveLength(1);
  const datapack = { ...parsed.datapack, spots: [device],
    resourceDefinitions: [...(parsed.datapack.resourceDefinitions ?? []), { resourceId: global, label: 'Shared', wallet: 'Global' as const }],
    areas: parsed.datapack.areas.map(item => item.id === area ? { ...item, defaultSpots: [device.id] } : item),
  };
  expect(live.library.importFixed({ ...parsed, datapack, id: packId, packRecordId: packId, sourceKind: 'zip', importedAt: now }).kind).toBe('added');
  await live.library.persist();
  const config = live.library.configuration();
  const result = await live.game.applyWorkspaceConfiguration({ ...config, enabledIds: [...new Set([...config.enabledIds, packId])] },
    false, { source: 'saved' });
  expect(result.ok, result.message).toBe(true);
  expect(await live.commands.enterInit(line)).toBe(true);
  expect(live.commands.travelToArea(visited)).toMatchObject({ status: 'committed' });
  const priorLocal = live.game.state.resources[local] ?? 0;
  const entropy = live.game.state.passiveDrawCursor;
  const frames = live.game.state.totalFrames;
  expect(await live.commands.enterInit(b)).toBe(true);
  live.game.mutations.setResource(global, 20);
  const production = vi.fn(), resourceChanged = vi.fn();
  const a = live.game.eventBus.observe('spotProduced', production);
  const z = live.game.eventBus.observe('resourceChanged', resourceChanged);
  now = 6000;
  expect(await live.commands.enterInit(line)).toBe(true);
  a(); z();
  expect(live.game.state.currentAreaId).toBe(visited);
  expect(live.game.state.totalFrames).toBe(frames);
  expect(live.game.state.passiveDrawCursor).toBe(entropy);
  expect(live.game.state.resources[local]).toBe(priorLocal + 10);
  expect(live.game.state.globalResources?.[global]).toBe(35);
  expect(live.game.state.offline?.lastReceipt?.rows).toEqual(expect.arrayContaining([
    { resourceId: local, wallet: 'InitRun', planned: 10, actual: 10 },
    { resourceId: global, wallet: 'Global', planned: 15, actual: 15 },
  ]));
  expect(live.game.statsService.getSnapshot().currentRun?.counters.produced).toMatchObject({ [local]: 10, [global]: 15 });
  expect(production).not.toHaveBeenCalled();
  expect(resourceChanged.mock.calls.flat().filter(row => row.resource === local || row.resource === global)).toEqual([]);
}, 60_000);
