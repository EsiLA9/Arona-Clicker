import { expect, it, vi } from 'vitest';

const owner = { scope: 'InitRun', progressId: 'profile', initId: 'line', worldProgressId: 'run' } as const;
const local = { id: 'fixture:resource:local', owner };
const global = { id: 'fixture:resource:global', owner: { scope: 'Global', progressId: owner.progressId } } as const;
const rates = [{ account: local, perTick: 2 }, { account: global, perTick: 0.5 }] as const;

it('compresses millions of ticks without a number of inspections proportional to elapsed time', async () => {
  const { compressOfflineProduction } = await import('../../src/arona-clicker/services/world/offline-production');
  const read = vi.fn((account: { id: string }) => ({ balance: account.id === local.id ? 10 : 21 }));
  expect(compressOfflineProduction(rates, 0, read)).toEqual([]);
  expect(read).not.toHaveBeenCalled();
  for (const ticks of [1, 10_000, 1_000_000]) {
    read.mockClear();
    expect(compressOfflineProduction(rates, ticks, read)).toEqual([
      { account: local, before: 10, after: 10 + ticks * 2, planned: ticks * 2, actual: ticks * 2 },
      { account: global, before: 21, after: 21 + ticks / 2, planned: ticks / 2, actual: ticks / 2 },
    ]);
    expect(read).toHaveBeenCalledTimes(2);
  }
});

it('separates planned and actual gain, does not deduct at the cap, and rejects overflow as a whole', async () => {
  const { compressOfflineProduction } = await import('../../src/arona-clicker/services/world/offline-production');
  expect(compressOfflineProduction([rates[0]], 10, () => ({ balance: 97, capacity: 100 })))
    .toMatchObject([{ planned: 20, actual: 3, before: 97, after: 100 }]);
  expect(compressOfflineProduction([rates[0]], 10, () => ({ balance: 110, capacity: 100 })))
    .toMatchObject([{ planned: 20, actual: 0, before: 110, after: 110 }]);
  expect(() => compressOfflineProduction(rates, Number.MAX_SAFE_INTEGER + 1, () => ({ balance: 0 }))).toThrow();
  expect(() => compressOfflineProduction([{ ...rates[0], perTick: Number.MAX_VALUE }], 2, () => ({ balance: 0 }))).toThrow();
  expect(() => compressOfflineProduction([rates[0], rates[0]], 1, () => ({ balance: 1 }))).toThrow();
});

it('samples the actual automatic producer without frames, entropy or stats writes, then matches a stable online control', async () => {
  const { GameInstance } = await import('../../src/arona-clicker/runtime/runtime-game-instance');
  const { defaultDatapack } = await import('../../src/arona-clicker/content/default-datapack');
  const { readResourceAt } = await import('../../src/arona-clicker/state/resource-balances');
  const { compressOfflineProduction, bindOfflineAccounts, captureAutomaticProductionRates } = await import('../../src/arona-clicker/services/world/offline-production');
  const game = new GameInstance();
  try {
    game.init([defaultDatapack]);
    const before = structuredClone(game.state);
    const statsBefore = game.statsService.getPersistable();
    const tick = vi.spyOn(game.tickSystem, 'settleSequential');
    const captured = captureAutomaticProductionRates(game.gameNumSystem, game.registry, game.state);
    expect(captured).toContainEqual({ resourceId: 'base:resource:credit', wallet: 'InitRun', perTick: 12 });
    expect(tick).not.toHaveBeenCalled();
    expect(game.state).toEqual(before);
    expect(game.statsService.getPersistable()).toEqual(statsBefore);
    const assignment = bindOfflineAccounts(captured, game.registry, game.state);
    expect(() => bindOfflineAccounts([{ resourceId: 'base:resource:credit', wallet: 'Global', perTick: 12 }],
      game.registry, game.state)).toThrow('OfflineResourceUnavailable');
    const forecast = compressOfflineProduction(assignment, 3, account => ({ balance: readResourceAt(account, game.state) }));
    const controls = [game.tick(), game.tick(), game.tick()];
    expect(controls.every(row => row.status === 'committed')).toBe(true);
    expect(tick).toHaveBeenCalledTimes(3);
    for (const row of forecast) expect(readResourceAt(row.account, game.state)).toBe(row.after);
    // A later facility upgrade must not resample the prior frozen interval.
    const spot = 'base:spot:comms_terminal';
    game.mutations.setSpotLevel(spot, 30);
    expect(game.gameNumSystem.evaluateResourceGain('base:resource:credit', game.state, 'production')).not.toBe(12);
    expect(captured).toContainEqual({ resourceId: 'base:resource:credit', wallet: 'InitRun', perTick: 12 });
  } finally { game.dispose(); }
});
