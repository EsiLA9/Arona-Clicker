// ============================================================
// ui/components/tooltip-detail-spot.ts — Spot 提示面板
// 从 tooltip.ts 拆出：renderSpotDetail
// ============================================================

import { formatEconomyAmount } from './economy-format';
import { renderGrowth } from './spot-growth-detail';
import type { SpotDef } from '../../../data-services/contracts/world';
import { existenceCondition, unlockCondition } from '../../../engine/visibility/reveal';
import type { SpotTooltipContext } from './tooltip-read-context';
import { conditionMet, getSpotReveal, OBFUSCATED, renderRevealTriggers } from './tooltip-reveal';
import { describeCondition, getSpotYieldBreakdown } from './tooltip-enhancement';
import { buildConditionView, renderConditionTree } from '../../presentation/condition-presentation';
import { resolveEntityPresentation } from '../presentation/entity-presentation';

/** 生成 Spot 的详情信息面板 HTML。 */
export function renderSpotDetail(ctx: SpotTooltipContext, spot: SpotDef, level: number): string {
  const { game, view } = ctx;
  const reveal = getSpotReveal(ctx, spot);
  const owned = reveal.stage === 'owned';
  const known = reveal.utilityKnown;   // 效用已揭示才展示运行数值
  const show = (k: boolean, text: string): string => (k ? text : OBFUSCATED);
  const yieldInfo = getSpotYieldBreakdown(ctx, spot);
  const yieldRows = yieldInfo.outputs.length > 0
    ? yieldInfo.outputs.map(output => `${formatEconomyAmount(output.amount)} ${ctx.nameOf('resource', output.resource)} / Tick`).join('、')
    : '无持续产出';
  const maxLevel = game.spot.getEffectiveMaxLevel(spot.id);
  const preview = known ? game.spot.getGrowthPreview(spot.id) : null;
  const growth = preview ? renderGrowth(ctx, preview) : !known
    ? `<div class="info-row"><span>成长</span><span>${OBFUSCATED}</span></div>` : '';
  // Spot 功能（内源 + 外源）：线性产出 / 交互型功能；未揭示时遮挡。
  const funcRows = !known
    ? ''
    : game.spotFunctionalitySystem.functionalitiesOf(spot, game.state).map(fn => {
      if (fn.kind === 'linearYield') {
        const perLevel = `每级 +${ctx.formatNumber(fn.amountPerLevel ?? 0)} ${ctx.nameOf('resource', fn.resource ?? '')}`;
        const active = fn.condition && !game.conditionSystem.evaluateGroup(fn.condition, game.state)
          ? '（未生效）'
          : '';
        const cond = fn.condition
          ? ` · 条件：${ctx.escapeHtml(describeCondition(fn.condition, ctx.nameOf))}`
          : '';
        return `<div class="info-row"><span>功能</span><span>${ctx.escapeHtml(perLevel)}${cond}${active}</span></div>`;
      }
      if (fn.kind === 'parkInit') {
        return `<div class="info-row"><span>功能</span><span class="info-accent">停放本轮 · 返回世界线选择</span></div>`;
      }
      if (fn.kind === 'retireInitRun') {
        return `<div class="info-row"><span>功能</span><span class="info-warn">彻底重开本轮 · 不删除档案</span></div>`;
      }
      return '';
    }).join('');

  const resolvedPresentation = resolveEntityPresentation(ctx, 'spot', spot.id);
  const name = reveal.nameKnown ? (resolvedPresentation?.name ?? spot.name) : OBFUSCATED;
  const desc = known
    ? `<p class="info-desc">${ctx.escapeHtml(resolvedPresentation?.description ?? spot.description)}</p>`
    : '';
  const acquisitionCondition = unlockCondition(spot.revealTriggers) ?? existenceCondition(spot.revealTriggers);
  const condText = renderConditionTree(buildConditionView(acquisitionCondition, {
    nameOf: ctx.nameOf, formatNumber: ctx.formatNumber, style: 'ui',
    evaluate: condition => conditionMet(condition, ctx.game),
  }), ctx.escapeHtml, reveal.conditionKnown);
  const acquisitionText = condText || (preview?.blockedBy === 'no-route' ? '无购买途径' : '');

  return `
    <div class="info-popover">
      <div class="info-head"><span class="info-kind">SPOT</span><strong>${ctx.escapeHtml(name)}</strong></div>
      ${desc}
      <div class="info-divider"></div>
      ${!owned && acquisitionText ? `<div class="info-row" data-ui-key="growth-condition"><span>获取条件</span><span>${acquisitionText}</span></div>` : ''}
      <div class="info-row"><span>当前等级</span><span class="info-accent">${show(known, `Lv.${level}`)}</span></div>
      <div class="info-row"><span>设施层持续产出</span><span>${show(known, yieldRows)}</span></div>
      ${funcRows}
      ${growth}
      ${maxLevel !== undefined ? `<div class="info-row"><span>等级上限</span><span class="info-dim">Lv.${maxLevel}</span></div>` : ''}
      <div class="info-divider"></div>
      <div class="info-tags">${known ? ctx.world.effectiveSpotTags(spot.id, ctx.game.state.spotTagOverrides).map(tag => {
        const name = ctx.world.tagNameForSpotTag?.(spot.id, tag) ?? ctx.world.tagName(tag);
        const desc = ctx.world.tagDescriptionForSpotTag?.(spot.id, tag) ?? ctx.world.tagDescription(tag);
        const tip = desc ? ` title="${ctx.escapeHtml(desc)}"` : '';
        return `<span class="info-tag"${tip}>${ctx.escapeHtml(name)}</span>`;
      }).join('') : ''}</div>
      ${renderRevealTriggers(ctx, spot.revealTriggers, owned)}
    </div>`;
}
