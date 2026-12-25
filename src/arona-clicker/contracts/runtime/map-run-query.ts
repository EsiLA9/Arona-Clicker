import type { FieldTripRun, FieldTripSeat } from '../map/field-trip';
import type { MapActionRelation, MapDeclaredEffectSummary } from '../map/map-relations';
import type { MapRunCardInstance, MapRunCardRef } from '../map/map-cards';
import type { MapEntryView } from '../map/map-entry';
import type { MapRun, MapRunActionOverride, MapRunEncounterProgramScope, MapRunEncounterProgramVisit, MapRunEncounterDraftToken, MapRunFailureResult, MapRunEncounterSourcePreview, MapRunEncounterSourceTarget, MapRunEncounterHpChange, MapRunEncounterExecutionSequenceEntry, MapRunCardEffectModifierReceipt, MapRunEncounterSettlementResourceChange, MapRunSuccessResult } from '../map/map-run';
import type { MapEffectLocalsState, MapEffectStatusTickTraceEntry, MapEffectTraceEntry, MapEffectStatusRemoveTraceEntry, MapEffectStatusConsumeTraceEntry, MapEffectStatusCategoryRemoveTraceEntry, MapEffectShieldTraceEntry, MapEffectTriggerTraceEntry, MapEffectStatusExpiryTriggerTraceEntry, MapEffectStatusDamageTriggerTraceEntry, MapEncounterStatusInstance, MapRunStatusInstance } from '../map/map-effects';
import type { GameplayMapEffectConditionDef } from '../../../data-services/contracts/gameplay-map-effects';

/** Detached presentation facts for the Encounter currently blocking Map movement. */
export interface MapEncounterStatusView {
  /** Stable per-holder identity; includes the declaration source and Action. */
  readonly key: string;
  readonly statusId: string;
  readonly name: string;
  readonly stacks: number;
  readonly remainingRounds: number;
  /** Defense Status explanation; omitted for Status kinds without fixed damage reduction. */
  readonly damageReductionPerStack?: number;
}

export interface MapEncounterQueryView {
  readonly mapId: string;
  readonly nodeId: string;
  readonly activityId?: string;
  readonly title: string;
  readonly description?: string;
  readonly completion?: { readonly kind: 'manual'; readonly label: string } | {
    readonly kind: 'condition';
    readonly label: string;
    /** The declaration and current locals are facts; the ReadModel does not evaluate completion. */
    readonly condition: GameplayMapEffectConditionDef;
    readonly locals?: MapEffectLocalsState;
  };
  /** Current Encounter round; present only for an active Encounter. */
  readonly round?: number;
  /** Declared finite round count for a Rest Encounter. */
  readonly rounds?: number;
  readonly partyHp: readonly { readonly characterId: string; readonly currentHp: number; readonly maxHp: number; readonly shield: number; readonly statuses?: readonly MapEncounterStatusView[] }[];
  readonly enemies: readonly { readonly enemyId: string; readonly currentHp: number; readonly maxHp: number; readonly shield: number; readonly statuses?: readonly MapEncounterStatusView[] }[];
}

/** Display-only Node facts projected for a MapRun Workspace. */
export interface MapWorkspaceNodeView {
  readonly id: string;
  readonly title: string;
  readonly description?: string;
  readonly hasEncounter: boolean;
  /** Ordered activity labels for a multi-activity Node; omitted for legacy content. */
  readonly activityTitles?: readonly string[];
}

/** Runtime-evaluated, read-only Edge gate shown to the player. */
export type MapWorkspaceEdgeConditionView =
  | { readonly kind: 'teamResourceAtLeast'; readonly resourceId: string; readonly amount: number; readonly satisfied: boolean }
  | { readonly kind: 'counter'; readonly counterId: string; readonly comparison: 'eq' | 'lt' | 'lte' | 'gt' | 'gte'; readonly value: number; readonly satisfied: boolean }
  | { readonly kind: 'flag'; readonly flagId: string; readonly value: boolean; readonly satisfied: boolean };

/** Display-only directed Edge projected for a MapRun Workspace. */
export interface MapWorkspaceEdgeView {
  readonly fromNodeId: string;
  readonly toNodeId: string;
  /** Present only for a condition-gated Edge. */
  readonly condition?: MapWorkspaceEdgeConditionView;
}

/** Detached subset of the resolved Map definition needed by the UI. */
export interface MapWorkspaceMapView {
  readonly id: string;
  readonly name: string;
  readonly startNodeId: string;
  readonly exitNodeIds: readonly string[];
  readonly nodes: readonly MapWorkspaceNodeView[];
  readonly edges: readonly MapWorkspaceEdgeView[];
}

/** One fixed-order activity of the current Node as seen by the player. */
export interface MapWorkspaceActivityView {
  readonly activityId: string;
  readonly title: string;
  readonly kind: 'battle' | 'rest' | 'encounter' | 'shop';
  readonly index: number;
  readonly total: number;
  readonly completed: boolean;
  readonly active: boolean;
}

/** One shop offer with Runtime-computed affordability. */
export interface MapWorkspaceShopOfferView {
  readonly offerId: string;
  readonly name: string;
  readonly description?: string;
  readonly costs: readonly { readonly resourceId: string; readonly amount: number }[];
  readonly effects: readonly { readonly resourceId: string; readonly amount: number }[];
  readonly heal: { readonly characterId: string; readonly amount: number } | null;
  readonly canPurchase: boolean;
}

/** Detached Shop activity projection for the active MapRun. */
export interface MapWorkspaceShopView {
  readonly nodeId: string;
  readonly activityId: string;
  readonly title: string;
  readonly description?: string;
  readonly draftVersion: number;
  readonly offers: readonly MapWorkspaceShopOfferView[];
  readonly lastPurchase: { readonly offerId: string; readonly requestId: string } | null;
}

/** Detached display facts for one Map-local reusable Action. */
export interface MapWorkspaceActionView {
  readonly actionId: string;
  readonly name: string;
  readonly description?: string;
  readonly targetKind: 'none' | 'self' | 'partyCharacter' | 'enemy' | 'card';
  readonly costs: readonly {
    readonly scope: 'actor' | 'team';
    readonly resourceId: string;
    readonly amount: number;
  }[];
  /** E1 declarations, resolved for this source/primary/scope; never an execution result. */
  readonly declaredEffects?: readonly MapDeclaredEffectSummary[];
}

/** One fixed-party member's full Hand and effective Prepared Action / Target. */
export interface MapWorkspacePreparedActionView {
  readonly characterId: string;
  readonly hand: readonly MapWorkspaceActionView[];
  readonly naturalAction: MapWorkspaceActionView | null;
  readonly preparedAction: MapWorkspaceActionView | null;
  readonly targetKind: 'none' | 'self' | 'partyCharacter' | 'enemy' | 'card' | null;
  readonly legalTargetCards?: readonly MapRunCardRef[];
  /** Read-only candidate amount changes for a currently prepared CardRef modifier source. */
  readonly cardEffectModifierPreviews?: readonly {
    readonly targetCardRef: MapRunCardRef;
    readonly op: 'damage' | 'heal';
    readonly delta: number;
  }[];
  readonly targetCard?: MapRunCardRef | null;
  readonly legalTargetCharacterIds: readonly string[];
  readonly legalTargetEnemyIds: readonly string[];
  readonly targetCharacterId: string | null;
  readonly targetEnemyId: string | null;
  readonly additionalTargetKind?: 'partyCharacter' | 'enemy';
  readonly additionalTargetCharacterId?: string | null;
  readonly additionalTargetEnemyId?: string | null;
  readonly legalAdditionalTargetCharacterIds?: readonly string[];
  readonly legalAdditionalTargetEnemyIds?: readonly string[];
  readonly additionalTargetSelectionRequired?: boolean;
  readonly targetSelectionRequired: boolean;
  readonly overrideKind: MapRunActionOverride['kind'] | null;
  readonly playerCost: 0 | 1;
}

/** One Enemy's read-only Hand-first action and automatic target. */
export interface MapWorkspacePreparedEnemyActionView {
  readonly enemyId: string;
  readonly hand: readonly MapWorkspaceActionView[];
  readonly naturalAction: MapWorkspaceActionView | null;
  readonly targetKind: 'none' | 'self' | 'partyCharacter' | 'enemy' | 'card' | null;
  readonly legalTargetCards?: readonly MapRunCardRef[];
  readonly targetCard?: MapRunCardRef | null;
  readonly legalTargetCharacterIds: readonly string[];
  readonly legalTargetEnemyIds: readonly string[];
  readonly targetCharacterId: string | null;
  readonly targetEnemyId: string | null;
  readonly targetSelectionRequired: false;
  readonly skipReason?: 'noLegalTarget';
}

/** A legal Hand-out candidate with Runtime-computed affordability. */
export interface MapWorkspacePlayerCommandOptionView {
  readonly characterId: string;
  readonly action: MapWorkspaceActionView;
  readonly playerCost: 1;
  readonly canPayPlayerCost: boolean;
  readonly canPayActionCosts: boolean;
}

/** Read-only full-round Commit readiness produced by the MapRun Owner's shared preflight. */
export interface MapWorkspaceCommitPreviewView {
  readonly canCommit: boolean;
  readonly schedulerTerminal?: import('../map/map-run').MapRunEncounterSchedulerTerminal;
  readonly playerCostRequired: number | null;
  readonly diagnostics: readonly string[];
  readonly settlements?: readonly MapWorkspaceActionSettlementView[] | null;
  readonly enemyActions: readonly MapWorkspaceEnemyActionSettlementView[] | null;
  readonly activityId?: string;
  readonly programReceiptVersion?: 1 | 2;
  readonly executionContractId?: 'E1-GROUPED-1' | 'AG-1';
  /** Owner-authored AG-1 order with display names resolved by the ReadModel. */
  readonly executionSequence?: readonly MapWorkspaceExecutionSequenceEntryView[];
  readonly effectScope?: MapRunEncounterProgramScope;
  readonly programVisitCount?: number;
  readonly programVisits?: readonly MapRunEncounterProgramVisit[];
  readonly plannedLocals?: MapEffectLocalsState;
  readonly effectTrace?: readonly MapEffectTraceEntry[];
  readonly cardEffectModifierReceipts?: readonly MapRunCardEffectModifierReceipt[];
  readonly statusReceiptVersion?: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  readonly plannedStatuses?: readonly MapEncounterStatusInstance[];
  readonly plannedMapRunStatuses?: readonly MapRunStatusInstance[];
  readonly statusTrace?: readonly MapEffectStatusTickTraceEntry[];
  readonly statusConsumeTrace?: readonly MapEffectStatusConsumeTraceEntry[];
  readonly statusCategoryRemoveTrace?: readonly MapEffectStatusCategoryRemoveTraceEntry[];
  readonly triggerReceiptVersion?: 1 | 2 | 3 | 4;
  readonly triggerTrace?: readonly MapEffectTriggerTraceEntry[];
  readonly statusExpiryTriggerTrace?: readonly MapEffectStatusExpiryTriggerTraceEntry[];
  readonly statusDamageTriggerTrace?: readonly MapEffectStatusDamageTriggerTraceEntry[];
}

/** Detached AG-1 sequence row plus display-only labels; the sequence itself remains Owner ordered. */
export interface MapWorkspaceExecutionSequenceEntryView extends MapRunEncounterExecutionSequenceEntry {
  readonly sourceId: string | null;
  readonly actionName: string;
}

export interface MapWorkspaceActionSettlementView {
  readonly characterId: string;
  readonly action: MapWorkspaceActionView | null;
  readonly targetCharacterId: string | null;
  readonly targetEnemyId: string | null;
  readonly targetCard?: MapRunCardRef;
  readonly skipReason?: 'noLegalTarget';
  readonly overrideKind: MapRunActionOverride['kind'] | null;
  readonly playerCostSpent: 0 | 1;
  readonly scostCost?: { readonly original: number; readonly discount: number; readonly paid: number };
  readonly resourceChanges: readonly MapRunEncounterSettlementResourceChange[];
  readonly hpChanges: readonly MapRunEncounterHpChange[];
}

/** Readable Enemy action plan or receipt row. */
export interface MapWorkspaceEnemyActionSettlementView {
  readonly enemyId: string;
  readonly action: MapWorkspaceActionView | null;
  readonly targetCharacterId: string | null;
  readonly targetEnemyId: string | null;
  readonly targetCard?: MapRunCardRef;
  readonly scostCost?: { readonly original: number; readonly discount: number; readonly paid: number };
  readonly skipReason?: 'defeated' | 'noLegalTarget' | 'unaffordable' | 'roundEnded';
  readonly resourceChanges: readonly MapRunEncounterSettlementResourceChange[];
  readonly hpChanges: readonly MapRunEncounterHpChange[];
}

/** Readable latest result, scoped to its original Encounter/activity. */
export interface MapWorkspaceRecentCommitView {
  readonly requestId: string;
  readonly commandVersion: number;
  readonly resultingCommitVersion: number;
  readonly nodeId: string;
  readonly activityId?: string;
  readonly round: number;
  readonly draftVersion: number;
  readonly settlements: readonly MapWorkspaceActionSettlementView[];
  readonly ability: {
    readonly action: MapWorkspaceActionView | null;
    readonly target: MapRunEncounterSourceTarget;
    readonly playerCostSpent: 1;
    readonly resourceChanges?: readonly MapRunEncounterSettlementResourceChange[];
    readonly hpChanges: readonly MapRunEncounterHpChange[];
  } | null;
  readonly item: {
    readonly itemName: string;
    readonly action: MapWorkspaceActionView | null;
    readonly target: MapRunEncounterSourceTarget;
    readonly consumedCount: 1;
    readonly resourceChanges?: readonly MapRunEncounterSettlementResourceChange[];
    readonly hpChanges: readonly MapRunEncounterHpChange[];
  } | null;
  readonly enemyActions: readonly MapWorkspaceEnemyActionSettlementView[];
  readonly programReceiptVersion?: 1 | 2;
  readonly executionContractId?: 'E1-GROUPED-1' | 'AG-1';
  readonly executionSequence?: readonly MapWorkspaceExecutionSequenceEntryView[];
  readonly effectScope?: MapRunEncounterProgramScope;
  readonly programVisitCount?: number;
  readonly programVisits?: readonly MapRunEncounterProgramVisit[];
  readonly plannedLocals?: MapEffectLocalsState;
  readonly effectTrace?: readonly MapEffectTraceEntry[];
  readonly cardEffectModifierReceipts?: readonly MapRunCardEffectModifierReceipt[];
  readonly statusReceiptVersion?: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  readonly plannedStatuses?: readonly MapEncounterStatusInstance[];
  readonly plannedMapRunStatuses?: readonly MapRunStatusInstance[];
  readonly statusTrace?: readonly MapEffectStatusTickTraceEntry[];
  readonly statusRemoveTrace?: readonly MapEffectStatusRemoveTraceEntry[];
  readonly statusConsumeTrace?: readonly MapEffectStatusConsumeTraceEntry[];
  readonly statusCategoryRemoveTrace?: readonly MapEffectStatusCategoryRemoveTraceEntry[];
  readonly shieldReceiptVersion?: 1;
  readonly shieldTrace?: readonly MapEffectShieldTraceEntry[];
  readonly triggerReceiptVersion?: 1 | 2 | 3 | 4;
  readonly triggerTrace?: readonly MapEffectTriggerTraceEntry[];
  readonly statusExpiryTriggerTrace?: readonly MapEffectStatusExpiryTriggerTraceEntry[];
  readonly statusDamageTriggerTrace?: readonly MapEffectStatusDamageTriggerTraceEntry[];
}

/** Complete detached action / target / Commit projection for one active Encounter. */
export interface MapRunEncounterWorkspaceView {
  readonly nodeId: string;
  readonly round: number;
  readonly draft: MapRunEncounterDraftToken;
  readonly overrides: readonly MapRunActionOverride[];
  readonly preparedActions: readonly MapWorkspacePreparedActionView[];
  readonly preparedEnemyActions: readonly MapWorkspacePreparedEnemyActionView[];
  readonly playerCommandOptions: readonly MapWorkspacePlayerCommandOptionView[];
  readonly commitPreview: MapWorkspaceCommitPreviewView;
  readonly recentCommit: MapWorkspaceRecentCommitView | null;
}

/** One detached ReadModel snapshot for rendering the current Map / Encounter. */
export interface MapRunActiveWorkspaceView {
  readonly kind: 'active';
  /** Live domain cards; display copies and unselected command offers do not add objects. */
  readonly cards: readonly MapRunCardInstance[];
  /** Current preparation relationships; actual results remain in Commit receipts. */
  readonly relations: readonly MapActionRelation[];
  readonly run: MapRun;
  readonly map: MapWorkspaceMapView;
  readonly currentEncounter: MapEncounterQueryView | null;
  /** Fixed-order activity progress of the current Node; empty for legacy Nodes. */
  readonly activities: readonly MapWorkspaceActivityView[];
  /** Present only while a Shop activity is active. */
  readonly shop: MapWorkspaceShopView | null;
  readonly actionPreview: MapRunEncounterWorkspaceView | null;
  /** Current Encounter's actorless Ability / Item candidates and Item condition view. */
  readonly sourcePreview: MapRunEncounterSourcePreview | null;
}

export interface MapRunSuccessWorkspaceView {
  readonly kind: 'success';
  readonly result: MapRunSuccessResult;
}

export interface MapRunFailureWorkspaceView {
  readonly kind: 'failure';
  readonly result: MapRunFailureResult;
  readonly map: MapWorkspaceMapView;
  readonly failedNodeTitle: string;
  readonly partyHp: readonly { readonly characterId: string; readonly currentHp: 0; readonly maxHp: number }[];
}

export type MapRunWorkspaceView = MapRunActiveWorkspaceView | MapRunSuccessWorkspaceView | MapRunFailureWorkspaceView;

/** Read-only facade over the GameInstance-owned MapRunService. */
export interface MapRunQuery {
  getFieldTrip(runId?:string):FieldTripRun|null;
  getFieldTripParty(mapId?:string):readonly FieldTripSeat[];

  /** Detached, read-only preview for the explicit pre-entry / re-entry workspace. */
  getEntryView(mapId: string): MapEntryView;
  getCards(runId: string): readonly MapRunCardInstance[];
  resolveCardReference(ref: MapRunCardRef): MapRunCardInstance | null;
  /** Hypothetical replacement, validated by the Owner without changing the draft. */
  previewReplacement(runId: string, characterId: string, actionId: string, draft: MapRunEncounterDraftToken): readonly MapActionRelation[];
  getSnapshot(): MapRun | null;
  getResult(runId: string): MapRunSuccessResult | null;
  getFailureResult(runId: string): MapRunFailureResult | null;
  getCurrentEncounter(): MapEncounterQueryView | null;
  getWorkspaceView(runId: string): MapRunWorkspaceView | null;
  getFailureWorkspaceView(runId: string): MapRunFailureWorkspaceView | null;
  previewSources(runId: string): MapRunEncounterSourcePreview | null;
}

/** UI 控制器最终应依赖的运行时命令集合；迁移期由 Runtime 直接实现。 */
