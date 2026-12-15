import type { Account, AccountFact } from '../../contracts/economy/payment';
import type { PlayerState } from '../../types/state';
import { PaymentFault } from './payment-authorization';

export function readPaymentAccount(
  state: Readonly<PlayerState>,
  account: Account,
  itemCapacity?: (itemId: string) => number | undefined,
): AccountFact {
  if (account.scope === 'init' && !state.activeInit) throw new PaymentFault('NoPaymentWorld');
  switch (account.kind) {
    case 'resource':
      return { rawBefore: (account.scope === 'global' ? state.globalResources : state.resources)?.[account.id] ?? 0 };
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
