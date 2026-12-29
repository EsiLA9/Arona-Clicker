import type { AreaMapDef, AreaMapNodeAction, AreaMapNodeDef } from '../../../data-services/contracts/area-map';
import type { Condition, ConditionGroup } from '../../../engine/types/expression';
import type { TravelError } from '../runtime/results';

export type AreaMapBlockedReason = 'Unavailable' | 'Locked' | TravelError;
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
  readonly appearance: Readonly<NonNullable<AreaMapNodeDef['appearance']> & {kind:'point'|'landmark'|'portal'}>;
  readonly actionKind: AreaMapNodeAction['kind'];
  /** Null when the target is hidden or missing. No hidden target IDs/content are exposed. */
  readonly action: AreaMapNodeAction | null;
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
export interface AreaMapQueryPort {
  getCollectedMapEntries(): readonly AreaMapCollectionEntry[];
  getAreaInfo(areaId: string): AreaMapRevealView;
  getEntryView(areaId: string): AreaMapEntryView;
  getView(mapId: string): AreaMapView | null;
  getNodeView(mapId: string, nodeId: string): AreaMapNodeView | null;
}
