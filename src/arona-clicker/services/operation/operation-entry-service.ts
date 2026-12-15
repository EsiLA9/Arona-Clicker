import { rejected, type CommandCommitPort } from '../../contracts/runtime/command-outcome';
import type { AccountSettlement } from '../../contracts/economy/payment';
import type { OperationClaimReceipt } from '../../contracts/operation/operation';
import type { OperationDraftCommand } from '../../contracts/operation/operation';
import type { Character } from '../../types/ids';
import type { PlayerState } from '../../types/state';
import type { OperationRunSaveSnapshot, OperationRunRestoreFailureReason, OperationRunRestoreResult } from '../../contracts/operation/operation-save';
import type {
  EventRun,
  OperationInterventionCommand,
  OperationRewardClaimResult,
  OperationRewardDef,
  OperationRouteCommand,
  OperationRunVersionCommand,
} from '../../contracts/operation/operation';
import type { OperationInterventionPreview } from '../../contracts/operation/operation-beat';
import type { OperationResolution } from '../../contracts/operation/operation-resolution';
import type { OperationSceneActionBatchCommand, OperationSceneActionBatchPreview } from '../../contracts/operation/operation-scene-action';
import type { OperationAdmissionSummary, OperationEventLaunchEntry, OperationView } from '../../contracts/operation/operation-view';
import type { OperationAdmission, OperationParticipantSpec } from '../../contracts/operation/operation-participant';
import type { OperationContentResolver } from '../../contracts/operation/operation-content-resolver';
import type { OperationRuntimeService, PreparedOperationRestore } from './operation-runtime-service';
import type { CharacterSystem } from '../character/character-system';
import type { RosterSystem } from '../character/roster-system';
import { OperationAdmissionError, OperationParticipantAdmission } from './operation-participant-admission';
import { resolveOperationRunResume, resolveOperationRunStart, StudentOperationProfileResolutionError } from './student-operation-profile-resolver';
import { OperationRuntimeError } from './operation-runtime-service';

export interface OperationEntryContext {
  readonly characterSystem?: CharacterSystem;
  readonly rosterSystem?: RosterSystem;
  readonly getState?: () => PlayerState;
  readonly resolveStudentPresentation?: (
    characterId: Character,
    variantId: string,
  ) => { readonly displayName: string; readonly avatarRef: string | null };
}

export interface OperationEntryFacade {
  start(eventId: string, characterIds: readonly Character[]): EventRun;
  getSnapshot(): EventRun | null;
  getResult(): import('../../contracts/operation/operation').EventResult | null;
  getView(expectedRunId?: string): OperationView | null;
  getAdmissionSummary(eventId: string, characterIds: readonly Character[]): OperationAdmissionSummary;
  getLaunchEntries(): readonly OperationEventLaunchEntry[];
  claimOutcomeReward(input:OperationRunVersionCommand): OperationRewardClaimResult;
  createSaveSnapshot(): OperationRunSaveSnapshot | null;
  restoreSaveSnapshot(snapshot: unknown): OperationRunRestoreResult;
  getLastRestoreResult(): OperationRunRestoreResult | null;
  previewIntervention(input: OperationInterventionCommand): OperationInterventionPreview;
  reviseIntervention(input: OperationInterventionCommand): EventRun;
  clearIntervention(input: OperationRunVersionCommand): EventRun;
  commitBeat(input: OperationRunVersionCommand): OperationResolution;
  previewSceneActionBatch(input: OperationSceneActionBatchCommand): OperationSceneActionBatchPreview;
  stageSceneActionBatch(input: OperationSceneActionBatchCommand): EventRun;
  clearSceneActionBatchDraft(input: OperationDraftCommand): EventRun;
  commitStagedSceneActionBatch(input: OperationDraftCommand): OperationResolution;
  commitSceneActionBatch(input: OperationSceneActionBatchCommand): OperationResolution;
  transitionRoute(input: OperationRouteCommand): EventRun;
}

export interface CreateOperationEntryOptions extends OperationEntryContext {
  readonly resolver: OperationContentResolver;
  readonly owner: OperationRuntimeService;
  readonly commandCommit?: CommandCommitPort;
  readonly applyReward?: (reward: OperationRewardDef) => AccountSettlement;
}

type OperationRestorePreparation =
  | Extract<OperationRunRestoreResult, { status: 'none' | 'rejected' }>
  | Readonly<{ status: 'prepared'; plan: PreparedOperationRestore }>;

export interface OperationRecovery {
  prepare(snapshot: unknown, activeInit: string | undefined): OperationRestorePreparation;
  install(plan: PreparedOperationRestore): OperationRunRestoreResult;
}

/** Returns the narrow public facade and a separate recovery port for the owning instance. */
export function createOperationEntry(options: CreateOperationEntryOptions): {
  readonly facade: OperationEntryFacade;
  readonly recovery: OperationRecovery;
} {
  const service = new OperationEntryService(options);
  const facade: OperationEntryFacade = Object.freeze({
    start: service.start.bind(service),
    getSnapshot: service.getSnapshot.bind(service),
    getResult: service.getResult.bind(service),
    getView: service.getView.bind(service),
    getAdmissionSummary: service.getAdmissionSummary.bind(service),
    getLaunchEntries: service.getLaunchEntries.bind(service),
    claimOutcomeReward: service.claimOutcomeReward.bind(service),
    createSaveSnapshot: service.createSaveSnapshot.bind(service),
    restoreSaveSnapshot: service.restoreSaveSnapshot.bind(service),
    getLastRestoreResult: service.getLastRestoreResult.bind(service),
    previewIntervention: service.previewIntervention.bind(service),
    reviseIntervention: service.reviseIntervention.bind(service),
    clearIntervention: service.clearIntervention.bind(service),
    commitBeat: service.commitBeat.bind(service),
    previewSceneActionBatch: service.previewSceneActionBatch.bind(service),
    stageSceneActionBatch: service.stageSceneActionBatch.bind(service),
    clearSceneActionBatchDraft: service.clearSceneActionBatchDraft.bind(service),
    commitStagedSceneActionBatch: service.commitStagedSceneActionBatch.bind(service),
    commitSceneActionBatch: service.commitSceneActionBatch.bind(service),
    transitionRoute: service.transitionRoute.bind(service),
  });
  const recovery: OperationRecovery = Object.freeze({
    prepare: service.prepareRestoreSnapshot.bind(service),
    install: service.installPreparedRestore.bind(service),
  });
  return { facade, recovery };
}

class OperationEntryService {
  readonly #admission: OperationParticipantAdmission;
  readonly #owner: OperationRuntimeService;
  readonly #resolver: OperationContentResolver;
  readonly #characterSystem?: CharacterSystem;
  readonly #getState?: () => PlayerState;
  readonly #applyReward?: (reward: OperationRewardDef) => AccountSettlement;
  readonly #commandCommit?: CommandCommitPort;
  #lastRestoreResult: OperationRunRestoreResult | null = null;

  constructor(options: CreateOperationEntryOptions) {
    this.#resolver = options.resolver;
    this.#characterSystem = options.characterSystem;
    this.#getState = options.getState;
    this.#applyReward = options.applyReward;
    this.#commandCommit = options.commandCommit;
    this.#admission = new OperationParticipantAdmission({
      resolver: options.resolver,
      characterSystem: options.characterSystem,
      rosterSystem: options.rosterSystem,
      getState: options.getState,
      resolveStudentPresentation: options.resolveStudentPresentation,
    });
    this.#owner = options.owner;
  }

  start(eventId: string, characterIds: readonly Character[]): EventRun {
    this.assertWriteAvailable();
    const admission = this.#admission.admit(eventId, characterIds);
    return this.startAdmitted(admission);
  }

  private startAdmitted(admission: OperationAdmission): EventRun {
    // Admission-to-Actor materialization finishes before the owner publishes runStarted.
    return this.#owner.start(resolveOperationRunStart(admission));
  }

  getSnapshot(): EventRun | null { return this.#owner.getSnapshot(); }

  getResult(): import('../../contracts/operation/operation').EventResult | null { return this.#owner.getResult(); }

  getView(expectedRunId?: string): OperationView | null { return this.#owner.getView(expectedRunId); }

  getLaunchEntries(): readonly OperationEventLaunchEntry[] {
    const initId = this.#getState?.().activeInit;
    if (!initId || !this.#resolver.listEventIds) return [];
    let eventIds: readonly string[];
    try {
      eventIds = this.#resolver.listEventIds();
    } catch {
      return [];
    }
    const entries: OperationEventLaunchEntry[] = [];
    for (const eventId of eventIds) {
      let resolved: ReturnType<OperationContentResolver['resolve']>;
      try {
        resolved = this.#resolver.resolve(eventId);
      } catch {
        continue;
      }
      if (!resolved || resolved.eventDefinition.initId !== initId) continue;
      const studentParticipants = resolved.participants.filter(
        (participant): participant is Extract<OperationParticipantSpec, { readonly kind: 'student' }> => participant.kind === 'student',
      );
      if (studentParticipants.length === 0 || studentParticipants.some(participant => !participant.profileId)) continue;
      const profilesById = new Map(resolved.studentProfiles.map(profile => [profile.id, profile] as const));
      const selectedProfiles = studentParticipants.map(participant => profilesById.get(participant.profileId!));
      if (selectedProfiles.some(profile => !profile)) continue;
      const characterIds = selectedProfiles.map(profile => profile!.characterId);
      entries.push({
        eventId,
        title: resolved.eventDefinition.title ?? null,
        description: resolved.eventDefinition.description ?? null,
        characterIds,
        admission: this.getAdmissionSummary(eventId, characterIds),
      });
    }
    return entries;
  }

  getAdmissionSummary(eventId: string, characterIds: readonly Character[]): OperationAdmissionSummary {
    const participants = characterIds.map(characterId => ({
      characterId,
      displayName: this.#characterSystem?.get(characterId)?.displayName ?? characterId,
    }));
    try {
      this.#admission.admit(eventId, characterIds);
      return { eventId, participants, available: true, missingCharacterIds: [], unavailableReason: null };
    } catch (error) {
      const diagnostics = error instanceof OperationAdmissionError ? error.diagnostics : [];
      const diagnosticsText = diagnostics.join(' ').toLocaleLowerCase();
      const missingCharacterIds = characterIds.filter(characterId => diagnostics.some(message =>
        message.includes('Character ' + characterId)
        && (message.includes('has no owned Registry Variant') || message.includes('is not unlocked')),
      ));
      const unavailableReason = missingCharacterIds.length > 0
        ? '缺少持有且已解锁的固定队员。'
        : diagnostics.some(message => message.includes('belongs to Init'))
          ? '这场行动只能从夏莱办公室启动。'
          : diagnosticsText.includes('operation content') || diagnosticsText.includes('resolver returned no content')
            ? '事件内容未在当前启用的数据包中。'
            : '固定阵容准入检查未通过。';
      return { eventId, participants, available: false, missingCharacterIds, unavailableReason };
    }
  }

  claimOutcomeReward(input:OperationRunVersionCommand): OperationRewardClaimResult {
    const commit = this.#commandCommit;
    const award = this.#applyReward;
    if (!commit || !award) return rejected('unavailable','OperationRewardNotWritable');
    let replayed:OperationClaimReceipt|undefined;
    const result = commit.execute<OperationClaimReceipt,OperationClaimReceipt>('operation.claim', context=>{
      const plan = this.#owner.prepareOutcomeReward(input);
      if (plan.kind === 'denied') return rejected(plan.reason === 'NoReward' || plan.reason === 'NotTerminal' ? 'denied' : 'conflict',plan.reason,plan.prior);
      if (plan.kind === 'replay') {
        replayed = plan.receipt;
        return rejected('conflict','AlreadyCommitted');
      }
      const prepared = plan.stage(award(plan.reward),context.operationId);
      context.stageOwner(prepared.write);
      return {kind:'ready',result:prepared.receipt};
    });
    if (result.status === 'rejected' && result.reason === 'AlreadyCommitted' && replayed) {
      const found = commit.lookup(replayed.operationId);
      return Object.freeze({status:'committed',operationId:replayed.operationId,result:replayed,replayed:true,
        notificationWarnings:found.state === 'committed' ? found.warnings : []});
    }
    return result;
  }

  createSaveSnapshot(): OperationRunSaveSnapshot | null { return this.#owner.createSaveSnapshot(); }

  getLastRestoreResult(): OperationRunRestoreResult | null { return this.#lastRestoreResult; }

  prepareRestoreSnapshot(value: unknown, activeInit: string | undefined): OperationRestorePreparation {
    if (value === null || value === undefined) return { status: 'none' };
    if (!isRecord(value) || value.format !== 'operation-run-v2' || typeof value.eventId !== 'string' || value.eventId.trim() === ''
      || !Number.isSafeInteger(value.resumeVersion) || (value.resumeVersion as number) < 1
      || !isRecord(value.run) || value.run.eventId !== value.eventId
      || !Array.isArray(value.run.actorStates)) {
      return restoreRejection('invalid-snapshot', 'Operation Run save snapshot has an invalid header or run state');
    }

    const eventId = value.eventId;
    let resolved: ReturnType<OperationContentResolver['resolve']>;
    try {
      resolved = this.#resolver.resolve(eventId);
    } catch (error) {
      return restoreRejection('invalid-content', 'Operation content could not be resolved: ' + errorMessage(error), eventId);
    }
    if (!resolved) return restoreRejection('unknown-event', 'Operation Event is not available in the current Registry: ' + eventId, eventId);
      if (resolved.eventDefinition.id !== eventId) {
      return restoreRejection('invalid-content', 'Operation content resolver returned a different eventId', eventId);
    }
    if (resolved.eventDefinition.resumeVersion !== value.resumeVersion) {
      return restoreRejection('content-version-mismatch', 'Operation Event resumeVersion changed from '
        + value.resumeVersion + ' to ' + String(resolved.eventDefinition.resumeVersion), eventId);
    }
    const requiredInitId = resolved.eventDefinition.initId;
    if (requiredInitId !== undefined && activeInit !== requiredInitId) {
      return restoreRejection('init-mismatch', 'Operation Event requires Init ' + requiredInitId
        + ', saved Init is ' + String(activeInit), eventId);
    }

    let runStart: ReturnType<typeof resolveOperationRunResume>;
    try {
      runStart = resolveOperationRunResume(
        resolved,
        value.run as unknown as EventRun,
        characterId => this.#characterSystem?.exists(characterId as Character) ?? false,
      );
    } catch (error) {
      const message = errorMessage(error);
      const reason: OperationRunRestoreFailureReason = error instanceof StudentOperationProfileResolutionError
        && error.diagnostics.some(diagnostic => diagnostic.includes('unknown Character'))
        ? 'character-missing'
        : 'invalid-content';
      return restoreRejection(reason, message, eventId);
    }

    try {
      return { status: 'prepared', plan: this.#owner.prepareRestoreSnapshot(value, runStart) };
    } catch (error) {
      const reason: OperationRunRestoreFailureReason = error instanceof OperationRuntimeError
        ? 'invalid-run'
        : 'invalid-snapshot';
      return restoreRejection(reason, errorMessage(error), eventId);
    }
  }

  installPreparedRestore(plan: PreparedOperationRestore): OperationRunRestoreResult {
    try {
      const run = this.#owner.installPreparedRestore(plan);
      return this.#lastRestoreResult = { status: 'restored', eventId: run.eventId, runId: run.runId };
    } catch (error) {
      return this.#lastRestoreResult = restoreRejection('invalid-run', errorMessage(error), plan.eventId);
    }
  }

  restoreSaveSnapshot(value: unknown): OperationRunRestoreResult {
    const prepared = this.prepareRestoreSnapshot(value, this.#getState?.()?.activeInit);
    if (prepared.status === 'prepared') return this.installPreparedRestore(prepared.plan);
    return this.#lastRestoreResult = prepared;
  }

  previewIntervention(input: OperationInterventionCommand): OperationInterventionPreview {
    return this.#owner.previewIntervention(input);
  }

  reviseIntervention(input: OperationInterventionCommand): EventRun {
    this.assertWriteAvailable();
    return this.#owner.reviseIntervention(input);
  }

  clearIntervention(input: OperationRunVersionCommand): EventRun {
    this.assertWriteAvailable();
    return this.#owner.clearIntervention(input);
  }

  commitBeat(input: OperationRunVersionCommand): OperationResolution {
    this.assertWriteAvailable();
    return this.#owner.commitBeat(input);
  }

  previewSceneActionBatch(input: OperationSceneActionBatchCommand): OperationSceneActionBatchPreview {
    return this.#owner.previewSceneActionBatch(input);
  }

  stageSceneActionBatch(input: OperationSceneActionBatchCommand): EventRun {
    this.assertWriteAvailable();
    return this.#owner.stageSceneActionBatch(input);
  }

  clearSceneActionBatchDraft(input: OperationDraftCommand): EventRun {
    this.assertWriteAvailable();
    return this.#owner.clearSceneActionBatchDraft(input);
  }

  commitStagedSceneActionBatch(input: OperationDraftCommand): OperationResolution {
    this.assertWriteAvailable();
    return this.#owner.commitStagedSceneActionBatch(input);
  }

  commitSceneActionBatch(input: OperationSceneActionBatchCommand): OperationResolution {
    this.assertWriteAvailable();
    return this.#owner.commitSceneActionBatch(input);
  }

  transitionRoute(input: OperationRouteCommand): EventRun {
    this.assertWriteAvailable();
    return this.#owner.transitionRoute(input);
  }

  private assertWriteAvailable():void {
    const commit = this.#commandCommit;
    if (commit?.isBusy || commit?.isQuarantined) throw new OperationRuntimeError(['Operation command state is not writable']);
  }
}

function restoreRejection(
  reason: OperationRunRestoreFailureReason, message: string, eventId = '',
): Extract<OperationRunRestoreResult, { status: 'rejected' }> {
  return { status: 'rejected', eventId, reason, diagnostics: [message] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function errorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'unknown Operation restore error';
}
