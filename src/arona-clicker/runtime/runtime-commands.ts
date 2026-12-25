import type { FieldTripRun } from '../contracts/map/field-trip';
import type { StoryAuthoringPatch, StoryAuthoringResult, StoryAuthoringPreviewResult, StoryAuthoringPreviewTarget, StoryIdentityChange, StoryPackSource } from '../contracts/runtime/story-authoring';
import type { GameCommands } from '../contracts/index';
import type { StoryDef } from '../../data-services/contracts/story';
import type { StoryDefinitionRestoreResult, StoryDefinitionSaveResult } from '../contracts/runtime/runtime';
import type { VariantTrainingPort } from '../contracts/character/variant-training';
import type { MapRunCardRef } from '../contracts/map/map-cards';
import type { UiMutationPort } from '../contracts/runtime/mutation';
import { rejected, type CommandCommitPort, type CommandOutcome } from '../contracts/runtime/command-outcome';
import type { AreaId } from '../../engine/types/index';
import type { TickResult } from '../../engine/contracts/tick';
import type { TravelOutcome } from '../contracts/runtime/results';
import type { AreaMapOpenResult } from '../contracts/world/area-map-query';
import type { SaveData } from '../contracts/runtime/save-data';
import type { RuntimeWorldApplyResult, RuntimeWorldDraft } from '../contracts/runtime/runtime-content';
import type { RuntimeDefinitionEditorCommands } from '../contracts/runtime/runtime-content';
import type { RuntimeModDraft, RuntimeModApplyResult } from '../contracts/runtime/runtime';
import type { PlayerState } from '../types/state';
import type { DevLogEntry } from '../../engine/core/dev-log';
import type { OperationObservation, OperationObservationInput } from '../contracts/operation/operation-observation';
import type {
  MapRun,
  MapRunEncounterCommitCommand,
  MapRunEncounterDraftToken,
  MapRunEncounterSourcePreview,
  MapRunEncounterSourceTarget,
  MapRunShopDraftToken,
} from '../contracts/map/map-run';

export interface GameCommandSource {
  readonly devLog:{record:GameCommands['recordUiDiagnostic']};
  readonly colorSystem:{
    syncSelectedThemeFromState:GameCommands['syncSelectedTheme'];
    pushEphemeralTheme:GameCommands['pushEphemeralTheme'];
    popEphemeralTheme:GameCommands['popEphemeralTheme'];
    setUserThemePreview:GameCommands['setUserThemePreview'];
  };
  readonly storyPresentation:{activate:GameCommands['activateStoryPresentation']};
  readonly userThemeService:{
    apply:GameCommands['applyUserTheme'];beginEdit:GameCommands['beginUserThemeEdit'];discard:GameCommands['discardUserThemeEdit'];
  };
  readonly operationEntry:GameCommands['operation'];
  acquireWorkspaceAuthoring():()=>void;
  /** Only on the concrete host; it binds a nested command to this owner, not the next. */
  captureUiOwner?(): () => void;
  captureWritePermit?(): () => void;
  assertCommandAvailable?(): void;
  validateStoryAuthoring(patch: StoryAuthoringPatch, packRecordId?: string): StoryAuthoringResult;
  applyStoryAuthoring(patch: StoryAuthoringPatch, packRecordId?: string): StoryAuthoringResult;
  createStoryAuthoringPreview(patch: StoryAuthoringPatch, target: StoryAuthoringPreviewTarget, source?: StoryPackSource): StoryAuthoringPreviewResult;
  saveStoryAuthoringToPack?(packRecordId: string, patch: StoryAuthoringPatch): StoryAuthoringResult;
  renameStoryInPack?(packRecordId: string, change: StoryIdentityChange): StoryAuthoringResult;
  saveStoryDefinition(story: StoryDef, packRecordId?: string): StoryDefinitionSaveResult;
  restoreStoryDefinition(storyId: string, packRecordId?: string): StoryDefinitionRestoreResult;
  readonly variantTraining: VariantTrainingPort;
  enterVariantTraining(spotId: string, functionalityId: string): MapRun;
  readonly state: Readonly<PlayerState>;
  getDevLogs(): readonly DevLogEntry[];
  recordOperationObservation(input: OperationObservationInput): OperationObservation;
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
  readonly themeContentEditor?:GameCommands['themeContentEditor'];
  travelToArea(areaId: AreaId): TravelOutcome;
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
  story:Pick<GameCommands,'startActiveStory'|'acceptAreaStoryDelivery'|'startCardStory'|'replayStory'|'startReplayEntry'
    |'triggerPassiveStory'|'triggerAffectionPush'|'triggerTailPush'|'advanceStory'|'clickSend'|'continueStory'
    |'submitStoryInput'|'accelerateStoryPresentation'|'continueReplayStory'|'submitReplayStoryInput'
    |'accelerateReplayStoryPresentation'|'cancelReplayStory'> & {activateOwner:GameCommands['activateStorySpace']};
  items:Pick<GameCommands,'useItem'>;
  enhancements:Pick<GameCommands,'purchaseEnhancement'|'removeEnhancement'|'dumpEnhancementDebug'>;
  spot:Pick<GameCommands,'unlockSpot'|'upgradeSpot'|'collectSpotResource'>;
  inits:Pick<GameCommands,'purchaseInit'|'previewRetireInitRun'|'confirmRetireInitRun'|'unlockInit'|'startNewGame'|'parkInit'|'enterInit'>
    & {quotePurchase:GameCommands['quoteInit']};
  gachaService:{pull:GameCommands['pullGacha']};
  shopService:{checkout:GameCommands['checkoutShop']};
  rosterSystem:Pick<GameCommands,'quoteStar'|'breakthroughStar'>;
  mutations: UiMutationPort & { readonly commandCommit: Pick<CommandCommitPort, 'lookup' | 'isBusy' | 'isQuarantined'> };
  applyRuntimeWorldDraft?(draft: RuntimeWorldDraft): RuntimeWorldApplyResult;
  setRuntimeModMetadata?(metadata: Pick<RuntimeModDraft, 'modName' | 'displayName' | 'version' | 'author' | 'description'>): RuntimeModApplyResult;
  runtimeDefinitionEditor?: RuntimeDefinitionEditorCommands;
}

/** 将 AronaClicker Runtime 的公开命令适配为 UI 能力接口。 */
export function createGameCommands(game: GameCommandSource): GameCommands {
  const snapshotSpotUpgradeState = (spotId: string) => ({
    spotLevel: game.state.spotLevels[spotId] ?? null,
    resources: {
      global: { ...(game.state.globalResources ?? {}) },
      currentInit: { ...game.state.resources },
    },
    inventory: { ...game.state.inventory },
  });

  const highestLogId = (entries: readonly DevLogEntry[]) => entries.reduce((maxId, entry) => Math.max(maxId, entry.id), 0);

  function hostAvailable(): boolean {
    try { game.assertCommandAvailable?.(); return true; }
    catch { return false; }
  }

  function captureNested() {
    game.assertCommandAvailable?.();
    return game.captureUiOwner?.() ?? game.captureWritePermit?.() ?? (() => game.assertCommandAvailable?.());
  }
  function guardNested<T extends object, K extends keyof T>(port: T, keys: readonly K[], assertOwner = captureNested()): Readonly<Pick<T, K>> {
    const bound = {} as Pick<T, K>;
    for (const key of keys) Object.defineProperty(bound, key, {
      enumerable: true,
      value: (...args: unknown[]) => {
        assertOwner();
        const commit = game.mutations.commandCommit;
        if (commit.isBusy) throw new Error('CommandBusy');
        if (commit.isQuarantined) throw new Error('CommandStateQuarantined');
        return Reflect.apply(port[key] as (...values: unknown[]) => unknown, port, args);
      },
    });
    return Object.freeze(bound);
  }
  const commands: GameCommands = {
    get operation() {
      return guardNested(game.operationEntry, ['start', 'reviseIntervention', 'clearIntervention', 'commitBeat', 'commitSceneActionBatch',
        'commitStagedSceneActionBatch', 'clearSceneActionBatchDraft', 'transitionRoute', 'claimOutcomeReward']);
    },
    recordUiDiagnostic: (...args) => game.devLog.record(...args),
    dumpEnhancementDebug: () => game.enhancements.dumpEnhancementDebug(),
    acquireWorkspaceAuthoring: () => game.acquireWorkspaceAuthoring(),
    activateStoryPresentation: owner => game.storyPresentation.activate(owner),
    syncSelectedTheme: (...args) => game.colorSystem.syncSelectedThemeFromState(...args),
    pushEphemeralTheme: (...args) => game.colorSystem.pushEphemeralTheme(...args),
    popEphemeralTheme: id => game.colorSystem.popEphemeralTheme(id),
    setUserThemePreview: draft => game.colorSystem.setUserThemePreview(draft),
    beginUserThemeEdit: palette => structuredClone(game.userThemeService.beginEdit(palette)),
    discardUserThemeEdit: id => game.userThemeService.discard(id),
    applyUserTheme: (id, draft) => structuredClone(game.userThemeService.apply(id, draft)),
    validateStoryAuthoring: (patch, packRecordId) => game.validateStoryAuthoring(patch, packRecordId),
    applyStoryAuthoring: (patch, packId) => game.applyStoryAuthoring(patch, packId),
    createStoryAuthoringPreview: (patch, target, source) => game.createStoryAuthoringPreview(patch, target, source),
    ...(game.saveStoryAuthoringToPack ? { saveStoryAuthoringToPack: (id: string, patch: StoryAuthoringPatch) => game.saveStoryAuthoringToPack!(id, patch) } : {}),
    ...(game.renameStoryInPack ? { renameStoryInPack: (id: string, change: StoryIdentityChange) => game.renameStoryInPack!(id, change) } : {}),
    saveStoryDefinition: (story, packId) => game.saveStoryDefinition(story, packId),
    restoreStoryDefinition: (storyId, packId) => game.restoreStoryDefinition(storyId, packId),
    get variantTraining() { return guardNested(game.variantTraining, ['getView', 'preview', 'start', 'commitRound', 'save', 'load']); },
    enterVariantTraining: (spotId, functionalityId) => game.enterVariantTraining(spotId, functionalityId),
    travelToArea: areaId => hostAvailable() ? game.travelToArea(areaId) : rejected('unavailable', 'GameWriteUnavailable'),
    openAreaMapFromArea: areaId => game.openAreaMapFromArea(areaId),
    openCollectedAreaMap: index => game.openCollectedAreaMap(index),
    openAreaMapFromNode: (mapId, nodeId) => game.openAreaMapFromNode(mapId, nodeId),
    observeAreaMapSession: mapIds => game.observeAreaMapSession(mapIds),
    closeAreaMapSession: () => game.closeAreaMapSession(),
    tick: () => game.tick(),
    start: () => game.start(),
    stop: () => game.stop(),
    reset: () => game.reset(),
    clearDevLogs: () => game.clearDevLogs(),
    save: () => game.save(),
    load: saveData => game.load(saveData),
    startActiveStory: (storyId, owner, initialFlags) => game.story.startActiveStory(storyId, owner, initialFlags),
    acceptAreaStoryDelivery: (storyEntryId, areaId) => game.story.acceptAreaStoryDelivery(storyEntryId, areaId),
    startCardStory: (storyId, owner, initialFlags) => game.story.startCardStory(storyId, owner, initialFlags),
    replayStory: (storyId, owner) => game.story.replayStory(storyId, owner),
    startReplayEntry: (replayId, entryId) => game.story.startReplayEntry(replayId, entryId),
    triggerPassiveStory: (initId, owner) => game.story.triggerPassiveStory(initId, owner),
    triggerAffectionPush: owner => game.story.triggerAffectionPush(owner),
    triggerTailPush: (owner, storyId) => game.story.triggerTailPush(owner, storyId),
    startFieldTrip:(...args)=>hostAvailable()? game.startFieldTrip(...args):rejected('unavailable','GameWriteUnavailable'),
    aimFieldTrip:(...args)=>hostAvailable()? game.aimFieldTrip(...args):rejected('unavailable','GameWriteUnavailable'),
    swapFieldTrip:(...args)=>hostAvailable()? game.swapFieldTrip(...args):rejected('unavailable','GameWriteUnavailable'),
    advanceFieldTrip:(...args)=>hostAvailable()? game.advanceFieldTrip(...args):rejected('unavailable','GameWriteUnavailable'),
    abandonFieldTrip:(...args)=>hostAvailable()? game.abandonFieldTrip(...args):rejected('unavailable','GameWriteUnavailable'),
    startMap: mapId => game.startMap(mapId),
    restartMap: runId => game.restartMap(runId),
    abandonMap: runId => game.abandonMap(runId),
    moveMap: (runId,targetNodeId,expectedStep) => game.moveMap(runId,targetNodeId,expectedStep),
    completeMapEncounter: (runId,expectedStep,draft) => game.completeMapEncounter(runId,expectedStep,draft),
    purchaseMapShopOffer: (runId, offerId, requestId, draft) =>
      game.purchaseMapShopOffer(runId, offerId, requestId, draft),
    leaveMapShop: (runId, draft) => game.leaveMapShop(runId, draft),
    swapMapPreparedAction: (runId, characterId, actionId, draft) =>
      game.swapMapPreparedAction(runId, characterId, actionId, draft),
    issueMapPlayerCommand: (runId, characterId, actionId, draft) =>
      game.issueMapPlayerCommand(runId, characterId, actionId, draft),
    setMapPreparedTarget: (runId, characterId, targetCharacterId, draft) =>
      game.setMapPreparedTarget(runId, characterId, targetCharacterId, draft),
    setMapPreparedEnemyTarget: (runId, characterId, targetEnemyId, draft) =>
      game.setMapPreparedEnemyTarget(runId, characterId, targetEnemyId, draft),
    setMapPreparedCardTarget: (runId, characterId, target, draft) =>
      game.setMapPreparedCardTarget(runId, characterId, target, draft),
    setMapPreparedAdditionalTarget: (runId, characterId, target, draft) =>
      game.setMapPreparedAdditionalTarget(runId, characterId, target, draft),
    clearMapActionOverride: (runId, characterId, draft) => game.clearMapActionOverride(runId, characterId, draft),
    setMapAbilityDraft: (runId, actionId, target, draft) => game.setMapAbilityDraft(runId, actionId, target, draft),
    setMapItemDraft: (runId, itemId, target, draft) => game.setMapItemDraft(runId, itemId, target, draft),
    setMapAbilityAdditionalTarget: (runId, target, draft) => game.setMapAbilityAdditionalTarget(runId, target, draft),
    setMapItemAdditionalTarget: (runId, target, draft) => game.setMapItemAdditionalTarget(runId, target, draft),
    previewMapEncounterSources: runId => game.previewMapEncounterSources(runId),
    commitMapEncounterRound: command => game.commitMapEncounterRound(command),
    advanceStory: (choiceIndex, owner, token) => game.story.advanceStory(choiceIndex, owner, token),
    clickSend: (owner, token) => game.story.clickSend(owner, token),
    continueStory: (owner, token) => game.story.continueStory(owner, token),
    activateStorySpace: (owner, replayId) => game.story.activateOwner(owner, replayId),
    submitStoryInput: (owner, token, optionId) => game.story.submitStoryInput(owner, token, optionId),
    accelerateStoryPresentation: (owner, token) => game.story.accelerateStoryPresentation(owner, token),
    continueReplayStory: (replayId, token) => game.story.continueReplayStory(replayId, token),
    submitReplayStoryInput: (replayId, token, optionId) => game.story.submitReplayStoryInput(replayId, token, optionId),
    accelerateReplayStoryPresentation: (replayId, token) => game.story.accelerateReplayStoryPresentation(replayId, token),
    cancelReplayStory: replayId => game.story.cancelReplayStory(replayId),
    useItem: itemId => game.items.useItem(itemId),
    purchaseEnhancement: enhancementId => game.enhancements.purchaseEnhancement(enhancementId),
    removeEnhancement: enhancementId => game.enhancements.removeEnhancement(enhancementId),
    unlockSpot: (spotId, paymentOptionId) => hostAvailable() ? game.spot.unlockSpot(spotId, paymentOptionId) : rejected('unavailable', 'HostUnavailable'),
    upgradeSpot: (spotId, paymentOptionId) => {
      if (!hostAvailable()) return rejected('unavailable', 'HostUnavailable');
      const stateBefore = game.state;
      const before = snapshotSpotUpgradeState(spotId);
      const beforeLogId = highestLogId(game.getDevLogs());
      const result = game.spot.upgradeSpot(spotId, paymentOptionId);
      const stateAfter = game.state;
      const after = snapshotSpotUpgradeState(spotId);
      const logsAfter = game.getDevLogs();
      const afterLogId = highestLogId(logsAfter);
      const entries = logsAfter.filter(entry => entry.id > beforeLogId);
      const expectedNewLogs = Math.max(0, afterLogId - beforeLogId);

      game.recordOperationObservation({
        operation: { kind: 'spot-upgrade', spotId, ...(paymentOptionId === undefined ? {} : { paymentOptionId }) },
        result: result.status === 'committed' ? result.result
          : result.status === 'rejected' && result.detail ? result.detail
            : { success: false, spotId, error: result.status === 'indeterminate' ? 'SettlementIndeterminate' : 'CommandRejected' },
        identity: {
          activeInit: stateBefore.activeInit ?? 'none',
          contentRevision: 'unknown',
          reason: 'runtime-content-revision-not-exposed',
        },
        frame: { before: stateBefore.totalFrames, after: stateAfter.totalFrames },
        before,
        after,
        logs: {
          association: 'captured-during-command',
          entries,
          omitted: Math.max(0, expectedNewLogs - entries.length),
        },
      });
      return result;
    },
    quoteInit: initId => game.inits.quotePurchase(initId),
    purchaseInit: confirmation => hostAvailable() ? game.inits.purchaseInit(confirmation) : rejected('unavailable', 'HostUnavailable'),
    collectSpotResource: (spotId, functionalityId) => hostAvailable()
      ? game.spot.collectSpotResource(spotId, functionalityId) : rejected('unavailable', 'HostUnavailable'),
    checkoutShop: confirmation => hostAvailable() ? game.shopService.checkout(confirmation) : rejected('unavailable', 'HostUnavailable'),
    lookupCommand: operationId => game.mutations.commandCommit.lookup(operationId),
    previewRetireInitRun: initId => hostAvailable() ? game.inits.previewRetireInitRun(initId) : { status: 'blocked', reason: 'pending-progress' },
    confirmRetireInitRun: async preview => hostAvailable() ? game.inits.confirmRetireInitRun(preview) : { status: 'rejected', reason: 'pending-progress' },
    pullGacha: confirmation => hostAvailable() ? game.gachaService.pull(confirmation) : rejected('unavailable', 'HostUnavailable'),
    markChatRead: messageId => game.mutations.markChatRead(messageId),
    equipEquipment: (variantId, equipmentId) => game.mutations.equipEquipment(variantId, equipmentId),
    unequipEquipment: variantId => game.mutations.unequipEquipment(variantId),
    equipGear: (variantId, slotIndex) => game.mutations.equipGear(variantId, slotIndex),
    feedGearExp: (variantId, slotIndex, itemId, count) => game.mutations.feedGearExp(variantId, slotIndex, itemId, count),
    upgradeGearTier: (variantId, slotIndex) => game.mutations.upgradeGearTier(variantId, slotIndex),
    addExp: (variantId, amount) => game.mutations.addExp(variantId, amount),
    addAffectionExp: (variantId, amount) => game.mutations.addAffectionExp(variantId, amount),
    quoteStar: variantId => game.rosterSystem.quoteStar(variantId),
    breakthroughStar: confirmation => hostAvailable() ? game.rosterSystem.breakthroughStar(confirmation) : rejected('unavailable', 'HostUnavailable'),
    activateTheme: groupId => game.mutations.activateTheme(groupId),
    activateCustomTheme: customThemeId => game.mutations.activateCustomTheme(customThemeId),
    setThemeLayerOrder: order => game.mutations.setThemeLayerOrder(order),
    setEntityThemeSlot: (entityKey, slot) => game.mutations.setEntityThemeSlot(entityKey, slot),
    setEntityPresentationSelection: (entityKey, optionId) => game.mutations.setEntityPresentationSelection(entityKey, optionId),
    clearEntityPresentationSelection: entityKey => game.mutations.clearEntityPresentationSelection(entityKey),
    unlockInit: initId => game.inits.unlockInit(initId),
    startNewGame: initId => game.inits.startNewGame(initId),
    parkInit: () => hostAvailable() && game.inits.parkInit(),
    enterInit: initId => hostAvailable() && game.inits.enterInit(initId),
    ...(game.applyRuntimeWorldDraft ? { applyRuntimeWorldDraft: draft => game.applyRuntimeWorldDraft!(draft) } : {}),
    ...(game.setRuntimeModMetadata ? { setRuntimeModMetadata: metadata => game.setRuntimeModMetadata!(metadata) } : {}),
    get runtimeDefinitionEditor() {
      const assertOwner = captureNested();
      const port = game.runtimeDefinitionEditor;
      return port && guardNested(port, ['createSpot', 'replaceSpot', 'deleteSpot', 'suspendSpot', 'resumeSpot'], assertOwner);
    },
    get themeContentEditor() {
      const assertOwner = captureNested();
      const port = game.themeContentEditor;
      return port && guardNested(port, ['beginEdit', 'preview', 'save', 'cancel'], assertOwner);
    },
  };
  const alreadyBound: ReadonlySet<keyof GameCommands> = new Set([
    'validateStoryAuthoring', 'lookupCommand', 'previewMapEncounterSources', 'quoteInit',
    'purchaseInit', 'checkoutShop', 'pullGacha', 'quoteStar', 'breakthroughStar',
    // These operate on presentation projections or diagnostics, not player progress.
    'recordUiDiagnostic', 'activateStoryPresentation', 'syncSelectedTheme', 'popEphemeralTheme',
  ]);
  for (const name of Object.keys(commands) as (keyof GameCommands)[]) {
    const property = Object.getOwnPropertyDescriptor(commands, name);
    if (alreadyBound.has(name) || typeof property?.value !== 'function') continue;
    const call = property.value as (...args: unknown[]) => unknown;
    Object.defineProperty(commands, name, {
      ...property,
      value: (...args: unknown[]) => {
        game.assertCommandAvailable?.();
        const guard = game.mutations.commandCommit;
        if (guard.isBusy) throw new Error('CommandBusy');
        if (guard.isQuarantined && name !== 'stop' && name !== 'load' && name !== 'reset') throw new Error('CommandStateQuarantined');
        return call(...args);
      },
    });
  }
  return Object.freeze(commands);
}
