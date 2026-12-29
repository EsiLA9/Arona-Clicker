import type { AreaMapDef, AreaMapNodeFunction, AreaMapNodeDef } from '../../../data-services/contracts/area-map';
import type { Condition, ConditionGroup } from '../../../engine/types/expression';
import type { TravelError } from '../runtime/results';

export type AreaMapBlockedReason = 'Unavailable' | 'Locked' | 'AlreadyDiscovered' | TravelError;
export interface AreaMapRevealView {
  readonly existenceKnown: boolean;
  readonly nameKnown: boolean;
  readonly utilityKnown: boolean;
  readonly conditionKnown: boolean;
}
export interface AreaMapNodeView extends AreaMapRevealView {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly position: Readonly<{ x: number; y: number }>;
  readonly appearance: Readonly<NonNullable<AreaMapNodeDef['appearance']>>;
  readonly functionCount:number;
  readonly functionalities: readonly AreaMapFunctionView[];
  readonly ready:boolean;
  readonly current?:boolean;
  readonly reason?:AreaMapBlockedReason;
}
export interface AreaMapFunctionView {
  readonly id:string;
  readonly identity?:import('../../../engine/contracts/functionality-identity').FunctionalityIdentity;
  readonly action:Exclude<AreaMapNodeFunction,{kind:'investigate'}>|{kind:'investigate';id:string};
  readonly name:string;
  readonly description?:string;
  readonly ready: boolean;
  readonly reason?: AreaMapBlockedReason;
  readonly conditions?: readonly (Condition | ConditionGroup)[];
  readonly current?: boolean;
  readonly visited?: boolean;
  readonly travelMethod?: 'adjacent' | 'visited' | 'transit' | 'mapDirect';
}
export interface AreaMapView extends AreaMapRevealView {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly background?: AreaMapDef['background'];
  readonly nodes: readonly AreaMapNodeView[];
  readonly edges: readonly Readonly<{ fromNodeId: string; toNodeId: string; ground?: boolean; directed?: boolean }>[];
  /** Fingerprint of this public projection; never includes hidden source definitions. */
  readonly revision: string;
}
export interface AreaMapCollectionEntry {
  readonly name: string;
  readonly available: boolean;
}
export type AreaMapEntryView =
  | { readonly ready: true; readonly mapId: string; readonly name: string }
  | { readonly ready: false; readonly reason: 'NoEntry' | 'Unavailable' | 'Locked' };
export type AreaMapOpenResult =
  | { readonly success: true; readonly mapId: string; readonly collected: boolean }
  | { readonly success: false; readonly error: 'NoEntry' | 'Unavailable' | 'Locked' };
export type MapInvestigationView = {id:string;name:string;ready:boolean;reason?:'Unavailable'|'AlreadyDiscovered'};
export type MapInvestigationResult = {success:true}|{success:false;error:'Unavailable'|'AlreadyDiscovered'};
export interface AreaMapQueryPort {
  getInvestigations(mapId:string,nodeId:string):readonly MapInvestigationView[];
  getCollectedMapEntries(): readonly AreaMapCollectionEntry[];
  getAreaInfo(areaId: string): AreaMapRevealView;
  getEntryView(areaId: string): AreaMapEntryView;
  getView(mapId: string): AreaMapView | null;
  getNodeView(mapId: string, nodeId: string): AreaMapNodeView | null;
}
