import { afterEach, expect, it, vi } from 'vitest';
import { IDBFactory, IDBKeyRange, IDBObjectStore } from 'fake-indexeddb';
import { readFile } from 'node:fs/promises';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { type SaveCheckpoint } from '../../src/arona-clicker/contracts/runtime/save-checkpoint';
import { progressIntegrity, rebuildAdoption } from '../../src/arona-clicker/runtime/runtime-adoption';
import { adoptionDigest } from '../../src/data-services/datapack/adoption-digest';
import { AdoptionStore, durableHead } from '../../src/data-services/datapack/adoption-store';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { discoverDevelopmentDatapacks } from '../../src/ui/development/development-datapack-loader';

type App = ReturnType<typeof createAppRuntimeWithLibrary>;
const games: App[] = [], stores: IndexedDbPackSnapshotStore[] = [];
afterEach(async () => {
  for (const {game} of games.splice(0)) game.dispose();
  for (const store of stores.splice(0)) await store.close();
  vi.unstubAllGlobals(); vi.restoreAllMocks();
});

type RetiredEra = 'v4' | 'retired-gameplay' | 'implicit-host' | 'init-host';

async function formerSave(era: RetiredEra | 'stage' | 'stage-refresh' | 'broken-v5' = 'v4') {
  vi.stubGlobal('BroadcastChannel', undefined);
  vi.stubGlobal('IDBKeyRange', IDBKeyRange);
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  const factory = new IDBFactory();
  const open = async (refreshLocalBundles = false) => {
    const app = createAppRuntimeWithLibrary({ refreshLocalBundles, offlineNow: () => 1_000 });
    games.push(app);
    const store = IndexedDbPackSnapshotStore.openGameLibrary('startup-v4', factory as unknown as globalThis.IDBFactory);
    stores.push(store);
    await app.library.restore(store);
    if (era === 'retired-gameplay') {
      const discovery = await discoverDevelopmentDatapacks({
        '../../../datapack-dev/addition-test-0.1.0.zip': 'datapack-dev/addition-test-0.1.0.zip',
        '../../../datapack-dev/area-achievement-demo.zip': 'datapack-dev/area-achievement-demo.zip',
      }, async path => new Uint8Array(await readFile(path)));
      expect(discovery.issues).toEqual([]);
      app.library.reconcileDevelopmentPacks(discovery.packs, discovery);
      await app.library.persist();
    }
    app.game.attachAdoptionStorage(store, async path => 'data:image/' + (path.endsWith('.png') ? 'png' : 'svg+xml') + ';base64,' + (await readFile('.' + path)).toString('base64'));
    const disk = store.openAdoption<SaveCheckpoint>();
    return { ...app, disk };
  };
  const first = await open();
  if (era === 'stage' || era === 'stage-refresh') {
    const base = first.library.getPack('base@1.0.3')!;
    const id = 'base@external';
    first.library.savePack({...base, id, packRecordId:id, sourceKind:'zip', contentDigest:undefined,
      manifest:{...base.manifest,version:'external'},datapack:{...base.datapack,version:'external'}});
    const draft = first.library.configuration();
    const selected = {...draft, enabledIds:draft.enabledIds.map(key=>key===base.id?id:key)};
    await first.library.acceptPreparedConfiguration(selected,first.library.recordsForConfiguration(selected));
  }
  await first.game.bootAdoptedSession();
  const current = (await first.disk.read())!;
  const old = structuredClone(current);
  const baseRecord = old.material.inputs.find(row => row.record.manifest.modName === 'base')!.record;
  const previousBase = baseRecord.datapack;
  if (era === 'stage' || era === 'stage-refresh') {
    Object.assign(previousBase.stories![0], {stages:{}});
    if (era === 'stage-refresh') {
      const other = old.material.inputs.find(row => row.record.manifest.modName === 'gameplay-b')!;
      other.record.manifest.name += ' (old)';
    }
  } else if (era === 'implicit-host' || era === 'init-host') {
    const credit = previousBase.enhancements.find(row => row.id === 'base:enhancement:credit_system')!;
    if (era === 'implicit-host') Reflect.deleteProperty(credit, 'attachment');
    else Object.assign(credit, { attachment: { kind: 'init', initId: 'base:init:schale_office' } });
  } else if (era !== 'retired-gameplay') {
    const definitions = previousBase.resourceDefinitions;
    delete previousBase.resourceDefinitions;
    Object.assign(previousBase, { resourceDisplays: definitions });
    if (era === 'v4') Object.assign(old.progress.checkpoint, { version: '4.0.0' });
  } else {
    // The previous bundled base@1.0.3 had this specific now-retired Spot.
    previousBase.spots.push({
      id: 'base:spot:variant_training', areaId: 'base:area:schale_main',
      name: '转译演练场', description: '', tags: [['office'], ['combat']],
      purchaseOptions: [{ id: 'purchase', label: '购买', costs: [] }], maxLevel: 1,
      functionalities: [{ id: 'base:funclet:variant_training_entry', kind: 'variantTrainingEntry' }],
    } as unknown as typeof previousBase.spots[number]);
    previousBase.areas.find(row => row.id === 'base:area:schale_main')!.defaultSpots!.push('base:spot:variant_training');
  }
  const presentation = { chatHistories: {'former-test': []} };
  const adoptionId = 'real-former-head', operationId = 'former-adopted-operation';
  const digest = await adoptionDigest(old.material.inputs);
  const {format: _format, directoryRevisionAtCommit: _revision, ...oldHead} = old.head;
  await first.disk.adopt({
    expected: durableHead(current), directoryRevision: current.head.directoryRevisionAtCommit,
    directory: {...first.library.configuration(), packs: first.library.listPacks().map(pack =>
      pack.id === baseRecord.id && era !== 'v4' && era !== 'broken-v5' ? { ...pack, datapack: previousBase } : pack)},
    operationId, requestDigest: 'v4-fixture', head: { ...oldHead, adoptionId, operationId, identity: {...oldHead.identity, materialDigest: digest} },
    material: {adoptionId, inputs: old.material.inputs}, checkpoint: old.progress.checkpoint,
    presentation, progressDigest: await progressIntegrity(old.progress.checkpoint, presentation),
  });
  const original = (await first.disk.read())!;
  first.game.dispose();
  return { open, original };
}

it.each(['stage','stage-refresh'] as const)('falls back once on invalid adopted Story content during %s', async era => {
  const {open,original} = await formerSave(era);
  const production = await open();
  await expect(production.game.bootAdoptedSession()).rejects.toThrow(/stages/);
  const startup = await open(true);
  const attempts = vi.spyOn(startup.library,'bundledStartupConfiguration');
  expect(await startup.game.bootAdoptedSession()).toMatchObject({kind:'rebuilt-retired',bundledOnly:true});
  expect(attempts).toHaveBeenCalledTimes(1);
  expect(await startup.disk.readRetired(original.head.adoptionId)).toEqual(original);
  const next = await open(true);
  expect(next.library.configuration().enabledIds).not.toContain('base@external');
  expect(next.library.getPack('base@external')!.datapack.stories![0]).toHaveProperty('stages');
  expect(await next.game.bootAdoptedSession()).toBe('restored');
},60000);

it('never replaces a damaged progress seal even if the content is obsolete in development', async () => {
  const {open,original} = await formerSave('stage-refresh');
  const startup = await open(true);
  await startup.disk.saveProgress(durableHead(original)!, {
    checkpoint:original.progress.checkpoint, integrity:'invalid',
    presentation:original.progress.presentation, operationId:'damaged-progress',
  });
  const attempts = vi.spyOn(startup.library,'bundledStartupConfiguration');
  await expect(startup.game.bootAdoptedSession()).rejects.toThrow(/进度与已提交摘要不匹配/);
  expect(attempts).not.toHaveBeenCalled();
  expect(await startup.disk.readRetired(original.head.adoptionId)).toBeUndefined();
},60000);

it('stops after one failed bundled restart and keeps the previous head', async () => {
  const {open,original} = await formerSave('stage');
  const startup = await open(true);
  const attempts = vi.spyOn(startup.library,'bundledStartupConfiguration').mockReturnValue(startup.library.configuration());
  await expect(startup.game.bootAdoptedSession()).rejects.toThrow(/stages[\s\S]*内置组合也未能启动/);
  expect(attempts).toHaveBeenCalledTimes(1);
  expect(await startup.disk.read()).toEqual(original);
  expect(await startup.disk.readRetired(original.head.adoptionId)).toBeUndefined();
},60000);

it.each(['implicit-host', 'init-host'] as const)('replaces sealed obsolete enhancement hosts once (%s)', async era => {
  const { open, original } = await formerSave(era);
  await expect(rebuildAdoption(original.head.identity, original.material.inputs)).rejects.toThrow(/credit_system.*attachment/);
  const startup = await open();
  expect(await startup.game.bootAdoptedSession()).toEqual({ kind: 'rebuilt-retired', previous: durableHead(original) });
  expect(await startup.disk.readRetired(original.head.adoptionId)).toEqual(original);
  const committed = (await startup.disk.read())!;
  const base = committed.material.inputs.find(row => row.record.manifest.modName === 'base')!;
  expect(base.record.datapack.enhancements.find(row => row.id === 'base:enhancement:credit_system')?.attachment)
    .toEqual({ kind: 'area', areaId: 'base:area:schale_main' });
  const restarted = await open();
  expect(await restarted.game.bootAdoptedSession()).toBe('restored');
  expect(await restarted.disk.read()).toEqual(committed);
});

it('recognizes sealed v4 before current linking, archives it only when the new current game is committed, and only does that once', async () => {
  const {open, original} = await formerSave();
  await expect(rebuildAdoption(original.head.identity, original.material.inputs)).rejects.toThrow(/base:resource:credit/);
  const startup = await open();
  expect(await startup.game.bootAdoptedSession()).toEqual({ kind: 'rebuilt-retired', previous: durableHead(original) });
  const committed = (await startup.disk.read())!;
  expect(committed.head.adoptionId).not.toBe(original.head.adoptionId);
  expect(committed.progress.saveRevision).toBe(original.progress.saveRevision + 1);
  expect(committed.progress.checkpoint.version).toBe('5.0.0');
  expect(startup.game.state.activeInit).toBe('');
  expect(await startup.disk.readRetired(original.head.adoptionId)).toEqual(original);
  const restarted = await open();
  expect(await restarted.game.bootAdoptedSession()).toBe('restored');
  expect(await restarted.disk.read()).toEqual(committed);
  expect(await restarted.disk.readRetired(original.head.adoptionId)).toEqual(original);
}, 60_000);

it('rebuilds the sealed v5 with retired training content from the current installed bundle, once only', async () => {
  const {open, original} = await formerSave('retired-gameplay');
  expect(original.progress.checkpoint.version).toBe('5.0.0');
  await expect(rebuildAdoption(original.head.identity, original.material.inputs)).rejects.toThrow(/base:spot:variant_training.*variantTrainingEntry/);
  const startup = await open();
  expect(startup.library.getPack('base@1.0.3')?.datapack.spots.some(row => row.id === 'base:spot:variant_training')).toBe(false);
  expect(await startup.game.bootAdoptedSession()).toEqual({ kind: 'rebuilt-retired', previous: durableHead(original) });
  const committed = (await startup.disk.read())!;
  expect(committed.head.adoptionId).not.toBe(original.head.adoptionId);
  expect(committed.head.ordered).toEqual(original.head.ordered);
  expect(committed.head.ordered).toHaveLength(4);
  expect(committed.progress.saveRevision).toBe(original.progress.saveRevision + 1);
  expect(committed.progress.checkpoint.version).toBe('5.0.0');
  expect(startup.game.state.activeInit).toBe('');
  expect(await startup.disk.readRetired(original.head.adoptionId)).toEqual(original);
  const restarted = await open();
  expect(await restarted.game.bootAdoptedSession()).toBe('restored');
  expect(await restarted.disk.read()).toEqual(committed);
}, 60_000);

it('retries a retired save with bundled packs when the enabled base@dev2 still declares the retired Spot', async () => {
  const {open, original} = await formerSave('retired-gameplay');
  const startup = await open();
  const base = startup.library.getPack('base@1.0.3')!;
  const id = 'base@dev2';
  const broken = structuredClone(original.material.inputs.find(row => row.record.manifest.modName === 'base')!.record.datapack);
  startup.library.savePack({ ...base, id, packRecordId:id, sourceKind:'editing',
    manifest:{...base.manifest,version:'dev2'}, datapack:{...broken,version:'dev2'}, contentDigest:undefined });
  const draft = startup.library.configuration();
  const selected = {...draft, enabledIds:draft.enabledIds.map(key=>key===base.id?id:key)};
  await startup.library.acceptPreparedConfiguration(selected,startup.library.recordsForConfiguration(selected));
  expect(await startup.game.bootAdoptedSession()).toMatchObject({kind:'rebuilt-retired', bundledOnly:true});
  expect((await startup.disk.read())!.head.ordered).toEqual(['base@1.0.3','gameplay-b@1.0.1']);
  expect(startup.library.getPack(id)).toBeDefined();
  expect(await startup.disk.readRetired(original.head.adoptionId)).toEqual(original);
  expect(await (await open()).game.bootAdoptedSession()).toBe('restored');
}, 60_000);

it('does not treat unrelated content errors in v5 as permission to start a new game', async () => {
  const {open, original} = await formerSave('broken-v5');
  const startup = await open();
  await expect(startup.game.bootAdoptedSession()).rejects.toThrow(/base:resource:credit/);
  expect(await startup.disk.read()).toEqual(original);
  expect(await startup.disk.readRetired(original.head.adoptionId)).toBeUndefined();
}, 60_000);

it('retains the exact previous adoption if the current bundle cannot be built', async () => {
  const {open, original} = await formerSave('retired-gameplay');
  const startup = await open();
  const base = startup.library.getPack('base@1.0.3')!;
  const broken = structuredClone(base.datapack);
  broken.spots[0].areaId = "base:area:nonexistent-retirement-test";
  startup.library.savePack({ ...base, datapack: broken, contentDigest: undefined });
  await startup.library.persist();
  await expect(startup.game.bootAdoptedSession()).rejects.toThrow(/nonexistent-retirement-test/);
  expect(await startup.disk.read()).toEqual(original);
  expect(await startup.disk.readRetired(original.head.adoptionId)).toBeUndefined();
}, 60_000);

it.each(['v4', 'retired-gameplay'] as const)('does not retire a different revision (%s) if another window writes before the cutover transaction', async era => {
  const {open, original} = await formerSave(era);
  const peer = await open();
  const stale = await open();
  const originalNow = (await stale.disk.read())!;
  const submit = AdoptionStore.prototype.adopt;
  const sw = vi.spyOn(AdoptionStore.prototype, 'adopt').mockImplementationOnce(async function (this: AdoptionStore<SaveCheckpoint>, write) {
    expect(write.expected).toEqual(durableHead(originalNow));
    await peer.disk.saveProgress(write.expected!, {
      checkpoint: originalNow.progress.checkpoint, integrity: originalNow.progress.integrity,
      presentation: originalNow.progress.presentation, operationId: 'peer-write-before-transaction',
    });
    return submit.call(this, write);
  });
  try { await expect(stale.game.bootAdoptedSession()).rejects.toThrow(/已经保存或采用/); }
  finally { sw.mockRestore(); }
  const current = (await stale.disk.read())!;
  expect(current.head.adoptionId).toBe(original.head.adoptionId);
  expect(current.progress.operationId).toBe('peer-write-before-transaction');
  expect(await stale.disk.readRetired(original.head.adoptionId)).toBeUndefined();
}, 60_000);

it.each(['v4', 'retired-gameplay'] as const)('rolls the archive back (%s) when the new progress write fails and never bypasses a corrupt progress seal', async era => {
  const {open, original} = await formerSave(era);
  const startup = await open();
  const put = IDBObjectStore.prototype.put;
  const fault = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, data, key) {
    if (this.name === 'progress' && key === 'current') throw new Error('simulated progress write failure');
    return put.call(this, data, key);
  });
  try {
    await expect(startup.game.bootAdoptedSession()).rejects.toThrow(/simulated progress write failure/);
  } finally { fault.mockRestore(); }
  expect(await startup.disk.read()).toEqual(original);
  expect(await startup.disk.readRetired(original.head.adoptionId)).toBeUndefined();
  const det = durableHead(original)!;
  const peer = await open();
  await peer.disk.saveProgress(det, {
    checkpoint: original.progress.checkpoint, integrity: 'bad-integrity',
    presentation: original.progress.presentation, operationId: 'corrupt-v4-fixture',
  });
  const damaged = await peer.disk.read();
  const replay = await open();
  await expect(replay.game.bootAdoptedSession()).rejects.toThrow(/进度与已提交摘要不匹配/);
  expect(await replay.disk.read()).toEqual(damaged);
  expect(await replay.disk.readRetired(original.head.adoptionId)).toBeUndefined();
}, 60_000);
