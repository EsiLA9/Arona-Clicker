import { expect, it, vi } from 'vitest';
import { EventBus } from '../../src/engine/core/event-bus';

type E = { type: 'root'; payload: { getStat: number } } | { type: 'child'; values: number[] } | { type: 'unsupported'; value: unknown };

it('runs necessary rules depth-first and publishes immutable facts in occurrence order', () => {
  const bus = new EventBus<E>(), calls: string[] = [];
  let current = 3;
  bus.on('root', () => {
    calls.push('rule root 1');
    bus.emit({ type: 'child', values: [current] });
    current += 4;
  });
  bus.on('root', () => calls.push('rule root 2'));
  bus.on('child', () => calls.push('rule child'));
  bus.observe('root', e => {
    expect(e.payload.getStat).toBe(3);
    calls.push('obs root 1');
    e.payload.getStat = 98;
  }, 'failing root observer');
  bus.observe('root', e => calls.push('obs root 2 ' + e.payload.getStat));
  bus.observe('child', e => calls.push('obs child ' + e.values.join(',')));
  bus.observeAny(e => calls.push('any ' + e.type));
  const batch = bus.beginObservationBatch();
  bus.emit({ type: 'root', payload: { get getStat() { return current; } } });
  expect(calls).toEqual(['rule root 1', 'rule child', 'rule root 2']);
  expect(batch.facts.map(f => [f.eventType, f.cause])).toEqual([['root', null], ['child', 0]]);
  batch.close();
  expect(batch.publish()).toEqual([expect.objectContaining({ eventIndex: 0, observer: 'failing root observer', code: 'ObserverThrown' })]);
  expect(calls).toEqual(['rule root 1', 'rule child', 'rule root 2', 'obs root 1', 'obs root 2 3', 'any root', 'obs child 3', 'any child']);
  expect(() => batch.publish()).toThrow('InvalidObservationPublication');
});

it.each([() => {}, new Set(['a']), new Uint8Array([5])])('does not turn a non-data observation into a rule failure: %s', value => {
  const bus = new EventBus<E>();
  const rule = vi.fn(), observer = vi.fn(), good = vi.fn();
  bus.on('unsupported', rule);
  bus.observe('unsupported', observer);
  bus.observe('child', good);
  const batch = bus.beginObservationBatch();
  bus.emit({ type: 'unsupported', value });
  bus.emit({ type: 'child', values: [2] });
  batch.close();
  expect(batch.publish()).toEqual([expect.objectContaining({ eventType: 'unsupported', code: 'DeliveryFailed' })]);
  expect(rule).toHaveBeenCalledTimes(1);
  expect(observer).not.toHaveBeenCalled();
  expect(good).toHaveBeenCalledTimes(1);
});

it('does not swallow mandatory rule faults, or emit recursively from an observer', () => {
  const bus = new EventBus<E>();
  const observer = vi.fn();
  const offRule = bus.on('child', () => { throw new Error('Rule failed'); });
  bus.observe('child', observer);
  const dropped = bus.beginObservationBatch();
  expect(() => bus.emit({ type: 'child', values: [] })).toThrow('Rule failed');
  dropped.close();
  expect(observer).not.toHaveBeenCalled();
  offRule();
  bus.observe('child', () => bus.emit({ type: 'child', values: [] }), 'recursive');
  bus.emit({ type: 'child', values: [12] });
  expect(observer).toHaveBeenCalledTimes(1);
  expect(bus.getObservationFailures()).toEqual([expect.objectContaining({ message: 'ObserversCannotEmit', observer: 'recursive' })]);
});

it('takes a new subscription snapshot for each fact and isolates delayed rejections', async () => {
  const bus = new EventBus<E>(), later = vi.fn(), skip = vi.fn();
  bus.observe('child', () => {
    off();
    bus.observe('child', later);
  });
  const off = bus.observe('child', skip);
  bus.observe('child', async () => { throw new Error('delayed'); });
  const batch = bus.beginObservationBatch();
  bus.emit({ type: 'child', values: [] });
  bus.emit({ type: 'child', values: [] });
  batch.close();
  const warnings = batch.publish();
  expect(warnings.map(w => w.code)).toEqual(['UnsupportedAsyncObserver', 'UnsupportedAsyncObserver']);
  expect(skip).not.toHaveBeenCalled();
  expect(later).toHaveBeenCalledTimes(1);
  await Promise.resolve();
  expect(warnings).toHaveLength(2);
  expect(bus.getObservationFailures().filter(w => w.message === 'delayed')).toHaveLength(2);
});

it('attributes host delivery failures to the original committed fact without rerunning a rule', () => {
  const source = new EventBus<E>(), host = new EventBus<E>();
  const originalRule = vi.fn(), forbiddenHostRule = vi.fn(), later = vi.fn();
  source.on('child', originalRule);
  host.on('child', forbiddenHostRule);
  host.observe('child', () => { throw Error('host failed'); }, 'first panel');
  host.observe('child', later);
  source.relayObservations(event => host.publishObservation(event), 'host');
  const batch = source.beginObservationBatch();
  source.emit({ type: 'root', payload: { getStat: 0 } });
  source.emit({ type: 'child', values: [8] });
  expect(later).not.toHaveBeenCalled();
  batch.close();
  expect(batch.publish()).toEqual([expect.objectContaining({
    eventIndex: 1, eventType: 'child', observer: 'host/first panel', code: 'ObserverThrown',
  })]);
  expect(originalRule).toHaveBeenCalledTimes(1);
  expect(later).toHaveBeenCalledTimes(1);
  expect(forbiddenHostRule).not.toHaveBeenCalled();
});
