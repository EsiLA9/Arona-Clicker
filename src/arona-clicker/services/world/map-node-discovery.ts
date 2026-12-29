import {mapDiscoveryFacts,type MapNodeDiscovery} from '../../../data-services/contracts/area-map';
import {areaMapOwner} from '../../../data-services/registry/area-map-ownership';
import type {WorldInformationTargetRef} from '../../../engine/contracts/world-information';
import {hasPermanentInformation,type InformationDefinitions} from '../../state/information-progress';
import type {PlayerState} from '../../types/state';

/** This calculation is also usable by a pure projection (e.g. 已调查).
 * Group membership is expanded now, not recorded as an enduring group grant. */
export function pendingMapNodeDiscovery(registry:InformationDefinitions,state:Readonly<PlayerState>,mapId:string,discovery:MapNodeDiscovery):readonly WorldInformationTargetRef[]|undefined {
  const map=registry.areaMaps.get(mapId);
  if(!map)return;
  if(map.type!=='atlas'&&(!state.activeInit||!state.worldProgressId||areaMapOwner(registry.areaMaps,registry.areas,mapId)!==state.activeInit))return;
  return mapDiscoveryFacts(map,discovery)?.filter(key=>!hasPermanentInformation(registry,state,key));
}
