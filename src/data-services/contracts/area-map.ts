import type { ConditionGroup } from '../../engine/types/expression';
import type { MapNodeDiscovery,WorldInformationTargetRef } from '../../engine/contracts/world-information';
export type {MapNodeDiscovery,MapDiscoverySelector} from '../../engine/contracts/world-information';
import type { WorldInformationDef } from './world-reveal';

/** 区域导航地图 ID，格式 mod:area-map:name；不属于 Gameplay MapRun。 */
export type AreaMapId = string;
/** 当前地图内唯一的节点 ID；完整身份由 mapId 与 nodeId 共同确定。 */
export type AreaMapNodeId = string;
export const areaMapTypes=['area','atlas'] as const;
export const areaMapFunctionKinds={
  area:['attemptAreaTravel','openMap','investigate'],
  atlas:['selectInit','selectEnhancement','investigate']
} as const;

/** 单张平面导航图；可以共享入口和循环引用，不拥有 Area。 */
export interface AreaMapDef {
  id: AreaMapId;
  type?: typeof areaMapTypes[number];
  /** Ordinary map owner. Atlas maps never declare an Init. Legacy maps infer from actual links. @ref inits */
  initId?:string;
  /** 唯一的世界星图首页；没有声明时星图入口可为空。 */
  atlasRoot?: boolean;
  name: string;
  /** @ref themes */
  themeId?: string;
  description?: string;
  reveal?: WorldInformationDef;
  /** Current condition for browsing this map; collection and travel are separate. */
  openCondition?: ConditionGroup;
  /** Successful opens collect by default; explicit maps must be granted. */
  collection?: 'onOpen' | 'explicit';
  background?: {
    /** @ref pics */
    picId?: string;
    mode?: 'fixed' | 'world';
    grid?: 'none' | 'orthogonal' | 'diamond';
    spacing?: number;
  };
  nodes: AreaMapNodeDef[];
  edges: AreaMapEdgeDef[];
  /** Flat local names. A node may be in more than one group. */
  nodeGroups?: AreaMapNodeGroup[];
  firstEntryDiscovery?: MapNodeDiscovery;
}

export interface AreaMapNodeGroup {
  id: string;
  name?: string;
  nodeIds: AreaMapNodeId[];
}
/** Resolve the actual list at execution time; reject bad references instead of
 * partially applying a batch or inferring similarly named groups. */
export function expandMapDiscovery(map:AreaMapDef, discovery:MapNodeDiscovery):string[]|undefined {
  if(!discovery||!Array.isArray(discovery.selectors)||!discovery.selectors.length)return;
  if(discovery.targets!==undefined&&(!Array.isArray(discovery.targets)||!discovery.targets.length
    ||discovery.targets.some(t=>!['existence','name','utility','condition'].includes(t))))return;
  const nodes=new Set<string>(),groups=new Map<string,AreaMapNodeGroup>();
  for(const node of map.nodes){if(nodes.has(node.id))return;nodes.add(node.id);}
  for(const group of map.nodeGroups??[]){
    if(groups.has(group.id)||!Array.isArray(group.nodeIds)||!group.nodeIds.length
      ||new Set(group.nodeIds).size!==group.nodeIds.length||group.nodeIds.some(id=>!nodes.has(id)))return;
    groups.set(group.id,group);
  }
  const result=new Set<string>();
  for(const selector of discovery.selectors){
    if(!selector||typeof selector!=='object')return;
    if(selector.kind==='node'){if(!nodes.has(selector.nodeId)||Object.keys(selector).some(k=>k!=='kind'&&k!=='nodeId'))return;result.add(selector.nodeId);}
    else if(selector.kind==='group'){
      const group=groups.get(selector.groupId);
      if(!group||Object.keys(selector).some(k=>k!=='kind'&&k!=='groupId'))return;
      for(const id of group.nodeIds)result.add(id);
    }else if(selector.kind==='all'){if(Object.keys(selector).some(k=>k!=='kind'))return;for(const id of nodes)result.add(id);}
    else return;
  }
  return [...result];
}

/** Only explicitly discoverable information becomes permanent facts. The same
 * expansion supports real settlement and an isolated author preview. */
export function mapDiscoveryFacts(map:AreaMapDef,discovery:MapNodeDiscovery):readonly WorldInformationTargetRef[]|undefined{
  const ids=expandMapDiscovery(map,discovery);if(!ids)return;
  const nodes=new Map(map.nodes.map(n=>[n.id,n]));
  const targets=new Set(discovery.targets??['existence'] as const),facts:WorldInformationTargetRef[]=[];
  for(const nodeId of ids)for(const target of targets)if(nodes.get(nodeId)?.reveal?.[target]?.mode==='explicit')
    facts.push({entityKind:'areaMapNode',mapId:map.id,nodeId,target});
  return facts;
}

export const mapNodeShapes = ['circle','square','diamond','triangle','star'] as const;
export type MapNodeShape = typeof mapNodeShapes[number];
export type MapNodeArt = {kind:'picture'; /** @ref pics */ picId:string} | {kind:'shape'; shape:MapNodeShape; color?:string};
export const elevationStyles = ['projection','support','both'] as const;
export type ElevationDecoration = {
  style:typeof elevationStyles[number];
  projection?:{width?:number;height?:number;color?:string};
  support?:{style?:'solid'|'dashed';width?:number;color?:string};
};
export interface MapNodeAppearance {
  /** No art means a plain circle. */
  art?:MapNodeArt;
  /** Edge length of the main picture or shape in map coordinates. */
  size?:number;
  elevation?:number;
  elevationDecoration?:ElevationDecoration;
  constellation?:AtlasConstellation;
  sourceBackdrop?:{enabled?:boolean;offset:{x:number;y:number};scale:number;renderLink?:boolean;motion?:AtlasStarMotion;depth?:AtlasStarDepth};
  compensateScale?:boolean;
  plate?:{shape:MapNodeShape;color?:string;expand?:number};
  shadow?:{color?:string;width?:number;height?:number;offsetX?:number;offsetY?:number};
  /** Suppress all decorative and selection rings without discarding author parameters. */
  hideRings?:boolean;
  ring?:{style:'solid'|'dashed';width?:number;gap?:number;color?:string};
}
export function effectiveMapElevation(appearance?:MapNodeAppearance):number {
  const value=appearance?.elevation;
  return typeof value==='number'&&Number.isFinite(value)?value:0;
}
export interface AreaMapNodeDef {
  id: AreaMapNodeId;
  name?: string;
  description?: string;
  position: {x:number;y:number};
  appearance?:MapNodeAppearance;
  reveal?:WorldInformationDef;
  functionalities?:AreaMapNodeFunction[];
}

export type AtlasStarMotion = 'still' | 'twinkle' | 'breathe' | 'glint';
export type AtlasStarDepth = 'flat' | 'near' | 'far' | 'distant';
export const atlasStarMotions: readonly AtlasStarMotion[]=['still','twinkle','breathe','glint'];
export const atlasStarDepths: readonly AtlasStarDepth[]=['flat','near','far','distant'];
export interface AtlasConstellation {
  motion?: AtlasStarMotion;
  depth?: AtlasStarDepth;
  enabled: boolean;
  offset: { x: number; y: number };
  scale: number;
  renderLink?: boolean;
  target?: { /** @ref areaMaps */ graphId: string; nodeId: string };
}

export function constellationIssue(value:AtlasConstellation|undefined):string|undefined {
  if(!value)return;
  if(typeof value!=='object'||typeof value.enabled!=='boolean')return 'constellation.enabled 应为开关';
  if(value.motion!==undefined&&!atlasStarMotions.includes(value.motion))return 'constellation.motion 非法';
  if(value.depth!==undefined&&!atlasStarDepths.includes(value.depth))return 'constellation.depth 非法';
  if(!value.enabled)return;
  if(!Number.isFinite(value.offset?.x)||!Number.isFinite(value.offset?.y))return 'constellation.offset 缺少有限坐标';
  if(!Number.isFinite(value.scale)||value.scale<=0)return 'constellation.scale 必须大于零';
  if(value.renderLink!==undefined&&typeof value.renderLink!=='boolean')return 'constellation.renderLink 应为开关';
  if(value.target!==undefined&&(!value.target?.graphId||!value.target?.nodeId))return 'constellation.target 需要完整地图和落点';
}
/** 仅返回区域业务可用的图；旧声明缺省为 area。 */
export function areaOnly(map: AreaMapDef | undefined): AreaMapDef | undefined {
  return map?.type === 'atlas' ? undefined : map;
}

export type AreaMapNodeFunction=import('../../engine/contracts/provided-functionality').MapFunctionDefinition;

export function mapFunctionTarget(f:AreaMapNodeFunction){
  switch(f.kind){
    case 'selectInit': return {table:'inits' as const,id:f.initId};
    case 'selectEnhancement': return {table:'enhancements' as const,id:f.enhancementId};
    case 'attemptAreaTravel': return {table:'areas' as const,id:f.areaId};
    case 'investigate': return undefined; // Local discovery list; no external entity target.
    case 'openMap': return {table:'areaMaps' as const,id:f.mapId};
  }
}
export function nextMapFunctionId(list:readonly AreaMapNodeFunction[]){
  let id:string;do{id='function_'+crypto.randomUUID();}while(list.some(f=>f.id===id));return id;
}

/** 候选连线；仅当两端 Area 存在真实有向连接时才渲染，不授予移动权限。 */
export interface AreaMapEdgeDef {
  fromNodeId: AreaMapNodeId;
  toNodeId: AreaMapNodeId;
  /** 在主体边下方另绘落点连线。 */
  ground?: boolean;
}

/** Missing third-party entries keep their slot; known atlases never belong to an area collection. */
export function collectedAreaIds(ids:readonly string[]|undefined,maps:ReadonlyMap<string,AreaMapDef>){return (ids??[]).filter(id=>maps.get(id)?.type!=='atlas')}
