import type { Account, AccountFact } from '../../contracts/economy/payment';
import type { PlayerState } from '../../types/state';
import { PaymentFault } from './payment-authorization';
import { progressOwner } from '../../state/progress-owner';
import { resolveResourceAddress, readResourceAt, type WalletOwner, type ResourceWalletDefinitions } from '../../state/resource-balances';

export type PaymentAddress = Readonly<{ account: Account; owner: WalletOwner }>;

export function bindPaymentAccount(
  definitions: ResourceWalletDefinitions, state: Readonly<PlayerState>, account: Account,
): PaymentAddress {
  if (account.kind === 'resource') {
    const expected = definitions.resourceWalletOf(account.id);
    if (!expected || account.scope !== (expected === 'Global' ? 'global' : 'init')) {
      throw new PaymentFault('InvalidResourceAccount');
    }
    const resource = resolveResourceAddress(definitions, account.id, state);
    if (!resource) throw new PaymentFault('NoPaymentWorld');
    return { account: Object.freeze({ ...account }), owner: resource.owner };
  }
  const owner = progressOwner(state, account.scope === 'global' ? 'Global' : 'InitRun');
  if (!owner || owner.scope === 'Init') throw new PaymentFault('NoPaymentWorld');
  return { account: Object.freeze({ ...account }), owner };
}

export function readPaymentAccount(
  state: Readonly<PlayerState>,
  address: PaymentAddress,
  itemCapacity?: (itemId: string) => number | undefined,
): AccountFact {
  const { account, owner } = address;
  switch (account.kind) {
    case 'resource':
      return { rawBefore: readResourceAt({ id: account.id, owner }, state) };
    case 'fragment':
      return { rawBefore: state.fragments?.[account.id] ?? 0 };
    case 'item': {
      const capacity = itemCapacity?.(account.id);
      if (itemCapacity && capacity === undefined) throw new PaymentFault('UnknownPaymentItem');
      return { rawBefore: state.inventory[account.id] ?? 0, ...(capacity === undefined ? {} : { capacity }) };
    }
  }
}

export function paymentBlocker(accounts: readonly { missing: { units: string }; capacityExceeded: boolean }[]): string {
  return accounts.some(account => account.missing.units !== '0') ? 'InsufficientFunds' : 'InventoryCapacityExceeded';
}
