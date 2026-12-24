import type { GrowthEstimate, SpotGrowthPreview } from '../../../arona-clicker/contracts/world/spot-query';
import type { TooltipFormatting } from './tooltip-read-context';
import { formatEconomyAmount } from './economy-format';

function estimateText(estimate: GrowthEstimate): string {
  if (estimate.kind === 'ready') return '现在可支付';
  if (estimate.kind === 'ticks') return `按当前产率约 ${formatEconomyAmount(estimate.milliseconds / 1_000)} 秒（${formatEconomyAmount(estimate.ticks)} Tick）`;
  return {
    'condition': '其他条件尚未满足',
    'invalid-price': '当前价格无效',
    'variable-price': '价格或条件会变，暂不能估时',
    'item-shortage': '需先取得缺少的物品',
    'variable-rate': '存在动态生产或规则，暂不能估时',
    'zero-rate': '当前没有可用的持续产量',
    'outside-estimate': '缺口太大，暂不能可靠估时',
  }[estimate.reason];
}

export function renderGrowth(ctx: TooltipFormatting, preview: SpotGrowthPreview): string {
  const label = preview.action === 'unlock' ? '获取 Lv.1' : `升级 Lv.${preview.targetLevel}`;
  const summary = preview.blockedBy === 'cap' ? '已达等级上限'
    : preview.blockedBy === 'condition' ? '等级条件未满足'
    : preview.blockedBy === 'no-route' ? '没有声明可用方案' : '';
  const payments = preview.options.map(({ quote, estimate }) => `<div class="info-row" data-ui-key="price:${ctx.escapeHtml(quote.id)}">
    <span>${ctx.escapeHtml(quote.label)}</span><span>
    ${quote.costs.length ? quote.costs.map(cost => ctx.escapeHtml(
      `${ctx.nameOf(cost.type, cost.id)} ${formatEconomyAmount(cost.required)}（持有 ${formatEconomyAmount(cost.owned)}${cost.missing > 0 ? `、缺 ${formatEconomyAmount(cost.missing)}` : ''}）`,
    )).join('<br>') : quote.affordable ? '免费' : quote.status === 'invalid' ? '价格无效' : '价格未确认'}
    <br><small>${ctx.escapeHtml(estimateText(estimate))}</small></span></div>`).join('');
  const rates = Object.entries(preview.worldRates);
  const rate = rates.length ? `<div class="info-row" data-ui-key="growth-world-rate"><span>当前世界总产量</span><span>${rates.map(([id, n]) =>
    ctx.escapeHtml(`${ctx.nameOf('resource', id)} ${formatEconomyAmount(n)} / Tick`),
  ).join('、')}</span></div>` : '';
  const changes = preview.nextYields?.filter(row => row.delta !== 0).map(row => ctx.escapeHtml(
    `${ctx.nameOf('resource', row.resourceId)} ${formatEconomyAmount(row.current)} → ${formatEconomyAmount(row.next)} / Tick（${row.delta > 0 ? '+' : ''}${formatEconomyAmount(row.delta)}）`,
  )).join('、');
  const gain = preview.blockedBy ? '' : `<div class="info-row" data-ui-key="growth-yield"><span>生产变化</span><span>${changes
    || (preview.nextYields ? '已验证的持续产量不变' : '含动态规则或无法证明，暂不预计')}</span></div>`;
  return `<div class="info-row" data-ui-key="growth-target"><span>${label}</span><span>${summary}</span></div>${payments}${rate}${gain}`;
}
