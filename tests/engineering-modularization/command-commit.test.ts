import { expect, it, vi } from 'vitest';
import { EventBus } from '../../src/engine/core/event-bus';
import { StatsService } from '../../src/engine/stats/stats';
import { StateMutationService } from '../../src/arona-clicker/state/state-mutation-service';
import { createDefaultState } from '../../src/arona-clicker/state/state-factory';
import { ready } from '../../src/arona-clicker/runtime/command-commit';

function create() {
  const bus = new EventBus();
  const stats = new StatsService();
  const state = createDefaultState();
  state.activeInit = "example";
  state.worldProgressId = "example-run";
  const mutations = new StateMutationService(bus, { resourceWalletOf: () => 'InitRun' }, stats);
  mutations.setState(state);
  stats.setState(state);
  return { bus, state, stats, mutations, command: mutations.commandCommit };
}

it('releases a failed draft of actual resource, inventory, nested rules and stats', () => {
  const { bus, state, stats, mutations, command } = create();
  const observer = vi.fn();
  bus.observeAny(observer);
  bus.on('resourceChanged', () => {
    expect(state.resources.credit).toBeUndefined();
    expect(mutations.stateForRules().resources.credit).toBe(15);
    expect(stats.getSnapshot().global.produced.credit).toBe(15);
    mutations.addItem('item', 2);
  });
  const off = bus.on('itemCollected', () => { throw Error('mandatory rule failed'); });
  const run = () => command.execute('grant', ctx => {
    mutations.changeResource('credit', 15);
    return ready(ctx.facts());
  });
  expect(run()).toMatchObject({ status: 'rejected', category: 'rule-fault', diagnostic: { message: 'mandatory rule failed' } });
  expect(state.resources.credit).toBeUndefined();
  expect(state.inventory.item).toBeUndefined();
  expect(stats.getSnapshot().global.produced.credit).toBeUndefined();
  expect(observer).not.toHaveBeenCalled();
  off();
  expect(run()).toMatchObject({ status: 'committed', result: [
    { type: 'resourceChanged', sequence: 0, cause: null },
    { type: 'itemCollected', sequence: 1, cause: 0 },
  ] });
  expect(state.resources.credit).toBe(15);
  expect(state.inventory.item).toBe(2);
  expect(observer).toHaveBeenCalledTimes(2);
});

it('makes the result inspectable before either observer runs, without granting rights to reenter', () => {
  const { bus, state, mutations, command } = create();
  let operationId = '';
  const observer = vi.fn();
  bus.observe('resourceChanged', () => {
    expect(state.resources.credit).toBe(15);
    expect(command.lookup(operationId)).toMatchObject({ state: 'committed', delivery: 'notifying', result: 15 });
    expect(command.execute('nested', () => ready(0))).toMatchObject({ status: 'rejected', reason: 'Busy' });
    throw Error('view only');
  });
  bus.observe('resourceChanged', observer);
  const result = command.execute('grant', ctx => {
    operationId = ctx.operationId;
    return ready(mutations.changeResource('credit', 15));
  });
  expect(result).toMatchObject({ status: 'committed', operationId, result: 15, notificationWarnings: [
    { message: 'view only', code: 'ObserverThrown' },
  ] });
  expect(observer).toHaveBeenCalledTimes(1);
  expect(command.lookup(operationId)).toMatchObject({ state: 'committed', delivery: 'complete' });
});

it('quarantines a partially installed result, without misreporting zero writes', () => {
  const { bus, state, mutations, command } = create();
  const observer = vi.fn();
  bus.observeAny(observer);
  command.addParticipant(() => ({ install() { throw new Error('installation interrupted'); }, discard() {} }));
  const outcome = command.execute('grant', () => ready(mutations.changeResource('credit', 3)));
  expect(outcome).toMatchObject({ status: 'indeterminate', reason: 'installation interrupted' });
  if (outcome.status !== 'indeterminate') throw Error('Expected to quarantine');
  expect(command.lookup(outcome.operationId)).toMatchObject({ state: 'indeterminate' });
  expect(state.resources.credit).toBe(3);
  expect(command.isQuarantined).toBe(true);
  expect(command.execute('retry', () => ready(mutations.changeResource('credit', 3)))).toMatchObject({
    status: 'rejected', reason: 'CommandStateQuarantined',
  });
  expect(state.resources.credit).toBe(3);
  expect(observer).not.toHaveBeenCalled();
});
