import type {
  OperationActorInitialization,
  OperationStudentProfileSnapshot,
  OperationRunStatus,
  OperationClaimReceipt,
  OperationCharacterHandSnapshot,
  EventRun,
  OperationLocationEntryCostRecord,
  OperationLastAccepted,
  OperationTacticalRandomState,
  OperationEventDef,
  OperationBoundedValueDef,
  OperationActorDef,
  OperationTeamDef,
  OperationPlayerSceneCardInstanceDef,
  OperationRunStartInput,
  EventResult,
} from '../../contracts/operation/operation';
import type { OperationSceneActionBatchDraft } from '../../contracts/operation/operation-scene-action';
import type { PreparedBeat, OperationInterventionDraft } from '../../contracts/operation/operation-beat';
import type {
  OperationResolution,
  OperationResolutionTrustedContent,
} from '../../contracts/operation/operation-resolution';
import type { StepDenial } from '../../contracts/runtime/step-retry';

export interface MutableActorState {
  id: string;
  type: string;
  displayName: string;
  avatarRef: string | null;
  hp: number;
  positionId?: string;
  maxHp: number;
  resources: Record<string, number>;
  participantKind?: OperationActorInitialization['participantKind'];
  characterId?: string;
  profile?: OperationStudentProfileSnapshot;
  factionId?: string;
  teamId?: string;
}

interface MutableLocationProgress {
  visitCount: number;
  completed: boolean;
  beatCount: number;
  sceneActionBatchesUsed?: number;
  completedSceneIds?: string[];
  sceneActionBatchesUsedByScene?: Record<string, number>;
  result: 'success' | 'partialSuccess' | 'failure' | null;
}

export interface MutableRun {
  runId: string;
  eventId: string;
  status: OperationRunStatus;
  rewardClaim: OperationClaimReceipt | null;
  currentLocationId: string;
  eventState: {
    tracks: Record<string, number>;
    knownFactIds: string[];
    heldItemIds: string[];
  };
  actorStates: MutableActorState[];
  characterHands: Record<string, OperationCharacterHandSnapshot>;
  teamStates: { id: string; resources: Record<string, number> }[];
  playerRouteState: {
    playerCost: number;
    cards: { drawPile: string[]; hand: string[]; discard: string[] };
  };
  locationProgress: Record<string, MutableLocationProgress>;
  routeHistory: EventRun['routeHistory'][number][];
  locationEntryCostHistory?: OperationLocationEntryCostRecord[];
  pendingSceneActionBatch: OperationSceneActionBatchDraft | null;
  planVersion: number;
  lastAccepted: OperationLastAccepted | null;
  beatIndex: number;
  preparedBeat: PreparedBeat | null;
  interventionDraft: OperationInterventionDraft | null;
  resolutions: OperationResolution[];
  timelineSequence: number;
  resolutionSequence: number;
  random: OperationTacticalRandomState;
}

export interface RunRules {
  readonly definition: OperationEventDef;
  readonly tracks: ReadonlyMap<string, OperationBoundedValueDef>;
  readonly facts: ReadonlySet<string>;
  readonly items: ReadonlySet<string>;
  readonly actors: ReadonlyMap<string, OperationActorDef>;
  readonly teams: ReadonlyMap<string, OperationTeamDef>;
  readonly deckCounts: ReadonlyMap<string, number>;
  readonly cardInstances: readonly OperationPlayerSceneCardInstanceDef[];
  readonly cardInstancesById: ReadonlyMap<string, OperationPlayerSceneCardInstanceDef>;
  readonly maxHandSize: number;
  readonly locationEntryDraw: number;
  readonly tacticalContent: OperationResolutionTrustedContent | null;
  readonly operationCardPools: OperationRunStartInput['operationCardPools'];
  readonly operationStrategyProfiles: OperationRunStartInput['operationStrategyProfiles'];
}

export interface RunSlot {
  rules: RunRules;
  run: MutableRun;
  result: EventResult | null;
}

export function deepCopy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child);
  }
  return value;
}

export function frozenCopy<T>(value: T): T {
  return deepFreeze(deepCopy(value));
}

export function advanceTimelineSequence(run: MutableRun): number {
  if (!Number.isSafeInteger(run.timelineSequence) || run.timelineSequence >= Number.MAX_SAFE_INTEGER) {
    throw new OperationRuntimeError(['timelineSequence cannot advance safely']);
  }
  run.timelineSequence += 1;
  return run.timelineSequence;
}

export function advancePlanVersion(run: MutableRun): number {
  if (!Number.isSafeInteger(run.planVersion) || run.planVersion >= Number.MAX_SAFE_INTEGER) {
    throw new OperationRuntimeError(['planVersion cannot advance without overflowing a safe integer']);
  }
  return run.planVersion + 1;
}

export function isInBounds(value: unknown, bounds: OperationBoundedValueDef): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= bounds.min && value <= bounds.max;
}

export class OperationRuntimeError extends Error {
  constructor(readonly diagnostics: readonly string[], readonly reason?: StepDenial|'DraftChanged') {
    super(diagnostics.join('; '));
    this.name = 'OperationRuntimeError';
  }
}
