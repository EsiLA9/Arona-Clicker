import type { OfflineActivation, OfflineNoSettlementReason, OfflineSettlementReceipt } from '../../../arona-clicker/contracts/runtime/offline-production';
import type { UIContext } from '../../runtime/context';

function duration(ms: number): string {
  if (ms < 1000) return ms + ' 毫秒';
  if (ms < 60_000) return Number((ms / 1000).toFixed(2)) + ' 秒';
  const minutes = Math.floor(ms / 60_000);
  const seconds = Math.floor(ms % 60_000 / 1000);
  return minutes + ' 分钟' + (seconds ? ' ' + seconds + ' 秒' : '');
}

const NO_SETTLEMENT: Partial<Record<OfflineNoSettlementReason, string>> = {
  paused: '本轮上次以暂停状态保存，暂停期间未计离线收益。',
  'clock-backwards': '设备时钟早于该轮时间记录，本次未发放离线收益。',
  'changed-content': '采样时的规则或来源已变化，此段离线时间暂未结算。',
  'missing-account': '原资源账户无法确认，此段离线时间暂未结算。',
};

function walletTitle(row: OfflineSettlementReceipt['rows'][number], ctx: UIContext): string {
  return `${ctx.escapeHtml(ctx.nameOf('resource', row.resourceId))}（${row.wallet === 'Global' ? '全局' : '本轮'}）`;
}

function notes(receipt: OfflineSettlementReceipt): string {
  const details = [
    `按停放时产能估算：有效 ${duration(receipt.effectiveMs)}，${receipt.ticks.toLocaleString('zh-CN')} tick。`,
  ];
  if (receipt.clipped) details.push(`原区间 ${duration(receipt.elapsedMs)}，超过离线计时上限的部分不再补领。`);
  if (!receipt.ticks) details.push(`未满一个生产间隔，保留 ${duration(receipt.remainderMs)} 余量。`);
  else if (!receipt.rows.length) details.push('停放时没有可合并的自动产出。');
  else if (receipt.rows.every(row => !row.actual)) details.push('这些钱包本次没有实际增加。');
  return details.join(' ');
}

export function offlineFeedbackToast(ctx: UIContext, activation: OfflineActivation): { html: string; level: 'success' | 'info' } | null {
  if (activation.kind === 'none') {
    const text = NO_SETTLEMENT[activation.reason];
    return text ? { html: text, level: 'info' } : null;
  }
  const receipt = activation.receipt;
  const rows = receipt.rows.filter(row => row.actual > 0);
  const summary = rows.slice(0, 3).map(row => `${walletTitle(row, ctx)} +${ctx.formatNumber(row.actual)}`).join('、');
  return {
    html: `<b>离线结算</b>${summary ? ` · ${summary}` : ''}<br><small>${notes(receipt)}
      ${rows.length > 3 ? '其余明细可在「世界线」查看。' : ''}</small>`,
    level: rows.length ? 'success' : 'info',
  };
}

/** Historic receipt is re-readable in its own world's overview, never a new dispatch. */
export function renderOfflineReport(ctx: UIContext, receipt: OfflineSettlementReceipt | null | undefined, current?: OfflineActivation): string {
  const reason = current?.kind === 'none' ? NO_SETTLEMENT[current.reason] : undefined;
  if (!receipt && !reason) return '';
  return `<section data-offline-report aria-label="离线结算记录">
    ${reason ? `<p>${reason}</p>` : ''}
    ${receipt ? `<h2>上次离线结算</h2><p>${notes(receipt)}</p>
      ${receipt.rows.length ? `<ul>${receipt.rows.map(row =>
        `<li>${walletTitle(row, ctx)}：计划 +${ctx.formatNumber(row.planned)}，实际 +${ctx.formatNumber(row.actual)}</li>`).join('')}</ul>` : ''}` : ''}
  </section>`;
}
