/** World information targets are limited to knowledge; movement and collection remain separate actions. */
export type WorldInformationTarget = 'existence' | 'name' | 'utility' | 'condition';
/** A reusable member list, always addressed inside one particular map. */
export type MapDiscoverySelector={kind:'node';nodeId:string}|{kind:'group';groupId:string}|{kind:'all'};
export interface MapNodeDiscovery {
  selectors:MapDiscoverySelector[];
  /** Defaults to existence. Other information faces must be requested explicitly. */
  targets?:WorldInformationTarget[];
}
export type InformationEntityKind = 'init'|'area'|'areaMap'|'areaMapNode'|'spot'|'enhancement'|'item'|'activeStoryEntry'|'passiveStoryEntry';
/** Shared read identity also supports existing entity-specific information items. */
export type InformationTargetRef =
  | {entityKind:'areaMapNode';mapId:string;nodeId:string;target:string}
  | {entityKind:Exclude<InformationEntityKind,'areaMapNode'>;entityId:string;target:string};
export const informationTargetKey=(key:InformationTargetRef)=>key.entityKind==='areaMapNode'
  ? `${key.entityKind}\u0000${key.mapId}\u0000${key.nodeId}\u0000${key.target}`
  : `${key.entityKind}\u0000${key.entityId}\u0000${key.target}`;

/** The author grant contract remains limited to the supported world items. */
export function isWorldInformationRef(value:unknown):value is WorldInformationTargetRef {
  if(!value||typeof value!=='object')return false;
  const v=value as Record<string,unknown>,valid=(x:unknown)=>typeof x==='string'&&x.trim().length>0;
  if(!['existence','name','utility','condition'].includes(String(v.target)))return false;
  if(v.entityKind==='areaMapNode')return valid(v.mapId)&&valid(v.nodeId)&&Object.keys(v).every(k=>['entityKind','mapId','nodeId','target'].includes(k));
  return (v.entityKind==='area'||v.entityKind==='areaMap')&&valid(v.entityId)&&Object.keys(v).every(k=>['entityKind','entityId','target'].includes(k));
}
export type WorldInformationTargetRef =
  | { readonly entityKind: 'area'; readonly entityId: string; readonly target: WorldInformationTarget }
  | { readonly entityKind: 'areaMap'; readonly entityId: string; readonly target: WorldInformationTarget }
  | { readonly entityKind: 'areaMapNode'; readonly mapId: string; readonly nodeId: string; readonly target: WorldInformationTarget };

