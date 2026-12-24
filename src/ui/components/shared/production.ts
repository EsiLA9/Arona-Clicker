import { hostIntentAttributes } from '../../presentation/host-visual-intent';
import { UIContext } from '../../runtime/context';
import { getSpotReveal, describeCondition, getSpotYieldBreakdown } from '../tooltip/tooltip';
import { cardAccent, accentPalette } from '../../presentation/color-scheme';
import { themeTreeFromThemeDef, themeTreeFromGroup, themeTreeToInlineStyle } from '../../presentation/theme-tree';
import { TagPath } from '../../../engine/core/tag';
import { renderHostDecoration } from '../../presentation/presentation-service';
import { SYSTEM_DEFAULT_PRIMARY } from '../../../engine/core/theme-defaults';
import type { RuntimeModDraft } from '../../../arona-clicker/contracts/index';
import { resolveEntityPresentation, renderEntityPresentationOptions } from '../presentation/entity-presentation';
import { cardPicture } from '../presentation/card-picture';
import { renderOperationSpotFunctions } from '../operation/operation-entry';
import { renderMapEntryFunctions } from '../map/map-entry';

/**
 * 设施标签 → 语义颜色角色（硬编码映射，不读数据包 extra）。
 * 按标签叶节点匹配，首个命中生效；无命中回退主色。
 */
const SPOT_TAG_SCHEME: Record<string, string> = {
  defense: 'danger',
  combat:  'danger',
  field:   'npc',
  tactical: 'success',
  intel:   'success',
  tech:    'purple',
};

/** 从 Spot 标签推导语义颜色角色（无匹配 → primary 默认蓝）。 */
function spotColorScheme(tags: TagPath[] | undefined): string {
  for (const path of tags ?? []) {
    const leaf = path[path.length - 1];
    const scheme = SPOT_TAG_SCHEME[leaf];
    if (scheme) return scheme;
  }
  return 'primary';
}

function formatSpotYields(ctx: UIContext, spot: Parameters<typeof getSpotYieldBreakdown>[1]): string {
  const outputs = getSpotYieldBreakdown(ctx, spot).outputs;
  return outputs.length > 0
    ? outputs.map(output => `${ctx.formatNumber(output.amount)} ${ctx.escapeHtml(ctx.nameOf('resource', output.resource))}/t`).join(' · ')
    : '无持续产出';
}
import { existenceCondition, unlockCondition } from '../../../engine/visibility/reveal';

/** Existing Spot service controls, shared by the full facility card and compact Next row.
 * Only the already revealed service definitions are rendered; no payment or mutation occurs here. */
export function renderSpotServiceActions(ctx: UIContext, spot: Parameters<typeof getSpotYieldBreakdown>[1], utilityKnown: boolean): {basic:string; operation:string; map:string} {
  const { game } = ctx;
  const functionalities = utilityKnown ? game.spotFunctionalitySystem.functionalitiesOf(spot, game.state) : [];
  const parkInit = functionalities.some(fn => fn.kind === 'parkInit');
  const retireInitRun = functionalities.some(fn => fn.kind === 'retireInitRun');
  const gacha = functionalities.some(fn => fn.kind === 'gacha');
  const shop = functionalities.some(fn => fn.kind === 'shop');
      const clickYields = utilityKnown
        ? game.spotFunctionalitySystem.definitionsOf(spot, game.state).filter(fn => fn.kind === 'clickYield' && fn.resource)
        : [];
      const collectable = new Set(functionalities.filter(fn => fn.kind === 'clickYield').map(fn => fn.id));
      const variantTrainingEntries = functionalities.filter(fn => fn.kind === 'variantTrainingEntry');
      const operationFunctions = utilityKnown
        ? renderOperationSpotFunctions(ctx, spot.id, functionalities) : '';
      const mapFunctions = utilityKnown
        ? renderMapEntryFunctions(ctx, spot.id, functionalities) : '';
  return { basic: `${parkInit
                ? `<button class="mini-action presentation-host-target" data-theme-host-id="card.action"${hostIntentAttributes('mini-action')} data-next-control-reentry="true" data-theme-state="inactive" data-theme-text-mode="${ctx.textColorModeForHost?.('card.action', 'inactive') ?? 'auto'}" data-theme-hover-text-mode="${ctx.hoverTextColorModeForHost('card.action')}" data-park-init="${spot.id}" title="停放本轮并返回世界线选择">${renderHostDecoration(ctx, 'card.action', 'presentation-host-background', 'inactive')}<span class="presentation-host-content" data-next-ink="body">停放本轮</span></button>`
                : ''}
              ${retireInitRun
                ? `<button class="mini-action presentation-host-target" data-theme-host-id="card.action"${hostIntentAttributes('mini-action')} data-next-control-reentry="true" data-theme-state="inactive" data-theme-text-mode="${ctx.textColorModeForHost?.('card.action', 'inactive') ?? 'auto'}" data-theme-hover-text-mode="${ctx.hoverTextColorModeForHost('card.action')}" data-retire-init-run="${spot.id}" title="彻底重置当前世界线（下次进入为崭新）">${renderHostDecoration(ctx, 'card.action', 'presentation-host-background', 'inactive')}<span class="presentation-host-content" data-next-ink="body">彻底重开本轮</span></button>`
                : ''}
              ${gacha
                ? `<button class="mini-action presentation-host-target" data-theme-host-id="card.action"${hostIntentAttributes('mini-action')} data-next-control-reentry="true" data-theme-state="inactive" data-theme-text-mode="${ctx.textColorModeForHost?.('card.action', 'inactive') ?? 'auto'}" data-theme-hover-text-mode="${ctx.hoverTextColorModeForHost('card.action')}" data-open-spot-gacha="${spot.id}" data-next-wave-navigation title="在该设施招募角色">${renderHostDecoration(ctx, 'card.action', 'presentation-host-background', 'inactive')}<span class="presentation-host-content" data-next-ink="body">招募</span></button>`
                : ''}
              ${shop
                ? `<button class="mini-action presentation-host-target" data-theme-host-id="card.action"${hostIntentAttributes('mini-action')} data-next-control-reentry="true" data-theme-state="inactive" data-theme-text-mode="${ctx.textColorModeForHost?.('card.action', 'inactive') ?? 'auto'}" data-theme-hover-text-mode="${ctx.hoverTextColorModeForHost('card.action')}" data-open-spot-shop="${spot.id}"${ctx.next?' data-next-wave-navigation':''} title="打开商店">${renderHostDecoration(ctx, 'card.action', 'presentation-host-background', 'inactive')}<span class="presentation-host-content" data-next-ink="body">商店</span></button>`
                : ''}
              ${clickYields.map(fn => `<button type="button" class="mini-action presentation-host-target" data-theme-host-id="card.action"${hostIntentAttributes('mini-action')} data-next-control-reentry="true" data-theme-state="${collectable.has(fn.id) ? 'inactive' : 'disabled'}" data-collect-spot="${ctx.escapeHtml(spot.id)}" data-collect-function="${ctx.escapeHtml(fn.id)}"${collectable.has(fn.id) ? '' : ' disabled'}>${renderHostDecoration(ctx, 'card.action', 'presentation-host-background', 'inactive')}<span class="presentation-host-content" data-next-ink="body">采集 ${ctx.escapeHtml(ctx.nameOf('resource', fn.resource!))}</span></button>`).join('')}
              ${variantTrainingEntries.map(fn => `<button type="button" class="mini-action presentation-host-target" data-theme-host-id="card.action"${hostIntentAttributes('mini-action')} data-next-control-reentry="true" data-theme-state="inactive" data-theme-text-mode="${ctx.textColorModeForHost?.('card.action', 'inactive') ?? 'auto'}" data-theme-hover-text-mode="${ctx.hoverTextColorModeForHost('card.action')}" data-open-variant-training="${ctx.escapeHtml(spot.id)}" data-variant-training-functionality="${ctx.escapeHtml(fn.id)}" title="进入转译演练">${renderHostDecoration(ctx, 'card.action', 'presentation-host-background', 'inactive')}<span class="presentation-host-content" data-next-ink="body">进入演练场</span></button>`).join('')}`, operation: operationFunctions, map: mapFunctions };
}

export function renderProductionNodes(ctx: UIContext, spotId?: string, includePicture = true): string {
  const { game, view } = ctx;
  const world = game.world;
  // 只展示当前 Area 下的 Spot；移动 Area 后设施列表随之切换。
  const currentAreaId = view.currentAreaId;
  const runtimeMod = (game as typeof game & { getRuntimeMod?: () => RuntimeModDraft | null }).getRuntimeMod?.();
  const areaSpotIds = currentAreaId ? new Set(world.spotsOfArea(currentAreaId)) : new Set<string>();
  const spotCards = [...world.spots.values()]
    .filter(spot => areaSpotIds.has(spot.id) && (!spotId || spot.id === spotId))
    .map(spot => {
      const reveal = getSpotReveal(ctx, spot);
      if (reveal.stage === 'invisible') return '';
      const owned = reveal.stage === 'owned';
      const purchaseable = reveal.stage === 'purchaseable';
      const hasPurchaseRoute = game.spot.getPaymentOptions(spot.id, 'unlock').length > 0;
      const level = view.spotLevels[spot.id] ?? 0;
      const visible = view.visibility.spots[spot.id] ?? false;
      const resolvedPresentation = resolveEntityPresentation(ctx, 'spot', spot.id);
      const picture = cardPicture(ctx, includePicture && reveal.utilityKnown ? (resolvedPresentation?.theme ?? spot.theme) : undefined);
      // 最终产出：GameNum 懒求值（按资源拆分），随状态实时变化
      const yieldText = reveal.utilityKnown
        ? `产出 ${formatSpotYields(ctx, spot)}`
        : '产出 ???';
      const title = reveal.nameKnown ? (resolvedPresentation?.name ?? spot.name) : '???';
      const effectiveTags = world.effectiveSpotTags(spot.id, game.state.spotTagOverrides);
      const tags = reveal.utilityKnown
        ? (effectiveTags.map(tag => world.tagNameForSpotTag?.(spot.id, tag) ?? world.tagName(tag)).join(' / ') || 'SPOT')
        : '未解锁设施';
      const desc = reveal.utilityKnown
        ? `<p data-next-ink="muted">${ctx.escapeHtml(resolvedPresentation?.description ?? spot.description)}</p>`
        : '';
      const conditionNote = !owned && !purchaseable && reveal.conditionKnown
        ? `<small class="mini-note" data-next-ink="muted">条件：${ctx.escapeHtml(describeCondition(unlockCondition(spot.revealTriggers) ?? existenceCondition(spot.revealTriggers), ctx.nameOf))}</small>`
        : '';
      const serviceActions = renderSpotServiceActions(ctx, spot, reveal.utilityKnown);
      const { operation: operationFunctions, map: mapFunctions } = serviceActions;
      const isRuntimeSpot = runtimeMod != null
        && runtimeMod.spots.some(runtimeSpot => `${runtimeMod!.modName}:spot:${runtimeSpot.idName}` === spot.id)
        && !(runtimeMod.suspendedSpotIds ?? []).includes(spot.id.split(':').pop() ?? '');
      const action = owned
        ? '升级'
        : purchaseable
          ? '获取'
          : hasPurchaseRoute ? '未解锁' : '无购买途径';
      const accentStyle = cardAccent(spotColorScheme(effectiveTags));
      // 设施自有主题：声明 theme 或 colorGroupId 时，构建其 ThemeTree 并作用域化落到卡片
      // （绕过全局参考树，直接 fill styles），使 Spot 卡片自带主题色而不影响整页。
      let spotStyleAttr = accentStyle;
      if (ctx.background?.next) {
        spotStyleAttr='';
      } else if (resolvedPresentation?.theme || spot.theme || spot.colorGroupId) {
        const getGroup = (id: string) => ctx.game.registry.colorGroups.get(id);
        const tree = resolvedPresentation?.theme || spot.theme
          ? themeTreeFromThemeDef(resolvedPresentation?.theme ?? spot.theme!, getGroup)
          : (() => {
              const group = spot.colorGroupId ? ctx.game.registry.colorGroups.get(spot.colorGroupId) : undefined;
              return group ? themeTreeFromGroup(group) : undefined;
            })();
        if (tree) {
          const primary = tree['--ac-primary'] ?? SYSTEM_DEFAULT_PRIMARY;
          spotStyleAttr = `style="${themeTreeToInlineStyle(tree)};${accentPalette(primary)}"`;
        }
      }
      return `
        <article class="mini-card hover-wrap presentation-host-target ${visible ? '' : 'is-muted'}" data-ui-spot-card="${ctx.escapeHtml(spot.id)}" data-next-control-group="new"${picture.attributes} data-next-theme-kind="spot" data-next-theme-id="${ctx.escapeHtml(spot.id)}" data-theme-host-id="card" data-theme-text-mode="${ctx.textColorModeForHost?.('card') ?? 'auto'}" ${spotStyleAttr} data-tooltip="spot:${spot.id}">
          ${renderHostDecoration(ctx, 'card')}${picture.html}
          <div class="mini-card-title-row">
            <h3 class="mini-card-title" data-next-ink="body">${ctx.escapeHtml(title)}</h3>
            <strong class="mini-status" data-next-ink="body">${owned ? `Lv.${level}` : purchaseable ? '可获取' : hasPurchaseRoute ? '未解锁' : '无购买途径'}</strong>
          </div>
          ${desc}
          ${reveal.utilityKnown ? renderEntityPresentationOptions(ctx, 'spot', spot.id) : ''}
          <div class="mini-card-foot">
            ${reveal.utilityKnown
              ? `<span class="mini-yield" data-next-ink="muted" data-spot-yield="${spot.id}">${yieldText}</span>`
              : '<span class="mini-yield" data-next-ink="muted">产出 ???</span>'}
            <div class="mini-actions">
              <button class="mini-action presentation-host-target" data-theme-host-id="card.action"${hostIntentAttributes('mini-action')} data-next-control-reentry="true" data-theme-state="${purchaseable || owned ? 'inactive' : 'disabled'}" data-theme-text-mode="${ctx.textColorModeForHost?.('card.action', purchaseable || owned ? 'inactive' : 'disabled') ?? 'auto'}" data-theme-hover-text-mode="${ctx.hoverTextColorModeForHost('card.action')}" data-upgrade="${spot.id}" ${purchaseable || owned ? '' : 'disabled'}>${renderHostDecoration(ctx, 'card.action', 'presentation-host-background', purchaseable || owned ? 'inactive' : 'disabled')}<span class="presentation-host-content" data-next-ink="body">${action}</span></button>
              ${serviceActions.basic}
              ${isRuntimeSpot
                ? `<button class="mini-action" data-runtime-spot-edit="${spot.id}">编辑</button><button class="mini-action" data-runtime-spot-delete="${spot.id}">删除</button>`
                : ''}
            </div>
          </div>
          ${operationFunctions ? `<div class="mini-actions spot-operation-functions">${operationFunctions}</div>` : ''}
          ${mapFunctions ? `<div class="mini-actions spot-map-functions">${mapFunctions}</div>` : ''}
          ${conditionNote}
        </article>`;
    }).join('');

  const activeInArea = [...areaSpotIds].filter(spotId => (view.spotLevels[spotId] ?? 0) > 0).length;
  return `
    <div class="mini-panel-head"><span class="eyebrow">运营设施</span><span class="count">${activeInArea} ACTIVE</span></div>
    <div class="mini-card-grid">${spotCards || '<div class="empty">当前区域没有设施</div>'}</div>`;
}

/** 只生成一张已存在的 Spot 卡片；找不到或当前不可见时返回空串，交给 Panel fallback。 */
export function renderSpotCard(ctx: UIContext, spotId: string, includePicture = true): string {
  if (!ctx.game.world.spots.has(spotId)) return '';
  const template = document.createElement('template');
  template.innerHTML = renderProductionNodes(ctx, spotId, includePicture);
  return [...template.content.querySelectorAll<HTMLElement>('[data-ui-spot-card]')]
    .find(node => node.dataset.uiSpotCard === spotId)?.outerHTML ?? '';
}
