import { atlasSelectionAllowed } from '../services/world/atlas-functionality';
import { queryCharacterStatistics, type CharacterHistoryReader } from '../state/character-history';
import { createRuntimeEffectHandler } from './runtime-effect-binding';
import { storyEntryType } from '../../data-services/contracts/story-entry';
// ============================================================
// arona-clicker/runtime-wiring.ts — AronaClicker 领域组合根装配
//
// 引擎机制与产品领域服务在此完成组合。
// ============================================================

import type { GameInstance } from './runtime-game-instance';
import type { PlayerState } from '../types/state';
import type { EntityPresentationKey } from '../../data-services/contracts/entity-presentation';
import type { TagStatKind } from '../../engine/stats/tag-stats';
import { Registry } from '../../data-services/registry/registry';
import { EventBus } from '../../engine/core/event-bus';
import { DevLog } from '../../engine/core/dev-log';
import { ValueSystem } from '../../engine/expression/value-system';
import { ConditionSystem } from '../../engine/expression/condition-system';
import { FuncletExecutor } from '../../engine/expression/funclet-executor';
import { GameNumSystem } from '../../engine/expression/game-num';
import { EffectEngine } from '../../engine/effect/effect-engine';
import { AffectorEngine } from '../../engine/effect/affector-engine';
import { normalizeOwnedAffectorRules } from '../../engine/contracts/affector-normalize';
import { TriggerSystem } from '../../engine/effect/trigger-system';
import { RuntimeEffectReactor } from '../services/runtime/runtime-effect-reactor';
import { TickSystem } from '../../engine/system/tick-system';
import { LootSystem } from '../services/economy/loot-system';
import { StateMutationService } from '../state/state-mutation-service';
import { readResourceAmount as readConfiguredResourceAmount } from '../state/resource-balances';
import type { ReadResourceAmount } from '../../engine/contracts/resource';
import { spotActionDisclosed } from '../services/world/spot-action-eligibility';
import { SpotFunctionalitySystem } from '../services/world/spot-functionality';
import { CharacterSystem } from '../services/character/character-system';
import { StarSettlementService } from '../services/character/star-settlement';
import type { GameInstanceOptions } from './runtime-options';
import { RosterSystem } from '../services/character/roster-system';
import { CharacterAvailabilityService } from '../services/character/character-availability';
import { ColorSystem } from '../services/progression/color-system';
import { EntityPresentationService } from '../services/presentation/entity-presentation-service';
import { ColorEquipmentSystem } from '../services/progression/color-equipment-system';
import { GearSystem } from '../services/progression/gear-system';
import { GachaService } from '../services/economy/gacha-service';
import { PassivePoolSystem } from '../services/economy/passive-pool-system';
import { StoryAvailabilityDeliveryMount } from '../services/story/story-availability-delivery-mount';
import { ColorUnlockReactor } from '../services/progression/color-unlock-reactor';
import { CharaProfileService } from '../services/character/chara-profile-service';
import { PicService } from '../../data-services/assets/pic-service';
import { VisibilityEngine } from '../../engine/visibility/visibility-engine';
import { StatsService } from '../../engine/stats/stats';
import { TagStatService } from '../../engine/stats/tag-stats';
import { ImageStore } from '../../data-services/assets/image-store';
import { StoryService } from '../services/story/story-service';
import { StoryNodePresentationHost } from '../services/story/story-node-presentation-host';
import { SpotService } from '../services/world/spot-service';
import { InitService } from '../services/world/init-service';
import { StoryEntryReactionMount } from '../services/story/story-entry-reaction-mount';
import { StoryFollowUpMount } from '../services/story/story-follow-up-mount';
import { InformationRevealAdapter } from '../services/world/information-reveal-adapter';
import { AreaMapCommandService } from '../services/world/area-map-commands';
import { MilestoneAdapter } from '../services/world/milestone-adapter';
import { ItemService } from '../services/economy/item-service';
import { EnhancementService } from '../services/progression/enhancement-service';
import { UserThemeService } from '../services/presentation/user-theme-service';
import { CommerceDecisionWindow } from '../services/economy/commerce-decision-window';
import { ShopService } from '../services/economy/shop-service';
import { qualifyTagPath } from '../../engine/core/tag';
import { SessionService } from '../../engine/runtime/session-service';
import { createOwnedAffectorSources, timedTriggerDeclaration } from './owned-affector-sources';
import { ChatFlowService } from '../services/story/chat-flow-service';
import { createDefaultState as createDefaultPlayerState } from '../state/state-factory';
import { applyAffectionExp, affectionLevelCapOf, resolveAffectionConfig } from '../services/character/affection-system';
import { applyExp, checkBreakthrough, resolveCurve, resolveVariantLevelCap } from '../services/progression/cultivate-system';

/** 装配期对宿主子系统字段的可写视图（readonly 仅约束使用期访问）。 */
type WiringFields = 'affectorEngine' | 'areaMap' | 'assertWriteAuthorized' | 'availabilityService' | 'captureWritePermit' | 'charaProfileService' | 'characterSystem' | 'chatFlowService' | 'colorEquipmentSystem' | 'colorSystem' | 'conditionSystem' | 'devLog' | 'effectEngine' | 'engineWitness' | 'enhancementService' | 'entityPresentation' | 'eventBus' | 'funcletExecutor' | 'gachaService' | 'gameNumSystem' | 'gearSystem' | 'getAreaTravelGraph' | 'getExtra' | 'imageStore' | 'initService' | 'itemService' | 'lootSystem' | 'mutations' | 'passivePoolSystem' | 'picService' | 'registry' | 'rosterSystem' | 'sessionService' | 'setAreaMapCommandService' | 'shopService' | 'spotFunctionalitySystem' | 'spotService' | 'statsService' | 'stop' | 'storyFollowUps' | 'storyPresentation' | 'storyService' | 'tagStatService' | 'tick' | 'tickSystem' | 'triggerSystem' | 'userThemeService' | 'valueSystem' | 'visibilityEngine';
export type GameInstanceMutable = { -readonly [K in WiringFields]: GameInstance[K] };

/** 装配期访问宿主私有成员（_state / refreshVisibility）的钩子。 */
export interface WiringHooks {
  getState(): PlayerState;
  setState(next: PlayerState): void;
  refreshVisibility(): void;
  recheckStudentBlocks(): void;
  assertUnpublishedOwner(): void;
  definitionOrigin(table: import('../../data-services/datapack/content-build').BoundDeclarationTable, id: string): string | undefined;
}

/** 组装全部子系统并接线；调用方随后即可使用 GameInstance。 */
export function wireGameInstance(
  g: GameInstanceMutable,
  hooks: WiringHooks,
  options: Pick<GameInstanceOptions,'devLog'|'gachaRandomUnit'> = {},
): void {
  const base=wireEngineFoundation({assertWrite:()=>g.assertWriteAuthorized(),witness:g.engineWitness,
    definitionOrigin:hooks.definitionOrigin,generation:()=>g.initService.getRuntimeGeneration()});
  Object.assign(g,base.services);
  const presentation=wireMechanismsAndCharacter(g,base,options);
  const reactions=wireStoryAndWorld(g,hooks,base,options);
  Object.assign(g,wireSessionAndEconomy({
    registry:g.registry,mutations:g.mutations,conditionSystem:g.conditionSystem,effectEngine:g.effectEngine,
    lootSystem:g.lootSystem,devLog:g.devLog,visibilityEngine:g.visibilityEngine,affectorEngine:g.affectorEngine,
    imageStore:g.imageStore,valueSystem:g.valueSystem,spotFunctionalitySystem:g.spotFunctionalitySystem,
    eventBus:g.eventBus,colorSystem:g.colorSystem,chatFlowService:g.chatFlowService,
    tick:()=>g.tick(),refreshVisibility:hooks.refreshVisibility,
  },base,presentation));
  bindInitialStateAndObservations({
    affectorEngine:g.affectorEngine,colorEquipmentSystem:g.colorEquipmentSystem,colorSystem:g.colorSystem,
    devLog:g.devLog,eventBus:g.eventBus,gameNumSystem:g.gameNumSystem,mutations:g.mutations,
    passivePoolSystem:g.passivePoolSystem,statsService:g.statsService,tagStatService:g.tagStatService,
    triggerSystem:g.triggerSystem,visibilityEngine:g.visibilityEngine,
  },{getState:hooks.getState,setState:hooks.setState},reactions);

}

type Foundation = ReturnType<typeof wireEngineFoundation>;
type Presentation = ReturnType<typeof wireMechanismsAndCharacter>;
type Reactions = ReturnType<typeof wireStoryAndWorld>;

interface FoundationPort {
  assertWrite():void;
  witness:GameInstanceMutable['engineWitness'];
  definitionOrigin:WiringHooks['definitionOrigin'];
  generation():number;
}
function wireEngineFoundation(port:FoundationPort) {
  const imageStore = new ImageStore();
  const eventBus = new EventBus();
  try {
  const registry = new Registry();
  const readResourceAmount: ReadResourceAmount = (id, state) => readConfiguredResourceAmount(registry, id, state);
  const valueSystem = new ValueSystem(undefined, readResourceAmount, key => registry.resourceWalletOf(key) === 'Global' ? 'account' : 'current-init');
  const conditionSystem = new ConditionSystem(readResourceAmount);
  const funcletExecutor = new FuncletExecutor();
  // stats 与 mutations 先建：所有下层系统共用同一带统计的写入口，保证统计同步记录
  const statsService = new StatsService();
  conditionSystem.setStatReader(dsl => statsService.evaluate(dsl));
  conditionSystem.setStoryRunChecker(id => statsService.hasCompletedStoryThisRun(id));
  const mutations = new StateMutationService(eventBus, registry, statsService, null, port.assertWrite);
  mutations.commandCommit.setWitness(port.witness);
  const getRuleState = () => mutations.stateForRules();
  const historyIdentity: CharacterHistoryReader = variantId => {
    const variant = registry.characterVariants.get(variantId);
    if (!variant) return undefined;
    const characterOrigin = port.definitionOrigin('characters', variant.proto);
    const variantOrigin = port.definitionOrigin('characterVariants', variantId);
    if (!characterOrigin || !variantOrigin) return undefined;
    return { protoId: variant.proto, variantId, characterOrigin, variantOrigin };
  };
  statsService.setCharacterReader(subject => queryCharacterStatistics(getRuleState(), registry, historyIdentity, subject));
  const commerce = new CommerceDecisionWindow(mutations.commandCommit, () => ({
    generation: port.generation(),
    initId: getRuleState().activeInit || null,
    progressId: getRuleState().progressId,
    worldProgressId: getRuleState().worldProgressId ?? null,
  }), entry => mutations.stageCommerceDisplay(entry));

  mutations.setProgression({
    resolveCurve,
    resolveVariantLevelCap,
    applyExp,
    checkBreakthrough,
    resolveAffectionConfig,
    affectionLevelCapOf,
    applyAffectionExp,
  });
  return {services:{imageStore,eventBus,registry,valueSystem,conditionSystem,funcletExecutor,statsService,mutations},getRuleState,historyIdentity,commerce};
  } catch(error) {
    try{eventBus.clear();}catch{}
    try{imageStore.clear();}catch{}
    throw error;
  }
}

function wireMechanismsAndCharacter(g:Pick<GameInstanceMutable,'affectorEngine' | 'availabilityService' | 'characterSystem' | 'chatFlowService' | 'colorEquipmentSystem' | 'colorSystem' | 'conditionSystem' | 'effectEngine' | 'engineWitness' | 'entityPresentation' | 'eventBus' | 'gachaService' | 'gameNumSystem' | 'gearSystem' | 'getExtra' | 'lootSystem' | 'mutations' | 'registry' | 'rosterSystem' | 'spotFunctionalitySystem' | 'storyPresentation' | 'storyService' | 'tagStatService' | 'tickSystem' | 'triggerSystem' | 'valueSystem' | 'visibilityEngine'>,base:Foundation,options:Pick<GameInstanceOptions,'gachaRandomUnit'>) {
  const { getRuleState,historyIdentity,commerce }=base;
  g.spotFunctionalitySystem = new SpotFunctionalitySystem(
    g.registry,
    g.conditionSystem,
    (enhId) => {
      const enh = g.registry.enhancements.get(enhId);
      if (!enh) return [];
      const tags: string[][] = [];
      for (const {rule:pack} of normalizeOwnedAffectorRules(enh)) {
        for (const entry of pack.entries) {
          for (const z of entry.zoneModifiers ?? []) {
            if (z.target.kind === 'tag') {
              const modName = g.registry.enhancementOwnerOf(enhId) ?? 'base';
              tags.push(qualifyTagPath(z.target.tag, modName));
            }
          }
        }
      }
      return tags;
    },
    id=>g.affectorEngine.getActiveProvidedFunctions({kind:'spot',id}),
  );
  g.effectEngine = new EffectEngine(g.mutations,g.valueSystem,createRuntimeEffectHandler({
    activeInit:()=>getRuleState().activeInit,
    hasRuleDraft:()=>g.mutations.hasRuleDraft,
    emitPresentation:(type,effect)=>g.eventBus.emit({type,effect}),
    timedOrigin:origin=>timedTriggerDeclaration(g.registry,g.triggerSystem.getDefinitions(),origin).originMod,
    prepareTimedGrant:request=>g.affectorEngine.prepareTimedGrant(request),
    queueTimedGrant:request=>g.affectorEngine.queueTimedGrant(request),
    themeTargetExists:(scope,id)=>(scope==='area'?g.registry.areas:g.registry.characterVariants).has(id),
    applyTheme:effect=>g.colorSystem.handleThemeEffect(effect),
    storyExists:id=>g.registry.storyEntries.has(id),
    prepareStory:effect=>g.storyService.prepareEffectStart(effect),
  }));
  g.characterSystem = new CharacterSystem(g.registry.characters);
  g.characterSystem.setVariantProtoResolver(
    id => g.registry.characterVariants.get(id)?.proto,
  );
  g.rosterSystem = new RosterSystem(g.registry, new StarSettlementService(g.registry, g.mutations, getRuleState, commerce));
  // affectionLevel 条件：读取该角色的当前好感等级（未拥有 → 0）
  g.conditionSystem.setAffectionLevelReader(variantId =>
    g.rosterSystem.affectionLevelOf(getRuleState(), variantId));
  g.availabilityService = new CharacterAvailabilityService(
    g.registry,
    g.mutations,
    getRuleState,
    (expr, state) => g.conditionSystem.evaluateExpr(expr, state),
  );
  g.colorSystem = new ColorSystem(
    g.registry,
    g.mutations,
    getRuleState,
    (expr, state) => g.conditionSystem.evaluateExpr(expr, state),
  );
  g.colorEquipmentSystem = new ColorEquipmentSystem(
    g.registry,
    g.mutations,
    getRuleState,
    (expr, state) => g.conditionSystem.evaluateExpr(expr, state),
  );
  g.gearSystem = new GearSystem(g.registry);
  // 聊天流演出服务（clearAllChatFlow / showChatText / clearIdChatFlow 的运行时事件源）
  g.chatFlowService = new ChatFlowService(g.eventBus);
  const gachaRegistry=base.services.registry;
  const gachaAvailability=g.availabilityService,gachaFunctionality=g.spotFunctionalitySystem;
  g.gachaService = new GachaService(
    { get gachaPools(){return gachaRegistry.gachaPools;},
      get characterVariants(){return gachaRegistry.characterVariants;},
      resourceWalletOf:id=>gachaRegistry.resourceWalletOf(id),
      characterScopeOf:kind=>gachaRegistry.characterScopeOf(kind) },
    g.mutations,
    g.mutations.commandCommit,
    commerce,
    g.eventBus,
    getRuleState,
    pool => gachaAvailability.drawableOf(pool, getRuleState()),
    input => {
      const via=input.via;
      if (via.kind === 'general') return via;
      const state = getRuleState();
      const spot = gachaRegistry.spots.get(via.spotId);
      if(!spot||spot.areaId!==state.currentAreaId||via.tab==='own'&&!spot.gachaPools?.includes(input.poolId)) return;
      const disclosed=spotActionDisclosed(spot,state,condition=>g.conditionSystem.evaluateExpr(condition,state));
      const candidates=gachaFunctionality.actionsOf(spot,state,disclosed).filter(row=>row.ready).map(row=>row.definition).filter(fn=>fn.kind==='gacha'&&(via.functionalityId===undefined||fn.id===via.functionalityId));
      if(candidates.length===1)return {...via,functionalityId:candidates[0].id};
    },
    options.gachaRandomUnit,
  );
  // 差分目录接线：acquireCharacter/培养/色彩装备解析经 registry 解析原型与曲线（与 extraReader 同模式）
  g.mutations.setCharacterCatalog({
    rosterScope: () => g.registry.characterScopeOf('roster'),
    historyIdentity,
    getVariant: id => g.registry.characterVariants.get(id),
    getCurve: id => g.registry.cultivateCurves.get(id),
    getColorGroup: id => g.registry.colorGroups.get(id),
    getColorEquipment: id => g.registry.colorEquipments.get(id),
    getAffectionConfig: () => g.registry.affectionConfig,
    getGear: id => g.registry.gears.get(id),
    getGearConfig: () => g.registry.gearConfig,
  });
  g.affectorEngine = new AffectorEngine(
    g.conditionSystem,
    g.mutations,
    g.eventBus,
    g.effectEngine,
    createOwnedAffectorSources(g.registry, g.spotFunctionalitySystem, g.colorEquipmentSystem, getRuleState,
      rule => g.affectorEngine.validateUnrewarded(rule), () => g.triggerSystem.getDefinitions()),
  );
  g.affectorEngine.setStateReader(getRuleState);
  g.mutations.commandCommit.addParticipant(() => {
    const draft = g.affectorEngine.beginDraft();
    return { install: () => draft.commit(), discard: () => draft.rollback() };
  });
  g.gameNumSystem = new GameNumSystem({
    valueSystem: g.valueSystem,
    registry: g.registry,
    affectorEngine: g.affectorEngine,
    eventBus: g.eventBus,
    readRuleState: getRuleState,
    witness: g.engineWitness,
  });
  g.mutations.setResourceInvalidator(resource => g.gameNumSystem.onResourceChanged(resource));
  // The numeric system installs the synchronous Affector projection sink.
  g.tickSystem = new TickSystem(
    { emit: g.eventBus.emit.bind(g.eventBus) },
    { getResources: g.gameNumSystem.getResources.bind(g.gameNumSystem),
      evaluateResourceGain: g.gameNumSystem.evaluateResourceGain.bind(g.gameNumSystem) },
    { produceResource: g.mutations.produceResource.bind(g.mutations) },
    g.engineWitness,
  );
  g.triggerSystem = new TriggerSystem(g.eventBus,
    { evaluateExpr: g.conditionSystem.evaluateExpr.bind(g.conditionSystem) },
    { applyEffects: g.effectEngine.applyEffects.bind(g.effectEngine) },
    g.engineWitness,
  );
  g.mutations.commandCommit.addParticipant(() => {
    const draft = g.triggerSystem.beginRegistrationDraft();
    return { install: draft.commit, discard: draft.rollback };
  });
  g.triggerSystem.setStateReader(getRuleState);
  g.triggerSystem.setOnceWriter(key => g.mutations.commitRuleOnce(key));
  g.triggerSystem.setScopeEpoch(() => g.affectorEngine.getScope().mountEpoch);
  g.effectEngine.setStateReader(getRuleState);
  g.lootSystem = new LootSystem(g.registry, g.conditionSystem);
  g.visibilityEngine = new VisibilityEngine(g.registry, g.conditionSystem, g.eventBus);
  const entityPresentation = new EntityPresentationService(g.registry, g.colorSystem, g.conditionSystem, g.visibilityEngine, g.eventBus);
  g.entityPresentation = entityPresentation;
  g.colorSystem.setPresentationThemeReader((state, key, sceneOnly) => entityPresentation.declaredTheme(state, key as EntityPresentationKey, sceneOnly));
  g.storyPresentation = new StoryNodePresentationHost({
    registry: g.registry, eventBus: g.eventBus, colorSystem: g.colorSystem, entityPresentation,
    getTitle: source => g.registry.storyEntries.get(source.entryId)?.openingTitle
      ?? g.registry.stories.get(source.rootStoryId)?.name,
  });
  g.mutations.setEntityPresentationSelectionValidator((state, entityKey, optionId) =>
    g.entityPresentation.options(state, entityKey as EntityPresentationKey).some(option => option.available && option.id === optionId));
  g.tagStatService = new TagStatService(
    g.registry,
    g.eventBus,
    variantId => g.registry.characterVariants.get(variantId)?.proto,
  );
  g.tagStatService.setStateReader(getRuleState);
  g.conditionSystem.setTagIndex(tag => g.registry.spotsWithTag(tag, getRuleState().spotTagOverrides));
  // tagCount 条件：读取 TagStatService 的按类型收集数
  g.conditionSystem.setTagCountReader(key => {
    const idx = key.indexOf(':');
    if (idx <= 0) return 0;
    const kind = key.slice(0, idx) as TagStatKind;
    return g.tagStatService.collectedCount(kind, key.slice(idx + 1));
  });
  // Extra 三层合并视图读取器接线（docs/13 §6）：value data 源 / condition extra 目标 / addExtra 生效值
  g.valueSystem.setExtraReader(path => g.getExtra(path));
  g.conditionSystem.setExtraReader(path => g.getExtra(path));
  g.mutations.setExtraReader(path => g.getExtra(path));
  return {entityPresentation};
}

function wireStoryAndWorld(g:Pick<GameInstanceMutable,'affectorEngine' | 'areaMap' | 'assertWriteAuthorized' | 'captureWritePermit' | 'characterSystem' | 'conditionSystem' | 'devLog' | 'effectEngine' | 'eventBus' | 'gameNumSystem' | 'getAreaTravelGraph' | 'initService' | 'mutations' | 'passivePoolSystem' | 'registry' | 'sessionService' | 'setAreaMapCommandService' | 'spotFunctionalitySystem' | 'spotService' | 'statsService' | 'stop' | 'storyFollowUps' | 'storyPresentation' | 'storyService' | 'triggerSystem' | 'valueSystem' | 'visibilityEngine'>,hooks:WiringHooks,base:Foundation,options:Pick<GameInstanceOptions,'devLog'>) {
  const { getRuleState,commerce }=base;
  g.devLog = new DevLog(options.devLog);
  // Affector runtime diagnostics share the product DevLog.
  g.affectorEngine.devLog = g.devLog;
  g.passivePoolSystem = new PassivePoolSystem(g.registry, g.conditionSystem, g.eventBus);
  g.storyService = new StoryService({
    commandCommit: g.mutations.commandCommit,
    registry: g.registry,
    conditionSystem: g.conditionSystem,
    effectEngine: g.effectEngine,
    mutations: g.mutations,
    eventBus: g.eventBus,
    passivePools: g.passivePoolSystem,
    presentation: g.storyPresentation,
    getState: getRuleState,
    storyOrigin: hooks.definitionOrigin,
    captureStartPermit: () => g.captureWritePermit(),
    assertWriteAuthorized: () => g.assertWriteAuthorized(),
    prepareStartArea: (context, areaId) => g.initService.prepareTravel(context, areaId, {}),
    diagnostic: (message, detail) => g.devLog.record(message, { source: 'story', level: 'error', details: detail }),
    travelToArea: (areaId, source, updateScene) => g.initService.travelToStoryArea(areaId, source, updateScene),
  });
  const storyEntryReactions = new StoryEntryReactionMount(
    g.registry,
    g.triggerSystem,
    g.eventBus,
    getRuleState,
  );
  const storyFollowUps = new StoryFollowUpMount(
    g.registry,
    g.triggerSystem,
    g.eventBus,
    getRuleState,
    (storyEntryId, accept) => g.storyService.startArrivalFollowUp(storyEntryId, accept),
    (storyEntryId, areaId, sourceId) => g.mutations.createAreaStoryDelivery({
      entryId: storyEntryId,
      areaId,
      sourceId,
    }),
    deliver => {
      const permit = g.captureWritePermit();
      queueMicrotask(() => {
        try { permit(); } catch { return; }
        try { deliver(); }
        catch (error) { g.devLog.record('到达后的可选剧情未能交付', { source: 'story', level: 'error',
          details: error instanceof Error ? error.message : String(error) }); }
      });
    },
  );
  const storyAvailabilityDeliveries = new StoryAvailabilityDeliveryMount(
    g.registry,
    g.conditionSystem,
    g.eventBus,
    getRuleState,
    (storyEntryId, areaId, sourceId) => g.mutations.createAreaStoryDelivery({
      entryId: storyEntryId,
      areaId,
      sourceId,
    }),
  );
  g.storyFollowUps = storyFollowUps;
  // visitedStoryInChain 条件：查询当前 Entry 跳转链是否经过某 Story（由 StoryService 提供运行时上下文）
  g.conditionSystem.setStoryChainChecker(id => g.storyService.isVisitedInChain(id));
  g.spotService = new SpotService({
    registry: g.registry,
    functionalitySystem: g.spotFunctionalitySystem,
    numbers: g.gameNumSystem,
    hasOtherTimedOrAutomaticRules: state => {
      if (g.triggerSystem.getDefinitions().some(rule => ['tick', 'resource', 'spotLevel', 'item'].includes(rule.on.kind))
        || [...g.registry.items.values()].some(row => row.affectors?.length || row.affectorBundles?.length)
        || [...g.registry.enhancements.values()].some(row => row.affectors?.length || row.affectorBundles?.length)
        || [...g.registry.colorEquipments.values()].some(row => row.whileEquipped?.length)
        || g.affectorEngine.getActiveInstances().some(mount => mount.source.family !== 'spotOwn')
        || state.unlockedEnhancements.some(id => (g.registry.enhancements.get(id)?.addsFunctionalities?.length ?? 0) > 0)) return true;
      const timed = g.affectorEngine.captureTimedEffects(state.totalFrames);
      return !!(timed.rows.length || timed.pending.length);
    },
    creditClickedResource: (id, amount) => g.mutations.creditClickedResource(id, amount),
    valueSystem: g.valueSystem,
    conditionSystem: g.conditionSystem,
    mutations: g.mutations,
    commandCommit: g.mutations.commandCommit,
    effectEngine: g.effectEngine,
    characterSystem: g.characterSystem,
    affectorEngine: g.affectorEngine,
    eventBus: g.eventBus,
    devLog: g.devLog,
    getState: getRuleState,
    isSpotVisible: spotId => g.visibilityEngine.isSpotVisible(spotId, getRuleState()),
    refreshVisibility: hooks.refreshVisibility,
  });
  const informationRevealAdapter = new InformationRevealAdapter(
    g.triggerSystem, g.conditionSystem, g.mutations, getRuleState, g.registry, {}, 'information-reveal-runtime',
  );
  const milestoneAdapter = new MilestoneAdapter(
    g.triggerSystem, g.conditionSystem, g.mutations, getRuleState, g.registry, 'milestone-runtime', g.effectEngine, g.devLog,
  );
  g.mutations.commandCommit.addParticipant(() => informationRevealAdapter.beginWatchDraft());
  g.mutations.commandCommit.addParticipant(() => milestoneAdapter.beginWatchDraft());
  g.triggerSystem.setRuntimeActionHandler((action, witness) => action.kind === 'reveal'
    ? informationRevealAdapter.handleRuntimeAction(action, witness)
    : milestoneAdapter.handleRuntimeAction(action, witness));
  g.initService = new InitService({
    commerce,
    commandCommit: g.mutations.commandCommit,
    registry: g.registry,
    conditionSystem: g.conditionSystem,
    effectEngine: g.effectEngine,
    mutations: g.mutations,
    statsService: g.statsService,
    eventBus: g.eventBus,
    devLog: g.devLog,
    storyService: g.storyService,
    triggerSystem: g.triggerSystem,
    storyEntryReactions,
    storyFollowUps,
    storyAvailabilityDeliveries,
    informationRevealAdapter,
    milestoneAdapter,
    affectorEngine: g.affectorEngine,
    visibilityEngine: g.visibilityEngine,
    getState: getRuleState,
    canRetireFromSpot:(source,initId)=>{
      const state=getRuleState(),spot=g.registry.spots.get(source.spotId);
      return !!spot&&state.activeInit===initId&&spot.areaId===state.currentAreaId
        &&g.spotFunctionalitySystem.actionsOf(spot,state,spotActionDisclosed(spot,state,condition=>g.conditionSystem.evaluateExpr(condition,state))).filter(row=>row.ready&&row.definition.kind==='retireInitRun'&&row.definition.id===source.functionalityId).length===1;
    },
    getVisibility: () => g.visibilityEngine.getVisibility(getRuleState()),
    setState: next => {
      hooks.setState(next);
      // 状态整体更换（新游戏/进入世界线）时重建数值树并绑定新 state，
      // 否则 GameNumSystem.state 仍指向旧对象，区表写入/清理会落错对象
      g.gameNumSystem.buildAll(next);
    },
    resetVisibility: () => { g.visibilityEngine.reset(); },
    clearLocalVisibility: () => {
      g.visibilityEngine.clearLocal();
    },
    refreshVisibility: hooks.refreshVisibility,
    recheckStudentBlocks: hooks.recheckStudentBlocks,
    noteTransition: () => g.mutations.commandCommit.markProgressChanged(),
    hasSettledProgress: () => !g.storyService.hasUnrecordedRetryGate && typeof g.mutations.commandCommit.readSaveRevision() === 'number',
    assertUnpublishedOwner: hooks.assertUnpublishedOwner,
    stop: () => g.stop(),
    createDefaultState: () => createDefaultPlayerState(),
    invalidateTimerLease: () => { g.sessionService.invalidateTimerLease(); },
    getAreaGraph: () => g.getAreaTravelGraph(),
  });
  g.setAreaMapCommandService(new AreaMapCommandService({
    registry: g.registry, getState: getRuleState, conditions: g.conditionSystem,
    query: g.areaMap, mutations: g.mutations, informationReveal: informationRevealAdapter,affector:g.affectorEngine,
    setObservedMapIds: mapIds => g.initService.setObservedAreaMapIds(mapIds),
  }));
  g.mutations.setInitScopedTargetGuard(spotId => {
    const spot = g.registry.spots.get(spotId);
    if (spot?.global) return true;
    const activeInit = getRuleState().activeInit;
    return Boolean(activeInit && g.registry.spotsOfInit(activeInit).includes(spotId));
  });

  return {storyEntryReactions,storyFollowUps};
}

type SessionResources = Pick<GameInstanceMutable,'affectorEngine' | 'chatFlowService' | 'colorSystem' | 'conditionSystem' | 'devLog' | 'effectEngine' | 'eventBus' | 'imageStore' | 'lootSystem' | 'mutations' | 'registry' | 'spotFunctionalitySystem' | 'valueSystem' | 'visibilityEngine'> & {tick:GameInstanceMutable['tick'];refreshVisibility:WiringHooks['refreshVisibility']};
function wireSessionAndEconomy(port:SessionResources,base:Foundation,presentation:Presentation){
  const { affectorEngine,chatFlowService,colorSystem,conditionSystem,devLog,effectEngine,eventBus,imageStore,lootSystem,mutations,registry,spotFunctionalitySystem,valueSystem,visibilityEngine }=port;
  const { getRuleState,commerce }=base;
  const { entityPresentation }=presentation;
  const sessionService = new SessionService({
    doTick: () => port.tick(),
    canStart: () => Boolean(getRuleState().activeInit),
    devLog: devLog,
  });
  const itemService = new ItemService({
    registry: registry,
    mutations: mutations,
    commit: mutations.commandCommit,
    conditionSystem: conditionSystem,
    effectEngine: effectEngine,
    lootSystem: lootSystem,
    getState: getRuleState,
  });
  mutations.setItemAcquisitionHandler((id, count) => itemService.prepareGrant(id, count), id => itemService.settlePickup(id));
  const enhancementService = new EnhancementService({
    atlasSelectionAllowed:(id,selection)=>atlasSelectionAllowed(registry,getRuleState(),affectorEngine,expr=>conditionSystem.evaluateExpr(expr,getRuleState()),'global-enh',id,selection),
    applyRewards: effects => itemService.applyRewards(effects),
    registry: registry,
    mutations: mutations,
    commit: mutations.commandCommit,
    conditionSystem: conditionSystem,
    effectEngine: effectEngine,
    devLog: devLog,
    getState: getRuleState,
    getVisibility: () => visibilityEngine.getVisibility(getRuleState()),
    refreshVisibility: port.refreshVisibility,
    recheckAllAffectors: () => affectorEngine.recheckAll(),
  });
  const charaProfileService = new CharaProfileService(registry, mutations, imageStore, getRuleState);
  const picService = new PicService(registry.pics, imageStore);
  const userThemeService = new UserThemeService(mutations, affectorEngine, picService, getRuleState);
  const shopService = new ShopService(registry, conditionSystem, valueSystem, mutations, spotFunctionalitySystem, getRuleState, commerce);
  // 演出类 op 请求事件 → 领域服务分派（替代 EffectEngine 反向 handler，docs-824/08 T7）
  new RuntimeEffectReactor(eventBus, colorSystem, entityPresentation, chatFlowService);

  return {sessionService,itemService,enhancementService,charaProfileService,picService,userThemeService,shopService};
}

function bindInitialStateAndObservations(resources:Pick<GameInstanceMutable,'affectorEngine' | 'colorEquipmentSystem' | 'colorSystem' | 'devLog' | 'eventBus' | 'gameNumSystem' | 'mutations' | 'passivePoolSystem' | 'statsService' | 'tagStatService' | 'triggerSystem' | 'visibilityEngine'>,hooks:Pick<WiringHooks,'getState'|'setState'>,reactions:Reactions) {
  const {affectorEngine,colorEquipmentSystem,colorSystem,devLog,eventBus,gameNumSystem,mutations,passivePoolSystem,statsService,tagStatService,triggerSystem,visibilityEngine}=resources;
  const { storyEntryReactions,storyFollowUps }=reactions;
  const initialState = createDefaultPlayerState();
  hooks.setState(initialState);
  mutations.setState(initialState);
  statsService.setState(initialState);
  affectorEngine.setState(initialState);
  triggerSystem.setState(initialState);

  // 在注册表加载后同步子系统
  mutations.commandCommit.onRejectedDraft(() => {
    const published = hooks.getState();
    tagStatService.setState(published);
    visibilityEngine.recomputeAll(published);
    passivePoolSystem.rebuildIndex();
    storyEntryReactions.reconcileGroupsAfterDiscard();
    storyFollowUps.reconcileAfterDiscard();
    gameNumSystem.buildAll(published);
  });

  eventBus.observe('frameSettled', event => devLog.recordTick(event.result), 'frame-summary');
  eventBus.observeAny((event) => {
    console.debug(`[Event] ${event.type}`, event);
    devLog.recordEvent(event, hooks.getState().totalFrames);
  });

  // 获得角色差分 / flag 变化后，自动重算色彩与色彩装备解锁（达成条件即入库存，闭环收集系统）
  new ColorUnlockReactor(eventBus, colorSystem, colorEquipmentSystem);
}
