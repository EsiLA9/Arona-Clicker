// ============================================================
// arona-clicker/services/enhancement-service.ts — 强化领域服务（购买/移除/诊断）
// 从 GameInstance 门面拆出。稳定 API 保留在 GameInstance 上作门面委托。
// ============================================================

import { interactionAvailability } from '../../../engine/visibility/interaction-availability';
import type { FunctionalityIdentity } from '../../../engine/contracts/functionality-identity';
import { enhancementAtArea } from './enhancement-location';
import type { VisibilitySnapshot } from '../../../engine/contracts/reveal';
import type { EnhancementId } from '../../../engine/types/ids';
import type { RevealTarget } from '../../../engine/contracts/reveal';
import type { PlayerState } from '../../types/state';
import type { EnhancementPurchaseError, EnhancementPurchaseResult } from '../../contracts/runtime/results';
import { rejected, type CommandCommitPort } from '../../contracts/runtime/command-outcome';
import type { PaymentAuthorization } from '../../contracts/economy/payment';
import { paymentRow, resourceAccount } from '../economy/payment-authorization';
import { Registry } from '../../../data-services/registry/registry';
import { ConditionSystem } from '../../../engine/expression/condition-system';
import { EffectEngine } from '../../../engine/effect/effect-engine';
import type { EnhancementMutationPort } from '../../contracts/runtime/mutation';
import { DevLog } from '../../../engine/core/dev-log';
import { existenceCondition, unlockMet } from '../../../engine/visibility/reveal';
import { condLabel, triggerLabel } from '../runtime/debug-labels';

export interface EnhancementServiceOptions {
  registry: Registry;
  mutations: Pick<EnhancementMutationPort, 'addEnhancement' | 'removeEnhancement' | 'authorizePayment'> & { applyAuthorizedPayment(payment: PaymentAuthorization): void };
  commit: CommandCommitPort;
  conditionSystem: ConditionSystem;
  effectEngine: EffectEngine;
  applyRewards?: (effects: Parameters<EffectEngine['applyEffects']>[0]) => void;
  devLog: DevLog;
  getState: () => PlayerState;
  getVisibility: () => VisibilitySnapshot;
  refreshVisibility: () => void;
  recheckAllAffectors: () => void;
  atlasSelectionAllowed?: (id:string,selection?:FunctionalityIdentity)=>boolean;
}

export class EnhancementService {
  constructor(private readonly opts: EnhancementServiceOptions) {}

  /** Same wallet and decimal authorization as purchase, without consumption. */
  getPurchaseQuote(enhancementId:EnhancementId): PaymentAuthorization|null {
    const definition=this.opts.registry.enhancements.get(enhancementId);
    if(!definition)return null;
    try{return this.quotePayment(definition,this.opts.getState());}
    catch{return null;}
  }
  private quotePayment(definition:NonNullable<ReturnType<Registry['enhancements']['get']>>,state:PlayerState):PaymentAuthorization{
    const rows = (definition.price ?? []).map((row, index) => paymentRow({
      account: resourceAccount(this.opts.registry, row.resourceId), lineId: `enhancement.price.${index}`, quantity: 1,
      origin: 'price', flow: 'debit',
    }, row.amount));
    return this.opts.mutations.authorizePayment(rows,state);
  }
  /**
   * 购买并激活一个 Enhancement（可达性层）。
   * 前置校验：存在 → 可见 → 解锁条件满足 → 资源充足 → 未重复获得。
   */
  purchaseEnhancement(enhancementId: EnhancementId, source: 'area' | 'atlas' = 'area', selection?:FunctionalityIdentity): EnhancementPurchaseResult {
    const outcome = this.opts.commit.execute<Extract<EnhancementPurchaseResult, { status: 'committed' }>['result'], EnhancementPurchaseError>(
      'enhancement.purchase', () => {
        const deny = (reason: EnhancementPurchaseError) => rejected('denied', reason, reason);
        const state = this.opts.getState();
        const definition = this.opts.registry.enhancements.get(enhancementId);
        if (!definition) return deny('NotFound');
        if (state.unlockedEnhancements.includes(enhancementId)) return deny('AlreadyOwned');
        const visibility = this.opts.getVisibility();
        const here = source === 'atlas' ? definition.attachment?.kind === 'global' && (this.opts.atlasSelectionAllowed?.(enhancementId,selection)??!selection)
          : enhancementAtArea(definition.attachment, state.currentAreaId, this.opts.registry.spots, visibility.spots)
            && this.opts.registry.areas.get(state.currentAreaId!)?.initId === state.activeInit;
        const available=interactionAvailability({exists:!!definition,disclosed:!!visibility.enhancements[enhancementId],authorized:here,
          conditionMet:unlockMet(definition.revealTriggers, condition => this.opts.conditionSystem.evaluateExpr(condition,state)),
          authorizationFailure:'NotVisible' as const,conditionFailure:'ConditionNotMet' as const,reasonDisclosed:true});
        if (available.state==='hidden') return deny('NotVisible');
        if (available.state==='disabled') return deny(available.reason==='ConditionNotMet'?'ConditionNotMet':'NotVisible');
        const payment = this.quotePayment(definition,state);
        if (!payment.payable) return deny('InsufficientResource');
        this.opts.mutations.applyAuthorizedPayment(payment);
        if (!this.opts.mutations.addEnhancement(enhancementId)) throw new Error('EnhancementGrantConflict');
        if (definition.autoApply) {
          if (this.opts.applyRewards) this.opts.applyRewards(definition.effects);
          else this.opts.effectEngine.applyEffects(definition.effects);
        }
        return { kind: 'ready', result: { enhancementId,
          payment: payment.accounts.map(({ account, debit }) => ({ account, debit })) } };
      },
    );
    if (outcome.status === 'committed') this.opts.devLog.record(
      `已获得强化：${this.opts.registry.enhancements.get(enhancementId)?.name ?? enhancementId}`, { source: 'enhancement', level: 'success' });
    return outcome;
  }

  /** 从当前游戏移除一个已获得的 Enhancement（不再生效，可重新购买）。不可撤回（irreversible）的强化拒绝移除。 */
  removeEnhancement(enhancementId: EnhancementId,selection?:FunctionalityIdentity): boolean {
    const def = this.opts.registry.enhancements.get(enhancementId);
    if (def?.irreversible) {
      this.opts.devLog.record(`无法移除强化：${enhancementId}（不可撤回）`, { source: 'enhancement', level: 'warning' });
      return false;
    }
    const removed = this.opts.commit.execute('enhancement.remove', () => (!selection || this.opts.atlasSelectionAllowed?.(enhancementId,selection)) && this.opts.mutations.removeEnhancement(enhancementId)
      ? { kind: 'ready', result: true } : rejected('denied', 'NotOwned')).status === 'committed';
    if (removed) {
      this.opts.refreshVisibility();
      this.opts.recheckAllAffectors();
      this.opts.devLog.record(`已移除强化：${enhancementId}`, { source: 'enhancement', level: 'info' });
    }
    return removed;
  }

  /** [DEBUG] 将每个 Enhancement 的六个条件层级 dump 到 devLog。 */
  dumpEnhancementDebug(): void {
    const state = this.opts.getState();
    const all = [...this.opts.registry.enhancements.values()];
    this.opts.devLog.record(`── Enhancement 条件诊断 ── 共 ${all.length} 个`, { source: 'debug', level: 'info' });

    for (const enh of all) {
      const owned = state.unlockedEnhancements.includes(enh.id);
      const visible = this.opts.getVisibility().enhancements[enh.id] ?? false;

      const triggers = enh.revealTriggers;
      // 存在任一该目标的 Trigger 时，需至少一个满足才揭示；否则视为无揭示门槛。
      const metAny = (target: RevealTarget) =>
        !triggers?.some(t => t.reveal === target) ||
        triggers.some(t => t.reveal === target && (!t.condition || this.opts.conditionSystem.evaluateExpr(t.condition, state)));
      const exOk = metAny('existence');
      const nameOk = metAny('name');
      const condOk = metAny('condition');
      const utilOk = metAny('utility');
      const unlockOk = unlockMet(enh.revealTriggers, c => this.opts.conditionSystem.evaluateExpr(c, state));

      const mark = (ok: boolean) => ok ? '✓' : '✗';

      this.opts.devLog.record(
        `${mark(owned)} ${enh.name}  (${enh.id})`,
        {
          source: 'debug',
          level: owned ? 'success' : visible ? 'info' : 'warning',
          details: [
            `可见性 ${mark(visible)} — ${condLabel(existenceCondition(enh.revealTriggers))}`,
            `存在   ${mark(exOk)} — ${triggerLabel(triggers, 'existence')}`,
            `名称   ${mark(nameOk)} — ${triggerLabel(triggers, 'name')}`,
            `条件   ${mark(condOk)} — ${triggerLabel(triggers, 'condition')}`,
            `效用   ${mark(utilOk)} — ${triggerLabel(triggers, 'utility')}`,
            `解锁   ${mark(unlockOk)} — ${triggerLabel(triggers, 'unlock')}`,
          ].join('<br>'),
        },
      );
    }
    this.opts.devLog.record('── 诊断完成 ──', { source: 'debug', level: 'info' });
  }
}
