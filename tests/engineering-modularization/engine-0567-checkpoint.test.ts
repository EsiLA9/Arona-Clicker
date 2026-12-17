import { PASSIVE_POOL_RANDOM_ALGORITHM, passivePoolSeed } from '../../src/engine/core/seeded-random';
import { describe, expect, it, vi } from 'vitest';
import { Registry } from '../../src/data-services/registry/registry';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import {
  CHECKPOINT_VERSION, type SaveBasis, type SaveCheckpoint, type SessionBinding,
} from '../../src/arona-clicker/contracts/runtime/save-checkpoint';
import { captureCheckpoint, decodeSaveCheckpoint } from '../../src/arona-clicker/runtime/current-save-codec';
import { planRestore, type RestoreOwners, type SessionRestoreOwner } from '../../src/arona-clicker/runtime/restore-plan';

const baseBasis: SaveBasis = {
  ruleVersion: 'rules-test-1', effectiveDigest: 'effective-A', assetDigest: 'assets-A', materialDigest: 'materials-A',
};

function fixture() {
  const definitions = new Registry();
  definitions.load(structuredClone(defaultDatapack));
  const init = [...definitions.inits.values()].find(candidate => candidate.defaultAreas.length > 0)!;
  const foreignArea = [...definitions.areas.values()].find(candidate => candidate.initId !== init.id)!;
  const holding = () => ({
    resources: {}, spotLevels: {}, spotManagers: {}, unlockedEnhancements: [],
    characters: {}, shopPurchaseRecords: {}, extras: {},
  });
  const save = {
    version: CHECKPOINT_VERSION, basis: baseBasis, progressId: 'player-1', progressRevision: 13,
    selection: { kind: 'world', initId: init.id, worldProgressId: 'the-world' },
    clock: { mode: 'running', savedAt: 1000, offlineEligible: true },
    global: {
      ...holding(), resources: { 'base:resource:pyroxene': 25 }, gachaSeed: 43, recentCommerce: [],
      unlockedInits: [init.id], visitedInits: [init.id],
      informationRevealProgress: {}, milestoneProgress: {}, customizations: {}, accountFacts: {},
    },
    worlds: [{
      initId: init.id, worldProgressId: 'the-world', totalFrames: 9, story: {},
      offline: {
        owner: { scope: 'InitRun', progressId: 'player-1', initId: init.id, worldProgressId: 'the-world' },
        since: 1000, through: 1000, open: true, eligibleMs: 0, remainderMs: 0, tickMs: 1000,
        basis: baseBasis, progressRevision: 7, lastPolicyId: null, rates: [], lastReceipt: null,
      },
      facts: {
        ...holding(), resources: { 'base:resource:credit': 10 }, currentAreaId: init.defaultAreas[0],
        visitedAreas: [init.defaultAreas[0]], collectedAreaMapIds: [], inventory: {}, flags: {},
        triggersCompleted: [], passiveCooldowns: { entries: {}, pools: {}, edges: [] }, studentBlocks: {},
      },
      map: { kind: 'empty' }, operation: { kind: 'empty' },
      effects: { nextSerial: 1, rows: [], pending: [] }, random: { passivePool: { algorithm: PASSIVE_POOL_RANDOM_ALGORITHM, seed: passivePoolSeed(43, 'the-world'), cursor: 0 } },
    }],
    stats: {},
  } satisfies SaveCheckpoint;
  const content = { basis: baseBasis, definitions };
  return { save, content, foreignArea };
}

/** Only exercises the shared checkpoint boundary; real domain owners are separate integration evidence. */
function checks(resolved: SessionBinding | null = null): RestoreOwners<null, null, null, null> {
  return {
    global: vi.fn(() => ({ status: 'prepared' as const, data: null })),
    story: vi.fn(() => ({ status: 'prepared' as const, data: null })),
    map: {
      lookup: vi.fn(() => resolved),
      prepare: vi.fn<SessionRestoreOwner<null>['prepare']>((material, _world, availability) => {
        if (material.data.commitProof !== 'whole') {
          return { status: 'rejected', issue: { code: 'malformed-map-proof', path: '$.worlds[0].map', message: 'Missing settlement proof.' } };
        }
        return availability.kind === 'matching' ? { status: 'prepared', data: null } : { status: 'isolated' };
      }),
    },
    operation: { lookup: vi.fn(() => null), prepare: vi.fn(() => { throw new Error('unexpected operation validation'); }) },
    effects: vi.fn(() => ({ status: 'prepared' as const, data: null })),
  };
}

describe('0567 shared decode and restore boundary', () => {
  it('detaches and freezes current facts, and does not accept 3.1.0 or an extra runtime cache', () => {
    const { save } = fixture();
    const decoded = decodeSaveCheckpoint(save);
    expect(decoded.status).toBe('decoded');
    if (decoded.status !== 'decoded') return;
    save.global.resources['base:resource:pyroxene'] = 17;
    expect(decoded.checkpoint.global.resources['base:resource:pyroxene']).toBe(25);
    expect(Object.isFrozen(decoded.checkpoint.worlds[0].facts)).toBe(true);
    expect(decodeSaveCheckpoint(JSON.stringify(decoded.checkpoint))).toEqual(decoded);
    expect(decodeSaveCheckpoint({ ...save, version: '3.1.0' })).toMatchObject({
      status: 'rejected', issue: { code: 'unsupported-save-format' },
    });
    expect(decodeSaveCheckpoint({ ...save, registryCache: {} })).toMatchObject({
      status: 'rejected', issue: { code: 'unknown-field' },
    });
  });

  it('does not run getters and rejects sparse arrays and non-finite state', () => {
    const { save } = fixture();
    const accessor = vi.fn(() => 'lobby');
    const altered = { ...save, clock: Object.defineProperty({}, 'mode', { get: accessor, enumerable: true }) };
    expect(decodeSaveCheckpoint(altered)).toMatchObject({ status: 'rejected', issue: { code: 'json' } });
    expect(accessor).not.toHaveBeenCalled();
    expect(decodeSaveCheckpoint({ ...save, worlds: Array(1) })).toMatchObject({ status: 'rejected' });
    save.global.resources['base:resource:pyroxene'] = Number.NaN;
    expect(decodeSaveCheckpoint(save)).toMatchObject({ status: 'rejected', issue: { code: 'number' } });
  });

  it('captures only a consistent committed boundary', () => {
    const { save } = fixture();
    const { basis, version: _version, clock, progressRevision: _revision, ...facts } = save;
    const readFacts = vi.fn(() => facts);
    expect(captureCheckpoint({ readRevision: () => null, readFacts }, basis, clock)).toEqual({ status: 'busy' });
    expect(captureCheckpoint({ readRevision: () => 'indeterminate', readFacts }, basis, clock)).toEqual({ status: 'indeterminate' });
    expect(readFacts).not.toHaveBeenCalled();
    let revision = 5;
    expect(captureCheckpoint({ readRevision: () => revision++, readFacts }, basis, clock)).toEqual({ status: 'busy' });
    expect(captureCheckpoint({ readRevision: () => 7, readFacts }, basis, clock)).toMatchObject({
      status: 'captured', checkpoint: { progressRevision: 7, clock: { savedAt: 1000 } },
    });
  });

  it('rejects a real area of the wrong Init before consulting any session', () => {
    const { save, content, foreignArea } = fixture();
    const owners = checks();
    save.worlds[0].facts.currentAreaId = foreignArea.id;
    expect(planRestore(save, content, { kind: 'temporary' }, owners)).toMatchObject({
      status: 'rejected', issue: { code: 'area-scope' },
    });
    expect(owners.story).not.toHaveBeenCalled();
  });

  it('rejects scope conflicts, world identity reuse, future cooldown and effect serial aliasing', () => {
    const { save, content } = fixture();
    const assess = (wire: unknown) => planRestore(wire, content, { kind: 'temporary' }, checks());
    expect(assess({ ...save, global: { ...save.global, resources: { 'base:resource:credit': 10 } } }))
      .toMatchObject({ status: 'rejected', issue: { code: 'resource-scope' } });
    const world = save.worlds[0];
    expect(assess({ ...save, worlds: [world, world] }))
      .toMatchObject({ status: 'rejected', issue: { code: 'duplicate-init' } });
    expect(assess({ ...save, worlds: [{ ...world, facts: {
      ...world.facts, passiveCooldowns: { entries: { 'entry-on-a-future-frame': 10 }, pools: {}, edges: [] },
    } }] })).toMatchObject({ status: 'rejected', issue: { code: 'future-frame' } });
    expect(assess({ ...save, worlds: [{
      ...world, effects: { nextSerial: 2, rows: [{ serial: 1 }], pending: [{ serial: 1 }] },
    }] })).toMatchObject({ status: 'rejected', issue: { code: 'effect-serial' } });
  });

  it('pins a true startup to original material and plans one eligible window without a threshold or cap', () => {
    const { save, content } = fixture();
    expect(planRestore(save, content, { kind: 'startup', sampledNow: 6999 }, checks())).toMatchObject({
      status: 'ready', plan: { offline: [{ kind: 'window', ticks: 5, consumedThrough: 6999, next: { remainderMs: 999 } }] },
    });
    expect(planRestore(save, content, { kind: 'startup', sampledNow: 7000 }, checks())).toMatchObject({
      status: 'ready', plan: { offline: [{ kind: 'window', ticks: 6, consumedThrough: 7000 }] },
    });
    expect(planRestore(save, content, { kind: 'startup', sampledNow: 29_500_000 }, checks())).toMatchObject({
      status: 'ready', plan: { offline: [{ kind: 'window', ticks: 29499, truncated: false }] },
    });
    expect(planRestore(save, content, { kind: 'startup', sampledNow: 500 }, checks())).toMatchObject({
      status: 'ready', plan: { offline: [{ kind: 'none', reason: 'clock-backwards' }] },
    });
    expect(planRestore(save, content, { kind: 'manual-import' }, checks())).toMatchObject({
      status: 'ready', plan: { offline: [] },
    });
    const otherSource = { ...content, basis: { ...content.basis, materialDigest: 'materials-B' } };
    expect(planRestore(save, otherSource, { kind: 'startup', sampledNow: 7000 }, checks()))
      .toMatchObject({ status: 'rejected', issue: { code: 'save-basis' } });
    expect(planRestore(save, otherSource, { kind: 'adopt-continue', source: save.basis }, checks())).toMatchObject({
      status: 'ready', plan: { input: { basis: save.basis }, checkpoint: { basis: otherSource.basis }, offline: [] },
    });
  });

  it('rejects malformed, transplanted-revision and overflowing window inputs without changing source', () => {
    const { save, content } = fixture();
    const original = structuredClone(save);
    const bad = (patch: Record<string, unknown>) => ({ ...save,
      worlds: [{ ...save.worlds[0], offline: { ...save.worlds[0]!.offline, ...patch } }],
    });
    for (const val of [-1, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
      expect(decodeSaveCheckpoint(bad({ through: val }))).toMatchObject({ status: 'rejected' });
    }
    expect(decodeSaveCheckpoint(bad({ eligibleMs: 100 }))).toMatchObject({ status: 'rejected', issue: { code: 'offline-window' } });
    expect(decodeSaveCheckpoint(bad({ rates: [{ resourceId: 'base:resource:credit', wallet: 'Init', perTick: 12 }] })))
      .toMatchObject({ status: 'rejected', issue: { code: 'offline-rate' } });
    expect(decodeSaveCheckpoint(bad({ remainderMs: 1000 }))).toMatchObject({ status: 'rejected', issue: { code: 'offline-window' } });
    expect(planRestore(bad({ owner: { ...save.worlds[0]!.offline.owner, worldProgressId: 'other-world' } }), content, { kind: 'committed' }, checks()))
      .toMatchObject({ status: 'rejected', issue: { code: 'offline-owner' } });
    expect(planRestore(bad({ progressRevision: 14 }), content, { kind: 'committed' }, checks()))
      .toMatchObject({ status: 'rejected', issue: { code: 'offline-future-revision' } });
    expect(planRestore(save, content, { kind: 'startup', sampledNow: Infinity }, checks()))
      .toMatchObject({ status: 'rejected', issue: { code: 'invalid-now' } });
    expect(save).toEqual(original);
  });

  it('preserves isolated provenance and does not treat a malformed/missing source as permission to recover', () => {
    const { save, content } = fixture();
    const world = save.worlds[0];
    const binding = {
      key: 'map-1', logicalOrigin: 'pack-A/map-1', declaredVersion: 1, rulesDigest: 'rules-1', dependencies: { enemy: 'digest-1' },
    };
    const material = { kind: 'active', binding, data: { commitProof: 'whole', step: 2 } } as const;
    const active = { ...save, worlds: [{ ...world, map: material }] };
    const hold = planRestore(active, content, { kind: 'temporary' }, checks());
    if (hold.status !== 'ready') throw new Error(hold.issue.message);
    expect(hold.plan.checkpoint.worlds[0].map).toEqual({ kind: 'held', reason: 'missing-content', material });
    const changed = planRestore(hold.plan.checkpoint, content, { kind: 'temporary' }, checks({ ...binding, logicalOrigin: 'pack-B/map-1' }));
    expect(changed).toMatchObject({ status: 'ready', plan: { holds: [{ reason: 'changed-content' }] } });
    const restored = planRestore(hold.plan.checkpoint, content, { kind: 'temporary' }, checks(binding));
    expect(restored).toMatchObject({ status: 'ready', plan: { holds: [], checkpoint: { worlds: [{ map: material }] } } });
    const broken = { ...save, worlds: [{ ...world, map: { ...material, data: { commitProof: 'unknown' } } }] };
    expect(planRestore(broken, content, { kind: 'temporary' }, checks())).toMatchObject({
      status: 'rejected', issue: { code: 'malformed-map-proof' },
    });
  });
  it('rejects a missing, foreign-seeded or unknown passive RNG lane rather than resetting its cursor', () => {
    const { save, content } = fixture();
    const world = save.worlds[0];
    const probe = (random: unknown) => planRestore({ ...save, worlds: [{ ...world, random }] }, content,
      { kind: 'manual-import' }, checks());
    expect(probe({})).toMatchObject({ status: 'rejected' });
    expect(probe({ passivePool: { ...world.random.passivePool, algorithm: 'legacy' } })).toMatchObject({
      status: 'rejected', issue: { code: 'passive-random-binding' },
    });
    expect(probe({ passivePool: { ...world.random.passivePool, seed: passivePoolSeed(43, 'another-world') } })).toMatchObject({
      status: 'rejected', issue: { code: 'passive-random-binding' },
    });
    expect(probe({ passivePool: { ...world.random.passivePool, cursor: 8 } })).toMatchObject({
      status: 'ready', plan: { checkpoint: { worlds: [{ random: { passivePool: { cursor: 8 } } }] } },
    });
  });

});


it('rejects a candidate wallet override rather than relocating a parked balance', () => {
  const { save, content } = fixture();
  const credit = 'base:resource:credit';
  content.definitions.load({
    name: 'cover', version: '1', modName: 'cover', inits: [], areas: [], spots: [], enhancements: [],
    stories: [], activeStories: [], passiveStories: [], items: [], funcletDefs: [], characters: [], resourceDefinitions: [{ resourceId: credit, label: '票券', wallet: 'Global' }],
  });
  const result = planRestore(save, content, { kind: 'adopt-continue', source: baseBasis }, checks());
  expect(result).toMatchObject({ status: 'rejected', issue: {
    code: 'resource-scope', path: '$.worlds[0]["facts"]["resources"]["base:resource:credit"]',
    message: expect.stringContaining('source: cover'),
  } });
  expect(save.worlds[0].facts.resources[credit]).toBe(10);
  expect(save.global.resources).not.toHaveProperty(credit);
});
