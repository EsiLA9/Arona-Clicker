import type { FieldTripRun, FieldTripSeat } from '../../contracts/map/field-trip';
import type { FieldTripDef } from '../../../data-services/contracts/field-trip';
import { beginFieldTrip, chooseFieldTripTarget, chooseFieldTripCard, moveFieldTripSeat, advanceFieldTrip, checkFieldTripSave } from './field-trip';
import type { FieldTripCheckpoint, FieldTripAccepted } from '../../contracts/runtime/field-trip-checkpoint';
import type { MapContentResolver } from '../../contracts/map/map-content-resolver';
/** The sole, world-owned Gameplay B run. No PlayerState, old graph, or second executor. */
export class MapRunService {
  private closed=false;
  private restoreRecipient:object={};
  constructor(private readonly resolver:MapContentResolver){}
  dispose():void{this.closed=true;this.fieldTrip=null;this.restoreRecipient={};}
  private fieldTrip: {readonly definition:FieldTripDef;readonly resumeVersion:number;readonly run:FieldTripRun;readonly accepted?:FieldTripAccepted} | null = null;

  getFieldTrip(runId?:string):FieldTripRun|null {
    const trip=this.fieldTrip?.run;
    return trip && (runId===undefined || trip.runId===runId) ? structuredClone(trip) : null;
  }

  /** Make a detached write with one identity check. The caller installs it through CommandCommit. */
  prepareFieldTripStart(mapId:string, party:readonly FieldTripSeat[]) {
    if (this.closed || this.fieldTrip) throw new Error('已有旅程，请先返回或结束它。');
    const map=this.resolver.resolveFieldTrip(mapId);
    if (!map?.fieldTrip || !Number.isSafeInteger(map.resumeVersion) || map.resumeVersion<1) throw new Error('旅程内容不可用。');
    const seed=globalThis.crypto.getRandomValues(new Uint32Array(1))[0]!;
    const run=beginFieldTrip(map.fieldTrip,mapId,'map-run-'+globalThis.crypto.randomUUID(),party,seed);
    return {result:structuredClone(run),preflight:()=>!this.closed&&!this.fieldTrip,
      install:()=>{this.fieldTrip={definition:map.fieldTrip!,resumeVersion:map.resumeVersion,run};this.restoreRecipient={};}};
  }

  prepareFieldTripChange(runId:string,change:(definition:FieldTripDef,run:FieldTripRun)=>FieldTripRun,accepted?:FieldTripAccepted) {
    const current=this.fieldTrip;
    if (this.closed||!current||current.run.runId!==runId) throw new Error('旅程已变化，请刷新。');
    const run=change(current.definition,current.run);
    return {result:structuredClone(run),preflight:()=>!this.closed&&this.fieldTrip===current,
      install:()=>{if(run!==current.run)this.fieldTrip={...current,run,accepted};}};
  }

  prepareFieldTripAim(runId:string,revision:number,cardId:string,targetId:string) {
    return this.prepareFieldTripChange(runId,(def,run)=>chooseFieldTripTarget(def,run,revision,cardId,targetId));
  }
  prepareFieldTripMove(runId:string,revision:number,characterId:string,row:'front'|'back') {
    return this.prepareFieldTripChange(runId,(def,run)=>moveFieldTripSeat(def,run,revision,characterId,row));
  }
  prepareFieldTripSwap(runId:string,revision:number,cardId:string,actionId:string) {
    return this.prepareFieldTripChange(runId,(def,run)=>chooseFieldTripCard(def,run,revision,cardId,actionId));
  }
  replayFieldTripAdvance(runId:string,revision:number,destination?:string) {
    const current=this.fieldTrip;
    return current?.run.runId===runId && current.accepted?.revision===revision && current.accepted.destination===destination
      ? {result:structuredClone(current.run),operationId:current.accepted.operationId} : null;
  }
  prepareFieldTripAdvance(runId:string,revision:number,operationId:string,destination?:string) {
    return this.prepareFieldTripChange(runId,(def,run)=>advanceFieldTrip(def,run,revision,destination),{revision,operationId,...destination===undefined?{}:{destination}});
  }
  prepareFieldTripAbandon(runId:string) {
    const current=this.fieldTrip;
    if (this.closed||!current||current.run.runId!==runId) throw new Error('旅程已变化。');
    return {result:null,preflight:()=>!this.closed&&this.fieldTrip===current,install:()=>{this.fieldTrip=null;this.restoreRecipient={};}};
  }
  createFieldTripSave():FieldTripCheckpoint|null {
    const current=this.fieldTrip;
    return current ? structuredClone({format:'map-run-v3',mapId:current.run.mapId,resumeVersion:current.resumeVersion,
      run:current.run,...(current.accepted?{accepted:current.accepted}:{})}) : null;
  }
  prepareFieldTripRestore(value:unknown) {
    if(this.closed||this.fieldTrip) throw new Error('旅程所有者并非空闲。');
    if(!value||typeof value!=='object') throw new Error('旅程存档无效。');
    const raw=value as FieldTripCheckpoint;
    const map=this.resolver.resolveFieldTrip(raw.mapId);
    if(raw.format!=='map-run-v3'||!map?.fieldTrip||raw.resumeVersion!==map.resumeVersion)
      throw new Error('旅程内容版本不匹配，不能继续旧旅程。');
    const run=checkFieldTripSave(map.fieldTrip,raw.run);
    if(run.mapId!==map.id) throw new Error('旅程身份不匹配。');
    const accepted=raw.accepted;
    if(accepted && (!Number.isSafeInteger(accepted.revision)||accepted.revision<0||accepted.revision+1!==run.revision||typeof accepted.operationId!=='string'||!accepted.operationId||(accepted.destination!==undefined&&accepted.destination!==run.sceneId)))
      throw new Error('旅程回执无效。');
    const recipient=this.restoreRecipient;
    return {preflight:()=>!this.closed&&!this.fieldTrip&&recipient===this.restoreRecipient,
      install:()=>{this.fieldTrip={definition:map.fieldTrip!,resumeVersion:map.resumeVersion,run,accepted};this.restoreRecipient={};}};
  }
}
