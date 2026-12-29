/** World information targets are limited to knowledge; movement and collection remain separate actions. */
export type WorldInformationTarget = 'existence' | 'name' | 'utility' | 'condition';
export type InformationEntityKind = 'init'|'area'|'areaMap'|'areaMapNode'|'spot'|'enhancement'|'item'|'activeStoryEntry'|'passiveStoryEntry';
/** Shared read identity also supports existing entity-specific information items. */
export type InformationTargetRef =
  | {entityKind:'areaMapNode';mapId:string;nodeId:string;target:string}
  | {entityKind:Exclude<InformationEntityKind,'areaMapNode'>;entityId:string;target:string};
export const informationTargetKey=(key:InformationTargetRef)=>key.entityKind==='areaMapNode'
  ? `${key.entityKind}\u0000${key.mapId}\u0000${key.nodeId}\u0000${key.target}`
  : `${key.entityKind}\u0000${key.entityId}\u0000${key.target}`;

/** The author grant contract remains limited to the supported world items. */
export type WorldInformationTargetRef =
  | { readonly entityKind: 'area'; readonly entityId: string; readonly target: WorldInformationTarget }
  | { readonly entityKind: 'areaMap'; readonly entityId: string; readonly target: WorldInformationTarget }
  | { readonly entityKind: 'areaMapNode'; readonly mapId: string; readonly nodeId: string; readonly target: WorldInformationTarget };

