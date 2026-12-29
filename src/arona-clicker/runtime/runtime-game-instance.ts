import {OperationObservationStore} from '../services/operation/operation-observation';
import type {OperationObservation,OperationObservationInput} from '../contracts/operation/operation-observation';
import { resolveTripCardSources } from '../content/gameplay-b/field-trip-sources';
import type { FieldTripRun,FieldTripSeat } from '../contracts/map/field-trip';
import { prepareCurrentRestoreDomains } from './prepare-current-restore';
import { createRuntimeVariantBindings } from './runtime-variant-binding';
import { readResourceAt } from '../state/resource-balances';
import type { OfflineActivation, OfflineSettlementReceipt } from '../contracts/runtime/offline-production';
import { captureAutomaticProductionRates, bindOfflineAccounts, compressOfflineProduction } from '../services/world/offline-production';
import { verifyTemporaryWallets } from './checkpoint-resource-wallets';
import { progressOwner } from '../state/progress-owner';
import { TICK_INTERVAL_MS } from '../../engine/contracts/tick';
import { openOfflineWindow, planOfflineWindow, sameOfflineBasis, type OfflinePolicy, type OfflineWindowPlan } from '../services/world/offline-window';
import { type StoryAuthoringPatch, type StoryAuthoringResult } from '../../data-services/authoring/story-authoring';
import type { StoryAuthoringPreviewResult, StoryAuthoringPreviewTarget, StoryPackContent } from '../contracts/runtime/story-authoring';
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
import { IsolatedStoryPreviewOwner } from '../services/story/isolated-story-preview';
import { StoryNodePresentationHost } from '../services/story/story-node-presentation-host';
import { SpotService } from '../services/world/spot-service';
import { InitService } from '../services/world/init-service';
import { ItemService } from '../services/economy/item-service';
import { EnhancementService } from '../services/progression/enhancement-service';
import { SessionService } from '../../engine/runtime/session-service';
import { ChatFlowService } from '../services/story/chat-flow-service';
import { buildGameView } from '../read-model/game-view-builder';
import {migrateInformationProgress,hasPermanentInformation} from '../state/information-progress';
import { areaInformationKnown } from '../services/world/area-travel-routes';
import { buildAchievementView } from '../read-model/achievement-view';
import type { AchievementViewItem } from '../read-model/achievement-view';
import type { MapRunQuery } from '../contracts/runtime/runtime';
import { MapRunService } from '../services/map/map-run-service';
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
import type { StoryDefinitionRestoreResult, StoryDefinitionSaveResult } from '../contracts/runtime/runtime';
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
import { validateAuthoredTimedTriggerGrants, validateOwnedAffectorContent } from './owned-affector-sources';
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
import { equalSessionBinding, type RestoreIntent, type RestorePlan, type RestoreResult } from './restore-plan';
import { captureRuntimeCheckpoint, materializeRuntimeProgress, type SavedStoryFacts } from './runtime-checkpoint-state';
import { captureStoryFacts, EMPTY_SESSION, EMPTY_TIMED_EFFECTS, readCheckpointStats,
  readCurrentWorldTiming, sealSession, type SessionBindingLookup } from './runtime-checkpoint-domains';
import { mergeTagOverrides, splitTagOverrides } from '../state/tag-residue';

type MapRestoreInstall = Readonly<{
  owner:MapRunService;resolver:MapContentResolver;fieldProof:ReturnType<MapRunService['prepareFieldTripRestore']>;
}>;
export type RuntimeCurrentRestorePlan = RestorePlan<SavedStoryFacts, MapRestoreInstall, unknown, TimedAffectorRestorePlan>;
export type RuntimeCurrentRestoreResult = RestoreResult<SavedStoryFacts, MapRestoreInstall, unknown, TimedAffectorRestorePlan>;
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
    currentMap:mapId=>this.areaMapCommandService?.isCurrentMap(mapId)??false,
    observedMapIds: () => this.initService.getObservedAreaMapIds(),
    temporaryInformation:()=>this.affectorEngine.getActiveInformationCapabilitySources(),
    providedFunctions:(mapId,nodeId)=>this.affectorEngine.getActiveProvidedFunctions({kind:'mapNode',mapId,nodeId}),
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
  #checkpointRules?: SessionBindingLookup;
  #issuedCurrentRestore?: RuntimeCurrentRestorePlan;
  #installedCurrentRestore = false;
  /** Only detached domain material may survive outside its live owner. */
  #currentSessionFacts = new Map<string, Pick<WorldCheckpoint, 'map' | 'operation'>>();
  /** Read-only MapRun query; its owner remains private to this GameInstance. */
  private _mapRunQuery!: MapRunQuery;
  get mapRun(): MapRunQuery { return this._mapRunQuery; }
  /** Unified, read-only Variant source resolution and Gameplay B translation preparation. */
  readonly variantTranslation!: VariantTranslationPort;
  private _variantTranslationService!: VariantTranslationService;

  // 运行时状态
  private _state!: PlayerState;
  #mapRunOwner!: MapRunService;
  #mapContentResolver!: MapContentResolver;
  private _tagResidue: TagOverrideResidue = { spotTagOverrides: {} };
  private readonly operationObservationStore = new OperationObservationStore();
  private runtimeAreaTopology: readonly RuntimeAreaTopologyConnection[] = [];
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
    try {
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
    const variants=createRuntimeVariantBindings({
      content:options.variantTranslationContentResolver,getState:()=>this._state,
      getVariant:id=>this.registry.characterVariants.get(id),
      authorize:work=>this.runAuthorized(work),
    });
    this.variantTranslation=variants.translationPort;
    this._variantTranslationService=variants.translation;
    this.eventBus.on('initEntered',()=>{
      this.engineWitness.stop();
      variants.translation.invalidatePreviews();
    });
    this.replaceMapRunOwner();
    this._mapRunQuery=Object.freeze<MapRunQuery>({
      getFieldTrip:runId=>this.#mapRunOwner.getFieldTrip(runId),
      getFieldTripParty:(mapId,variantId)=>this.getFieldTripParty(mapId,variantId),
      getHeldFieldTrip:()=>this.getHeldFieldTrip(),
    });
    this.initService.bindWorldSessions({
      preparePark: state => this.prepareParkedSessions(state),
      prepareResume: proposed => this.prepareResumedSessions(proposed),
      retireActive: () => {
        this.replaceMapRunOwner();

      },
      discard: progressId => {
        if (progressId) this.#currentSessionFacts.delete(progressId);
        else this.#currentSessionFacts.clear();
      },
    });
    this.runtimeContentBrowser = createRuntimeContentBrowser(this.registry, {
      triggerDefs: {
        getEntries: () => this.triggerSystem.getDefinitions(),
        getRevision: () => this.triggerSystem.getDefinitionsRevision(),
      },
    });
    } catch(error) {
      try { this.dispose(); } catch (releaseError) { console.warn('[GameInstance] 装配失败清理：',releaseError); }
      throw error;
    }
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

  private newMapRunOwner():{owner:MapRunService;resolver:MapContentResolver}{
    const resolver=createRegistryMapContentResolver(this.registry);
    return {owner:new MapRunService(resolver),resolver};
  }
  private replaceMapRunOwner():void{
    const previous=this.#mapRunOwner;
    const {owner,resolver}=this.newMapRunOwner();
    this.#mapContentResolver=resolver;
    this.#mapRunOwner=owner;
    previous?.dispose();
  }

  private getFieldTripParty(mapId?:string,requestedVariantId?:string):FieldTripSeat[] {
    const definition=(mapId ? this.#mapContentResolver.resolveFieldTrip(mapId):[...this.registry.maps.values()].find(row=>row.fieldTrip))?.fieldTrip;
    const state=this._state;
    const unlocked=new Set(this.characterSystem.getUnlocked(state).map(character=>character.id));
    const seen=new Set<string>(),party:FieldTripSeat[]=[];
    for(const variantId of requestedVariantId?[requestedVariantId]:Object.keys(state.roster??{}).sort()){
      const variant=this.rosterSystem.getVariant(variantId),progress=this.rosterSystem.getOwned(state,variantId);
      if(!variant||!progress||!unlocked.has(variant.proto)||seen.has(variant.proto))continue;
      const characterId=variant.proto;
      seen.add(characterId);
      const profile=this.charaProfileService.characterProfile(characterId);
      const portrait=profile.avatar??this.picService.urlOf(variant.avatar);
      const equipment=this.gearSystem.viewOf(state,variantId).filter(row=>row.equipped).map(row=>({id:row.gearId,name:row.gearName}));
      const learnedSkillIds=Object.entries(progress.skills??{}).filter(([,skill])=>skill.level>0).map(([id])=>id);
      const sources=definition?resolveTripCardSources(definition,{characterId,equippedGear:equipment,learnedSkillIds}):{};
      party.push({characterId,variantId,name:profile.name||variant.displayName||characterId,...(portrait?{portrait}:{}),level:progress.level,...sources});
    }
    return party;
  }


  private prepareFieldTripWrite<T>(kind:string,prepare:(owner:MapRunService,operationId:string)=>{result:T;preflight():boolean;install():void}):CommandOutcome<T>{
    const owner=this.#mapRunOwner;
    return this.mutations.commandCommit.execute<T>(kind,context=>{
      let write:ReturnType<typeof prepare>;
      try{write=prepare(owner,context.operationId);}
      catch(error){return rejected('denied',error instanceof Error?error.message:String(error));}
      context.stageOwner({preflight:()=>owner===this.#mapRunOwner&&write.preflight(),install:()=>write.install()});
      return ready(write.result);
    });
  }

  private getHeldFieldTrip():readonly {domain:'map'|'operation';key:string}[] {
    const facts=this.#currentSessionFacts.get(this._state.worldProgressId??'');
    return (['map','operation'] as const).flatMap(domain=>{
      const slot=facts?.[domain];
      return slot?.kind==='held'?[{domain,key:slot.material.binding.key}]:[];
    });
  }
  /** Confirmation ends only the current world's retired session, never its player facts. */
  endHeldFieldTrip():CommandOutcome<null>{
    const worldId=this._state.worldProgressId;
    const facts=this.#currentSessionFacts.get(worldId??'');
    return this.mutations.commandCommit.execute<null>('map.end-old-session',context=>{
      if(!worldId||!facts||!this.getHeldFieldTrip().length)return rejected('denied','没有等待处理的旧旅程。');
      context.stageOwner({
        preflight:()=>this._state.worldProgressId===worldId&&this.#currentSessionFacts.get(worldId)===facts,
        install:()=>this.#currentSessionFacts.set(worldId,{
          map:facts.map.kind==='held'?EMPTY_SESSION:facts.map,
          operation:facts.operation.kind==='held'?EMPTY_SESSION:facts.operation,
        })
      });
      return ready(null);
    });
  }

  startFieldTrip(spotId:string,functionalityId:string,characterIds:readonly string[],rearIds?:readonly string[]):CommandOutcome<FieldTripRun>{
    return this.prepareFieldTripWrite('map.depart',owner=>{
      const state=this._state;
      if(this.getHeldFieldTrip().length)throw new Error('旧旅程仍保留，请确认结束旧旅程后再出发。');
      if(!state.activeInit||this.storyService.isBlockingInteraction()) throw new Error('当前不能出发。');
      const spot=this.registry.spots.get(spotId);
      if(!spot||spot.areaId!==state.currentAreaId||!this.world.spotsOfArea(spot.areaId).includes(spotId)) throw new Error('请从当前设施出发。');
      const owned=(state.spotLevels[spotId]??0)>0;
      const met=(target:'existence'|'utility')=>{
        const reveal=(spot.revealTriggers??[]).filter(trigger=>trigger.reveal===target);
        return !reveal.length||target==='utility'&&hasPermanentInformation(this.registry,state,{entityKind:'spot',entityId:spot.id,target})||reveal.some(trigger=>!trigger.condition||this.conditionSystem.evaluateExpr(trigger.condition,state));
      };
      if(!owned&&(!met('existence')||!met('utility')))throw new Error('设施尚未解锁。');
      const entries=this.spotFunctionalitySystem.functionalitiesOf(spot,state).filter(fn=>fn.id===functionalityId&&fn.kind==='mapEntry'&&fn.mapId);
      const entry=entries.length===1?entries[0]:undefined;
      if(!entry?.mapId||entry.condition&&!this.conditionSystem.evaluateGroup(entry.condition,state))throw new Error('旅程入口不可用。');
      if(!Array.isArray(characterIds)||characterIds.length<1||characterIds.length>3||new Set(characterIds).size!==characterIds.length)throw new Error('请选择一至三位不同学生。');
      const candidates=this.getFieldTripParty(entry.mapId);
      const rear=rearIds??characterIds.slice(1);
      if(!Array.isArray(rear)||new Set(rear).size!==rear.length||rear.some(id=>!characterIds.includes(id)))throw new Error('后排学生必须来自本次队伍。');
      const party=characterIds.map(id=>{
        const member=candidates.find(candidate=>candidate.characterId===id);
        if(!member)throw new Error('队伍包含尚未拥有的学生。');
        return {...member,row:rear.includes(id)?'back' as const:'front' as const};
      });
      return owner.prepareFieldTripStart(entry.mapId,party);
    });
  }
  aimFieldTrip(runId:string,revision:number,cardId:string,targetId:string):CommandOutcome<FieldTripRun>{
    return this.prepareFieldTripWrite('map.aim',owner=>owner.prepareFieldTripAim(runId,revision,cardId,targetId));
  }
  moveFieldTripSeat(runId:string,revision:number,characterId:string,row:'front'|'back'):CommandOutcome<FieldTripRun>{
    return this.prepareFieldTripWrite('map.formation',owner=>owner.prepareFieldTripMove(runId,revision,characterId,row));
  }
  swapFieldTrip(runId:string,revision:number,cardId:string,actionId:string):CommandOutcome<FieldTripRun>{
    return this.prepareFieldTripWrite('map.swap',owner=>owner.prepareFieldTripSwap(runId,revision,cardId,actionId));
  }
  advanceFieldTrip(runId:string,revision:number,destination?:string):CommandOutcome<FieldTripRun>{
    const commit=this.mutations.commandCommit;
    const replay=this.#mapRunOwner.replayFieldTripAdvance(runId,revision,destination);
    if(replay){
      const record=commit.lookup(replay.operationId);
      return Object.freeze({status:'committed',replayed:true,...replay,notificationWarnings:record.state==='committed'?record.warnings:[]});
    }
    return this.prepareFieldTripWrite('map.advance',(owner,id)=>owner.prepareFieldTripAdvance(runId,revision,id,destination));
  }
  abandonFieldTrip(runId:string):CommandOutcome<null>{
    return this.prepareFieldTripWrite('map.leave',owner=>owner.prepareFieldTripAbandon(runId));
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
  getOperationObservations(options?: { readonly limit?: number }):readonly OperationObservation[]{return this.operationObservationStore.list(options?.limit);}
  getOperationObservation(captureId:string):OperationObservation|null{return this.operationObservationStore.get(captureId);}
  recordOperationObservation(input:OperationObservationInput):OperationObservation{return this.operationObservationStore.capture(input);}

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

  private readonly authoringPreviews = new IsolatedStoryPreviewOwner();

  previewStoryWithContent(patch: StoryAuthoringPatch, target: StoryAuthoringPreviewTarget, source?: StoryPackContent,
    onPrepared?: (entryId: string, storyId: string) => void, prepared?: PreparedContent): StoryAuthoringPreviewResult {
    return this.authoringPreviews.open({
      validatePatch: patch => this.validateStoryAuthoring(patch),
      snapshotAuthoring: () => ({ stories:[...this.registry.stories.values()], activeStories:[...this.registry.activeStories.values()],
        passiveStories:[...this.registry.passiveStories.values()], passivePools:[...this.registry.passivePools.values()] }),
      captureSaveData: () => this.captureSaveData(), boundContent: this.boundContent,
      createSandbox: () => new GameInstance(),
    }, patch, target, source, onPrepared, prepared);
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
    validateOwnedAffectorContent(this.registry);
    validateAuthoredTimedTriggerGrants(this.registry, plan.triggers);
    this.boundContent = content;
    for (const table of ['stories', 'activeStories', 'passiveStories', 'characters', 'characterVariants', 'npcs'] as const) {
      this.boundDefinitionRows.set(table, new Map<string, unknown>(this.registry[table].entries()));
    }
    this.sessionService.invalidateTimerLease();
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
      () => { if(this.sessionService)this.stop(); },
      () => this._variantTranslationService?.invalidatePreviews(),
      () => this.authoringPreviews.close(),
      () => this.storyService?.dispose(),
      () => this.#mapRunOwner?.dispose(),
      () => this.gameNumSystem?.dispose(),
      () => this.affectorEngine?.dispose(),
      () => this.triggerSystem?.dispose(),
      () => this.eventBus?.clear(),
      () => this.imageStore?.clear(),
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
  travelToArea(areaId: AreaId, source?:{mapId:string;nodeId:string;functionId:string}): TravelOutcome {
    if(source){const f=this.areaMap.getNodeView(source.mapId,source.nodeId)?.functionalities.find(f=>f.id===source.functionId);
      if(!f?.ready||f.action.kind!=='attemptAreaTravel'||f.action.areaId!==areaId)return rejected('denied','Locked',{success:false,areaId,error:'Locked'});
    }
    return this.initService.travelToArea(areaId);
  }

  getAreaTravelStatus(areaId: AreaId): TravelResult {
    return this.initService.getAreaTravelStatus(areaId);
  }

  setAreaMapCommandService(service: AreaMapCommandService): void { this.areaMapCommandService = service; }
  openAreaMapFromArea(areaId: string,resume=false): AreaMapOpenResult { return this.areaMapCommandService.openFromArea(areaId,resume); }
  investigateMapNode(mapId:string,nodeId:string,functionId:string){return this.areaMapCommandService.investigate(mapId,nodeId,functionId);}
  openAtlasMap(mapId:string,landing?:string,resume=false):boolean{return this.areaMapCommandService.openAtlasMap(mapId,landing,resume);}
  resumeAreaMap(mapId:string):boolean{return this.areaMapCommandService.resumeAreaMap(mapId);}
  openCollectedAreaMap(index: number): AreaMapOpenResult { return this.areaMapCommandService.openCollectedMap(index); }
  openAreaMapFromNode(mapId: string, nodeId: string, functionId:string, expectedMapId:string): AreaMapOpenResult { return this.areaMapCommandService.openFromNode(mapId, nodeId,functionId,expectedMapId); }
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
    const map=this.#mapRunOwner.createFieldTripSave();
    return {
      map:map?sealSession('map',map,lookup):previous?.map.kind==='held'?previous.map:EMPTY_SESSION,
      operation:previous?.operation.kind==='held'?previous.operation:EMPTY_SESSION,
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
    if (facts.map.kind === 'active' || facts.map.kind === 'terminal') {
      const binding = lookup('map', facts.map.binding.key);
      if (!binding || !equalSessionBinding(facts.map.binding, binding)) throw new Error('ParkedMapBindingChanged');
      map = this.prepareBoundMapSession(facts.map.data, facts.map.binding.key, proposed);
    }
    return () => {
      if (map) this.installBoundMapSession(map);
      // Once active, live owners are the only source of their progress. Only a held record remains detached.
      this.#currentSessionFacts.set(id, {
        map: facts.map.kind === 'held' ? facts.map : EMPTY_SESSION,
        operation: facts.operation.kind === 'held' ? facts.operation : EMPTY_SESSION,
      });
    };
  }

  private prepareBoundMapSession(data: unknown, key: string, proposed: PlayerState): MapRestoreInstall {
    const owner=this.newMapRunOwner();
    try{
      const fieldProof=owner.owner.prepareFieldTripRestore(data);
      const raw=data as import('../contracts/runtime/field-trip-checkpoint').FieldTripCheckpoint;
      if(raw.mapId!==key||raw.run.party.some(seat=>!this.rosterSystem.getOwned(proposed,seat.variantId)||
        this.registry.characterVariants.get(seat.variantId)?.proto!==seat.characterId))throw new Error('旅程队伍不再属于当前账号。');
      return {...owner,fieldProof};
    }catch(error){return rejectInput('map-restore','$.worlds.map',error instanceof Error?error.message:String(error));}
  }
  private installBoundMapSession(slot:MapRestoreInstall):void{
    if(!slot.fieldProof.preflight())throw new Error('MapRestoreInstallationRejected');
    slot.fieldProof.install();
    const previous=this.#mapRunOwner;
    this.#mapContentResolver=slot.resolver;
    this.#mapRunOwner=slot.owner;
    if(previous!==slot.owner)previous.dispose();
  }
  private currentBindingLookup(_basis:SaveBasis,read:SessionBindingLookup):SessionBindingLookup{return (domain,key)=>domain==='map'?read(domain,key):null;}

  /** Existing owner checks run against proposed facts. Only a fresh candidate can issue this plan. */
  prepareCurrentRestore(input: unknown, basis: SaveBasis, intent: RestoreIntent,
    bindingOf: SessionBindingLookup): RuntimeCurrentRestoreResult {
    if (!this.boundContent || this.disposed || this.running || this._state.activeInit || this.#installedCurrentRestore) {
      return { status: 'rejected', issue: { code: 'restore-target', path: '$', message: 'Restore requires a fresh, bound candidate.' } };
    }
    this.#issuedCurrentRestore = undefined;
    const lookup = this.currentBindingLookup(basis, bindingOf);
    const result = prepareCurrentRestoreDomains(input,basis,intent,lookup,{
      registry:this.registry,
      validateCursors:(cursor,facts)=>this.storyService.validateCursors(cursor,facts),
      prepareMap:(data,key,proposed)=>this.prepareBoundMapSession(data,key,proposed),
      prepareTimedRestore:(...args)=>this.affectorEngine.prepareTimedRestore(...args),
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
    const residue=migrateInformationProgress(this.registry,state);
    if(residue)this.devLog.record('保留无法确认归属或旧轮次的信息发现，共 '+residue+' 条',{source:'init',level:'warning'});
    // Older saves could contain a wrong-kind map in their local collection.
    // Never reinterpret it as a grant; preserve unknown maps for absent mods.
    for(const local of [state,...Object.values(state.initSnapshots??{})]){
      if(local.collectedAreaMapIds?.some(id=>this.registry.areaMaps.get(id)?.type==='atlas')){
        local.collectedAreaMapIds=local.collectedAreaMapIds.filter(id=>this.registry.areaMaps.get(id)?.type!=='atlas');
      }
    }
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
      this.initService.mountInitTriggers(next.selectedWorld.initId);
      this.storyService.restoreCursors(selected.story.storyCursors);
      this.affectorEngine.restoreTimedEffects(selected.effects);
    }
    this.sessionService.invalidateTimerLease();
    this.visibilityEngine.rebuild(state);
    this.initService.reconcileInformationRevealWatches(false);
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
    // The old flat SaveData cannot represent a held world slot. Require the
    // v5 WorldCheckpoint path or an explicit decision rather than losing it.
    if([...this.#currentSessionFacts.values()].some(facts=>facts.map.kind==='held'||facts.operation.kind==='held')){
      throw new Error('旧旅程尚未处理；请使用正式存档或先确认结束旧旅程。');
    }
    verifyTemporaryWallets(this._state, this.registry);
    return this.saveCodec({
      state: this._state,
      visibility: () => this.visibilityEngine.getVisibility(this._state),
      storyCursors: () => this.storyService.saveCursors(),
      ...(this._state.activeInit ? { timedEffects: () => this.affectorEngine.captureTimedEffects(this._state.totalFrames) } : {}),
      persistedStats: () => this.statsService.getPersistable(),
      activeModNames: this.registry.loadedModNames,
      retainedTagResidue: this._tagResidue,
      mapRun:()=>this.#mapRunOwner.createFieldTripSave(),
    });
  }

  /** 从存档数据恢复 */
  load(saveData: SaveData, _options?: { strictResume?: boolean }): void {
    if(saveData.operationRun||saveData.mapRun&&saveData.mapRun.format!=='map-run-v3')throw new Error('旧旅程无法继续；已保留原存档，请确认仅结束旧旅程后再导入。');
    // A detached owner checks IDs, hand and actual player ownership before the
    // live instance is touched. No partial load or reroll on a bad trip.
    const trip=saveData.mapRun?this.prepareBoundMapSession(saveData.mapRun,saveData.mapRun.mapId,saveData.playerState):undefined;
    restoreFromSave({
      beforeInstall: () => {
        this._variantTranslationService.invalidatePreviews();

        this.operationObservationStore.clear();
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
    if(trip)this.installBoundMapSession(trip);
  }

  /** 重置为默认状态 */
  reset(): void {
    this.#currentSessionFacts.clear();
    this.operationObservationStore.clear();
    this._variantTranslationService.invalidatePreviews();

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
