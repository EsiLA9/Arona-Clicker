import type { FieldTripRun, FieldTripSeat } from '../../contracts/map/field-trip';
import type { FieldTripDef } from '../../../data-services/contracts/field-trip';
import { beginFieldTrip, chooseFieldTripTarget, chooseFieldTripCard, advanceFieldTrip, checkFieldTripSave } from './field-trip';
import type { FieldTripCheckpoint, FieldTripAccepted } from '../../contracts/runtime/field-trip-checkpoint';
import { assembleEncounterCommit } from './map-encounter-commit-assembly';
import { planNodeMove, successResultFor } from './map-run-progression';
import { planShopPurchase, planShopDeparture, checkShopToken } from './map-run-shop';
import { projectActiveMapEntry } from './projection/map-entry';
import type {
  MapRunSuccessResult,
  MapRunFailureResult,
  MapRunPartyMember,
  MapRun,
  MapRunEncounterDraftToken,
  MapRunEncounterCommitPreview,
  MapRunEncounterCommitCommand,
  MapRunEncounterSourceTarget,
  MapRunEncounterAbilityDraft,
  MapRunEncounterItemDraft,
  MapRunEncounterSnapshot,
  MapRunActionOverride,
  MapRunSaveSnapshot,
  MapRunRestoreResult,
  MapRunShopDraftToken,
} from '../../contracts/map/map-run';
import type { MapContentResolver } from '../../contracts/map/map-content-resolver';
import type { MapRunEntrySnapshot } from '../../contracts/map/map-entry';
import type { MapRunCardInstance, MapRunCardRef } from '../../contracts/map/map-cards';
import { catalogMapRunCards, parseMapRunCardRef, mapRunCardKey } from './map-card-catalog';
import { type GameplayBActionPreview, resolveGameplayBActionPreview } from './gameplay-b-action-preview-resolver';
import { copyMapEffectRandomState } from './gameplay-b-effect-rng';
import { mapEncounterChoiceKey } from './map-encounter-confirmation';
import {
  MapRunError,
  preparedMapRestore,
  type MapRunSlot,
  type PreparedMapRunEncounterCommitState,
  type ResolveCharacterIdForVariant,
  type MutableMapRun,
  type PreparedMapRunEncounterCommit,
  type ResolvedMap,
  type MapRunRestorePreparation,
  type PreparedMapRunRestore,
} from './map-run-model';
import {
  isPartySnapshot,
  projectPartySnapshot,
  initializeMapRunFacts,
  gameplayMapUsesMapRunStatus,
  copyMapRunFacts,
  isRecord,
  isNonEmptyId,
  validChoiceKey,
  rejectRestore,
} from './map-run-facts';
import {
  getMapDefinitionAtNode,
  openNodeContent,
  resolveNodeEncounter,
  advanceCompletedActivity,
  nextActivityRandomState,
  createEncounterSnapshot,
} from './map-run-node';
import {
  initialPartyHp,
  initialPartyAgility,
  initialResourceBalances,
  actorResourceKey,
} from './map-run-resources';
import {
  snapshotOf,
  freezeEnemyActionSettlements,
  inspectMapStep,
  recordMapStep,
} from './map-run-snapshot';
import { resolveEncounterCommitPlan } from './map-encounter-plan';
import {
  freezeCommitSettlements,
  actorlessSourceAction,
  validateSourceTarget,
  validateAdditionalSourceTarget,
} from './map-encounter-settlement';
import { restoreRunState } from './map-run-restore';

/** Owns at most one active MapRun and never writes Persistent PlayerState. */
export class MapRunService {
  private slot: MapRunSlot | null = null;
  private fieldTrip: {readonly definition:FieldTripDef;readonly resumeVersion:number;readonly run:FieldTripRun;readonly accepted?:FieldTripAccepted} | null = null;

  getFieldTrip(runId?:string):FieldTripRun|null {
    const trip=this.fieldTrip?.run;
    return trip && (runId===undefined || trip.runId===runId) ? structuredClone(trip) : null;
  }

  /** Make a detached write with one identity check. The caller installs it through CommandCommit. */
  prepareFieldTripStart(mapId:string, party:readonly FieldTripSeat[]) {
    if (this.closed || this.fieldTrip || this.slot?.run.status==='inProgress') throw new MapRunError(['已有旅程，请先返回或结束它。']);
    const map=this.resolver.resolveFieldTrip?.(mapId);
    if (!map?.fieldTrip || !Number.isSafeInteger(map.resumeVersion) || map.resumeVersion<1) throw new MapRunError(['旅程内容不可用。']);
    const seed=globalThis.crypto.getRandomValues(new Uint32Array(1))[0]!;
    const run=beginFieldTrip(map.fieldTrip,mapId,'map-run-'+globalThis.crypto.randomUUID(),party,seed);
    const slot=this.slot;
    return {result:structuredClone(run),preflight:()=>!this.closed&&!this.fieldTrip&&this.slot===slot,
      install:()=>{this.fieldTrip={definition:map.fieldTrip!,resumeVersion:map.resumeVersion,run};this.slot=null;this.terminalSlot=null;this.result=null;this.failureResult=null;this.restoreRecipient={};}};
  }

  prepareFieldTripChange(runId:string,change:(definition:FieldTripDef,run:FieldTripRun)=>FieldTripRun,accepted?:FieldTripAccepted) {
    const current=this.fieldTrip;
    if (this.closed||!current||current.run.runId!==runId) throw new MapRunError(['旅程已变化，请刷新。']);
    const run=change(current.definition,current.run);
    return {result:structuredClone(run),preflight:()=>!this.closed&&this.fieldTrip===current,
      install:()=>{this.fieldTrip={...current,run,accepted};}};
  }

  prepareFieldTripAim(runId:string,revision:number,cardId:string,targetId:string) {
    return this.prepareFieldTripChange(runId,(def,run)=>chooseFieldTripTarget(def,run,revision,cardId,targetId));
  }
  prepareFieldTripSwap(runId:string,revision:number,cardId:string,actionId:string) {
    return this.prepareFieldTripChange(runId,(def,run)=>chooseFieldTripCard(def,run,revision,cardId,actionId));
  }
  replayFieldTripAdvance(runId:string,revision:number) {
    const current=this.fieldTrip;
    return current?.run.runId===runId && current.accepted?.revision===revision
      ? {result:structuredClone(current.run),operationId:current.accepted.operationId} : null;
  }
  prepareFieldTripAdvance(runId:string,revision:number,operationId:string) {
    return this.prepareFieldTripChange(runId,(def,run)=>advanceFieldTrip(def,run,revision),{revision,operationId});
  }
  prepareFieldTripAbandon(runId:string) {
    const current=this.fieldTrip;
    if (this.closed||!current||current.run.runId!==runId) throw new MapRunError(['旅程已变化。']);
    return {result:null,preflight:()=>!this.closed&&this.fieldTrip===current,install:()=>{this.fieldTrip=null;this.restoreRecipient={};}};
  }
  createFieldTripSave():FieldTripCheckpoint|null {
    const current=this.fieldTrip;
    return current ? structuredClone({format:'map-run-v3',mapId:current.run.mapId,resumeVersion:current.resumeVersion,
      run:current.run,...(current.accepted?{accepted:current.accepted}:{})}) : null;
  }
  prepareFieldTripRestore(value:unknown) {
    if(this.closed||this.fieldTrip||this.slot||this.terminalSlot) throw new MapRunError(['旅程所有者并非空闲。']);
    if(!value||typeof value!=='object') throw new MapRunError(['旅程存档无效。']);
    const raw=value as FieldTripCheckpoint;
    const map=this.resolver.resolveFieldTrip?.(raw.mapId);
    if(raw.format!=='map-run-v3'||!map?.fieldTrip||raw.resumeVersion!==map.resumeVersion)
      throw new MapRunError(['旅程内容版本不匹配，不能继续旧旅程。']);
    const run=checkFieldTripSave(map.fieldTrip,raw.run);
    if(run.mapId!==map.id) throw new MapRunError(['旅程身份不匹配。']);
    const accepted=raw.accepted;
    if(accepted && (!Number.isSafeInteger(accepted.revision)||accepted.revision<0||accepted.revision+1!==run.revision||typeof accepted.operationId!=='string'||!accepted.operationId))
      throw new MapRunError(['旅程回执无效。']);
    const recipient=this.restoreRecipient;
    return {preflight:()=>!this.closed&&!this.fieldTrip&&!this.slot&&!this.terminalSlot&&recipient===this.restoreRecipient,
      install:()=>{this.fieldTrip={definition:map.fieldTrip!,resumeVersion:map.resumeVersion,run,accepted};this.restoreRecipient={};}};
  }
  private result: MapRunSuccessResult | null = null;
  private failureResult: MapRunFailureResult | null = null;
  private terminalSlot: MapRunSlot | null = null;
  private closed = false;
  private preparedEncounterCommits = new WeakMap<object, PreparedMapRunEncounterCommitState>();
  private restoreRecipient: object = {};

  constructor(
    private readonly resolver: MapContentResolver,
    private readonly resolveCharacterIdForVariant?: ResolveCharacterIdForVariant,
    private readonly onProgressWrite?: ()=>void,
  ) {}

  /** Retires this owner, not a game action. No checkpoint or progress callback is produced. */
  dispose(): void {
    if (this.closed) return;
    this.closed = true;
    this.restoreRecipient = {};
    this.slot = null;
    this.fieldTrip = null;
    this.terminalSlot = null;
    this.result = null;
    this.failureResult = null;
    this.preparedEncounterCommits = new WeakMap();
  }

  start(mapId: string, admittedParty: readonly MapRunPartyMember[]): MapRun {
    if (this.closed) throw new MapRunError(['MapRunOwnerDisposed']);
    if (this.fieldTrip || this.slot?.run.status === 'inProgress') {
      throw new MapRunError(['a MapRun is already in progress']);
    }
    const definition = this.resolver.resolve(mapId);
    if (!definition) throw new MapRunError([`unknown Map ID "${mapId}"`]);
    if (definition.executionContractId !== 'AG-1' && definition.executionContractId !== 'E1-GROUPED-1') {
      throw new MapRunError(['InvalidMapExecutionContract']);
    }
    if (!Number.isSafeInteger(definition.resumeVersion) || definition.resumeVersion < 1) {
      throw new MapRunError([`Map "${mapId}" has an invalid resumeVersion; a MapRun cannot be started`]);
    }
    if (!Number.isSafeInteger(definition.initialPlayerCost) || definition.initialPlayerCost < 0) {
      throw new MapRunError([`Map "${mapId}" has an invalid initialPlayerCost; a MapRun cannot be started`]);
    }
    if (!isPartySnapshot(admittedParty, definition.partyCharacterIds, this.resolveCharacterIdForVariant)) {
      throw new MapRunError([`Map "${mapId}" did not receive a complete admitted party snapshot`]);
    }

    const startNode = definition.nodes.find(node => node.id === definition.startNodeId);
    if (!startNode) throw new MapRunError([`Map "${mapId}" has no start Node "${definition.startNodeId}"`]);
    const startDefinition = getMapDefinitionAtNode(definition, startNode.id);
    if (!Number.isSafeInteger(startDefinition.initialPlayerCost) || startDefinition.initialPlayerCost < 0) {
      throw new MapRunError([`Map "${mapId}" has an invalid initialPlayerCost for start Node "${startNode.id}"`]);
    }

    const party = projectPartySnapshot(admittedParty);
    const partyHp = initialPartyHp(startDefinition, party);
    const partyAgility = initialPartyAgility(startDefinition, party);
    const resources = initialResourceBalances(startDefinition, party);
    const mapRunFacts = initializeMapRunFacts(definition);
    this.restoreRecipient = {};
    const runId = 'map-run-' + globalThis.crypto.randomUUID();
    const entered = openNodeContent(
      definition,
      startNode,
      party,
      resources.actorResources,
      resources.teamResources,
      partyHp,
      [],
      0,
      undefined,
      mapRunFacts,
    );
    const run: MutableMapRun = {
      runId,
      mapId,
      party,
      ...(partyAgility === undefined ? {} : { partyAgility }),
      partyHp,
      ...(mapRunFacts === undefined ? {} : { mapRunFacts }),
      ...(gameplayMapUsesMapRunStatus(definition) ? { mapRunStatuses: [] } : {}),
      lastEncounterCommit: null,
      step:0, lastAccepted:null,
      playerCost: startDefinition.initialPlayerCost,
      commitVersion: 0,
      actorResources: resources.actorResources,
      teamResources: resources.teamResources,
      status: 'inProgress',
      currentNodeId: startNode.id,
      visitedNodeIds: [startNode.id],
      completedEncounterNodeIds: [],
      completedActivityIds: [],
      activeActivity: entered.activeActivity,
      activeEncounter: entered.activeEncounter,
    };
    if (!run.activeEncounter && !run.activeActivity && definition.exitNodeIds.includes(startNode.id)) {
      run.status = 'success';
    }

    if (run.status === 'success') {
      this.failureResult = null;
      this.terminalSlot = null;
      return this.finishSuccess(definition, run);
    }
    this.result = null;
    this.failureResult = null;
    this.terminalSlot = null;
    this.slot = { definition, run };
    this.onProgressWrite?.();
    return snapshotOf(run);
  }

  /** Rebuilds the entire active MapRun from its Map start and admitted party snapshot. */
  restart(expectedRunId: string): MapRun {
    const previousSlot = this.slot;
    if (!previousSlot || previousSlot.run.runId !== expectedRunId || previousSlot.run.status !== 'inProgress') {
      throw new MapRunError(['the MapRun to restart is no longer active']);
    }
    const previousResult = this.result;
    const previousFailureResult = this.failureResult;
    const previousTerminalReplay = this.terminalSlot;
    this.slot = null;
    try {
      return this.start(previousSlot.run.mapId, previousSlot.run.party);
    } catch (error) {
      this.slot = previousSlot;
      this.result = previousResult;
      this.failureResult = previousFailureResult;
      this.terminalSlot = previousTerminalReplay;
      throw error;
    }
  }

  /** Discards the complete active MapRun; it has no PlayerState or Save result. */
  abandon(expectedRunId: string): void {
    const slot = this.slot;
    if (!slot || slot.run.runId !== expectedRunId || slot.run.status !== 'inProgress') {
      throw new MapRunError(['the MapRun to abandon is no longer active']);
    }
    this.restoreRecipient = {};
    this.slot = null;
    this.result = null;
    this.failureResult = null;
    this.terminalSlot = null;
    this.onProgressWrite?.();
  }

  getSnapshot(expectedRunId?: string): MapRun | null {
    const run = this.slot?.run;
    if (!run || (expectedRunId !== undefined && expectedRunId !== run.runId)) return null;
    return snapshotOf(run);
  }

  /** Returns an owner-bound, detached summary for the preparation workspace. */
  getEntrySnapshot(expectedRunId: string): MapRunEntrySnapshot | null {
    return projectActiveMapEntry(this.slot, expectedRunId);
  }

  /** Enumerates current domain cards, never visual copies or unselected command offers. */
  getCards(expectedRunId?: string): readonly MapRunCardInstance[] {
    const slot = this.slot;
    if (!slot || !slot.run.activeEncounter || (expectedRunId !== undefined && expectedRunId !== slot.run.runId)) return Object.freeze([]);
    return catalogMapRunCards(snapshotOf(slot.run), this.resolveActionPreview(slot));
  }

  /** A stale scene / round / removed command card is not a current domain object. */
  resolveCardReference(ref: MapRunCardRef): MapRunCardInstance | null {
    const parsed = parseMapRunCardRef(ref);
    if (!parsed) return null;
    const key = mapRunCardKey(parsed);
    return this.getCards(parsed.scope.runId).find(card => mapRunCardKey(card.ref) === key) ?? null;
  }

  /** Returns a detached success-only summary for the matching completed Run. */
  getResult(expectedRunId: string): MapRunSuccessResult | null {
    if (!this.result || this.result.runId !== expectedRunId) return null;
    return Object.freeze({ ...this.result });
  }

  /** Returns the runtime-only failure summary for the most recent failed Run. */
  getFailureResult(expectedRunId: string): MapRunFailureResult | null {
    if (!this.failureResult || this.failureResult.runId !== expectedRunId) return null;
    return Object.freeze({ ...this.failureResult });
  }

  /** Returns a detached Prepared Action / Target preview without mutating the Run. */
  previewActions(expectedRunId?: string): GameplayBActionPreview | null {
    const slot = this.slot;
    if (!slot || (expectedRunId !== undefined && expectedRunId !== slot.run.runId)
      || slot.run.activeEncounter === null) return null;
    return this.resolveActionPreview(slot);
  }

  /** Validates a hypothetical replacement without installing it or consuming randomness. */
  previewActionReplacement(runId: string, characterId: string, actionId: string, draft: MapRunEncounterDraftToken): GameplayBActionPreview {
    const slot = this.requireEncounterDraft(runId, draft);
    const encounter = slot.run.activeEncounter!;
    const current = this.resolveActionPreview(slot);
    const prepared = current.preparedActions.find(row => row.characterId === characterId);
    if (!prepared || prepared.preparedActionId === null) throw new MapRunError(['Replacement source is not an active Character']);
    if (actionId === prepared.preparedActionId) throw new MapRunError(['Replacement must choose a different prepared Action']);
    const inHand = prepared.handActionIds.includes(actionId);
    if (!inHand) {
      const option = current.playerCommandOptions.find(row => row.characterId === characterId && row.actionId === actionId);
      if (!option || !option.canPayPlayerCost || !option.canPayActionCosts) throw new MapRunError(['Replacement is not a payable PlayerCommand candidate']);
    }
    const overrides = encounter.overrides.filter(row => row.characterId !== characterId);
    if (actionId !== prepared.naturalActionId) overrides.push({ kind: inHand ? 'swap' : 'playerCommand', characterId, actionId });
    const order = new Map(slot.run.party.map((member, index) => [member.characterId, index]));
    overrides.sort((left, right) => order.get(left.characterId)! - order.get(right.characterId)!);
    return this.resolveActionPreview(slot, this.pruneRemovedCardTargets(slot, {
      ...encounter, overrides,
      targetSelections: encounter.targetSelections.filter(row => row.characterId !== characterId),
    }));
  }

  /** Reports full-round affordability from the same pure settlement plan as Commit. */
  previewEncounterCommit(expectedRunId?: string): MapRunEncounterCommitPreview | null {
    const slot = this.slot;
    const encounter = slot?.run.activeEncounter;
    if (!slot || !encounter || (expectedRunId !== undefined && expectedRunId !== slot.run.runId)) return null;
    const identity = {
      nodeId: encounter.nodeId,
      ...(encounter.activityId === undefined ? {} : { activityId: encounter.activityId }),
      round: encounter.round,
      draftVersion: encounter.draftVersion,
    };
    try {
      if (!Number.isSafeInteger(slot.run.commitVersion) || slot.run.commitVersion >= Number.MAX_SAFE_INTEGER) {
        throw new MapRunError(['the MapRun Commit version is exhausted']);
      }
      const plan = resolveEncounterCommitPlan(slot);
      return Object.freeze({
        ...identity,
        canCommit: true,
        playerCostRequired: plan.playerCostRequired,
        diagnostics: Object.freeze([]),
        settlements: freezeCommitSettlements(plan.settlements),
        enemyActions: freezeEnemyActionSettlements(plan.enemyActions),
        executionContractId:plan.executionContractId,
        ...(plan.schedulerFormatVersion === undefined ? {} : {
          schedulerFormatVersion: plan.schedulerFormatVersion,
          schedulerTerminal: plan.schedulerTerminal,
          executionSequence: plan.executionSequence,
          ...(plan.plannedMapRunFacts === undefined ? {} : { plannedMapRunFacts: copyMapRunFacts(plan.plannedMapRunFacts) }),
          plannedEffectRandomState: copyMapEffectRandomState(plan.plannedEffectRandomState),
        }),
        ...(plan.programReceiptVersion === undefined ? {} : {
          programReceiptVersion: plan.programReceiptVersion,
          effectScope: plan.effectScope,
          programVisitCount: plan.programVisits?.length ?? 0,
          programVisits: plan.programVisits,
          plannedLocals: plan.plannedLocals,
          effectTrace: plan.effectTrace,
        }),
        ...(plan.cardEffectModifierReceipts === undefined ? {} : { cardEffectModifierReceipts: plan.cardEffectModifierReceipts }),
        ...(plan.statusReceiptVersion === undefined ? {} : {
          statusReceiptVersion: plan.statusReceiptVersion,
          plannedStatuses: plan.plannedStatuses,
          statusTrace: plan.statusTrace,
          ...(plan.statusReceiptVersion !== 1 ? { statusRemoveTrace: plan.statusRemoveTrace } : {}),
          ...(plan.statusReceiptVersion >= 3 ? { statusConsumeTrace: plan.statusConsumeTrace } : {}),
          ...(plan.statusReceiptVersion >= 4 ? { statusCategoryRemoveTrace: plan.statusCategoryRemoveTrace } : {}),
        }),
        ...(plan.shieldReceiptVersion === undefined ? {} : {
          shieldReceiptVersion: plan.shieldReceiptVersion,
          shieldStart: plan.shieldStart,
          plannedShields: plan.plannedShields,
          shieldTrace: plan.shieldTrace,
        }),
        ...(plan.triggerReceiptVersion === undefined ? {} : {
          triggerReceiptVersion: plan.triggerReceiptVersion, triggerTrace: plan.triggerTrace,
      ...(plan.triggerReceiptVersion >= 2 ? { statusExpiryTriggerTrace: plan.statusExpiryTriggerTrace } : {}),
          ...(plan.triggerReceiptVersion === 4 ? { statusDamageTriggerTrace: plan.statusDamageTriggerTrace } : {}),
        }),
      });
    } catch (error) {
      const diagnostics = error instanceof MapRunError
        ? error.diagnostics
        : [error instanceof Error ? error.message : String(error)];
      return Object.freeze({
        ...identity,
        canCommit: false,
        playerCostRequired: null,
        diagnostics: Object.freeze([...diagnostics]),
        settlements: null,
        enemyActions: null,
      });
    }
  }

  /** Atomically settles a full fixed-party round, advances Hand/RNG, and records a retry receipt. */
  commitEncounterRound(command: MapRunEncounterCommitCommand): MapRun {
    const prepared = this.prepareEncounterRoundCommit(command);
    if (prepared.itemId !== null) {
      throw new MapRunError(['an Item Encounter Commit requires the GameInstance cross-owner coordinator']);
    }
    if (!this.canInstallPreparedEncounterCommit(prepared)) {
      throw new MapRunError(['the prepared Encounter Commit is stale']);
    }
    this.installPreparedEncounterCommit(prepared);
    return prepared.snapshot;
  }

  /** Builds a detached full-round plan without changing any MapRun-owned state. */
  prepareEncounterRoundCommit(command: MapRunEncounterCommitCommand, operationId: string = globalThis.crypto.randomUUID()): PreparedMapRunEncounterCommit {
    if (!isRecord(command)
      || Object.keys(command).length !== 6
      || Object.keys(command).some(key => !['runId','requestId','expectedStep','expectedCommitVersion','draft','choiceKey'].includes(key))
      || !isNonEmptyId(command.runId) || !isNonEmptyId(command.requestId) || !validChoiceKey(command.choiceKey)
      || !Number.isSafeInteger(command.expectedStep) || command.expectedStep < 0
      || !Number.isSafeInteger(command.expectedCommitVersion) || command.expectedCommitVersion < 0
      || !isRecord(command.draft) || Object.keys(command.draft).length !== (command.draft.activityId === undefined ? 3 : 4)
      || Object.keys(command.draft).some(key => !['nodeId', 'activityId', 'round', 'draftVersion'].includes(key))
      || !isNonEmptyId(command.draft.nodeId)
      || (command.draft.activityId !== undefined && !isNonEmptyId(command.draft.activityId))
      || !Number.isSafeInteger(command.draft.round) || command.draft.round < 1
      || !Number.isSafeInteger(command.draft.draftVersion) || command.draft.draftVersion < 0) {
      throw new MapRunError(['the Encounter Commit request is malformed']);
    }
    const slot = this.slot ?? this.terminalSlot;
    if (!slot) throw new MapRunError(['WrongRun'],'WrongRun');
    const input = ['encounter', command.draft.nodeId, command.draft.activityId ?? null, command.draft.round,
      command.draft.draftVersion, command.expectedCommitVersion, command.choiceKey] as const;
    if (inspectMapStep(slot.run,command.runId,command.expectedStep,input)) {
      return this.makePreparedEncounterCommit({
        snapshot:snapshotOf(slot.run,true),itemId:null,baseSlot:this.slot,nextSlot:this.slot,
        result:this.result,failureResult:this.failureResult,terminalSlot:this.terminalSlot,replayed:true,
      });
    }
    if (!Number.isSafeInteger(slot.run.commitVersion) || slot.run.commitVersion >= Number.MAX_SAFE_INTEGER) {
      throw new MapRunError(['the MapRun Commit version is exhausted']);
    }
    if (command.expectedCommitVersion !== slot.run.commitVersion) {
      throw new MapRunError(['the MapRun Commit version is stale']);
    }
    const currentSlot = this.requireEncounterDraft(command.runId, command.draft);
    const currentEncounter = currentSlot.run.activeEncounter!;
    if (command.choiceKey !== mapEncounterChoiceKey(currentEncounter)) throw new MapRunError(['the confirmed Encounter player choices are stale']);
    const plan = resolveEncounterCommitPlan(currentSlot);
    return this.makePreparedEncounterCommit(assembleEncounterCommit(currentSlot, plan, command, operationId, input, this.terminalSlot));
  }

  /** Pure installability preflight for a previously prepared Commit. */
  canInstallPreparedEncounterCommit(prepared: PreparedMapRunEncounterCommit): boolean {
    const state = this.preparedEncounterCommits.get(prepared as object);
    return !!state && !state.installed && this.slot === state.baseSlot && this.terminalSlot === state.baseTerminal;
  }

  /** Installs a precomputed MapRun state with no parsing, planning, events, or callbacks. */
  installPreparedEncounterCommit(prepared: PreparedMapRunEncounterCommit): void {
    const state = this.preparedEncounterCommits.get(prepared as object);
    if (!state || state.installed || !this.canInstallPreparedEncounterCommit(prepared)) throw new MapRunError(['the prepared Encounter Commit is stale']);
    if (state.replayed) {
      state.installed = true;
      return;
    }
    this.slot = state.nextSlot;
    this.result = state.result;
    this.failureResult = state.failureResult;
    this.terminalSlot = state.terminalSlot;
    state.installed = true;
    this.onProgressWrite?.();
  }

  private makePreparedEncounterCommit(input: Omit<PreparedMapRunEncounterCommitState, 'installed'|'baseTerminal'>): PreparedMapRunEncounterCommit {
    const token = Object.freeze({ snapshot: input.snapshot, replayed: input.replayed, itemId: input.itemId });
    this.preparedEncounterCommits.set(token, { ...input, baseTerminal:this.terminalSlot, installed: false });
    return token;
  }

  /** Replaces one character's natural Hand-first Prepared Action with a free Hand item. */
  swapPreparedAction(
    runId: string,
    characterId: string,
    actionId: string,
    expectedDraft: MapRunEncounterDraftToken,
  ): MapRun {
    return this.setActionOverride(runId, characterId, actionId, 'swap', expectedDraft);
  }

  /** Drafts a Hand-out Encounter candidate for exactly 1 PlayerCost at Commit. */
  issuePlayerCommand(
    runId: string,
    characterId: string,
    actionId: string,
    expectedDraft: MapRunEncounterDraftToken,
  ): MapRun {
    return this.setActionOverride(runId, characterId, actionId, 'playerCommand', expectedDraft);
  }

  /** Drafts or clears one explicitly exposed Ability and its Encounter-local target. */
  setAbilityDraft(
    runId: string,
    actionId: string | null,
    target: MapRunEncounterSourceTarget | null,
    expectedDraft: MapRunEncounterDraftToken,
  ): MapRun {
    const slot = this.requireEncounterDraft(runId, expectedDraft);
    const encounter = slot.run.activeEncounter!;
    let abilityDraft: MapRunEncounterAbilityDraft | null = null;
    if (actionId === null) {
      if (target !== null) throw new MapRunError(['a cleared Ability draft cannot retain a target']);
    } else {
      const node = slot.definition.nodes.find(candidate => candidate.id === encounter.nodeId);
      const exposed = resolveNodeEncounter(node, encounter.activityId)?.abilityActionIds ?? [];
      if (!exposed.includes(actionId)) throw new MapRunError([`Ability Action "${actionId}" is not exposed by this Encounter`]);
      const action = actorlessSourceAction(slot, actionId, 'Ability');
      if (target !== null) validateSourceTarget(target, action, slot, 'Ability');
      const current = encounter.abilityDraft ?? null;
      const additionalTarget = current?.actionId === actionId && target !== null ? current.additionalTarget : null;
      if (additionalTarget !== null && target !== null
        && target.kind === additionalTarget.kind
        && ((target.kind === 'partyCharacter' && additionalTarget.kind === 'partyCharacter' && target.characterId === additionalTarget.characterId)
          || (target.kind === 'enemy' && additionalTarget.kind === 'enemy' && target.enemyId === additionalTarget.enemyId))) {
      abilityDraft = { actionId, target: target === null ? null : { ...target }, additionalTarget: null };
      } else {
        abilityDraft = { actionId, target: target === null ? null : { ...target }, additionalTarget };
      }
    }
    const current = encounter.abilityDraft ?? null;
    if (JSON.stringify(current) === JSON.stringify(abilityDraft)) return snapshotOf(slot.run);
    const { abilityDraft: _oldAbilityDraft, ...withoutAbilityDraft } = encounter;
    const nextEncounter = this.withDraftVersion({
      ...withoutAbilityDraft,
      ...(abilityDraft === null ? {} : { abilityDraft }),
    });
    const nextRun = { ...slot.run, activeEncounter: nextEncounter };
    this.slot = { ...slot, run: nextRun };
    this.onProgressWrite?.();
    return snapshotOf(nextRun);
  }

  setAbilityAdditionalTarget(runId: string, target: MapRunEncounterSourceTarget | null,
    expectedDraft: MapRunEncounterDraftToken): MapRun {
    const slot = this.requireEncounterDraft(runId, expectedDraft);
    const encounter = slot.run.activeEncounter!;
    const current = encounter.abilityDraft;
    if (!current) throw new MapRunError(['an Ability must be selected before its additional target']);
    const action = actorlessSourceAction(slot, current.actionId, 'Ability');
    if (target !== null) validateAdditionalSourceTarget(target, action, current.target, slot, 'Ability');
    if (JSON.stringify(current.additionalTarget) === JSON.stringify(target)) return snapshotOf(slot.run);
    const nextEncounter = this.withDraftVersion({ ...encounter,
      abilityDraft: { ...current, additionalTarget: target === null ? null : { ...target } } });
    const nextRun = { ...slot.run, activeEncounter: nextEncounter };
    this.slot = { ...slot, run: nextRun };
    this.onProgressWrite?.();
    return snapshotOf(nextRun);
  }

  /** Drafts or clears one Encounter-mapped Item and its Encounter-local target. */
  setItemDraft(
    runId: string,
    itemId: string | null,
    target: MapRunEncounterSourceTarget | null,
    expectedDraft: MapRunEncounterDraftToken,
  ): MapRun {
    const slot = this.requireEncounterDraft(runId, expectedDraft);
    const encounter = slot.run.activeEncounter!;
    let itemDraft: MapRunEncounterItemDraft | null = null;
    if (itemId === null) {
      if (target !== null) throw new MapRunError(['a cleared Item draft cannot retain a target']);
    } else {
      const node = slot.definition.nodes.find(candidate => candidate.id === encounter.nodeId);
      const mappings = resolveNodeEncounter(node, encounter.activityId)?.itemActions ?? [];
      const mapping = mappings.find(candidate => candidate.itemId === itemId);
      if (!mapping) throw new MapRunError([`Item "${itemId}" is not mapped by this Encounter`]);
      const action = actorlessSourceAction(slot, mapping.actionId, 'Item');
      if (target !== null) validateSourceTarget(target, action, slot, 'Item');
      const current = encounter.itemDraft ?? null;
      const additionalTarget = current?.itemId === itemId && target !== null ? current.additionalTarget : null;
      const conflicts = target !== null && additionalTarget !== null && target.kind === additionalTarget.kind
        && ((target.kind === 'partyCharacter' && additionalTarget.kind === 'partyCharacter' && target.characterId === additionalTarget.characterId)
          || (target.kind === 'enemy' && additionalTarget.kind === 'enemy' && target.enemyId === additionalTarget.enemyId));
      itemDraft = { itemId, actionId: mapping.actionId, target: target === null ? null : { ...target },
        additionalTarget: conflicts ? null : additionalTarget };
    }
    const current = encounter.itemDraft ?? null;
    if (JSON.stringify(current) === JSON.stringify(itemDraft)) return snapshotOf(slot.run);
    const { itemDraft: _oldItemDraft, ...withoutItemDraft } = encounter;
    const nextEncounter = this.withDraftVersion({
      ...withoutItemDraft,
      ...(itemDraft === null ? {} : { itemDraft }),
    });
    const nextRun = { ...slot.run, activeEncounter: nextEncounter };
    this.slot = { ...slot, run: nextRun };
    this.onProgressWrite?.();
    return snapshotOf(nextRun);
  }

  setItemAdditionalTarget(runId: string, target: MapRunEncounterSourceTarget | null,
    expectedDraft: MapRunEncounterDraftToken): MapRun {
    const slot = this.requireEncounterDraft(runId, expectedDraft);
    const encounter = slot.run.activeEncounter!;
    const current = encounter.itemDraft;
    if (!current) throw new MapRunError(['an Item must be selected before its additional target']);
    const action = actorlessSourceAction(slot, current.actionId, 'Item');
    if (target !== null) validateAdditionalSourceTarget(target, action, current.target, slot, 'Item');
    if (JSON.stringify(current.additionalTarget) === JSON.stringify(target)) return snapshotOf(slot.run);
    const nextEncounter = this.withDraftVersion({ ...encounter,
      itemDraft: { ...current, additionalTarget: target === null ? null : { ...target } } });
    const nextRun = { ...slot.run, activeEncounter: nextEncounter };
    this.slot = { ...slot, run: nextRun };
    this.onProgressWrite?.();
    return snapshotOf(nextRun);
  }

  /** Sets or clears one target choice without changing costs, Hand, round, or RNG. */
  setPreparedTarget(
    runId: string,
    characterId: string,
    targetCharacterId: string | null,
    expectedDraft: MapRunEncounterDraftToken,
  ): MapRun {
    const slot = this.requireEncounterDraft(runId, expectedDraft);
    const encounter = slot.run.activeEncounter!;
    const preview = this.resolveActionPreview(slot);
    const prepared = preview.preparedActions.find(row => row.characterId === characterId);
    if (!prepared) throw new MapRunError([`Character "${characterId}" is not in the fixed party`]);
    if (targetCharacterId !== null && !prepared.legalTargetCharacterIds.includes(targetCharacterId)) {
      throw new MapRunError([`Target "${targetCharacterId}" is not legal for the Prepared Action of "${characterId}"`]);
    }

    const currentSelection = encounter.targetSelections.find(row => row.characterId === characterId);
    const needsStoredSelection = targetCharacterId !== null && prepared.targetKind === 'partyCharacter';
    const oldSecondaryCharacterId = currentSelection?.additionalTargetCharacterId;
    const oldSecondaryEnemyId = currentSelection?.additionalTargetEnemyId;
    const keepSecondaryCharacter = targetCharacterId !== null && oldSecondaryCharacterId !== undefined
      && oldSecondaryCharacterId !== targetCharacterId && prepared.additionalTargetKind === 'partyCharacter'
      && prepared.legalAdditionalTargetCharacterIds?.includes(oldSecondaryCharacterId);
    const keepSecondaryEnemy = targetCharacterId !== null && oldSecondaryEnemyId !== undefined
      && prepared.additionalTargetKind === 'enemy'
      && prepared.legalAdditionalTargetEnemyIds?.includes(oldSecondaryEnemyId);
    const nextTargetSelections = encounter.targetSelections.filter(row => row.characterId !== characterId);
    if (needsStoredSelection) nextTargetSelections.push({ characterId, targetCharacterId: targetCharacterId!,
      ...(keepSecondaryCharacter ? { additionalTargetCharacterId: oldSecondaryCharacterId } : {}),
      ...(keepSecondaryEnemy ? { additionalTargetEnemyId: oldSecondaryEnemyId } : {}) });
    nextTargetSelections.sort((left, right) =>
      slot.run.party.findIndex(member => member.characterId === left.characterId)
      - slot.run.party.findIndex(member => member.characterId === right.characterId),
    );

    const unchanged = currentSelection?.targetCharacterId === targetCharacterId
      || (currentSelection === undefined && !needsStoredSelection
        && (targetCharacterId === null || targetCharacterId === prepared.targetCharacterId));
    if (unchanged) return snapshotOf(slot.run);

    const nextEncounter = this.withDraftVersion({
      ...encounter,
      targetSelections: nextTargetSelections,
    });
    this.resolveActionPreview(slot, nextEncounter);
    const nextRun: MutableMapRun = { ...slot.run, activeEncounter: nextEncounter };
    this.slot = { ...slot, run: nextRun };
    this.onProgressWrite?.();
    return snapshotOf(nextRun);
  }

  /** Sets or clears an Enemy target without exposing a GameCommands/UI command yet. */
  setPreparedEnemyTarget(
    runId: string,
    characterId: string,
    targetEnemyId: string | null,
    expectedDraft: MapRunEncounterDraftToken,
  ): MapRun {
    const slot = this.requireEncounterDraft(runId, expectedDraft);
    const encounter = slot.run.activeEncounter!;
    const prepared = this.resolveActionPreview(slot).preparedActions.find(row => row.characterId === characterId);
    if (!prepared) throw new MapRunError([`Character "${characterId}" is not in the fixed party`]);
    const legalEnemyIds = prepared.legalTargetEnemyIds ?? [];
    if (prepared.targetKind !== 'enemy') throw new MapRunError([`Prepared Action for "${characterId}" does not target an Enemy`]);
    if (targetEnemyId !== null && !legalEnemyIds.includes(targetEnemyId)) {
      throw new MapRunError([`Enemy target "${targetEnemyId}" is not legal for the Prepared Action of "${characterId}"`]);
    }
    const currentSelection = encounter.targetSelections.find(row => row.characterId === characterId);
    const needsStoredSelection = targetEnemyId !== null;
    const oldSecondaryCharacterId = currentSelection?.additionalTargetCharacterId;
    const oldSecondaryEnemyId = currentSelection?.additionalTargetEnemyId;
    const keepSecondaryCharacter = targetEnemyId !== null && oldSecondaryCharacterId !== undefined
      && prepared.additionalTargetKind === 'partyCharacter'
      && prepared.legalAdditionalTargetCharacterIds?.includes(oldSecondaryCharacterId);
    const keepSecondaryEnemy = targetEnemyId !== null && oldSecondaryEnemyId !== undefined
      && oldSecondaryEnemyId !== targetEnemyId && prepared.additionalTargetKind === 'enemy'
      && prepared.legalAdditionalTargetEnemyIds?.includes(oldSecondaryEnemyId);
    const nextTargetSelections = encounter.targetSelections.filter(row => row.characterId !== characterId);
    if (needsStoredSelection) nextTargetSelections.push({ characterId, targetEnemyId: targetEnemyId!,
      ...(keepSecondaryCharacter ? { additionalTargetCharacterId: oldSecondaryCharacterId } : {}),
      ...(keepSecondaryEnemy ? { additionalTargetEnemyId: oldSecondaryEnemyId } : {}) });
    nextTargetSelections.sort((left, right) =>
      slot.run.party.findIndex(member => member.characterId === left.characterId)
      - slot.run.party.findIndex(member => member.characterId === right.characterId),
    );
    const unchanged = currentSelection?.targetEnemyId === targetEnemyId
      || (currentSelection === undefined && !needsStoredSelection
        && (targetEnemyId === null || targetEnemyId === prepared.targetEnemyId));
    if (unchanged) return snapshotOf(slot.run);

    const nextEncounter = this.withDraftVersion({ ...encounter, targetSelections: nextTargetSelections });
    this.resolveActionPreview(slot, nextEncounter);
    const nextRun: MutableMapRun = { ...slot.run, activeEncounter: nextEncounter };
    this.slot = { ...slot, run: nextRun };
    this.onProgressWrite?.();
    return snapshotOf(nextRun);
  }

  setPreparedAdditionalTarget(runId: string, characterId: string,
    target: MapRunEncounterSourceTarget | null, expectedDraft: MapRunEncounterDraftToken): MapRun {
    const slot = this.requireEncounterDraft(runId, expectedDraft);
    const encounter = slot.run.activeEncounter!;
    const preview = this.resolveActionPreview(slot);
    const prepared = preview.preparedActions.find(row => row.characterId === characterId);
    if (!prepared?.additionalTargetKind) throw new MapRunError([`Prepared Action for "${characterId}" has no additional target`]);
    const allowed = target === null ? [] : target.kind === 'partyCharacter'
      ? prepared.legalAdditionalTargetCharacterIds ?? [] : prepared.legalAdditionalTargetEnemyIds ?? [];
    if (target !== null && (target.kind !== prepared.additionalTargetKind
      || !(target.kind === 'partyCharacter' ? allowed.includes(target.characterId) : allowed.includes(target.enemyId)))) {
      throw new MapRunError([`Additional target is not legal for the Prepared Action of "${characterId}"`]);
    }
    const current = encounter.targetSelections.find(row => row.characterId === characterId);
    if (current?.targetCard) throw new MapRunError(['An additional target requires a unit primary target']);
    const primaryCharacterId = current?.targetCharacterId ?? (prepared.targetKind === 'partyCharacter' ? prepared.targetCharacterId : null);
    const primaryEnemyId = current?.targetEnemyId ?? (prepared.targetKind === 'enemy' ? prepared.targetEnemyId ?? null : null);
    if (primaryCharacterId === null && primaryEnemyId === null) throw new MapRunError(['An additional target requires a selected unit primary target']);
    const existing: MapRunEncounterSourceTarget | null = current?.additionalTargetCharacterId !== undefined
      ? { kind: 'partyCharacter', characterId: current.additionalTargetCharacterId }
      : current?.additionalTargetEnemyId !== undefined
        ? { kind: 'enemy', enemyId: current.additionalTargetEnemyId } : null;
    if (target === null && existing === null) return snapshotOf(slot.run);
    const nextRow = primaryCharacterId !== null
      ? { characterId, targetCharacterId: primaryCharacterId,
        ...(target?.kind === 'partyCharacter' ? { additionalTargetCharacterId: target.characterId } : {}),
        ...(target?.kind === 'enemy' ? { additionalTargetEnemyId: target.enemyId } : {}) }
      : { characterId, targetEnemyId: primaryEnemyId!,
        ...(target?.kind === 'partyCharacter' ? { additionalTargetCharacterId: target.characterId } : {}),
        ...(target?.kind === 'enemy' ? { additionalTargetEnemyId: target.enemyId } : {}) };
    if (target !== null && existing !== null && target.kind === existing.kind
      && (target.kind === 'partyCharacter'
        ? existing.kind === 'partyCharacter' && target.characterId === existing.characterId
        : existing.kind === 'enemy' && target.enemyId === existing.enemyId)) return snapshotOf(slot.run);
    const nextSelections = encounter.targetSelections.filter(row => row.characterId !== characterId).concat(nextRow)
      .sort((left, right) => slot.run.party.findIndex(member => member.characterId === left.characterId)
        - slot.run.party.findIndex(member => member.characterId === right.characterId));
    const nextEncounter = this.withDraftVersion({ ...encounter, targetSelections: nextSelections });
    this.resolveActionPreview(slot, nextEncounter);
    const nextRun = { ...slot.run, activeEncounter: nextEncounter };
    this.slot = { ...slot, run: nextRun };
    this.onProgressWrite?.();
    return snapshotOf(nextRun);
  }

  /** Confirms one real card target through the same optimistic draft boundary as unit targets. */
  setPreparedCardTarget(runId: string, characterId: string, target: MapRunCardRef | null,
    expectedDraft: MapRunEncounterDraftToken): MapRun {
    const slot = this.requireEncounterDraft(runId, expectedDraft);
    const encounter = slot.run.activeEncounter!;
    const prepared = this.resolveActionPreview(slot).preparedActions.find(row => row.characterId === characterId);
    if (!prepared || prepared.targetKind !== 'card') throw new MapRunError(['Prepared Action does not accept a card target']);
    const parsed = target === null ? null : parseMapRunCardRef(target);
    const candidates = prepared.legalTargetCards ?? [];
    if (target !== null && (!parsed || !candidates.some(ref => mapRunCardKey(ref) === mapRunCardKey(parsed)))) {
      throw new MapRunError(['Card target is not a current legal candidate']);
    }
    const stored = encounter.targetSelections.find(row => row.characterId === characterId)?.targetCard;
    const needsSelection = parsed !== null && candidates.length > 1;
    if ((!stored && !needsSelection) || (stored && parsed && mapRunCardKey(stored) === mapRunCardKey(parsed))) return snapshotOf(slot.run);
    const selections = encounter.targetSelections.filter(row => row.characterId !== characterId);
    if (needsSelection) selections.push({ characterId, targetCard: parsed });
    selections.sort((a, b) => slot.run.party.findIndex(row => row.characterId === a.characterId)
      - slot.run.party.findIndex(row => row.characterId === b.characterId));
    const nextEncounter = this.withDraftVersion({ ...encounter, targetSelections: selections });
    this.resolveActionPreview(slot, nextEncounter);
    const nextRun = { ...slot.run, activeEncounter: nextEncounter };
    this.slot = { ...slot, run: nextRun };
    this.onProgressWrite?.();
    return snapshotOf(nextRun);
  }

  /** Drops incoming references only when the domain card is gone, not when its DOM disappears. */
  private pruneRemovedCardTargets(slot: MapRunSlot, encounter: MapRunEncounterSnapshot): MapRunEncounterSnapshot {
    if (!encounter.targetSelections.some(row => row.targetCard)) return encounter;
    const withoutCardChoices = { ...encounter, targetSelections: encounter.targetSelections.filter(row => !row.targetCard) };
    const preview = this.resolveActionPreview(slot, withoutCardChoices);
    const cards = catalogMapRunCards({ ...slot.run, activeEncounter: encounter }, preview);
    const live = new Set(cards.map(card => mapRunCardKey(card.ref)));
    return { ...encounter, targetSelections: encounter.targetSelections.filter(row => !row.targetCard || live.has(mapRunCardKey(row.targetCard))) };
  }

  /** Clears one Character's Swap / PlayerCommand override and restores Hand-first preparation. */
  clearActionOverride(runId: string, characterId: string, expectedDraft: MapRunEncounterDraftToken): MapRun {
    const slot = this.requireEncounterDraft(runId, expectedDraft);
    return this.clearActionOverrideForSlot(slot, characterId);
  }

  private clearActionOverrideForSlot(slot: MapRunSlot, characterId: string): MapRun {
    const encounter = slot.run.activeEncounter!;
    if (!encounter.overrides.some(override => override.characterId === characterId)) return snapshotOf(slot.run);

    const nextEncounter = this.pruneRemovedCardTargets(slot, this.withDraftVersion({
      ...encounter,
      overrides: encounter.overrides.filter(override => override.characterId !== characterId),
      targetSelections: encounter.targetSelections.filter(selection => selection.characterId !== characterId),
    }));
    this.resolveActionPreview(slot, nextEncounter);
    const nextRun: MutableMapRun = { ...slot.run, activeEncounter: nextEncounter };
    this.slot = { ...slot, run: nextRun };
    this.onProgressWrite?.();
    return snapshotOf(nextRun);
  }

  private setActionOverride(
    runId: string,
    characterId: string,
    actionId: string,
    kind: MapRunActionOverride['kind'],
    expectedDraft: MapRunEncounterDraftToken,
  ): MapRun {
    const slot = this.requireEncounterDraft(runId, expectedDraft);
    const encounter = slot.run.activeEncounter!;
    const preview = this.resolveActionPreview(slot);
    const prepared = preview.preparedActions.find(row => row.characterId === characterId);
    if (!prepared) throw new MapRunError([`Character "${characterId}" is not in the fixed party`]);

    if (kind === 'swap') {
      // Selecting the natural Action is observationally identical to having no override at all.
      if (actionId === prepared.naturalActionId) return this.clearActionOverrideForSlot(slot, characterId);
      if (!prepared.handActionIds.includes(actionId)) {
        throw new MapRunError(['Swap must choose another Action in the same Character Hand']);
      }
    } else {
      const option = preview.playerCommandOptions.find(row =>
        row.characterId === characterId && row.actionId === actionId,
      );
      if (!option) throw new MapRunError(['PlayerCommand must choose an Encounter candidate outside the current Hand']);
      if (!option.canPayPlayerCost) throw new MapRunError(['PlayerCommand requires 1 PlayerCost']);
      if (!option.canPayActionCosts) throw new MapRunError(['PlayerCommand Action resource costs are not payable']);
    }

    const existing = encounter.overrides.find(override => override.characterId === characterId);
    if (existing?.kind === kind && existing.actionId === actionId) return snapshotOf(slot.run);

    const partyOrder = new Map(slot.run.party.map((member, index) => [member.characterId, index]));
    const overrides = [
      ...encounter.overrides.filter(override => override.characterId !== characterId),
      { kind, characterId, actionId },
    ].sort((left, right) =>
      (partyOrder.get(left.characterId) ?? 0) - (partyOrder.get(right.characterId) ?? 0));

    const nextEncounter = this.pruneRemovedCardTargets(slot, this.withDraftVersion({
      ...encounter,
      overrides,
      targetSelections: encounter.targetSelections.filter(selection => selection.characterId !== characterId),
    }));
    this.resolveActionPreview(slot, nextEncounter);
    const nextRun: MutableMapRun = { ...slot.run, activeEncounter: nextEncounter };
    this.slot = { ...slot, run: nextRun };
    this.onProgressWrite?.();
    return snapshotOf(nextRun);
  }

  private resolveActionPreview(
    slot: MapRunSlot,
    encounter: MapRunEncounterSnapshot = slot.run.activeEncounter!,
  ): GameplayBActionPreview {
    try {
      return resolveGameplayBActionPreview({
        runId: slot.run.runId,
        definition: getMapDefinitionAtNode(slot.definition, encounter.nodeId),
        encounter,
        party: slot.run.party,
        partyHp: slot.run.partyHp,
        playerCost: slot.run.playerCost,
        actorResources: slot.run.actorResources,
        teamResources: slot.run.teamResources,
      });
    } catch (error) {
      throw new MapRunError(error instanceof Error ? [error.message] : [String(error)]);
    }
  }

  private requireEncounterDraft(runId: string, expectedDraft: MapRunEncounterDraftToken): MapRunSlot {
    const slot = this.requireActiveRun(runId);
    const encounter = slot.run.activeEncounter;
    if (encounter === null) throw new MapRunError(['there is no active Encounter to prepare']);
    if (!isRecord(expectedDraft)
      || expectedDraft.nodeId !== encounter.nodeId
      || (expectedDraft.activityId ?? null) !== (encounter.activityId ?? null)
      || expectedDraft.round !== encounter.round
      || !Number.isSafeInteger(expectedDraft.draftVersion)
      || expectedDraft.draftVersion !== encounter.draftVersion) {
      throw new MapRunError(['the Encounter action draft is stale']);
    }
    return slot;
  }

  private withDraftVersion(encounter: MapRunEncounterSnapshot): MapRunEncounterSnapshot {
    if (!Number.isSafeInteger(encounter.draftVersion) || encounter.draftVersion >= Number.MAX_SAFE_INTEGER) {
      throw new MapRunError(['the Encounter action draft version is exhausted']);
    }
    return { ...encounter, draftVersion: encounter.draftVersion + 1 };
  }

  private finishSuccess(definition: ResolvedMap, run: MutableMapRun, writesProgress = true): MapRun {
    const completedRun: MutableMapRun = run.mapRunStatuses === undefined
      ? run
      : { ...run, mapRunStatuses: [] };
    this.result = successResultFor(definition, completedRun);
    this.terminalSlot = {definition,run:completedRun};
    this.slot = null;
    if (writesProgress) this.onProgressWrite?.();
    return snapshotOf(completedRun);
  }

  /** Creates a detached checkpoint without changing the active Run. */
  createSaveSnapshot(): MapRunSaveSnapshot | null {
    const slot = this.slot ?? this.terminalSlot;
    const resumeVersion = slot?.definition.resumeVersion;
    if (!slot) return null;
    if (!Number.isSafeInteger(resumeVersion) || resumeVersion! < 1) {
      throw new MapRunError(['the active Map has an invalid resumeVersion and cannot be checkpointed']);
    }
    return Object.freeze({
      format:'map-run-v2' as const,
      mapId: slot.run.mapId,
      resumeVersion: resumeVersion!,
      run: snapshotOf(slot.run),
    });
  }

  /** Validates on detached data. Nothing is installed and generation/sequence remain unchanged. */
  prepareRestoreSnapshot(value: unknown): MapRunRestorePreparation {
    if (this.closed) return rejectRestore(null, 'stale-plan', 'The MapRun owner has exited');
    if (value === null || value === undefined) return { status: 'none' };
    const candidateMapId = isRecord(value) && isNonEmptyId(value.mapId) ? value.mapId : null;
    if (!isRecord(value) || value.format !== 'map-run-v2' || candidateMapId === null
      || Object.keys(value).some(key=>!['format','mapId','resumeVersion','run','scenario'].includes(key))
      || !Number.isSafeInteger(value.resumeVersion) || (value.resumeVersion as number) < 1
      || !isRecord(value.run)) {
      return rejectRestore(candidateMapId, 'invalid-snapshot', 'MapRun checkpoint has an invalid header or run state');
    }
    if (!this.resolveCharacterIdForVariant) {
      return rejectRestore(candidateMapId, 'invalid-run', 'MapRun checkpoint cannot be verified without a Registry Variant lookup');
    }

    let definition: ResolvedMap | null;
    try {
      definition = this.resolver.resolve(candidateMapId);
    } catch (error) {
      return rejectRestore(candidateMapId, 'invalid-content', 'Map content could not be resolved: '
        + (error instanceof Error ? error.message : String(error)));
    }
    if (!definition) {
      return rejectRestore(candidateMapId, 'unknown-map', 'Map is not available in the current Registry: ' + candidateMapId);
    }
    if ((definition.executionContractId !== 'AG-1' && definition.executionContractId !== 'E1-GROUPED-1')
      || definition.id !== candidateMapId || !Number.isSafeInteger(definition.resumeVersion) || definition.resumeVersion < 1) {
      return rejectRestore(candidateMapId, 'invalid-content', 'resolved Map content has an invalid identity or resumeVersion');
    }
    if (definition.resumeVersion !== value.resumeVersion) {
      return rejectRestore(candidateMapId, 'content-version-mismatch', 'Map resumeVersion changed from '
        + String(value.resumeVersion) + ' to ' + String(definition.resumeVersion));
    }

    let run: MutableMapRun | null;
    try {
      run = restoreRunState(value.run, definition, candidateMapId, this.resolveCharacterIdForVariant);
    } catch {
      run = null;
    }
    if (!run) {
      return rejectRestore(candidateMapId, 'invalid-run', 'MapRun checkpoint state does not match the current Map');
    }
    return Object.freeze({
      status: 'prepared',
      plan: Object.freeze({
        mapId: candidateMapId, runId: run.runId,
        [preparedMapRestore]: Object.freeze({ recipient: this.restoreRecipient, slot: { definition, run } }),
      }),
    });
  }

  /** Applies a plan prepared for this owner. No rules or previously decided actions run here. */
  installPreparedRestore(plan: PreparedMapRunRestore): MapRunRestoreResult {
    const prepared = plan?.[preparedMapRestore];
    if (this.closed || prepared?.recipient !== this.restoreRecipient) {
      return rejectRestore(plan?.mapId ?? null, 'stale-plan', 'MapRun restore plan no longer belongs to this owner');
    }
    if (this.slot || this.terminalSlot) return rejectRestore(plan.mapId, 'owner-not-empty', 'The MapRun owner is not empty');

    this.restoreRecipient = {};
    const { definition, run } = prepared.slot;
    const candidateMapId = plan.mapId;
    if (run.status === 'success') {
      this.finishSuccess(definition,run,false);
      return {status:'restored',mapId:candidateMapId,runId:run.runId};
    }
    if (run.status === 'failure') {
      this.result = null;
      this.failureResult = Object.freeze({
        runId: run.runId,
        mapId: run.mapId,
        outcome: 'failure',
        failedNodeId: run.currentNodeId,
        reason: 'partyDefeated',
      });
      this.terminalSlot = prepared.slot;
      return { status: 'failed', mapId: candidateMapId, runId: run.runId, reason: 'partyDefeated' };
    }
    this.slot = { definition, run };
    this.result = null;
    this.failureResult = null;
    this.terminalSlot = null;
    return { status: 'restored', mapId: candidateMapId, runId: run.runId };
  }

  /** Existing callers use exactly the same split validation and installation. */
  restoreSaveSnapshot(value: unknown): MapRunRestoreResult {
    if (value != null && (this.slot || this.terminalSlot)) {
      const id = isRecord(value) && isNonEmptyId(value.mapId) ? value.mapId : null;
      return rejectRestore(id, 'owner-not-empty', 'clear the current MapRun before restoring a checkpoint');
    }
    const preparation = this.prepareRestoreSnapshot(value);
    return preparation.status === 'prepared' ? this.installPreparedRestore(preparation.plan) : preparation;
  }

  move(runId: string, targetNodeId: string, expectedStep:number): MapRun {
    const slot = this.slot ?? this.terminalSlot;
    if (!slot) throw new MapRunError(['WrongRun'],'WrongRun');
    if (!isNonEmptyId(targetNodeId)) throw new MapRunError(['Invalid destination']);
    const { run } = slot;
    if (inspectMapStep(run,runId,expectedStep,['move',targetNodeId])) return snapshotOf(run,true);
    const next = planNodeMove(slot, targetNodeId);
    if (next.status === 'success') return this.finishSuccess(slot.definition, next);
    this.slot = { ...slot, run: next };
    this.onProgressWrite?.();
    return snapshotOf(next);
  }

  completeEncounter(runId:string, expectedStep:number, draft:MapRunEncounterDraftToken): MapRun {
    const slot = this.slot ?? this.terminalSlot;
    if (!slot) throw new MapRunError(['WrongRun'],'WrongRun');
    if (!isRecord(draft) || !isNonEmptyId(draft.nodeId)
      || !Number.isSafeInteger(draft.draftVersion) || draft.draftVersion < 0
      || !Number.isSafeInteger(draft.round) || draft.round < 1
      || (draft.activityId !== undefined && !isNonEmptyId(draft.activityId))) throw new MapRunError(['Invalid Encounter completion draft']);
    const {run} = slot;
    const input = ['complete',draft.nodeId,draft.activityId ?? null,draft.round,draft.draftVersion] as const;
    if (inspectMapStep(run,runId,expectedStep,input)) return snapshotOf(run,true);
    const encounter = this.requireEncounterDraft(runId,draft).run.activeEncounter;
    if (!encounter) throw new MapRunError(['there is no active Encounter to complete']);
    if (encounter.nodeId !== run.currentNodeId) {
      throw new MapRunError(['active Encounter does not match the current Node']);
    }
    const node = slot.definition.nodes.find(candidate => candidate.id === encounter.nodeId);
    const encounterDef = resolveNodeEncounter(node, encounter.activityId);
    if (!node || !encounterDef) {
      throw new MapRunError(['active Encounter does not match the current Node']);
    }
    if ((encounterDef.enemies?.length ?? 0) > 0) {
      throw new MapRunError(['Battle Encounters cannot be completed manually']);
    }
    if (encounterDef.rounds !== undefined) {
      throw new MapRunError(['finite-round Encounter ends through its own round count, not manual completion']);
    }
    if (encounterDef.completion?.kind !== 'manual') {
      throw new MapRunError(['the active Encounter does not declare a manual completion action']);
    }

    const advanced = advanceCompletedActivity(slot.definition, run, encounter.nodeId, encounter.activityId);
    const next: MutableMapRun = {
      ...advanced.run,
      ...recordMapStep(run,input,{kind:'activity',nodeId:encounter.nodeId}),
      status: advanced.success ? 'success' : 'inProgress',
    };
    if (next.status === 'success') return this.finishSuccess(slot.definition, next);
    this.slot = { ...slot, run: next };
    this.onProgressWrite?.();
    return snapshotOf(next);
  }

  /** Atomically charges shared Team costs and applies one Shop offer's effects. */
  purchaseShopOffer(
    runId: string,
    offerId: string,
    requestId: string,
    expectedDraft: MapRunShopDraftToken,
  ): MapRun {
    if (!isNonEmptyId(offerId) || !isNonEmptyId(requestId)) throw new MapRunError(['the Shop purchase request is malformed']);
    checkShopToken(expectedDraft);
    const slot = this.slot ?? this.terminalSlot;
    if (!slot) throw new MapRunError(['WrongRun'],'WrongRun');
    const input = ['shop.buy',expectedDraft.nodeId,expectedDraft.activityId,expectedDraft.draftVersion,offerId] as const;
    if (inspectMapStep(slot.run,runId,expectedDraft.baseStep,input)) return snapshotOf(slot.run,true);
    const nextRun = planShopPurchase(slot, offerId, requestId, expectedDraft, input);
    this.slot = { ...slot, run: nextRun };
    this.onProgressWrite?.();
    return snapshotOf(nextRun);
  }

  /** Ends the active Shop activity and advances the Node's fixed activity order. */
  leaveShop(runId: string, expectedDraft: MapRunShopDraftToken): MapRun {
    const slot = this.slot ?? this.terminalSlot;
    if (!slot) throw new MapRunError(['WrongRun'],'WrongRun');
    checkShopToken(expectedDraft);
    const input = ['shop.leave',expectedDraft.nodeId,expectedDraft.activityId,expectedDraft.draftVersion] as const;
    if (inspectMapStep(slot.run,runId,expectedDraft.baseStep,input)) return snapshotOf(slot.run,true);
    const next = planShopDeparture(slot, expectedDraft, input);
    if (next.status === 'success') return this.finishSuccess(slot.definition, next);
    this.slot = { ...slot, run: next };
    this.onProgressWrite?.();
    return snapshotOf(next);
  }

  private requireActiveRun(runId: string): MapRunSlot {
    const slot = this.slot;
    if (!slot || slot.run.runId !== runId) throw new MapRunError([`unknown MapRun ID "${runId}"`]);
    if (slot.run.status !== 'inProgress') throw new MapRunError(['the MapRun is already complete']);
    return slot;
  }
}
