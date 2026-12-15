import { rejected, type CommandCommitPort, type CommandOutcome, type NotificationWarning } from '../../contracts/runtime/command-outcome';
import { ready } from '../../runtime/command-commit';
import type { GachaPoolDef, GachaMode } from '../../../data-services/contracts/gacha-pool';
import type { VariantId } from '../../types/character';
import type { PlayerState } from '../../types/state';
import { CharacterRarity } from '../../types/ids';
import type { CharacterVariantDef } from '../../types/character';
import type { Registry } from '../../../data-services/registry/registry';
import type { GachaMutationPort } from '../../contracts/runtime/mutation';
import type { EventBus } from '../../../engine/core/event-bus';
import type { GachaQueryPort } from '../../contracts/economy/gacha-query';

export type Rng = () => number;

export interface PullResult {
  variantId: VariantId;
  duplicate: boolean;
  shards: number;
  bonusResources: Record<string, number>;
}

export interface RollSummary {
  readonly results: readonly PullResult[];
  readonly requested: number;
  readonly stopped?: string;
}

type ModeImpl = (ctx: {
  pool: GachaPoolDef;
  drawable: VariantId[];
  variants: (id: VariantId) => CharacterVariantDef | undefined;
  pity: number;
  rng: Rng;
}) => VariantId;

const FEATURED_WEIGHT = 0.5;
const RARITY_ORDER: Record<CharacterRarity, number> = {
  [CharacterRarity.SuperRare]: 2,
  [CharacterRarity.Rare]: 1,
  [CharacterRarity.Common]: 0,
};

const baClassic: ModeImpl = ({ pool, drawable, variants, pity, rng }) => {
  if (pool.pity && pity + 1 >= pool.pity.guaranteedAt && pool.featured?.length) return pool.featured[0];
  const totalWeight = pool.rates.reduce((s, r) => s + r.weight, 0);
  if (totalWeight <= 0) throw new Error(`[gacha] 卡池 ${pool.id} 概率表权重非法`);
  let roll = rng() * totalWeight;
  let rarity = pool.rates[pool.rates.length - 1].rarity;
  for (const rate of pool.rates) {
    roll -= rate.weight;
    if (roll < 0) { rarity = rate.rarity; break; }
  }
  const members = drawable.map(variants).filter((v): v is CharacterVariantDef => !!v);
  if (members.length === 0) throw new Error(`[gacha] 卡池 ${pool.id} 无可抽成员`);
  const inRarity = members.filter(v => v.rarity === rarity);
  const featuredInRarity = inRarity.filter(v => pool.featured?.includes(v.id));
  if (featuredInRarity.length > 0 && rng() < FEATURED_WEIGHT) {
    return featuredInRarity[Math.floor(rng() * featuredInRarity.length)].id;
  }
  const candidates = inRarity.length > 0 ? inRarity : members;
  return candidates[Math.floor(rng() * candidates.length)].id;
};

/** AronaClicker 抽卡服务：模式结算、资源扣除与角色获得编排。 */
export class GachaService implements GachaQueryPort {
  private modes = new Map<GachaMode, ModeImpl>();
  private rng: Rng = Math.random;

  constructor(
    private readonly registry: Registry,
    private readonly mutations: GachaMutationPort,
    private readonly commandCommit: CommandCommitPort,
    private readonly eventBus: EventBus,
    private readonly getState: () => PlayerState,
    private readonly getBalance: (resource: string) => number,
    private readonly getDrawable: (pool: GachaPoolDef) => VariantId[] = pool => pool.members,
  ) { this.modes.set('ba-classic' as GachaMode, baClassic); }

  setRng(rng: Rng): void { this.rng = rng; }
  getPool(poolId: string): GachaPoolDef | undefined { return this.registry.gachaPools.get(poolId); }
  countersOf(poolId: string): { pity: number; pulls: number } {
    return this.getState().gachaState?.[poolId] ?? { pity: 0, pulls: 0 };
  }

  roll(poolId: string, count: number): CommandOutcome<RollSummary> {
    if (!Number.isSafeInteger(count) || count < 1 || count > 10) return rejected('denied', 'InvalidPullCount');
    const results: PullResult[] = [];
    const warnings: NotificationWarning[] = [];
    let operationId: string | undefined;
    let stopped: string | undefined;
    const summary = (): RollSummary => Object.freeze({
      results: Object.freeze([...results]), requested: count, ...(stopped ? { stopped } : {}),
    });

    for (let i = 0; i < count; i++) {
      const unit = this.commandCommit.execute<PullResult>('gacha.pull', () => {
        const pool = this.getPool(poolId);
        if (!pool) return rejected('denied', 'PoolNotFound');
        const impl = this.modes.get(pool.mode);
        if (!impl || !pool.rates.length || !pool.members.length || !Number.isFinite(pool.costPerPull) || pool.costPerPull < 0) {
          return rejected('rule-fault', 'InvalidGachaPool');
        }
        const drawable = this.getDrawable(pool);
        if (drawable.length === 0) return rejected('denied', 'PoolUnavailable');
        if (this.getBalance(pool.currency) < pool.costPerPull) return rejected('denied', 'InsufficientCurrency');
        const previous = this.countersOf(poolId);
        const variantId = impl({ pool, drawable, variants: id => this.registry.characterVariants.get(id), pity: previous.pity, rng: this.rng });
        const pulled = this.registry.characterVariants.get(variantId);
        if (!pulled || !drawable.includes(variantId)) return rejected('rule-fault', 'InvalidGachaVariant');
        const pity = (pool.pity && previous.pity + 1 >= pool.pity.guaranteedAt)
          || (pulled.rarity === this.highestRarity(pool) && !pool.pity?.keepOnHit) ? 0 : previous.pity + 1;
        const acquired = this.mutations.commitGachaPull(pool, variantId, { pity, pulls: previous.pulls + 1 });
        return ready({ variantId, ...acquired });
      });
      if (unit.status === 'indeterminate') return Object.freeze({ ...unit, knownPrefix: summary() });
      if (unit.status === 'rejected') {
        if (!operationId) return unit;
        stopped = unit.reason;
        break;
      }
      operationId ??= unit.operationId;
      results.push(unit.result);
      warnings.push(...unit.notificationWarnings);
    }
    if (!operationId) return rejected('rule-fault', 'EmptyPullBatch');
    this.eventBus.emit({ type: 'gachaResolved', poolId, count: results.length });
    return Object.freeze({
      status: 'committed', operationId, result: summary(), replayed: false, notificationWarnings: Object.freeze(warnings),
    });
  }

  private highestRarity(pool: GachaPoolDef): CharacterRarity | undefined {
    let best: CharacterRarity | undefined;
    let bestOrder = -1;
    for (const rate of pool.rates) {
      const order = RARITY_ORDER[rate.rarity] ?? -1;
      if (order > bestOrder) { bestOrder = order; best = rate.rarity; }
    }
    return best;
  }
}
