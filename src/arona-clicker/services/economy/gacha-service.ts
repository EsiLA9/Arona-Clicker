import { planGachaUnit, RARITY_ORDER } from './gacha-unit-plan';
import type { GachaPoolDef } from '../../../data-services/contracts/gacha-pool';
import type { CharacterVariantDef, GachaPoolState } from '../../types/character';
import type { PlayerState } from '../../types/state';
import type { ResourceWalletDefinitions } from '../../state/resource-balances';
import type { GachaMutationPort } from '../../contracts/runtime/mutation';
import type { EventBus } from '../../../engine/core/event-bus';
import type { GachaConfirmation, GachaIntent, GachaPriceAgreement, GachaQueryPort, GachaQuote, GachaRoute, PullBatch, PullReceipt } from '../../contracts/economy/gacha-query';
import { rejected, type CommandCommitPort, type CommandOutcome, type NotificationWarning } from '../../contracts/runtime/command-outcome';
import { detachReceipt, ready } from '../../runtime/command-commit';
import { paymentRow, PaymentFault, resourceAccount } from './payment-authorization';
import { paymentBlocker } from './payment-accounts';
import type { CommerceDecisionWindow } from './commerce-decision-window';
import { gachaPoolSeed, isGachaPoolProgress, readGachaUnit, type GachaRandomUnit } from './gacha-random';

const KIND = 'gacha.pull';
function staticTerms(price: GachaPriceAgreement) {
  return [price.cost, price.drawable, price.ruleBinding];
}

export interface GachaCatalogPort extends ResourceWalletDefinitions {
  readonly gachaPools:ReadonlyMap<string,GachaPoolDef>;
  readonly characterVariants:ReadonlyMap<string,CharacterVariantDef>;
  characterScopeOf(kind:'gacha'|'roster'):'global'|'init';
}
interface GachaCommitPort extends Pick<CommandCommitPort,'execute'> {
  recordCompositeResult<T>(operationId:string,kind:string,result:T,warnings:readonly NotificationWarning[]):void;
}
export class GachaService implements GachaQueryPort {
  constructor(
    private readonly registry: GachaCatalogPort,
    private readonly mutations: GachaMutationPort,
    private readonly commandCommit: GachaCommitPort,
    private readonly decisions: CommerceDecisionWindow,
    private readonly eventBus: Pick<EventBus,'publishObservation'>,
    private readonly getState: () => PlayerState,
    private readonly getDrawable: (pool: GachaPoolDef) => string[],
    private readonly resolveRoute: (input: GachaIntent) => GachaRoute|undefined,
    private readonly readUnit: GachaRandomUnit = readGachaUnit,
  ) {}

  getPool(poolId: string): GachaPoolDef | undefined { return this.registry.gachaPools.get(poolId); }

  countersOf(poolId: string): Readonly<{ pity: number; pulls: number }> {
    const current = this.getState().gachaState?.[poolId];
    return { pity: current?.pity ?? 0, pulls: current?.pulls ?? 0 };
  }

  quotePull(input: GachaIntent): GachaQuote {
    try {
      const request = this.#normalize(input);
      const via=this.resolveRoute(request);
      if(!via)return { status:'blocked',reason:'GachaRouteUnavailable' };
      const intent={...request,via};
      const { pool, binding, drawable } = this.#resolve(intent.poolId);
      const before = this.#progress(intent.poolId, binding);
      const cost = paymentRow({
        account: resourceAccount(this.registry, pool.currency), lineId: pool.id, quantity: 1, flow: 'debit', origin: 'price',
      }, pool.costPerPull);
      const payment = this.mutations.authorizePayment([cost], this.getState());
      if (!payment.payable) return detachReceipt({ status: 'blocked', reason: paymentBlocker(payment.accounts), payment });
      const price = { cost, drawable, ruleBinding: binding, pity: before.pity, pulls: before.pulls, cursor: before.random.cursor };
      return detachReceipt({ status:'ready', terms:{ stamp:this.decisions.stamp(KIND, intent, price), intent, price }, payment });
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
        const {variantId,after,rows,rewards}=planGachaUnit({
          pool,poolId,binding,candidates,before,cost:quote.terms.price.cost,
          readUnit:(seed,cursor)=>this.readUnit(seed,cursor),
          isDuplicate:id=>!!this.getState().roster?.[id],
          rosterScope:()=>this.registry.characterScopeOf('roster'),
          resourceAccount:id=>resourceAccount(this.registry,id),
        });
        const payment = this.mutations.authorizePayment(rows, this.getState());
        if (!payment.payable) return rejected('denied', paymentBlocker(payment.accounts), { quote });
        const {value:acquired,ledger} = this.mutations.commitGachaSettlement(poolId,variantId,after,rewards,payment);
        const result: PullReceipt = {
          numberInBatch: i + 1, operationId: ctx.operationId, variantId,
          ...acquired, before, after, payment, ledger,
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
            ledger: pull.ledger,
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
      this.decisions.updateBatch(terms.stamp.decisionId, operationId, currentBatch());
    }
    if (!operationId) return rejected('rule-fault', 'EmptyPullBatch');
    const result = currentBatch();
    this.decisions.updateBatch(terms.stamp.decisionId, operationId, result);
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
        && (input.via.functionalityId===undefined || typeof input.via.functionalityId==='string'&&!!input.via.functionalityId)
        && (input.via.tab === 'own' || input.via.tab === 'global')
        ? { kind:'spot' as const, spotId:input.via.spotId, ...(input.via.functionalityId!==undefined?{functionalityId:input.via.functionalityId}:{}), tab:input.via.tab } : null;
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
