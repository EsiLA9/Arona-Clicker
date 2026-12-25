import type { GameInstance } from './runtime-game-instance';
import { bindDevelopmentCommands } from './runtime-development-commands';

/**
 * Internal application composition: the Runtime owns rather than extends its current game.
 * Only the explicit read models and command ports reach the UI. Internal game services never
 * use this forwarding surface, and no prototype/private fields are transplanted between games.
 */
export abstract class RuntimeGameSurface {
  protected abstract get currentGame(): GameInstance;
  protected abstract get writableGame(): GameInstance;

  /** Internal composition checkpoint for nested UI commands, never returned by a UI port. */
  captureUiOwner(): () => void {
    const game = this.writableGame;
    const assertPermit = game.captureWritePermit();
    return () => {
      if (this.writableGame !== game) throw new Error('本次操作所属的游戏实例已更换。');
      assertPermit();
    };
  }

  /** Issued only by the opt-in development composition. Never attaches to the formal controller. */
  openDevelopmentCommands() {
    if ('hasPersistentSession' in this && this.hasPersistentSession === true) {
      throw new Error('正式存档会话不提供试玩写入；请从本地试玩入口打开。');
    }
    const game = this.writableGame;
    return bindDevelopmentCommands({
      assertOwner: this.captureUiOwner(),
      busy: () => game.mutations.commandCommit.isBusy,
      quarantined: () => game.mutations.commandCommit.isQuarantined,
      currentAreaContext: () => ({activeInit: game.state.activeInit}),
      hasCharacter: id => Boolean(game.state.roster?.[id]),
      spotLevel: id => game.state.spotLevels[id] ?? 0,
      catalog: () => {
        const registry = game.registry;
        return {
          loadedModNames: registry.loadedModNames,
          resourceDefinitions: registry.resourceDefinitions,
          characterVariants: registry.characterVariants,
          spots: registry.spots,
          resourceDefinitionOwnerOf: registry.resourceDefinitionOwnerOf.bind(registry),
          characterVariantOwnerOf: registry.characterVariantOwnerOf.bind(registry),
          spotOwnerOf: registry.spotOwnerOf.bind(registry),
        };
      },
      grantResource: (id,amount) => game.mutations.changeResource(id, amount, 'adjustment'),
      raiseSpotLevel: id => game.mutations.addSpotLevel(id, 1),
      grantCharacter: id => {
        const {duplicate, shards} = game.mutations.acquireCharacter(id, 'story');
        return {duplicate, shards};
      },
      training: game.variantTraining,
    });
  }

  get registry(): GameInstance['registry'] { return this.currentGame.registry; }
  get areaMap(): GameInstance['areaMap'] { return this.currentGame.areaMap; }
  get runtimeContentBrowser(): GameInstance['runtimeContentBrowser'] { return this.currentGame.runtimeContentBrowser; }
  get world(): GameInstance['world'] { return this.currentGame.world; }
  get valueSystem(): GameInstance['valueSystem'] { return this.currentGame.valueSystem; }
  get conditionSystem(): GameInstance['conditionSystem'] { return this.currentGame.conditionSystem; }
  get funcletExecutor(): GameInstance['funcletExecutor'] { return this.currentGame.funcletExecutor; }
  get effectEngine(): GameInstance['effectEngine'] { return this.currentGame.effectEngine; }
  get tickSystem(): GameInstance['tickSystem'] { return this.currentGame.tickSystem; }
  get lootSystem(): GameInstance['lootSystem'] { return this.currentGame.lootSystem; }
  get visibilityEngine(): GameInstance['visibilityEngine'] { return this.currentGame.visibilityEngine; }
  get characterSystem(): GameInstance['characterSystem'] { return this.currentGame.characterSystem; }
  get rosterSystem(): GameInstance['rosterSystem'] { return this.currentGame.rosterSystem; }
  get availabilityService(): GameInstance['availabilityService'] { return this.currentGame.availabilityService; }
  get colorSystem(): GameInstance['colorSystem'] { return this.currentGame.colorSystem; }
  get entityPresentation(): GameInstance['entityPresentation'] { return this.currentGame.entityPresentation; }
  get storyPresentation(): GameInstance['storyPresentation'] { return this.currentGame.storyPresentation; }
  get colorEquipmentSystem(): GameInstance['colorEquipmentSystem'] { return this.currentGame.colorEquipmentSystem; }
  get gearSystem(): GameInstance['gearSystem'] { return this.currentGame.gearSystem; }
  get gachaService(): GameInstance['gachaService'] { return this.currentGame.gachaService; }
  get tagStatService(): GameInstance['tagStatService'] { return this.currentGame.tagStatService; }
  get passivePoolSystem(): GameInstance['passivePoolSystem'] { return this.currentGame.passivePoolSystem; }
  get mutations(): GameInstance['mutations'] { return this.currentGame.mutations; }
  get affectorEngine(): GameInstance['affectorEngine'] { return this.currentGame.affectorEngine; }
  get devLog(): GameInstance['devLog'] { return this.currentGame.devLog; }
  get statsService(): GameInstance['statsService'] { return this.currentGame.statsService; }
  get spotFunctionalitySystem(): GameInstance['spotFunctionalitySystem'] { return this.currentGame.spotFunctionalitySystem; }
  get gameNumSystem(): GameInstance['gameNumSystem'] { return this.currentGame.gameNumSystem; }
  get triggerSystem(): GameInstance['triggerSystem'] { return this.currentGame.triggerSystem; }
  get storyService(): GameInstance['storyService'] { return this.currentGame.storyService; }
  get storyFollowUps(): GameInstance['storyFollowUps'] { return this.currentGame.storyFollowUps; }
  get spotService(): GameInstance['spotService'] { return this.currentGame.spotService; }
  get initService(): GameInstance['initService'] { return this.currentGame.initService; }
  get itemService(): GameInstance['itemService'] { return this.currentGame.itemService; }
  get enhancementService(): GameInstance['enhancementService'] { return this.currentGame.enhancementService; }
  get sessionService(): GameInstance['sessionService'] { return this.currentGame.sessionService; }
  get chatFlowService(): GameInstance['chatFlowService'] { return this.currentGame.chatFlowService; }
  get imageStore(): GameInstance['imageStore'] { return this.currentGame.imageStore; }
  get charaProfileService(): GameInstance['charaProfileService'] { return this.currentGame.charaProfileService; }
  get picService(): GameInstance['picService'] { return this.currentGame.picService; }
  get userThemeService(): GameInstance['userThemeService'] { return this.currentGame.userThemeService; }
  get shopService(): GameInstance['shopService'] { return this.currentGame.shopService; }
  get operationEntry(): GameInstance['operationEntry'] { return this.currentGame.operationEntry; }
  get mapRun(): GameInstance['mapRun'] { return this.currentGame.mapRun; }
  get variantTranslation(): GameInstance['variantTranslation'] { return this.currentGame.variantTranslation; }
  get variantTraining(): GameInstance['variantTraining'] { return this.currentGame.variantTraining; }
  get state(): GameInstance['state'] { return this.currentGame.state; }
  getEnhancementPurchaseQuote(id:string){return this.currentGame.getEnhancementPurchaseQuote(id);}
  getRecentCommerce(): ReturnType<GameInstance['getRecentCommerce']> { return this.currentGame.getRecentCommerce(); }
  get visibility(): GameInstance['visibility'] { return this.currentGame.visibility; }
  get running(): GameInstance['running'] { return this.currentGame.running; }
  get story(): GameInstance['story'] { return this.currentGame.story; }
  get spot(): GameInstance['spot'] { return this.currentGame.spot; }
  get inits(): GameInstance['inits'] { return this.currentGame.inits; }
  get items(): GameInstance['items'] { return this.currentGame.items; }
  get enhancements(): GameInstance['enhancements'] { return this.currentGame.enhancements; }
  get charaProfiles(): GameInstance['charaProfiles'] { return this.currentGame.charaProfiles; }
  get pics(): GameInstance['pics'] { return this.currentGame.pics; }

  getTagResidueSummary(...args: Parameters<GameInstance['getTagResidueSummary']>): ReturnType<GameInstance['getTagResidueSummary']> {
    return this.currentGame.getTagResidueSummary(...args);
  }
  clearTagResidueByMod(...args: Parameters<GameInstance['clearTagResidueByMod']>): ReturnType<GameInstance['clearTagResidueByMod']> {
    return this.writableGame.clearTagResidueByMod(...args);
  }
  enterVariantTraining(...args: Parameters<GameInstance['enterVariantTraining']>): ReturnType<GameInstance['enterVariantTraining']> {
    return this.writableGame.enterVariantTraining(...args);
  }
  startFieldTrip(...args: Parameters<GameInstance['startFieldTrip']>): ReturnType<GameInstance['startFieldTrip']> { return this.writableGame.startFieldTrip(...args); }
  aimFieldTrip(...args: Parameters<GameInstance['aimFieldTrip']>): ReturnType<GameInstance['aimFieldTrip']> { return this.writableGame.aimFieldTrip(...args); }
  swapFieldTrip(...args: Parameters<GameInstance['swapFieldTrip']>): ReturnType<GameInstance['swapFieldTrip']> { return this.writableGame.swapFieldTrip(...args); }
  advanceFieldTrip(...args: Parameters<GameInstance['advanceFieldTrip']>): ReturnType<GameInstance['advanceFieldTrip']> { return this.writableGame.advanceFieldTrip(...args); }
  abandonFieldTrip(...args: Parameters<GameInstance['abandonFieldTrip']>): ReturnType<GameInstance['abandonFieldTrip']> { return this.writableGame.abandonFieldTrip(...args); }
  startMap(...args: Parameters<GameInstance['startMap']>): ReturnType<GameInstance['startMap']> {
    return this.writableGame.startMap(...args);
  }
  restartMap(...args: Parameters<GameInstance['restartMap']>): ReturnType<GameInstance['restartMap']> {
    return this.writableGame.restartMap(...args);
  }
  abandonMap(...args: Parameters<GameInstance['abandonMap']>): ReturnType<GameInstance['abandonMap']> {
    return this.writableGame.abandonMap(...args);
  }
  moveMap(...args: Parameters<GameInstance['moveMap']>): ReturnType<GameInstance['moveMap']> {
    return this.writableGame.moveMap(...args);
  }
  completeMapEncounter(...args: Parameters<GameInstance['completeMapEncounter']>): ReturnType<GameInstance['completeMapEncounter']> {
    return this.writableGame.completeMapEncounter(...args);
  }
  purchaseMapShopOffer(...args: Parameters<GameInstance['purchaseMapShopOffer']>): ReturnType<GameInstance['purchaseMapShopOffer']> {
    return this.writableGame.purchaseMapShopOffer(...args);
  }
  leaveMapShop(...args: Parameters<GameInstance['leaveMapShop']>): ReturnType<GameInstance['leaveMapShop']> {
    return this.writableGame.leaveMapShop(...args);
  }
  swapMapPreparedAction(...args: Parameters<GameInstance['swapMapPreparedAction']>): ReturnType<GameInstance['swapMapPreparedAction']> {
    return this.writableGame.swapMapPreparedAction(...args);
  }
  issueMapPlayerCommand(...args: Parameters<GameInstance['issueMapPlayerCommand']>): ReturnType<GameInstance['issueMapPlayerCommand']> {
    return this.writableGame.issueMapPlayerCommand(...args);
  }
  setMapPreparedTarget(...args: Parameters<GameInstance['setMapPreparedTarget']>): ReturnType<GameInstance['setMapPreparedTarget']> {
    return this.writableGame.setMapPreparedTarget(...args);
  }
  setMapPreparedEnemyTarget(...args: Parameters<GameInstance['setMapPreparedEnemyTarget']>): ReturnType<GameInstance['setMapPreparedEnemyTarget']> {
    return this.writableGame.setMapPreparedEnemyTarget(...args);
  }
  setMapPreparedCardTarget(...args: Parameters<GameInstance['setMapPreparedCardTarget']>): ReturnType<GameInstance['setMapPreparedCardTarget']> {
    return this.writableGame.setMapPreparedCardTarget(...args);
  }
  setMapPreparedAdditionalTarget(...args: Parameters<GameInstance['setMapPreparedAdditionalTarget']>): ReturnType<GameInstance['setMapPreparedAdditionalTarget']> {
    return this.writableGame.setMapPreparedAdditionalTarget(...args);
  }
  clearMapActionOverride(...args: Parameters<GameInstance['clearMapActionOverride']>): ReturnType<GameInstance['clearMapActionOverride']> {
    return this.writableGame.clearMapActionOverride(...args);
  }
  setMapAbilityDraft(...args: Parameters<GameInstance['setMapAbilityDraft']>): ReturnType<GameInstance['setMapAbilityDraft']> {
    return this.writableGame.setMapAbilityDraft(...args);
  }
  setMapItemDraft(...args: Parameters<GameInstance['setMapItemDraft']>): ReturnType<GameInstance['setMapItemDraft']> {
    return this.writableGame.setMapItemDraft(...args);
  }
  setMapAbilityAdditionalTarget(...args: Parameters<GameInstance['setMapAbilityAdditionalTarget']>): ReturnType<GameInstance['setMapAbilityAdditionalTarget']> {
    return this.writableGame.setMapAbilityAdditionalTarget(...args);
  }
  setMapItemAdditionalTarget(...args: Parameters<GameInstance['setMapItemAdditionalTarget']>): ReturnType<GameInstance['setMapItemAdditionalTarget']> {
    return this.writableGame.setMapItemAdditionalTarget(...args);
  }
  previewMapEncounterSources(...args: Parameters<GameInstance['previewMapEncounterSources']>): ReturnType<GameInstance['previewMapEncounterSources']> {
    return this.writableGame.previewMapEncounterSources(...args);
  }
  commitMapEncounterRound(...args: Parameters<GameInstance['commitMapEncounterRound']>): ReturnType<GameInstance['commitMapEncounterRound']> {
    return this.writableGame.commitMapEncounterRound(...args);
  }
  getDevLogs(...args: Parameters<GameInstance['getDevLogs']>): ReturnType<GameInstance['getDevLogs']> {
    return this.currentGame.getDevLogs(...args);
  }
  clearDevLogs(...args: Parameters<GameInstance['clearDevLogs']>): ReturnType<GameInstance['clearDevLogs']> {
    return this.writableGame.clearDevLogs(...args);
  }
  startEngineWitness(...args: Parameters<GameInstance['startEngineWitness']>) {
    return this.writableGame.startEngineWitness(...args);
  }
  stopEngineWitness(...args: Parameters<GameInstance['stopEngineWitness']>): void { this.currentGame.stopEngineWitness(...args); }
  currentWitnessDeclaration(...args: Parameters<GameInstance['currentWitnessDeclaration']>) {
    return this.currentGame.currentWitnessDeclaration(...args);
  }
  listEngineWitness(...args: Parameters<GameInstance['listEngineWitness']>) { return this.currentGame.listEngineWitness(...args); }
  getEngineWitness(...args: Parameters<GameInstance['getEngineWitness']>) { return this.currentGame.getEngineWitness(...args); }
  expandEngineWitness(...args: Parameters<GameInstance['expandEngineWitness']>) { return this.currentGame.expandEngineWitness(...args); }
  pinEngineWitness(...args: Parameters<GameInstance['pinEngineWitness']>) { return this.currentGame.pinEngineWitness(...args); }

  getOperationObservations(...args: Parameters<GameInstance['getOperationObservations']>): ReturnType<GameInstance['getOperationObservations']> {
    return this.currentGame.getOperationObservations(...args);
  }
  getOperationObservation(...args: Parameters<GameInstance['getOperationObservation']>): ReturnType<GameInstance['getOperationObservation']> {
    return this.currentGame.getOperationObservation(...args);
  }
  recordOperationObservation(...args: Parameters<GameInstance['recordOperationObservation']>): ReturnType<GameInstance['recordOperationObservation']> {
    return this.writableGame.recordOperationObservation(...args);
  }
  getView(...args: Parameters<GameInstance['getView']>): ReturnType<GameInstance['getView']> {
    return this.currentGame.getView(...args);
  }
  getAchievementView(...args: Parameters<GameInstance['getAchievementView']>): ReturnType<GameInstance['getAchievementView']> {
    return this.currentGame.getAchievementView(...args);
  }
  getStoryView(...args: Parameters<GameInstance['getStoryView']>): ReturnType<GameInstance['getStoryView']> {
    return this.currentGame.getStoryView(...args);
  }
  setRuntimeAreaTopology(...args: Parameters<GameInstance['setRuntimeAreaTopology']>): ReturnType<GameInstance['setRuntimeAreaTopology']> {
    return this.writableGame.setRuntimeAreaTopology(...args);
  }
  clearRuntimeAreaTopology(...args: Parameters<GameInstance['clearRuntimeAreaTopology']>): ReturnType<GameInstance['clearRuntimeAreaTopology']> {
    return this.writableGame.clearRuntimeAreaTopology(...args);
  }
  availableAreaIds(...args: Parameters<GameInstance['availableAreaIds']>): ReturnType<GameInstance['availableAreaIds']> {
    return this.currentGame.availableAreaIds(...args);
  }
  reachableAreaIds(...args: Parameters<GameInstance['reachableAreaIds']>): ReturnType<GameInstance['reachableAreaIds']> {
    return this.currentGame.reachableAreaIds(...args);
  }
  getAreaTravelGraph(...args: Parameters<GameInstance['getAreaTravelGraph']>): ReturnType<GameInstance['getAreaTravelGraph']> {
    return this.currentGame.getAreaTravelGraph(...args);
  }
  /** Only the currently writable host game may accept more frames after yielding. */
  advance(count: number, options?: Parameters<GameInstance['advance']>[1]): ReturnType<GameInstance['advance']> {
    const game = this.writableGame;
    return game.advance(count, options, () => {
      try { return this.writableGame === game; }
      catch { return false; }
    });
  }
  queueTimedAffector(...args: Parameters<GameInstance['queueTimedAffector']>): ReturnType<GameInstance['queueTimedAffector']> {
    return this.writableGame.queueTimedAffector(...args);
  }
  tick(...args: Parameters<GameInstance['tick']>): ReturnType<GameInstance['tick']> {
    return this.writableGame.tick(...args);
  }
  start(...args: Parameters<GameInstance['start']>): ReturnType<GameInstance['start']> {
    return this.writableGame.start(...args);
  }
  acquireWorkspaceAuthoring(): () => void {
    return this.writableGame.acquireWorkspaceAuthoring();
  }
  pauseForAuthoring(...args: Parameters<GameInstance['pauseForAuthoring']>): ReturnType<GameInstance['pauseForAuthoring']> {
    return this.writableGame.pauseForAuthoring(...args);
  }
  resumeAfterAuthoring(...args: Parameters<GameInstance['resumeAfterAuthoring']>): ReturnType<GameInstance['resumeAfterAuthoring']> {
    return this.writableGame.resumeAfterAuthoring(...args);
  }
  stop(...args: Parameters<GameInstance['stop']>): ReturnType<GameInstance['stop']> {
    return this.writableGame.stop(...args);
  }
  travelToArea(...args: Parameters<GameInstance['travelToArea']>): ReturnType<GameInstance['travelToArea']> {
    return this.writableGame.travelToArea(...args);
  }
  getAreaTravelStatus(...args: Parameters<GameInstance['getAreaTravelStatus']>): ReturnType<GameInstance['getAreaTravelStatus']> {
    return this.currentGame.getAreaTravelStatus(...args);
  }
  setAreaMapCommandService(...args: Parameters<GameInstance['setAreaMapCommandService']>): ReturnType<GameInstance['setAreaMapCommandService']> {
    return this.writableGame.setAreaMapCommandService(...args);
  }
  openAreaMapFromArea(...args: Parameters<GameInstance['openAreaMapFromArea']>): ReturnType<GameInstance['openAreaMapFromArea']> {
    return this.writableGame.openAreaMapFromArea(...args);
  }
  openCollectedAreaMap(...args: Parameters<GameInstance['openCollectedAreaMap']>): ReturnType<GameInstance['openCollectedAreaMap']> {
    return this.writableGame.openCollectedAreaMap(...args);
  }
  openAreaMapFromNode(...args: Parameters<GameInstance['openAreaMapFromNode']>): ReturnType<GameInstance['openAreaMapFromNode']> {
    return this.writableGame.openAreaMapFromNode(...args);
  }
  observeAreaMapSession(...args: Parameters<GameInstance['observeAreaMapSession']>): ReturnType<GameInstance['observeAreaMapSession']> {
    return this.writableGame.observeAreaMapSession(...args);
  }
  closeAreaMapSession(...args: Parameters<GameInstance['closeAreaMapSession']>): ReturnType<GameInstance['closeAreaMapSession']> {
    return this.writableGame.closeAreaMapSession(...args);
  }
  getExtra(...args: Parameters<GameInstance['getExtra']>): ReturnType<GameInstance['getExtra']> {
    return this.currentGame.getExtra(...args);
  }
  setExtra(...args: Parameters<GameInstance['setExtra']>): ReturnType<GameInstance['setExtra']> {
    return this.writableGame.setExtra(...args);
  }
  setPerInitExtra(...args: Parameters<GameInstance['setPerInitExtra']>): ReturnType<GameInstance['setPerInitExtra']> {
    return this.writableGame.setPerInitExtra(...args);
  }
  mergeExtras(...args: Parameters<GameInstance['mergeExtras']>): ReturnType<GameInstance['mergeExtras']> {
    return this.writableGame.mergeExtras(...args);
  }
  save(): ReturnType<GameInstance['save']> { return this.currentGame.captureSaveData(); }
  load(...args: Parameters<GameInstance['load']>): ReturnType<GameInstance['load']> {
    return this.writableGame.load(...args);
  }
  reset(...args: Parameters<GameInstance['reset']>): ReturnType<GameInstance['reset']> {
    return this.writableGame.reset(...args);
  }
}
