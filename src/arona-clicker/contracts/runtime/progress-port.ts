import type { DurableHead } from '../../../data-services/datapack/adoption-store';
import type { PackConfigurationDraft } from '../../../data-services/datapack/pack-manager';
import type { SaveClock,SessionDomain } from './save-checkpoint';
import type { SaveData } from './save-data';

/** One verified formal slot, never a catalogue of historical revisions. */
export interface SavedProgressSummary {
  readonly identity:DurableHead;
  readonly clock:SaveClock;
  readonly initId?:string;
  readonly areaId?:string;
  readonly initName?:string;
  readonly areaName?:string;
  readonly frames?:number;
  readonly worlds:number;
  readonly selection:PackConfigurationDraft;
  readonly packages:readonly {id:string;name:string;modName:string;version:string;source:'fixed'|'saved'}[];
}
export interface SavedProgressInspection{
  readonly status:'temporary'|'missing'|'saved'|'conflict'|'error';
  readonly canSave:boolean;
  readonly canRestore:boolean;
  readonly summary?:SavedProgressSummary;
  readonly message?:string;
  readonly changedDuringRead?:boolean;
  readonly lastSaveError?:string;
}
export interface RestoredProgressReceipt {
  readonly presentation?:Pick<SaveData,'chatHistories'>;
  readonly holds:readonly {readonly domain:SessionDomain;readonly reason:'missing-content'|'changed-content'}[];
}
/** The one adopted progress slot, exposed separately from game commands. */
export interface RuntimeProgressPort {
  readonly hasPersistentSession:boolean;
  inspectSavedProgress():Promise<SavedProgressInspection>;
  onSavedProgressChange(observer:()=>void):()=>void;
  persistProgress(presented?:Pick<SaveData,'chatHistories'>):Promise<void>;
  restoreProgress(selected?:DurableHead):Promise<RestoredProgressReceipt>;
  resetSavedProgress(selected?:DurableHead):Promise<void>;
}
