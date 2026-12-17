import type { GameNumState } from '../../../engine/contracts/state-query';
import type { GameNumSystem } from '../../../engine/expression/game-num';
import type { FrozenProductionRate } from '../../contracts/runtime/offline-production';
import { resolveResourceAddress, type ResourceAddress, type ResourceWalletDefinitions } from '../../state/resource-balances';
import type { OwnerState } from '../../state/progress-owner';
import { projectProductionCredit } from '../economy/production-credit';

export type OfflineAccountRate = Readonly<{ account: ResourceAddress; perTick: number }>;
export type OfflineProductionRow = Readonly<{
  account: ResourceAddress;
  before: number;
  after: number;
  planned: number;
  actual: number;
}>;

/** Reads the same committed automatic-output tree as Tick, without a frame or a witness writer. */
export function captureAutomaticProductionRates(
  numbers: Pick<GameNumSystem, 'getResources' | 'evaluateResourceGain'>,
  wallets: ResourceWalletDefinitions, state: Readonly<GameNumState>,
): readonly FrozenProductionRate[] {
  const result: FrozenProductionRate[] = [];
  for (const resourceId of numbers.getResources()) {
    const perTick = numbers.evaluateResourceGain(resourceId, state, 'production');
    if (!Number.isFinite(perTick)) throw new Error('InvalidOfflineRate:' + resourceId);
    if (perTick <= 0) continue;
    const wallet = wallets.resourceWalletOf(resourceId);
    if (!wallet) throw new Error('OfflineResourceUnavailable:' + resourceId);
    result.push(Object.freeze({ resourceId, wallet, perTick }));
  }
  return Object.freeze(result);
}

/** A saved wallet label cannot substitute for the currently resolved account owner. */
export function bindOfflineAccounts(
  rates: readonly FrozenProductionRate[], wallets: ResourceWalletDefinitions, state: Readonly<OwnerState>,
): readonly OfflineAccountRate[] {
  return rates.map(({ resourceId, perTick, wallet }) => {
    const account = resolveResourceAddress(wallets, resourceId, state);
    if (!account || account.owner.scope !== wallet) throw new Error('OfflineResourceUnavailable:' + resourceId);
    return { account, perTick };
  });
}

/** One bounded pass over established wallets, not over time or frames. */
export function compressOfflineProduction(
  rates: readonly OfflineAccountRate[], ticks: number,
  read: (account: ResourceAddress) => Readonly<{ balance: number; capacity?: number }>,
): readonly OfflineProductionRow[] {
  if (!Number.isSafeInteger(ticks) || ticks < 0) throw new Error('InvalidOfflineTickCount');
  if (!ticks) return [];
  const seen = new Set<string>();
  return rates.map(({ account, perTick }) => {
    if (!Number.isFinite(perTick) || perTick <= 0) throw new Error('InvalidOfflineRate:' + account.id);
    const owner = account.owner;
    const key = JSON.stringify([account.id, owner.progressId, owner.scope,
      ...(owner.scope === 'InitRun' ? [owner.initId, owner.worldProgressId] : [])]);
    if (seen.has(key)) throw new Error('DuplicateOfflineAccount:' + account.id);
    seen.add(key);
    const { balance, capacity } = read(account);
    return { account, ...projectProductionCredit(account.id, balance, perTick * ticks, capacity) };
  });
}
