import { hostIntentAttributes } from '../../presentation/host-visual-intent';
import type { UIContext } from '../../runtime/context';
import type { SpotFunctionalityView } from '../../../engine/contracts/spot-functionality-query';
import { renderHostDecoration } from '../../presentation/presentation-service';

/** Renders Datapack-declared Map Entry buttons for a normal Spot card. */
export function renderMapEntryFunctions(
  ctx: UIContext,
  spotId: string,
  functionalities: readonly SpotFunctionalityView[],
): string {
  const entries = functionalities.filter(fn => fn.kind === 'mapEntry' && fn.mapId && ctx.game.registry.maps.get(fn.mapId)?.fieldTrip);
  if (entries.length === 0) return '';
  const current = ctx.game.mapRun.getFieldTrip();
  const storyBlocked = ctx.game.story.isBlockingInteraction();

  return entries.map(fn => {
    const mapId = fn.mapId!;
    const continuing = current?.status === 'inProgress' && current.mapId === mapId;
    const anotherRun = current?.status === 'inProgress' && current.mapId !== mapId;
    const conditionMet = !fn.condition || ctx.game.conditionSystem.evaluateGroup(fn.condition, ctx.game.state);
    const enabled = conditionMet && !storyBlocked;
    const reason = !conditionMet ? '设施功能条件未满足。'
      : storyBlocked ? '当前剧情或对话尚未结束。'
        : anotherRun ? '另一次调查正在进行。' : '选择学生，开始调查。';
    const state = enabled ? 'inactive' : 'disabled';
    const binding = `data-map-entry-spot="${ctx.escapeHtml(spotId)}" data-map-entry-functionality="${ctx.escapeHtml(fn.id)}" data-map-entry-map-id="${ctx.escapeHtml(mapId)}"`;
    const action = `data-map-entry-open="${ctx.escapeHtml(mapId)}"${ctx.next?' data-next-wave-navigation':''}`;
    const authoredLabel = fn.mapEntryLabel?.trim() ?? '';
    const label = authoredLabel && enabled
      ? authoredLabel
      : continuing ? '继续调查' : anotherRun ? '查看调查准备' : '开始调查';
    return `<div class="spot-map-function" data-map-entry="${ctx.escapeHtml(fn.id)}">
      <button type="button" class="mini-action presentation-host-target" data-theme-host-id="card.action"${hostIntentAttributes('mini-action')} data-next-control-reentry="true" data-theme-state="${state}" data-theme-text-mode="${ctx.textColorModeForHost('card.action', state)}" data-theme-hover-text-mode="${ctx.hoverTextColorModeForHost('card.action')}" ${binding} ${action} title="${ctx.escapeHtml(reason)}"${enabled ? '' : ' disabled'}>${renderHostDecoration(ctx, 'card.action', 'presentation-host-background', state)}<span class="presentation-host-content" data-next-ink="body">${label}</span></button>
      ${enabled ? '' : `<small class="mini-note map-entry-reason">${ctx.escapeHtml(reason)}</small>`}
    </div>`;
  }).join('');
}
