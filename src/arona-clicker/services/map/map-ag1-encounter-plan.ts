import type { MapRunSlot, MapRunEncounterCommitPlan } from './map-run-model';
import { prepareAg1Round } from './map-ag1-round-preparation';
import { createAg1EffectLedger } from './map-ag1-effect-ledger';
import { runAg1Sources } from './map-ag1-source-schedule';

/** Sequential AG-1 planner. All mutable ledgers are detached from the live MapRun. */
export function resolveAg1EncounterCommitPlan(slot: MapRunSlot): MapRunEncounterCommitPlan {
  const prepared = prepareAg1Round(slot);
  const ledger = createAg1EffectLedger(slot, prepared);
  const scheduled = runAg1Sources(slot, prepared, ledger);
  return ledger.finishRound(scheduled);
}
