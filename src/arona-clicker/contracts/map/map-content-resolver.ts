import type { FieldTripMapDef } from '../../../data-services/contracts/field-trip';

/** Resolves Runtime map content from definitions already admitted by the Registry. */
export interface MapContentResolver {
  /** Returns the current authored sequential route or null when unknown. */
  resolveFieldTrip(mapId:string):FieldTripMapDef|null;
}
