import type {
  Account, AccountFact, Amount, AccountSettlement, PaymentAuthorization, PaymentRow,
} from '../../contracts/economy/payment';
import type { ResourceWalletDefinitions } from '../../state/resource-balances';

export function resourceAccount(definitions: ResourceWalletDefinitions, id: string): Account {
  const wallet = definitions.resourceWalletOf(id);
  if (!wallet) throw new PaymentFault('UnknownPaymentResource');
  return { kind: 'resource', scope: wallet === 'Global' ? 'global' : 'init', id };
}

export function itemAccount(id: string): Account {
  return { kind: 'item', scope: 'init', id };
}

export function accountKey(a: Account): string { return JSON.stringify([a.scope, a.kind, a.id]); }

export class PaymentFault extends Error {
  constructor(readonly code: string) { super(code); }
}

type Decimal = { coefficient: bigint; scale: number };

function parse(value: number): Decimal {
  if (!Number.isFinite(value) || value < 0) throw new PaymentFault('InvalidAmount');
  const [mantissa, exponent] = value.toString().split('e');
  const [integer, fraction = ''] = mantissa.split('.');
  let coefficient = BigInt(integer + fraction);
  let scale = fraction.length - Number(exponent ?? 0);
  if (scale < 0) {
    coefficient *= 10n ** BigInt(-scale);
    scale = 0;
  }
  return { coefficient, scale };
}

function scaleOf(account: Account): 0 | 6 { return account.kind === 'resource' ? 6 : 0; }
function amount(units: bigint, scale: 0 | 6): Amount { return { units: units.toString(), scale }; }

function cleanId(value: string): boolean {
  return typeof value === 'string' && value.length > 0 && value === value.trim()
    && value !== '__proto__' && value !== 'constructor' && value !== 'prototype';
}

function validAccount(account: Account): boolean {
  return cleanId(account.id)
    && (account.kind === 'resource' ? (account.scope === 'global' || account.scope === 'init')
      : account.kind === 'item' ? account.scope === 'init'
      : account.kind === 'fragment' && (account.scope === 'global' || account.scope === 'init'));
}

export function quoteAmount(account: Account, raw: number): Amount {
  if (!validAccount(account)) throw new PaymentFault('InvalidAccount');
  const scale = scaleOf(account);
  if (!scale && (!Number.isSafeInteger(raw) || raw < 0)) throw new PaymentFault('InvalidCount');
  const value = parse(raw);
  if (value.scale <= scale) return amount(value.coefficient * 10n ** BigInt(scale - value.scale), scale);
  const denominator = 10n ** BigInt(value.scale - scale);
  const units = (value.coefficient + denominator / 2n) / denominator;
  if (raw > 0 && units === 0n) throw new PaymentFault('BelowPriceUnit');
  return amount(units, scale);
}

export function paymentRow(
  fields: Omit<PaymentRow, 'unit'>, raw: number,
): PaymentRow {
  if (!Number.isSafeInteger(fields.quantity) || fields.quantity < 1) throw new PaymentFault('InvalidQuantity');
  return { ...fields, unit: quoteAmount(fields.account, raw) };
}

function available(raw: number, scale: 0 | 6) {
  if (!scale && (!Number.isSafeInteger(raw) || raw < 0)) throw new PaymentFault('InvalidBalance');
  const decimal = parse(raw);
  const rescale = 10n ** BigInt(Math.abs(decimal.scale - scale));
  if (decimal.scale <= scale) return { units: decimal.coefficient * rescale, residue: 0n, rescale: 1n, scale };
  return {
    units: decimal.coefficient / rescale,
    residue: decimal.coefficient % rescale,
    rescale,
    scale: decimal.scale,
  };
}

/** Same available units as a quote. Signed balances occur only in rule evidence. */
export function ledgerBalance(account: Account, raw: number): Amount {
  const scale = scaleOf(account);
  const units = available(Math.abs(raw), scale).units;
  return amount(raw < 0 ? -units : units, scale);
}

export function numericAmount(value: Amount): number {
  return Number(value.units + 'e-' + value.scale);
}

function checkedBalance(
  before: ReturnType<typeof available>, after: bigint, scale: 0 | 6,
): number {
  const value = Number((after * before.rescale + before.residue).toString() + 'e-' + before.scale);
  if (!Number.isFinite(value) || (!scale && !Number.isSafeInteger(value))) throw new PaymentFault('BalanceOverflow');
  if (available(value, scale).units !== after) throw new PaymentFault('PrecisionLoss');
  return value;
}

export function authorizePayment(
  lines: readonly PaymentRow[],
  readAccount: (account: Account) => AccountFact,
): PaymentAuthorization {
  const totals = new Map<string, { account: Account; debit: bigint; credit: bigint }>();
  for (const line of lines) {
    const { account, unit, quantity, flow } = line;
    if (!validAccount(account) || unit.scale !== scaleOf(account) || !/^(0|[1-9][0-9]*)$/.test(unit.units)) {
      throw new PaymentFault('InvalidAccountAmount');
    }
    if (!Number.isSafeInteger(quantity) || quantity < 1 || (flow !== 'debit' && flow !== 'grant')) {
      throw new PaymentFault('InvalidQuantity');
    }
    const key = accountKey(account);
    let total = totals.get(key);
    if (!total) totals.set(key, total = { account, debit: 0n, credit: 0n });
    total[flow === 'debit' ? 'debit' : 'credit'] += BigInt(unit.units) * BigInt(quantity);
  }
  const accounts: AccountSettlement[] = [];
  for (const { account, debit, credit } of totals.values()) {
    const { rawBefore, capacity: rawCapacity } = readAccount(account);
    const scale = scaleOf(account);
    const before = available(rawBefore, scale);
    const capacity = rawCapacity === undefined ? undefined : available(rawCapacity, scale).units;
    const missing = before.units < debit ? debit - before.units : 0n;
    const after = before.units - debit + credit;
    const capacityExceeded = capacity !== undefined && missing === 0n && after > capacity;
    accounts.push({
      account, rawBefore, before: amount(before.units, scale), debit: amount(debit, scale), credit: amount(credit, scale),
      missing: amount(missing, scale), capacityExceeded,
      rawAfterDebit: missing ? null : checkedBalance(before, before.units - debit, scale),
      rawAfter: missing || capacityExceeded ? null : checkedBalance(before, after, scale),
      after: missing || capacityExceeded ? null : amount(after, scale),
      ...(capacity === undefined ? {} : { capacity: amount(capacity, scale) }),
    });
  }
  return { accounts, payable: accounts.every(account => account.rawAfter !== null) };
}
