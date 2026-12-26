import { enhancementAtArea } from '../../../arona-clicker/services/progression/enhancement-location';
import type { UIContext } from '../../runtime/context';
import { getEnhancementReveal } from '../tooltip/tooltip';
import type { EnhancementDef } from '../../../data-services/contracts/enhancement';
import type { AffectorPackDef } from '../../../engine/types/index';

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
