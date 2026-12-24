import { expect, test } from 'vitest';
import type { TickState } from '../../../src/engine/contracts/state-query';
import { TickSystem } from '../../../src/engine/system/tick-system';

test('credit each resource and publish its fact before reading the next yield', () => {
  const state: TickState = { totalFrames: 12, resources: { A: 0 }, flags: {}, spotLevels: {} };
  const events: string[] = [];
  const frame = new TickSystem(
    { emit(event) { events.push(`fact:${event.resource}:${event.amount}`); } },
    {
      getResources() { return ['A', 'skip', 'B']; },
      evaluateResourceGain(id, current, purpose) {
        events.push(`read:${id}:${purpose}`);
        return id === 'A' ? 10 : id === 'skip' ? 0 : current.resources.A;
      },
    },
    {
      produceResource(id, gross) {
        const net = Math.min(4, gross);
        state.resources[id] = net;
        events.push(`credit:${id}:${net}`);
        return net;
      },
    },
  );
  expect(() => frame.settleSequential(state, 11)).toThrow('ProductionFrameOutOfScope');
  expect(events).toEqual([]);
  expect(frame.settleSequential(state, 12)).toEqual([
    { scope: 'resource', frame: 12, resource: 'A', amount: 4 },
    { scope: 'resource', frame: 12, resource: 'B', amount: 4 },
  ]);
  expect(events).toEqual(['read:A:production', 'credit:A:4', 'fact:A:4', 'read:skip:production',
    'read:B:production', 'credit:B:4', 'fact:B:4']);
});
