import type { FieldTripRun } from '../map/field-trip';

/** One world-owned MapRun checkpoint; older v2 shapes are accepted only at the restore boundary. */
export interface FieldTripAccepted {readonly revision:number;readonly operationId:string;readonly destination?:string}
export interface FieldTripCheckpoint {
  readonly format:'map-run-v3';
  readonly mapId:string;
  readonly resumeVersion:number;
  readonly run:FieldTripRun;
  readonly accepted?:FieldTripAccepted;
  readonly scenario?:never;
}
export type MapCheckpoint = FieldTripCheckpoint | {readonly format:'map-run-v2';readonly mapId:string;readonly resumeVersion:number;readonly run:unknown};
