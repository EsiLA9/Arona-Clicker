import { expect, it, vi } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { AronaClickerRuntime } from '../../../src/arona-clicker/runtime/runtime';
import type { Datapack } from '../../../src/data-services/contracts/datapack';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import { and, cond, Expr, or, value } from '../../../src/engine/types';
import type { WitnessHandle, WitnessRead } from '../../../src/engine/contracts/witness';

const CREDIT = 'base:resource:credit';
const TOKEN = 'w:item:coupon';
const INIT = 'w:init:room';
const AREA = 'w:area:room';
const SPOT = 'w:spot:sorter';
const AWARD = 'w:resource:award';
const TRIGGER = 'w:trigger:award';
const GRANT = 'w:affectorpack:night';
const EXTRA = 'w:unread-conditional-extra';

function unwrap<T>(read: WitnessRead<T>): T {
  if (read.status !== 'ok') throw new Error(read.why);
  return read.value;
}

function fixture() {
  const authored: Datapack = {
    name: 'Witness Room', modName: 'w', version: '1',
    inits: [{id:INIT, name:'Room', description:'', defaultAreas:[AREA]}],
    areas: [{id:AREA, initId:INIT, name:'Area', description:'', defaultSpots:[SPOT]}],
    spots: [{id:SPOT, areaId:AREA, name:'Sorter', description:'', purchaseOptions:[], tags:[],
      functionalities:[{id:'sorting', kind:'flow', resource:CREDIT, amount:10}]}],
    items: [{id:TOKEN, name:'Coupon', description:'', maxStack:1, rarity:'common', type:'key'}],
    resourceDefinitions:[{resourceId:CREDIT, label:'Credit', showWhen:'always'},{resourceId:AWARD,label:'Award',showWhen:'always'}],
    enhancements:[], activeStories:[], passiveStories:[], stories:[], affectorPacks:[], triggerDefs:[], funcletDefs:[], characters:[],
  };
  authored.affectorPacks!.push({ id: GRANT, entries: [{
    id: 'bonus', effects: [], flows: [{ target: { kind: 'root' }, resource: CREDIT, value: 5 }],
  }] });
  authored.triggerDefs!.push({
    id: TRIGGER, on: { kind: 'resource', resource: CREDIT }, once: true,
    condition: and(cond('resource', CREDIT, '>=', 30),
      or(cond('alwaysTrue', '', '==', 1), cond('extra', EXTRA, '==', 1))),
    effects: [{ op: 'addResource', target: AWARD, value: 1 }],
  });
  const game = new GameInstance();
  game.init([authored], { enterDefaultInit: false });
  expect(game.inits.startNewGame(INIT)).toBe(true);
  expect(game.queueTimedAffector({
    source: { ownerScope: { kind: 'init', initId: INIT }, family: 'inventory', owner: [TOKEN], grantKey: 'night' },
    rule: GRANT, host: { kind: 'item', id: TOKEN }, target: { kind: 'root' },
    terms: { grantKey: 'night', stackGroup: 'night', policy: 'independent', duration: {kind: 'frames', count: 3}, binding: 'independentOfOwner' },
  }).status).toBe('committed');
  return game;
}

function records(game: GameInstance, handle: WitnessHandle) {
  return unwrap(game.listEngineWitness(handle)).records;
}

it('captures true production, short-circuit rule causes and a rejected frame without changing any game reads', async () => {
  const traced = fixture();
  const off = fixture();
  const first = vi.spyOn(traced.valueSystem, 'evaluate');
  const second = vi.spyOn(off.valueSystem, 'evaluate');
  const extra = vi.spyOn(traced.conditionSystem, 'extraReader');
  const rng = vi.spyOn(Math, 'random');
  try {
    const handle = traced.startEngineWitness({ targets: [{kind: 'resource', resource: CREDIT}, {kind: 'rule', rule: TRIGGER}] });
    const oracleFacts: string[] = [];
    const actualFacts: string[] = [];
    for (const [game, sequence] of [[traced, actualFacts], [off, oracleFacts]] as const) {
      game.eventBus.observeAny(e => { sequence.push(e.type); });
      expect((await game.advance(3)).totals).toEqual([{resource: CREDIT, actual: 45}]);
      const undo = game.eventBus.on('frameSettled', event => {
        if (event.result.frame === 4) throw new Error('frame 4 intentionally fails');
      });
      expect(game.tick().status).toBe('rejected');
      expect(game.inits.getResourceAmount(CREDIT)).toBe(45);
      undo();
      expect((await game.advance(2)).totals).toEqual([{resource: CREDIT, actual: 20}]);
      expect(game.inits.getResourceAmount(CREDIT)).toBe(65);
      expect(game.inits.getResourceAmount(AWARD)).toBe(1);
    }
    expect(actualFacts).toEqual(oracleFacts);
    expect(traced.state.passiveDrawCursor).toBe(off.state.passiveDrawCursor);
    expect(first.mock.calls).toHaveLength(second.mock.calls.length);
    expect(rng).not.toHaveBeenCalled();
    expect(extra.mock.calls.filter(([key]) => key === EXTRA)).toHaveLength(0);
    const rows = records(traced, handle);
    const production = rows.filter(row => row.purpose === 'production');
    const rule = rows.filter(row => row.purpose === 'rule');
    expect(production.map(row => [row.frame, row.result, row.outcome])).toEqual([
      [1,15,'committed'], [2,15,'committed'], [3,15,'committed'], [4,10,'rejected-attempt'], [4,10,'committed'], [5,10,'committed'],
    ]);
    expect(production[0].steps).toContainEqual(expect.objectContaining({ kind: 'fold', lane: 'extra', operand: 5,
      contributedBy: expect.objectContaining({ rule: GRANT, entry: 'bonus', slot: 0, serial: 1, source: expect.objectContaining({ family: 'inventory', owner: [TOKEN] }) }),
    }));
    expect(production[3].operation?.id).not.toBe(production[4].operation?.id);
    expect(production[4].steps.some(step => step.kind === 'fold' && step.contributedBy?.rule === GRANT)).toBe(false);
    const write = production[1].steps.find(step => step.kind === 'settle');
    expect(write).toMatchObject({before:15, after:30, actual:15});
    expect(rule[0].steps).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind:'tested', actual:15, expected:30, passed:false }),
      expect.objectContaining({ kind:'not-run', reason:'and-short-circuit' }),
    ]));
    expect(rule[1].operation).toEqual(production[1].operation);
    expect(rule[1].fact).toEqual(write?.kind === 'settle' ? write.fact : undefined);
    expect(rule[1].steps).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind:'tested', actual:30, passed:true }),
      expect.objectContaining({ kind:'not-run', reason:'or-short-circuit' }),
      expect.objectContaining({ kind:'decision', result:'matched-once-reserved' }),
      expect.objectContaining({ kind:'effect', target:AWARD, delta:1, result:'changed' }),
    ]));
    const child = rule.find(row => row.frame === 2 && row.steps.some(step => step.kind === 'decision' && step.result === 'selector-missed'))!;
    expect(child.fact?.cause).toBe(rule[1].fact?.sequence);
    const onceDone = rule.find(row => row.frame === 3)!;
    expect(onceDone.steps).toEqual(expect.arrayContaining([expect.objectContaining({kind:'decision', result:'once-completed'})]));
    expect(onceDone.steps.some(step => step.kind === 'tested')).toBe(false);
    const called = first.mock.calls.length;
    unwrap(traced.getEngineWitness(handle, production[0].key));
    const pinned = unwrap(traced.pinEngineWitness(handle, production[0].key));
    expect(first.mock.calls).toHaveLength(called);
    expect(Object.isFrozen(pinned.steps)).toBe(true);
  } finally { traced.dispose(); off.dispose(); rng.mockRestore(); }
});

it('does not invalidate for a cache explanation and resolves retained generation keys or eviction', () => {
  const game = fixture();
  const query = () => game.gameNumSystem.evaluateResourceGain(CREDIT, game.state);
  try {
    expect(query()).toBe(10);
    const handle = game.startEngineWitness({targets: [{kind:'resource',resource:CREDIT}], reads:'settlement-and-queries', maxRecords:2});
    expect(query()).toBe(10);
    const missingOriginal = records(game, handle)[0];
    expect(missingOriginal.steps).toEqual([expect.objectContaining({kind:'cache', value:10, origin:'not-recorded'})]);
    const calls = vi.spyOn(game.valueSystem, 'evaluate');
    const noExtraReads = calls.mock.calls.length;
    expect(query()).toBe(10);
    expect(calls.mock.calls).toHaveLength(noExtraReads);
    expect(game.tick().status).toBe('committed');
    expect(query()).toBe(15);
    const computed = records(game, handle).at(-1)!;
    expect(query()).toBe(15);
    const hit = records(game, handle).at(-1)!;
    const cache = hit.steps[0];
    if (cache.kind !== 'cache' || cache.origin === 'not-recorded') throw new Error('expected retained true cache source');
    expect(cache.origin.recordSeq).toBe(computed.key.recordSeq);
    expect(unwrap(game.expandEngineWitness(handle, cache.origin))).toMatchObject({ kind:'node', value:15 });
    expect(game.getEngineWitness(handle, missingOriginal.key)).toEqual({status:'missing', why:'evicted'});
    expect(query()).toBe(15);
    expect(game.expandEngineWitness(handle, cache.origin)).toEqual({status:'missing', why:'evicted'});
  } finally { game.dispose(); }
});

it('reports the actual divided-by-zero branch and bounded truncation without evaluating unused inputs', () => {
  const game = fixture();
  try {
    const portion = Expr.floor(Expr.div(Expr.val(value('data',{path: EXTRA})), Expr.const(0)));
    const root = game.gameNumSystem.getGainNode(CREDIT)!;
    if (root.kind !== 'add') throw new Error('unexpected fixture graph');
    for (let index = 0; index < 700; index++) root.children.unshift({kind:'expr', id:'w:sample:' + index, expr:portion});
    game.gameNumSystem.invalidateProduction();
    const extra = vi.spyOn(game.valueSystem, 'extraReader');
    const handle = game.startEngineWitness({targets: [{kind:'resource',resource:CREDIT}], reads:'settlement-and-queries', maxBytes:8192});
    expect(game.gameNumSystem.evaluateResourceGain(CREDIT,game.state)).toBe(10);
    expect(extra.mock.calls.filter(([key]) => key === EXTRA)).toHaveLength(0);
    const row = records(game, handle)[0];
    expect(row.coverage).toBe('truncated');
    expect(row.result).toBe(10);
    expect(row.steps).toContainEqual({ kind:'not-run', reason:'zero-denominator-left' });
    expect(row.steps).toContainEqual(expect.objectContaining({ kind:'formula', op:'floor', value:0 }));
    expect(new TextEncoder().encode(JSON.stringify(row)).byteLength).toBeLessThanOrEqual(8192);
  } finally { game.dispose(); }
});

it('a host replacement expires the old handle and leaves independently pinned values unchanged', () => {
  const host = new AronaClickerRuntime();
  try {
    host.init([defaultDatapack]);
    const handle = host.startEngineWitness({ targets: [{kind:'resource',resource:CREDIT}], reads:'settlement-and-queries' });
    expect(host.gameNumSystem.evaluateResourceGain(CREDIT, host.state)).toBe(12);
    const row = unwrap(host.listEngineWitness(handle)).records[0];
    const pin = unwrap(host.pinEngineWitness(handle, row.key));
    host.init([defaultDatapack]);
    expect(host.getEngineWitness(handle, row.key)).toEqual({status:'missing', why:'expired-scope'});
    expect(pin.result).toBe(12);
  } finally { host.dispose(); }
});

it('a stale inspector handle cannot stop a newer capture or another instance', () => {
  const game = fixture();
  const unrelated = fixture();
  const targets = [{kind:'resource' as const,resource:CREDIT}];
  try {
    const earlier = game.startEngineWitness({targets});
    const foreign = unrelated.startEngineWitness({targets});
    const current = game.startEngineWitness({targets});
    game.stopEngineWitness(earlier);
    game.stopEngineWitness(foreign);
    expect(game.tick().status).toBe('committed');
    expect(records(game,current)[0]?.result).toBe(15);
    game.stopEngineWitness(current);
    expect(game.listEngineWitness(current)).toEqual({status:'missing',why:'closed'});
    expect(unrelated.listEngineWitness(foreign).status).toBe('ok');
  } finally { game.dispose(); unrelated.dispose(); }
});
