import type { WitnessFact } from '../../../engine/contracts/witness';
import type { CommerceLedgerRow } from '../../contracts/economy/commerce-history';
import type { Account, Amount, PaymentAuthorization } from '../../contracts/economy/payment';
import { accountKey, ledgerBalance } from './payment-authorization';

type Row = {
  account: Account; before: Amount; charged: Amount; delivered: Amount; afterDirect: Amount;
  reactions: CommerceLedgerRow['reactions'][number][];
  expected: bigint; unproven: boolean;
};

/** Ledger observes real writes after the direct phase; it never evaluates rules or infers their effects. */
export class PaymentReactionLedger {
  private readonly rows = new Map<string, Row>();
  private order = 0;

  constructor(payment: PaymentAuthorization) {
    for (const source of payment.accounts) {
      if (!source.after) throw new Error('CannotProveUnsettledPayment');
      this.rows.set(accountKey(source.account), {
        account: source.account, before: source.before, charged: source.debit, delivered: source.credit,
        afterDirect: source.after, reactions: [], expected: BigInt(source.after.units), unproven: false,
      });
    }
  }

  record(account: Account, oldValue: number, newValue: number, fact: WitnessFact | undefined): void {
    const before = ledgerBalance(account,oldValue), after = ledgerBalance(account,newValue);
    const unitsBefore = BigInt(before.units), unitsAfter = BigInt(after.units);
    if (unitsBefore === unitsAfter) return;
    const key = accountKey(account);
    let row = this.rows.get(key);
    if (!row) {
      const zero = { units:'0', scale:before.scale };
      row = { account, before, charged:zero, delivered:zero, afterDirect:before, reactions:[],
        expected:unitsBefore, unproven:false };
      this.rows.set(key,row);
    }
    if (row.expected !== unitsBefore || !fact) row.unproven = true;
    if (fact) row.reactions.push({
      order:this.order++, fact, before, after,
      signed:{ units:(unitsAfter - unitsBefore).toString(), scale:before.scale },
    });
    row.expected = unitsAfter;
  }

  finish(read: (account: Account) => number): readonly CommerceLedgerRow[] {
    return [...this.rows.values()].map(({account,before,charged,delivered,afterDirect,reactions,expected,unproven}) => {
      const after = ledgerBalance(account,read(account));
      return {
        account, before, charged, delivered, afterDirect, reactions, after,
        ...(unproven || BigInt(after.units) !== expected ? { diagnostic:'UnattributedAccountChange' as const } : {}),
      };
    });
  }
}
