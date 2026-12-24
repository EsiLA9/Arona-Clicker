import { type RunSlot, OperationRuntimeError, frozenCopy, deepCopy, advancePlanVersion } from './operation-run-model';
import type {
  OperationLifecycleEvent,
  OperationEventDef,
  OperationRunStartInput,
  EventRun,
  OperationRunVersionCommand,
  OperationStepInput,
  EventResult,
  OperationInterventionCommand,
  OperationDraftCommand,
  OperationStateDelta,
  OperationRouteCommand,
} from '../../contracts/operation/operation';
import { terminalReward, type OperationRewardPreparation, prepareOperationReward } from './operation-reward-claim';
import {
  parseVersionCommand,
  parseInterventionCommand,
  assertCommandMatchesRun,
  inspectStep,
  replayResolution,
  parseSceneActionBatchCommand,
  sceneInput,
  parseRouteCommand,
} from './operation-step-command';
import type { OperationView } from '../../contracts/operation/operation-view';
import { projectOperationView } from './operation-view-projector';
import { bindTacticalContentToCharacterHands, preparedBeatPlansMatch, refreshPreparedBeat } from './operation-run-tactical';
import type { OperationRunSaveSnapshot } from '../../contracts/operation/operation-save';
import type { OperationInterventionPreview } from '../../contracts/operation/operation-beat';
import type { OperationResolution } from '../../contracts/operation/operation-resolution';
import type {
  OperationSceneActionBatchCommand,
  OperationSceneActionBatchPreview,
} from '../../contracts/operation/operation-scene-action';
import { sceneActionBatchPreview, planSceneActionBatchForSlot } from './operation-scene-planning';
import { isNonEmptyOperationId as nonEmptyId, isOperationRecord as isRecord } from './operation-definition-validation';
import { validateRunStart, freezeRunStartContent, initializeRun } from './operation-run-admission';
import { prepareRestoreCandidate } from './operation-run-restore';
import { previewInterventionForRun } from './operation-run-intervention';
import {
  prepareBeatTransition,
  prepareSceneTransition,
  prepareDeltaTransition,
  prepareRouteTransition,
  prepareLocationCompletion,
  prepareRunFinish,
  type PreparedRunTransition,
} from './operation-run-transitions';

const preparedOperationRestore = Symbol('prepared Operation restore');

export type PreparedOperationRestore = Readonly<{
  runId: string;
  eventId: string;
  [preparedOperationRestore]: Readonly<{ recipient: object; slot: RunSlot }>;
}>;

type OperationLifecycleListener = (event: OperationLifecycleEvent) => void;

/** Owns one isolated EventRun and emits only local Run / Location lifecycle events. */
export class OperationRuntimeService {
  private slot: RunSlot | null = null;
  private disposed = false;
  private notifying = false;
  private restoreRecipient: object = {};
  private readonly listeners = new Set<OperationLifecycleListener>();

  constructor(private readonly onProgressWrite?:()=>void) {}

  subscribe(listener: OperationLifecycleListener): () => void {
    this.assertUsable();
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  start(input: OperationEventDef | OperationRunStartInput): EventRun {
    this.assertCanMutate();
    const prepared = validateRunStart(input);
    this.assertUsable();
    if (this.slot?.run.status === 'inProgress') {
      throw new OperationRuntimeError(['an EventRun is already in progress']);
    }
    if (this.slot?.result && terminalReward(this.slot) && !this.slot.run.rewardClaim) {
      throw new OperationRuntimeError(['the current Operation reward is still pending']);
    }

    const rules = freezeRunStartContent(prepared);
    this.restoreRecipient = {};
    const runId = 'operation-run-' + globalThis.crypto.randomUUID();
    const initial = initializeRun(runId,rules);
    this.slot = initial.slot;
    this.onProgressWrite?.();
    for (const event of initial.events) this.publish(event);
    return this.getSnapshot()!;
  }

  getSnapshot(): EventRun | null {
    return this.slot ? frozenCopy(this.slot.run) : null;
  }

  prepareOutcomeReward(input: OperationRunVersionCommand): OperationRewardPreparation {
    this.assertCanMutate();
    const command = parseVersionCommand(input);
    return prepareOperationReward(this.slot,command,(slot,run,replacement)=>({
      preflight:()=>this.slot === slot && slot.run === run && !this.notifying && !this.disposed,
      install:()=>{this.slot = replacement;},
    }));
  }

  getView(expectedRunId?: string): OperationView | null {
    this.assertUsable();
    const slot = this.slot;
    if (!slot || (expectedRunId !== undefined && expectedRunId !== slot.run.runId) || !slot.rules.tacticalContent) return null;
    // Project against the same per-Run Character Hands used to build the saved PreparedBeat.
    return projectOperationView(slot.run, {
      eventDefinition: slot.rules.tacticalContent.eventDefinition,
      actors: bindTacticalContentToCharacterHands(slot.run, slot.rules.tacticalContent).actorInitializations,
      actionDefinitions: slot.rules.tacticalContent.actionDefinitions,
      playerSceneCardInstances: slot.rules.cardInstances,
    });
  }

  getResult(): EventResult | null {
    return this.slot?.result ?? null;
  }

  createSaveSnapshot(): OperationRunSaveSnapshot | null {
    const slot = this.slot;
    const resumeVersion = slot?.rules.definition.resumeVersion;
    if (!slot?.rules.tacticalContent || !Number.isSafeInteger(resumeVersion) || resumeVersion! < 1) return null;
    return frozenCopy({
      format:'operation-run-v2' as const,
      eventId: slot.run.eventId,
      resumeVersion: resumeVersion!,
      run: slot.run,
    });
  }

  /** Validates on detached content and state; no slot or runtime sequence changes. */
  prepareRestoreSnapshot(snapshot: unknown, input: OperationRunStartInput): PreparedOperationRestore {
    this.assertUsable();
    const slot = prepareRestoreCandidate(snapshot,input);
    return Object.freeze({
      runId: slot.run.runId, eventId: slot.run.eventId,
      [preparedOperationRestore]: Object.freeze({ recipient: this.restoreRecipient, slot }),
    });
  }

  installPreparedRestore(plan: PreparedOperationRestore): EventRun {
    this.assertCanMutate();
    const prepared = plan?.[preparedOperationRestore];
    if (this.slot || prepared?.recipient !== this.restoreRecipient) {
      throw new OperationRuntimeError(['Operation restore plan no longer belongs to the empty owner']);
    }
    this.restoreRecipient = {};
    this.slot = prepared.slot;

    return this.getSnapshot()!;
  }

  /** Existing callers use exactly the same split validation and installation. */
  restoreSaveSnapshot(snapshot: unknown, input: OperationRunStartInput): EventRun {
    this.assertCanMutate();
    if (this.slot) throw new OperationRuntimeError(['clear the current Operation Run before restoring a checkpoint']);
    return this.installPreparedRestore(this.prepareRestoreSnapshot(snapshot, input));
  }

  previewIntervention(input: OperationInterventionCommand): OperationInterventionPreview {
    this.assertUsable();
    const command = parseInterventionCommand(input);
    const slot = this.slot;
    if (!slot) throw new OperationRuntimeError(['there is no EventRun']);
    return previewInterventionForRun(slot,command);
  }

  reviseIntervention(input: OperationInterventionCommand): EventRun {
    this.assertCanMutate();
    const command = parseInterventionCommand(input);
    const preview = this.previewIntervention(command);
    const slot = this.requireActiveRun();
    const basePreparedBeat = slot.run.preparedBeat;
    if (basePreparedBeat && preparedBeatPlansMatch(preview.preparedBeat, basePreparedBeat)) {
      if (slot.run.interventionDraft === null) return this.getSnapshot()!;
      const reset = deepCopy(slot.run);
      reset.pendingSceneActionBatch = null;
      reset.planVersion = advancePlanVersion(slot.run);
      reset.lastAccepted = null;
      reset.interventionDraft = null;
      refreshPreparedBeat(reset, slot.rules);
      slot.run = reset;
      this.onProgressWrite?.();
      return this.getSnapshot()!;
    }
    const next = deepCopy(slot.run);
    next.pendingSceneActionBatch = null;
    next.planVersion = advancePlanVersion(slot.run);
    next.lastAccepted = null;
    next.interventionDraft = deepCopy(preview.draft);
    refreshPreparedBeat(next, slot.rules);
    slot.run = next;
    this.onProgressWrite?.();
    return this.getSnapshot()!;
  }

  clearIntervention(input: OperationRunVersionCommand): EventRun {
    this.assertCanMutate();
    const command = parseVersionCommand(input);
    const slot = this.requireActiveRun();
    assertCommandMatchesRun(command, slot.run);
    if (slot.run.interventionDraft === null) return this.getSnapshot()!;
    const next = deepCopy(slot.run);
    next.pendingSceneActionBatch = null;
    next.planVersion = advancePlanVersion(slot.run);
    next.lastAccepted = null;
    next.interventionDraft = null;
    refreshPreparedBeat(next, slot.rules);
    slot.run = next;
    this.onProgressWrite?.();
    return this.getSnapshot()!;
  }

  commitBeat(input: OperationRunVersionCommand): OperationResolution {
    this.assertCanMutate();
    const command = parseVersionCommand(input);
    const slot = this.slot;
    if (!slot) throw new OperationRuntimeError(['there is no EventRun']);
    const run = slot.run;
    const decision = ['beat'] as const;
    const replay = inspectStep(run, command, decision);
    if (replay) return replayResolution(run,replay);
    const transition = prepareBeatTransition(slot, command, decision);
    this.installTransition(slot,transition);
    return transition.resolution;
  }

  previewSceneActionBatch(input: OperationSceneActionBatchCommand): OperationSceneActionBatchPreview {
    this.assertUsable();
    const command = parseSceneActionBatchCommand(input);
    const slot = this.slot;
    if (!slot) throw new OperationRuntimeError(['there is no EventRun']);
    return sceneActionBatchPreview(slot, planSceneActionBatchForSlot(slot, command));
  }

  stageSceneActionBatch(input: OperationSceneActionBatchCommand): EventRun {
    this.assertCanMutate();
    const command = parseSceneActionBatchCommand(input);
    const slot = this.slot;
    if (!slot) throw new OperationRuntimeError(['there is no EventRun']);
    const preview = sceneActionBatchPreview(slot, planSceneActionBatchForSlot(slot, command));
    const next = deepCopy(slot.run);
    next.pendingSceneActionBatch = { draftId:globalThis.crypto.randomUUID(), command, preview };
    slot.run = next;
    this.onProgressWrite?.();
    return this.getSnapshot()!;
  }

  clearSceneActionBatchDraft(input: OperationDraftCommand): EventRun {
    this.assertCanMutate();
    const {draftId,...request} = input;
    const command = parseVersionCommand(request);
    const slot = this.slot;
    if (!slot) throw new OperationRuntimeError(['there is no EventRun']);
    assertCommandMatchesRun(command, slot.run);
    if (!nonEmptyId(draftId) || slot.run.pendingSceneActionBatch?.draftId !== draftId) {
      throw new OperationRuntimeError(['DraftChanged'], 'DraftChanged');
    }
    const next = deepCopy(slot.run);
    next.pendingSceneActionBatch = null;
    slot.run = next;
    this.onProgressWrite?.();
    return this.getSnapshot()!;
  }

  commitStagedSceneActionBatch(input: OperationDraftCommand): OperationResolution {
    this.assertCanMutate();
    if (!isRecord(input) || Object.keys(input).some(key => !['runId','planVersion','draftId'].includes(key)) || !nonEmptyId(input.draftId)) {
      throw new OperationRuntimeError(['DraftChanged'], 'DraftChanged');
    }
    const { draftId, ...base } = input;
    const command = parseVersionCommand(base);
    const slot = this.slot;
    if (!slot) throw new OperationRuntimeError(['there is no EventRun']);
    const draft = slot.run.pendingSceneActionBatch;
    const previous = slot.run.lastAccepted?.input;
    if (previous?.[0] === 'scene' && previous[1] === draftId && slot.run.lastAccepted?.baseStep === command.planVersion) {
      const replay = inspectStep(slot.run,command,previous);
      if (replay) return replayResolution(slot.run,replay);
    }
    if (command.runId !== slot.run.runId || command.planVersion !== slot.run.planVersion) {
      inspectStep(slot.run,command,['scene',draftId,[],[],[],false]);
    }
    if (!draft || draft.draftId !== draftId) throw new OperationRuntimeError(['DraftChanged'], 'DraftChanged');
    const stagedCommand = parseSceneActionBatchCommand(draft.command);
    if (stagedCommand.runId !== command.runId || stagedCommand.planVersion !== command.planVersion) {
      throw new OperationRuntimeError(['DraftChanged'], 'DraftChanged');
    }
    return this.commitPreparedScene(slot,stagedCommand,sceneInput(stagedCommand,draftId));
  }

  commitSceneActionBatch(input: OperationSceneActionBatchCommand): OperationResolution {
    this.assertCanMutate();
    const command = parseSceneActionBatchCommand(input);
    const slot = this.slot;
    if (!slot) throw new OperationRuntimeError(['there is no EventRun']);
    const decision = sceneInput(command);
    const replay = inspectStep(slot.run,command,decision);
    if (replay) return replayResolution(slot.run,replay);
    return this.commitPreparedScene(slot, command, decision);
  }

  private commitPreparedScene(slot:RunSlot, command:OperationSceneActionBatchCommand, decision:OperationStepInput): OperationResolution {
    const transition = prepareSceneTransition(slot, command, decision);
    this.installTransition(slot,transition);
    return transition.resolution;
  }


  /** Atomically applies checked local state changes; it emits no per-field events. */
  applyStateDelta(delta: OperationStateDelta): EventRun {
    const slot = this.requireActiveRun();
    const transition = prepareDeltaTransition(slot, delta);
    this.installTransition(slot,transition);
    return this.getSnapshot()!;
  }

  /** The sole Location transition write path; callers supply an explicit route choice. */
  transitionRoute(input: OperationRouteCommand): EventRun {
    this.assertCanMutate();
    const command = parseRouteCommand(input);
    const slot = this.slot;
    if (!slot) throw new OperationRuntimeError(['there is no EventRun']);
    if (!inspectStep(slot.run,command,['route',command.routeId])) this.commitRouteTransition(command);
    return this.getSnapshot()!;
  }

  completeCurrentLocation(): EventRun {
    this.assertCanMutate();
    const slot = this.requireActiveRun();
    const locationId = slot.run.currentLocationId;
    if (slot.run.locationProgress[locationId].completed) return this.getSnapshot()!;
    this.installTransition(slot,prepareLocationCompletion(slot,locationId));
    return this.getSnapshot()!;
  }

  finish(): EventResult {
    this.assertCanMutate();
    const slot = this.slot;
    if (slot?.result) return slot.result;
    const active = this.requireActiveRun();
    const transition = prepareRunFinish(active);
    this.installTransition(active,transition);
    return transition.result;
  }

  /** Drops the current volatile Run while keeping this service usable after Runtime reset/load. */
  reset(): void {
    this.assertCanMutate();
    this.restoreRecipient = {};
    this.slot = null;
  }

  /** Releases all Run data and local subscribers. */
  dispose(): void {
    if (this.disposed) return;
    this.assertCanMutate();
    this.slot = null;
    this.listeners.clear();
    this.disposed = true;
  }

  private commitRouteTransition(command: OperationRouteCommand): void {
    const slot = this.requireActiveRun();
    const transition = prepareRouteTransition(slot, command);
    this.installTransition(slot,transition);
  }




  private installTransition(slot:RunSlot, transition:PreparedRunTransition): void {
    slot.run = transition.next;
    if (transition.result) slot.result = transition.result;
    this.onProgressWrite?.();
    for (const event of transition.events) this.publish(event);
  }

  private requireActiveRun(): RunSlot {
    this.assertCanMutate();
    if (!this.slot) throw new OperationRuntimeError(['there is no EventRun']);
    if (this.slot.run.status !== 'inProgress') throw new OperationRuntimeError(['the EventRun is already terminal']);
    return this.slot;
  }

  private assertUsable(): void {
    if (this.disposed) throw new OperationRuntimeError(['OperationRuntimeService has been disposed']);
  }

  private publish(event: OperationLifecycleEvent): void {
    const immutable = frozenCopy(event);
    this.notifying = true;
    try {
      for (const listener of [...this.listeners]) {
        try {
          listener(immutable);
        } catch {
          // Observers cannot roll back or interrupt a committed runtime transition.
        }
      }
    } finally {
      this.notifying = false;
    }
  }

  private assertCanMutate(): void {
    this.assertUsable();
    if (this.notifying) {
      throw new OperationRuntimeError(['runtime mutations are not allowed during lifecycle notification']);
    }
  }
}

export { OperationRuntimeError } from './operation-run-model';
