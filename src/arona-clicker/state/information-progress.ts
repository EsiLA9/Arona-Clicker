import {informationTargetKey,type InformationTargetRef} from '../../engine/contracts/world-information';
import type {Registry} from '../../data-services/registry/registry';
import {areaMapOwner} from '../../data-services/registry/area-map-ownership';
import type {PlayerState,InformationRevealProgress} from '../types/state';

export type InformationOwner='global'|{initId:string};
export type InformationDefinitions=Pick<Registry,'inits'|'areas'|'areaMaps'|'spots'|'enhancements'|'items'|'stories'|'activeStories'|'passiveStories'>;
const local=(initId:string|undefined):InformationOwner|undefined=>initId?{initId}:undefined;
/** Definition identity owns facts (not the source of a grant or current viewer). */
export function informationOwner(registry:InformationDefinitions,key:InformationTargetRef):InformationOwner|undefined {
  if(key.entityKind==='areaMap'||key.entityKind==='areaMapNode'){
    const id='mapId' in key?key.mapId:key.entityId,map=registry.areaMaps.get(id);
    if(!map||key.entityKind==='areaMapNode'&&map.nodes.filter(n=>n.id===key.nodeId).length!==1)return;
    return map.type==='atlas'?'global':local(areaMapOwner(registry.areaMaps,registry.areas,id));
  }
  const id=key.entityId;
  switch(key.entityKind){
    case 'init':return registry.inits.has(id)?'global':undefined;
    case 'area':return local(registry.areas.get(id)?.initId);
    case 'spot':{
      const spot=registry.spots.get(id);return spot?.global?'global':local(registry.areas.get(spot?.areaId??'')?.initId);
    }
    case 'enhancement':{
      const a=registry.enhancements.get(id)?.attachment;
      if(a?.kind==='global')return 'global';
      if(a?.kind==='spot'){const spot=registry.spots.get(a.spotId);return spot?.global?'global':local(registry.areas.get(spot?.areaId??'')?.initId);}
      return a?.kind==='area'?local(registry.areas.get(a.areaId)?.initId):undefined;
    }
    case 'item':return registry.items.has(id)?'global':undefined;
    case 'activeStoryEntry':
    case 'passiveStoryEntry':{
      const entry=(key.entityKind==='activeStoryEntry'?registry.activeStories:registry.passiveStories).get(id);
      if(!entry)return;
      const distinct=[...new Set(entry.availableInits)];
      // Shared entries have one public identity. Their reading/playback still belongs to each run.
      return distinct.length===1?local(distinct[0]):'global';
    }
  }
}
export function informationFacts(state:Readonly<PlayerState>,owner:InformationOwner|undefined):InformationRevealProgress|undefined {
  if(owner==='global')return state.informationRevealProgress;
  if(!owner)return;
  return owner.initId===state.activeInit?state.initInformationRevealProgress:state.initSnapshots?.[owner.initId]?.initInformationRevealProgress;
}
export function hasEnteredDiscoveryMap(registry:InformationDefinitions,state:Readonly<PlayerState>,mapId:string):boolean {
  const owner=informationOwner(registry,{entityKind:'areaMap',entityId:mapId,target:'existence'});
  const progress=informationFacts(state,owner);
  return Array.isArray(progress?.enteredMapIds)&&progress.enteredMapIds.includes(mapId);
}
export const containsInformation=(progress:InformationRevealProgress|undefined,key:InformationTargetRef)=>
  Array.isArray(progress?.revealed)&&progress.revealed.some(row=>row&&informationTargetKey(row)===informationTargetKey(key));
export function hasPermanentInformation(registry:InformationDefinitions,state:Readonly<PlayerState>,key:InformationTargetRef):boolean{
  return containsInformation(informationFacts(state,informationOwner(registry,key)),key);
}

/** Old saves placed all discoveries in Global. Transfer only facts with a demonstrable existing run.
 * Residue is retained but never reconsidered for a future run. */
export function migrateInformationProgress(registry:InformationDefinitions,state:PlayerState):number {
  const old=state.informationRevealProgress;
  if(!old||old.scopeVersion===1)return 0;
  const global:InformationRevealProgress={revealed:[],scopeVersion:1,...(old.unresolved?.length?{unresolved:[...old.unresolved]}:{})};
  const retain=(key:InformationTargetRef)=>{
    const list=global.unresolved??=[];
    if(!list.some(row=>informationTargetKey(row)===informationTargetKey(key)))list.push(key);
  };
  let count=0;
  for(const key of Array.isArray(old.revealed)?old.revealed:[]){
    const owner=informationOwner(registry,key);
    if(owner==='global'){if(!containsInformation(global,key))global.revealed.push(key);continue;}
    const run=owner&&(owner.initId===state.activeInit?state:state.initSnapshots?.[owner.initId]);
    if(!run?.worldProgressId){retain(key);count++;continue;}
    const progress=run.initInformationRevealProgress??={revealed:[]};
    if(!containsInformation(progress,key))progress.revealed.push(key);
  }
  state.informationRevealProgress=global;return count;
}
