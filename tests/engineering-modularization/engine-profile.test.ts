import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { execFileSync } from 'node:child_process';
import { closeSync, mkdirSync, openSync, readFileSync, writeSync } from 'node:fs';
import { cpus, arch, platform, release } from 'node:os';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { CHECKPOINT_VERSION, type SaveCheckpoint } from '../../src/arona-clicker/contracts/runtime/save-checkpoint';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { buildContent, type ContentInput } from '../../src/data-services/datapack/content-build';
import { parsePackWithProject } from '../../src/data-services/datapack/pack-parser';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { FolderPackSource } from '../../src/data-services/datapack/source';
import { Registry } from '../../src/data-services/registry/registry';
import { readWorkingProject, type PackWorkingCopy } from '../../src/data-services/datapack/working-copy';
import { EventBus } from '../../src/engine/core/event-bus';
import { GameNumSystem } from '../../src/engine/expression/game-num';
import { ResourceReaders } from '../../src/engine/expression/resource-readers';
import { TickSystem } from '../../src/engine/system/tick-system';
import {
  CREDIT, fixtureFiles, PLAY_FRAMES, PROFILE_CASES, PROFILE_ENGINE_BASE, PROFILE_SEED,
  profileDigest, profileKey, routeInput, ROUTE_WRITES, writeInput, type ProfileCase,
} from './engine-profile-fixture';
import { ProfileMeter } from './engine-profile-meter';

const encoder = new TextEncoder();
const AREA = 'base:area:schale_main';
const ADDED_SPOT = 'bench00:spot:empty';
const originalDebug = console.debug;
// Disable console formatting/output, not the engine's event handling or DevLog.
beforeEach(() => { console.debug = () => {}; });
afterEach(() => { console.debug = originalDebug; });
type ProfileMode = 'counts' | 'wall';

function baseInput(): ContentInput {
  const record: ContentInput['record'] = {
    id: 'base@' + defaultDatapack.version,
    manifest: { modName: 'base', version: defaultDatapack.version, name: defaultDatapack.name, dependencies: [] },
    datapack: structuredClone(defaultDatapack), images: [], importedAt: 0, sourceKind: 'bundle',
  };
  return { record };
}

function installSyncHooks(meter: ProfileMeter, jsonLabels: ReadonlyMap<string, string>) {
  meter.wrap(JSON, 'parse', ([source]) => typeof source === 'string' ? jsonLabels.get(source) : undefined);
  meter.wrap(Registry.prototype, 'load', 'registry.load');
  meter.wrap(GameInstance.prototype, 'bindContent', 'game.bindContent');
  meter.wrap(Registry.prototype, 'merge', 'registry.merge');
  meter.wrap(Registry.prototype, 'validate', 'registry.validate');
  meter.wrap(Registry.prototype, 'validateAreaMapRefs', 'registry.validateAreaMapRefs');
  meter.wrap(Registry.prototype, 'validateCharacterRefs', 'registry.validateCharacterRefs');
  meter.wrap(Registry.prototype, 'validateShopRefs', 'registry.validateShopRefs');
  meter.wrap(Registry.prototype, 'validateTagRefs', 'registry.validateTagRefs');
  meter.wrap(GameNumSystem.prototype, 'buildAll', 'gameNum.buildAll.facade');
  // buildAll() resets both indexes. This also observes the internal Spot rebuild
  // that does not go through the GameNum facade.
  meter.wrap(ResourceReaders.prototype, 'clear', 'resourceReaders.clear');
  meter.wrap(GameNumSystem.prototype, 'evaluateResourceGain', 'gameNum.evaluateResourceGain');
  meter.wrap(GameNumSystem.prototype, 'evaluate', 'gameNum.evaluate.entry');
  meter.wrap(GameNumSystem.prototype, 'onResourceChanged', 'gameNum.invalidate.entry');
  meter.wrap(GameNumSystem.prototype, 'invalidateProduction', 'gameNum.markAllDirty.entry');
  meter.wrap(GameInstance.prototype, 'tick', 'game.frame.command');
  meter.wrap(TickSystem.prototype, 'settleSequential', 'tick.settleSequential');
  meter.wrap(EventBus.prototype, 'emit', 'event.emit');
  meter.wrap(EventBus.prototype, 'dispatch', 'event.dispatch');
}

function packSource(files: ReturnType<typeof fixtureFiles>[number]['files'], read: (bytes: number) => void) {
  // Bytes already in memory; only reads of them are counted, not fixture construction.
  return new FolderPackSource(files.map(file => {
    const bytes = encoder.encode(file.text);
    return { path: file.path, read: async () => { read(bytes.byteLength); return bytes; } };
  }), true);
}

async function profileKernel(input: ProfileCase, mode: ProfileMode, iteration = 0, warmup = false) {
  const meter = new ProfileMeter(mode === 'counts');
  const fixture = fixtureFiles(input);
  const fixtureHash = profileDigest(fixture);
  const labels = new Map(fixture.flatMap(pack => pack.files.map(file => [
    file.text, file.path === 'datapack.json' ? 'parse.manifest' : 'parse.body',
  ])));
  let reads = 0, bytesRead = 0;
  const sources = fixture.map(pack => packSource(pack.files, n => { reads++; bytesRead += n; }));
  const base = baseInput();
  const routing = new ResourceReaders<number>();
  const deps = Array.from({ length: input.items }, (_, i) => new Set([routeInput(input, i)]));
  const writes = Array.from({ length: ROUTE_WRITES }, (_, i) => writeInput(input, i));
  let game: GameInstance | undefined;
  let offCredit: (() => void) | undefined;
  let failure: unknown;
  let outcome = 'ok' as 'ok' | 'failed';
  let state: unknown;
  let observed = {};
  try {
    installSyncHooks(meter, labels);
    const instance = game = await meter.phase('construct', () => new GameInstance());
    const parsed = await meter.phase('read/decode/collect', () => Promise.all(sources.map(async (source, i): Promise<ContentInput> => {
      const { project, parsed } = await parsePackWithProject(source);
      return { project, record: { id: fixture[i].id, manifest: parsed.manifest, datapack: parsed.datapack,
        images: parsed.images, importedAt: 0, sourceKind: 'folder' } };
    })));
    const kernel = [base, ...parsed];
    await meter.phase('kernel.install', () => instance.init(kernel.map(source => source.record.datapack)));
    const creditBefore = instance.state.resources[CREDIT] ?? 0;
    const creditChanges: { atFrame: number; delta: number }[] = [];
    // Observe committed state; the synchronous rule listener intentionally
    // runs against a draft while the public instance still exposes the prior frame.
    offCredit = instance.eventBus.observe('resourceChanged', event => {
      if (event.resource === CREDIT) creditChanges.push({ atFrame: instance.state.totalFrames, delta: event.delta });
    });
    const frameBefore = instance.state.totalFrames;
    const originalRoot = instance.gameNumSystem.getGainNode(CREDIT);
    function mutate(op: 'create' | 'delete') {
      if (op === 'create') instance.registry.applySpotMutation({
        operation: op, ownerModName: 'bench00',
        spot: { id: ADDED_SPOT, areaId: AREA, name: 'Profile empty spot',
          description: '', purchaseOptions: [], tags: [] },
      });
      else instance.registry.applySpotMutation({ operation: op, ownerModName: 'bench00', spotId: ADDED_SPOT });
      // Registry receipt and notification use the same shape as the baseline Runtime coordinator.
      instance.eventBus.emit({ type: 'spotDefinitionChanged', spotId: ADDED_SPOT, operation: op,
        ...(op === 'create' ? { nextAreaId: AREA } : { previousAreaId: AREA }) });
    }
    await meter.phase('spot.add', () => mutate('create'));
    const hadSpot = instance.registry.spots.has(ADDED_SPOT);
    const rootRebuilt = instance.gameNumSystem.getGainNode(CREDIT) !== originalRoot;
    const productions = await meter.phase('frames.manually', () =>
      Array.from({length: PLAY_FRAMES}, () => {
        const frame = instance.tick();
        if (frame.status !== 'committed') throw new Error(`Profile frame rejected: ${frame.reason}`);
        return frame.result;
      }));
    await meter.phase('spot.remove', () => mutate('delete'));
    offCredit();
    offCredit = undefined;

    await meter.phase('route.attach', () => deps.forEach((d, i) => routing.update(i, d, 1)));
    const routeHits = await meter.phase('route.write', () => {
      let hits = 0;
      for (const resource of writes) routing.visit(resource, () => { hits++; });
      return hits;
    });
    await meter.phase('route.detach', () => deps.forEach((d, i) => routing.update(i, d, -1)));
    const residualHits = await meter.phase('route.afterDetach', () => {
      let hits = 0;
      for (const resource of writes) routing.visit(resource, () => { hits++; });
      return hits;
    });
    const installedRegistry = meter.identity(instance.registry);
    const stateBeforeCheck = {
      init: instance.state.activeInit,
      creditBefore, creditAfter: instance.state.resources[CREDIT], creditChanges,
      frameBefore, frameAfter: instance.state.totalFrames,
      items: instance.registry.items.size,
      additionalItems: [...instance.registry.items.keys()].filter(id => id.startsWith('bench')),
      production: productions.map(p => [p.frame, p.productions.map(row => [row.resource, row.amount])]),
      spotAdded: hadSpot, spotRemoved: !instance.registry.spots.has(ADDED_SPOT),
    };
    // This is measured separately. Do not charge this extra strict check to
    // the raw kernel.install path above or call it a second product install.
    const checked = await meter.phase('strict.linkAndValidate', () => buildContent(kernel, 'check'));
    if (checked.kind !== 'inspected') throw new Error('Profile fixture invalid: ' + checked.report.problems.join('\n'));
    if (mode === 'counts') {
      const loads = meter.phases.find(phase => phase.name === 'kernel.install')!.observations
        .filter(row => row.name === 'registry.load');
      if (loads.some(row => row.receiver === installedRegistry)) throw new Error('Raw pack reached the instance registry');
    }
    state = stateBeforeCheck;
    observed = {
      reads, bytesRead, rootRebuilt, nodesAfterRemove: instance.gameNumSystem.allNodes.size,
      sourceCounts: parsed.map(source => source.project!.counts),
      strictCounts: checked.report.counts, routeHits, residualHits,
    };
  } catch (error) {
    outcome = 'failed';
    failure = error;
  } finally {
    try {
      offCredit?.();
      if (game) await meter.phase('dispose', () => game!.dispose());
    }
    catch (error) { outcome = 'failed'; failure ??= error; }
    finally { meter.restore(); }
  }
  return {
    outcome, failure: failure === undefined ? undefined : String(failure),
    mode, iteration, warmup, case: profileKey(input), fixtureHash, observed,
    state, stateHash: state === undefined ? undefined : profileDigest(state),
    memory: process.memoryUsage(), // process-wide point sample, not an instance retained-size estimate
    phases: meter.phases,
  };
}

function countsOf(row: Awaited<ReturnType<typeof profileKernel>>, phase: string, key: string) {
  const phaseRow = row.phases.find(item => item.name === phase);
  if (!phaseRow) throw new Error('Missing phase: ' + phase);
  return phaseRow.observations.filter(call => call.name === key).reduce((n, call) => n + call.count, 0);
}

describe('0572: controlled engine profile after isolated install', () => {
  for (const input of PROFILE_CASES) it('replays ' + profileKey(input) + ' with independently checked outputs', async () => {
    const snapshot = await profileKernel(input, 'counts');
    expect(snapshot.outcome, snapshot.failure).toBe('ok');
    expect(snapshot.state).toMatchObject({
      init: 'base:init:schale_office', creditBefore: 0, creditAfter: 145,
      creditChanges: [
        ...Array.from({length: 9}, (_, i) => ({ atFrame: i + 1, delta: 12 })),
        { atFrame: 9, delta: 25 }, { atFrame: 10, delta: 12 },
      ],
      frameBefore: 0, frameAfter: PLAY_FRAMES, items: 74 + input.items, spotAdded: true, spotRemoved: true,
      production: Array.from({ length: PLAY_FRAMES }, (_, i) => [i + 1, [[CREDIT, 12]]]),
    });
    expect(snapshot.observed).toMatchObject({
      reads: input.packs * 2, rootRebuilt: true,
      routeHits: ROUTE_WRITES * (input.distribution === 'hot' ? input.items : 1),
      residualHits: 0, strictCounts: { links: 1, candidates: 1, writes: 0 },
    });
    expect(countsOf(snapshot, 'read/decode/collect', 'parse.manifest')).toBe(input.packs);
    expect(countsOf(snapshot, 'read/decode/collect', 'parse.body')).toBe(input.packs);
    for (const key of ['registry.load', 'registry.merge', 'registry.validate']) {
      expect(countsOf(snapshot, 'kernel.install', key)).toBe(1 + input.packs);
      expect(countsOf(snapshot, 'strict.linkAndValidate', key)).toBe(1 + input.packs);
    }
    expect(countsOf(snapshot, 'kernel.install', 'game.bindContent')).toBe(1);
    expect(countsOf(snapshot, 'spot.add', 'gameNum.buildAll.facade')).toBe(0);
    expect(countsOf(snapshot, 'spot.add', 'resourceReaders.clear')).toBe(2);
    expect(countsOf(snapshot, 'frames.manually', 'game.frame.command')).toBe(PLAY_FRAMES);
    expect(countsOf(snapshot, 'frames.manually', 'tick.settleSequential')).toBe(PLAY_FRAMES);
    const again = await profileKernel(input, 'wall');
    expect(again.outcome, again.failure).toBe('ok');
    expect(again.stateHash).toBe(snapshot.stateHash);
    expect(again.observed).toEqual(snapshot.observed);
    expect(again.phases.flatMap(p => p.observations)).toEqual([]);
  }, 20_000);

  it('measures official cold boot, same-plan acceptance and IndexedDB reopen separately', async () => {
    expect(globalThis.document).toBeUndefined();
    const meter = new ProfileMeter(true);
    const originalLoad = Registry.prototype.load;
    const factory = new IDBFactory();
    let localAssetReads = 0;
    const sessions: { product: ReturnType<typeof createAppRuntimeWithLibrary>; store: IndexedDbPackSnapshotStore }[] = [];
    const open = async (allowLiveAssets: boolean) => {
      const product = createAppRuntimeWithLibrary();
      const store = IndexedDbPackSnapshotStore.openGameLibrary('0572-counted-adoption', factory);
      sessions.push({ product, store });
      await product.library.restore(store);
      product.game.attachAdoptionStorage(store, async path => {
        if (!allowLiveAssets) throw new Error('Reopen must use the already committed picture');
        localAssetReads++;
        return 'data:image/' + (path.endsWith('.png') ? 'png' : 'svg+xml') + ';base64,' + readFileSync('.' + path).toString('base64');
      });
      return { ...product, store };
    };
    const installedIds: number[] = [];
    const assertInstalled = (product: Awaited<ReturnType<typeof open>>, phase: 'adopt'|'same'|'reopen') => {
      const official = meter.identity(product.game.registry);
      installedIds.push(official);
      const loads = meter.phases.find(p => p.name === phase)!.observations.filter(o => o.name === 'registry.load');
      expect(loads.map(o => o.count), phase).toEqual([2]);
      expect(loads.map(o => o.receiver), phase).not.toContain(official);
      expect(meter.calls(phase,'game.bindContent')).toBe(phase === 'same' ? 0 : 1);
    };
    try {
      installSyncHooks(meter, new Map());
      const fresh = await open(true);
      const plan = fresh.library.configuration();
      expect(plan.order).toEqual(['base@1.0.3', 'gameplay-b@1.0.0']);
      expect(await meter.phase('adopt', () => fresh.game.bootAdoptedSession())).toBe('new');
      assertInstalled(fresh, 'adopt');
      const official = fresh.game.registry;
      const adopted = fresh.game.getAppliedContent();
      const db = fresh.store.openAdoption<SaveCheckpoint>();
      const durable = await db.read();
      expect(durable?.progress.checkpoint.version).toBe(CHECKPOINT_VERSION);
      expect(await meter.phase('same', () => fresh.game.applySavedConfiguration(plan, [], false)))
        .toMatchObject({ok:true,unchanged:true});
      assertInstalled(fresh, 'same');
      expect(fresh.game.registry).toBe(official);
      expect(fresh.game.getAppliedContent()).toEqual(adopted);
      expect(await db.read()).toEqual(durable);
      const stamp = fresh.game.getAppliedContent()?.adoptionId;
      expect(stamp).toEqual(expect.any(String));
      const readsWhileOpen = localAssetReads;
      expect(readsWhileOpen).toBeGreaterThan(0);
      fresh.game.dispose();
      await fresh.store.close();
      const next = await open(false);
      expect(await meter.phase('reopen', () => next.game.bootAdoptedSession())).toBe('restored');
      assertInstalled(next, 'reopen');
      expect(next.game.getAppliedContent()?.adoptionId).toBe(stamp);
      expect(localAssetReads).toBe(readsWhileOpen);
      expect(installedIds[0]).toBe(installedIds[1]);
      expect(installedIds[2]).not.toBe(installedIds[0]);
    } finally {
      meter.restore();
      for (const { product, store } of sessions) {
        product.game.dispose();
        await store.close();
      }
    }
    expect(Registry.prototype.load).toBe(originalLoad);
  });

  it('counts actual parser work rather than replaying snapshot DTO counters', async () => {
    // The current structural reader validates real Story bodies before collecting them.
    const body = (i: number, name: string) => JSON.stringify({ stories: [{
      id:'profile:story:s'+i,name,startContext:{type:'area',areaId:'profile:area:workroom'},
      stages:{read:{advance:'input'}},
      nodes:[{id:'line',stageId:'read',type:'talklet',content:{kind:'narration',text:name}}],
    }] });
    const rows = Array.from({length: 1000}, (_, i) => ({
      path: 'stories/f' + i + '.json',
      content: body(i,'Sample '+i),
    }));
    const manifest = { path: 'datapack.json', content: JSON.stringify({
      formatVersion: 2, name: 'profile', modName: 'profile', version: '1',
      dependencies: [], order: {}, definitions: rows.map(row => row.path),
    }) };
    const cold: PackWorkingCopy = {
      recordId: 'profile', originalId: 'profile', source: 'generated', revision: 0,
      changes: {}, baseline: [manifest, ...rows],
    };
    const edit = body(7,'Changed 7');
    const next = { ...cold, revision: 1, changes: { [rows[7].path]: edit } };
    const cloned = { ...next, baseline: next.baseline.map(file => ({ ...file })) };
    const phrases = new Set([...rows.map(row => row.content), edit]);
    const meter = new ProfileMeter(true);
    try {
      meter.wrap(JSON, 'parse', ([s]) => s === manifest.content ? 'manifest'
        : typeof s === 'string' && phrases.has(s) ? 'body' : undefined);
      const scenarios = [
        { label: 'cold', copy: cold, budget: [1, 1000], name: 'Sample 7' },
        { label: 'same', copy: cold, budget: [0, 0], name: 'Sample 7' },
        { label: 'edit', copy: next, budget: [0, 1], name: 'Changed 7' },
        { label: 'new object', copy: cloned, budget: [1, 1000], name: 'Changed 7' },
      ] as const;
      for (const { label, copy, budget, name } of scenarios) {
        const project = await meter.phase(label, () => readWorkingProject(copy));
        expect(project.status).toBe('complete');
        expect(project.definitions).toHaveLength(1000);
        expect(project.definitions.find(row => row.key === 'profile:story:s7')?.value).toHaveProperty('name', name);
        expect(project.counts).toMatchObject({ objectReads: 1001, decodes: 0 });
        expect([meter.calls(label, 'manifest'), meter.calls(label, 'body')]).toEqual(budget);
      }
    } finally { meter.restore(); }
  });

  it('does not duplicate hooks and restores the exact descriptor after an error', async () => {
    const marker = new Error('profile probe fault');
    const target = { one() { return this.two(); }, two() { throw marker; } };
    const before = Object.getOwnPropertyDescriptors(target);
    const meter = new ProfileMeter(true);
    try {
      meter.wrap(target, 'one', 'parent');
      meter.wrap(target, 'two', 'child');
      expect(() => meter.wrap(target, 'two', 'duplicate')).toThrow('already installed');
      await expect(meter.phase('nested exception', () => target.one())).rejects.toBe(marker);
      expect(meter.phases[0]).toMatchObject({ status: 'failed', observations: [
        { name: 'parent', count: 1, failed: 1 }, { name: 'child', count: 1, failed: 1 },
      ] });
      const [parent, child] = meter.phases[0].observations;
      expect(BigInt(parent.inclusiveNs)).toBe(BigInt(parent.selfNs) + BigInt(child.inclusiveNs));
    } finally { meter.restore(); }
    expect(Object.getOwnPropertyDescriptors(target)).toEqual(before);
    expect(() => target.one()).toThrow(marker);
  });
});

if (process.env.ENGINE_PROFILE === '1') it('exports raw cold/frames/route wall samples, never only percentiles', async () => {
  const root = fileURLToPath(new URL('../..', import.meta.url));
  const artifactFolder = root + '/.test-artifacts';
  mkdirSync(artifactFolder, { recursive: true });
  const startedAt = new Date().toISOString();
  const out = artifactFolder + '/engine-profile-' + startedAt.replace(/:/g, '-') + '-' + process.pid + '.jsonl';
  const fd = openSync(out, 'wx');
  const serialize = (row: unknown) => writeSync(fd, JSON.stringify(row) + '\n');
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  const fileDigests = ['test', 'fixture', 'meter'].map(name => [
    name, profileDigest(readFileSync(root + '/tests/engineering-modularization/engine-profile' +
      (name === 'test' ? '.test.ts' : '-' + name + '.ts'), 'utf8')),
  ]);
  const failed: string[] = [];
  try {
    const commit = git('rev-parse', 'HEAD');
    serialize({
      kind: 'environment', experiment: '0572-committed-frame-final-host', engineBase: PROFILE_ENGINE_BASE,
      commit, treeStatus: git('status', '--porcelain'), engineDiff: profileDigest(git('diff', '--binary', 'HEAD', '--', 'src')),
      startedAt, lock: profileDigest(readFileSync(root + '/package-lock.json', 'utf8')), fileDigests,
      seed: PROFILE_SEED, cpu: cpus()[0]?.model, arch: arch(), platform: platform(), release: release(), node: process.version,
      baseDigest: profileDigest(defaultDatapack), warmupPerCase: 1, samplesPerCase: 20, scheduling: 'sequential',
      exclusions: ['module load', 'fixture materialization', 'disk', 'indexedDB', 'zip', 'DOM', 'GPU'],
      unobserved: ['recursive GameNum eval', 'listener handler calls', 'GC-adjusted retained heap'],
    });
    for (const input of PROFILE_CASES) {
      const warm = await profileKernel(input, 'wall', 0, true);
      serialize({ kind: 'sample', ...warm });
      const times = new Map<string, number[]>();
      for (let i = 1; i <= 20; i++) {
        const sample = await profileKernel(input, 'wall', i);
        serialize({ kind: 'sample', ...sample });
        if (warm.outcome !== 'ok' || sample.outcome !== 'ok' || sample.stateHash !== warm.stateHash) {
          failed.push(sample.case + '#' + i + ': ' + (sample.failure ?? warm.failure ?? 'state mismatch'));
          continue;
        }
        for (const p of sample.phases) {
          const group = times.get(p.name) ?? [];
          group.push(Number(p.inclusiveNs) / 1e6);
          times.set(p.name, group);
        }
      }
      const counted = await profileKernel(input, 'counts', 21);
      serialize({ kind: 'sample', ...counted });
      if (counted.outcome !== 'ok' || counted.stateHash !== warm.stateHash) {
        failed.push(counted.case + ' counts: ' + (counted.failure ?? warm.failure ?? 'state mismatch'));
      }
      serialize({ kind: 'summary', case: profileKey(input), phases: [...times].map(([phase, values]) => {
        values.sort((a, b) => a - b);
        return values.length < 20 ? { phase, n: values.length }
          : { phase, n: values.length, p50Ms: values[9], p95Ms: values[18] };
      }) });
    }
    serialize({ kind: 'end', failed });
  } finally { closeSync(fd); }
  console.info('0572 raw samples:', out);
  expect(failed).toEqual([]);
}, 120_000);
