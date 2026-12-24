import type { MapRunEncounterActionSettlement, MapRunEncounterEnemyActionSettlement, MapRunEncounterSourceSettlement,
  MapRunEncounterItemSettlement, MapRunEncounterExecutionSequenceEntry, MapRunEncounterSchedulerTerminal, MapRunCardEffectModifierReceipt } from '../../contracts/map/map-run';
import type { MapRunEncounterCommitPlan } from './map-run-model';

/** Returned only after the interleaved source queue has been traversed in order. */
export interface Ag1SourceOutcome {
  readonly partySettlements: ReadonlyMap<string, MapRunEncounterActionSettlement>;
  readonly enemySettlements: ReadonlyMap<string, MapRunEncounterEnemyActionSettlement>;
  readonly abilitySettlement: MapRunEncounterSourceSettlement | null;
  readonly itemSettlement: MapRunEncounterItemSettlement | null;
  readonly playerCostRequired: number;
  readonly sequence: readonly MapRunEncounterExecutionSequenceEntry[];
  readonly terminal: MapRunEncounterCommitPlan['terminal'];
  readonly schedulerTerminal: MapRunEncounterSchedulerTerminal;
  readonly modifierReceipts: readonly MapRunCardEffectModifierReceipt[];
}
