import type { CharacterStatistics } from '../../../engine/contracts/stats';
import type { UIContext } from '../../runtime/context';
import { characterFacts, hasPlayerCharacterDisclosure } from '../../presentation/character-facts';

export type CharacterCollectionRow = {
  readonly id: string;
  readonly name: string;
  readonly variants: readonly { id: string; name: string; stats: CharacterStatistics }[];
};

/** Player discovery is earned, not a projection of the author's complete catalog. */
export function collectedCharacterCount(game: UIContext['game']): number {
  const disclosed = new Set<string>();
  for (const variant of game.registry.characterVariants.values()) {
    if (!disclosed.has(variant.proto) && hasPlayerCharacterDisclosure(game,variant.id)) disclosed.add(variant.proto);
  }
  return disclosed.size;
}

export function playerCharacterCollection(ctx: UIContext, onlyCharacterId?:string): CharacterCollectionRow[] {
  const rows = new Map<string, { id:string; name:string; variants:Array<CharacterCollectionRow['variants'][number]> }>();
  for (const definition of ctx.game.registry.characterVariants.values()) {
    if(onlyCharacterId!==undefined&&definition.proto!==onlyCharacterId)continue;
    const stats = ctx.game.statsService.characterStatistics('global',{ kind:'variant',id:definition.id });
    if (!stats?.acquisitions) continue;
    const facts = characterFacts(ctx.game,{ kind:'variant',id:definition.id },'collected');
    if (!facts) continue;
    const proto = ctx.game.registry.characters.get(definition.proto);
    if (!proto) continue;
    let row = rows.get(proto.id);
    if (!row) {
      row = { id:proto.id, name:proto.displayName || facts.baseName, variants:[] };
      rows.set(proto.id,row);
    }
    row.variants.push({ id:definition.id, name:facts.name, stats });
  }
  return [...rows.values()];
}

const countLabel = (value: number): string => value.toLocaleString('zh-CN',{ maximumFractionDigits:6 });
const levelLabel = (value: number): string => value ? 'Lv.' + value : '—';

export function historicalCharacterFields(stats: CharacterStatistics): Record<string,string> {
  return {
    acquisitions: countLabel(stats.acquisitions),
    'peak-level': levelLabel(stats.peakLevel),
    'peak-stars': String(stats.peakStars),
    'peak-affection': levelLabel(stats.peakAffection),
    'applied-exp': countLabel(stats.appliedExp),
    'affection-exp': countLabel(stats.appliedAffectionExp),
    fragments: countLabel(stats.spentFragments),
  };
}

export function renderHistoricalCharacterStats(ctx: UIContext, stats: CharacterStatistics): string {
  const numbers = historicalCharacterFields(stats);
  const field = (label:string, key:string) => `<dt>${label}</dt><dd data-character-${key}>${ctx.escapeHtml(numbers[key])}</dd>`;
  return `<dl class="char-stats">
    ${field('实获次数','acquisitions')}${field('等级峰值','peak-level')}${field('星级峰值','peak-stars')}
    ${field('好感峰值','peak-affection')}${field('已接收等级经验','applied-exp')}${field('已接收好感经验','affection-exp')}
    ${field('已支付突破碎片','fragments')}
    <dt>已使用装备材料</dt><dd data-character-spent-materials>${ctx.escapeHtml(spentMaterialsLabel(ctx,stats))}</dd>
  </dl>`;
}

export function spentMaterialsLabel(ctx: UIContext, stats: CharacterStatistics): string {
  const items = Object.entries(stats.spentMaterials).filter(([id]) => ctx.game.registry.items.has(id));
  return items.length ? items.map(([id, units]) => ctx.nameOf('item', id) + ' × ' + countLabel(units)).join('、') : '—';
}

/** Numeric patch, no remount of training controls, scroll region or the current selection. */
export function patchHistoricalCharacterStats(ctx: UIContext, host: HTMLElement, stats: CharacterStatistics): void {
  for (const [key, value] of Object.entries(historicalCharacterFields(stats))) {
    const node = host.querySelector(`[data-character-${key}]`);
    if (node && node.textContent !== value) node.textContent = value;
  }
  const material = host.querySelector('[data-character-spent-materials]');
  if (material) material.textContent = spentMaterialsLabel(ctx,stats);
}

export function renderCurrentCharacterStats(ctx: UIContext, variantId: string): string {
  const current = ctx.game.rosterSystem.getOwned(ctx.game.state,variantId);
  return `<dl class="char-stats">
    <dt>持有</dt><dd>${current ? '当前持有' : '曾获得 · 当前未持有'}</dd>
    <dt>等级</dt><dd data-character-current-level>${current ? levelLabel(current.level) : '未持有'}</dd>
    ${current ? `<dt>星级</dt><dd>${current.stars}</dd><dt>好感</dt><dd>${levelLabel(current.affectionLevel)}</dd>` : ''}
  </dl>`;
}
