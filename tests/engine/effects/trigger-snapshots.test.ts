import { expect, test } from 'vitest';
import type { Effect, TriggerDef } from '../../../src/engine/types';
import type { TriggerState } from '../../../src/engine/contracts/state-query';
import { EventBus } from '../../../src/engine/core/event-bus';
import { EffectEngine } from '../../../src/engine/effect/effect-engine';
import { TriggerSystem } from '../../../src/engine/effect/trigger-system';
import { ConditionSystem } from '../../../src/engine/expression/condition-system';

const def = (id: string, label: string, once?: boolean): TriggerDef =>
  ({ id, on: { kind: 'resource', resource: 'X' }, effects: [{ op: 'setFlag', target: label, value: 'set' }], once });

function harness(write?: (effect: Effect, bus: EventBus) => void) {
  const bus = new EventBus();
  const visits: string[] = [];
  const state: TriggerState = {
    activeInit: 'I', resources: {}, flags: {}, spotLevels: {}, spotManagers: {}, unlockedEnhancements: [], storyLog: [],
  };
  const effects = new EffectEngine({
    applyEffects(batch) {
      for (const effect of batch) {
        visits.push(effect.target);
        write?.(effect, bus);
      }
    },
    changeResource: () => 0,
  });
  const conditions = new ConditionSystem();
  const triggers = new TriggerSystem(bus, conditions, effects);
  triggers.setState(state);
  const fire = () => bus.emit({ type: 'resourceChanged', resource: 'X', delta: 1, oldValue: 0, newValue: 1 });
  return { state, bus, triggers, fire, visits, conditions };
}

test('fact-entry ticket snapshot excludes registrations added by maintenance; child gets a fresh snapshot', () => {
  let reentered = false;
  const { bus, triggers, fire, visits } = harness((effect, events) => {
    if (effect.target === 'A' && !reentered) {
      reentered = true;
      events.emit({ type: 'resourceChanged', resource: 'X', delta: 1, oldValue: 1, newValue: 2 });
    }
  });
  triggers.load([def('A', 'A', false), def('B', 'old-B', false)]);
  const [key] = [JSON.stringify(['global', 'B'])];
  const stale = triggers.ticketOf(key)!;
  let replaced = false;
  bus.on('resourceChanged', () => {
    if (replaced) return;
    replaced = true;
    expect(triggers.withdrawTicket(stale)).toBe(true);
    triggers.mountForOrigin(def('B', 'new-B', false), { kind: 'global', id: 'B', order: 1 });
    triggers.mountForOrigin(def('C', 'C', false), { kind: 'global', id: 'C', order: 2 });
  });
  fire();
  expect(visits).toEqual(['A', 'A', 'new-B', 'C']);
  expect(triggers.withdrawTicket(stale)).toBe(false);
});

test('ordinary once is reserved against recursive consumption; stable origins separate same local ID', () => {
  const { bus, triggers, visits, state, fire } = harness((effect, events) => {
    if (effect.target === 'outer') events.emit({ type: 'resourceChanged', resource: 'X', delta: 1, oldValue: 1, newValue: 2 });
  });
  triggers.load([def('shared', 'outer')]);
  triggers.mountForOrigin(def('shared', 'init'), { kind: 'init', initId: 'I', id: 'shared', order: 0 }, 'current');
  const delivered: number[] = [];
  bus.observe('resourceChanged', event => delivered.push(event.newValue), 'test');
  const observation = bus.beginObservationBatch();
  fire();
  observation.close();
  expect(delivered).toEqual([]);
  expect(visits).toEqual(['outer', 'init']);
  expect(state.triggersCompleted).toEqual([
    JSON.stringify(['trigger', 'init', 'I', 'shared']),
    JSON.stringify(['trigger', 'global', 'shared']),
  ]);
  observation.publish();
  expect(delivered).toEqual([1, 2]);
  fire();
  expect(visits).toEqual(['outer', 'init']);
});

test('rollback restores exact previous tokens and order without reissuing old registrations', () => {
  const { triggers, visits, fire } = harness();
  triggers.load([def('A', 'A', false), def('B', 'B', false)]);
  const key = JSON.stringify(['global', 'A']);
  const old = triggers.ticketOf(key)!;
  const draft = triggers.beginRegistrationDraft();
  expect(triggers.withdrawTicket(old)).toBe(true);
  const temporary = triggers.mountForOrigin(def('A', 'temporary', false), { kind: 'global', id: 'A', order: 0 });
  draft.rollback();
  expect(triggers.ticketOf(key)).toEqual(old);
  expect(triggers.withdrawTicket(temporary)).toBe(false);
  fire();
  expect(visits).toEqual(['A', 'B']);
  const beforeScope = triggers.ticketOf(key)!;
  let epoch = 2;
  triggers.setScopeEpoch(() => epoch);
  const before = triggers.ticketOf(key)!;
  epoch += 1;
  expect(triggers.withdrawTicket(before)).toBe(false);
  expect(triggers.withdrawTicket(beforeScope)).toBe(false);
});

test('phase rejects malformed definitions and absence flag compares actual 0, no inversion', () => {
  const { triggers, conditions, state } = harness();
  expect(() => triggers.load([{ id: '', on: { kind: 'tick' }, effects: [] }])).toThrow('TriggerMissingId');
  expect(() => triggers.load([{ id: 'bad', on: { kind: 'tick', every: 0 }, effects: [] }])).toThrow('TriggerInvalidEvery');
  expect(conditions.evaluate({ target: 'flag', key: 'held', comparator: '==', value: 0 }, state)).toBe(true);
  state.flags.held = '0'; // nonempty flag text is presence, not a numeric value
  expect(conditions.evaluate({ target: 'flag', key: 'held', comparator: '==', value: 0 }, state)).toBe(false);
});

test('nonterminating changed-value cascade faults rather than quietly truncating', () => {
  let next = 1;
  const { triggers, fire } = harness((effect, events) => {
    if (effect.target === 'loop') events.emit({ type: 'resourceChanged', resource: 'X', delta: 1, oldValue: next, newValue: ++next });
  });
  triggers.load([def('repeat', 'loop', false)]);
  expect(fire).toThrow('EventRuleBudgetExceeded');
  expect(next).toBe(33);
});
