import type { DupRewards, GachaPoolDef } from '../../../data-services/contracts/gacha-pool';
import type { CharacterVariantDef, GachaPoolState } from '../../types/character';
import type { PlayerState } from '../../types/state';
import { CharacterRarity } from '../../types/ids';
import type { Registry } from '../../../data-services/registry/registry';
import type { GachaMutationPort } from '../../contracts/runtime/mutation';
import type { EventBus } from '../../../engine/core/event-bus';
import type { GachaConfirmation, GachaIntent, GachaPriceAgreement, GachaQueryPort, GachaQuote, PullBatch, PullReceipt } from '../../contracts/economy/gacha-query';
import { rejected, type CommandOutcome, type NotificationWarning } from '../../contracts/runtime/command-outcome';
import { detachReceipt, type CommandCommit, ready } from '../../runtime/command-commit';
import { authorizePayment, numericAmount, paymentRow, PaymentFault, resourceAccount } from './payment-authorization';
import { readPaymentAccount, paymentBlocker } from './payment-accounts';
import { commerceLedger } from '../../contracts/economy/commerce-history';
import type { CommerceDecisionWindow } from './commerce-decision-window';
import { gachaPoolSeed, isGachaPoolProgress, readGachaUnit, type GachaRandomUnit } from './gacha-random';

const KIND = 'gacha.pull';
const RARITY_ORDER: Record<CharacterRarity, number> = {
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

function staticTerms(price: GachaPriceAgreement) {
  return [price.cost, price.drawable, price.ruleBinding];
}

export class GachaService implements GachaQueryPort {
  constructor(
    private readonly registry: Registry,
    private readonly mutations: GachaMutationPort,
    private readonly commandCommit: CommandCommit,
    private readonly decisions: CommerceDecisionWindow,
    private readonly eventBus: EventBus,
    private readonly getState: () => PlayerState,
    private readonly getDrawable: (pool: GachaPoolDef) => string[],
    private readonly validRoute: (input: GachaIntent) => boolean,
    private readonly readUnit: GachaRandomUnit = readGachaUnit,
  ) {}

  getPool(poolId: string): GachaPoolDef | undefined { return this.registry.gachaPools.get(poolId); }

  countersOf(poolId: string): Readonly<{ pity: number; pulls: number }> {
    const current = this.getState().gachaState?.[poolId];
    return { pity: current?.pity ?? 0, pulls: current?.pulls ?? 0 };
  }

  quotePull(input: GachaIntent): GachaQuote {
    try {
      const intent = this.#normalize(input);
      if (!this.validRoute(intent)) return { status: 'blocked', reason: 'GachaRouteUnavailable' };
      const { pool, binding, drawable } = this.#resolve(intent.poolId);
      const before = this.#progress(intent.poolId, binding);
      const cost = paymentRow({
        account: resourceAccount(pool.currency), lineId: pool.id, quantity: 1, flow: 'debit', origin: 'price',
      }, pool.costPerPull);
      const payment = authorizePayment([cost], account => readPaymentAccount(this.getState(), account));
      if (!payment.payable) return detachReceipt({ status: 'blocked', reason: paymentBlocker(payment.accounts), payment });
      return detachReceipt({ status:'ready', terms: {
        stamp: this.decisions.stamp(), intent, price: {
          cost, drawable, ruleBinding: binding, pity: before.pity, pulls: before.pulls, cursor: before.random.cursor,
        },
      }, payment });
    } catch (error) {
      if (error instanceof PaymentFault) return { status: 'blocked', reason: error.code };
      throw error;
    }
  }

  pull(confirmation: GachaConfirmation): CommandOutcome<PullBatch, { quote: GachaQuote }> {
    const terms = confirmation?.accepted;
    const existing = this.decisions.compare<PullBatch>(KIND, terms);
    if (existing) return existing;
    let intent: GachaIntent;
    try { intent = this.#normalize(terms.intent); }
    catch (error) { return rejected('denied', error instanceof PaymentFault ? error.code : 'InvalidPullIntent'); }
    const { poolId, count } = intent;
    const results: PullReceipt[] = [];
    const warnings: NotificationWarning[] = [];
    let operationId: string | undefined;
    let stop: PullBatch['stop'];

    const currentBatch = (prefix = results): PullBatch => {
      return detachReceipt({ poolId, requested: count, completed: prefix.length, results: prefix, ...(stop ? { stop } : {}) });
    };
    for (let i = 0; i < count; i++) {
      const unit = this.commandCommit.execute<PullReceipt, { quote: GachaQuote }>('gacha.unit', ctx => {
        const quote = this.quotePull(terms.intent);
        if (quote.status !== 'ready') return rejected('denied', quote.reason, { quote });
        const same = i === 0 ? this.decisions.samePrice(terms, quote.terms)
          : JSON.stringify(staticTerms(terms.price)) === JSON.stringify(staticTerms(quote.terms.price));
        if (!same) return rejected('conflict', 'TermsChanged', { quote });

        const { pool, binding, candidates } = this.#resolve(poolId);
        const before = this.#progress(poolId, binding);
        let cursor = before.random.cursor;
        const selected = chooseBaClassic(pool, candidates, before.pity, () => {
          if (cursor >= Number.MAX_SAFE_INTEGER) throw new Error('GachaCursorExhausted');
          const word = this.readUnit(before.random.seed, cursor++);
          if (!(word >= 0 && word < 1)) throw new Error('InvalidGachaRandomValue');
          return word;
        });
        if (before.pulls >= Number.MAX_SAFE_INTEGER) throw new Error('GachaPullCounterExhausted');
        const after = { pity: selected.pity, pulls: before.pulls + 1, ruleBinding: binding, random: { ...before.random, cursor } };
        const duplicate = !!this.getState().roster?.[selected.variant.id];
        const rows = [quote.terms.price.cost];
        const bonusResources: Record<string, number> = {};
        let shards = 0;
        if (duplicate) {
          const configured: DupRewards = pool.dupRewards ?? { shards: 1 };
          const fragment = paymentRow({
            lineId: poolId, account: { kind:'fragment', scope: this.registry.characterScopeOf('roster'), id: selected.variant.id },
            quantity: 1, flow:'grant', origin:'duplicate',
          }, configured.shards);
          shards = numericAmount(fragment.unit);
          rows.push(fragment);
          for (const [id, value] of Object.entries(configured.bonusResources ?? {})) {
            const bonus = paymentRow({ lineId:poolId, account:resourceAccount(id), quantity:1, flow:'grant', origin:'duplicate' }, value);
            rows.push(bonus);
            bonusResources[id] = numericAmount(bonus.unit);
          }
        }
        const payment = authorizePayment(rows, account => readPaymentAccount(this.getState(), account));
        if (!payment.payable) return rejected('denied', paymentBlocker(payment.accounts), { quote });
        const acquired = this.mutations.commitGachaSettlement(poolId, selected.variant.id, after, { shards, bonusResources }, payment);
        const result: PullReceipt = {
          numberInBatch: i + 1, operationId: ctx.operationId, variantId: selected.variant.id,
          ...acquired, before, after, payment,
        };
        if (i === 0) this.decisions.prepare(KIND, terms, ctx.operationId, currentBatch([result]));
        // Preserve each committed prefix, even if the next pull is denied or its
        // commit cannot be proven. The cold view has no request authorization.
        this.decisions.remember(operationId ?? ctx.operationId, {
          kind: KIND, poolId, requested: count,
          pulls: [...results, result].map(pull => ({
            operationId: pull.operationId, variantId: pull.variantId, duplicate: pull.duplicate, shards: pull.shards,
            pityBefore: pull.before.pity, pityAfter: pull.after.pity,
            pullsBefore: pull.before.pulls, pullsAfter: pull.after.pulls,
            cursorBefore: pull.before.random.cursor, cursorAfter: pull.after.random.cursor,
            ledger: commerceLedger(pull.payment.accounts),
          })),
        });
        return ready(result);
      });
      if (unit.status === 'indeterminate') return Object.freeze({ ...unit, knownPrefix: currentBatch() });
      if (unit.status === 'rejected') {
        if (!operationId) return unit;
        stop = { at: i + 1, reason: unit.reason, ...(unit.diagnostic ? { diagnostic: unit.diagnostic.operationId } : {}) };
        break;
      }
      operationId ??= unit.operationId;
      results.push(unit.result);
      warnings.push(...unit.notificationWarnings.map(warning => Object.freeze({ ...warning, observer: `pull ${i + 1}/${warning.observer}` })));
      this.decisions.updateBatch(operationId, currentBatch());
    }
    if (!operationId) return rejected('rule-fault', 'EmptyPullBatch');
    const result = currentBatch();
    this.decisions.updateBatch(operationId, result);
    const deliveryWarnings = this.eventBus.publishObservation({ type: 'gachaResolved', poolId, count: results.length, ...(stop ? { stop: stop.reason } : {}) });
    warnings.push(...deliveryWarnings);
    this.commandCommit.recordCompositeResult(operationId, KIND, result, warnings);
    return Object.freeze({
      status: 'committed', operationId, result, replayed: false, notificationWarnings: Object.freeze(warnings),
    });
  }

  #normalize(input: GachaIntent): GachaIntent {
    if (!input || typeof input.poolId !== 'string' || !input.poolId
      || !Number.isSafeInteger(input.count) || input.count < 1 || input.count > 10) throw new PaymentFault('InvalidPullCount');
    const via = input.via?.kind === 'general' ? { kind:'general' as const }
      : input.via?.kind === 'spot' && typeof input.via.spotId === 'string'
        && (input.via.tab === 'own' || input.via.tab === 'global')
        ? { kind:'spot' as const, spotId:input.via.spotId, tab:input.via.tab } : null;
    if (!via) throw new PaymentFault('InvalidGachaRoute');
    return {poolId:input.poolId,count:input.count,via};
  }

  #resolve(poolId: string) {
    const pool = this.getPool(poolId);
    if (!pool) throw new PaymentFault('PoolNotFound');
    const drawable = this.getDrawable(pool);
    if (!drawable.length) throw new PaymentFault('PoolUnavailable');
    const candidates = drawable.map(id => this.registry.characterVariants.get(id));
    const weight = pool.rates.reduce((sum, row) => sum + row.weight, 0);
    if (pool.mode !== 'ba-classic' || !pool.members.length || !Number.isFinite(weight) || weight <= 0
      || pool.rates.some(row => !Object.prototype.hasOwnProperty.call(RARITY_ORDER, row.rarity) || !Number.isFinite(row.weight) || row.weight < 0)
      || candidates.some(row => !row)
      || (pool.pity && (!Number.isSafeInteger(pool.pity.guaranteedAt) || pool.pity.guaranteedAt < 1 || !pool.featured?.length))
      || pool.featured?.some(id => !drawable.includes(id))) throw new PaymentFault('InvalidGachaPool');
    const binding = JSON.stringify([
      'ba-classic-v1', pool.id, pool.currency, pool.costPerPull, pool.rates, pool.featured ?? [], pool.pity ?? null,
      pool.dupRewards ?? null, pool.members, pool.closeWhen ?? null,
    ]);
    return { pool, binding, drawable, candidates: candidates as CharacterVariantDef[] };
  }

  #progress(poolId: string, ruleBinding: string): GachaPoolState {
    const state = this.getState();
    const existing = state.gachaState?.[poolId];
    if (existing) {
      if (!isGachaPoolProgress(existing) || existing.ruleBinding !== ruleBinding) throw new PaymentFault('GachaProgressSuspended');
      return existing;
    }
    const scope = this.registry.characterScopeOf('gacha');
    const owner = scope === 'init' ? state.worldProgressId : state.progressId;
    if (!owner) throw new PaymentFault('GachaOwnerUnavailable');
    return {
      pity: 0, pulls: 0, ruleBinding,
      random: { algorithm: 'gacha-splitmix64-v1', seed: gachaPoolSeed(state.gachaSeed, scope, owner, poolId), cursor: 0 },
    };
  }
}
