import type {AdoptionSnapshot,DurableHead} from '../../data-services/datapack/adoption-store';
import type {PackConfigurationDraft} from '../../data-services/datapack/pack-manager';
import type {SaveCheckpoint,SaveClock} from '../contracts/runtime/save-checkpoint';
import {decodeSaveCheckpoint} from './current-save-codec';
import {progressIntegrity} from './runtime-adoption';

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
export async function summarizeSavedProgress(snapshot:AdoptionSnapshot<SaveCheckpoint>):Promise<SavedProgressSummary>{
  const {head,material,progress}=snapshot;
  if(await progressIntegrity(progress.checkpoint,progress.presentation)!==progress.integrity)throw new Error('存档内容校验失败，原件已保留。');
  const decoded=decodeSaveCheckpoint(progress.checkpoint);
  if(decoded.status!=='decoded')throw new Error('存档格式未能读取：'+decoded.issue.message);
  const checkpoint=decoded.checkpoint;
  const selection=checkpoint.selection;
  const world=selection.kind==='world'?checkpoint.worlds.find(row=>row.initId===selection.initId&&row.worldProgressId===selection.worldProgressId):undefined;
  if(selection.kind==='world'&&!world)throw new Error('存档内的当前世界线进度缺失。');
  const initId=world?.initId,areaId=world?.facts.currentAreaId??undefined;
  const inits=material.inputs.flatMap(input=>input.record.datapack.inits??[]);
  const areas=material.inputs.flatMap(input=>input.record.datapack.areas??[]);
  const unique=(rows:readonly {id:string;name:string}[],id:string|undefined)=>{const names=[...new Set(rows.filter(row=>row.id===id).map(row=>row.name))];return names.length===1?names[0]:undefined;};
  return {identity:{adoptionId:head.adoptionId,saveRevision:progress.saveRevision},clock:checkpoint.clock,initId,areaId,
    initName:unique(inits,initId),areaName:unique(areas,areaId),
    frames:world?.totalFrames,worlds:checkpoint.worlds.length,selection:structuredClone(head.selection),
    packages:material.inputs.map(({record},index)=>({id:record.id,name:record.manifest.name,modName:record.manifest.modName,version:record.manifest.version,source:head.sources[index].kind}))};
}
