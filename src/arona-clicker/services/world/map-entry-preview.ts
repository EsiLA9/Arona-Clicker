import type {InformationDefinitions} from '../../state/information-progress';
import {hasEnteredDiscoveryMap} from '../../state/information-progress';
import type {PlayerState} from '../../types/state';
import {pendingMapNodeDiscovery} from './map-node-discovery';

/** Pure admission predicate, never a projected reveal. A hidden landing can be
 * checked before the transition, but its visuals remain hidden until commit. */
export function firstEntryRevealsLanding(registry:InformationDefinitions,state:Readonly<PlayerState>,mapId:string,nodeId:string):boolean{
 const map=registry.areaMaps.get(mapId),discovery=map?.firstEntryDiscovery;
 return !!discovery&&!hasEnteredDiscoveryMap(registry,state,mapId)&&
   !!pendingMapNodeDiscovery(registry,state,mapId,discovery)?.some(key=>key.entityKind==='areaMapNode'&&key.nodeId===nodeId&&key.target==='existence');
}
