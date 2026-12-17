import { expect, it } from 'vitest';
const local = { resourceWalletOf: () => 'InitRun' as const };
import {
  accountKey, authorizePayment, itemAccount, numericAmount, paymentRow, resourceAccount,
} from '../../src/arona-clicker/services/economy/payment-authorization';
import type { Account } from '../../src/arona-clicker/contracts/economy/payment';

function row(account: Account, amount: number, flow: 'debit' | 'grant' = 'debit', quantity = 1) {
  return paymentRow({ account, lineId: 'row', quantity, origin: flow === 'debit' ? 'price' : 'offer', flow }, amount);
}

it('separates gross available money from even a full refund on the same currency', () => {
  const credit = resourceAccount(local, 'credit');
  const plan = [row(credit, 10), row(credit, 10), row(credit, 20, 'grant')];
  expect(authorizePayment(plan, () => ({ rawBefore: 15 }))).toMatchObject({
    payable: false, accounts: [{ missing: { units: '5000000', scale: 6 }, rawAfter: null }],
  });
  expect(authorizePayment(plan, () => ({ rawBefore: 20 }))).toMatchObject({
    payable: true, accounts: [{ debit: { units: '20000000' }, credit: { units: '20000000' }, rawAfter: 20 }],
  });
});

it('separates same-text items and resources, and validates capacity after authorization', () => {
  const resource = resourceAccount(local, 'same'), item = itemAccount('same');
  expect(accountKey(resource)).not.toEqual(accountKey(item));
  const plan = [row(resource, 1), row(item, 2), row(item, 2, 'grant')];
  expect(authorizePayment(plan, account => ({ rawBefore: account.kind === 'item' ? 1 : 9, capacity: 2 }))).toMatchObject({
    payable: false, accounts: [{ capacityExceeded: true }, { missing: { units: '1' } }],
  });
  expect(authorizePayment(plan, account => ({ rawBefore: account.kind === 'item' ? 2 : 9,
    ...(account.kind === 'item' ? { capacity: 2 } : {}) }))).toMatchObject({
    payable: true, accounts: [{ rawAfter: 8 }, { rawAfter: 2 }],
  });
});

it('uses exact decimal units, preserves nonspendable residue, rejects an unavailable unit', () => {
  const resource = resourceAccount(local, 'credit');
  let plan = authorizePayment([row(resource, 0.1, 'debit', 3)], () => ({ rawBefore: 0.3 }));
  expect(plan.accounts[0]?.rawAfter).toBe(0);
  expect(numericAmount(plan.accounts[0]!.debit)).toBe(0.3);
  plan = authorizePayment([row(resource, 20)], () => ({ rawBefore: 20.0000004 }));
  expect(plan.accounts[0]?.rawAfter).toBe(4e-7);
  expect(authorizePayment([row(resource, 20)], () => ({ rawBefore: 19.9999999 }))).toMatchObject({
    payable: false, accounts: [{ missing: { units: '1', scale: 6 } }],
  });
  expect(() => row(resource, 1e-7)).toThrow('BelowPriceUnit');
  expect(() => row(itemAccount('credit'), 0.5, 'debit', 2)).toThrow('InvalidCount');
  expect(() => authorizePayment([row(resource, 1)], () => ({ rawBefore: 1e20 }))).toThrow('PrecisionLoss');
});
