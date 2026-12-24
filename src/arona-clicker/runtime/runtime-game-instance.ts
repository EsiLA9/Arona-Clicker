import { readResourceAt } from '../state/resource-balances';
import type { OfflineActivation, OfflineSettlementReceipt } from '../contracts/runtime/offline-production';
import { captureAutomaticProductionRates, bindOfflineAccounts, compressOfflineProduction } from '../services/world/offline-production';
import { verifyTemporaryWallets } from './checkpoint-resource-wallets';
import { paymentRow, resourceAccount } from '../services/economy/payment-authorization';
import { progressOwner } from '../state/progress-owner';
import { TICK_INTERVAL_MS } from '../../engine/system/tick-system';
import { openOfflineWindow, planOfflineWindow, sameOfflineBasis, type OfflinePolicy, type OfflineWindowPlan } from '../services/world/offline-window';
import { createMapWorkspaceQuery } from '../services/map/projection/workspace-query';
import { storyEntryType, type StoryEntryDef } from '../../data-services/contracts/story-entry';
import { emptyStoryAuthoring, type StoryAuthoringPatch, type StoryAuthoringResult } from '../../data-services/authoring/story-authoring';
import type { StoryAuthoringPreviewResult, StoryAuthoringPreviewTarget } from '../contracts/runtime/story-authoring';
import type { Datapack } from '../../data-services/contracts/datapack';
import { bindPreparedContent, prepareCompiledDatapacks, preparedDefinitionOrigin, type BoundDeclarationTable, type PreparedContent } from '../../data-services/datapack/content-build';
// ============================================================
// arona-clicker/runtime-game-instance.ts — AronaClicker Runtime（组合根 + 门面）
//
// 子系统装配细节在 runtime-wiring.ts（构造器只保留 wire 调用与私有钩子）；
// story / spot / init / item / enhancement / charaProfile / pic 门面
// 以只读别名直接暴露对应服务（game.story.* 等），编排类方法
// （init / tick / travelToArea / 存档 / Extra）保留在本体。
// ============================================================

import {
  AreaId,
  ExtraCompound,
  ExtraPath,
  ExtraValue,
} from '../../engine/types/index';
import type { VisibilitySnapshot } from '../../engine/contracts/reveal';
import type { PlayerState } from '../types/state';
import type { GameView, StoryView } from '../contracts/index';
import type { RuntimeAreaTopologyConnection } from '../contracts/runtime/runtime-content';
import type { AdvanceReport, TickResult } from '../../engine/contracts/tick';
import type { CommandOutcome } from '../contracts/runtime/command-outcome';
import { rejected } from '../contracts/runtime/command-outcome';
import { detachReceipt, ready } from './command-commit';
import type { CommerceHistory } from '../contracts/economy/commerce-history';
import { EngineWitness } from '../../engine/core/engine-witness';
import type { WitnessDeclaration, WitnessHandle, WitnessKey, WitnessRequest, WitnessScope, WitnessStepKey } from '../../engine/contracts/witness';
import type { TimedAffectorRequest } from '../../engine/contracts/timed-affector';
import { checkedFrame } from '../../engine/effect/timed-affector';
import type { TravelOutcome, TravelResult } from '../contracts/runtime/results';
import { StoryService } from '../services/story/story-service';
import { previewEntryCheck, StoryPreviewConditions } from '../services/story/story-preview-conditions';
import type { StoryOutputEntry } from '../../engine/contracts/story-playback-state';
import { StoryNodePresentationHost } from '../services/story/story-node-presentation-host';
import { SpotService } from '../services/world/spot-service';
import { InitService } from '../services/world/init-service';
import { ItemService } from '../services/economy/item-service';
import { EnhancementService } from '../services/progression/enhancement-service';
import { SessionService } from '../../engine/runtime/session-service';
import { ChatFlowService } from '../services/story/chat-flow-service';
import { buildGameView } from '../read-model/game-view-builder';
import { areaInformationKnown } from '../services/world/area-travel-routes';
import { buildAchievementView } from '../read-model/achievement-view';
import type { AchievementViewItem } from '../read-model/achievement-view';
import { OperationObservationStore } from '../services/operation/operation-observation';
import type { OperationObservation, OperationObservationInput } from '../contracts/operation/operation-observation';
import type { MapEntryPartyMemberView, MapEntryView } from '../contracts/map/map-entry';
import type { MapRun, MapRunEncounterCommitCommand, MapRunEncounterDraftToken, MapRunPartyMember, MapRunEncounterSourcePreview, MapRunEncounterSourceTarget, MapRunShopDraftToken } from '../contracts/map/map-run';
import type { MapRunQuery } from '../contracts/runtime/runtime';
import { OperationRuntimeService, type PreparedOperationRestore } from '../services/operation/operation-runtime-service';
import { createOperationEntry } from '../services/operation/operation-entry-service';
import type { OperationEntryFacade, OperationRecovery } from '../services/operation/operation-entry-service';
import type { OperationContentResolver } from '../contracts/operation/operation-content-resolver';
import { createRegistryOperationContentResolver } from '../services/operation/registry-operation-content-resolver';
import { MapRunError, MapRunService, type PreparedMapRunRestore } from '../services/map/map-run-service';
import type { MapRunCardRef } from '../contracts/map/map-cards';
import { createRegistryMapContentResolver } from '../services/map/registry-map-content-resolver';
import type { MapContentResolver } from '../contracts/map/map-content-resolver';
import { createDefaultState as createDefaultPlayerState } from '../state/state-factory';
import { buildSaveData } from './runtime-save-codec';
import { restoreFromSave } from './runtime-save';
import { recheckStudentBlocks as recheckBlocks, resetRuntime } from './runtime-reset';
import { wireGameInstance } from './runtime-wiring';

import { extra, getAtPath, mergeExtra, setAtPath } from '../../engine/extra/index';
import { ImageStore } from '../../data-services/assets/image-store';
import { hasExistenceGate } from '../../engine/visibility/reveal';
import { Registry } from '../../data-services/registry/registry';
import type { StoryDef } from '../../data-services/contracts/story';
import type { StoryDefinitionRestoreResult, StoryDefinitionSaveResult, StoryPackContent } from '../contracts/runtime/runtime';
import { createRuntimeContentBrowser } from '../../data-services/registry/runtime-content-browser';
import type { RuntimeContentBrowserQueryPort } from '../../data-services/contracts/runtime-content-browser';
import type { WorldCatalogQueryPort } from '../contracts/world/world-catalog';
import { EventBus } from '../../engine/core/event-bus';
import { ValueSystem } from '../../engine/expression/value-system';
import { ConditionSystem } from '../../engine/expression/condition-system';
import { FuncletExecutor } from '../../engine/expression/funclet-executor';
import { EffectEngine } from '../../engine/effect/effect-engine';
import { TickSystem } from '../../engine/system/tick-system';
import { LootSystem } from '../services/economy/loot-system';
import { VisibilityEngine } from '../../engine/visibility/visibility-engine';
import { StateMutationService } from '../state/state-mutation-service';
import { AffectorEngine } from '../../engine/effect/affector-engine';
import { DevLog, DevLogEntry } from '../../engine/core/dev-log';
import { StatsService } from '../../engine/stats/stats';
import { SpotFunctionalitySystem } from '../services/world/spot-functionality';
import { GameNumSystem } from '../../engine/expression/game-num';
import { TriggerSystem } from '../../engine/effect/trigger-system';

import { CharacterSystem } from '../services/character/character-system';
import { RosterSystem } from '../services/character/roster-system';
import { VariantTranslationService } from '../services/character/variant-translation-service';
import { VariantTrainingService } from '../services/character/variant-training-service';
import { variantTrainingContent } from '../content/gameplay-b/variant-training-content';
import { VARIANT_TRAINING_SCENARIO_MAP_ID, VARIANT_TRAINING_SCENARIO_TEMPLATE_VERSION } from '../content/gameplay-b/variant-training-scenario';
import {
  prepareVariantTrainingScenario, restoreVariantTrainingScenario, createVariantTrainingScenarioSaveSnapshot,
} from '../services/character/variant-training-scenario';
import type { VariantTrainingPort } from '../contracts/character/variant-training';
import type { VariantTranslationPort } from '../contracts/character/variant-translation';
import { CharacterAvailabilityService } from '../services/character/character-availability';
import { ColorSystem } from '../services/progression/color-system';
import type { EntityPresentationQueryPort } from '../contracts/presentation/entity-presentation-query';
import { ColorEquipmentSystem } from '../services/progression/color-equipment-system';
import { GearSystem } from '../services/progression/gear-system';
import { GachaService } from '../services/economy/gacha-service';
import { TagStatService } from '../../engine/stats/tag-stats';
import { PassivePoolSystem } from '../services/economy/passive-pool-system';
import { CharaProfileService } from '../services/character/chara-profile-service';
import { PicService } from '../../data-services/assets/pic-service';
import { UserThemeService } from '../services/presentation/user-theme-service';
import { ShopService } from '../services/economy/shop-service';
import type { StoryFollowUpMount } from '../services/story/story-follow-up-mount';
import { AreaMapQuery } from '../services/world/area-map-query';
import { timedAffectorOwnerPresent, validateAuthoredTimedTriggerGrants, validateOwnedAffectorContent } from './owned-affector-sources';
import { AreaMapCommandService } from '../services/world/area-map-commands';
import type { AreaMapOpenResult } from '../contracts/world/area-map-query';
import { AreaTravelGraph } from '../services/world/area-travel-routes';

import type { SaveData } from '../contracts/runtime/save-data';
import { clearTagResidueByMod, summarizeTagResidue, type TagOverrideResidue } from '../state/tag-residue';
import type { SaveBuildContext } from '../contracts/runtime/save-codec';
import type { GameInstanceOptions } from './runtime-options';
import type { SaveBasis, SaveClock, WorldCheckpoint } from '../contracts/runtime/save-checkpoint';
import type { TimedAffectorRestorePlan } from '../../engine/contracts/timed-affector';
import type { StoryCursorCollection } from '../../engine/contracts/story-cursor';
import { rejectInput } from './checkpoint-json';
import { GameWriteGate } from './game-write-gate';
import type { CaptureCheckpointResult } from './current-save-codec';
import { equalSessionBinding, planRestore, type RestoreIntent, type RestorePlan, type RestoreResult } from './restore-plan';
import { globalPlayerFacts, worldPlayerFacts } from './player-checkpoint-facts';
import { captureRuntimeCheckpoint, isLiveCheckpointCapture, materializeRuntimeProgress, validateSavedDraws, type SavedStoryFacts } from './runtime-checkpoint-state';
import { canIsolateSavedSession, captureStoryFacts, domainCheck, EMPTY_SESSION, EMPTY_TIMED_EFFECTS, readCheckpointStats, readCheckpointStory,
  readCurrentWorldTiming, sealSession, validateStoryWorld, verifySessionEnvelope, type SessionBindingLookup } from './runtime-checkpoint-domains';
import { mergeTagOverrides, splitTagOverrides } from '../state/tag-residue';

type MapRestoreInstall = Readonly<{
  owner: MapRunService; resolver: MapContentResolver; plan: PreparedMapRunRestore;
  training: ReturnType<typeof restoreVariantTrainingScenario> | null;
}>;
export type RuntimeCurrentRestorePlan = RestorePlan<SavedStoryFacts, MapRestoreInstall, PreparedOperationRestore, TimedAffectorRestorePlan>;
export type RuntimeCurrentRestoreResult = RestoreResult<SavedStoryFacts, MapRestoreInstall, PreparedOperationRestore, TimedAffectorRestorePlan>;
export type { SaveData };

export interface RuntimeInitOptions {
  /** Whether loading the registry should also enter the first visible Init. */
  enterDefaultInit?: boolean;
}

/**
 * GameInstance 是游戏的核心运行时管理器。
 * 它组装所有引擎子系统并暴露统一的 API 给 UI 层。
 */
export class GameInstance {
  // 子系统（构造期由 game/wiring.ts 装配赋值）
  readonly eventBus!: EventBus;
  readonly registry!: Registry;
  /** Exact effective Story definitions loaded from datapacks before current-session editor writes. */
  private boundContent?: PreparedContent;
  private readonly sourceStoryDefinitions = new Map<string, StoryDef>();
  readonly areaMap = new AreaMapQuery({
    registry: () => this.registry, state: () => this._state,
    observedMapIds: () => this.initService.getObservedAreaMapIds(),
    conditions: () => this.conditionSystem, travelStatus: areaId => this.getAreaTravelStatus(areaId),
    travelQuery: () => this.initService.createAreaTravelQuery(),
    connections: () => this.getAreaTravelGraph(),
  });
  private areaMapCommandService!: AreaMapCommandService;
  /** Read-only snapshot/query facade over the currently loaded effective Registry. */
  readonly runtimeContentBrowser: RuntimeContentBrowserQueryPort;
  get world(): WorldCatalogQueryPort { return this.registry; }
  readonly valueSystem!: ValueSystem;
  readonly conditionSystem!: ConditionSystem;
  readonly funcletExecutor!: FuncletExecutor;
  readonly effectEngine!: EffectEngine;
  readonly tickSystem!: TickSystem;
  readonly lootSystem!: LootSystem;
  readonly visibilityEngine!: VisibilityEngine;
  readonly characterSystem!: CharacterSystem;
  readonly rosterSystem!: RosterSystem;
  readonly availabilityService!: CharacterAvailabilityService;
  readonly colorSystem!: ColorSystem;
  readonly entityPresentation!: EntityPresentationQueryPort;
  /** 新节点Run的owner激活与演出生命周期，命令层使用。 */
  readonly storyPresentation!: StoryNodePresentationHost;
  readonly colorEquipmentSystem!: ColorEquipmentSystem;
  readonly gearSystem!: GearSystem;
  readonly gachaService!: GachaService;
  readonly tagStatService!: TagStatService;
  readonly passivePoolSystem!: PassivePoolSystem;
  readonly mutations!: StateMutationService;
  readonly affectorEngine!: AffectorEngine;
  readonly devLog!: DevLog;
  readonly statsService!: StatsService;
  readonly spotFunctionalitySystem!: SpotFunctionalitySystem;
  readonly gameNumSystem!: GameNumSystem;
  readonly triggerSystem!: TriggerSystem;
  readonly storyService!: StoryService;
  /** StoryFollowUp 只读运行时诊断投影。 */
  readonly storyFollowUps!: StoryFollowUpMount;
  readonly spotService!: SpotService;
  readonly initService!: InitService;
  readonly itemService!: ItemService;
  readonly enhancementService!: EnhancementService;
  readonly sessionService!: SessionService;
  /** 聊天流演出服务（Talklet 专用）：clearAllChatFlow / showChatText / clearIdChatFlow 的运行时桥。 */
  readonly chatFlowService!: ChatFlowService;
  /** 图片存储：Mod 压缩包解出的本地图片（UI 导入流程填充；见 pics.urlOf）。 */
  readonly imageStore!: ImageStore;
  /** Chara 头像-人名对服务（game.charaProfiles 门面）。 */
  readonly charaProfileService!: CharaProfileService;
  /** 图片资产服务（game.pics 门面）。 */
  readonly picService!: PicService;
  readonly userThemeService!: UserThemeService;
  /** Spot 商店交易门面。 */
  readonly shopService!: ShopService;
  /** Gameplay B 的 ID-only 入场与 detached read-only Run 快照入口。 */
  private _operationEntry!: OperationEntryFacade;
  #operationRecovery!: OperationRecovery;
  #operationResolver: OperationContentResolver;
  #checkpointRules?: SessionBindingLookup;
  #issuedCurrentRestore?: RuntimeCurrentRestorePlan;
  #installedCurrentRestore = false;
  /** Only detached domain material may survive outside its live owner. */
  #currentSessionFacts = new Map<string, Pick<WorldCheckpoint, 'map' | 'operation'>>();
  get operationEntry(): OperationEntryFacade { return this._operationEntry; }
  /** Read-only MapRun query; its owner remains private to this GameInstance. */
  private _mapRunQuery!: MapRunQuery;
  get mapRun(): MapRunQuery { return this._mapRunQuery; }
  /** Unified, read-only Variant source resolution and Gameplay B translation preparation. */
  readonly variantTranslation!: VariantTranslationPort;
  private _variantTranslationService!: VariantTranslationService;
  /** Memory-only dedicated training owner, separate from the normal MapRun. */
  readonly variantTraining: VariantTrainingPort;
  private readonly variantTrainingService: VariantTrainingService;

  // 运行时状态
  private _state!: PlayerState;
  #operationRuntimeOwner!: OperationRuntimeService;
  #mapRunOwner!: MapRunService;
  #mapContentResolver!: MapContentResolver;
  #trainingScenario: ReturnType<typeof prepareVariantTrainingScenario> | null = null;
  private _tagResidue: TagOverrideResidue = { spotTagOverrides: {} };
  private runtimeAreaTopology: readonly RuntimeAreaTopologyConnection[] = [];
  private readonly operationObservationStore = new OperationObservationStore();
  private readWitnessHost?: () => Pick<WitnessScope, 'generation' | 'contentRevision' | 'adoptionId' | 'reportId'>;
  private resolveWitnessSource?: (table: string, key: string) => WitnessDeclaration | undefined;
  readonly engineWitness = new EngineWitness(() => {
    const local = this.affectorEngine.getScope();
    const host = this.readWitnessHost?.();
    return { instanceId: local.instanceId, mountEpoch: local.mountEpoch,
      worldProgressId: this._state.worldProgressId ?? null, generation: host?.generation ?? null,
      contentRevision: host?.contentRevision ?? null, adoptionId: host?.adoptionId ?? null, reportId: host?.reportId ?? null };
  }, () => this.mutations.stateForRules().totalFrames, (table, key) => this.resolveWitnessSource?.(table, key));


  private readonly boundDefinitionRows = new Map<BoundDeclarationTable, Map<string, unknown>>();
  private disposed = false;
  readonly #writeGate: GameWriteGate;
  private readonly saveCodec: (ctx: SaveBuildContext) => SaveData;

  constructor(options: GameInstanceOptions = {}, write = new GameWriteGate('standalone')) {
    this.#writeGate = write;
    this.saveCodec = options.saveCodec ?? buildSaveData;
    (options.wiring ?? wireGameInstance)(this, {
      getState: () => this._state,
      setState: next => { this.assertWriteAuthorized(); this._state = next; },
      refreshVisibility: () => this.refreshVisibility(),
      recheckStudentBlocks: () => this.recheckStudentBlocks(),
      assertUnpublishedOwner: () => this.#writeGate.assertPreparing(),
      definitionOrigin: (table, id) => {
        const content = this.boundContent;
        if (!content || this.boundDefinitionRows.get(table)?.get(id) !== this.registry[table].get(id)) return undefined;
        return preparedDefinitionOrigin(content, table, id);
      },
    }, options);
    const variantTranslation = new VariantTranslationService({
      content: options.variantTranslationContentResolver,
      getState: () => this._state,
      getVariant: id => {
        const variant = this.registry.characterVariants.get(id);
        return variant ? { id: variant.id, proto: variant.proto } : undefined;
      },
    });
    this.variantTranslation = Object.freeze({
      preview: (request: Parameters<VariantTranslationPort['preview']>[0]) => this.runAuthorized(() => variantTranslation.preview(request)),
      confirm: (token: string) => this.runAuthorized(() => variantTranslation.confirm(token)),
      restore: (snapshot: unknown) => this.runAuthorized(() => variantTranslation.restore(snapshot)),
    });
    this._variantTranslationService = variantTranslation;
    const variantTraining = new VariantTrainingService({
      getState: () => this._state,
      getVariant: id => this.registry.characterVariants.get(id),
    });
    this.variantTrainingService = variantTraining;
    this.variantTraining = Object.freeze({
      getView: () => variantTraining.getView(),
      preview: (source: Parameters<VariantTrainingPort['preview']>[0]) => this.runAuthorized(() => variantTraining.preview(source)),
      start: (token: string) => this.runAuthorized(() => variantTraining.start(token)),
      commitRound: (version: number) => this.runAuthorized(() => variantTraining.commitRound(version)),
      save: () => variantTraining.save(),
      load: (checkpoint: unknown) => this.runAuthorized(() => variantTraining.load(checkpoint)),
    });
    this.eventBus.on('initEntered', () => {
      this.engineWitness.stop();
      variantTranslation.invalidatePreviews();
      variantTraining.reset();
    });
    this.replaceMapRunOwner();
    this._mapRunQuery = createMapWorkspaceQuery(() => ({
      owner: this.#mapRunOwner,
      resolve: id => this.#mapContentResolver.resolve(id),
      itemName: id => this.registry.items.get(id)?.name,
      readItem: id => {
        const item = this.registry.items.get(id);
        if (!item) return undefined;
        let useConditionSatisfied = true;
        try {
          if (item.useCondition) useConditionSatisfied = this.conditionSystem.evaluateGroup(item.useCondition, this._state);
        } catch {
          useConditionSatisfied = false;
        }
        return {
          name: item.name, description: item.description, consumable: item.type === 'consumable',
          inventoryCount: this._state.inventory[id] ?? 0, useConditionSatisfied,
        };
      },
    }), id => this.getMapEntryView(id));
    // Resolver data is trusted constructor input; AC ownership queries always come from this instance.
    const registryOperations = createRegistryOperationContentResolver(this.registry);
    const customOperations = options.operationContentResolver;
    this.#operationResolver = customOperations ? {
      resolve: eventId => customOperations.resolve(eventId) ?? registryOperations.resolve(eventId),
      listEventIds: () => [...new Set([
        ...(customOperations.listEventIds?.() ?? []), ...(registryOperations.listEventIds?.() ?? []),
      ])],
    } : registryOperations;
    this.installOperationOwner(this.newOperationOwner());
    this.initService.bindWorldSessions({
      preparePark: state => this.prepareParkedSessions(state),
      prepareResume: proposed => this.prepareResumedSessions(proposed),
      retireActive: () => {
        this.replaceMapRunOwner();
        this.#operationRuntimeOwner.reset();
        this.operationObservationStore.clear();
      },
      discard: progressId => {
        if (progressId) this.#currentSessionFacts.delete(progressId);
        else this.#currentSessionFacts.clear();
      },
    });
    this.runtimeContentBrowser = createRuntimeContentBrowser(this.registry, {
      affectorPacks: {
        getEntries: () => this.affectorEngine.getPacks(),
        getRevision: () => this.affectorEngine.getPacksRevision(),
      },
      triggerDefs: {
        getEntries: () => this.triggerSystem.getDefinitions(),
        getRevision: () => this.triggerSystem.getDefinitionsRevision(),
      },
    });
  }

  // --- 访问器 ---

  get state(): Readonly<PlayerState> { return this._state; }
  getRecentCommerce(): CommerceHistory { return detachReceipt(this._state.recentCommerce ?? []); }
  get visibility(): Readonly<VisibilitySnapshot> { return this.visibilityEngine.getVisibility(this._state); }
  get running(): boolean { return this.sessionService.running; }
  getTagResidueSummary(): Readonly<Record<string, number>> { return summarizeTagResidue(this._tagResidue); }
  clearTagResidueByMod(modName: string): number {
    const result = clearTagResidueByMod(this._tagResidue, modName);
    this._tagResidue = result.residue;
    return result.removed;
  }

  private newOperationOwner() {
    const owner = new OperationRuntimeService(() => this.mutations.commandCommit.markProgressChanged());
    return { owner, ...createOperationEntry({
      characterSystem: this.characterSystem, rosterSystem: this.rosterSystem,
      getState: () => this._state,
      resolveStudentPresentation: (characterId, variantId) => {
        const profile = this.charaProfileService.characterProfile(characterId);
        const variant = this.rosterSystem.getVariant(variantId);
        return {
          displayName: profile.name || variant?.displayName || characterId,
          avatarRef: profile.avatar ?? this.picService.urlOf(variant?.avatar) ?? null,
        };
      },
      commandCommit:this.mutations.commandCommit,
      applyReward: reward => {
        if (!this.registry.resourceDefinitions.has(reward.resourceId)) throw new Error('OperationRewardResourceMissing');
        const account = resourceAccount(this.registry, reward.resourceId);
        const row = paymentRow({lineId:'operation.reward',account,quantity:1,origin:'reward',flow:'grant'},reward.amount);
        const authorization = this.mutations.authorizePayment([row], this.mutations.stateForRules());
        if (!authorization.payable) throw new Error('OperationRewardAccountNotWritable');
        this.mutations.applyAuthorizedPayment(authorization);
        return authorization.accounts[0]!;
      },
      resolver: this.#operationResolver,
      owner,
    }) };
  }

  private installOperationOwner(slot: ReturnType<GameInstance['newOperationOwner']>): void {
    this.#operationRuntimeOwner = slot.owner;
    this._operationEntry = slot.facade;
    this.#operationRecovery = slot.recovery;
  }

  private newMapRunOwner(readTraining: () => ReturnType<typeof restoreVariantTrainingScenario> | null):
    { owner: MapRunService; resolver: MapContentResolver } {
    const registered = createRegistryMapContentResolver(this.registry);
    const resolver: MapContentResolver = {
      resolve: id => id === VARIANT_TRAINING_SCENARIO_MAP_ID
        ? readTraining()?.definition ?? null : registered.resolve(id),
    };
    const owner = new MapRunService(resolver, variantId => this.registry.characterVariants.get(variantId)?.proto,
      ()=>this.mutations.commandCommit.markProgressChanged());
    return { owner, resolver };
  }

  private replaceMapRunOwner(): void {
    const previous = this.#mapRunOwner;
    const { owner, resolver } = this.newMapRunOwner(() => this.#trainingScenario);
    this.#trainingScenario = null;
    this.#mapContentResolver = resolver;
    this.#mapRunOwner = owner;
    previous?.dispose();
  }

  private createTrainingTranslation(state?: PlayerState): VariantTranslationService {
    return new VariantTranslationService({
      content: variantTrainingContent, getState: () => state ?? this._state,
      getVariant: id => this.registry.characterVariants.get(id),
    });
  }

  /** Explicit domain entry: the UI supplies an entry identity, never builds or attributes. */
  enterVariantTraining(spotId: string, functionalityId: string): MapRun {
    const state = this._state;
    const spot = this.registry.spots.get(spotId);
    if (!state.activeInit || !spot || spot.areaId !== state.currentAreaId
      || !this.world.areasOfInit(state.activeInit).includes(spot.areaId)
      || !this.world.spotsOfArea(spot.areaId).includes(spotId)) {
      throw new Error('请从当前世界线的演练场进入。');
    }
    const owned = (state.spotLevels[spotId] ?? 0) > 0;
    const reveal = spot.revealTriggers ?? [];
    const met = (target: 'existence' | 'utility'): boolean => {
      const triggers = reveal.filter(trigger => trigger.reveal === target);
      return triggers.length === 0 || triggers.some(trigger => !trigger.condition
        || this.conditionSystem.evaluateExpr(trigger.condition, state));
    };
    if (!owned && (!met('existence') || !met('utility'))) throw new Error('演练场功能尚未解锁。');
    const functionality = this.spotFunctionalitySystem.functionalitiesOf(spot, state)
      .find(fn => fn.id === functionalityId && fn.kind === 'variantTrainingEntry');
    if (!functionality) throw new Error('这个演练场入口当前不可用。');
    const current = this.#mapRunOwner.getSnapshot();
    if (current) {
      if (current.mapId !== VARIANT_TRAINING_SCENARIO_MAP_ID || !this.#trainingScenario) {
        throw new Error('请先完成或放弃当前地图，再进入演练场。');
      }
      return current;
    }
    if (!this.rosterSystem.getOwned(state, 'Hoshino')) {
      throw new Error('请先从阿比多斯联络点领取星野，再进入演练场。');
    }
    const scenario = prepareVariantTrainingScenario({ activeInit: state.activeInit, translation: this.createTrainingTranslation() });
    this.#trainingScenario = scenario;
    try {
      const started = this.#mapRunOwner.start(scenario.definition.id, [{ characterId: 'hoshino', variantId: 'Hoshino' }]);
      return this.#mapRunOwner.move(started.runId, 'battle-owned',started.step);
    } catch (error) {
      this.replaceMapRunOwner();
      throw error;
    }
  }

  /** Starts a MapRun through the GameCommands adapter. */
  startMap(mapId: string): MapRun {
    if (mapId === VARIANT_TRAINING_SCENARIO_MAP_ID) throw new Error('请从演练场入口开始这张地图。');
    const definition = this.#mapContentResolver.resolve(mapId);
    if (!definition) return this.#mapRunOwner.start(mapId, []);
    const admittedParty = this.admitMapParty(mapId, definition.partyCharacterIds);
    const run = this.#mapRunOwner.start(mapId, admittedParty);
    this.#trainingScenario = null;
    return run;
  }

  private getMapEntryView(mapId: string): MapEntryView {
    const definition = this.#mapContentResolver.resolve(mapId);
    if (!definition || definition.id !== mapId) {
      return Object.freeze({
        mapId,
        name: null,
        mode: 'unavailable',
        reason: 'map-not-found',
        partyMode: 'fixed',
        party: Object.freeze([]),
        playerCost: null,
        actorResources: Object.freeze([]),
        teamResources: Object.freeze([]),
      });
    }

    const entryInfo = definition.entryInfo
      ? Object.freeze({
          ...(definition.entryInfo.description === undefined ? {} : { description: definition.entryInfo.description }),
          ...(definition.entryInfo.tips === undefined ? {} : { tips: Object.freeze([...definition.entryInfo.tips]) }),
        })
      : undefined;
    const initialHpByCharacter = new Map(definition.initialPartyHp.map(row => [row.characterId, row]));
    const freshParty = this.resolveMapPartyAdmission(definition.partyCharacterIds).map(member => {
      const hp = initialHpByCharacter.get(member.characterId);
      return Object.freeze({
        ...member,
        ...(hp ? { initialHp: hp.initialHp, maxHp: hp.maxHp } : {}),
      });
    });
    const actorResources = Object.freeze((definition.initialActorResources ?? []).map(row => Object.freeze({
      characterId: row.characterId,
      resourceId: row.resourceId,
      value: row.value,
    })));
    const teamResources = Object.freeze((definition.initialTeamResources ?? []).map(row => Object.freeze({
      resourceId: row.resourceId,
      value: row.value,
    })));
    const activeRun = this.#mapRunOwner.getSnapshot();

    if (activeRun?.mapId === mapId) {
      const snapshot = this.#mapRunOwner.getEntrySnapshot(activeRun.runId);
      if (!snapshot || snapshot.run.mapId !== mapId) {
        return Object.freeze({
          mapId,
          name: definition.name,
          ...(entryInfo ? { entryInfo } : {}),
          mode: 'unavailable',
          reason: 'run-content-unavailable',
          partyMode: 'fixed',
          party: Object.freeze([]),
          playerCost: null,
          actorResources: Object.freeze([]),
          teamResources: Object.freeze([]),
        });
      }
      const hpByCharacter = new Map(snapshot.partyHp.map(row => [row.characterId, row]));
      const party = Object.freeze(snapshot.run.party.map(member => Object.freeze({
        ...this.projectMapEntryPartyMember(member.characterId, member.variantId, 'admitted'),
        ...(hpByCharacter.has(member.characterId) ? {
          currentHp: hpByCharacter.get(member.characterId)!.currentHp,
          maxHp: hpByCharacter.get(member.characterId)!.maxHp,
        } : {}),
      })));
      return Object.freeze({
        mapId,
        name: snapshot.mapName,
        ...(snapshot.entryInfo ? { entryInfo: snapshot.entryInfo } : {}),
        mode: 'resume',
        partyMode: 'fixed',
        party,
        playerCost: snapshot.run.playerCost,
        actorResources: Object.freeze(snapshot.run.actorResources.map(row => Object.freeze({ ...row }))),
        teamResources: Object.freeze(snapshot.run.teamResources.map(row => Object.freeze({ ...row }))),
        progress: Object.freeze({
          runId: snapshot.run.runId,
          currentNodeId: snapshot.run.currentNodeId,
          currentNodeTitle: snapshot.currentNodeTitle,
          ...(snapshot.activity ? { activity: snapshot.activity } : {}),
          ...(snapshot.round === undefined ? {} : { round: snapshot.round }),
        }),
      });
    }

    if (activeRun) {
      const blockingSnapshot = this.#mapRunOwner.getEntrySnapshot(activeRun.runId);
      return Object.freeze({
        mapId,
        name: definition.name,
        ...(entryInfo ? { entryInfo } : {}),
        mode: 'blocked',
        reason: 'other-map-active',
        ...(blockingSnapshot ? { blockedByMapName: blockingSnapshot.mapName } : { blockedByMapName: activeRun.mapId }),
        partyMode: 'fixed',
        party: Object.freeze(freshParty),
        playerCost: definition.initialPlayerCost,
        actorResources,
        teamResources,
      });
    }

    const partyEligible = freshParty.every(member => member.admission === 'admitted');
    return Object.freeze({
      mapId,
      name: definition.name,
      ...(entryInfo ? { entryInfo } : {}),
      mode: partyEligible ? 'fresh' : 'blocked',
      ...(partyEligible ? {} : { reason: 'party-ineligible' as const }),
      partyMode: 'fixed',
      party: Object.freeze(freshParty),
      playerCost: definition.initialPlayerCost,
      actorResources,
      teamResources,
    });
  }

  /** Restarts the matching MapRun from its Map start using the same admitted party. */
  restartMap(runId: string): MapRun {
    const run = this.#mapRunOwner.restart(runId);
    return run.mapId === VARIANT_TRAINING_SCENARIO_MAP_ID ? this.#mapRunOwner.move(run.runId, 'battle-owned',run.step) : run;
  }

  /** Discards the matching active MapRun without changing Persistent PlayerState. */
  abandonMap(runId: string): void {
    this.#mapRunOwner.abandon(runId);
    this.#trainingScenario = null;
  }

  /** Resolves the Map's fixed party against current ownership without writing PlayerState. */
  private admitMapParty(mapId: string, characterIds: readonly string[]): MapRunPartyMember[] {
    const diagnostics: string[] = [];
    const party = this.resolveMapPartyAdmission(characterIds);
    for (const member of party) {
      if (member.admission === 'character-locked') {
        diagnostics.push(`Map "${mapId}" party Character "${member.characterId}" is not currently owned or unlocked`);
      } else if (member.admission === 'variant-unavailable') {
        diagnostics.push(`Map "${mapId}" party Character "${member.characterId}" has no owned registered Variant`);
      }
    }
    if (diagnostics.length > 0) throw new MapRunError(diagnostics);
    return party.map(member => ({ characterId: member.characterId, variantId: member.variantId! }));
  }

  private resolveMapPartyAdmission(characterIds: readonly string[]): MapEntryPartyMemberView[] {
    const currentState = this._state;
    const unlockedCharacterIds = new Set(this.characterSystem.getUnlocked(currentState).map(character => character.id));
    const variantIdByCharacter = new Map<string, string>();
    for (const variantId of Object.keys(currentState.roster ?? {}).sort()) {
      if (!this.rosterSystem.getOwned(currentState, variantId)) continue;
      const variant = this.rosterSystem.getVariant(variantId);
      if (!variant || typeof variant.proto !== 'string' || variant.proto.trim().length === 0
        || variantIdByCharacter.has(variant.proto)) continue;
      variantIdByCharacter.set(variant.proto, variant.id);
    }
    return characterIds.map(characterId => {
      if (!unlockedCharacterIds.has(characterId)) {
        return this.projectMapEntryPartyMember(characterId, null, 'character-locked');
      }
      const variantId = variantIdByCharacter.get(characterId);
      if (!variantId) return this.projectMapEntryPartyMember(characterId, null, 'variant-unavailable');
      return this.projectMapEntryPartyMember(characterId, variantId, 'admitted');
    });
  }

  private projectMapEntryPartyMember(
    characterId: string,
    variantId: string | null,
    admission: MapEntryPartyMemberView['admission'],
  ): MapEntryPartyMemberView {
    const profile = this.charaProfileService.characterProfile(characterId);
    const variant = variantId ? this.rosterSystem.getVariant(variantId) : null;
    return Object.freeze({
      characterId,
      variantId,
      displayName: profile.name || variant?.displayName || characterId,
      avatarRef: profile.avatar ?? this.picService.urlOf(variant?.avatar) ?? null,
      admission,
    });
  }

  /** Moves to a directed adjacent Node through the GameCommands adapter. */
  moveMap(runId: string, targetNodeId: string, expectedStep:number): MapRun {
    return this.#mapRunOwner.move(runId,targetNodeId,expectedStep);
  }

  /** Completes only the active Encounter's declared manual action. */
  completeMapEncounter(runId: string, expectedStep:number, draft:MapRunEncounterDraftToken): MapRun {
    return this.#mapRunOwner.completeEncounter(runId,expectedStep,draft);
  }

  /** Buys one Shop offer through the sole MapRun Owner with request-level idempotency. */
  purchaseMapShopOffer(runId: string, offerId: string, requestId: string, draft: MapRunShopDraftToken): MapRun {
    return this.#mapRunOwner.purchaseShopOffer(runId, offerId, requestId, draft);
  }

  /** Leaves the active Shop and advances the Node's fixed activity order. */
  leaveMapShop(runId: string, draft: MapRunShopDraftToken): MapRun {
    return this.#mapRunOwner.leaveShop(runId, draft);
  }

  swapMapPreparedAction(
    runId: string,
    characterId: string,
    actionId: string,
    draft: MapRunEncounterDraftToken,
  ): MapRun {
    return this.#mapRunOwner.swapPreparedAction(runId, characterId, actionId, draft);
  }

  issueMapPlayerCommand(
    runId: string,
    characterId: string,
    actionId: string,
    draft: MapRunEncounterDraftToken,
  ): MapRun {
    return this.#mapRunOwner.issuePlayerCommand(runId, characterId, actionId, draft);
  }

  setMapPreparedTarget(
    runId: string,
    characterId: string,
    targetCharacterId: string | null,
    draft: MapRunEncounterDraftToken,
  ): MapRun {
    return this.#mapRunOwner.setPreparedTarget(runId, characterId, targetCharacterId, draft);
  }

  setMapPreparedEnemyTarget(
    runId: string,
    characterId: string,
    targetEnemyId: string | null,
    draft: MapRunEncounterDraftToken,
  ): MapRun {
    return this.#mapRunOwner.setPreparedEnemyTarget(runId, characterId, targetEnemyId, draft);
  }

  setMapPreparedCardTarget(runId: string, characterId: string, target: MapRunCardRef | null,
    draft: MapRunEncounterDraftToken): MapRun {
    return this.#mapRunOwner.setPreparedCardTarget(runId, characterId, target, draft);
  }

  setMapPreparedAdditionalTarget(runId: string, characterId: string, target: MapRunEncounterSourceTarget | null,
    draft: MapRunEncounterDraftToken): MapRun {
    return this.#mapRunOwner.setPreparedAdditionalTarget(runId, characterId, target, draft);
  }

  clearMapActionOverride(runId: string, characterId: string, draft: MapRunEncounterDraftToken): MapRun {
    return this.#mapRunOwner.clearActionOverride(runId, characterId, draft);
  }

  setMapAbilityDraft(
    runId: string,
    actionId: string | null,
    target: MapRunEncounterSourceTarget | null,
    draft: MapRunEncounterDraftToken,
  ): MapRun {
    return this.#mapRunOwner.setAbilityDraft(runId, actionId, target, draft);
  }

  setMapItemDraft(
    runId: string,
    itemId: string | null,
    target: MapRunEncounterSourceTarget | null,
    draft: MapRunEncounterDraftToken,
  ): MapRun {
    return this.#mapRunOwner.setItemDraft(runId, itemId, target, draft);
  }

  setMapAbilityAdditionalTarget(runId: string, target: MapRunEncounterSourceTarget | null,
    draft: MapRunEncounterDraftToken): MapRun {
    return this.#mapRunOwner.setAbilityAdditionalTarget(runId, target, draft);
  }

  setMapItemAdditionalTarget(runId: string, target: MapRunEncounterSourceTarget | null,
    draft: MapRunEncounterDraftToken): MapRun {
    return this.#mapRunOwner.setItemAdditionalTarget(runId, target, draft);
  }

  previewMapEncounterSources(runId: string): MapRunEncounterSourcePreview | null {
    return this.mapRun.previewSources(runId);
  }

  /** Commits one complete Encounter round through the sole MapRun Owner. */
  commitMapEncounterRound(command: MapRunEncounterCommitCommand): CommandOutcome<MapRun> {
    const commit = this.mutations.commandCommit;
    const owner = this.#mapRunOwner;
    let replayed:MapRun|undefined;
    const outcome = commit.execute<MapRun>('map.encounter', context => {
      let prepared:ReturnType<MapRunService['prepareEncounterRoundCommit']>;
      try { prepared = owner.prepareEncounterRoundCommit(command,context.operationId); }
      catch (error) {
        if (error instanceof MapRunError) return rejected(error.reason ? 'conflict' : 'denied', error.reason ?? error.message);
        throw error;
      }
      if (prepared.replayed) {
        replayed = prepared.snapshot;
        return rejected('conflict','AlreadyCommitted');
      }
      if (prepared.itemId !== null) {
        const item = this.registry.items.get(prepared.itemId);
        if (!item || item.type !== 'consumable') return rejected('denied','MapItemNotConsumable');
        if (item.useCondition && !this.conditionSystem.evaluateGroup(item.useCondition,this.mutations.stateForRules())) {
          return rejected('denied','MapItemConditionChanged');
        }
        if (!this.mutations.consumeMapRunItem(prepared.itemId)) return rejected('denied','MapItemUnavailable');
      }
      context.stageOwner({
        preflight:()=>owner === this.#mapRunOwner && owner.canInstallPreparedEncounterCommit(prepared),
        install:()=>owner.installPreparedEncounterCommit(prepared),
      });
      return ready(prepared.snapshot);
    });
    if (outcome.status === 'rejected' && outcome.reason === 'AlreadyCommitted' && replayed?.lastAccepted) {
      const operationId = replayed.lastAccepted.operationId;
      const record = commit.lookup(operationId);
      return Object.freeze({status:'committed',operationId,result:replayed,replayed:true,
        notificationWarnings:record.state === 'committed' ? record.warnings : []});
    }
    return outcome;
  }

  /** 剧情门面：story flow 统一入口（startStory / advanceStory / clickSend 等）。 */
  get story(): StoryService { return this.storyService; }
  /** 设施门面：升级 / 产出 / tag 增撤。 */
  get spot(): SpotService { return this.spotService; }
  /** 世界线门面：进入 / 购买 / 三种重启路径。 */
  get inits(): InitService { return this.initService; }
  /** 物品门面：发放 / 使用 / 掉落表。 */
  get items(): ItemService { return this.itemService; }
  /** 强化门面：购买 / 移除 / 诊断。 */
  get enhancements(): EnhancementService { return this.enhancementService; }
  getEnhancementPurchaseQuote(id:string){return this.enhancementService.getPurchaseQuote(id);}
  /** Chara 头像-人名对门面。 */
  get charaProfiles(): CharaProfileService { return this.charaProfileService; }
  /** 图片资产门面。 */
  get pics(): PicService { return this.picService; }

  /** Only the composition root sets this live read lens; record and cache data never leave this instance. */
  attachWitnessAuthority(read: NonNullable<GameInstance['readWitnessHost']>, source?: GameInstance['resolveWitnessSource']): void {
    this.readWitnessHost = read;
    this.resolveWitnessSource = source;
  }
  startEngineWitness(request: WitnessRequest): WitnessHandle {
    if (this.disposed || this.mutations.commandCommit.isBusy) throw new Error('WitnessCaptureBusy');
    return this.engineWitness.start(request);
  }
  stopEngineWitness(handle: WitnessHandle): void { this.engineWitness.stop(handle); }
  currentWitnessDeclaration(table: string, key: string): WitnessDeclaration | undefined {
    return this.resolveWitnessSource?.(table, key);
  }
  listEngineWitness(handle: WitnessHandle, after?: number, take?: number) { return this.engineWitness.list(handle, after, take); }
  getEngineWitness(handle: WitnessHandle, key: WitnessKey) { return this.engineWitness.get(handle, key); }
  expandEngineWitness(handle: WitnessHandle, key: WitnessStepKey) { return this.engineWitness.expand(handle, key); }
  pinEngineWitness(handle: WitnessHandle, key: WitnessKey) { return this.engineWitness.pin(handle, key); }

  getDevLogs(): readonly DevLogEntry[] { return this.devLog.getEntries(); }
  clearDevLogs(): void { this.devLog.clear(); }
  getOperationObservations(options?: { readonly limit?: number }): readonly OperationObservation[] {
    return this.operationObservationStore.list(options?.limit);
  }
  getOperationObservation(captureId: string): OperationObservation | null {
    return this.operationObservationStore.get(captureId);
  }
  recordOperationObservation(input: OperationObservationInput): OperationObservation {
    return this.operationObservationStore.capture(input);
  }

  /** 强制重算可见性快照（服务/门面共用）。 */
  private refreshVisibility(): void {
    this.visibilityEngine.recomputeAll(this._state);
  }

  /** 返回供 UI 使用的不可变数据快照，不暴露 PlayerState 写引用。 */
  getView(): GameView {
    const visibility = this.visibility;
    return buildGameView({
      state: this._state,
      resourceDefinitions: this.registry,
      visibility: { ...visibility, areas: Object.fromEntries([...this.registry.areas].map(([id, area]) => [id, areaInformationKnown(this._state, area, 'existence')])) },
      currentStory: this.storyService.getCurrentStoryView(),
      activeAffectors: this.affectorEngine.getActiveInstances(),
      stats: this.statsService.getSnapshot(),
    });
  }

  getAchievementView(): readonly AchievementViewItem[] {
    return buildAchievementView(this.registry, this._state, this.statsService.getSnapshot());
  }

  /**
   * 返回指定聊天沙盒（owner = VariantId）的当前剧情视图。
   * 与 getView().currentStory（全局游标）并行互不干扰——各角色对话空间有独立游标。
   */
  getStoryView(owner: string): StoryView | null {
    return this.storyService.getCurrentStoryView(owner);
  }

  validateStoryAuthoring(patch: StoryAuthoringPatch): StoryAuthoringResult {
    try { this.registry.saveStoryAuthoring(patch, true); return { ok: true, message: '作者内容校验通过。' }; }
    catch (error) { return { ok: false, message: error instanceof Error ? error.message : String(error) }; }
  }
  applyStoryAuthoring(patch: StoryAuthoringPatch): StoryAuthoringResult {
    try { this.registry.saveStoryAuthoring(patch); this.tagStatService.rebuildDeclared(); return { ok: true, message: 'Story 与关联投放已应用，仅当前运行有效。' }; }
    catch (error) { return { ok: false, message: error instanceof Error ? error.message : String(error) }; }
  }
  createStoryAuthoringPreview(patch: StoryAuthoringPatch, target: StoryAuthoringPreviewTarget): StoryAuthoringPreviewResult {
    return this.previewStoryWithContent(patch, target);
  }

  previewStoryWithContent(patch: StoryAuthoringPatch, target: StoryAuthoringPreviewTarget, source?: StoryPackContent,
    onPrepared?: (entryId: string, storyId: string) => void, prepared?: PreparedContent): StoryAuthoringPreviewResult {
    // The sandbox uses the runtime's enabled packs, while a draft may target an unapplied directory.
    patch = { ...patch,
      stories: patch.stories.map(({ directoryId, hierarchyString, ...story }) => story),
      activeStories: patch.activeStories.map(({ directoryPlacements, ...entry }) => entry),
      passiveStories: patch.passiveStories.map(({ directoryPlacements, ...entry }) => entry),
    };
    if (!source) {
      const checked = this.validateStoryAuthoring(patch);
      if (!checked.ok) return checked;
    }
    const sandbox = new GameInstance();
    const unsubscribe: (() => void)[] = [];
    const dispose = (): void => {
      unsubscribe.forEach(remove => remove());
      sandbox.dispose();
    };
    try {
      const content = prepared ?? (source ? prepareCompiledDatapacks(source.datapacks) : this.boundContent);
      if (!content) throw new Error('当前没有可试播的内容。');
      sandbox.bindContent(content, { enterDefaultInit: false });
      for (const pack of source?.images ?? []) sandbox.pics.register(pack.manifest.modName, pack.images);
      if (!source) {
        const snapshot = emptyStoryAuthoring();
        snapshot.stories = [...this.registry.stories.values()];
        snapshot.activeStories = [...this.registry.activeStories.values()];
        snapshot.passiveStories = [...this.registry.passiveStories.values()];
        snapshot.passivePools = [...this.registry.passivePools.values()];
        const copied = sandbox.applyStoryAuthoring(snapshot); if (!copied.ok) throw new Error(copied.message);
      }
      const saved = this.captureSaveData();
      // Live cursors may refer to another copy of the same Story.
      saved.storyPlayback = sandbox.save().storyPlayback;
      if (source && saved.playerState.activeInit && !sandbox.registry.inits.has(saved.playerState.activeInit)) {
        const firstInit = sandbox.registry.inits.keys().next().value;
        if (firstInit) sandbox.inits.startNewGame(firstInit);
      } else sandbox.load(saved);
      sandbox.storyService.resetPlayback();
      const applied = sandbox.applyStoryAuthoring(patch); if (!applied.ok) throw new Error(applied.message);
      const sourceEntry = typeof target === 'string' ? sandbox.registry.storyEntries.get(target) : undefined;
      if (typeof target === 'string' && !sourceEntry) throw new Error('试播 Entry 已不存在，请重新选择。');
      const storyId = sourceEntry?.storyId ?? (typeof target === 'string' ? undefined : target.storyId);
      if (!storyId || !sandbox.registry.stories.has(storyId)) throw new Error('找不到要试播的 Story。');
      let temporaryId = 'preview:activestory:body';
      for (let suffix = 1; !sourceEntry && sandbox.registry.storyEntries.has(temporaryId); suffix += 1) {
        temporaryId = `preview:activestory:body_${suffix}`;
      }
      const entry: StoryEntryDef = sourceEntry ? { ...sourceEntry, replayable: true } : {
        id: temporaryId, storyId, replayable: true, availableInits: [],
        triggerCondition: { type: 'AND' as const, conditions: [] }, activation: { kind: 'active' as const },
      };
      const entryId = entry.id;
      sandbox.registry.saveStoryAuthoring({ ...emptyStoryAuthoring(), [storyEntryType(entry) === 'active' ? 'activeStories' : 'passiveStories']: [entry] });
      const startScene = (storyId: string): import('../contracts/runtime/story-authoring').StoryAuthoringPreviewProjection['scene'] => {
        const startContext = sandbox.registry.stories.get(storyId)?.startContext;
        return startContext?.type === 'chara'
          ? { type: 'chara', id: startContext.characterId }
          : { type: 'area', id: startContext?.type === 'area' ? startContext.areaId : '' };
      };
      let scene = startScene(entry.storyId);
      const projectScene = (next: typeof scene): void => {
        sandbox.colorSystem.popSceneTheme('area'); sandbox.colorSystem.popSceneTheme('student');
        const scope = next.type === 'area' ? 'area' as const : 'student' as const;
        const entityKey = next.type === 'area' ? `area:${next.id}` : `variant:${next.id}`;
        const entity = next.type === 'area' ? sandbox.registry.areas.get(next.id) : sandbox.registry.characterVariants.get(next.id);
        const declaredTheme = entity && 'theme' in entity ? entity.theme : entity && 'colorGroupId' in entity && entity.colorGroupId ? { colorGroupId: entity.colorGroupId } : undefined;
        const theme = sandbox.colorSystem.resolveEntityTheme(sandbox.state,entityKey,{declaredTheme}).theme;
        if(theme) sandbox.colorSystem.pushSceneTheme({id:`story-authoring-scene:${entityKey}`,sourceId:`story-authoring-scene:${entityKey}`,scope,groupId:theme.colorGroupId as never,palette:theme.palette,tokens:theme.tokens,nodeOverrides:theme.nodes,background:theme.background,presentation:theme.presentation});
        scene = { ...next };
      };
      const storyName = (id: string) => sandbox.registry.stories.get(id)?.name || id;
      const entryTitle = entry.openingTitle || storyName(entry.storyId);
      const decisions = new StoryPreviewConditions(entryId, entryTitle, storyName);
      sandbox.storyService.useAuthoringPreview(decisions);
      projectScene(scene);
      let rootChannel: string | undefined;
      let channel: string | undefined;
      const scenes = new Map<string, typeof scene>();
      const priorEntries = new Map<string, StoryOutputEntry>();
      const selectChannel = (id: string, next: typeof scene): void => {
        if (channel && channel !== id) {
          const prior = sandbox.storyService.getReplayPlaybackView(channel);
          for (const output of prior?.entries ?? []) {
            if (output.performance?.layout?.mode !== 'positioned') priorEntries.set(output.id, output);
          }
        }
        channel = id;
        scenes.set(id, next);
        projectScene(next);
        sandbox.storyPresentation.activate(id);
      };
      const fromContext = (context: import('../../data-services/contracts/story-node').StoryStartContext): typeof scene =>
        context.type === 'area' ? { type: 'area', id: context.areaId } : { type: 'chara', id: context.characterId };
      unsubscribe.push(
        sandbox.eventBus.observe('storyTriggered', event => {
          if (!event.replayId || !event.isReplay) return;
          const target = sandbox.registry.storyEntries.get(event.storyId);
          selectChannel(event.replayId, event.context ? fromContext(event.context)
            : scenes.get(event.replayId) ?? startScene(target?.storyId ?? entry.storyId));
        }),
        sandbox.eventBus.observe('storyRunEnded', event => {
          if (event.replayId === channel && rootChannel && channel !== rootChannel) selectChannel(rootChannel, scenes.get(rootChannel) ?? startScene(entry.storyId));
        }),
        sandbox.eventBus.observe('storyContextMoved', event => {
          if (channel && event.replayId === channel) selectChannel(channel, fromContext(event.context));
        }),
      );
      const startPlayback = (): StoryAuthoringResult => {
        const start = sandbox.storyService.replayStory(entryId);
        if (!start.success || !start.replayId) return { ok: false, message: start.success ? '试播未创建通道' : start.detail ?? start.error };
        rootChannel = start.replayId;
        return { ok: true, message: '' };
      };
      // The engine has bound and organized the exact candidate. Conditions and the actual run are separate from preparation.
      onPrepared?.(entryId, entry.storyId);
      const entryCheck = previewEntryCheck(entry, sandbox.conditionSystem, sandbox.state, entryTitle);
      if (entryCheck) decisions.pause({ kind: 'entry', entryId, storyId: entry.storyId, items: [entryCheck] }, adopted =>
        adopted[entryId] ? startPlayback() : { ok: true, message: '入口资格未通过，试播未开播。' });
      else {
        const started = startPlayback();
        if (!started.ok) throw new Error(started.message);
      }
      let closed = false;
      return { ok: true, preview: {
        getView: () => {
          const view = !closed && channel ? sandbox.storyService.getReplayPlaybackView(channel) : null;
          return view && priorEntries.size ? { ...view, entries: [...priorEntries.values(), ...view.entries.filter(output => !priorEntries.has(output.id))] } : view;
        },
        getStory: () => !closed && channel ? sandbox.storyService.getReplayStoryView(channel) : null,
        getProjection: (visual = 'legacy') => {
          if (closed) return null;
          const view = channel ? sandbox.storyService.getReplayPlaybackView(channel) : null;
          const revision=view?.revision??0;
          const raw=visual==='next'?sandbox.colorSystem.selectThemeInput({
            viewId:'author-preview:'+entryId,mode:'replay',initId:sandbox.state.activeInit??undefined,
            areaId:scene.type==='area'?scene.id:undefined,characterId:scene.type==='chara'?scene.id:undefined,
            owner:channel??null,contentRevision:entryId,sessionRevision:revision,
          }):undefined;
          const theme=visual==='legacy'?sandbox.colorSystem.runtime.resolve():undefined;
          return {
            revision,scene:{...scene},themeInput:raw,
            theme:theme?{ tokens:{...theme.tokens},palette:[...theme.palette],background:theme.background.map(layer=>({...layer})) }
              :{tokens:{},palette:[],background:[]},
            presentation: sandbox.storyPresentation.snapshotForRun(view?.runId),
          };
        },
        getSendState: () => !closed && channel && !decisions.pending
          ? sandbox.storyService.getReplaySendState(channel) : { mode: 'idle', reason: 'noStory' },
        getDecisions: () => sourceEntry ? decisions.getView() : { ...decisions.getView(), directStory: true },
        decide: (id, choices) => closed ? { ok: false, message: '试播已关闭。' } : decisions.decide(id, choices),
        advance: (optionId, expectedToken) => {
          if (closed) return { ok: false, message: '试播已关闭。' };
          if (decisions.pending) return { ok: false, message: '请先确认当前条件。' };
          const view = channel ? sandbox.storyService.getReplayPlaybackView(channel) : null;
          if (!channel || !view?.token) return { ok: false, message: '播放已结束或正在呈现。' };
          if (expectedToken !== undefined && view.token !== expectedToken) return { ok: false, message: '该试播输入已失效。' };
          decisions.message = undefined;
          try {
            const result = view.phase === 'input' ? sandbox.storyService.submitReplayStoryInput(channel, view.token, optionId)
              : view.phase === 'continue' ? sandbox.storyService.continueReplayStory(channel, view.token)
              : { success: sandbox.storyService.accelerateReplayStoryPresentation(channel, view.token), error: '请等待演出完成。' };
            if (result.success) return { ok: true, message: '' };
            const message = ('denialMessage' in result && result.denialMessage) || ('detail' in result && result.detail) || result.error;
            return { ok: false, message };
          } catch (error) { return { ok: false, message: error instanceof Error ? error.message : String(error) }; }
        },
        close: () => {
          if (closed) return;
          closed = true;
          decisions.close();
          scenes.clear();
          priorEntries.clear();
          dispose();
        },
      } };
    } catch (error) { dispose(); return { ok: false, message: error instanceof Error ? error.message : String(error) }; }
  }

  saveStoryDefinition(story: StoryDef): StoryDefinitionSaveResult {
    try {
      const operation = this.registry.stories.has(story.id) ? 'replace' : 'create';
      this.registry.saveStoryDefinition(story);
      return { ok: true, storyId: story.id, operation };
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : String(error) };
    }
  }

  restoreStoryDefinition(storyId: string): StoryDefinitionRestoreResult {
    try {
      const source = this.sourceStoryDefinitions.get(storyId);
      this.registry.restoreStoryDefinition(storyId, source);
      return { ok: true, storyId, operation: source ? 'restore' : 'remove' };
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : String(error) };
    }
  }

  setRuntimeAreaTopology(connections: readonly RuntimeAreaTopologyConnection[]): void {
    this.runtimeAreaTopology = connections.map(connection => ({ ...connection }));
  }

  clearRuntimeAreaTopology(): void {
    this.runtimeAreaTopology = [];
  }

  /** 静态 AreaDef、Runtime Editor Overlay 与 Affector 动态连接的统一可达性查询。 */
  availableAreaIds(areaId: string): string[] {
    return this.getAreaTravelGraph().neighbours(areaId);
  }

  reachableAreaIds(): string[] { return this.initService.reachableAreaIds(); }

  getAreaTravelGraph(): AreaTravelGraph {
    return new AreaTravelGraph(this.registry.areas, [
      ...this.runtimeAreaTopology.map(link => ({ fromAreaId: link.fromAreaId, toAreaId: link.toAreaId, direction: link.type })),
      ...this.affectorEngine.getActiveAreaConnections(),
    ], this.affectorEngine.getActiveAreaTransitNetworks(), this.registry.areaMaps);
  }

  // --- 初始化 ---

  /** 加载数据包并初始化游戏 */
  init(datapacks: Datapack[], options: RuntimeInitOptions = {}): void {
    this.bindContent(prepareCompiledDatapacks(datapacks), options);
  }

  /** Internal write check; a detached candidate may build only its own state. */
  assertWriteAuthorized(): void {
    this.#writeGate.assertWritable();
  }

  private runAuthorized<T>(work: () => T): T {
    this.assertWriteAuthorized();
    return work();
  }

  /** A published async callback cannot acquire a fresh permit when it resumes. */
  captureWritePermit(publishedOnly = true): () => void {
    return this.#writeGate.capture(publishedOnly);
  }

  /** Bind already-resolved content; no pack merge or dependency resolution here. */
  bindContent(content: PreparedContent, options: RuntimeInitOptions = {}): void {
    this.assertWriteAuthorized();
    if (this.boundContent) throw new Error('同一游戏实例不能重复绑定内容。');
    const plan = bindPreparedContent(content, this.registry);
    validateOwnedAffectorContent(this.registry, plan.affectors);
    validateAuthoredTimedTriggerGrants(this.registry, plan.affectors, plan.triggers);
    this.boundContent = content;
    for (const table of ['stories', 'activeStories', 'passiveStories', 'characters', 'characterVariants'] as const) {
      this.boundDefinitionRows.set(table, new Map<string, unknown>(this.registry[table].entries()));
    }
    this.sessionService.invalidateTimerLease();
    this.affectorEngine.load(plan.affectors);
    this.triggerSystem.load(plan.triggers);
    this.valueSystem.setFuncletDefs(this.registry.funcletDefs as Map<string, import('../../engine/types/index').FuncletDef>);
    this.funcletExecutor.setDefs(this.registry.funcletDefs as Map<string, import('../../engine/types/index').FuncletDef>);
    for (const [id, story] of this.registry.stories) this.sourceStoryDefinitions.set(id, structuredClone(story));
    this.effectEngine.setState(this._state);

    // 统一数值注册：构建每个 Resource 的 primitiveGain 树（懒求值）
    this.gameNumSystem.buildAll(this._state);
    this.tagStatService.setState(this._state);
    this.tagStatService.rebuildDeclared();
    // 被动闲聊池：数据包加载后重建 gate 依赖索引
    this.passivePoolSystem.rebuildIndex();

    // 计算可见性（事件驱动：建立反向索引并全量重算）
    this.visibilityEngine.rebuild(this._state);

    if (options.enterDefaultInit !== false) {
      // 兼容非 UI 调用方：传统初始化默认进入第一个可见 Init。
      const defaultInit = [...this.registry.inits.values()].find(
        i => !hasExistenceGate(i.revealTriggers),
      );
      if (defaultInit) {
        this.initService.initializeDefaultWorld(defaultInit.id);
      }
    }
    this.devLog.record(`已加载数据包 ${content.packOrder.length} 个`, {
      source: 'registry',
      level: 'success',
      details: `${this.registry.inits.size} init / ${this.registry.spots.size} spot / ${this.registry.items.size} item`,
    });
  }

  /** Manual, scheduled and batched online progress all call this committed frame. */
  tick(): CommandOutcome<TickResult> {
    if (!this._state.activeInit) return rejected('denied', 'NoActiveWorld');
    return this.mutations.commandCommit.execute<TickResult>('frame.tick', () => {
      const state = this.mutations.stateForRules();
      const frame = this.mutations.enterFrame(state.totalFrames);
      const grants = this.affectorEngine.openTimedFrame(frame);
      const productions = this.tickSystem.settleSequential(state, frame);
      this.eventBus.emit({ type: 'tick', frame });
      this.affectorEngine.applyActiveEffects();
      this.recheckStudentBlocks();
      this.statsService.recordTick();
      const result = { frame, productions, grants };
      this.eventBus.emit({ type: 'frameSettled', result });
      return ready(result);
    });
  }

  queueTimedAffector(request: TimedAffectorRequest): CommandOutcome<{ serial: number }> {
    if (!this._state.activeInit) return rejected('denied', 'NoActiveWorld');
    return this.mutations.commandCommit.execute('affector.queueTimedGrant', () => ready({
      serial: this.affectorEngine.queueTimedGrant(request),
    }));
  }

  /** A large requested advance may yield only between fully committed frames. */
  async advance(count: number, options: {
    signal?: AbortSignal; yieldEvery?: number; yieldControl?: () => Promise<void>;
  } = {}, stillHostAuthorized: () => boolean = () => true): Promise<AdvanceReport> {
    checkedFrame(count, 'advance.count');
    const chunk = checkedFrame(options.yieldEvery ?? 64, 'advance.yieldEvery');
    if (chunk === 0) throw new RangeError('InvalidAdvanceChunk');
    const permit = this.captureWritePermit(false);
    const fromF = this._state.totalFrames;
    checkedFrame(fromF + count, 'advance.target');
    const scope = this.affectorEngine.getScope();
    let progressRevision = this.mutations.commandCommit.readSaveRevision();
    const generation = this.initService.getRuntimeGeneration();
    const totals = new Map<string, number>();
    const result: { completed: number; stop: AdvanceReport['stop']; failedFrame?: number; reason?: string; lastOperationId?: string } = {
      completed: 0, stop: 'complete',
    };
    for (let index = 0; index < count; index += 1) {
      if (options.signal?.aborted) { result.stop = 'cancelled'; break; }
      try { permit(); } catch { result.stop = 'interrupted'; break; }
      if (!stillHostAuthorized() || scope !== this.affectorEngine.getScope() || !this.initService.isRuntimeGenerationCurrent(generation)
        || this._state.totalFrames !== fromF + result.completed
        || this.mutations.commandCommit.readSaveRevision() !== progressRevision) {
        result.stop = 'interrupted'; break;
      }
      const next = this.tick();
      if (next.status !== 'committed') {
        result.stop = next.status === 'indeterminate' ? 'indeterminate' : 'frame-rejected';
        result.reason = next.reason;
        result.failedFrame = fromF + result.completed + 1;
        if (next.status === 'indeterminate') result.lastOperationId = next.operationId;
        break;
      }
      result.completed += 1;
      progressRevision = this.mutations.commandCommit.readSaveRevision();
      result.lastOperationId = next.operationId;
      for (const row of next.result.productions) totals.set(row.resource, (totals.get(row.resource) ?? 0) + row.amount);
      if (result.completed < count && result.completed % chunk === 0) {
        await (options.yieldControl?.() ?? new Promise<void>(resolve => setTimeout(resolve, 0)));
      }
    }
    return {
      requested: count, fromF, throughF: fromF + result.completed, ...result,
      totals: [...totals].map(([resource, actual]) => ({ resource, actual })),
    };
  }

  /**
   * 对话空间阻断态复检（壁垒重启）：遍历当前被 block 锁定的学生，若其触发 entry 的
   * block 条件组现已满足，则解除锁定（StateMutationService.clearStudentBlock）。
   * 由 tick 与区域进入后调用，实现「剧情要求前往某地 → 到达后对话空间重启」的关卡式剧情。
   */
  private recheckStudentBlocks(): void {
    recheckBlocks({
      state: this.mutations.stateForRules(),
      registry: this.registry,
      mutations: this.mutations,
      conditionSystem: this.conditionSystem,
    });
  }

  // --- 生命周期 ---

  private authoringPause?: { borrowers: number; resumeRunning: boolean };

  get authoringRunningIntent(): boolean { return this.authoringPause?.resumeRunning ?? this.running; }

  /** Each caller receives only its own release; internal staging may seed a successor's intent. */
  acquireWorkspaceAuthoring(resumeRunning = this.running, mayRestore = () => true): () => void {
    if (this.disposed) throw new Error('AuthoringOwnerUnavailable');
    let hold = this.authoringPause;
    if (!hold) {
      this.pauseForAuthoring();
      this.authoringPause = hold = { borrowers: 0, resumeRunning };
    }
    hold.borrowers++;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      if (this.authoringPause !== hold || --hold.borrowers > 0) return;
      this.authoringPause = undefined;
      if (!this.disposed && mayRestore()) this.resumeAfterAuthoring(hold.resumeRunning);
    };
  }

  /** Start the world frame driver. Presentation has its own active-instance boundary. */
  start(): void {
    if (this.authoringPause) {
      this.#writeGate.assertWritable(true);
      this.authoringPause.resumeRunning = true;
      return;
    }
    this.resumePublishedPresentation();
    this.sessionService.start();
  }

  /** Called only after the host publishes this owner and the UI can observe it. */
  private resumePublishedPresentation(): void {
    this.#writeGate.assertWritable(true);
    if (this.disposed || this.mutations.commandCommit.isQuarantined) throw new Error('PresentationOwnerUnavailable');
    this.storyService.resumePlayback();
  }

  pauseForAuthoring(): boolean {
    const running = this.sessionService.running;
    this.storyService.suspendPlayback();
    this.sessionService.stop();
    return running;
  }

  /** An adopted paused world may still read Story; no tick starts in that case. */
  resumeAfterAuthoring(running = true): void {
    if (this.authoringPause) return;
    this.sessionService.invalidateTimerLease();
    this.resumePublishedPresentation();
    if (running) this.sessionService.start();
  }

  /** Pause world ticks, not the conversational presentation. */
  stop(): void {
    if (this.authoringPause) this.authoringPause.resumeRunning = false;
    this.sessionService.stop();
  }

  /** Release the resources belonging to this instance; never reinitialize on exit. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.authoringPause = undefined;
    this.#writeGate.revoke();
    this.engineWitness.stop();
    this.readWitnessHost = undefined;
    this.resolveWitnessSource = undefined;
    const resources = [
      () => this.stop(),
      () => this._variantTranslationService.invalidatePreviews(),
      () => this.variantTrainingService.reset(),
      () => this.storyService.dispose(),
      () => this.#operationRuntimeOwner.dispose(),
      () => { this.#mapRunOwner.dispose(); this.#trainingScenario = null; },
      () => this.gameNumSystem.dispose(),
      () => this.affectorEngine.dispose(),
      () => this.triggerSystem.dispose(),
      () => this.eventBus.clear(),
      () => this.imageStore.clear(),
    ];
    for (const release of resources) {
      try { release(); }
      catch (error) { console.warn('[GameInstance] 释放资源失败：', error); }
    }
  }

  /**
   * 移动到 Area（玩家入口）——可达性层。
   * 门槛链：存在 → 同 Init → 非演出锁定 → 相邻（checkAdjacency=true）→ 可见。
   * 非 passive 剧情演出进行中时禁止移动（防止演出背景被切换）；该限制对
   * Story 自身要求移动（travelToArea effect）放开；Story 移动可跳过拓扑（checkAdjacency=false）。
   */
  travelToArea(areaId: AreaId): TravelOutcome {
    return this.initService.travelToArea(areaId);
  }

  getAreaTravelStatus(areaId: AreaId): TravelResult {
    return this.initService.getAreaTravelStatus(areaId);
  }

  setAreaMapCommandService(service: AreaMapCommandService): void { this.areaMapCommandService = service; }
  openAreaMapFromArea(areaId: string): AreaMapOpenResult { return this.areaMapCommandService.openFromArea(areaId); }
  openCollectedAreaMap(index: number): AreaMapOpenResult { return this.areaMapCommandService.openCollectedMap(index); }
  openAreaMapFromNode(mapId: string, nodeId: string): AreaMapOpenResult { return this.areaMapCommandService.openFromNode(mapId, nodeId); }
  observeAreaMapSession(mapIds: readonly string[]): void { this.areaMapCommandService.observeSessionMaps(mapIds); }
  closeAreaMapSession(): void { this.areaMapCommandService.closeSession(); }

  // --- Extra 运行时 API（docs/13 §5.3） ---

  /**
   * 沿路径读取额外数据：按 全局 → per-Init → 数据包常量表 优先级查询（命中即返回）。
   * @param path Extra 路径，如 'story/choice/3'，'/' 分隔、禁空段。
   */
  getExtra(path: ExtraPath): ExtraValue | undefined {
    const source = this.mutations.stateForRules();
    const global = getAtPath(source.extras, path);
    if (global !== undefined) return global;
    const perInit = getAtPath(source.initExtras, path);
    if (perInit !== undefined) return perInit;
    return getAtPath(this.registry.extras, path);
  }

  /** 写全局层额外数据（运行时动态数据；数据包常量表与 Def.extra 保持只读）。 */
  setExtra(path: ExtraPath, value: ExtraValue): void {
    if (!this._state.extras) this._state.extras = extra.dict({});
    setAtPath(this._state.extras, path, value);
  }

  /** 显式写当前 Init 的 per-Init 层额外数据（低频；随快照保存/恢复，软重启清空重建）。 */
  setPerInitExtra(path: ExtraPath, value: ExtraValue): void {
    if (!this._state.initExtras) this._state.initExtras = extra.dict({});
    setAtPath(this._state.initExtras, path, value);
  }

  /** 合并额外数据到全局层（深合并，同名路径叶子被覆盖；source 需为 dict）。 */
  mergeExtras(source: ExtraCompound): void {
    if (!this._state.extras) this._state.extras = extra.dict({});
    mergeExtra(this._state.extras, source);
  }

  // --- 存档 ---

  /** Sole sampling hook for the formal clock snapshot and a successful world departure.
   * Effective rates are sampled in the departing owner, not recomputed in the target. */
  openActiveOfflineWindow(state: Readonly<PlayerState>, basis: SaveBasis, progressRevision: number, sampledNow: number): WorldCheckpoint['offline'] {
    const owner = progressOwner(state, 'InitRun');
    if (owner?.scope !== 'InitRun') return null;
    const rates = state.offline?.eligibleMs ? state.offline.rates : captureAutomaticProductionRates(this.gameNumSystem, this.registry, state);
    return openOfflineWindow(state.offline, sampledNow, { owner, basis, progressRevision, tickMs: TICK_INTERVAL_MS, rates });
  }

  /** Shared cold/return planning. Only the selected InitRun may receive the plan. */
  planSelectedOffline(sampledNow: number, policy?: OfflinePolicy): OfflineWindowPlan | null {
    const owner = progressOwner(this._state, 'InitRun');
    return owner?.scope === 'InitRun' ? planOfflineWindow(owner, this._state.offline, sampledNow, policy) : null;
  }

  applySelectedOffline(plan: OfflineWindowPlan, basis: SaveBasis, operationId: string): OfflineActivation {
    this.#writeGate.assertPreparing();
    if (plan.kind === 'none') return { kind: 'none', reason: plan.reason };
    if (!sameOfflineBasis(plan.window.basis, basis)) return { kind: 'none', reason: 'changed-content' };
    let rates: ReturnType<typeof bindOfflineAccounts>;
    try { rates = bindOfflineAccounts(plan.window.rates, this.registry, this._state); }
    catch (error) {
      if (error instanceof Error && error.message.startsWith('OfflineResourceUnavailable:')) {
        return { kind: 'none', reason: 'missing-account' };
      }
      throw error;
    }
    const rows = compressOfflineProduction(rates, plan.ticks, account => ({ balance: readResourceAt(account, this._state) }));
    const receipt: OfflineSettlementReceipt = {
      operationId, from: plan.window.since, through: plan.consumedThrough,
      elapsedMs: plan.elapsedMs, effectiveMs: plan.effectiveMs, ticks: plan.ticks,
      tickMs: plan.window.tickMs, remainderMs: plan.next.remainderMs, clipped: plan.truncated,
      source: plan.window.basis, sourceRevision: plan.window.progressRevision,
      rows: rows.map(row => ({ resourceId: row.account.id, wallet: row.account.owner.scope, planned: row.planned, actual: row.actual })),
    };
    const applied = this.mutations.commandCommit.execute('offline.settle', context => {
      this.mutations.applyOfflineProduction(context, plan, rows, receipt);
      // Rebuild final read conditions, never replay transient frame/reward reactions.
      this.affectorEngine.recheckAll('restore');
      this.visibilityEngine.recomputeAll(this.mutations.stateForRules());
      this.initService.reconcileInformationRevealWatches(false);
      return ready(receipt);
    });
    if (applied.status !== 'committed') throw new Error('OfflineSettlementRejected:' + applied.reason);
    return { kind: 'settled', receipt };
  }

  /** The host calls this on committed state, within its write barrier. No observer runs. */
  captureCurrentCheckpoint(basis: SaveBasis, clock: SaveClock, bindingOf: SessionBindingLookup): CaptureCheckpointResult {
    return captureRuntimeCheckpoint({
      definitions: this.registry,
      readRevision: () => this.storyService.hasUnrecordedRetryGate ? 'indeterminate' : this.mutations.commandCommit.readSaveRevision(),
      readState: () => {
        const override = this._state.spotTagOverrides;
        return Object.keys(this._tagResidue.spotTagOverrides).length === 0 ? this._state : {
          ...this._state, spotTagOverrides: mergeTagOverrides(override, this._tagResidue),
        };
      },
      readStats: () => this.statsService.getPersistable(),
      openActiveOfflineWindow: (state, content, revision, now) => this.openActiveOfflineWindow(state, content, revision, now),
      active: state => ({
        timing: readCurrentWorldTiming(state),
        story: captureStoryFacts(state, this.storyService.saveCursors()),
        ...this.readActiveSessions(state, this.currentBindingLookup(basis, bindingOf)),
        effects: this.affectorEngine.captureTimedEffects(state.totalFrames),
      }),
      parked: (_initId, snapshot) => {
        const previous = this.#currentSessionFacts.get(snapshot.worldProgressId ?? '');
        return {
          timing: readCurrentWorldTiming(snapshot),
          story: captureStoryFacts(snapshot, snapshot.storyCursors ?? rejectInput('story-owner', '$.worlds.story', 'A parked world has no Story checkpoint.')),
          map: previous?.map ?? EMPTY_SESSION, operation: previous?.operation ?? EMPTY_SESSION,
          effects: snapshot.timedEffects ?? EMPTY_TIMED_EFFECTS,
        };
      },
    }, basis, clock);
  }

  /** Installs the accepted prepared content reader, not a lookup on mutable author heads. */
  bindCurrentCheckpointRules(basis: SaveBasis, bindingOf: SessionBindingLookup): void {
    if (!this.boundContent || this.disposed || this.#checkpointRules) throw new Error('CheckpointRulesCannotBeRebound');
    this.#checkpointRules = this.currentBindingLookup(basis, bindingOf);
  }

  private readActiveSessions(state: Readonly<PlayerState>, lookup: SessionBindingLookup):
    Pick<WorldCheckpoint, 'map' | 'operation'> {
    const previous = this.#currentSessionFacts.get(state.worldProgressId ?? '');
    const rawMap = this.#mapRunOwner.createSaveSnapshot();
    const map = rawMap?.mapId === VARIANT_TRAINING_SCENARIO_MAP_ID && this.#trainingScenario
      ? createVariantTrainingScenarioSaveSnapshot(this.#trainingScenario.binding, rawMap) : rawMap;
    const operation = this._operationEntry.createSaveSnapshot();
    return {
      map: map ? sealSession('map', map, lookup) : previous?.map.kind === 'held' ? previous.map : EMPTY_SESSION,
      operation: operation ? sealSession('operation', operation, lookup)
        : previous?.operation.kind === 'held' ? previous.operation : EMPTY_SESSION,
    };
  }

  private prepareParkedSessions(state: Readonly<PlayerState>): () => void {
    const id = state.worldProgressId;
    if (!id || !this.#checkpointRules) return () => {};
    const facts = this.readActiveSessions(state, this.#checkpointRules);
    return () => this.#currentSessionFacts.set(id, facts);
  }

  private prepareResumedSessions(proposed: PlayerState): () => void {
    const id = proposed.worldProgressId;
    const lookup = this.#checkpointRules;
    if (!id || !lookup) return () => {};
    const facts = this.#currentSessionFacts.get(id);
    if (!facts) return () => {};
    let map: MapRestoreInstall | undefined;
    let operation: { owner: ReturnType<GameInstance['newOperationOwner']>; proof: PreparedOperationRestore } | undefined;
    if (facts.map.kind === 'active' || facts.map.kind === 'terminal') {
      const binding = lookup('map', facts.map.binding.key);
      if (!binding || !equalSessionBinding(facts.map.binding, binding)) throw new Error('ParkedMapBindingChanged');
      map = this.prepareBoundMapSession(facts.map.data, facts.map.binding.key, proposed);
    }
    if (facts.operation.kind === 'active' || facts.operation.kind === 'terminal') {
      const binding = lookup('operation', facts.operation.binding.key);
      if (!binding || !equalSessionBinding(facts.operation.binding, binding)) throw new Error('ParkedOperationBindingChanged');
      const owner = this.newOperationOwner();
      const proof = this.prepareBoundOperationSession(facts.operation.data, proposed.activeInit, owner.recovery);
      operation = { owner, proof };
    }
    return () => {
      if (map) this.installBoundMapSession(map);
      if (operation) {
        if (operation.owner.recovery.install(operation.proof).status !== 'restored') throw new Error('ParkedOperationInstallRejected');
        this.installOperationOwner(operation.owner);
      }
      // Once active, live owners are the only source of their progress. Only a held record remains detached.
      this.#currentSessionFacts.set(id, {
        map: facts.map.kind === 'held' ? facts.map : EMPTY_SESSION,
        operation: facts.operation.kind === 'held' ? facts.operation : EMPTY_SESSION,
      });
    };
  }

  private prepareBoundMapSession(data: unknown, key: string, proposed: PlayerState): MapRestoreInstall {
    const scenario = (data as { scenario?: unknown }).scenario;
    const training = key === VARIANT_TRAINING_SCENARIO_MAP_ID
      ? restoreVariantTrainingScenario(scenario, data, this.createTrainingTranslation(proposed), proposed.activeInit)
      : null;
    const owner = this.newMapRunOwner(() => this.#mapRunOwner === owner.owner ? this.#trainingScenario : training);
    const result = owner.owner.prepareRestoreSnapshot(data);
    if (result.status !== 'prepared') return rejectInput('map-restore', '$.worlds.map',
      result.status === 'rejected' ? result.diagnostics.join('; ') : 'MapRun is absent.');
    return { ...owner, training, plan: result.plan };
  }

  private installBoundMapSession(slot: MapRestoreInstall): void {
    if (slot.owner.installPreparedRestore(slot.plan).status === 'rejected') throw new Error('MapRestoreInstallationRejected');
    const previous = this.#mapRunOwner;
    this.#trainingScenario = slot.training;
    this.#mapContentResolver = slot.resolver;
    this.#mapRunOwner = slot.owner;
    if (previous !== slot.owner) previous.dispose();
  }

  private prepareBoundOperationSession(data: unknown, init: string, owner: OperationRecovery): PreparedOperationRestore {
    const result = owner.prepare(data, init);
    if (result.status !== 'prepared') return rejectInput('operation-restore', '$.worlds.operation',
      result.status === 'rejected' ? result.diagnostics.join('; ') : 'Operation session is absent.');
    return result.plan;
  }

  private currentBindingLookup(basis: SaveBasis, read: SessionBindingLookup): SessionBindingLookup {
    return (domain, key) => domain === 'map' && key === VARIANT_TRAINING_SCENARIO_MAP_ID ? {
      key, logicalOrigin: 'builtin:variant-training', declaredVersion: VARIANT_TRAINING_SCENARIO_TEMPLATE_VERSION,
      rulesDigest: basis.ruleVersion + '/variant-training/' + VARIANT_TRAINING_SCENARIO_TEMPLATE_VERSION,
      dependencies: {},
    } : read(domain, key);
  }

  /** Existing owner checks run against proposed facts. Only a fresh candidate can issue this plan. */
  prepareCurrentRestore(input: unknown, basis: SaveBasis, intent: RestoreIntent,
    bindingOf: SessionBindingLookup): RuntimeCurrentRestoreResult {
    if (!this.boundContent || this.disposed || this.running || this._state.activeInit || this.#installedCurrentRestore) {
      return { status: 'rejected', issue: { code: 'restore-target', path: '$', message: 'Restore requires a fresh, bound candidate.' } };
    }
    this.#issuedCurrentRestore = undefined;
    const lookup = this.currentBindingLookup(basis, bindingOf);
    const trustedLive = intent.kind === 'adopt-continue' && isLiveCheckpointCapture(input);
    const mayHold = (world: WorldCheckpoint, domain: 'map' | 'operation') =>
      trustedLive || (intent.kind === 'startup' || intent.kind === 'committed') && world[domain].kind === 'held';
    let global: ReturnType<typeof globalPlayerFacts> | undefined;
    const result = planRestore(input, { basis, definitions: this.registry }, intent, {
      global: checkpoint => domainCheck(() => {
        readCheckpointStats(checkpoint.stats, checkpoint.worlds);
        validateSavedDraws(checkpoint);
        global = globalPlayerFacts(checkpoint.global);
        return null;
      }),
      story: world => domainCheck(() => readCheckpointStory(world, (cursor, facts) => {
        this.storyService.validateCursors(cursor, { worldProgressId: world.worldProgressId, storyLog: facts.storyLog, gachaSeed: global!.gachaSeed });
        validateStoryWorld(cursor, world.initId, this.registry);
      })),
      map: {
        lookup: key => lookup('map', key),
        prepare: (material, world, availability) => {
          if (availability.kind !== 'matching' && mayHold(world, 'map') && canIsolateSavedSession('map', material)) {
            return { status: 'isolated' as const };
          }
          return domainCheck(() => {
            verifySessionEnvelope('map', material);
            if (availability.kind !== 'matching') rejectInput('session-unproven', '$.worlds.map',
              'The saved MapRun cannot be verified against the selected rules.');
            return this.prepareBoundMapSession(material.data, material.binding.key, this.proposedWorld(world, global!));
          });
        },
      },
      operation: {
        lookup: key => lookup('operation', key),
        prepare: (material, world, availability) => {
          if (availability.kind !== 'matching' && mayHold(world, 'operation') && canIsolateSavedSession('operation', material)) {
            return { status: 'isolated' as const };
          }
          return domainCheck(() => {
            verifySessionEnvelope('operation', material);
            if (availability.kind !== 'matching') rejectInput('session-unproven', '$.worlds.operation',
              'The saved Operation cannot be verified against the selected rules.');
            return this.prepareBoundOperationSession(material.data, world.initId, this.#operationRecovery);
          });
        },
      },
      effects: world => domainCheck(() => {
        const proposed = this.proposedWorld(world, global!);
        return this.affectorEngine.prepareTimedRestore(world.effects, world.initId, world.totalFrames,
          source => timedAffectorOwnerPresent(proposed, source));
      }),
    });
    if (result.status === 'ready') this.#issuedCurrentRestore = result.plan;
    return result;
  }

  /** Installs a checked plan once in this candidate. Never enters an Init through its gameplay API. */
  installCurrentRestore(plan: RuntimeCurrentRestorePlan): void {
    if (plan !== this.#issuedCurrentRestore || this.disposed || this.running || this._state.activeInit
      || this.#installedCurrentRestore || this.mutations.commandCommit.isBusy || this.mutations.commandCommit.isQuarantined) {
      throw new Error('StaleCurrentRestorePlan');
    }
    this.#issuedCurrentRestore = undefined;
    this.#installedCurrentRestore = true;
    // Restoring a queue must not arm a timer before the host commits adoption.
    this.storyService.suspendPlayback();
    const plans = new Map(plan.worlds.map(world => [world.worldProgressId, world]));
    const next = materializeRuntimeProgress(plan.checkpoint, world => plans.get(world.worldProgressId)!.story);
    const state = next.state;
    const tagOverrides = splitTagOverrides(state.spotTagOverrides, this.registry.loadedModNames);
    state.spotTagOverrides = Object.keys(tagOverrides.active).length ? tagOverrides.active : undefined;
    this._tagResidue = tagOverrides.residue;
    this.#currentSessionFacts.clear();
    for (const world of plan.checkpoint.worlds) {
      const live = world === next.selectedWorld;
      this.#currentSessionFacts.set(world.worldProgressId, {
        map: !live || world.map.kind === 'held' ? world.map : EMPTY_SESSION,
        operation: !live || world.operation.kind === 'held' ? world.operation : EMPTY_SESSION,
      });
    }
    this.initService.invalidateRuntimeGeneration();
    this.initService.withdrawInformationRevealWatches();
    this.eventBus.clearQueue();
    this.initService.unmountInitTriggers();
    this.affectorEngine.disposeRuntime();
    this._state = state;
    this.mutations.setState(state);
    this.statsService.setState(state);
    this.statsService.restore(readCheckpointStats(plan.checkpoint.stats, plan.checkpoint.worlds));
    this.mutations.commandCommit.restoreSaveRevision(plan.checkpoint.progressRevision);
    this.affectorEngine.setState(state);
    this.triggerSystem.setState(state);
    this.effectEngine.setState(state);
    this.tagStatService.setState(state);
    this.gameNumSystem.buildAll(state);
    this.tagStatService.rebuildDeclared();
    this.affectorEngine.reconcileMounts(true);
    if (next.selectedWorld) {
      const selected = plans.get(next.selectedWorld.worldProgressId)!;
      if (selected.map.kind === 'prepared') this.installBoundMapSession(selected.map.data);
      if (selected.operation.kind === 'prepared'
          && this.#operationRecovery.install(selected.operation.data).status !== 'restored') throw new Error('OperationRestoreInstallationRejected');
      this.initService.mountInitTriggers(next.selectedWorld.initId);
      this.storyService.restoreCursors(selected.story.storyCursors);
      this.affectorEngine.restoreTimedEffects(selected.effects);
    }
    this.sessionService.invalidateTimerLease();
    this.visibilityEngine.rebuild(state);
    this.initService.reconcileInformationRevealWatches(false);
  }

  private proposedWorld(world: WorldCheckpoint, global: ReturnType<typeof globalPlayerFacts>): PlayerState {
    const { extras: initExtras, ...facts } = worldPlayerFacts(world.facts);
    return {
      ...global, ...facts, initExtras, activeInit: world.initId, totalFrames: world.totalFrames,
      worldProgressId: world.worldProgressId, progressId: 'proposed-world', storyLog: [], passiveDrawCursor: world.random.passivePool.cursor,
      spotLevels: { ...global.spotLevels, ...facts.spotLevels },
      unlockedEnhancements: [...global.unlockedEnhancements, ...facts.unlockedEnhancements],
    };
  }


  private restoreMainMap(snapshot: SaveData['mapRun']): import('../contracts/map/map-run').MapRunRestoreResult {
    if (!snapshot?.scenario && snapshot?.mapId !== VARIANT_TRAINING_SCENARIO_MAP_ID) {
      return this.#mapRunOwner.restoreSaveSnapshot(snapshot);
    }
    try {
      this.#trainingScenario = restoreVariantTrainingScenario(
        snapshot?.scenario, snapshot, this.createTrainingTranslation(), this._state.activeInit,
      );
      const result = this.#mapRunOwner.restoreSaveSnapshot(snapshot);
      if (result.status === 'rejected') this.replaceMapRunOwner();
      return result;
    } catch (error) {
      this.replaceMapRunOwner();
      return { status: 'rejected', mapId: snapshot?.mapId ?? null, reason: 'invalid-snapshot',
        diagnostics: [error instanceof Error ? error.message : String(error)] };
    }
  }

  /** 导出存档数据 */
  save(): SaveData {
    if (this.mutations.commandCommit.isQuarantined) throw new Error('CommandStateQuarantined');
    if (this.mutations.commandCommit.isBusy) throw new Error('CommandBusy');
    // visibility 是派生数据：生成存档时按当前 Registry/State 重算，避免旧快照
    // 缺少新增的 Init 或 GlobalEnh 条目而在下次读档时被误判为不可见。
    this.refreshVisibility();
    const saveData = this.captureSaveData();
    this._tagResidue = saveData.retained ?? { spotTagOverrides: {} };
    return saveData;
  }

  captureSaveData(): SaveData {
    verifyTemporaryWallets(this._state, this.registry);
    return this.saveCodec({
      state: this._state,
      visibility: () => this.visibilityEngine.getVisibility(this._state),
      storyCursors: () => this.storyService.saveCursors(),
      ...(this._state.activeInit ? { timedEffects: () => this.affectorEngine.captureTimedEffects(this._state.totalFrames) } : {}),
      persistedStats: () => this.statsService.getPersistable(),
      activeModNames: this.registry.loadedModNames,
      retainedTagResidue: this._tagResidue,
      operationRun: () => this._operationEntry.createSaveSnapshot(),
      mapRun: () => {
        const snapshot = this.#mapRunOwner.createSaveSnapshot();
        return snapshot?.mapId === VARIANT_TRAINING_SCENARIO_MAP_ID && this.#trainingScenario
          ? createVariantTrainingScenarioSaveSnapshot(this.#trainingScenario.binding, snapshot) : snapshot;
      },
    });
  }

  /** 从存档数据恢复 */
  load(saveData: SaveData, options?: { strictResume?: boolean }): void {
    restoreFromSave({
      beforeInstall: () => {
        this._variantTranslationService.invalidatePreviews();
        this.variantTrainingService.reset();
        this.operationObservationStore.clear();
        this.#operationRuntimeOwner.reset();
        this.replaceMapRunOwner();
      },
      registry: this.registry,
      devLog: this.devLog,
      mutations: this.mutations,
      statsService: this.statsService,
      affectorEngine: this.affectorEngine,
      triggerSystem: this.triggerSystem,
      effectEngine: this.effectEngine,
      tagStatService: this.tagStatService,
      visibilityEngine: this.visibilityEngine,
      storyService: this.storyService,
      initService: this.initService,
      sessionService: this.sessionService,
      eventBus: this.eventBus,
      setState: next => {
        this._state = next;
        this.gameNumSystem.buildAll(this._state);
      },
      setTagResidue: residue => { this._tagResidue = residue; },
    }, saveData);
    const mapResume = this.restoreMainMap(saveData.mapRun);
    if (mapResume.status === 'rejected') {
      if (options?.strictResume) throw new Error(`无法恢复地图 ${mapResume.mapId}：${mapResume.diagnostics.join('；')}`);
      this.devLog.record('地图续局未恢复，可重新进入地图', {
        source: 'map-run',
        level: 'warning',
        details: mapResume.diagnostics.join('; '),
      });
    }
    const operationResume = this._operationEntry.restoreSaveSnapshot(saveData.operationRun);
    if (operationResume.status === 'rejected') {
      if (options?.strictResume) throw new Error(`无法恢复玩法 B ${operationResume.eventId}：${operationResume.diagnostics.join('；')}`);
      this.devLog.record('玩法 B 续局未恢复，可重新开始事件', {
        source: 'operation',
        level: 'warning',
        details: operationResume.diagnostics.join('; '),
      });
    }
  }

  /** 重置为默认状态 */
  reset(): void {
    this.#currentSessionFacts.clear();
    this._variantTranslationService.invalidatePreviews();
    this.variantTrainingService.reset();
    this.operationObservationStore.clear();
    this.#operationRuntimeOwner.reset();
    this.replaceMapRunOwner();
    this._tagResidue = { spotTagOverrides: {} };
    resetRuntime({
      stop: () => this.stop(),
      createDefaultState: () => createDefaultPlayerState(),
      setState: next => {
        this._state = next;
        this.gameNumSystem.buildAll(this._state);
      },
      sessionService: this.sessionService,
      eventBus: this.eventBus,
      mutations: this.mutations,
      statsService: this.statsService,
      affectorEngine: this.affectorEngine,
      triggerSystem: this.triggerSystem,
      tagStatService: this.tagStatService,
      initService: this.initService,
      visibilityEngine: this.visibilityEngine,
      storyService: this.storyService,
      devLog: this.devLog,
    });
  }

  // --- 默认状态 ---

  private createDefaultState(): PlayerState {
    return createDefaultPlayerState();
  }

}
