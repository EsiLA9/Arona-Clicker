import type { MapContentResolver } from '../../contracts/map/map-content-resolver';
import type {
  MapLastAccepted,
  MapRunPartyMember,
  MapRun,
  MapRunPartyHp,
  MapRunEncounterCommitReceipt,
  MapRunActorResourceBalance,
  MapRunTeamResourceBalance,
  MapRunActiveActivity,
  MapRunEncounterSnapshot,
  MapRunRestoreResult,
  MapRunEncounterActionSettlement,
  MapRunEncounterEnemyActionSettlement,
  MapRunEncounterSourceSettlement,
  MapRunEncounterItemSettlement,
  MapRunEncounterProgramScope,
  MapRunEncounterProgramVisit,
  MapRunFactState,
  MapRunEncounterSchedulerStartSnapshot,
  MapRunEncounterSchedulerTerminal,
  MapRunEncounterExecutionSequenceEntry,
  MapRunCardEffectModifierReceipt,
  MapRunSuccessResult,
  MapRunFailureResult,
  MapRunHandRandomState,
  MapRunEnemyHp,
  MapRunEnemyActorResourceBalance,
  MapRunCandidateSourceSnapshot,
} from '../../contracts/map/map-run';
import type {
  MapRunStatusInstance,
  MapEffectLocalsState,
  MapEffectTraceEntry,
  MapEncounterStatusInstance,
  MapEffectStatusTickTraceEntry,
  MapEffectStatusRemoveTraceEntry,
  MapEffectStatusConsumeTraceEntry,
  MapEffectStatusCategoryRemoveTraceEntry,
  MapEffectRandomState,
  MapEffectShieldLedger,
  MapEffectShieldTraceEntry,
  MapEffectTriggerTraceEntry,
  MapEffectStatusExpiryTriggerTraceEntry,
  MapEffectStatusDamageTriggerTraceEntry,
} from '../../contracts/map/map-effects';
import type { StepDenial } from '../../contracts/runtime/step-retry';

export type ResolvedMap = NonNullable<ReturnType<MapContentResolver['resolve']>>;

export type ResolveCharacterIdForVariant = (variantId: string) => string | null | undefined;

export interface MutableMapRun {
  runId: string;
  step: number;
  lastAccepted: MapLastAccepted | null;
  mapId: string;
  party: MapRunPartyMember[];
  partyAgility?: MapRun['partyAgility'];
  partyHp: MapRunPartyHp[];
  mapRunFacts?: MapRun['mapRunFacts'];
  mapRunStatuses?: MapRunStatusInstance[];
  lastEncounterCommit: MapRunEncounterCommitReceipt | null;
  playerCost: number;
  commitVersion: number;
  actorResources: MapRunActorResourceBalance[];
  teamResources: MapRunTeamResourceBalance[];
  status: MapRun['status'];
  currentNodeId: string;
  visitedNodeIds: string[];
  completedEncounterNodeIds: string[];
  completedActivityIds: string[];
  activeActivity: MapRunActiveActivity | null;
  activeEncounter: MapRunEncounterSnapshot | null;
}

export interface MapRunSlot {
  readonly definition: ResolvedMap;
  readonly run: MutableMapRun;
}

export const preparedMapRestore = Symbol('prepared MapRun restore');

export type PreparedMapRunRestore = Readonly<{
  mapId: string;
  runId: string;
  [preparedMapRestore]: Readonly<{ recipient: object; slot: MapRunSlot }>;
}>;

export type MapRunRestorePreparation =
  | Extract<MapRunRestoreResult, { status: 'none' | 'rejected' }>
  | Readonly<{ status: 'prepared'; plan: PreparedMapRunRestore }>;

export interface MapRunEncounterCommitPlan {
  readonly settlements: readonly MapRunEncounterActionSettlement[];
  readonly enemyActions: readonly MapRunEncounterEnemyActionSettlement[];
  readonly ability: MapRunEncounterSourceSettlement | null;
  readonly item: MapRunEncounterItemSettlement | null;
  readonly playerCostRequired: number;
  readonly actorBalancesAfter: ReadonlyMap<string, number>;
  readonly teamBalancesAfter: ReadonlyMap<string, number>;
  readonly enemyActorBalancesAfter: ReadonlyMap<string, number>;
  readonly enemyTeamBalancesAfter: ReadonlyMap<string, number>;
  readonly partyHpAfter: ReadonlyMap<string, number>;
  readonly enemyHpAfter: ReadonlyMap<string, number>;
  readonly terminal: 'none' | 'victory' | 'failure';
  readonly programReceiptVersion?: 1 | 2;
  readonly executionContractId: 'E1-GROUPED-1' | 'AG-1';
  readonly effectScope?: MapRunEncounterProgramScope;
  readonly programVisits?: readonly MapRunEncounterProgramVisit[];
  readonly plannedLocals?: MapEffectLocalsState;
  readonly effectTrace?: readonly MapEffectTraceEntry[];
  readonly statusReceiptVersion?: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  readonly plannedStatuses?: readonly MapEncounterStatusInstance[];
  readonly statusTrace?: readonly MapEffectStatusTickTraceEntry[];
  readonly plannedMapRunStatuses?: readonly MapRunStatusInstance[];
  readonly statusRemoveTrace?: readonly MapEffectStatusRemoveTraceEntry[];
  readonly statusConsumeTrace?: readonly MapEffectStatusConsumeTraceEntry[];
  readonly statusCategoryRemoveTrace?: readonly MapEffectStatusCategoryRemoveTraceEntry[];
  readonly plannedMapRunFacts?: MapRunFactState;
  readonly plannedEffectRandomState?: MapEffectRandomState;
  readonly schedulerFormatVersion?: 5 | 6 | 7;
  readonly shieldReceiptVersion?: 1;
  readonly shieldStart?: MapEffectShieldLedger;
  readonly plannedShields?: MapEffectShieldLedger;
  readonly shieldTrace?: readonly MapEffectShieldTraceEntry[];
  readonly triggerReceiptVersion?: 1 | 2 | 3 | 4;
  readonly triggerTrace?: readonly MapEffectTriggerTraceEntry[];
  readonly statusExpiryTriggerTrace?: readonly MapEffectStatusExpiryTriggerTraceEntry[];
  readonly statusDamageTriggerTrace?: readonly MapEffectStatusDamageTriggerTraceEntry[];
  readonly schedulerStartSnapshot?: MapRunEncounterSchedulerStartSnapshot;
  readonly schedulerTerminal?: MapRunEncounterSchedulerTerminal;
  readonly executionSequence?: readonly MapRunEncounterExecutionSequenceEntry[];
  readonly cardEffectModifierReceipts?: readonly MapRunCardEffectModifierReceipt[];
}

/** Opaque detached result of preparing one Encounter Commit. */
export interface PreparedMapRunEncounterCommit {
  readonly snapshot: MapRun;
  readonly replayed: boolean;
  readonly itemId: string | null;
}

export interface PreparedMapRunEncounterCommitState {
  readonly snapshot: MapRun;
  readonly itemId: string | null;
  readonly baseSlot: MapRunSlot | null;
  readonly nextSlot: MapRunSlot | null;
  readonly result: MapRunSuccessResult | null;
  readonly failureResult: MapRunFailureResult | null;
  readonly terminalSlot: MapRunSlot | null;
  readonly baseTerminal: MapRunSlot | null;
  readonly replayed: boolean;
  installed: boolean;
}

export interface CreateEncounterSnapshotOptions {
  readonly round?: number;
  readonly randomState?: MapRunHandRandomState;
  readonly retainedEnemies?: readonly MapRunEnemyHp[];
  readonly retainedEnemyActorResources?: readonly MapRunEnemyActorResourceBalance[];
  readonly retainedEnemyTeamResources?: readonly MapRunTeamResourceBalance[];
  readonly activityId?: string;
  readonly retainedLocals?: MapRunEncounterSnapshot['locals'];
  readonly retainedStatuses?: readonly MapEncounterStatusInstance[];
  readonly retainedEffectRandomState?: MapEffectRandomState;
  readonly retainedShields?: MapEffectShieldLedger;
  readonly retainedCandidateSourceSnapshot?: MapRunCandidateSourceSnapshot;
  readonly candidateSourceFacts?: MapRunFactState;
}

export interface EnteredNodeState {
  readonly activeActivity: MapRunActiveActivity | null;
  readonly activeEncounter: MapRunEncounterSnapshot | null;
}

export interface ActivityAdvanceResult {
  readonly run: MutableMapRun;
  readonly success: boolean;
  readonly nodeCompleted: boolean;
}

export type SettlementActor = { readonly kind: 'partyCharacter' | 'enemy'; readonly id: string } | null;

export type SettlementUnitTarget = { readonly kind: 'partyCharacter' | 'enemy'; readonly id: string } | null;

export class MapRunError extends Error {
  constructor(readonly diagnostics: readonly string[], readonly reason?: StepDenial) {
    super(diagnostics.join('; '));
    this.name = 'MapRunError';
  }
}
