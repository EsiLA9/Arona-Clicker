import { authorizePayment, itemAccount, numericAmount, paymentRow, PaymentFault, resourceAccount } from './payment-authorization';
import type { PaymentOptionDef } from '../../../data-services/contracts/cost';
import type { ConditionSystem } from '../../../engine/expression/condition-system';
import type { ValueSystem } from '../../../engine/expression/value-system';
import type { AronaClickerState } from '../../types/state';

import type { ResourceWalletDefinitions } from '../../state/resource-balances';

export type PaymentOptionStatus = 'available' | 'condition-failed' | 'insufficient' | 'invalid';

export interface PaymentCostView {
  type: 'resource' | 'item';
  id: string;
  required: number;
  owned: number;
  missing: number;
}

export interface PaymentOptionView {
  id: string;
  label: string;
  conditionMet: boolean;
  affordable: boolean;
  status: PaymentOptionStatus;
  costs: readonly PaymentCostView[];
  resourceCosts: Readonly<Record<string, number>>;
  itemCosts: Readonly<Record<string, number>>;
}

export type PaymentSelection =
  | { ok: true; option: PaymentOptionView }
  | { ok: false; error: 'not-declared' | 'no-route' | 'option-required' | 'option-not-found' | 'condition-failed' | 'insufficient' | 'invalid'; options: readonly PaymentOptionView[] };

export interface PaymentServiceOptions {
  resourceDefinitions: ResourceWalletDefinitions;
  values: ValueSystem;
  conditions: ConditionSystem;
  getResourceAmount: (resourceId: string) => number;
}

/** 费用方案的纯解析与选择；不写 PlayerState，不发事件。 */
export class PaymentService {
  constructor(private readonly opts: PaymentServiceOptions) {}

  evaluate(options: readonly PaymentOptionDef[], state: AronaClickerState): readonly PaymentOptionView[] {
    return options.map((option, index) => {
      const conditionMet = !option.condition || this.opts.conditions.evaluateGroup(option.condition, state);
      let costs: PaymentCostView[] = [];
      const resourceCosts: Record<string, number> = {};
      const itemCosts: Record<string, number> = {};
      let invalid = false;
      let affordable = false;
      try {
        const lines = option.costs.map(cost => paymentRow({
          account: cost.type === 'resource' ? resourceAccount(this.opts.resourceDefinitions, cost.resourceId) : itemAccount(cost.itemId),
          lineId: option.id, quantity: 1, origin: 'price', flow: 'debit',
        }, this.opts.values.evaluate(cost.amount, state)));
        const authorization = authorizePayment(lines, account => ({
          rawBefore: account.kind === 'resource' ? this.opts.getResourceAmount(account.id) : state.inventory[account.id] ?? 0,
        }));
        costs = authorization.accounts.map(row => {
          const id = row.account.id;
          const type = row.account.kind === 'resource' ? 'resource' : 'item';
          const required = numericAmount(row.debit);
          if (type === 'resource') resourceCosts[id] = required;
          else itemCosts[id] = required;
          return { type, id, required, owned: row.rawBefore, missing: numericAmount(row.missing) };
        });
        affordable = authorization.payable;
      } catch (error) {
        if (!(error instanceof PaymentFault)) throw error;
        invalid = true;
      }
      const status: PaymentOptionStatus = !conditionMet
        ? 'condition-failed'
        : invalid
          ? 'invalid'
          : affordable ? 'available' : 'insufficient';
      return {
        id: option.id,
        label: option.label ?? `支付方案 ${index + 1}`,
        conditionMet,
        affordable,
        status,
        costs,
        resourceCosts,
        itemCosts,
      };
    });
  }

  select(
    options: readonly PaymentOptionDef[],
    state: AronaClickerState,
    optionId?: string,
    emptyError: 'not-declared' | 'no-route' = 'not-declared',
  ): PaymentSelection {
    const views = this.evaluate(options, state);
    if (views.length === 0) return { ok: false, error: emptyError, options: views };
    if (optionId !== undefined) {
      const selected = views.find(option => option.id === optionId);
      if (!selected) return { ok: false, error: 'option-not-found', options: views };
      return selected.status === 'available'
        ? { ok: true, option: selected }
        : { ok: false, error: this.errorOf(selected.status), options: views };
    }
    const available = views.filter(option => option.status === 'available');
    if (available.length > 1) return { ok: false, error: 'option-required', options: views };
    if (available.length === 1) return { ok: true, option: available[0] };
    const condition = views.find(option => option.status === 'condition-failed');
    if (views.some(option => option.status === 'invalid')) return { ok: false, error: 'invalid', options: views };
    if (views.some(option => option.status === 'insufficient')) return { ok: false, error: 'insufficient', options: views };
    return { ok: false, error: condition ? 'condition-failed' : 'option-not-found', options: views };
  }

  private errorOf(status: PaymentOptionStatus): Exclude<PaymentSelection, { ok: true }>['error'] {
    if (status === 'condition-failed') return 'condition-failed';
    if (status === 'insufficient') return 'insufficient';
    if (status === 'invalid') return 'invalid';
    return 'option-not-found';
  }
}
