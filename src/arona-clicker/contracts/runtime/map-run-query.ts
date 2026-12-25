import type { FieldTripRun,FieldTripSeat } from '../map/field-trip';

/** Detached read paths for the sole world-owned journey. Reads do not prepare new cards. */
export interface MapRunQuery {
  getFieldTrip(runId?:string):FieldTripRun|null;
  getFieldTripParty(mapId?:string,variantId?:string):readonly FieldTripSeat[];
  getHeldFieldTrip():readonly {domain:'map'|'operation';key:string}[];
}
