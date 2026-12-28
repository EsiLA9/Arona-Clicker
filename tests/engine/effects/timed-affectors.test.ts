import { describe, expect, test } from 'vitest';
import type { AffectorBundle } from '../../../src/engine/contracts/affector';
import type { AffectorRuntimeState } from '../../../src/engine/contracts/state-query';
import type { TimedAffectorRequest } from '../../../src/engine/contracts/timed-affector';
import { EventBus } from '../../../src/engine/core/event-bus';
import { AffectorEngine } from '../../../src/engine/effect/affector-engine';
import { decodeTimedAffectorEffects, timedRuleSignature } from '../../../src/engine/effect/timed-affector';
import { ConditionSystem } from '../../../src/engine/expression/condition-system';
import { GameNumSystem } from '../../../src/engine/expression/game-num';
import { ValueSystem } from '../../../src/engine/expression/value-system';

const CREDIT = 'credit';
function definition(id: string, value: number): AffectorBundle {
  return { label: id, entries: [{ label: 'yield', effects: [], flows: [{ target: { kind: 'root' }, resource: CREDIT, value }] }] };
}
const BASE = definition('always', 10);
const FIVE = definition('coupon-five', 5);
const TWO = definition('coupon-two', 2);
function request(overrides: Partial<TimedAffectorRequest> = {}): TimedAffectorRequest {
  return {
    source: { ownerScope: { kind: 'init', initId: 'I' }, family: 'item', owner: ['coupon'], grantKey: '0' },
    host: { kind: 'item', id: 'coupon' }, rule: FIVE, target: { kind: 'root' },
    terms: { grantKey: '0', stackGroup: 'yield', policy: 'refresh', duration: { kind: 'frames', count: 3 }, binding: 'independentOfOwner' },
    ...overrides,
  };
}
function harness() {
  const state: AffectorRuntimeState & { totalFrames: number } = {
    totalFrames: 0, activeInit: 'I', inventory: { coupon: 1 },
    resources: { credit: 0 }, spotLevels: {}, unlockedEnhancements: [], flags: {}, storyLog: [],
  };
  const bus = new EventBus();
  let changes = 0;
  let effectCalls = 0;
  const affector = new AffectorEngine(new ConditionSystem(),
    { applyEffects() { effectCalls += 1; }, changeResource() { return 0; } }, bus, undefined, {
      eventTypes: ['itemCollected'],
      select: event => event.type === 'itemCollected' ? [{ family: 'item', ownerPrefix: [event.itemId] }] : [],
      expected: () => [],
      hasTimedOwner: source => (state.inventory[source.owner[0]] ?? 0) > 0,
    });
  const numbers = new GameNumSystem({
    valueSystem: new ValueSystem(), affectorEngine: affector, eventBus: bus, registry: {
      spots: new Map(), areas: new Map(), inits: new Map([['I', { id: 'I' }]]),
      enhancements: new Map(), effectiveSpotTags: () => [],
    },
  });
  affector.setState(state);
  affector.reconcileMounts();
  numbers.buildAll(state);
  affector.mount({
    source: { ownerScope: { kind: 'init', initId: 'I' }, family: 'fixture', grantKey: '0', owner: ['I'] },
    host: { kind: 'init', id: 'I' }, rule: BASE,
  }, 'restore');
  bus.on('affectorRuntimeChanged', () => { changes += 1; });
  const write = <T>(work: () => T): T => {
    const previous = state.totalFrames;
    const draft = affector.beginDraft();
    try { const result = work(); draft.commit(); return result; }
    catch (error) { state.totalFrames = previous; draft.rollback(); throw error; }
  };
  const queue = (input = request()) => write(() => affector.queueTimedGrant(input));
  const tick = () => write(() => {
    state.totalFrames += 1;
    const delta = affector.openTimedFrame(state.totalFrames);
    return { gain: numbers.evaluateResourceGain(CREDIT, state), delta };
  });
  return { state, bus, affector, queue, tick, write, changes: () => changes, effectCalls: () => effectCalls,
    gain: () => numbers.evaluateResourceGain(CREDIT, state) };
}

describe('timed Affector grants', () => {
  test('pending grants open once; final 0 remaining must restore and expire before frame 4', () => {
    const a = harness();
    expect(a.queue()).toBe(1);
    expect(a.gain()).toBe(10);
    const pending = a.affector.captureTimedEffects(0);
    expect(pending.pending).toHaveLength(1);
    expect(pending.rows).toHaveLength(0);
    const first = Array.from({ length: 3 }, () => a.tick());
    expect(first.map(row => row.gain)).toEqual([15, 15, 15]);
    expect(first[0].delta.requests).toEqual([{ serial: 1, status: 'attached', effectiveSerial: 1 }]);
    const completed = a.affector.captureTimedEffects(3);
    expect(completed.rows[0].remainingFrames).toBe(0);
    const b = harness();
    b.state.totalFrames = 3;
    b.affector.restoreTimedEffects(b.affector.prepareTimedRestore(completed, 'I', 3));
    expect(b.gain()).toBe(15);
    expect(b.tick()).toMatchObject({ gain: 10, delta: { frame: 4, expired: [1] } });
    expect(b.tick().gain).toBe(10);
    expect(a.effectCalls() + b.effectCalls()).toBe(0);
  });

  test('refresh before expiry keeps the mount identity; at expiry it opens a fresh mount', () => {
    const runtime = harness();
    runtime.queue();
    runtime.tick();
    const active = runtime.affector.getSourceMounts(request().source)[0];
    runtime.tick();
    runtime.queue();
    expect(runtime.tick()).toMatchObject({ gain: 15, delta: { frame: 3, expired: [], requests: [
      { serial: 2, status: 'refreshed', effectiveSerial: 1 },
    ] } });
    expect(runtime.affector.getInstance(active.instanceId)).toBe(active);
    runtime.tick(); runtime.tick();
    runtime.queue();
    expect(runtime.tick()).toMatchObject({ gain: 15, delta: { frame: 6, expired: [1], requests: [
      { serial: 3, status: 'attached', effectiveSerial: 3 },
    ] } });
    expect(runtime.affector.getInstance(active.instanceId)).toBeUndefined();
    expect(runtime.affector.getSourceMounts(request().source)[0].instanceId).not.toBe(active.instanceId);
  });

  test('replace collapses transient candidates, independent requests retain separate rows', () => {
    const h = harness();
    const withPolicy = (policy: 'replace' | 'independent', rule = FIVE, duration: TimedAffectorRequest['terms']['duration'] = { kind: 'frames', count: 3 }) =>
      request({ rule, terms: { ...request().terms, policy, duration } });
    h.queue(withPolicy('replace'));
    h.queue(withPolicy('replace', TWO));
    h.queue(withPolicy('replace'));
    expect(h.tick()).toMatchObject({ gain: 15, delta: { requests: [
      { serial: 1, status: 'superseded-before-open', effectiveSerial: 3 },
      { serial: 2, status: 'superseded-before-open', effectiveSerial: 3 },
      { serial: 3, status: 'attached', effectiveSerial: 3 },
    ] } });
    expect(h.changes()).toBe(1);
    expect(h.affector.revokeSource(request().source)).toBe(1);

    h.queue(withPolicy('independent', FIVE, { kind: 'frames', count: 1 }));
    h.queue(withPolicy('independent'));
    expect(h.tick().gain).toBe(20);
    expect(h.tick().gain).toBe(15);
    expect(h.affector.captureTimedEffects(3).rows.map(r => r.serial)).toEqual([5]);
  });

  test('required owner loss cancels pending work and live grants, but independent grants survive', () => {
    const h = harness();
    const input = request({ terms: { ...request().terms, binding: 'requiresOwner' } });
    h.queue(input);
    h.state.inventory.coupon = 0;
    h.bus.emit({ type: 'itemCollected', itemId: 'coupon', count: -1, newTotal: 0 });
    expect(h.affector.captureTimedEffects(0).pending).toEqual([]);
    h.state.inventory.coupon = 1;
    expect(h.tick().gain).toBe(10);

    h.queue(input);
    expect(h.tick().gain).toBe(15);
    h.state.inventory.coupon = 0;
    h.bus.emit({ type: 'itemCollected', itemId: 'coupon', count: -1, newTotal: 0 });
    expect(h.gain()).toBe(10);
    h.queue();
    expect(h.tick().gain).toBe(15);
  });

  test('rollback restores pending serial and exact live mount; decoder rejects changed rule or bounds', () => {
    const h = harness();
    h.queue();
    expect(() => h.write(() => {
      h.state.totalFrames = 1;
      h.affector.openTimedFrame(1);
      throw new Error('fault');
    })).toThrow('fault');
    expect(h.gain()).toBe(10);
    expect(h.affector.captureTimedEffects(0).pending[0].serial).toBe(1);
    h.tick();
    const saved = h.affector.captureTimedEffects(1);
    const context = { initId: 'I', totalFrames: 1,
      validateBinding: (input: TimedAffectorRequest) => {
        if (input.source.owner[0] !== 'coupon' || input.host.id !== 'coupon' || input.target.kind !== 'root'
          || timedRuleSignature(input.rule) !== timedRuleSignature(FIVE)) throw new Error('InvalidGrantBinding');
      } };
    expect(() => decodeTimedAffectorEffects({ ...saved, nextSerial: 1 }, context)).toThrow('DuplicateOrFutureGrantSerial');
    expect(() => decodeTimedAffectorEffects({ ...saved, rows: [{ ...saved.rows[0], remainingFrames: -1 }] }, context)).toThrow('InvalidFrame');
    expect(() => decodeTimedAffectorEffects({ ...saved, rows: [{ ...saved.rows[0], rule: TWO }] }, context)).toThrow('MissingOrChangedTimedRule');
    expect(() => decodeTimedAffectorEffects({ ...saved, rows: [{ ...saved.rows[0], remainingFrames: 0, junk: 12 }] }, context)).toThrow('InvalidRecordFields');
    expect(() => decodeTimedAffectorEffects({ ...saved, rows: [{ ...saved.rows[0], rule: TWO, ruleSignature: timedRuleSignature(TWO) }] }, context)).toThrow('InvalidGrantBinding');
    expect(() => decodeTimedAffectorEffects({ ...saved, rows: [{ ...saved.rows[0], source: { ...saved.rows[0].source, owner: ['other'] } }] }, context)).toThrow('InvalidGrantBinding');
    expect(() => decodeTimedAffectorEffects({ ...saved, rows: [{ ...saved.rows[0], target: { kind: 'spot', id: 'fake' } }] }, context)).toThrow('GrantTargetNotInRule');
    expect(() => decodeTimedAffectorEffects({ ...saved, rows: [{ ...saved.rows[0], rule: 'coupon-five' }] }, context)).toThrow('InvalidAffectorBundle');
  });
});
