import type { Effect } from '../../../engine/types';
import type { ItemId } from '../../../engine/types/index';
import type { PlayerState } from '../../types/state';
import type { UseItemDenial, UseItemResult } from '../../contracts/runtime/results';
import type { Registry } from '../../../data-services/registry/registry';
import type { ConditionSystem } from '../../../engine/expression/condition-system';
import type { EffectEngine } from '../../../engine/effect/effect-engine';
import type { LootSystem } from './loot-system';
import type { InventoryMutationPort } from '../../contracts/runtime/mutation';
import { rejected, type CommandCommitPort, type CommandOutcome } from '../../contracts/runtime/command-outcome';

interface ItemServiceOptions {
  registry: Registry;
  mutations: Pick<InventoryMutationPort, 'addItem' | 'removeItem'>;
  commit: CommandCommitPort;
  conditionSystem: ConditionSystem;
  effectEngine: EffectEngine;
  lootSystem: LootSystem;
  getState: () => PlayerState;
}

interface ItemGrant {
  readonly itemId: ItemId;
  readonly count: number;
  readonly owned: number;
}

export class ItemService {
  private rewardDepth = 0;
  constructor(private readonly opts: ItemServiceOptions) {}

  /** Reward products enter inventory, but never recursively trigger pickup rewards. */
  applyRewards(effects: readonly Effect[]): void {
    this.rewardDepth++;
    try { this.opts.effectEngine.applyEffects(effects); }
    finally { this.rewardDepth--; }
  }

  /** Called after a genuine positive acquisition in the same command draft. */
  settlePickup(itemId: ItemId): void {
    const effects = this.opts.registry.items.get(itemId)?.pickupEffects;
    if (!this.rewardDepth && effects?.length) this.applyRewards(effects);
  }

  /** Owned grant and pickup effects share the same admitted draft. */
  giveItem(itemId: ItemId, count: number): CommandOutcome<ItemGrant> {
    return this.opts.commit.execute('item.give', () => {
      if (!this.opts.registry.items.has(itemId)) return rejected('denied', 'NotFound');
      if (!Number.isSafeInteger(count) || count < 1) return rejected('denied', 'InvalidCount');
      return { kind: 'ready', result: this.prepareGrant(itemId, count) };
    });
  }

  prepareGrant(itemId: ItemId, count: number): ItemGrant {
    const item = this.opts.registry.items.get(itemId);
    if (!item || !Number.isSafeInteger(count) || count < 0) throw new Error('InvalidItemGrant');
    const previous = this.opts.getState().inventory[itemId] ?? 0;
    const canAdd = Math.max(0, Math.min(item.maxStack - previous, count));
    const owned = canAdd > 0 ? this.opts.mutations.addItem(itemId, canAdd, item.maxStack) : previous;
    // An item was not picked up if a full stack rejected the entire grant.
    if (owned > previous) this.settlePickup(itemId);
    return { itemId, count: owned - previous, owned };
  }

  useItem(itemId: ItemId): UseItemResult {
    return this.opts.commit.execute('item.use', () => {
      const deny = (reason: UseItemDenial) => rejected('denied', reason, reason);
      const state = this.opts.getState();
      const item = this.opts.registry.items.get(itemId);
      if (!item) return deny('NotFound');
      if (item.type !== 'consumable') return deny('NotUsable');
      if ((state.inventory[itemId] ?? 0) < 1) return deny('NotOwned');
      if (item.useCondition && !this.opts.conditionSystem.evaluateGroup(item.useCondition, state)) return deny('ConditionNotMet');
      if (!this.opts.mutations.removeItem(itemId, 1)) return deny('NotOwned');
      if (item.useEffects) this.applyRewards(item.useEffects);
      return { kind: 'ready', result: { itemId, owned: state.inventory[itemId] ?? 0 } };
    });
  }

  /** This domain API does not make the retired generic loot effect executable. */
  rollDropTable(tableId: string): CommandOutcome<readonly ItemGrant[]> {
    return this.opts.commit.execute('item.drop', () => {
      if (!this.opts.registry.dropTables.has(tableId)) return rejected('denied', 'DropTableUnavailable');
      const drops = this.opts.lootSystem.rollTable(tableId, this.opts.getState());
      return { kind: 'ready', result: [...drops].filter(([, count]) => count > 0)
        .map(([itemId, count]) => this.prepareGrant(itemId, count)) };
    });
  }
}
