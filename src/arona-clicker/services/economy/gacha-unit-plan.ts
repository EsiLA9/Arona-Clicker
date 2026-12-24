import type { DupRewards, GachaPoolDef } from '../../../data-services/contracts/gacha-pool';
import type { CharacterVariantDef, GachaPoolState } from '../../types/character';
import { CharacterRarity } from '../../types/ids';
import type { Account, PaymentRow } from '../../contracts/economy/payment';
import { numericAmount,paymentRow } from './payment-authorization';
import type { GachaRandomUnit } from './gacha-random';

export const RARITY_ORDER: Record<CharacterRarity, number> = {
  [CharacterRarity.SuperRare]: 2,
  [CharacterRarity.Rare]: 1,
  [CharacterRarity.Common]: 0,
};

function chooseBaClassic(
  pool: GachaPoolDef, candidates: readonly CharacterVariantDef[], pity: number, rng: () => number,
): { variant: CharacterVariantDef; pity: number } {
  if (pool.pity && pity + 1 >= pool.pity.guaranteedAt) {
    return { variant: candidates.find(row => row.id === pool.featured![0])!, pity: 0 };
  }
  let roll = rng() * pool.rates.reduce((sum, line) => sum + line.weight, 0);
  let rarity = pool.rates[pool.rates.length - 1]!.rarity;
  for (const rate of pool.rates) {
    roll -= rate.weight;
    if (roll < 0) { rarity = rate.rarity; break; }
  }
  const sameRarity = candidates.filter(row => row.rarity === rarity);
  const featured = sameRarity.filter(row => pool.featured?.includes(row.id));
  const available = featured.length > 0 && rng() < 0.5 ? featured : (sameRarity.length ? sameRarity : candidates);
  const variant = available[Math.floor(rng() * available.length)]!;
  const highest = pool.rates.reduce((best, row) => RARITY_ORDER[best] < RARITY_ORDER[row.rarity] ? row.rarity : best, rarity);
  return { variant, pity: variant.rarity === highest && !pool.pity?.keepOnHit ? 0 : pity + 1 };
}

export interface GachaUnitPlanInput {
  pool:GachaPoolDef;
  poolId:string;
  binding:string;
  candidates:readonly CharacterVariantDef[];
  before:GachaPoolState;
  cost:PaymentRow;
  readUnit:GachaRandomUnit;
  isDuplicate(id:string):boolean;
  rosterScope():'global'|'init';
  resourceAccount(id:string):Account;
}
export function planGachaUnit(input:GachaUnitPlanInput) {
  const {pool,poolId,binding,candidates,before}=input;
  let cursor = before.random.cursor;
  const selected = chooseBaClassic(pool, candidates, before.pity, () => {
    if (cursor >= Number.MAX_SAFE_INTEGER) throw new Error('GachaCursorExhausted');
    const word = input.readUnit(before.random.seed, cursor++);
    if (!(word >= 0 && word < 1)) throw new Error('InvalidGachaRandomValue');
    return word;
  });
  if (before.pulls >= Number.MAX_SAFE_INTEGER) throw new Error('GachaPullCounterExhausted');
  const after = { pity: selected.pity, pulls: before.pulls + 1, ruleBinding: binding, random: { ...before.random, cursor } };
  const duplicate = input.isDuplicate(selected.variant.id);
  const rows = [input.cost];
  const bonusResources: Record<string, number> = {};
  let shards = 0;
  if (duplicate) {
    const configured: DupRewards = pool.dupRewards ?? { shards: 1 };
    const fragment = paymentRow({
      lineId: poolId, account: { kind:'fragment', scope: input.rosterScope(), id: selected.variant.id },
      quantity: 1, flow:'grant', origin:'duplicate',
    }, configured.shards);
    shards = numericAmount(fragment.unit);
    rows.push(fragment);
    for (const [id, value] of Object.entries(configured.bonusResources ?? {})) {
      const bonus = paymentRow({ lineId:poolId, account:input.resourceAccount(id), quantity:1, flow:'grant', origin:'duplicate' }, value);
      rows.push(bonus);
      bonusResources[id] = numericAmount(bonus.unit);
    }
  }

  return {variantId:selected.variant.id,after,rows,rewards:{shards,bonusResources}};
}
