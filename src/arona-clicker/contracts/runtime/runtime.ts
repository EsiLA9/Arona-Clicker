import type { FieldTripRun } from '../map/field-trip';
import type { StarConfirmation, StarQuote, StarSettlement } from '../character/star-settlement';
import type { SavedStamp, WorkingStamp } from '../../../data-services/datapack/author-save-contract';
import type { PackReleaseReport } from '../../../data-services/datapack/pack-release';
import type { StoryAuthoringPatch, StoryAuthoringResult, StoryAuthoringPreviewResult, StoryAuthoringPreviewTarget, StoryIdentityChange, StoryPackSource, StoryPackContent } from './story-authoring';
import type { AreaId, EntityThemeSlot, SpotId, ThemeOrderScope, VariantId } from '../../../engine/types/index';

import type { MapRunCardRef } from '../map/map-cards';
import type { InitSettlement, InitPurchaseDenial, InitQuote, InitConfirmation } from '../world/init-purchase';
import type { RunRetirementPreview, RunRetirementResult } from '../../services/world/init-service';
import type { ShopCheckoutResult, ShopConfirmation } from '../economy/shop-query';
import type { CommandLookup, CommandOutcome } from './command-outcome';

import type { TickResult } from '../../../engine/contracts/tick';
import type { SpotClickResult } from './results';
import type { EnhancementPurchaseResult, SendResult, SpotUnlockResult, SpotUpgradeResult, StoryAdvanceResult, StoryStartResult, UseItemResult } from './results';
import type { GachaConfirmation, GachaQuote, PullBatch } from '../economy/gacha-query';
import type { SaveData } from './save-data';
import type { StoryNodePresentationHost } from '../../services/story/story-node-presentation-host';
import type { ThemeRuntimeCommands } from '../presentation/theme-runtime-commands';
import type { DevLog } from '../../../engine/core/dev-log';

import type { StoryDef } from '../../../data-services/contracts/story';
import type { ConditionGroup } from '../../../engine/types/expression';
import type { AreaMapEdgeDef, AreaMapNodeDef } from '../../../data-services/contracts/area-map';
import type { WorldInformationDef } from '../../../data-services/contracts/world-reveal';
import type { StoryRunFlags } from '../../../engine/contracts/story-run-flags';

import type { AreaMapOpenResult } from '../world/area-map-query';

import type { VariantTrainingPort } from '../character/variant-training';

import type { DatapackIdentity, DatapackSelectionSlot, EditingMode, PackConfigurationDraft, PackDependencyStatus, PackSourceKind, RuntimeApplyPlan, StoredPack } from '../../../data-services/datapack/pack-manager';

import type { UserThemeService } from '../../services/presentation/user-theme-service';

import type { RuntimeAreaTopologyDraft, RuntimeDefinitionEditorCommands, RuntimeModStateSnapshot, RuntimePaymentOptionDraft, RuntimeSpotFunctionalityDraft, RuntimeSpotLevelUpgradeDraft, RuntimeSpotRevealTriggerDraft, RuntimeWorldApplyResult, RuntimeWorldDraft, RuntimeWorldStateSnapshot } from './runtime-content';
import type { DefMetadata } from '../../../data-services/contracts/common';
import type { EnhancementAttachment } from '../../../data-services/contracts/enhancement';

import type { Datapack } from '../../../data-services/contracts/datapack';
import type { ConfigurationPersistenceState, MetadataWriteResult } from '../../../data-services/datapack/package-library';

import type { SpotActionOutcome } from './results';
import type { OperationViewQuery } from '../operation/operation-view';

import type { MapRun, MapRunEncounterCommitCommand, MapRunEncounterDraftToken, MapRunEncounterSourcePreview, MapRunEncounterSourceTarget, MapRunShopDraftToken } from '../map/map-run';

import type { PackManifestColor } from '../../../data-services/datapack/manifest';
import type { ThemeContentEditorService } from '../../services/presentation/theme-content-editor-service';

export interface PackCatalogEntry {
  readonly id: string;
  readonly packRecordId?: string;
  readonly modName: string;
  readonly name: string;
  readonly version: string;
  readonly editingMode?: EditingMode;
  readonly sourcePackRecordId?: string;
  readonly sourceDigest?: string;
  readonly contentDigest?: string;
  readonly author?: string;
  readonly color?: PackManifestColor;
  readonly icon?: string;
  readonly iconUrl?: string;
  readonly contentCounts?: Readonly<Record<string,number>>;
  readonly dependencies: readonly string[];
  readonly sourceKind: PackSourceKind;
  readonly sourcePath?: string;
  readonly importedAt: number;
  readonly enabled: boolean;
  readonly capabilities?: {
    readonly required: boolean;
    readonly removable: boolean;
    readonly reorderable: boolean;
    readonly enableable: boolean;
  };
}

/** 包库记录的只读内容面；编辑器通过记录身份读取，不依赖全局临时 Mod。 */
export interface PackCatalogRecord {
  readonly packRecordId: string;
  readonly editingMode: EditingMode;
  readonly sourcePackRecordId?: string;
  readonly manifest: {
    readonly modName: string;
    readonly name: string;
    readonly version: string;
    readonly author?: string;
    readonly color?: PackManifestColor;
    readonly dependencies: readonly string[];
  };
  readonly datapack: Datapack;
}

  export interface PackCatalogDependencyHint {
  readonly packId: string;
  readonly dependency: string;
  readonly status: PackDependencyStatus;
  }

  export interface PackCatalogPane {
    readonly paneKey: string;
    readonly modName: string;
    readonly version: string;
    readonly fixed?: PackCatalogEntry;
    readonly editing?: PackCatalogEntry;
    readonly selectedSlot: DatapackSelectionSlot;
    readonly runtimePackRecordId?: string;
  }

export interface PackOrganizationStatus {
  readonly stage: 'waiting' | 'restoring' | 'registering' | 'validating' | 'loading' | 'ready' | 'failed';
  readonly loadedCount: number;
}

export interface RunningPackSource {
  readonly packRecordId: string;
  readonly modName: string;
  readonly name: string;
  readonly version: string;
  readonly temporary: boolean;
  readonly dependencies: readonly string[];
  readonly stories: readonly { readonly id: string; readonly label: string }[];
  readonly entries: readonly { readonly id: string; readonly label: string; readonly type: 'active' | 'passive' }[];
}

export interface PackWorkState {
  readonly recordId: string;
  readonly name: string;
  readonly editing: boolean;
  readonly workingRevision?: number;
  readonly workingStamp?: WorkingStamp;
  readonly hasUnsavedInput: boolean;
  readonly saveStatus?: 'saved' | 'pending' | 'failed' | 'conflict' | 'checking';
  readonly savedRevision?: number;
  readonly savedStamp?: SavedStamp;
  readonly baselineRevision?: number;
  readonly pendingInputCount: number;
  readonly savedPendingInputCount: number;
  readonly running?: { readonly name: string; readonly modName: string; readonly version: string; readonly editing: boolean };
  readonly runningRevision?: number;
  readonly restart?: PackRestartTarget;
  readonly lastSuccessfulRevision?: number;
}

export type PackRestartTarget =
  | { readonly kind: 'session-only' }
  | { readonly kind: 'missing' }
  | { readonly kind: 'unavailable'; readonly message: string }
  | { readonly kind: 'committed'; readonly adoptionId: string; readonly saveRevision: number;
      readonly included: boolean; readonly authorRevision?: number };

export interface AuthorReleaseInput {
  readonly savedRevision: number;
  readonly savedStamp: SavedStamp;
}

/** Read-only actual composition; never a promise that historical bytes remain in the catalog. */
export interface PackCombinationItem {
  readonly recordId: string | null;
  readonly name: string;
  readonly modName: string;
  readonly version: string;
  readonly temporary?: boolean;
  readonly adoptedRevision?: number;
  readonly match: 'match' | 'changed' | 'missing' | 'unverified';
}
export interface PackCombinationView {
  readonly kind: 'formal' | 'temporary';
  readonly adoptionId?: string;
  readonly items: readonly PackCombinationItem[];
  /** Only a resolvable configuration of current record identities, never historical content. */
  readonly refill?: readonly string[];
}
export interface PackCombinations {
  readonly running: PackCombinationView;
  readonly lastSuccessful?: PackCombinationView;
}

export interface PackCatalogReadModel {
  getPackCombinations?(): PackCombinations;
  readPackWorkStates?(recordIds: readonly string[]): Promise<readonly PackWorkState[]>;
  getPackOrganizationStatus?(): PackOrganizationStatus;
  onPackOrganizationChange?(listener: (status: PackOrganizationStatus) => void): () => void;
  getPackCatalog(): { entries: readonly PackCatalogEntry[]; dependencies: readonly PackCatalogDependencyHint[]; panes?: readonly PackCatalogPane[] };
  getPackRecord?(packRecordId: string): PackCatalogRecord | null;
  getStoryPackSources?(source: StoryPackSource, view?: 'prototype' | 'effective'): StoryPackContent;
  getRunningPackRevision?(): number;
  isPackInteractionBlocked?(): boolean;
  getRunningPackSources?(): readonly RunningPackSource[];
  getRunningPackId?(modName: string): string | undefined;
  getRunningStoryPackId?(modName: string): string | undefined;
  getEditingPackDraft?(packRecordId: string): RuntimeModDraft | null;
  getPackConfiguration?(): PackConfigurationDraft;
  getPackConfigurationPersistence?(): ConfigurationPersistenceState;
  subscribePackLibrary?(listener: () => void): () => void;
  getRuntimeMod?(): RuntimeModDraft | null;
  getRuntimeContentState?(): RuntimeModStateSnapshot;
  getRuntimeWorldState?(): RuntimeWorldStateSnapshot;
}

export interface PackValidationReport {
  readonly ok: boolean;
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
}

export interface PackApplyResult {
  readonly ok: boolean;
  readonly message: string;
  readonly validation: PackValidationReport;
  readonly plan?: RuntimeApplyPlan;
  readonly committed?: boolean;
  readonly pendingOperationId?: string;
  readonly observationWarning?: true;
  readonly persistence?: Promise<'persisted' | 'session-only' | 'superseded' | 'failed'>;
}

export interface WorkspaceSaveFailure {
  readonly failed: readonly { readonly recordId: string; readonly revision: number; readonly reason: string;
    readonly code: 'unconfirmed' | 'superseded' | 'conflict' | 'failed' }[];
}

export type WorkspaceApplyPhase = 'resolve-inputs' | 'save-working-files' | 'build-candidate' | 'validate-candidate'
  | 'protect-working-drafts' | 'install-candidate' | 'resume-current-test' | 'record-applied-version';

export type WorkspaceApplyResult = {
  ok: boolean; message: string; phase?: WorkspaceApplyPhase; recoverable?: boolean; committed?: boolean; pendingOperationId?: string;
  unchanged?: true; observationWarning?: true; authorHistoryWarning?: true;
  resumeIncompatible?: boolean; saveFailure?: WorkspaceSaveFailure;
  appliedRevisions?: Readonly<Record<string, number>>;
};

export interface RuntimeModDraft {
  /** 新建/修改内容必须明确归属的编辑态数据包记录。 */
  readonly targetPackRecordId?: string;
  readonly modName: string;
  readonly displayName: string;
  readonly version: string;
  readonly author: string;
  readonly description: string;
  readonly spots: readonly RuntimeSpotDraftSnapshot[];
  /** Runtime Editor 的 reload 型内容：仅保存临时 Mod 自有的草稿记录。 */
  readonly inits?: readonly RuntimeInitDraft[];
  readonly areas?: readonly RuntimeAreaDraft[];
  readonly areaMaps?: readonly RuntimeAreaMapDraft[];
  readonly enhancements?: readonly RuntimeEnhancementDraft[];
  /** Draft 中保留但当前 Runtime Preview 不物化的 Spot。 */
  readonly suspendedSpotIds?: readonly string[];
  readonly suspendedInitIds?: readonly string[];
  readonly suspendedAreaIds?: readonly string[];
  readonly suspendedAreaMapIds?: readonly string[];
  readonly suspendedEnhancementIds?: readonly string[];
}

export interface RuntimeResourceAmountDraft {
  readonly resourceId: string;
  readonly amount: number;
}

export interface RuntimeInitDraft {
  readonly idName: string;
  readonly name: string;
  readonly description: string;
  readonly defaultAreas: readonly string[];
  readonly startStoryId?: string;
  readonly purchaseCost?: readonly RuntimeResourceAmountDraft[];
  readonly worldTilt?: string;
  readonly worldTiltAlias?: string;
  readonly tags?: readonly string[];
  readonly revealTriggers?: readonly RuntimeSpotRevealTriggerDraft[];
}

export interface RuntimeAreaDraft {
  readonly navigationMapId?: string;
  readonly idName: string;
  readonly initId: string;
  readonly name: string;
  readonly description: string;
  readonly defaultSpots: readonly string[];
  readonly adjacentAreaIds?: readonly string[];
  readonly topology?: readonly RuntimeAreaTopologyDraft[];
  readonly tags?: readonly string[];
  readonly reveal?: WorldInformationDef;
  readonly enterCondition?: ConditionGroup;
  readonly onVisitReveal?: readonly ('existence' | 'name' | 'utility' | 'condition')[];
}

export interface RuntimeAreaMapDraft {
  readonly idName: string;
  readonly name: string;
  readonly description?: string;
  readonly reveal?: WorldInformationDef;
  readonly openCondition?: ConditionGroup;
  readonly collection?: 'onOpen' | 'explicit';
  readonly nodes: readonly AreaMapNodeDef[];
  readonly edges: readonly AreaMapEdgeDef[];
}

export interface RuntimeEnhancementDraft {
  readonly idName: string;
  readonly name: string;
  readonly description: string;
  readonly autoApply?: boolean;
  readonly maxStacks?: number;
  readonly irreversible?: boolean;
  readonly attachment?: EnhancementAttachment;
  readonly price?: readonly RuntimeResourceAmountDraft[];
  readonly tags?: readonly string[];
  readonly revealTriggers?: readonly RuntimeSpotRevealTriggerDraft[];
}

/** 运行时侧可编辑 Spot 快照：键与 `ContentAuthoringPolicy` 的输入键对齐（round-trip 投影）。 */
export interface RuntimeSpotDraftSnapshot {
  readonly idName: string;
  readonly metadata?: DefMetadata;
  readonly areaId: string;
  readonly name: string;
  readonly description: string;
  readonly purchaseOptions: readonly RuntimePaymentOptionDraft[];
  readonly maxLevel?: number;
  readonly conditionText?: string;
  readonly global?: boolean;
  readonly functionalities?: readonly RuntimeSpotFunctionalityDraft[];
  readonly levelUpgrades?: readonly RuntimeSpotLevelUpgradeDraft[];
  readonly revealTriggers?: readonly RuntimeSpotRevealTriggerDraft[];
  /** 层级标签以 `a/b` 路径形式传出。 */
  readonly tags?: readonly string[];
  readonly gachaPools?: readonly string[];
  /** 不能由编辑器 round-trip 的功能 id：仅用于展示诊断并阻止静默覆盖。 */
  readonly unsupportedFunctionalityIds?: readonly string[];
  /** 不能由编辑器无损 round-trip 的支付方案路径；存在时阻止静默覆盖。 */
  readonly unsupportedPaymentOptionPaths?: readonly string[];
}

export interface RuntimeModApplyResult {
  readonly ok: boolean;
  readonly message: string;
}

  export interface PackCatalogCommands {
  setPackEnabled(id: string, enabled: boolean): void;
  reorderPacks(ids: readonly string[]): void;
  applyEnabledPacks(): void;
  /** 从包库移除数据包（仅允许非内置、未启用包；不触发 reload）。 */
    removePack?(id: string, options?: { readonly editorDirty?: boolean }): void;
    removePackFromDirectory?(id: string, options?: { readonly editorDirty?: boolean }): Promise<void>;
  createEditingPack?(sourcePackRecordId: string, versionId?: string): { ok: boolean; packRecordId?: string; message: string };
  createAuthorEditingPack?(sourcePackRecordId: string, versionId?: string): Promise<{ ok: boolean; packRecordId?: string; message: string }>;
  convertEditingPackToNormal?(sourcePackRecordId: string): { ok: boolean; packRecordId?: string; message: string };
  savePackWorkForRelease?(recordId: string, working: WorkingStamp): Promise<AuthorReleaseInput>;
  convertAuthorPackToNormal?(sourcePackRecordId: string, input?: AuthorReleaseInput): Promise<{ ok: boolean; packRecordId?: string; message: string; report?: PackReleaseReport }>;
  exportAuthorArchive?(recordId: string, format: 'editing' | 'runtime', input?: AuthorReleaseInput): Promise<{ bytes: Uint8Array; filename: string; savedRevision?: number; report?: PackReleaseReport }>;
  updateEditingPackMetadata?(packRecordId: string, metadata: { readonly displayName: string; readonly author: string }): Promise<MetadataWriteResult>;
  canOpenAuthorFilePack?(packRecordId: string): boolean;
  openEditingPack?(packRecordId: string): RuntimeModApplyResult;
  validatePackConfiguration?(draft: PackConfigurationDraft): PackValidationReport;
    applyPackConfiguration?(draft: PackConfigurationDraft): PackApplyResult;
    setPackSelection?(paneKey: string, selectedSlot: DatapackSelectionSlot): void;
    applyPackSelection?(): PackApplyResult;
    createEmptyEditingPack?(identity: DatapackIdentity): { ok: boolean; packRecordId?: string; message: string };
    createEmptyAuthorEditingPack?(identity: DatapackIdentity): Promise<{ ok: boolean; packRecordId?: string; message: string }>;
    clonePackAsEditing?(sourcePackRecordId: string, targetIdentity?: DatapackIdentity): { ok: boolean; packRecordId?: string; message: string };
    exportPackRecord?(packRecordId: string, options?: { readonly versionId?: string }): { ok: boolean; pack?: StoredPack; message: string };
  applyRuntimeMod?(draft: RuntimeModDraft): RuntimeModApplyResult;
  /** Init / Area 的局部热 CRUD；不触发整包 reload。 */
  applyRuntimeWorldDraft?(draft: RuntimeWorldDraft): RuntimeWorldApplyResult;
  /** 设置临时 Mod 元信息；不触发数据包重载。 */
  setRuntimeModMetadata?(metadata: Pick<RuntimeModDraft, 'modName' | 'displayName' | 'version' | 'author' | 'description'> & { readonly targetPackRecordId?: string }): RuntimeModApplyResult;
  runtimeDefinitionEditor?: RuntimeDefinitionEditorCommands;
  /** 删除临时 Mod 中单个 Spot 后清理其 PlayerData，不移除整个临时 Mod。 */
  removeRuntimeSpotData?(spotId: string): RuntimeModApplyResult;
  removeRuntimeMod?(preservePlayerData?: boolean): RuntimeModApplyResult;
}

export type { GameReadModel } from './game-read-model';
export type { MapEncounterStatusView, MapEncounterQueryView, MapWorkspaceNodeView, MapWorkspaceEdgeConditionView, MapWorkspaceEdgeView, MapWorkspaceMapView, MapWorkspaceActivityView, MapWorkspaceShopOfferView, MapWorkspaceShopView, MapWorkspaceActionView, MapWorkspacePreparedActionView, MapWorkspacePreparedEnemyActionView, MapWorkspacePlayerCommandOptionView, MapWorkspaceCommitPreviewView, MapWorkspaceExecutionSequenceEntryView, MapWorkspaceActionSettlementView, MapWorkspaceEnemyActionSettlementView, MapWorkspaceRecentCommitView, MapRunEncounterWorkspaceView, MapRunActiveWorkspaceView, MapRunSuccessWorkspaceView, MapRunFailureWorkspaceView, MapRunWorkspaceView, MapRunQuery } from './map-run-query';

export type StoryDefinitionSaveResult = { ok: true; storyId: string; operation: 'create' | 'replace' } | { ok: false; message: string };
export type StoryDefinitionRestoreResult = { ok: true; storyId: string; operation: 'restore' | 'remove' } | { ok: false; message: string };

export interface GameCommands {
  /** EventRun commands; formal views use the separate OperationViewQuery. */
  readonly operation: Pick<import('../../services/operation/operation-entry-service').OperationEntryFacade,
    'start' | 'reviseIntervention' | 'clearIntervention' | 'commitBeat' | 'commitSceneActionBatch'
    | 'commitStagedSceneActionBatch' | 'clearSceneActionBatchDraft' | 'transitionRoute' | 'claimOutcomeReward'>;
  recordUiDiagnostic: DevLog['record'];
  dumpEnhancementDebug(): void;
  acquireWorkspaceAuthoring(): () => void;
  activateStoryPresentation: StoryNodePresentationHost['activate'];
  syncSelectedTheme: ThemeRuntimeCommands['syncSelectedTheme'];
  pushEphemeralTheme: ThemeRuntimeCommands['pushEphemeralTheme'];
  popEphemeralTheme: ThemeRuntimeCommands['popEphemeralTheme'];
  setUserThemePreview: ThemeRuntimeCommands['setUserThemePreview'];
  beginUserThemeEdit: UserThemeService['beginEdit'];
  discardUserThemeEdit: UserThemeService['discard'];
  applyUserTheme: UserThemeService['apply'];
  validateStoryAuthoring(patch: StoryAuthoringPatch, packRecordId?: string): StoryAuthoringResult;
  applyStoryAuthoring(patch: StoryAuthoringPatch, packRecordId?: string): StoryAuthoringResult;
  createStoryAuthoringPreview(patch: StoryAuthoringPatch, target: StoryAuthoringPreviewTarget, source?: StoryPackSource): StoryAuthoringPreviewResult;
  saveStoryAuthoringToPack?(packRecordId: string, patch: StoryAuthoringPatch): StoryAuthoringResult;
  renameStoryInPack?(packRecordId: string, change: StoryIdentityChange): StoryAuthoringResult;
  saveStoryDefinition(story: StoryDef, packRecordId?: string): StoryDefinitionSaveResult;
  /** Restore the loaded source definition, or remove a Story created only in the current Registry. */
  restoreStoryDefinition(storyId: string, packRecordId?: string): StoryDefinitionRestoreResult;
  readonly variantTraining: VariantTrainingPort;
  /** Validate the Spot and enter/resume the fixed three-battle translated scenario. */
  enterVariantTraining(spotId: string, functionalityId: string): MapRun;
  travelToArea(areaId: AreaId): import('./results').TravelOutcome;
  openAreaMapFromArea(areaId: string): AreaMapOpenResult;
  openCollectedAreaMap(index: number): AreaMapOpenResult;
  openAreaMapFromNode(mapId: string, nodeId: string): AreaMapOpenResult;
  observeAreaMapSession(mapIds: readonly string[]): void;
  closeAreaMapSession(): void;
  tick(): CommandOutcome<TickResult>;
  start(): void;
  stop(): void;
  reset(): void;
  clearDevLogs(): void;
  save(): SaveData;
  load(saveData: SaveData): void;
  startActiveStory(storyId: string, owner?: string | null, initialFlags?: StoryRunFlags): StoryStartResult;
  acceptAreaStoryDelivery(storyEntryId: string, areaId: AreaId): StoryStartResult;
  startCardStory(storyId: string, owner?: string | null, initialFlags?: StoryRunFlags): StoryStartResult;
  replayStory(storyId: string, owner?: string | null): StoryStartResult;
  startReplayEntry(replayId: string, storyEntryId: string): StoryStartResult;
  triggerPassiveStory(initId?: string, owner?: string | null): StoryStartResult;
  triggerAffectionPush(owner: string): StoryStartResult;
  triggerTailPush(owner: string, storyId: string): StoryStartResult;
  startFieldTrip(spotId:string,functionalityId:string,characterIds:readonly string[]):CommandOutcome<FieldTripRun>;
  aimFieldTrip(runId:string,revision:number,cardId:string,targetId:string):CommandOutcome<FieldTripRun>;
  swapFieldTrip(runId:string,revision:number,cardId:string,actionId:string):CommandOutcome<FieldTripRun>;
  advanceFieldTrip(runId:string,revision:number):CommandOutcome<FieldTripRun>;
  abandonFieldTrip(runId:string):CommandOutcome<null>;
  startMap(mapId: string): MapRun;
  restartMap(runId: string): MapRun;
  abandonMap(runId: string): void;
  moveMap(runId: string, targetNodeId: string, expectedStep:number): MapRun;
  completeMapEncounter(runId: string, expectedStep:number, draft:MapRunEncounterDraftToken): MapRun;
  purchaseMapShopOffer(runId: string, offerId: string, requestId: string, draft: MapRunShopDraftToken): MapRun;
  leaveMapShop(runId: string, draft: MapRunShopDraftToken): MapRun;
  swapMapPreparedAction(runId: string, characterId: string, actionId: string, draft: MapRunEncounterDraftToken): MapRun;
  issueMapPlayerCommand(runId: string, characterId: string, actionId: string, draft: MapRunEncounterDraftToken): MapRun;
  setMapPreparedTarget(runId: string, characterId: string, targetCharacterId: string | null, draft: MapRunEncounterDraftToken): MapRun;
  setMapPreparedEnemyTarget(runId: string, characterId: string, targetEnemyId: string | null, draft: MapRunEncounterDraftToken): MapRun;
  setMapPreparedCardTarget(runId: string, characterId: string, target: MapRunCardRef | null, draft: MapRunEncounterDraftToken): MapRun;
  setMapPreparedAdditionalTarget(runId: string, characterId: string, target: MapRunEncounterSourceTarget | null, draft: MapRunEncounterDraftToken): MapRun;
  clearMapActionOverride(runId: string, characterId: string, draft: MapRunEncounterDraftToken): MapRun;
  setMapAbilityDraft(runId: string, actionId: string | null, target: MapRunEncounterSourceTarget | null, draft: MapRunEncounterDraftToken): MapRun;
  setMapItemDraft(runId: string, itemId: string | null, target: MapRunEncounterSourceTarget | null, draft: MapRunEncounterDraftToken): MapRun;
  setMapAbilityAdditionalTarget(runId: string, target: MapRunEncounterSourceTarget | null, draft: MapRunEncounterDraftToken): MapRun;
  setMapItemAdditionalTarget(runId: string, target: MapRunEncounterSourceTarget | null, draft: MapRunEncounterDraftToken): MapRun;
  previewMapEncounterSources(runId: string): MapRunEncounterSourcePreview | null;
  commitMapEncounterRound(command: MapRunEncounterCommitCommand): CommandOutcome<MapRun>;
  advanceStory(choiceIndex?: number | string, owner?: string | null, token?: string): StoryAdvanceResult;
  clickSend(owner?: string | null, token?: string): SendResult;
  continueStory(owner: string | null, token: string): StoryAdvanceResult;
  activateStorySpace(owner: string | null, replayId?: string): void;
  submitStoryInput(owner: string | null, token: string, optionId?: string): StoryAdvanceResult;
  accelerateStoryPresentation(owner: string | null, token: string): boolean;
  continueReplayStory(replayId: string, token: string): StoryAdvanceResult;
  submitReplayStoryInput(replayId: string, token: string, optionId?: string): StoryAdvanceResult;
  accelerateReplayStoryPresentation(replayId: string, token: string): boolean;
  cancelReplayStory(replayId: string): void;
  useItem(itemId: string): UseItemResult;
  purchaseEnhancement(enhancementId: string): EnhancementPurchaseResult;
  removeEnhancement(enhancementId: string): boolean;
  collectSpotResource(spotId: SpotId, functionalityId: string): SpotClickResult;
  unlockSpot(spotId: SpotId, paymentOptionId?: string): SpotActionOutcome<SpotUnlockResult>;
  upgradeSpot(spotId: SpotId, paymentOptionId?: string): SpotActionOutcome<SpotUpgradeResult>;
  quoteInit(initId: string): InitQuote;
  purchaseInit(confirmation: InitConfirmation): CommandOutcome<InitSettlement, InitPurchaseDenial>;
  checkoutShop(confirmation: ShopConfirmation): ShopCheckoutResult;
  lookupCommand(operationId: string): CommandLookup;
  previewRetireInitRun(initId: string): RunRetirementPreview;
  confirmRetireInitRun(preview: RunRetirementPreview): Promise<RunRetirementResult>;
  pullGacha(confirmation: GachaConfirmation): CommandOutcome<PullBatch, { quote: GachaQuote }>;
  markChatRead(messageId: string): void;
  equipEquipment(variantId: VariantId, equipmentId: string): { ok: boolean; reason?: string };
  unequipEquipment(variantId: VariantId): boolean;
  equipGear(variantId: VariantId, slotIndex: number): { ok: boolean; reason?: string };
  feedGearExp(variantId: VariantId, slotIndex: number, itemId: string, count: number): { ok: boolean; reason?: string };
  upgradeGearTier(variantId: VariantId, slotIndex: number): { ok: boolean; reason?: string };
  addExp(variantId: VariantId, amount: number): { ok: boolean; newLevel: number; newExp: number };
  addAffectionExp(variantId: VariantId, amount: number): { ok: boolean; newLevel: number; newExp: number };
  quoteStar(variantId: VariantId): StarQuote;
  breakthroughStar(confirmation: StarConfirmation): CommandOutcome<StarSettlement, { quote: StarQuote }>;
  activateTheme(groupId: string | null): boolean;
  activateCustomTheme(customThemeId: string): boolean;
  setThemeLayerOrder(order: ThemeOrderScope[]): boolean;
  setEntityThemeSlot(entityKey: string, slot: EntityThemeSlot | null): boolean;
  setEntityPresentationSelection(entityKey: string, optionId: string | null): boolean;
  clearEntityPresentationSelection(entityKey: string): boolean;
  unlockInit(initId: string): void;
  startNewGame(initId: string): boolean;
  parkInit(): boolean;
  enterInit(initId: string): boolean | Promise<boolean>;
  applyRuntimeWorldDraft?(draft: RuntimeWorldDraft): RuntimeWorldApplyResult;
  applyRuntimeMod?(draft: RuntimeModDraft): RuntimeModApplyResult;
  setRuntimeModMetadata?(metadata: Pick<RuntimeModDraft, 'modName' | 'displayName' | 'version' | 'author' | 'description'> & { readonly targetPackRecordId?: string }): RuntimeModApplyResult;
  runtimeDefinitionEditor?: RuntimeDefinitionEditorCommands;
  /** 一般编辑态 ColorGroup / ThemeDesign 的 source-aware 编辑、Preview 与保存服务。 */
  themeContentEditor?: Pick<ThemeContentEditorService, 'beginEdit' | 'preview' | 'save' | 'cancel'>;
}
