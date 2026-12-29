import type { ConditionGroup } from '../../engine/types/expression';
import type { WorldInformationDef } from './world-reveal';

/** 区域导航地图 ID，格式 mod:area-map:name；不属于 Gameplay MapRun。 */
export type AreaMapId = string;
/** 当前地图内唯一的节点 ID；完整身份由 mapId 与 nodeId 共同确定。 */
export type AreaMapNodeId = string;
export const areaMapTypes=['area','atlas'] as const;
export const areaMapActionKinds={
  area:['inspect','attemptAreaTravel','openMap'],
  atlas:['inspect','selectInit','selectEnhancement']
} as const;

/** 单张平面导航图；可以共享入口和循环引用，不拥有 Area。 */
export interface AreaMapDef {
  id: AreaMapId;
  type?: typeof areaMapTypes[number];
  /** 唯一的世界星图首页；没有声明时星图入口可为空。 */
  atlasRoot?: boolean;
  name: string;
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
}

export const areaMapSymbols = ['circle','diamond','square','star','pin','home','school','book','shop','gate','flag','train'] as const;

export interface AreaMapNodeDef {
  id: AreaMapNodeId;
  name?: string;
  description?: string;
  /** 有限逻辑坐标；只控制布局。 */
  position: { x: number; y: number };
  appearance?: {
    /** 外观不推导节点动作。 */
    kind?: 'point' | 'landmark' | 'portal';
    /** @ref pics */
    iconPicId?: string;
    /** 内置图形，图片优先。 */
    symbol?: typeof areaMapSymbols[number];
    /** 核心图边长，地图坐标单位。 */
    size?: number;
    /** 地面落点不动，正值将主体上移。 */
    elevation?: number;
    /** 当前入口旁的目标预览；与进入目标后回看来源的布置独立。 */
    constellation?: AtlasConstellation;
    sourceBackdrop?: { enabled?:boolean; offset: { x: number; y: number }; scale: number; renderLink?: boolean; motion?: AtlasStarMotion; depth?: AtlasStarDepth };
    footprint?: boolean;
    pillar?: boolean;
    plate?: boolean;
    compensateScale?: boolean;
    /** 椭圆底影，颜色采用 #RGB(A) 或 #RRGGBB(AA)。 */
    shadow?: { color?: string; width?: number; height?: number; offsetX?: number; offsetY?: number };
    /** gap 为核心图外沿到线条内缘的间距。 */
    ring?: { style?: 'solid' | 'dashed' | 'none'; width?: number; gap?: number; color?: string };
  };
  reveal?: WorldInformationDef;
  /** Current condition for this node's declared action. */
  actionCondition?: ConditionGroup;
  /** 缺省为 inspect；每节点最多一个声明式动作。 */
  action?: AreaMapNodeAction;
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

export type AreaMapNodeAction =
  | { kind: 'selectInit'; /** @ref inits */ initId: string }
  | { kind: 'selectEnhancement'; /** @ref enhancements */ enhancementId: string }
  | { kind: 'inspect' }
  | { kind: 'attemptAreaTravel'; /** @ref areas */ areaId: string; travelMode?: 'route' | 'mapDirect' }
  | { kind: 'openMap'; /** @ref areaMaps */ mapId: AreaMapId };

/** 候选连线；仅当两端 Area 存在真实有向连接时才渲染，不授予移动权限。 */
export interface AreaMapEdgeDef {
  fromNodeId: AreaMapNodeId;
  toNodeId: AreaMapNodeId;
  /** 在主体边下方另绘落点连线。 */
  ground?: boolean;
}

/** Missing third-party entries keep their slot; known atlases never belong to an area collection. */
export function collectedAreaIds(ids:readonly string[]|undefined,maps:ReadonlyMap<string,AreaMapDef>){return (ids??[]).filter(id=>maps.get(id)?.type!=='atlas')}
