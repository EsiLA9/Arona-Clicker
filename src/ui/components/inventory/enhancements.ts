import { enhancementAtArea } from '../../../arona-clicker/services/progression/enhancement-location';
import { hostIntentAttributes } from '../../presentation/host-visual-intent';
import { cardPicture } from '../presentation/card-picture';
import { UIContext } from '../../runtime/context';
import { renderHostDecoration } from '../../presentation/presentation-service';
import { getEnhancementReveal, describeCondition } from '../tooltip/tooltip';
import { unlockCondition } from '../../../engine/visibility/reveal';
import type { EnhancementDef } from '../../../data-services/contracts/enhancement';
import { AffectorPackDef } from '../../../engine/types/index';
import { resolveEntityPresentation, renderEntityPresentationOptions } from '../presentation/entity-presentation';

/** 从 Enhancement 挂载的 Affector 包派生其产出倍率展示文案（统一 zone 模型）。 */
export function enhMultiplierLabel(ctx: UIContext, enh: EnhancementDef): string {
  const packs = (enh.affectorPackIds ?? [])
    .map(pid => ctx.game.affectorEngine.getPack(pid))
    .filter((p): p is AffectorPackDef => !!p);
  for (const pack of packs) {
    for (const entry of pack.entries) {
      for (const z of entry.zoneModifiers ?? []) {
        if (z.category !== 'mul') continue;
        const val = typeof z.value === 'number' ? z.value : 0;
        if (z.target.kind === 'entity' && z.target.ref.id === '*') {
          return `+${((val - 1) * 100).toFixed(0)}%（全局）`;
        }
        if (z.target.kind === 'tag') {
          return `+${((val - 1) * 100).toFixed(0)}%（${ctx.world.tagName(z.target.tag)}）`;
        }
      }
    }
  }
  return '';
}

/** 挂靠展示文案（管理弹窗内"查看"用）。 */
function attachLabel(ctx: UIContext, enh: EnhancementDef): string {
  const att = enh.attachment;
  if (!att) return '未指定归属';
  switch (att.kind) {
    case 'area': return `挂靠：${ctx.nameOf('area', att.areaId)}`;
    case 'spot': return `挂靠：${ctx.nameOf('spot', att.spotId)}`;
    case 'global': return '星图';
  }
}

/** 信息揭示占位。 */
const HIDDEN_TEXT = '???';

export function enhancementVisibleHere(ctx: UIContext, enh: EnhancementDef): boolean {
  return enhancementAtArea(enh.attachment, ctx.view.currentAreaId, ctx.game.registry.spots, ctx.view.visibility.spots);
}

/** 当前右侧强化面板中可作为独立元素更新的卡片集合。 */
export function visibleEnhancementCardIds(ctx: UIContext): string[] {
  return [...ctx.game.registry.enhancements.values()]
    .filter(enh => {
      const reveal = getEnhancementReveal(ctx, enh);
      return reveal.stage !== 'invisible'
        && reveal.stage !== 'owned'
        && enhancementVisibleHere(ctx, enh);
    })
    .map(enh => enh.id);
}

/** 只生成一张已存在的 Enhancement 卡片；状态结构变化时交给 Panel fallback。 */
export function renderEnhancementCard(ctx: UIContext, enhancementId: string): string {
  const enh = ctx.game.registry.enhancements.get(enhancementId);
  if (!enh || !enhancementVisibleHere(ctx, enh)) return '';
  const reveal = getEnhancementReveal(ctx, enh);
  if (reveal.stage === 'invisible' || reveal.stage === 'owned') return '';
  const purchaseable = reveal.stage === 'purchaseable';
  const resolvedPresentation = resolveEntityPresentation(ctx, 'enhancement', enh.id);
  const picture = cardPicture(ctx, reveal.utilityKnown ? (resolvedPresentation?.theme ?? enh.theme) : undefined);
  const title = reveal.nameKnown ? (resolvedPresentation?.name ?? enh.name) : HIDDEN_TEXT;
  const unlock = unlockCondition(enh.revealTriggers);
  const condText = reveal.conditionKnown
    ? (unlock ? describeCondition(unlock, ctx.nameOf) : '无前置条件')
    : HIDDEN_TEXT;
  const multiplierText = enhMultiplierLabel(ctx, enh);
  const utilityText = reveal.utilityKnown ? (multiplierText || '—') : HIDDEN_TEXT;
  const priceText = enh.price?.length
    ? enh.price.map(cost => `${ctx.formatNumber(cost.amount)} ${ctx.nameOf('resource', cost.resourceId)}`).join(' · ')
    : '无花费';
  const description = reveal.utilityKnown
    ? `<p data-next-ink="muted">${ctx.escapeHtml(resolvedPresentation?.description ?? enh.description)}</p>`
    : '';
  return `
      <article class="mini-card hover-wrap presentation-host-target" data-ui-enhancement-card="${ctx.escapeHtml(enh.id)}" data-next-control-group="new"${picture.attributes} data-next-theme-kind="enhancement" data-next-theme-id="${ctx.escapeHtml(enh.id)}" data-theme-host-id="card" data-theme-text-mode="${ctx.textColorModeForHost?.('card') ?? 'auto'}" data-tooltip="enh:${enh.id}">
        ${renderHostDecoration(ctx, 'card')}${picture.html}
        <div class="mini-card-title-row">
          <h3 class="mini-card-title" data-next-ink="body">${ctx.escapeHtml(title)}</h3>
          <strong class="mini-status" data-next-ink="body">${purchaseable ? '可购买' : '未解锁'}</strong>
        </div>
        ${description}
        ${reveal.utilityKnown ? renderEntityPresentationOptions(ctx, 'enhancement', enh.id) : ''}
        <div class="mini-card-foot">
          <span class="mini-yield" data-next-ink="muted">${ctx.escapeHtml(utilityText)}</span>
          <div class="mini-actions">
            ${purchaseable
              ? `<button class="mini-action presentation-host-target" data-theme-host-id="card.action"${hostIntentAttributes('mini-action')} data-next-control-reentry="true" data-theme-state="inactive" data-theme-text-mode="${ctx.textColorModeForHost?.('card.action', 'inactive') ?? 'auto'}" data-theme-hover-text-mode="${ctx.hoverTextColorModeForHost('card.action')}" data-purchase-enh="${ctx.escapeHtml(enh.id)}">${renderHostDecoration(ctx, 'card.action', 'presentation-host-background', 'inactive')}<span class="presentation-host-content" data-next-ink="body">购买 ${priceText} <span data-next-ink="icon">↗</span></span></button>`
              : ''}
          </div>
        </div>
        <small class="mini-note" data-next-ink="muted">条件：${ctx.escapeHtml(condText)}</small>
      </article>`;
}

export function renderEnhancements(ctx: UIContext): string {
  const { game, view } = ctx;
  const cards = visibleEnhancementCardIds(ctx).map(id => renderEnhancementCard(ctx, id)).join('');

  const ownedCount = [...game.registry.enhancements.values()]
    .filter(enh => view.unlockedEnhancements.includes(enh.id)).length;
  const globalEnhs = [...game.registry.enhancements.values()]
    .filter(enh => enh.attachment?.kind === 'global');
  const globalOwned = globalEnhs.filter(enh => view.unlockedEnhancements.includes(enh.id)).length;
  return `
    <div class="mini-panel-head"><span class="eyebrow">强化系统</span><span class="count">${ownedCount} OWNED</span></div>
    ${cards ? `<div class="mini-card-grid">${cards}</div>` : '<div class="empty">当前区域无可购买的强化</div>'}
    ${ownedCount > 0
      ? `<button class="manager-entry" data-open-enh-manager>管理已购买强化（${ownedCount}）<span>↗</span></button>`
      : ''}
    ${globalEnhs.length > 0
      ? `<button class="manager-entry" data-open-global-enh-select>全局强化选择（已装 ${globalOwned}/${globalEnhs.length}）<span>⇄</span></button>`
      : ''}`;
}

/** 弹窗内容：当前游戏已购买的 Enhancement 列表（与购买面板同构的 mini-card，查看 + 移除管理）。 */
export function renderEnhancementManager(ctx: UIContext): string {
  const { game, view } = ctx;
  const registry = game.registry;
  const owned = [...game.registry.enhancements.values()]
    .filter(enh => view.unlockedEnhancements.includes(enh.id) && enh.attachment?.kind !== 'global');
  if (owned.length === 0) {
    return '<p class="info-dim">当前游戏尚未获得任何强化。在强化面板购买后，会自动收纳到这里。</p>';
  }
  const cards = owned.map(enh => {
    const multiplier = enhMultiplierLabel(ctx, enh);
    const resolvedPresentation = resolveEntityPresentation(ctx, 'enhancement', enh.id);
    const picture = cardPicture(ctx, resolvedPresentation?.theme ?? enh.theme);
    return `
      <article class="mini-card hover-wrap owned" data-next-host-id="card" data-next-instance="owned:${ctx.escapeHtml(enh.id)}" data-next-control-group="new"${picture.attributes} data-next-theme-kind="enhancement" data-next-theme-id="${ctx.escapeHtml(enh.id)}">
        ${picture.html}
        <div class="mini-card-title-row">
          <h3 class="mini-card-title" data-next-ink="body">${ctx.escapeHtml(resolvedPresentation?.name ?? enh.name)}</h3>
          <strong class="mini-status owned-tag" data-next-ink="body">已激活</strong>
        </div>
        <p data-next-ink="muted">${ctx.escapeHtml(resolvedPresentation?.description ?? enh.description)}</p>
        ${renderEntityPresentationOptions(ctx, 'enhancement', enh.id)}
        <div class="mini-card-foot">
          <span class="mini-yield" data-next-ink="muted">${ctx.escapeHtml(multiplier || '—')} · ${ctx.escapeHtml(attachLabel(ctx, enh))}</span>
          <div class="mini-actions">
            <button class="mini-action presentation-host-target" data-theme-host-id="card.action"${hostIntentAttributes('mini-action')} data-next-control-reentry="true" data-theme-state="inactive" data-theme-text-mode="${ctx.textColorModeForHost?.('card.action', 'inactive') ?? 'auto'}" data-theme-hover-text-mode="${ctx.hoverTextColorModeForHost('card.action')}" data-remove-enh="${ctx.escapeHtml(enh.id)}" ${enh.irreversible?'disabled':''} title="${enh.irreversible?'不可撤回':'从当前游戏移除该强化'}">${renderHostDecoration(ctx, 'card.action', 'presentation-host-background', 'inactive')}<span class="presentation-host-content" data-next-ink="body">${enh.irreversible?'不可撤回':'移除'}</span></button>
          </div>
        </div>
      </article>`;
  }).join('');
  return `<div class="mini-card-grid">${cards}</div>`;
}
