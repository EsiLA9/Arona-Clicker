import type { GearConfigDef, GearCostDef, GearDef, GearTierDef } from '../../../data-services/contracts/character-progression-def';
import type { GearActionReason } from '../../contracts/progression/gear-query';
import type { GearProgress, VariantProgress } from '../../types/character';
import type { Effect } from '../../../engine/types/expression';

type Inventory = Readonly<Record<string, number>>;
type GearContext = { gear?: GearDef; entry?: VariantProgress; slotIndex: number; inventory: Inventory };
export type GearPlan = { ok: true; next: GearProgress; spentMaterials: Record<string, number> }
  | { ok: false; reason: GearActionReason };
const deny = (reason: GearActionReason): GearPlan => ({ ok: false, reason });

export function gearTier(gear: GearDef | undefined, tier: number): GearTierDef | undefined {
  return gear?.tiers.find(row => row.tier === tier);
}

/** Duplicate materials are one debit for settlement; presentation preserves per-row affordability. */
export function gearCosts(costs: readonly GearCostDef[] = []): Record<string, number> {
  const counts: Record<string, number> = Object.create(null);
  for (const { itemId, amount } of costs) counts[itemId] = (counts[itemId] ?? 0) + amount;
  return counts;
}
function payable(costs: Record<string, number>, inventory: Inventory): boolean {
  return Object.entries(costs).every(([id, count]) => Number.isSafeInteger(count) && count >= 0 && (inventory[id] ?? 0) >= count);
}
/** Preserve the historical per-row preview. The formal plan sums duplicate ids and can still deny. */
export function gearPreviewPayable(costs: readonly GearCostDef[] | undefined, inventory: Inventory): boolean {
  return (costs ?? []).every(row => (inventory[row.itemId] ?? 0) >= row.amount);
}
export function planGearEquip({ gear, entry, slotIndex, inventory }: GearContext): GearPlan {
  if (!entry) return deny('no-entry');
  if (!gear) return deny('no-slot');
  if (entry.gear?.[slotIndex]) return deny('already-equipped');
  const tier = gearTier(gear, 1);
  if (!tier) return deny('no-tier');
  const spentMaterials = gearCosts(tier.upgradeCost);
  if (!payable(spentMaterials, inventory)) return deny('insufficient-material');
  return { ok: true, next: { tier: 1, level: 1, exp: 0 }, spentMaterials };
}
export function planGearExp({ gear, entry, slotIndex, inventory }: GearContext,
  config: GearConfigDef | undefined, itemId: string, count: number): GearPlan {
  if (!Number.isSafeInteger(count) || count <= 0) return deny('unknown');
  if (!entry) return deny('no-entry');
  if (!gear) return deny('no-slot');
  const progress = entry.gear?.[slotIndex];
  if (!progress) return deny('not-equipped');
  const tier = gearTier(gear, progress.tier);
  if (!tier) return deny('no-tier');
  if (progress.level >= tier.levelCap) return deny('max-level');
  const material = config?.expItems.find(item => item.itemId === itemId);
  if (!material) return deny('invalid-material');
  if ((inventory[itemId] ?? 0) < count) return deny('insufficient-material');
  const next = { ...progress, exp: progress.exp + material.exp * count };
  while (next.level < tier.levelCap && next.exp >= tier.expPerLevel) {
    next.exp -= tier.expPerLevel;
    next.level += 1;
  }
  if (next.level >= tier.levelCap) next.exp = 0;
  return { ok: true, next, spentMaterials: { [itemId]: count } };
}
export function planGearUpgrade({ gear, entry, slotIndex, inventory }: GearContext): GearPlan {
  if (!entry) return deny('no-entry');
  if (!gear) return deny('no-slot');
  const progress = entry.gear?.[slotIndex];
  if (!progress) return deny('not-equipped');
  const tier = gearTier(gear, progress.tier);
  if (!tier) return deny('no-tier');
  if (progress.level < tier.levelCap) return deny('not-max-level');
  const nextTier = gearTier(gear, progress.tier + 1);
  if (!nextTier) return deny('max-tier');
  const spentMaterials = gearCosts(nextTier.upgradeCost);
  if (!payable(spentMaterials, inventory)) return deny('insufficient-material');
  return { ok: true, next: { ...progress, tier: nextTier.tier }, spentMaterials };
}

/** The new tier replaces the previous tier. Its level baseline is explicit or the previous cap. */
export function gearTierEffects(gear: GearDef, tier: GearTierDef, level:number): Effect[] {
  const baseLevel = tier.baseLevel !== undefined ? tier.baseLevel : gearTier(gear, tier.tier - 1)?.levelCap ?? 1;
  const steps = Math.max(0, level - baseLevel);
  const effects: Effect[] = [...(tier.baseEffects ?? [])];
  for (const effect of tier.perLevelEffects ?? []) {
    if (steps <= 0) continue;
    effects.push(typeof effect.value === 'number' ? { ...effect, value: effect.value * steps } : effect);
  }
  return effects;
}
