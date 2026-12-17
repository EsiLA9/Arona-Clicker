import type { OfflineSettlementReceipt } from '../contracts/runtime/offline-production';
import { sameOfflineOwner } from '../services/world/offline-window';
import type { OfflineWindowPlan } from '../services/world/offline-window';
import type { OfflineProductionRow } from '../services/world/offline-production';
import { projectProductionCredit } from '../services/economy/production-credit';
import { sameStoryBinding, storyStartQueueFits } from '../services/story/story-effect-binding';
import type { WitnessWriter } from '../../engine/contracts/witness';
import { witnessNumber } from '../../engine/core/engine-witness';
import type { CommerceLedgerRow } from '../contracts/economy/commerce-history';
import { PaymentReactionLedger } from '../services/economy/payment-reaction-ledger';
import type { Account, AccountSettlement, PaymentAuthorization, PaymentRow } from '../contracts/economy/payment';
import { accountKey, authorizePayment, itemAccount, numericAmount } from '../services/economy/payment-authorization';
import { bindPaymentAccount, readPaymentAccount, type PaymentAddress } from '../services/economy/payment-accounts';
import type { CommandPreparation } from '../contracts/runtime/command-outcome';
import { CommandCommit, detachReceipt, ready } from '../runtime/command-commit';
import { prepareCommandState } from './command-state-draft';
import { readResourceAt, readResourceAmount, resolveResourceAddress, sameWalletOwner, type ResourceAddress, type ResourceWalletDefinitions } from './resource-balances';
// ============================================================
// engine/state-mutation-service.ts — 统一运行时状态写入入口
// ============================================================

import {
  Character,
  CharacterAcquireVia,
  Effect,
  EntityThemeSlot,
  ExtraPath,
  ExtraValue,
  StoryId,
  GameEvent,
  ActiveThemeSelection,
  ThemeOrderScope,
  VariantId,
} from '../../engine/types';
import type { SpotTagOverrideState as SpotTagOverride } from '../../engine/contracts/state-query';
import type { ResourceFlowOrigin, StatsContext } from '../../engine/contracts/stats';
import { checkedFrameAdd } from '../../engine/effect/timed-affector';
import type { CharaCustomOverride } from '../types/chara-profile';
import type { DupRewards } from '../../data-services/contracts/gacha-pool';
import type { AreaStoryDelivery, StoryEffectStart, CompletedStory } from '../types/story-state';
import type {
  AronaClickerState,
  InformationRevealEntityKind,
  RevealedInformationTarget,
} from '../types/state';
import type { StoredCustomTheme, ThemeAttachment, UserThemeDraft, UserThemeState } from '../types/user-theme';
import { TagPath, tagDisplay, tagKey } from '../../engine/core/tag';
import { EventBus } from '../../engine/core/event-bus';
import { StatsService } from '../../engine/stats/stats';
import type { CharacterProgressionPort } from '../contracts/character/character-progression';
import type { StateMutationPort } from '../../engine/contracts/mutation';
import type { EffectReceipt, EffectReceiptValue } from '../../engine/contracts/effect-receipt';
import type { SpotTransactionCommit } from '../contracts/runtime/mutation';
import type { EffectMutationPort } from '../contracts/runtime/effect-mutation';
import type { WorldInformationTargetRef } from '../../engine/contracts/world-information';
import { deleteAtPath, extra, getAtPath, isFloat, setAtPath, toNumber } from '../../engine/extra/index';
import { readVariantHistory, recordCharacterHistory, type CharacterHistoryReader, type CharacterHistoryIdentity } from './character-history';
import type { GearActionReason } from '../contracts/progression/gear-query';
import type { EntityPresentationKey } from '../../data-services/contracts/entity-presentation';
import type { GachaPoolState, GearCostDef, GearDef, VariantProgress } from '../types/character';
import { applyEffects as applyEffectsImpl, applyEffect as applyEffectImpl } from './effect-ops';

type ResourceChange = Extract<GameEvent, { type: 'resourceChanged' }>;

function resourceChange(resource: string, oldValue: number, newValue: number): ResourceChange | undefined {
  const delta = newValue - oldValue;
  if (!Number.isFinite(newValue) || !Number.isFinite(delta)) throw new Error(`InvalidResourceValue:${resource}`);
  return delta === 0 ? undefined : { type:'resourceChanged', resource, delta, oldValue, newValue };
}

interface ShopSettlementCommit {
  payment: PaymentAuthorization;
  records: readonly { lifetime: 'global' | 'init'; key: string; quantity: number }[];
  purchasedEvents: readonly Extract<GameEvent, { type: 'shopPurchased' }>[];
}

function activeThemeOf(state: AronaClickerState): ActiveThemeSelection {
  return state.activeTheme ?? { kind: 'system' };
}

function sameThemeSelection(a: ActiveThemeSelection | undefined, b: ActiveThemeSelection): boolean {
  const current = a ?? { kind: 'system' as const };
  if (current.kind !== b.kind) return false;
  if (current.kind === 'system') return true;
  return b.kind !== 'system' && current.id === b.id;
}

function clearLegacyGlobalThemeAttachment(state: AronaClickerState): void {
  if (!state.themeAttachments?.base) return;
  const { base: _legacyBase, ...entityAttachments } = state.themeAttachments;
  state.themeAttachments = Object.keys(entityAttachments).length > 0 ? entityAttachments : undefined;
}

/**
 * 所有需要修改 PlayerState 的基础操作集中在这里。
 * 上层系统可以组合这些操作，但不应绕过此服务直接写状态。
 *
 * 每个 mutation 遵循固定管道：
 *   ① 写 PlayerState（改变自身）
 *   ② 同步更新 StatsService（global / init / session 三层统计）
 *   ③ emit 事件到 EventBus（事件携带变更时点的统计上下文）
 *   ④ 订阅者按兴趣判断并执行
 */
export class StateMutationService implements StateMutationPort, EffectMutationPort {
  private effectReceipt?: { effect: Effect; index: number; before: EffectReceiptValue | undefined; committed: boolean; accept: (receipt: EffectReceipt) => void };
  private state: AronaClickerState | null = null;
  private workState?: AronaClickerState;
  private resourceInvalidator?: (resource: string) => void;
  readonly commandCommit: CommandCommit;
  private initScopedTargetGuard: ((spotId: string) => boolean) | null = null;
  private entityPresentationSelectionValidator: ((state: AronaClickerState, entityKey: string, optionId: string) => boolean) | null = null;
  private informationRevealTargetValidator: ((state: AronaClickerState, key: RevealedInformationTarget) => boolean) | null = null;
  private areaMapCollectionValidator: ((state: AronaClickerState, mapId: string) => boolean) | null = null;
  private areaMapAcquisitionHandler: ((mapId: string) => boolean) | null = null;
  private informationGrantHandler: ((key: RevealedInformationTarget) => boolean) | null = null;
  private milestoneCompletionValidator: ((state: AronaClickerState, milestoneId: string) => boolean) | null = null;

  constructor(
    private readonly eventBus: EventBus,
    private readonly resourceDefinitions: ResourceWalletDefinitions,
    private readonly statsService?: StatsService,
    private progression: CharacterProgressionPort | null = null,
    private readonly assertWrite: () => void = () => {},
  ) {
    this.commandCommit = new CommandCommit(eventBus, assertWrite);
    this.commandCommit.addParticipant(() => {
      const draft = prepareCommandState(this.current);
      this.workState = draft.state;
      return {
        install: () => {
          draft.install();
          this.workState = undefined;
        },
        discard: () => { this.workState = undefined; },
      };
    });
    if (statsService) this.commandCommit.addParticipant(() => statsService.beginCommandDraft(this.current));
  }

  assertWriteAuthorized(): void { this.assertWrite(); }

  /** Internal synchronous rule read; product read models keep using the published game state. */
  stateForRules(): AronaClickerState {
    if (!this.state) throw new Error('StateMutationService is not initialized');
    return this.workState ?? this.state;
  }
  get hasRuleDraft(): boolean { return this.workState !== undefined; }

  setProgression(port: CharacterProgressionPort): void {
    this.progression = port;
  }

  setState(state: AronaClickerState): void {
    this.assertWrite();
    if (this.workState) throw new Error('CannotReplaceStateDuringCommand');
    this.state = state;
  }

  setInitScopedTargetGuard(guard: ((spotId: string) => boolean) | null): void {
    this.initScopedTargetGuard = guard;
  }

  setEntityPresentationSelectionValidator(validator: ((state: AronaClickerState, entityKey: string, optionId: string) => boolean) | null): void {
    this.entityPresentationSelectionValidator = validator;
  }

  setInformationRevealTargetValidator(
    validator: ((state: AronaClickerState, key: RevealedInformationTarget) => boolean) | null,
  ): void {
    this.informationRevealTargetValidator = validator;
  }

  setAreaMapCollectionValidator(validator: ((state: AronaClickerState, mapId: string) => boolean) | null): void {
    this.areaMapCollectionValidator = validator;
  }

  setAreaMapAcquisitionHandler(handler: ((mapId: string) => boolean) | null): void { this.areaMapAcquisitionHandler = handler; }
  setInformationGrantHandler(handler: ((key: RevealedInformationTarget) => boolean) | null): void { this.informationGrantHandler = handler; }

  acquireAreaMap(mapId: string): boolean {
    return typeof mapId === 'string' && !!mapId.trim() && (this.areaMapAcquisitionHandler?.(mapId) ?? false);
  }

  grantInformationTarget(target: WorldInformationTargetRef): boolean {
    const key: RevealedInformationTarget = target.entityKind === 'areaMapNode'
      ? { entityKind: 'areaMapNode', mapId: target.mapId, nodeId: target.nodeId, target: target.target }
      : { entityKind: target.entityKind, entityId: target.entityId, target: target.target };
    return this.informationGrantHandler?.(key) ?? false;
  }

  /** Record one authorized map collection in the current Init. */
  collectAreaMap(mapId: string): boolean {
    if (typeof mapId !== 'string' || !mapId.trim()) return false;
    const state = this.current;
    if (!this.areaMapCollectionValidator?.(state, mapId)) return false;
    const collected = state.collectedAreaMapIds ??= [];
    if (collected.includes(mapId)) return false;
    state.collectedAreaMapIds = [...collected, mapId];
    this.emit({ type: 'areaMapCollected', mapId });
    return true;
  }

  setMilestoneCompletionValidator(
    validator: ((state: AronaClickerState, milestoneId: string) => boolean) | null,
  ): void {
    this.milestoneCompletionValidator = validator;
  }

  completeMilestone(milestoneId: string): boolean {
    if (typeof milestoneId !== 'string' || milestoneId.trim().length === 0) return false;
    const state = this.current;
    if (state.milestoneProgress?.completed.includes(milestoneId)) return false;
    if (!this.milestoneCompletionValidator?.(state, milestoneId)) return false;
    const progress = (state.milestoneProgress ??= { completed: [] });
    if (progress.completed.includes(milestoneId)) return false;
    progress.completed.push(milestoneId);
    return true;
  }

  /** Commit a declared Information Reveal fact once; definitions and gate truth remain Reveal-domain inputs. */
  revealInformationTarget(key: RevealedInformationTarget): boolean {
    const kinds: readonly InformationRevealEntityKind[] = [
      'init', 'area', 'areaMap', 'areaMapNode', 'spot', 'enhancement', 'item', 'activeStoryEntry', 'passiveStoryEntry',
    ];
    const hasIdentity = key?.entityKind === 'areaMapNode'
      ? typeof key.mapId === 'string' && !!key.mapId.trim() && typeof key.nodeId === 'string' && !!key.nodeId.trim()
      : typeof key?.entityId === 'string' && !!key.entityId.trim();
    if (!key || !kinds.includes(key.entityKind)
      || typeof key.target !== 'string' || key.target.trim().length === 0
      || key.target === 'unlock'
      || key.target === 'existence' && !['area', 'areaMap', 'areaMapNode'].includes(key.entityKind)
      || !hasIdentity) return false;

    const state = this.current;
    const canonical: RevealedInformationTarget = key.entityKind === 'areaMapNode'
      ? { entityKind: 'areaMapNode', mapId: key.mapId, nodeId: key.nodeId, target: key.target }
      : { entityKind: key.entityKind, entityId: key.entityId, target: key.target };
    if (!this.informationRevealTargetValidator?.(state, canonical)) return false;

    const progress = (state.informationRevealProgress ??= { revealed: [] });
    if (progress.revealed.some(item => JSON.stringify(item) === JSON.stringify(canonical))) return false;
    progress.revealed.push(canonical);
    if (['area', 'areaMap', 'areaMapNode'].includes(canonical.entityKind)) {
      this.emit({ type: 'informationRevealed', target: canonical as WorldInformationTargetRef });
    }
    return true;
  }

  canMutateSpot(spotId: string): boolean {
    return !this.initScopedTargetGuard || this.initScopedTargetGuard(spotId);
  }

  /** Extra 三层合并视图读取器（供 addExtra 取生效值，由 GameInstance.getExtra 提供）。 */
  private extraReader: (path: ExtraPath) => ExtraValue | undefined = () => undefined;

  setExtraReader(reader: (path: ExtraPath) => ExtraValue | undefined): void {
    this.extraReader = reader;
  }

  /** 差分目录读取器（由 GameInstance 注入 registry 视图，供 acquireCharacter/培养/色彩/好感解析定义）。 */
  private characterCatalog: {
    rosterScope(): Account['scope'];
    historyIdentity: CharacterHistoryReader;
    getVariant(id: VariantId): import('../types/character').CharacterVariantDef | undefined;
    getCurve(id: string): import('../types/character').CultivateCurveDef | undefined;
    getColorGroup(id: string): import('../../data-services/contracts/color').ColorGroupDef | undefined;
    getColorEquipment(id: string): import('../../data-services/contracts/color').ColorEquipmentDef | undefined;
    getAffectionConfig(): import('../types/character').AffectionConfigDef | undefined;
    getGear(id: string): import('../types/character').GearDef | undefined;
    getGearConfig(): import('../types/character').GearConfigDef | undefined;
  } | null = null;

  setCharacterCatalog(reader: {
    rosterScope(): Account['scope'];
    historyIdentity: CharacterHistoryReader;
    getVariant(id: VariantId): import('../types/character').CharacterVariantDef | undefined;
    getCurve(id: string): import('../types/character').CultivateCurveDef | undefined;
    getColorGroup(id: string): import('../../data-services/contracts/color').ColorGroupDef | undefined;
    getColorEquipment(id: string): import('../../data-services/contracts/color').ColorEquipmentDef | undefined;
    getAffectionConfig(): import('../types/character').AffectionConfigDef | undefined;
    getGear(id: string): import('../types/character').GearDef | undefined;
    getGearConfig(): import('../types/character').GearConfigDef | undefined;
  }): void {
    this.characterCatalog = reader;
  }

  /** 解析差分的运行时曲线视图（经目录读取器取曲线定义）。 */
  private curveOf(variant: import('../types/character').CharacterVariantDef) {
    if (!this.progression) throw new Error('StateMutationService progression port is not initialized');
    return this.progression.resolveCurve(variant.curve ? this.characterCatalog?.getCurve(variant.curve) : undefined);
  }

  /** 解析好感配置的运行时视图（缺省用引擎内置阶梯）。 */
  private affectionConfigOf() {
    if (!this.progression) throw new Error('StateMutationService progression port is not initialized');
    return this.progression.resolveAffectionConfig(this.characterCatalog?.getAffectionConfig());
  }

  private historyIdentity(variantId: VariantId): CharacterHistoryIdentity {
    const identity = this.characterCatalog?.historyIdentity(variantId);
    if (!identity) throw new Error('CharacterHistorySourceUnavailable:' + variantId);
    return identity;
  }

  /** Written by the payment owner inside the same synchronous business draft. */
  stageCommerceDisplay(entry: import('../contracts/economy/commerce-history').CommerceHistoryEntry): void {
    if (!this.workState) throw new Error('CommerceHistoryOutsideCommit');
    const current = this.current;
    current.recentCommerce = [...(current.recentCommerce ?? []).filter(row => row.display.kind !== entry.display.kind), entry];
  }

  private get current(): AronaClickerState {
    this.assertWrite();
    return this.stateForRules();
  }

  // A direct settlement prepares all its values before invoking its necessary rules.
  private directFacts?: GameEvent[];
  private paymentReactions?: PaymentReactionLedger;
  private readonly paymentAuthorizations = new WeakMap<PaymentAuthorization, Readonly<{
    state: Readonly<AronaClickerState>; addresses: ReadonlyMap<string, PaymentAddress>;
    progressId: string; initId: string; worldProgressId: string | undefined;
  }>>();

  /** Quotes expose values; only authorization prepared against this exact command draft grants write access. */
  authorizePayment(lines: readonly PaymentRow[], state: Readonly<AronaClickerState>,
    itemCapacity?: (itemId: string) => number | undefined): PaymentAuthorization {
    const addresses = new Map<string, PaymentAddress>();
    const payment = detachReceipt(authorizePayment(lines, account => {
      const address = bindPaymentAccount(this.resourceDefinitions, state, account);
      addresses.set(accountKey(account), address);
      return readPaymentAccount(state, address, itemCapacity);
    }));
    if (state === this.workState) this.paymentAuthorizations.set(payment, {
      state, addresses, progressId: state.progressId, initId: state.activeInit, worldProgressId: state.worldProgressId,
    });
    return payment;
  }

  private stageDirectFacts<T>(write: () => T): { value: T; events: GameEvent[] } {
    if (this.directFacts) throw new Error('Nested direct settlement');
    const events: GameEvent[] = [];
    this.directFacts = events;
    try {
      return { value:write(), events };
    } finally {
      this.directFacts = undefined;
    }
  }

  writeThenReact<T>(write: () => T): T {
    this.assertWrite();
    const { value, events } = this.stageDirectFacts(write);
    for (const event of events) this.eventBus.emit(event);
    return value;
  }

  private settleCommerce<T>(payment: PaymentAuthorization, write: () => T): {
    value: T; ledger: readonly CommerceLedgerRow[];
  } {
    if (this.paymentReactions) throw new Error('NestedCommerceSettlement');
    const pinned = this.paymentAuthorizations.get(payment)?.addresses;
    const journal = new PaymentReactionLedger(payment);
    const { value, events } = this.stageDirectFacts(write);
    this.paymentReactions = journal;
    try {
      for (const event of events) this.eventBus.emit(event);
    } finally {
      this.paymentReactions = undefined;
    }
    const state = this.current;
    return { value, ledger:journal.finish(account => {
      const current = bindPaymentAccount(this.resourceDefinitions, state, account);
      const address = pinned?.get(accountKey(account)) ?? current;
      if (!sameWalletOwner(address.owner, current.owner)) throw new Error('PaymentAccountChanged');
      return readPaymentAccount(state, address).rawBefore;
    }) };
  }

  private accountChanged(account: Account, before: number, after: number): void {
    this.paymentReactions?.record(account,before,after,this.eventBus.readWitnessFact());
  }

  private writeItemBalance(id: string, after: number, keepZero = false): void {
    const bucket = this.current.inventory;
    const before = bucket[id] ?? 0;
    if (after === 0 && !keepZero) delete bucket[id];
    else bucket[id] = after;
    if (this.paymentReactions && before !== after) this.accountChanged(itemAccount(id),before,after);
  }

  private writeFragmentBalance(id: string, after: number, keepZero = false): void {
    const bucket = this.current.fragments ??= {};
    const before = bucket[id] ?? 0;
    if (after === 0 && !keepZero) delete bucket[id];
    else bucket[id] = after;
    if (this.paymentReactions && before !== after) {
      const scope = this.characterCatalog?.rosterScope();
      if (!scope) throw new Error('FragmentAccountWithoutRosterScope');
      this.accountChanged({kind:'fragment',scope,id},before,after);
    }
  }

  private emit(event: GameEvent): void {
    this.commandCommit.markProgressChanged();
    const payload = { ...event } as GameEvent;
    // 惰性统计上下文：仅在消费方实际访问 event.stats 时才深拷贝三层统计，
    // 消除每事件（每 Tick 的 2R+1 个）急切构建完整 StatsContext 快照的开销。
    const statsService = this.statsService;
    if (statsService) {
      let cached: StatsContext | undefined;
      Object.defineProperty(payload, 'stats', {
        // The committed observation captures the event-time projection; ordinary
        // high-frequency observers do not cause a full Stats copy every frame.
        enumerable: this.eventBus.preparing,
        configurable: true,
        get: () => (cached ??= statsService.getContext()),
      });
    }
    if (this.directFacts) this.directFacts.push(payload);
    else this.eventBus.emit(payload);
  }

  /** Required cache maintenance before any subsequent rule sees the value. */
  setResourceInvalidator(invalidate: (resource: string) => void): void {
    this.resourceInvalidator = invalidate;
  }

  private writeResource(address: ResourceAddress, newValue: number): void {
    const { id: resource, owner } = address;
    const state = this.current;
    const bucket = owner.scope === 'Global' ? (state.globalResources ??= {}) : state.resources;
    const before = bucket[resource];
    bucket[resource] = newValue;
    if (before !== newValue) {
      this.resourceInvalidator?.(resource);
      if (this.paymentReactions) this.accountChanged({ kind: 'resource', scope: owner.scope === 'Global' ? 'global' : 'init', id: resource },before ?? 0,newValue);
    }
  }

  /** Installation into the current workspace, not an authorization endpoint. */
  applyAuthorizedPayment(payment: PaymentAuthorization, grantKind: 'tradeCredit' | 'rewarded' = 'tradeCredit'): void {
    const proof = this.paymentAuthorizations.get(payment);
    if (!this.workState || !payment.payable || !proof || proof.state !== this.workState) throw new Error('PaymentNotPrepared');
    const state = this.current;
    if (state.progressId !== proof.progressId || state.activeInit !== proof.initId || state.worldProgressId !== proof.worldProgressId) {
      throw new Error('PaymentOwnerChanged');
    }
    const prepared = payment.accounts.map(row => {
      const address = proof.addresses.get(accountKey(row.account));
      const current = bindPaymentAccount(this.resourceDefinitions, state, row.account);
      if (!address || !sameWalletOwner(address.owner, current.owner) || row.rawAfter === null
        || readPaymentAccount(state, address).rawBefore !== row.rawBefore) throw new Error('PaymentAccountChanged');
      return { row, address };
    });
    this.paymentAuthorizations.delete(payment);
    for (const { row, address } of prepared) this.applyPaymentAccount(row, address, grantKind);
  }

  private applyPaymentAccount(row: AccountSettlement, address: PaymentAddress, grantKind: 'tradeCredit' | 'rewarded'): void {
    const { account, rawAfter, debit, credit } = row;
    const actual = rawAfter!;
    const paid = numericAmount(debit);
    const granted = numericAmount(credit);
    const delta = numericAmount({ units: (BigInt(credit.units) - BigInt(debit.units)).toString(), scale: debit.scale });
    if (account.kind === 'resource') {
      const oldValue = row.rawBefore;
      if (oldValue !== actual) this.writeResource({ id: account.id, owner: address.owner }, actual);
      const afterDebit = row.rawAfterDebit!;
      // The two actual account legs survive a zero-net exchange. Gacha's grant is a
      // duplicate reward, not trade proceeds. A quote or replay never comes here.
      this.statsService?.recordResourceFlow(account.id, afterDebit - oldValue, 'consumed');
      this.statsService?.recordResourceFlow(account.id, actual - afterDebit, grantKind);
      // Split a commerce fact only when its corresponding authorized account
      // phase changes. The fixed-scale charged amount remains in the receipt.
      if (grantKind === 'rewarded') {
        if (paid && oldValue !== afterDebit) {
          this.emit({ type:'resourceChanged', resource:account.id, delta:-paid, oldValue, newValue:afterDebit });
        }
        if (granted && afterDebit !== actual) {
          this.emit({ type:'resourceChanged', resource:account.id, delta:granted, oldValue:afterDebit, newValue:actual });
        }
      } else if (oldValue !== actual || oldValue !== afterDebit) {
        this.emit({ type:'resourceChanged', resource:account.id, delta, oldValue, newValue:actual });
      }
    } else if (account.kind === 'item') {
      if (delta) this.writeItemBalance(account.id,actual);
      if (paid) this.statsService?.recordItemChange(account.id, -paid);
      if (granted) this.statsService?.recordItemChange(account.id, granted);
      if (delta) this.emit({ type: 'itemCollected', itemId: account.id, count: delta, newTotal: actual });
    } else if (delta) this.writeFragmentBalance(account.id,actual);
  }

  private resourceAddress(id: string): ResourceAddress {
    const address = resolveResourceAddress(this.resourceDefinitions, id, this.current);
    if (!address) throw new Error(this.resourceDefinitions.resourceWalletOf(id) === undefined
      ? `UnknownResource:${id}` : `ResourceWithoutOwner:${id}`);
    return address;
  }

  changeResource(resource: string, delta: number, origin: 'rewarded' | 'adjustment' = delta > 0 ? 'rewarded' : 'adjustment'): number {
    const address = this.resourceAddress(resource);
    const before = readResourceAt(address, this.current);
    return this.commitResourceValue(address, before, before + delta, origin);
  }

  /** Called by a content-authorized manual income command, never by the automatic tick. */
  creditClickedResource(resource: string, amount: number): number {
    if (!this.workState || !Number.isFinite(amount) || amount <= 0) throw new Error('InvalidClickCredit');
    const address = this.resourceAddress(resource);
    const before = readResourceAt(address, this.current);
    return this.commitResourceValue(address, before, before + amount, 'clicked') - before;
  }

  private commitResourceValue(address: ResourceAddress, before: number, after: number, origin: ResourceFlowOrigin): number {
    const fact = resourceChange(address.id, before, after);
    if (fact) {
      this.writeResource(address, after);
      this.statsService?.recordResourceFlow(address.id, fact.delta, origin);
    }
    this.commitEffectReceipt('setResource', 'addResource');
    if (fact) this.emit(fact);
    return after;
  }

  /** Frame progress changes only in the same draft as its necessary domain facts. */
  enterFrame(previous: number): number {
    if (!this.workState || this.workState.totalFrames !== previous || !this.workState.activeInit) throw new Error('FrameWithoutCurrentWorld');
    const frame = checkedFrameAdd(previous, 1, 'totalFrames');
    this.workState.totalFrames = frame;
    return frame;
  }

  /** A finite, positive production credit returns this write's actual delta, not a later event-adjusted balance. */
  produceResource(resource: string, gain: number, witness?: WitnessWriter): number {
    if (!this.workState || !Number.isFinite(gain) || gain <= 0) throw new Error('InvalidProductionCredit');
    const address = this.resourceAddress(resource);
    const { before, after, actual } = projectProductionCredit(resource, readResourceAt(address, this.current), gain);
    if (actual === 0) {
      if (witness) witness.step({ kind: 'settle', resource, computed: witnessNumber(gain), actual: 0, before: witnessNumber(before), after: witnessNumber(before) });
      return 0;
    }
    this.writeResource(address, after);
    this.statsService?.recordResourceFlow(resource, actual, 'produced');
    if (witness) witness.step({ kind: 'settle', resource, computed: witnessNumber(gain), actual: witnessNumber(actual),
      before: witnessNumber(before), after: witnessNumber(after), fact: this.eventBus.nextWitnessFact('resourceChanged') });
    this.emit({ type: 'resourceChanged', resource, delta: actual, oldValue: before, newValue: after });
    return actual;
  }

  /** The detached game draft owns credit, production counters, and the consumed frontier together.
   * No online production/resource-change event is emitted. Those carry business triggers. */
  applyOfflineProduction(context: CommandPreparation, plan: Extract<OfflineWindowPlan, { kind: 'window' }>,
    rows: readonly OfflineProductionRow[], receipt: OfflineSettlementReceipt): void {
    this.commandCommit.assertPreparation(context);
    const state = this.workState;
    const window = state?.offline;
    if (!state || !window || window.open || !sameOfflineOwner(window.owner, plan.owner)
        || window.since !== plan.window.since || window.through !== plan.consumedThrough
        || window.eligibleMs !== plan.elapsedMs || window.remainderMs !== plan.window.remainderMs) {
      throw new Error('OfflineFrontierChanged');
    }
    for (const row of rows) {
      const current = this.resourceAddress(row.account.id);
      if (!sameWalletOwner(row.account.owner, current.owner) || readResourceAt(current, state) !== row.before
          || row.actual !== row.after - row.before || row.actual < 0) throw new Error('OfflineAccountChanged');
    }
    for (const row of rows) {
      if (!row.actual) continue;
      this.writeResource(row.account, row.after);
      this.statsService?.recordResourceFlow(row.account.id, row.actual, 'produced');
    }
    state.offline = { ...plan.next, open: false, lastReceipt: receipt };
  }

  setResource(resource: string, value: number): number {
    const address = this.resourceAddress(resource);
    return this.commitResourceValue(address, readResourceAt(address, this.current), value, 'adjustment');
  }

  setSpotLevel(spotId: string, level: number): void {
    if (!this.canMutateSpot(spotId)) return;
    const oldLevel = this.current.spotLevels[spotId] ?? 0;
    if (!Number.isSafeInteger(level) || level < 0) throw new Error(`InvalidSpotLevel:${spotId}`);
    if (oldLevel === level) return;
    this.current.spotLevels[spotId] = level;
    this.statsService?.recordSpotLevel(oldLevel, level);
    this.commitEffectReceipt('setSpotLevel', 'addSpotLevel');
    this.emit({ type: 'spotLevelChanged', spotId, oldLevel, newLevel: level });
  }

  /** 清理一个已删除临时 Spot 的状态与各 Init 快照；不重载 Registry。 */
  purgeSpotData(spotId: string): void {
    delete this.current.spotLevels[spotId];
    for (const snapshot of Object.values(this.current.initSnapshots ?? {})) {
      delete snapshot.spotLevels[spotId];
    }
    if (this.current.spotTagOverrides) delete this.current.spotTagOverrides[spotId];
  }

  addSpotLevel(spotId: string, delta: number): number {
    if (!this.canMutateSpot(spotId)) return this.current.spotLevels[spotId] ?? 0;
    const next = (this.current.spotLevels[spotId] ?? 0) + delta;
    this.setSpotLevel(spotId, next);
    return next;
  }

  /**
   * 获得角色差分（一切获得途径的统一入口）。
   * - 首次获得：创建 VariantProgress（level=1/exp=0/stars=0），不发碎片。
   * - 重复获得：不改动培养，返还该变体自己的碎片 + 附加资源
   *   （rewards 缺省 = 1 碎片防呆；卡池调用时传池配置的 dupRewards）。
   * @returns 实际结算结果（重复标记与返还明细）。
   */
  acquireCharacter(
    variantId: VariantId,
    via: CharacterAcquireVia,
    rewards?: DupRewards,
    accountedRewards = false,
  ): { duplicate: boolean; shards: number; bonusResources: Record<string, number> } {
    const variant = this.characterCatalog?.getVariant(variantId);
    if (!variant) throw new Error(`[acquireCharacter] 未知差分: ${variantId}`);
    const state = this.current;
    const historyIdentity = this.historyIdentity(variantId);
    state.roster ??= {};
    state.fragments ??= {};

    const existing = state.roster[variantId];
    let duplicate = false;
    let shards = 0;
    let bonusResources: Record<string, number> = {};
    if (!existing) {
      state.roster[variantId] = {
        variantId,
        acquiredVia: via,
        level: 1,
        exp: 0,
        stars: 0,
        colorEquipment: null,
        affectionLevel: 1,
        affectionExp: 0,
      };
    } else {
      duplicate = true;
      shards = rewards?.shards ?? 1;
      bonusResources = rewards?.bonusResources ?? {};
      if (!accountedRewards) {
        this.writeFragmentBalance(variantId,(state.fragments[variantId] ?? 0) + shards,true);
        for (const [resource, amount] of Object.entries(bonusResources)) {
          if (amount !== 0) this.changeResource(resource, amount);
        }
      }
    }

    // An acquisition is evidence of an acquisition, not of an existing
    // roster level, which may have been earned under a different winner.
    recordCharacterHistory(state, historyIdentity, { acquisitions: 1, peakLevel: 1, peakAffection: 1 });

    this.commitEffectReceipt('grantCharacter');
    this.emit({ type: 'characterAcquired', variantId, via, duplicate, shards, bonusResources });
    return { duplicate, shards, bonusResources };
  }

  /** 聊天消息标记已读（幂等：已读不再发事件）。 */
  markChatRead(messageId: string): void {
    const state = this.current;
    state.chatRead ??= {};
    if (state.chatRead[messageId]) return;
    state.chatRead[messageId] = true;
    this.emit({ type: 'chatReadChanged', messageId });
  }

  /**
   * 好感写入口：增加好感小值（支持一次跨多级；达星级锁后小值截断）。
   * 未拥有 / delta <= 0 拒绝（与 addExp 一致）。等级高于新 cap 时只升不降，仅阻止继续积累。
   */
  addAffectionExp(variantId: VariantId, delta: number): { ok: boolean; newLevel: number; newExp: number } {
    const variant = this.characterCatalog?.getVariant(variantId);
    if (!variant) throw new Error(`[addAffectionExp] 未知差分: ${variantId}`);
    const entry = this.current.roster?.[variantId];
    if (!entry) return { ok: false, newLevel: 0, newExp: 0 };

    const config = this.affectionConfigOf();
    const cap = this.progression!.affectionLevelCapOf(config, variant, entry.stars);
    const result = this.progression!.applyAffectionExp(config, entry, cap, variant, delta);
    if (!result.ok) return { ok: false, newLevel: entry.affectionLevel ?? 1, newExp: entry.affectionExp ?? 0 };

    const identity = this.historyIdentity(variantId);
    this.current.roster![variantId] = result.entry;
    recordCharacterHistory(this.current, identity, { appliedAffectionExp: result.applied,
      ...(result.leveledUp ? { peakAffection: result.entry.affectionLevel } : {}) });
    this.commitEffectReceipt('addAffectionExp');
    this.emit({
      type: 'characterProgressChanged',
      variantId,
      domain: 'affection',
      before: entry.affectionLevel ?? 1,
      after: result.entry.affectionLevel ?? 1,
      source: 'addAffectionExp',
    });
    return { ok: true, newLevel: result.entry.affectionLevel ?? 1, newExp: result.entry.affectionExp ?? 0 };
  }

  commitGachaSettlement(
    poolId: string, variantId: VariantId, counters: GachaPoolState,
    rewards: DupRewards, payment: PaymentAuthorization,
  ) {
    if (!this.characterCatalog?.getVariant(variantId)) throw new Error('GachaVariantNotFound');
    return this.settleCommerce(payment, () => {
      this.applyAuthorizedPayment(payment, 'rewarded');
      const acquired = this.acquireCharacter(variantId, 'gacha', rewards, true);
      (this.current.gachaState ??= {})[poolId] = counters;
      return acquired;
    });
  }

  commitInitSettlement(initId: string, payment: PaymentAuthorization): readonly CommerceLedgerRow[] {
    return this.settleCommerce(payment, () => {
      this.applyAuthorizedPayment(payment);
      if (!this.unlockInit(initId)) throw new Error('InitAlreadyUnlockedDuringSettlement');
    }).ledger;
  }

  /** 差分并入世界 Pool（幂等去重；由 AvailabilityService 在池关闭条件满足时调用）。 */
  mergeIntoWorldPool(variantIds: VariantId[]): void {
    const state = this.current;
    const world = new Set(state.worldPool ?? []);
    let changed = false;
    for (const id of variantIds) {
      if (!world.has(id)) {
        world.add(id);
        changed = true;
      }
    }
    if (changed) state.worldPool = [...world];
  }

  // --- 色彩组与色彩装备（docs-824/04e-color-derivation.md） ---

  /** 色彩组入库存（写层不做条件判定——由 ColorSystem 校验后调用；幂等）。 */
  unlockGroup(groupId: string): boolean {
    const state = this.current;
    state.groupsOwned ??= [];
    if (state.groupsOwned.includes(groupId)) return false;
    state.groupsOwned.push(groupId);
    this.emit({ type: 'groupUnlocked', groupId });
    return true;
  }

  /** 色彩装备入库存（写层不做条件判定——由 ColorEquipmentSystem 校验后调用；幂等）。 */
  collectEquipment(equipmentId: string): boolean {
    const state = this.current;
    state.equipmentsOwned ??= [];
    if (state.equipmentsOwned.includes(equipmentId)) return false;
    state.equipmentsOwned.push(equipmentId);
    this.emit({ type: 'equipmentCollected', equipmentId });
    return true;
  }

  /** 装备色彩装备到变体单装备槽。未拥有差分/装备均拒绝。 */
  equipEquipment(variantId: VariantId, equipmentId: string): { ok: boolean; reason?: string } {
    const variant = this.characterCatalog?.getVariant(variantId);
    if (!variant) throw new Error(`[equipEquipment] 未知差分: ${variantId}`);
    const entry = this.current.roster?.[variantId];
    if (!entry) return { ok: false, reason: 'no-entry' };
    if (!this.current.equipmentsOwned?.includes(equipmentId)) return { ok: false, reason: 'not-owned' };
    if (!this.characterCatalog?.getColorEquipment(equipmentId)) return { ok: false, reason: 'unknown-equipment' };
    if (entry.colorEquipment === equipmentId) return { ok: false, reason: 'already-equipped' };
    entry.colorEquipment = equipmentId;
    this.emit({ type: 'characterProgressChanged', variantId, domain: 'colorEquipment', source: 'equipEquipment' });
    this.emit({ type: 'equipmentEquipped', variantId, equipmentId });
    return { ok: true };
  }

  /** 卸下变体装备的色彩装备。 */
  unequipEquipment(variantId: VariantId): boolean {
    const entry = this.current.roster?.[variantId];
    if (!entry || entry.colorEquipment === null) return false;
    entry.colorEquipment = null;
    this.emit({ type: 'characterProgressChanged', variantId, domain: 'colorEquipment', source: 'unequipEquipment' });
    return true;
  }

  // --- 装备（Gear）：三固定槽 + 经验成长 + tier 升级 ---

  /** 解析差分某槽的类型线定义与养成条目。 */
  private gearContext(
    variantId: VariantId,
    slotIndex: number,
  ): { gear?: GearDef; entry?: VariantProgress; reason?: GearActionReason } {
    const variant = this.characterCatalog?.getVariant(variantId);
    const entry = this.current.roster?.[variantId];
    if (!variant || !entry) return { reason: 'no-entry' };
    const gearId = variant.progression?.gearSlots?.[slotIndex]?.gear;
    const gear = gearId ? this.characterCatalog?.getGear(gearId) : undefined;
    if (!gear) return { reason: 'no-slot' };
    return { gear, entry };
  }

  private gearCosts(costs: readonly GearCostDef[] = []): Record<string, number> {
    const counts: Record<string, number> = Object.create(null);
    for (const { itemId, amount } of costs) counts[itemId] = (counts[itemId] ?? 0) + amount;
    return counts;
  }

  private gearCostsPayable(costs: Record<string, number>): boolean {
    return Object.entries(costs).every(([id, count]) => Number.isSafeInteger(count) && count >= 0
      && (this.current.inventory[id] ?? 0) >= count);
  }

  private payGearCosts(costs: Record<string, number>): void {
    for (const [id, count] of Object.entries(costs)) if (count && !this.removeItem(id,count)) throw new Error('GearCostChanged');
  }

  private commitGear<T extends { ok: boolean; reason?: GearActionReason }>(name: string, write: () => T): T | { ok: false; reason: 'unknown' } {
    const result = this.commandCommit.execute(name, () => ready(this.writeThenReact(write)));
    return result.status === 'committed' ? result.result : { ok: false, reason: 'unknown' };
  }

  /** 装配装备到空槽：消耗 T1 图纸 ×N 写入 tier 1 / level 1 / exp 0。不提供卸下。 */
  equipGear(variantId: VariantId, slotIndex: number): { ok: boolean; reason?: GearActionReason } {
    if (!this.workState) return this.commitGear('character.equipGear', () => this.equipGear(variantId, slotIndex));
    const ctx = this.gearContext(variantId, slotIndex);
    if (!ctx.gear || !ctx.entry) return { ok: false, reason: ctx.reason ?? 'unknown' };
    const { gear, entry } = ctx;
    if (entry.gear?.[slotIndex]) return { ok: false, reason: 'already-equipped' };
    const tier1 = gear.tiers.find(t => t.tier === 1);
    if (!tier1) return { ok: false, reason: 'no-tier' };
    const spentMaterials = this.gearCosts(tier1.upgradeCost);
    if (!this.gearCostsPayable(spentMaterials)) return { ok: false, reason: 'insufficient-material' };
    const identity = this.historyIdentity(variantId);
    this.payGearCosts(spentMaterials);
    (entry.gear ??= [])[slotIndex] = { tier: 1, level: 1, exp: 0 };
    recordCharacterHistory(this.current, identity, { spentMaterials });
    this.emit({ type: 'characterProgressChanged', variantId, domain: 'gear', after: 1, source: 'equipGear' });
    return { ok: true };
  }

  /** 消耗经验材料升级装备经验；溢出经验自动进位，等级不超过当前 tier 上限。 */
  feedGearExp(
    variantId: VariantId,
    slotIndex: number,
    itemId: string,
    count: number,
  ): { ok: boolean; reason?: GearActionReason } {
    if (!this.workState) return this.commitGear('character.feedGearExp', () => this.feedGearExp(variantId,slotIndex,itemId,count));
    if (!Number.isSafeInteger(count) || count <= 0) return { ok: false, reason: 'unknown' };
    const ctx = this.gearContext(variantId, slotIndex);
    if (!ctx.gear || !ctx.entry) return { ok: false, reason: ctx.reason ?? 'unknown' };
    const progress = ctx.entry.gear?.[slotIndex];
    if (!progress) return { ok: false, reason: 'not-equipped' };
    const tierDef = ctx.gear.tiers.find(t => t.tier === progress.tier);
    if (!tierDef) return { ok: false, reason: 'no-tier' };
    if (progress.level >= tierDef.levelCap) return { ok: false, reason: 'max-level' };
    const material = this.characterCatalog?.getGearConfig()?.expItems.find(m => m.itemId === itemId);
    if (!material) return { ok: false, reason: 'invalid-material' };
    if ((this.current.inventory[itemId] ?? 0) < count) return { ok: false, reason: 'insufficient-material' };
    const identity = this.historyIdentity(variantId);
    this.payGearCosts({ [itemId]:count });
    progress.exp += material.exp * count;
    while (progress.level < tierDef.levelCap && progress.exp >= tierDef.expPerLevel) {
      progress.exp -= tierDef.expPerLevel;
      progress.level += 1;
    }
    if (progress.level >= tierDef.levelCap) progress.exp = 0;
    recordCharacterHistory(this.current, identity, { spentMaterials: { [itemId]: count } });
    this.emit({ type: 'characterProgressChanged', variantId, domain: 'gear', after: progress.level, source: 'feedGearExp' });
    return { ok: true };
  }

  /** 当前 tier 满级后，消耗下一 tier 图纸升级 tier（等级/经验保留）。 */
  upgradeGearTier(variantId: VariantId, slotIndex: number): { ok: boolean; reason?: GearActionReason } {
    if (!this.workState) return this.commitGear('character.upgradeGearTier', () => this.upgradeGearTier(variantId,slotIndex));
    const ctx = this.gearContext(variantId, slotIndex);
    if (!ctx.gear || !ctx.entry) return { ok: false, reason: ctx.reason ?? 'unknown' };
    const progress = ctx.entry.gear?.[slotIndex];
    if (!progress) return { ok: false, reason: 'not-equipped' };
    const tierDef = ctx.gear.tiers.find(t => t.tier === progress.tier);
    if (!tierDef) return { ok: false, reason: 'no-tier' };
    if (progress.level < tierDef.levelCap) return { ok: false, reason: 'not-max-level' };
    const nextTier = ctx.gear.tiers.find(t => t.tier === progress.tier + 1);
    if (!nextTier) return { ok: false, reason: 'max-tier' };
    const spentMaterials = this.gearCosts(nextTier.upgradeCost);
    if (!this.gearCostsPayable(spentMaterials)) return { ok: false, reason: 'insufficient-material' };
    const identity = this.historyIdentity(variantId);
    this.payGearCosts(spentMaterials);
    progress.tier = nextTier.tier;
    recordCharacterHistory(this.current, identity, { spentMaterials });
    this.emit({ type: 'characterProgressChanged', variantId, domain: 'gear', after: progress.tier, source: 'upgradeGearTier' });
    return { ok: true };
  }

  /** 激活界面主题（全局单选）。未拥有色彩组拒绝；同值幂等不发事件。 */
  activateTheme(groupId: string | null): boolean {
    if (groupId !== null && !this.current.groupsOwned?.includes(groupId)) {
      return false;
    }
    clearLegacyGlobalThemeAttachment(this.current);
    const selection: ActiveThemeSelection = groupId === null
      ? { kind: 'system' }
      : { kind: 'color-group', id: groupId };
    const alreadyActive = sameThemeSelection(this.current.activeTheme, selection);
    this.current.activeTheme = selection;
    if (alreadyActive) return true;
    this.emit({ type: 'themeChanged', groupId, selection });
    return true;
  }

  /** 激活已保存的独立用户主题；不存在的记录不能被静默解释为旧主题。 */
  activateCustomTheme(customThemeId: string): boolean {
    if (!this.current.customThemes?.[customThemeId]) return false;
    clearLegacyGlobalThemeAttachment(this.current);
    const selection: ActiveThemeSelection = { kind: 'custom', id: customThemeId };
    const alreadyActive = sameThemeSelection(this.current.activeTheme, selection)
      && this.current.userTheme?.enabled === true
      && this.current.userTheme.customThemeId === customThemeId;
    if (alreadyActive) return true;
    this.current.activeTheme = selection;
    const current = this.current.userTheme ?? { enabled: false, revision: 0 };
    this.current.userTheme = {
      ...current,
      enabled: true,
      customThemeId,
      revision: current.revision + 1,
      updatedAtFrame: this.current.totalFrames,
    };
    this.emit({ type: 'themeChanged', groupId: null, selection });
    this.emit({ type: 'userThemeChanged', enabled: true });
    return true;
  }

  /** 设置玩家自定义的主题层优先级（低→高；包含 Init 场景层）。非法顺序回退默认。 */
  setThemeLayerOrder(order: ThemeOrderScope[]): boolean {
    const scopes: ThemeOrderScope[] = ['player', 'area', 'student'];
    const extendedScopes: ThemeOrderScope[] = ['player', 'init', 'area', 'student'];
    const valid = (order.length === scopes.length && scopes.every(s => order.includes(s)))
      || (order.length === extendedScopes.length && extendedScopes.every(s => order.includes(s)));
    const next = valid
      ? order.length === scopes.length
        ? (() => { const expanded = [...order]; expanded.splice(Math.max(0, expanded.indexOf('area')), 0, 'init'); return expanded; })()
        : [...order]
      : undefined;
    if (this.current.themeLayerOrder === next) return true;
    this.current.themeLayerOrder = next;
    const selection = activeThemeOf(this.current);
    this.emit({ type: 'themeChanged', groupId: selection.kind === 'color-group' ? selection.id : null, selection });
    return true;
  }

  /** 原子保存用户主题；仅由 UserThemeService 在能力和结构校验通过后调用。 */
  setUserTheme(draft: UserThemeDraft, enabled = true): boolean {
    const state = this.current;
    clearLegacyGlobalThemeAttachment(state);
    const current: UserThemeState = this.current.userTheme ?? { enabled: false, revision: 0 };
    const id = current.customThemeId ?? 'user:theme:default';
    const previous = state.customThemes?.[id];
    const now = state.totalFrames;
    const stored: StoredCustomTheme = {
      ...structuredClone(draft),
      id,
      name: previous?.name ?? '自定义主题',
      baseThemeRef: previous?.baseThemeRef ?? { kind: 'system' },
      createdAt: previous?.createdAt ?? now,
      updatedAt: now,
    };
    state.customThemes = { ...(state.customThemes ?? {}), [id]: stored };
    this.current.userTheme = {
      enabled,
      revision: current.revision + 1,
      updatedAtFrame: now,
      customThemeId: id,
    };
    const previousSelection = activeThemeOf(state);
    const nextSelection: ActiveThemeSelection = enabled
      ? { kind: 'custom', id }
      : previousSelection.kind === 'custom'
        ? { kind: 'system' }
        : previousSelection;
    state.activeTheme = nextSelection;
    if (!sameThemeSelection(previousSelection, nextSelection)) {
      this.emit({
        type: 'themeChanged',
        groupId: nextSelection.kind === 'color-group' ? nextSelection.id : null,
        selection: nextSelection,
      });
    }
    this.emit({ type: 'userThemeChanged', enabled });
    return true;
  }

  /** 切换用户主题应用状态，不改变已保存的主题内容。 */
  setUserThemeEnabled(enabled: boolean): boolean {
    const current = this.current.userTheme;
    if (!current) return false;
    clearLegacyGlobalThemeAttachment(this.current);
    const id = current.customThemeId ?? 'user:theme:default';
    if (enabled && !this.current.customThemes?.[id]) return false;
    const previousSelection = activeThemeOf(this.current);
    const nextSelection: ActiveThemeSelection = enabled
      ? { kind: 'custom', id }
      : previousSelection.kind === 'custom'
        ? { kind: 'system' }
        : previousSelection;
    const metadataChanged = current.enabled !== enabled;
    if (!metadataChanged && sameThemeSelection(previousSelection, nextSelection)) return true;
    if (metadataChanged) {
      current.enabled = enabled;
      current.revision += 1;
      current.updatedAtFrame = this.current.totalFrames;
    }
    this.current.activeTheme = nextSelection;
    if (!sameThemeSelection(previousSelection, nextSelection)) {
      this.emit({
        type: 'themeChanged',
        groupId: nextSelection.kind === 'color-group' ? nextSelection.id : null,
        selection: nextSelection,
      });
    }
    if (metadataChanged) this.emit({ type: 'userThemeChanged', enabled });
    return true;
  }

  /** 保存独立用户主题及其应用关系；供更通用的主题编辑入口使用。 */
  saveCustomTheme(theme: StoredCustomTheme, attachment: ThemeAttachment | null = null): boolean {
    if (attachment?.target === 'base') return false;
    clearLegacyGlobalThemeAttachment(this.current);
    this.current.customThemes = { ...(this.current.customThemes ?? {}), [theme.id]: structuredClone(theme) };
    if (attachment) {
      this.current.themeAttachments = { ...(this.current.themeAttachments ?? {}), [attachment.target]: structuredClone(attachment) };
    }
    this.emit({ type: 'userThemeChanged', enabled: attachment?.enabled ?? false });
    return true;
  }

  /** 改变自定义主题挂靠，不修改主题本体。 */
  setThemeAttachment(target: string, attachment: ThemeAttachment | null): boolean {
    if (target === 'base') return false;
    clearLegacyGlobalThemeAttachment(this.current);
    const attachments = { ...(this.current.themeAttachments ?? {}) };
    if (attachment === null) delete attachments[target];
    else attachments[target] = structuredClone(attachment);
    this.current.themeAttachments = attachments;
    this.emit({ type: 'userThemeChanged', enabled: attachment?.enabled ?? false });
    return true;
  }

  /** 实体配色设计入库存（写层不做条件判定——由 ColorSystem 校验后调用；幂等）。 */
  unlockEntityDesign(entityKey: string, designId: string): boolean {
    const state = this.current;
    const owned = (state.entityThemeDesignsOwned ??= {});
    const list = (owned[entityKey] ??= []);
    if (list.includes(designId)) return false;
    list.push(designId);
    this.emit({ type: 'entityDesignUnlocked', entityKey, designId });
    return true;
  }

  /** 设置实体主题槽（null 清除，回退声明默认）。 */
  setEntityThemeSlot(entityKey: string, slot: EntityThemeSlot | null): boolean {
    const state = this.current;
    const cur = state.entityThemeSlots?.[entityKey];
    const next = slot ?? null;
    if (cur === next) return true;
    if (state.entityThemeSlots == null) {
      if (next === null) return true;
      state.entityThemeSlots = {};
    }
    if (next === null) delete state.entityThemeSlots[entityKey];
    else state.entityThemeSlots[entityKey] = next;
    if (state.currentAreaId && entityKey === `area:${state.currentAreaId}` && activeThemeOf(state).kind !== 'system') {
      state.activeTheme = { kind: 'system' };
      this.emit({ type: 'themeChanged', groupId: null, selection: state.activeTheme });
    }
    this.emit({ type: 'entityThemeChanged', entityKey });
    return true;
  }

  /** 设置 Global 实体表现偏好；只持久化声明的 addition ID。 */
  setEntityPresentationSelection(entityKey: EntityPresentationKey, optionId: string | null): boolean {
    const state = this.current;
    if (optionId !== null && (!this.entityPresentationSelectionValidator || !this.entityPresentationSelectionValidator(state, entityKey, optionId))) {
      return false;
    }
    const selections = (state.entityPresentationSelections ??= {});
    const current = selections[entityKey];
    if (optionId === null) {
      if (current === undefined) return true;
      delete selections[entityKey];
    } else {
      if (current === optionId) return true;
      selections[entityKey] = optionId;
    }
    this.emit({ type: 'entityPresentationChanged', entityKey, optionId });
    return true;
  }

  clearEntityPresentationSelection(entityKey: EntityPresentationKey): boolean {
    return this.setEntityPresentationSelection(entityKey, null);
  }

  /** 培养入口：加经验（支持一次跨多级；达有效上限后溢出截断）。未拥有/非法量拒绝。 */
  addExp(variantId: VariantId, amount: number): { ok: boolean; newLevel: number; newExp: number } {
    const variant = this.characterCatalog?.getVariant(variantId);
    if (!variant) throw new Error(`[addExp] 未知差分: ${variantId}`);
    const entry = this.current.roster?.[variantId];
    if (!entry) return { ok: false, newLevel: 0, newExp: 0 };

    const curve = this.curveOf(variant);
    const cap = this.progression!.resolveVariantLevelCap(curve, this.current.accountLevelCap);
    const result = this.progression!.applyExp(curve, entry, amount, cap);
    if (!result.ok) return { ok: false, newLevel: entry.level, newExp: entry.exp };

    const state = this.current;
    const identity = this.historyIdentity(variantId);
    state.roster![variantId] = result.entry;
    recordCharacterHistory(state, identity, { appliedExp: result.applied,
      ...(result.leveledUp ? { peakLevel: result.entry.level } : {}) });
    this.emit({
      type: 'characterProgressChanged',
      variantId,
      domain: result.leveledUp ? 'level' : 'experience',
      before: entry.level,
      after: result.entry.level,
      source: 'addExp',
    });
    return { ok: true, newLevel: result.entry.level, newExp: result.entry.exp };
  }

  commitStarSettlement(
    variantId: VariantId, expectedStars: number, spent: number, payment: PaymentAuthorization,
  ) {
    const variant = this.characterCatalog?.getVariant(variantId);
    const state = this.current;
    const entry = state.roster?.[variantId];
    if (!variant || !entry || entry.stars !== expectedStars || !this.workState) throw new Error('StarSettlementConflict');
    const identity = this.historyIdentity(variantId);
    return this.settleCommerce(payment, () => {
      this.applyAuthorizedPayment(payment);
      entry.stars++;
      const starsAfter = entry.stars;
      recordCharacterHistory(state, identity, { spentFragments: spent, peakStars: starsAfter });
      this.emit({
        type: 'characterProgressChanged', variantId, domain: 'star', before: expectedStars,
        after: starsAfter, source: 'breakthroughStar',
      });
      return starsAfter;
    });
  }

  addEnhancement(enhancementId: string): boolean {
    const state = this.current;
    if (state.unlockedEnhancements.includes(enhancementId)) return false;
    state.unlockedEnhancements.push(enhancementId);
    this.statsService?.recordEnhancementUnlocked();
    this.commitEffectReceipt('addEnhancement');
    this.emit({ type: 'enhancementAdded', enhancementId });
    return true;
  }

  removeEnhancement(enhancementId: string): boolean {
    const state = this.current;
    const idx = state.unlockedEnhancements.indexOf(enhancementId);
    if (idx < 0) return false;
    state.unlockedEnhancements.splice(idx, 1);
    this.emit({ type: 'enhancementRemoved', enhancementId });
    return true;
  }

  addItem(itemId: string, count: number, maxStack = Number.POSITIVE_INFINITY): number {
    const state = this.current;
    const previous = state.inventory[itemId] ?? 0;
    const next = Math.min(maxStack, previous + count);
    const actualCount = next - previous;
    this.writeItemBalance(itemId,next,true);
    this.statsService?.recordItemChange(itemId, actualCount);
    this.commitEffectReceipt('addItem');
    this.emit({
      type: 'itemCollected',
      itemId,
      count: actualCount,
      newTotal: next,
    });
    return next;
  }

  removeItem(itemId: string, count: number): boolean {
    const state = this.current;
    const current = state.inventory[itemId] ?? 0;
    if (count < 0 || current < count) return false;
    const next = current - count;
    this.writeItemBalance(itemId,next);
    this.statsService?.recordItemChange(itemId, -count);
    this.emit({
      type: 'itemCollected',
      itemId,
      count: -count,
      newTotal: next,
    });
    return true;
  }

  commitShopSettlement(commit: ShopSettlementCommit): readonly CommerceLedgerRow[] {
    return this.settleCommerce(commit.payment, () => {
      this.applyAuthorizedPayment(commit.payment);
      const state = this.current;
      for (const record of commit.records) {
        const bucket = record.lifetime === 'global'
          ? (state.globalShopPurchaseRecords ??= {})
          : (state.shopPurchaseRecords ??= {});
        bucket[record.key] = { purchasedQuantity: record.quantity };
      }
      for (const event of commit.purchasedEvents) this.emit(event);
    }).ledger;
  }

  /** Charges exactly one authorized consumable in the same draft as the Map's accepted step. */
  consumeMapRunItem(itemId:string): boolean {
    if (!this.workState) throw new Error('MapItemConsumptionRequiresWorkingState');
    const inventory = this.current.inventory;
    const count = inventory[itemId] ?? 0;
    if (!Number.isSafeInteger(count) || count < 1) return false;
    const next = count - 1;
    this.writeItemBalance(itemId,next);
    this.statsService?.recordItemChange(itemId,-1);
    this.emit({type:'itemCollected',itemId,count:-1,newTotal:next});
    return true;
  }

  /** Spot 费用与等级的一次提交点；调用方必须先完成完整的只读校验。 */
  commitSpotTransaction(commit: SpotTransactionCommit): void {
    if (!this.workState || !this.canMutateSpot(commit.spotId)) throw new Error('SpotSettlementOutOfScope');
    this.writeThenReact(() => {
      this.applyAuthorizedPayment(commit.payment);
      this.setSpotLevel(commit.spotId, commit.newLevel);
    });
  }

  unlockInit(initId: string): boolean {
    const state = this.current;
    if (state.unlockedInits.includes(initId)) return false;
    state.unlockedInits.push(initId);
    this.statsService?.recordInitUnlocked();
    this.commitEffectReceipt('unlockInit');
    this.emit({ type: 'initUnlocked', initId });
    return true;
  }

  commitRuleOnce(key: string): boolean {
    const state = this.current;
    if (state.triggersCompleted?.includes(key)) return false;
    state.triggersCompleted = [...(state.triggersCompleted ?? []), key];
    this.commandCommit.markProgressChanged();
    return true;
  }

  setFlag(flag: string, value: string): void {
    if (this.current.flags[flag] === value) return;
    this.current.flags[flag] = value;
    this.commitEffectReceipt('setFlag');
    this.emit({ type: 'flagChanged', flag, value });
  }

  createAreaStoryDelivery(delivery: Omit<AreaStoryDelivery, 'status'>): boolean {
    const deliveries = this.current.areaStoryDeliveries ?? (this.current.areaStoryDeliveries = []);
    if (deliveries.some(existing => existing.entryId === delivery.entryId)) return true;
    deliveries.push({ ...delivery, status: 'pending' });
    return true;
  }

  retainStoryDirectoryProgress(progress: AronaClickerState['retainedStoryDirectoryProgress']): void {
    this.current.retainedStoryDirectoryProgress = progress;
  }

  commitStoryCompletion(
    story: CompletedStory, directoryPath?: import('../types/story-state').StoryDirectoryPath,
    sourceDelivery?: Pick<AreaStoryDelivery,'entryId'|'areaId'|'sourceId'>,
  ): void {
    const state = this.current;
    if (!this.workState || story.completionId[0] !== state.worldProgressId) throw new Error('StoryCompletionNotPrepared');
    if (state.storyLog.some(row => row.completionId[0] === story.completionId[0] && row.completionId[1] === story.completionId[1])) {
      throw new Error('StoryCompletionAlreadyRecorded');
    }
    state.storyLog.push(detachReceipt(story));
    (state.storyEntryReads ??= {})[story.entryId] = 'completed';
    if (directoryPath) (state.storyDirectoryPaths ??= {})[story.entryId] = directoryPath;
    if (sourceDelivery) {
      const delivery = state.areaStoryDeliveries?.find(candidate => candidate.entryId === sourceDelivery.entryId
        && candidate.areaId === sourceDelivery.areaId && candidate.sourceId === sourceDelivery.sourceId);
      if (!delivery || delivery.status !== 'pending' || delivery.entryId !== story.entryId) throw new Error('StoryDeliveryConflict');
      delivery.status = 'completed';
    }
    this.statsService?.recordStoryCompleted(story.settlementStoryId);
    this.emit({ type: 'storyCompleted', storyId: story.settlementStoryId, entryId: story.entryId, completionId: story.completionId, wasFirst: story.wasFirst });
  }

  writeCompletionFacts(id: CompletedStory['completionId'], facts: CompletedStory['facts']): CompletedStory {
    if (!this.workState) throw new Error('StoryCompletionNotPrepared');
    const rows = this.current.storyLog;
    const index = rows.findIndex(row => row.completionId[0] === id[0] && row.completionId[1] === id[1]);
    if (index < 0) throw new Error('StoryCompletionMissing');
    return rows[index] = detachReceipt({ ...rows[index]!, facts });
  }

  enqueueStoryEffectStart(start: StoryEffectStart): boolean {
    const state = this.current;
    if (!this.workState || start.worldProgressId !== state.worldProgressId) throw new Error('StoryStartNotPrepared');
    const queue = state.storyEffectStarts ??= [];
    if (queue.some(row => row.requestId === start.requestId)) return false;
    if (!storyStartQueueFits([...queue, start])) throw new Error('StoryRequestLimitExceeded');
    queue.push(start);
    return true;
  }

  takeStoryEffectStart(request: StoryEffectStart): boolean {
    const state = this.current;
    if (!this.workState || state.worldProgressId !== request.worldProgressId) throw new Error('StoryStartNotPrepared');
    const queue = state.storyEffectStarts;
    const index = queue?.findIndex(row => this.samePendingStoryStart(row, request)) ?? -1;
    if (!queue || index < 0) return false;
    queue.splice(index, 1);
    return true;
  }

  requireExplicitStoryEffectRetry(request: StoryEffectStart): boolean {
    const state = this.current;
    if (!this.workState || state.worldProgressId !== request.worldProgressId) throw new Error('StoryStartNotPrepared');
    const queue = state.storyEffectStarts;
    const index = queue?.findIndex(row => this.samePendingStoryStart(row, request)) ?? -1;
    if (!queue || index < 0) return false;
    queue[index] = { ...queue[index]!, retryPolicy: 'explicit-only' };
    return true;
  }

  private samePendingStoryStart(row: StoryEffectStart, request: StoryEffectStart): boolean {
    return row.requestId === request.requestId && row.entryId === request.entryId
      && row.worldProgressId === request.worldProgressId && row.owner === request.owner
      && row.causalChainId === request.causalChainId && row.handoffCount === request.handoffCount
      && row.retryPolicy === request.retryPolicy && sameStoryBinding(row.binding, request.binding);
  }

  /**
   * 被动闲聊冷却表整体替换（key = entryId / poolId，value = 上次抽取帧）。
   * 由 StoryService 在被动闲聊完结时根据 entry/pool 的 cooldownFrames 写入。
   */
  commitPassiveDrawCursor(worldProgressId:string, expected:number):void {
    const state = this.current;
    if (state.worldProgressId !== worldProgressId || (state.passiveDrawCursor ?? 0) !== expected
      || !Number.isSafeInteger(expected) || expected < 0 || expected >= Number.MAX_SAFE_INTEGER) {
      throw new Error('PassiveDrawPositionChanged');
    }
    state.passiveDrawCursor = expected + 1;
    this.commandCommit.markProgressChanged();
  }

  setPassiveCooldowns(cooldowns: Record<string, number>): void {
    this.current.passiveCooldowns = cooldowns;
    this.emit({ type: 'passiveCooldownsChanged', cooldowns });
  }

  /**
   * 锁定某学生对话空间（阻断态）：播完声明了 block 条件的 PassiveStoryEntry 后调用，
   * 直到该条件组满足（由 recheckStudentBlocks 解除）。
   */
  setStudentBlock(variantId: VariantId, entryId: string): void {
    const state = this.current;
    state.studentBlocks ??= {};
    state.studentBlocks[variantId] = { entryId, setAtFrame: state.totalFrames };
    this.emit({ type: 'studentBlockChanged', variantId, blocked: true, entryId });
  }

  /** 解除某学生对话空间的阻断态（条件满足后由 GameInstance tick / 区域进入触发）。 */
  clearStudentBlock(variantId: VariantId): void {
    const state = this.current;
    if (!state.studentBlocks || !state.studentBlocks[variantId]) return;
    delete state.studentBlocks[variantId];
    this.emit({ type: 'studentBlockChanged', variantId, blocked: false });
  }

  /**
   * 运行时 Spot tag 增撤（spot-service 门面调用；单一写入口，docs-824/08 T6）。
   * 覆盖记录落 PlayerState.spotTagOverrides（global 层，随存档保留），
   * 有效 tags = 声明 + added − removed（registry.effectiveSpotTags 解析）。
   */
  applySpotTagChange(spotId: string, tag: TagPath, added: boolean): void {
    const state = this.current;
    const overrides = (state.spotTagOverrides ??= {});
    const key = tagKey(tag);
    const override: SpotTagOverride = overrides[spotId] ?? { added: [], removed: [] };
    if (added) {
      override.removed = override.removed.filter(t => tagKey(t) !== key);
      if (!override.added.some(t => tagKey(t) === key)) override.added.push(tag);
    } else {
      override.added = override.added.filter(t => tagKey(t) !== key);
      if (!override.removed.some(t => tagKey(t) === key)) override.removed.push(tag);
    }
    overrides[spotId] = override;
    this.emit({ type: 'spotTagChanged', spotId, tag: tagDisplay(tag), added });
  }

  /** 覆写某 Chara 的头像-人名对（player 层，随存档；partial 合并）。 */
  setCharaCustom(character: Character, override: CharaCustomOverride): void {
    const state = this.current;
    if (!state.charaCustom) state.charaCustom = {};
    const custom = state.charaCustom;
    custom[character] = { ...custom[character], ...override };
    this.emit({ type: 'charaCustomChanged', character });
  }

  /** 清除某 Chara 的玩家侧覆写（回到 chara 声明 / 兜底）。 */
  clearCharaCustom(character: Character): void {
    const state = this.current;
    if (!state.charaCustom || !state.charaCustom[character]) return;
    delete state.charaCustom[character];
    this.emit({ type: 'charaCustomChanged', character });
  }

  /** Record delivered Story prose and, when provided, the Entry that delivered it. */
  recordStoryRead(storyId: StoryId, talkletIndex: number, choiceIndex?: number, sourceEntryId?: string, directoryPath?: import('../types/story-state').StoryDirectoryPath): void {
    const state = this.current;
    if (sourceEntryId) (state.storyEntryReads ??= {})[sourceEntryId] ??= 'read';
    if (sourceEntryId && directoryPath) (state.storyDirectoryPaths ??= {})[sourceEntryId] = directoryPath;
    const logs = (state.storyReadLogs ??= {});
    const log = logs[storyId] ?? { readTalkletIndexes: [], chosenChoiceIndexes: {} };
    if (!log.readTalkletIndexes.includes(talkletIndex)) {
      log.readTalkletIndexes = [...log.readTalkletIndexes, talkletIndex].sort((a, b) => a - b);
    }
    if (choiceIndex !== undefined) {
      const chosen = log.chosenChoiceIndexes[talkletIndex] ?? [];
      if (!chosen.includes(choiceIndex)) {
        log.chosenChoiceIndexes = { ...log.chosenChoiceIndexes, [talkletIndex]: [...chosen, choiceIndex] };
      }
    }
    logs[storyId] = log;
  }

  /** 写 Extra 全局层（运行时动态数据；per-Init 层与数据包常量表保持只读）。 */
  setExtra(path: ExtraPath, value: ExtraValue): void {
    const state = this.current;
    state.extras ??= extra.dict({});
    setAtPath(state.extras, path, value);
    this.commitEffectReceipt('setExtra');
    this.emit({ type: 'extraChanged', path, value });
  }

  /** Extra 全局层数值增量：以三层合并视图生效值为基数（缺失按 0）；生效值 float 保持 float，其余按 int。 */
  addExtra(path: ExtraPath, delta: number): void {
    const state = this.current;
    const effective = this.extraReader(path);
    const current = toNumber(effective);
    const existing = getAtPath(state.extras, path);
    state.extras ??= extra.dict({});
    const next = isFloat(effective ?? existing ?? extra.int(0))
      ? extra.float(current + delta)
      : extra.int(current + delta);
    setAtPath(state.extras, path, next);
    this.commitEffectReceipt('addExtra');
    this.emit({ type: 'extraChanged', path, value: next });
  }

  /** 删除 Extra 全局层节点；路径不存在时静默忽略。 */
  removeExtra(path: ExtraPath): void {
    const state = this.current;
    if (!state.extras) return;
    const removed = deleteAtPath(state.extras, path);
    this.commitEffectReceipt('removeExtra');
    if (removed !== undefined) this.emit({ type: 'extraChanged', path });
  }

  /** @see effect-ops.applyEffects */
  applyEffects(effects: Effect[]): void {
    applyEffectsImpl.call(this, effects);
  }

  /** @see effect-ops.applyEffect */
  applyEffect(effect: Effect): void {
    applyEffectImpl.call(this, effect);
  }

  /** Target-local reads only: receipts never infer changes from a global diff or EventBus. */
  private effectTargetValue(effect: Effect): EffectReceiptValue | undefined {
    const state = this.current;
    switch (effect.op) {
      case 'setResource': case 'addResource': return readResourceAmount(this.resourceDefinitions, effect.target, state);
      case 'setSpotLevel': case 'addSpotLevel': return state.spotLevels[effect.target] ?? 0;
      case 'addEnhancement': return state.unlockedEnhancements.includes(String(effect.value));
      case 'addItem': return state.inventory[effect.target] ?? 0;
      case 'unlockInit': return state.unlockedInits.includes(String(effect.value));
      case 'acquireAreaMap': return state.collectedAreaMapIds?.includes(effect.target) === true;
      case 'revealInformation': {
        const target = effect.value as WorldInformationTargetRef;
        return state.informationRevealProgress?.revealed.some(item => JSON.stringify(item) === JSON.stringify(target)) === true;
      }
      case 'setFlag': return state.flags[effect.target];
      case 'setExtra': case 'addExtra': case 'removeExtra': {
        const value = getAtPath(state.extras, effect.target);
        return value === undefined ? undefined : JSON.parse(JSON.stringify(value)) as EffectReceiptValue;
      }
      case 'grantCharacter': {
        const entry = state.roster?.[effect.target];
        const identity = this.characterCatalog?.historyIdentity(effect.target);
        const acquisitions = identity ? readVariantHistory(state, identity)?.acquisitions ?? 0 : 0;
        return { owned: Boolean(entry), acquiredCount: acquisitions, fragments: state.fragments?.[effect.target] ?? 0 };
      }
      case 'addAffectionExp': {
        const entry = state.roster?.[effect.target];
        return entry ? { level: entry.affectionLevel ?? 1, exp: entry.affectionExp ?? 0 } : undefined;
      }
      default: return undefined;
    }
  }

  private commitEffectReceipt(...ops: string[]): void {
    const pending = this.effectReceipt;
    if (!pending || pending.committed || !ops.includes(pending.effect.op)) return;
    const after = this.effectTargetValue(pending.effect);
    const before = pending.before;
    const changed = JSON.stringify(before) !== JSON.stringify(after);
    const receipt: EffectReceipt = {
      effectIndex: pending.index, op: pending.effect.op,
      target: pending.effect.op === 'addEnhancement' || pending.effect.op === 'unlockInit' ? String(pending.effect.value)
        : pending.effect.op === 'revealInformation' ? JSON.stringify(pending.effect.value) : pending.effect.target,
      status: changed ? 'changed' : 'noop',
      ...(before === undefined ? {} : { before }), ...(after === undefined ? {} : { after }),
      ...(typeof before === 'number' && typeof after === 'number' ? { delta: after - before } : {}),
      ...(pending.effect.op === 'grantCharacter' && before && after && typeof before === 'object' && typeof after === 'object'
        && !Array.isArray(before) && !Array.isArray(after) ? { details: {
          duplicate: (before as { owned: boolean }).owned,
          shards: Number((after as { fragments: number }).fragments) - Number((before as { fragments: number }).fragments),
        } } : {}),
    };
    pending.committed = true;
    pending.accept(receipt);
  }

  /** Collect each actual commit before its synchronous event; observers cannot rewrite the receipt. */
  applyEffectsWithReceipts(effects: Effect[], onReceipt?: (receipt: EffectReceipt) => void): EffectReceipt[] {
    const receipts: EffectReceipt[] = [];
    for (const [index, effect] of effects.entries()) {
      const previous = this.effectReceipt;
      const before = this.effectTargetValue(effect);
      this.effectReceipt = { effect, index, before, committed: false, accept: receipt => { receipts.push(receipt); onReceipt?.(receipt); } };
      try {
        applyEffectImpl.call(this, effect);
        // Duplicate unlocks and rejected/no-op mutations do not publish events.
        this.commitEffectReceipt(effect.op);
      } catch (error) {
        // A domain callback may throw after installing its target, before normal notification.
        if (JSON.stringify(before) !== JSON.stringify(this.effectTargetValue(effect))) this.commitEffectReceipt(effect.op);
        const failure = new Error(error instanceof Error ? error.message : String(error)) as Error & { receipts: EffectReceipt[] };
        failure.receipts = receipts;
        throw failure;
      } finally {
        this.effectReceipt = previous;
      }
    }
    return receipts;
  }
}
