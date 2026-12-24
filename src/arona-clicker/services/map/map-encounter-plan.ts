import { MapRunError, type MapRunSlot, type MapRunEncounterCommitPlan } from './map-run-model';
import { resolveAg1EncounterCommitPlan } from './map-ag1-encounter-plan';
import { resolveGroupedEncounterCommitPlan } from './map-grouped-encounter-plan';

export function resolveEncounterCommitPlan(slot: MapRunSlot): MapRunEncounterCommitPlan {
  switch (slot.definition.executionContractId) {
    case 'AG-1': return resolveAg1EncounterCommitPlan(slot);
    case 'E1-GROUPED-1': return resolveGroupedEncounterCommitPlan(slot);
    default: throw new MapRunError(['InvalidMapExecutionContract']);
  }
}
