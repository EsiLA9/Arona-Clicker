import type { Account, Amount, PaymentAuthorization } from '../../arona-clicker/contracts/economy/payment';
import type { CommerceLedgerRow } from '../../arona-clicker/contracts/economy/commerce-history';
import type { CommandOutcome } from '../../arona-clicker/contracts/runtime/command-outcome';
export interface CommerceLabels { nameOf(type: string, id: string): string; }
type Labels = CommerceLabels;
const reasons: Record<string, string> = {
  TermsChanged: '报价已变化，请重新确认', InsufficientFunds: '余额不足', InsufficientResource: '资源不足',
  InsufficientFragments: '本差分碎片不足', InventoryCapacityExceeded: '超过背包容量',
  'sold-out': '库存已售罄', StockInsufficient: '库存不足', locked: '尚未满足购买条件',
  QuantityNotAllowed: '当前数量不符合购买限制', UnknownShopEntry: '商品已不可用',
  ShopUnavailable: '商店在当前场景不可用', ShopNotFound: '商店不可用',
  AlreadyUnlocked: '已经解锁', AlreadyOwned: '已经获得', NotFound: '内容已不可用',
  CommerceDecisionConflict: '这份确认不对应当前报价，请重新核对',
  CommerceDecisionExpired: '这份报价已不可用，请核对现在的价格',
  StaleCommerceBinding: '当前会话已变化，请重新打开报价',
  StaleQuote: '当前会话已变化，请重新打开报价', CommandBusy: '另一笔操作仍在结算',
  GachaRouteUnavailable: '当前抽取点已不可用', PoolUnavailable: '当前卡池无可抽取成员',
  InvalidGachaPool: '卡池规则或成员定义有误', PoolNotFound: '该卡池已不存在', InvalidPullCount: '抽取次数无效',
  Busy: '上一笔操作仍在处理中', CommandStateQuarantined: '当前交易状态待核对，请勿重复提交',
  PoolClosed: '卡池已关闭', NoDrawable: '没有可抽取的成员',
  CommandPreparationFailed: '本次抽取或结算遇到规则错误，未执行这一步',
  InvalidQuantity: '购物数量无效', ConditionNotMet: '尚未满足条件', NotVisible: '当前内容不可用',
};

export function commerceReason(reason: string): string {
  return reasons[reason] ?? '已无法按此条件结算，请重新核对';
}

export function accountLabel(ctx: Labels, account: Account): string {
  return account.kind === 'fragment' ? ctx.nameOf('variant', account.id) + ' 碎片'
    : ctx.nameOf(account.kind, account.id);
}

const absoluteUnits = (amount: Amount): bigint => BigInt(amount.units) * (amount.scale ? 1n : 1000000n);

function decimal(scaled: bigint): string {
  const sign = scaled < 0n ? '−' : '';
  const raw = (scaled < 0n ? -scaled : scaled).toString().padStart(7, '0');
  const tail = raw.slice(-6).replace(/0+$/, '');
  return sign + raw.slice(0, -6) + (tail ? '.' + tail : '');
}

export function paymentFeedback(ctx: Labels, payment?: PaymentAuthorization): string {
  return payment?.accounts.flatMap(({ account, missing, capacityExceeded }) => [
    missing.units !== '0' ? `缺 ${decimal(absoluteUnits(missing))} ${accountLabel(ctx, account)}` : '',
    capacityExceeded ? `${accountLabel(ctx, account)} 超过容量` : '',
  ].filter(Boolean)).join('、') ?? '';
}

export function commerceRejected(ctx: Labels, action: string, reason: string, payment?: PaymentAuthorization): string {
  const difference = paymentFeedback(ctx, payment);
  return `未${action}：${commerceReason(reason)}${difference ? ' · ' + difference : ''}`;
}

export function commerceUnknown(operation: Pick<Extract<CommandOutcome<unknown>, { status: 'indeterminate' }>, 'operationId'>): string {
  return `结算结果待核对，请勿重复提交（${operation.operationId}）`;
}

export function actualCharges(ctx: Labels, rows: readonly { account: Account; debit: Amount }[]): string {
  const totals = new Map<string, { account: Account; total: bigint }>();
  for (const { account, debit } of rows) {
    const key = JSON.stringify([account.kind, account.scope, account.id]);
    const current = totals.get(key);
    totals.set(key, { account, total: (current?.total ?? 0n) + absoluteUnits(debit) });
  }
  return [...totals.values()].filter(value => value.total !== 0n)
    .map(({ account, total }) => `${decimal(total)} ${accountLabel(ctx, account)}`).join('、') || '无';
}

/** Grants and reaction deltas are the actual captured domain writes, not the quoted offer. */
export function commerceLedgerFeedback(ctx: Labels, ledger: readonly CommerceLedgerRow[]): string {
  const other = ledger.flatMap(row => {
    const label = accountLabel(ctx, row.account);
    const reaction = row.reactions.reduce((sum, value) => sum + absoluteUnits(value.signed), 0n);
    return [
      row.delivered.units !== '0' ? `获得 ${decimal(absoluteUnits(row.delivered))} ${label}` : '',
      reaction !== 0n ? `规则结算 ${reaction > 0n ? '+' : ''}${decimal(reaction)} ${label}` : '',
      row.diagnostic ? `${label} 余额 ${decimal(absoluteUnits(row.after))}，另有不可归因变动` : '',
    ].filter(Boolean);
  });
  return ['实付 ' + actualCharges(ctx, ledger.map(row => ({ account:row.account, debit:row.charged }))), ...other].join(' · ');
}
