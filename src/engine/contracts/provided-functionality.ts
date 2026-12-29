import type {ConditionGroup} from './expression';
import type {SpotFunctionalityView} from './spot-functionality-query';
import type {FunctionalityIdentity} from './functionality-identity';

export const spotProvidedFunctionKinds=['clickYield','parkInit','retireInitRun','gacha','shop','mapEntry'] as const;
export type SpotProvidedFunction=Omit<SpotFunctionalityView,'identity'|'kind'>&{kind:typeof spotProvidedFunctionKinds[number]};
export type MapFunctionDefinition={id:string;condition?:ConditionGroup}&(
  |{kind:'selectInit';/** @ref inits */ initId:string}
  |{kind:'selectEnhancement';/** @ref enhancements */ enhancementId:string}
  |{kind:'attemptAreaTravel';/** @ref areas */ areaId:string;travelMode?:'route'|'mapDirect'}
  |{kind:'investigate';label?:string;discovery:import('./world-information').MapNodeDiscovery}
  |{kind:'openMap';/** @ref areaMaps */ mapId:string}
);
export type ProvidedFunctionality =
  |{host:{kind:'spot';id:string};definition:SpotProvidedFunction}
  |{host:{kind:'mapNode';mapId:string;nodeId:string};definition:MapFunctionDefinition};
export type ActiveProvidedFunctionality=ProvidedFunctionality&{identity:FunctionalityIdentity};
export function isProvidedFunctionality(value:unknown):value is ProvidedFunctionality {
  if(!value||typeof value!=='object')return false;
  const {host,definition}=value as Partial<ProvidedFunctionality>;
  if(!host||!definition||typeof definition.id!=='string'||!definition.id.trim()||definition.id.startsWith('@provided:'))return false;
  if(host.kind==='spot')return typeof host.id==='string'&&!!host.id.trim()&&spotProvidedFunctionKinds.some(k=>k===definition.kind);
  return host.kind==='mapNode'&&typeof host.mapId==='string'&&!!host.mapId.trim()&&typeof host.nodeId==='string'&&!!host.nodeId.trim()&&
    ['selectInit','selectEnhancement','attemptAreaTravel','openMap','investigate'].includes(definition.kind);
}
