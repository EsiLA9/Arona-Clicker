import { afterEach, expect, it, vi } from 'vitest';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { readFile } from 'node:fs/promises';
import { createAppRuntimeWithLibrary, DEFAULT_INIT_ID } from '../../src/app/runtime-bootstrap';
import type { SaveCheckpoint } from '../../src/arona-clicker/contracts/runtime/save-checkpoint';
import { closeOfflineWindow, openOfflineWindow, planOfflineWindow } from '../../src/arona-clicker/services/world/offline-window';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';

const live: ReturnType<typeof createAppRuntimeWithLibrary>[] = [];
afterEach(() => { for (const app of live.splice(0)) app.game.dispose(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('keeps A and B independent while C is running; a cold launch consumes only C without replaying frames', async () => {
  let now = 1000;
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  vi.stubGlobal('BroadcastChannel', undefined);
  vi.stubGlobal('IDBKeyRange', IDBKeyRange);
  const factory = new IDBFactory();
  const store = IndexedDbPackSnapshotStore.openGameLibrary('per-run-offline-window', factory as unknown as globalThis.IDBFactory);
  const start = async () => {
    const app = createAppRuntimeWithLibrary();
    live.push(app);
    await app.library.restore(store);
    app.game.attachAdoptionStorage(store, async path =>
      'data:image/' + (path.endsWith('.png') ? 'png' : 'svg+xml') + ';base64,' + (await readFile('.' + path)).toString('base64'));
    await app.game.bootAdoptedSession();
    return app.game;
  };
  const game = await start();
  const commands = createGameCommands(game);
  const [a, b, c] = [DEFAULT_INIT_ID, 'base:init:millennium', 'base:init:abydos'];
  expect(commands.enterInit(a)).toBe(true);
  commands.start();
  now = 1500;
  expect(commands.enterInit(b)).toBe(true);
  now = 2400;
  expect(commands.enterInit(c)).toBe(false); // Current reveal/admission gate still applies.
  commands.unlockInit(c); // Prepare the third owned run without changing the offline clock.
  expect(commands.enterInit(c)).toBe(true);
  const frameBefore = game.state.totalFrames;
  now = 3000;
  await game.persistProgress();
  const adoption = store.openAdoption<SaveCheckpoint>();
  const running = (await adoption.read())!;
  const worlds = new Map(running.progress.checkpoint.worlds.map(world => [world.initId, world]));
  expect(worlds.get(a)?.offline).toMatchObject({ since: 1500, through: 1500, open: true,
    rates: expect.arrayContaining([{ resourceId: 'base:resource:credit', wallet: 'InitRun', perTick: 12 }]) });
  expect(worlds.get(b)?.offline).toMatchObject({ since: 2400, through: 2400, open: true });
  expect(worlds.get(c)?.offline).toMatchObject({ since: 3000, through: 3000, open: true });
  game.dispose();

  now = 4000;
  const cold = await start();
  expect(cold.state.totalFrames).toBe(frameBefore);
  expect(cold.state.offline).toMatchObject({ eligibleMs: 0, open: false, through: 4000,
    lastReceipt: { elapsedMs: 1000, ticks: 1 } });
  expect(cold.state.initSnapshots?.[b]?.offline).toEqual(worlds.get(b)?.offline);
  expect((await adoption.read())?.progress.saveRevision).toBe(running.progress.saveRevision + 1);

  cold.startColdDriver();
  cold.stop();
  now = 5000;
  await cold.persistProgress();
  const paused = (await adoption.read())!;
  expect(paused.progress.checkpoint.clock.mode).toBe('paused');
  cold.dispose();
  now = 8100;
  const stillPaused = await start();
  expect(stillPaused.running).toBe(false);
  expect(stillPaused.state.offline).toMatchObject({ eligibleMs: 0, open: false, through: 4000 });
  expect(stillPaused.state.initSnapshots?.[a]?.offline).toEqual(worlds.get(a)?.offline);
  now = 8500;
  await stillPaused.restoreProgress();
  expect(stillPaused.state.offline).toMatchObject({ eligibleMs: 0, open: false, through: 4000 });
  expect((await adoption.read())?.progress.saveRevision).toBe(paused.progress.saveRevision);
  now = 9000;
  const resumed = createGameCommands(stillPaused);
  expect(await resumed.enterInit(a)).toBe(true);
  expect(stillPaused.state.offline).toMatchObject({ eligibleMs: 0, open: false, through: 9000, remainderMs: 500,
    lastReceipt: { elapsedMs: 7500, ticks: 7 } });
  expect(stillPaused.state.initSnapshots?.[c]?.offline).toMatchObject({ eligibleMs: 0, open: true, through: 9000 });
  expect(stillPaused.state.initSnapshots?.[b]?.offline).toEqual(worlds.get(b)?.offline);
  const preview = resumed.previewRetireInitRun(a);
  expect(preview).toMatchObject({ status: 'ready', unclaimedOffline: true });
  expect(await resumed.confirmRetireInitRun(preview)).toMatchObject({ status: 'retired' });
  expect(resumed.enterInit(a)).toBe(true);
  expect(stillPaused.state.offline).toBeNull();
}, 30_000);


it('keeps sub-tick carry over two short departures, and a pause or a backwards clock never produces elapsed time', () => {
  const owner = { scope: 'InitRun', progressId: 'profile', initId: 'line', worldProgressId: 'run' } as const;
  const basis = { ruleVersion: 'r', effectiveDigest: 'e', assetDigest: 'a', materialDigest: 'm' };
  const sample = { owner, basis, progressRevision: 1, tickMs: 1000, rates: [] };
  const opened = openOfflineWindow(null, 1000, sample);
  expect(planOfflineWindow(owner, opened, 999)).toMatchObject({ kind: 'none', reason: 'clock-backwards' });
  const short = planOfflineWindow(owner, opened, 1400);
  expect(short).toMatchObject({ kind: 'window', ticks: 0, next: { remainderMs: 400, since: 1400 } });
  if (short.kind !== 'window') throw new Error('expected a short plan');
  const parkedAgain = openOfflineWindow(closeOfflineWindow(short.next, 1400), 10_000, sample);
  const result = planOfflineWindow(owner, parkedAgain, 10_700);
  expect(result).toMatchObject({ kind: 'window', ticks: 1, elapsedMs: 700, next: { remainderMs: 100 } });
  const pending = closeOfflineWindow(opened, 1400);
  expect(planOfflineWindow(owner, pending, 5000)).toMatchObject({ kind: 'window', elapsedMs: 400, consumedThrough: 1400 });
  expect(planOfflineWindow(owner, opened, 4000, { id: 'test', maxElapsedMs: () => 2000 }))
    .toMatchObject({ kind: 'window', ticks: 2, truncated: true, consumedThrough: 4000 });
  const clipped = planOfflineWindow(owner, opened, 91_000, { id: 'test-limit', maxElapsedMs: () => 60_000 });
  expect(clipped).toMatchObject({ kind: 'window', ticks: 60, elapsedMs: 90_000, truncated: true, next: { lastPolicyId: 'test-limit' } });
  expect(planOfflineWindow(owner, opened, 91_000)).toMatchObject({ kind: 'window', ticks: 90, truncated: false });
  if (clipped.kind !== 'window') throw new Error('expected a clipped plan');
  expect(planOfflineWindow(owner, clipped.next, 91_000)).toMatchObject({ kind: 'none', reason: 'same-anchor' });
  expect(planOfflineWindow(owner, clipped.next, 92_000)).toMatchObject({ kind: 'window', elapsedMs: 1000, ticks: 1 });
  expect(() => planOfflineWindow(owner, opened, 91_000, { id: 'bad', maxElapsedMs: () => Infinity })).toThrow('InvalidOfflineTime');
  expect(opened).toMatchObject({ since: 1000, through: 1000, eligibleMs: 0, remainderMs: 0 });
});
