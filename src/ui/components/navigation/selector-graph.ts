import {firstEntryRevealsLanding} from '../../../arona-clicker/services/world/map-entry-preview';
import {interactionAvailability} from '../../../engine/visibility/interaction-availability';
import type {FunctionalityIdentity} from '../../../engine/contracts/functionality-identity';
import {queryInformationReveal} from '../../../arona-clicker/services/world/information-reveal-domain';
import type {WorldInformationTarget,WorldInformationTargetRef} from '../../../engine/contracts/world-information';
import {runtimeMapResources} from '../map/map-theme';
import {renderMapNodeLayers,renderMapMainArt,mapNodeRadius,mapNodeFeedback} from '../map/map-node-art';
import {renderAreaMapCanvas,type MapCanvas} from '../map/area-map-workspace';
import {reconcileAreaMapCanvas} from '../../workspace/area-map-dom';
import {constellationIssue,type AtlasStarMotion,type AtlasStarDepth,type AreaMapDef,type AreaMapNodeDef,type AreaMapNodeFunction} from '../../../data-services/contracts/area-map';
import {atlasDefinition,atlasEntity,atlasLayout} from './atlas-layout';
import {mapBody} from '../map/area-map-geometry';
import {renderConstellation,type Constellation} from '../map/area-map-layers';
import {renderOverlayViewport} from '../../interaction/overlay-scrollbar';
import { hostIntentAttributes } from '../../presentation/host-visual-intent';
// ============================================================
// ui/components/selector-graph.ts — Init / GlobalEnhancement 节点图谱
//
// 空间呈现：轴测参考平面、
// 圆形节点、节点下方的名称、节点间连线、右侧当前节点工作台。
// 这里只做只读投影与表现；位置 / 连线不写入存档，也不改变揭示与购买条件。
//
// 状态来源：
// - 可见性与名称 / 条件 / 效用：getInitReveal() / getEnhancementReveal()
// - 拥有：unlockedInits / unlockedEnhancements
// - 活动：activeInit
// ============================================================

import type { UIContext } from '../../runtime/context';
import type { InitSelectMode } from '../world/init-select';
import {
  initDisplayName,
  initNodeState,
  initStateLabel,
  renderInitDetail,
  visibleInitsByTilt,
} from '../world/init-select';
import {
  enhancementDisplayName,
  enhancementNodeState,
  enhancementStateLabel,
  renderGlobalEnhancementDetail,
  visibleGlobalEnhancements,
} from '../inventory/global-enhancement-select';
import {nodeVisualScale} from '../map/area-map-geometry';
import type { SelectorNodeState } from '../../presentation/selector-theme';
import type { SelectorNodeKind } from '../../navigation/selector-contracts';

import type { SelectorSelection } from '../../navigation/selector-contracts';
import {normalizeOwnedAffectorRules} from '../../../engine/contracts/affector-normalize';
import {ownFunctionalities,projectFunctionality} from '../../../engine/contracts/functionality-identity';

export interface SelectorGraphNodeView extends SelectorSelection {
  nodeId: string;
  appearance?:AreaMapNodeDef['appearance'];
  preview?:Constellation;
  index: number;
  title: string;
  state: SelectorNodeState;
  stateLabel: string;
  kindLabel: string;
  /** 投影后的画布坐标（SVG viewBox 单位）。 */
  position: { x: number; y: number };
  /** 节点在平台平面的落点；position 为按 elevation 偏移后的节点本体坐标。 */
  planePosition: { x: number; y: number };
  /** 仅用于空间呈现；正数抬高，负数下沉。 */
  elevation: number;
  /** 是否处于迷雾态：只显示问号与占位名称。 */
  fog: boolean;
  ariaLabel: string;
  /** 该节点声明的图间关系；位置按轴测平面坐标解释。 */
  graphPortal?: SelectorGraphPortalDef;
  /** 当前由此实体挂载的 Active Affector 提供的具体图/节点目标。 */
  graphTargets: SelectorGraphTarget[];
  description?:string;
  functions: {id:string;identity?:FunctionalityIdentity;kind:'init'|'global-enh';entityId:string;title:string;ready:boolean;fog:boolean;reason?:string}[];
  investigations?:readonly import('../../../arona-clicker/contracts/world/area-map-query').MapInvestigationView[];
}

export interface SelectorGraphEdgeView {
  from: string;
  to: string;
  ground?: boolean;
  tone: 'base' | 'open' | 'owned';
}

export interface SelectorGraphView {
  graphId: string;
  graphTitle: string;
  mapId?:string;
  nameKnown?:boolean;
  background?:AreaMapDef['background'];
  nodes: SelectorGraphNodeView[];
  edges: SelectorGraphEdgeView[];
  backdrop?: {
    /** 单槽背景按 source/target 图对合并，多个链接节点不会重复绘制同一星座。 */
    constellationId: string;
    motion?:AtlasStarMotion;
    depth?:AtlasStarDepth;
    nodes: SelectorGraphNodeView[];
    edges: SelectorGraphEdgeView[];
    sourceNodeId: string;
    targetNodeId: string;
    sourcePosition: { x: number; y: number } | null;
    showConnector: boolean;
  };
  summaryText: string;
}

export interface SelectorGraphPortalDef {
  /** 进入目标图时是否将来源图作为另一侧的只读星图显示。 */
  renderOtherGraph: boolean;
  /** 是否显示来源节点到目标节点的跨图连线。 */
  renderLink: boolean;
  /** 来源星图在目标图逻辑平面中的偏移量；单位是平面轴坐标，不是画布像素。 */
  otherGraphPosition: { x: number; y: number };
  /** 母图星座的布局比例；压缩节点间距，星点大小由星座样式单独控制。 */
  constellationScale?: number;
  motion?:AtlasStarMotion;
  depth?:AtlasStarDepth;
}

export interface SelectorGraphTarget {
  graphId: string;
  nodeId: string;
  instanceId: string;
  label?: string;
  ready?:boolean;
}

export const DEFAULT_SELECTOR_GRAPH_PORTAL: SelectorGraphPortalDef = {
  renderOtherGraph: false,
  renderLink: false,
  otherGraphPosition: { x: 0, y: 0 },
  constellationScale: 0.48,
};

export function selectorConstellationScale(portal: SelectorGraphPortalDef): number {
  const scale=portal.constellationScale; return scale!==undefined&&Number.isFinite(scale)&&scale>0?scale:0.48;
}



/** 屏幕内的节点尺寸独立于布局间距；放大画布或退场时最多为原尺寸的 1.5 倍。 */
export function selectorNodeRenderScale(cameraScale: number): number {
  return nodeVisualScale(cameraScale);
}

/** 纯视觉高程；不参与可见性、购买、世界线归属或效果判断。 */
const KIND_LABEL: Record<SelectorNodeKind, string> = {
  'init': '世界线',
  'global-enh': '全局强化',
  info:'节点',
};

/** 二维画布坐标。 */
interface ScreenPoint { x: number; y: number }

function nodeTitle(title: string, fog: boolean): string {
  return fog || title === '???' ? '未知节点' : title;
}

type Sources=ReturnType<NonNullable<UIContext['game']['affectorEngine']['getActiveGraphCapabilitySources']>>;
type GraphAddress=Pick<SelectorGraphTarget,'graphId'|'nodeId'>;
export function filterGraphTargets(sources:Sources,entityId:string,maps:ReadonlyMap<string,AreaMapDef>,entrances:readonly GraphAddress[]=[]):SelectorGraphTarget[]{
  const addresses=new Set(entrances.map(t=>JSON.stringify([t.graphId,t.nodeId])));
  const unique=new Map<string,SelectorGraphTarget>();
  for(const [graphId,grants] of sources){
    const map=maps.get(graphId);if(map?.type!=='atlas')continue;
    for(const g of grants)if((g.mountEntityId===entityId||addresses.has(JSON.stringify([graphId,g.nodeId])))&&map.nodes.some(n=>n.id===g.nodeId)){
      unique.set(JSON.stringify([graphId,g.nodeId]),{graphId,nodeId:g.nodeId,instanceId:g.instanceId,label:g.label});
    }
  }
  return [...unique.values()];
}

export function buildSelectorGraphView(ctx:UIContext,graphId='main',parent?:{graphId:string;sourceNode:SelectorSelection;targetNodeId:string;portal:SelectorGraphPortalDef}):SelectorGraphView{
  const maps=ctx.game.registry.areaMaps??new Map<string,AreaMapDef>(), sources:Sources=ctx.game.affectorEngine.getActiveGraphCapabilitySources?.()??new Map();
  const enhancements=visibleGlobalEnhancements(ctx);
  const knownEnhancements=new Set(enhancements.filter(e=>e.owned||e.utilityKnown).map(e=>e.id));
  const entities=[
    ...visibleInitsByTilt(ctx).map((s,i)=>({kind:'init' as const,entityId:s.id,index:i,state:initNodeState(s),title:initDisplayName(s),label:initStateLabel(s),nameKnown:s.nameKnown||s.unlocked,conditionKnown:s.conditionKnown})),
    ...enhancements.map((s,i)=>({kind:'global-enh' as const,entityId:s.id,index:i,state:enhancementNodeState(s),title:enhancementDisplayName(s),label:enhancementStateLabel(s),nameKnown:s.nameKnown||s.owned,conditionKnown:s.conditionKnown}))
  ];
  const byId=new Map(entities.map(e=>[e.entityId,e]));
  const temporary=ctx.game.affectorEngine.getActiveInformationCapabilitySources?.();
  const know=(key:WorldInformationTargetRef)=>queryInformationReveal(ctx.game.registry,ctx.game.state,key,ctx.game.state.activeInit,{},new Set(),temporary).status.startsWith('known-');
  const mapKnown=(map:AreaMapDef|undefined,target:WorldInformationTarget)=>!!map&&know({entityKind:'areaMap',entityId:map.id,target});
  const nodeKnown=(map:AreaMapDef|undefined,n:AreaMapNodeDef,target:WorldInformationTarget)=>!!map&&(!map.nodes.some(row=>row.id===n.id)||know({entityKind:'areaMapNode',mapId:map.id,nodeId:n.id,target}));
  function flat(address:string):SelectorGraphView{
    const map=atlasDefinition(maps,address);
    const existence=mapKnown(map,'existence'),nameKnown=existence&&mapKnown(map,'name');
    const browse=(candidate:AreaMapDef|undefined)=>!!candidate&&(!candidate.openCondition||ctx.game.conditionSystem.evaluateExpr(candidate.openCondition,ctx.game.state));
    const authorized=!!map&&browse(map)&&(map.atlasRoot===true||(sources.get(map.id)??[]).some(grant=>map.nodes.some(n=>n.id===grant.nodeId&&(nodeKnown(map,n,'existence')||firstEntryRevealsLanding(ctx.game.registry,ctx.game.state,map.id,n.id)))));
    const layout=atlasLayout(existence&&authorized?map:undefined,entities,existence&&authorized&&address==='main',n=>nodeKnown(map,n,'existence'));
    const nodes:SelectorGraphNodeView[]=layout.nodes.map(n=>{
      const declared=n.functionalities??[];
      const explicit=map?.nodes.some(row=>row.id===n.id)===true;
      const host={kind:'mapNode' as const,mapId:map?.id??address,nodeId:n.id};
      const rows=ownFunctionalities(host,declared);
      if(explicit)for(const row of ctx.game.affectorEngine.getActiveProvidedFunctions?.(host)??[])if(row.host.kind==='mapNode')rows.push({definition:row.definition as AreaMapNodeFunction,identity:row.identity});
      const identity=nodeKnown(map,n,'name'),utility=nodeKnown(map,n,'utility'),condition=nodeKnown(map,n,'condition');
      const functions=(identity&&utility?rows.map(projectFunctionality):[]).flatMap(f=>{
        const id=f.kind==='selectInit'?f.initId:f.kind==='selectEnhancement'?f.enhancementId:undefined;
        const e=id?byId.get(id):undefined;
        if(!e||!e.nameKnown)return [];
        const availability=interactionAvailability({exists:true,disclosed:true,authorized,conditionMet:!f.condition||ctx.game.conditionSystem.evaluateExpr(f.condition,ctx.game.state),conditionFailure:'ConditionNotMet',reasonDisclosed:condition&&e.conditionKnown});
        const fog=e.state==='fog';
        return [{id:f.id,identity:f.identity,kind:e.kind,entityId:e.entityId,title:nodeTitle(e.title,fog),ready:availability.state==='available'&&!fog,fog,...(availability.state==='disabled'?{reason:availability.reason}:{})}];
      });
      const destinations=declared.filter(f=>f.kind!=='investigate');
      const single=destinations.length===1?atlasEntity({...n,functionalities:destinations}):undefined;
      const e=single?byId.get(single.entityId):undefined;
      const nativeFunctions=functions.filter(f=>declared.some(d=>d.id===f.id));
      const fog=!identity||!!e&&!e.nameKnown&&!n.name||nativeFunctions.length>0&&nativeFunctions.every(f=>f.fog);
      const kind=utility&&identity&&e?.nameKnown?e.kind:'info',entityId=utility&&identity&&e?.nameKnown?e.entityId:n.id;
      const title=nodeTitle(n.name??e?.title??'未命名节点',fog),back=n.appearance?.sourceBackdrop;
      const investigations=!fog&&utility&&explicit&&map?ctx.game.areaMap?.getInvestigations?.(map.id,n.id)??[]:[];
      const graphTargets=new Map<string,SelectorGraphTarget>();
      const addTargets=(targets:readonly SelectorGraphTarget[],ready:boolean)=>{for(const t of targets){
        if(t.graphId===map?.id)continue;
        const dest=atlasDefinition(maps,t.graphId);
        if(!mapKnown(dest,'existence')||(!atlasLayout(dest,entities,false,n=>nodeKnown(dest,n,'existence')).nodes.some(n=>n.id===t.nodeId)&&!firstEntryRevealsLanding(ctx.game.registry,ctx.game.state,dest!.id,t.nodeId)))continue;
        const key=JSON.stringify([t.graphId,t.nodeId]),prior=graphTargets.get(key);
        graphTargets.set(key,{...t,ready:!!prior?.ready||ready&&browse(dest)});
      }};
      // The authored entrance supplies an address, not ownership. Only explicit
      // nodes can gain access through a different holder; derived nodes keep
      // their existing live-host behavior.
      const visibleFunctions=functions.filter(f=>!f.fog);
      const known=new Set<string>();
      for(const f of visibleFunctions){
        const def=explicit&&f.kind==='global-enh'&&knownEnhancements.has(f.entityId)?ctx.game.registry.enhancements.get(f.entityId):undefined;
        const entrances:GraphAddress[]=def?normalizeOwnedAffectorRules(def).flatMap(({rule})=>
          [...(rule.capabilities??[]),...rule.entries.flatMap(entry=>entry.capabilities??[])]
            .filter(grant=>grant.kind==='graph')):[];
        const targets=filterGraphTargets(sources,f.entityId,maps,entrances);
        for(const t of [...entrances,...targets])known.add(JSON.stringify([t.graphId,t.nodeId]));
        addTargets(targets,f.ready);
      }
      const constellation=n.appearance?.constellation;
      const target=constellation?.enabled&&!constellationIssue(constellation)?constellation.target:undefined;
      if(explicit&&!fog&&utility&&target&&!known.has(JSON.stringify([target.graphId,target.nodeId]))
        &&(!destinations.length||visibleFunctions.length)){
        // No synthetic entrance for an unplaced grant. An explicit constellation
        // can identify its landing even when the original holder is absent.
        addTargets(filterGraphTargets(sources,'',maps,[target]),!destinations.length||visibleFunctions.some(f=>f.ready));
      }
      return {nodeId:n.id,kind,entityId,index:e?.index??0,title,state:fog?'fog':utility?e?.state??'buyable':'buyable',stateLabel:!utility?'用途未揭示':condition?e?.label??'信息节点':'条件未揭示',kindLabel:KIND_LABEL[kind],functions,investigations,description:fog||!utility?undefined:n.description,
        position:fog?n.position:mapBody(n),planePosition:n.position,elevation:fog?0:n.appearance?.elevation??0,appearance:fog?undefined:n.appearance,
        fog,ariaLabel:KIND_LABEL[kind]+' '+title+'，'+(!utility?'用途未揭示':condition?e?.label??'信息节点':'条件未揭示'),
        graphPortal:!fog&&utility&&back && back.enabled!==false && Number.isFinite(back.offset?.x)&&Number.isFinite(back.offset?.y)&&Number.isFinite(back.scale)&&back.scale>0?{otherGraphPosition:back.offset,renderLink:!!back.renderLink,renderOtherGraph:true,constellationScale:back.scale,motion:back.motion??'breathe',depth:back.depth??'far'}:undefined,
        graphTargets:fog||!utility?[]:[...graphTargets.values()]};
    });
    const byNode=new Map(nodes.map(n=>[n.nodeId,n]));
    const edges=layout.edges.map(e=>{const a=byNode.get(e.fromNodeId)!,b=byNode.get(e.toNodeId)!;
      const owns=(n:SelectorGraphNodeView)=>n.state==='active'||n.state==='owned';
      return {from:a.nodeId,to:b.nodeId,ground:e.ground,tone:owns(a)&&owns(b)?'owned' as const:a.state==='buyable'||b.state==='buyable'?'open' as const:'base' as const};
    });
    return {graphId:address,mapId:map?.id,nameKnown,graphTitle:nameKnown?map!.name:existence?'未知星图':'星图不可用',background:authorized&&nameKnown&&mapKnown(map,'utility')?map?.background:undefined,nodes,edges,summaryText:nodes.length+' 个节点 · '+edges.length+' 条连线'};
  }
  const view=flat(graphId);
  for(const node of view.nodes){
    const c=node.appearance?.constellation;
    if(!c?.enabled||constellationIssue(c))continue;
    const t=c.target?node.graphTargets.find(t=>t.graphId===c.target?.graphId&&t.nodeId===c.target.nodeId):node.graphTargets.length===1?node.graphTargets[0]:undefined;
    if(!t)continue;
    const target=flat(t.graphId);
    if(!target.nodes.some(n=>n.nodeId===t.nodeId))continue;
    node.preview={graphId:t.graphId,targetId:t.nodeId,offset:c.offset,scale:c.scale,renderLink:!!c.renderLink,motion:c.motion??'twinkle',depth:c.depth??'near',
      nodes:target.nodes.map(n=>({id:n.nodeId,position:n.position})),edges:target.edges.map(e=>({fromNodeId:e.from,toNodeId:e.to}))};
  }
  if(parent&&parent.graphId!==graphId){
    const origin=flat(parent.graphId), entry=origin.nodes.find(n=>isNodeSelected(n,parent.sourceNode));
    const landing=view.nodes.find(n=>n.nodeId===parent.targetNodeId),p=entry?.graphPortal??DEFAULT_SELECTOR_GRAPH_PORTAL;
    if(entry&&landing&&entry.graphTargets.some(t=>t.graphId===graphId&&t.nodeId===landing.nodeId)&&(p.renderOtherGraph||p.renderLink)){
      const offset=p.otherGraphPosition,scale=selectorConstellationScale(p),anchor={x:landing.position.x+offset.x,y:landing.position.y+offset.y};
      const move=(pt:{x:number;y:number})=>({x:anchor.x+(pt.x-entry.position.x)*scale,y:anchor.y+(pt.y-entry.position.y)*scale});
      view.backdrop={constellationId:JSON.stringify([parent.graphId,entry.nodeId,graphId,landing.nodeId]),motion:p.motion??'breathe',depth:p.depth??'far',nodes:p.renderOtherGraph?origin.nodes.map(n=>({...n,position:move(n.position),planePosition:move(n.planePosition)})):[],
        edges:p.renderOtherGraph?origin.edges:[],sourceNodeId:entry.nodeId,targetNodeId:landing.nodeId,sourcePosition:anchor,showConnector:p.renderLink};
    }
  }
  return view;
}
/** 默认选中：优先用户上次选择，其次当前活动世界线，最后排序首位。 */
export function resolveSelectorSelection(
  ctx: UIContext,
  initialKind: SelectorNodeKind,
  initSelectedId: string | null,
  enhSelectedId: string | null,
): SelectorSelection | null {
  const nodes = buildSelectorGraphView(ctx).nodes;
  const inits = nodes.filter(node => node.kind === 'init');
  const enhancements = nodes.filter(node => node.kind === 'global-enh');
  const selection=(n:SelectorGraphNodeView):SelectorSelection=>({kind:n.kind,entityId:n.entityId,nodeId:n.nodeId});
  if (initialKind === 'global-enh') {
    const enh = enhancements.find(node => node.entityId === enhSelectedId) ?? enhancements[0];
    if (enh) return selection(enh);
  }
  const init = inits.find(node => node.entityId === initSelectedId) ?? inits[0];
  if (init) return selection(init);
  const fallback = enhancements[0]??nodes[0];
  return fallback?selection(fallback):null;
}

function isNodeSelected(node: SelectorGraphNodeView, selected: SelectorSelection | null): boolean {
  return !!selected && (selected.nodeId!==undefined?node.nodeId===selected.nodeId:selected.kind===node.kind&&selected.entityId===node.entityId);
}

function nodeClassName(node: SelectorGraphNodeView, selected: SelectorSelection | null): string {
  return [
    'selector-node',
    node.kind === 'init' ? 'is-init' : node.kind==='global-enh'?'is-enh':'is-info',
    `is-${node.state}`,
    isNodeSelected(node, selected) ? 'is-selected' : '',
  ].filter(Boolean).join(' ');
}

/** 原位刷新只需这些字段；SVG 节点不通过重建 innerHTML 更新。 */
export function selectorNodePresentation(node: SelectorGraphNodeView, selected: SelectorSelection | null): {
  className: string;
  ariaPressed: string;
  ariaLabel: string;
  glyph: string;
  label: string;
} {
  return {
    className: nodeClassName(node, selected),
    ariaPressed: isNodeSelected(node, selected) ? 'true' : 'false',
    ariaLabel: node.ariaLabel,
    glyph: node.fog ? '?' : '',
    label: node.title,
  };
}

/** 节点标签宽度估算：中文按 1em、拉丁按 0.55em；过长时用 textLength 压缩而不是截断。 */
function labelLengthAttribute(label: string): string {
  let units = 0;
  for (const character of label) units += /[\u3000-\u9fff]/.test(character) ? 1 : 0.55;
  return units * 12 > 100 ? ' textLength="100" lengthAdjust="spacingAndGlyphs"' : '';
}

/** 单个节点；原位刷新时复用同一 <g> 外壳，保持 DOM 身份。 */
export function renderSelectorGraphNode(
  ctx: UIContext,
  node: SelectorGraphNodeView,
  selected: SelectorSelection | null,
  interactive = true,
  backdropEntry = false,
  mapId?:string, cameraScale=1,
): string {
  const presentation = selectorNodePresentation(node, selected);
  const selectAttribute = !interactive||node.kind==='info' ? '' : node.kind === 'init'
    ? `data-init-select="${ctx.escapeHtml(node.entityId)}"`
    : `data-global-enh-select="${ctx.escapeHtml(node.entityId)}"`;
  const appearance=node.appearance??{},r=mapNodeRadius(appearance);
  const artwork=node.fog?'':renderMapNodeLayers({escapeHtml:ctx.escapeHtml,pics:ctx.game.pics},appearance);
  const counter=appearance.compensateScale?selectorNodeRenderScale(cameraScale)/cameraScale:1;
  return `
    <g class="${presentation.className}${interactive ? '' : ` is-backdrop${backdropEntry ? ' is-entry' : ''}`}"
      ${interactive ? 'data-selector-node' : ''}
      ${interactive && mapId?`data-area-map-node="${ctx.escapeHtml(node.nodeId)}" data-area-map-id="${ctx.escapeHtml(mapId)}"`:''}
      data-selector-node-kind="${node.kind}"
      data-selector-node-state="${node.state}"
      data-next-host-id="selector.node"${hostIntentAttributes('selector-node')} data-next-control-group="new" data-next-instance="${ctx.escapeHtml((interactive?'node:':'backdrop:')+node.nodeId)}"
      data-node-id="${ctx.escapeHtml(node.nodeId)}"
      data-node-x="${node.position.x}"
      data-node-y="${node.position.y}"
      ${selectAttribute}
      ${interactive ? `role="button" tabindex="0" aria-pressed="${presentation.ariaPressed}" aria-label="${ctx.escapeHtml(presentation.ariaLabel)}"` : 'aria-hidden="true" pointer-events="none"'}
      data-map-hide-rings="${!!appearance.hideRings}" data-map-compensate="${!!appearance.compensateScale}" transform="translate(${node.position.x} ${node.position.y}) scale(${counter})">
      <circle class="selector-node-hit" fill="transparent" r="${Math.max(28,r)}"></circle>
      <g class="selector-node-visual">
        ${artwork}
        ${mapNodeFeedback(appearance,'data-selector-feedback')}
        <text class="selector-node-glyph" text-anchor="middle" dy="0.35em">${presentation.glyph}</text>
        <circle class="selector-node-badge" cx="${r}" cy="${-r}" r="8"></circle>
        <path class="selector-node-check" d="M -3.4 0 L -1 2.6 L 3.6 -2.6" transform="translate(${r} ${-r})"></path>
      </g>
      <text class="selector-node-label${node.elevation === 0 ? '' : ' is-elevated'}" text-anchor="middle" x="0" y="${Math.max(41,r+21)}"${labelLengthAttribute(presentation.label)}>${ctx.escapeHtml(presentation.label)}</text>
    </g>`;
}

/** 静态跨图线与导航绘线共用路径；反向交换两端即为同一曲线的反向。 */
export function selectorGraphLinkPath(from: { x: number; y: number }, to: { x: number; y: number }): string {
  const middleX = (from.x + to.x) / 2;
  return `M ${from.x} ${from.y} C ${middleX} ${from.y}, ${middleX} ${to.y}, ${to.x} ${to.y}`;
}

export function renderAtlasScene(ctx: UIContext, view: SelectorGraphView, selected: SelectorSelection | null,viewport?:SVGSVGElement): string {
  const byId=new Map(view.nodes.map(n=>[n.nodeId,n]));
  const b=view.backdrop;
  // Backdrop positions already lie in this map. Reuse the same one-level dots
  // and edges as forward previews, without borrowing any live node or theme.
  const backdropStars=b&&b.sourcePosition?renderConstellation(b.sourcePosition,{
    graphId:b.constellationId,targetId:b.sourceNodeId,offset:{x:0,y:0},scale:1,renderLink:false,motion:b.motion,depth:b.depth,
    nodes:b.nodes.map(n=>({id:n.nodeId,position:n.position})),
    edges:b.edges.map(e=>({fromNodeId:e.from,toNodeId:e.to})),
  }):'';
  const sourceNode = view.backdrop?.nodes.find(node => node.nodeId === view.backdrop?.sourceNodeId);
  const targetNode = byId.get(view.backdrop?.targetNodeId ?? '');
  const sourcePosition = sourceNode?.position ?? view.backdrop?.sourcePosition;
  const connector = view.backdrop?.showConnector && sourcePosition && targetNode
    ? `<path class="selector-graph-cross-link atlas-star-connector" data-backdrop-link data-front-x="${targetNode.position.x}" data-front-y="${targetNode.position.y}" d="${selectorGraphLinkPath(sourcePosition, targetNode.position)}"></path>`
    : '';
  const backdrop=view.backdrop?`<g class="selector-graph-backdrop" data-constellation-id="${ctx.escapeHtml(view.backdrop.constellationId)}" aria-hidden="true" pointer-events="none">${backdropStars}${connector}</g>`:'';
  const state:MapCanvas={currentMapId:view.mapId??view.graphId,sessionId:'atlas-'+(++atlasRenderSeq),revision:0,
    selectedNodeId:view.nodes.find(n=>isNodeSelected(n,selected))?.nodeId??null,
    atlas:{backdrop,node:(data,scale)=>{
      const n=byId.get(data.id)!;
      return renderSelectorGraphNode(ctx,n,selected,true,false,view.mapId??view.graphId,scale);
    }},view:{name:view.graphTitle,background:view.background,nodes:view.nodes.map(n=>({id:n.nodeId,name:n.title,
      position:n.planePosition,appearance:{...n.appearance},ready:true,constellation:n.preview})),
      edges:view.edges.map(e=>({fromNodeId:e.from,toNodeId:e.to,ground:e.ground??false,tone:e.tone}))}};
  if(viewport){
    state.sessionId=viewport.dataset.areaMapSession??state.sessionId;
    reconcileAreaMapCanvas(viewport,runtimeMapResources(ctx,state.currentMapId,view.nameKnown),state);
    return '';
  }
  return '<div class="selector-graph-stage">'+renderAreaMapCanvas(runtimeMapResources(ctx,state.currentMapId,view.nameKnown),state,{scale:1,x:0,y:0})+'</div>';
}
let atlasRenderSeq=0;
/** 画布主体：导航、比例尺和共享的地图图层。 */
export function renderSelectorGraphWorkspace(
  ctx: UIContext,
  view: SelectorGraphView,
  selected: SelectorSelection | null,
  themeKey: string,
  graphId = 'main',
  canGoBack = false,
): string {
  const selectedKind = selected?.kind ?? 'init';
  return `
    <section class="selector-graph" data-selector-graph data-selector-graph-id="${ctx.escapeHtml(graphId)}" data-selector-theme-key="${ctx.escapeHtml(themeKey)}" data-selector-selected-kind="${selectedKind}" aria-label="世界线与全局强化节点图">
      ${canGoBack ? '<div class="selector-graph-toolbar"><button type="button" class="selector-graph-back" data-selector-graph-back>返回上一张星图</button></div>' : ''}
      <div class="selector-graph-scale">
        <label for="selector-graph-zoom">图谱比例</label>
        <input id="selector-graph-zoom" type="range" min="40" max="220" step="1" value="100" data-selector-zoom-slider aria-label="图谱比例">
        <output class="selector-graph-zoom" data-selector-zoom-readout>100%</output>
        <button type="button" class="selector-graph-reset" data-selector-zoom-reset title="复位视图" aria-label="复位视图"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="6"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/></svg></button>
      </div>
      ${renderAtlasScene(ctx, view, selected)}
    </section>`;
}

/** 工作台内容：详情随选中节点替换，节点本身不重建。 */
export function renderSelectorWorkbenchContent(
  ctx: UIContext,
  mode: InitSelectMode,
  selected: SelectorSelection | null,
  showBackToGame: boolean,
  graphId = 'main',
): string {
  if (!selected) {
    return `
      <div class="selector-detail selector-detail-empty">
        <span class="eyebrow">NODE DETAIL</span>
        <h2>选择一个节点</h2>
        <p>点击画布上的世界线或全局强化节点，查看揭示状态、条件与可用操作。</p>
      </div>`;
  }
  const node = buildSelectorGraphView(ctx, graphId).nodes.find(candidate =>isNodeSelected(candidate,selected));
  if(!node)return '';
  const detail=(node.description?'<p>'+ctx.escapeHtml(node.description)+'</p>':'')+node.functions.map(f=>{
    const content=f.fog?'<p>未知目标</p>':!f.ready?'<p>'+ctx.escapeHtml(f.title)+'</p><button type="button" class="primary-button" disabled>'+(f.reason==='ConditionNotMet'?'条件尚未满足':'暂不可用')+'</button>':f.kind==='init'?renderInitDetail(ctx,mode,f.entityId):renderGlobalEnhancementDetail(ctx,f.entityId,showBackToGame);
    return '<section data-selector-function="'+ctx.escapeHtml(f.id)+'">'+content+'</section>';
  }).join('');
  const portal = node?.graphPortal;
  const graphTargets = node?.graphTargets ?? [];
  const graphAction = graphTargets.length > 0
    ? `<section class="selector-graph-portal"><span class="eyebrow">LINKED STAR MAP</span><p>由此可进入：</p>${graphTargets.map(target => {
        const title = buildSelectorGraphView(ctx,target.graphId).graphTitle;
        return `<button type="button" class="selector-graph-enter" data-selector-graph-enter="${ctx.escapeHtml(target.graphId)}" data-selector-graph-target-node="${ctx.escapeHtml(target.nodeId)}" ${target.ready===false?'disabled':''}>进入 ${ctx.escapeHtml(title)} ↗</button>`;
      }).join('')}</section>`
    : portal
      ? `<section class="selector-graph-portal is-locked"><span class="eyebrow">LINKED STAR MAP</span><p>激活后可进入相连的星图。</p></section>`
      : '';
  const investigation=(node.investigations??[]).map((f,index)=>`<section><button type="button" class="primary-button" data-selector-investigate="${index}"${f.ready?'':' disabled'}>${ctx.escapeHtml(f.name+(f.reason==='AlreadyDiscovered'?' · 已调查':''))}</button>${!f.ready&&f.reason!=='AlreadyDiscovered'?'<p>暂不可用</p>':''}</section>`).join('');
  return `${detail}${investigation}${graphAction}`;
}

/** 工作台头部：图标、名称、类型与状态；首次渲染与选中刷新共用。 */
export function renderSelectorWorkbenchHead(ctx: UIContext, node: SelectorGraphNodeView | undefined): string {
  const badge = node
    ? `<span class="selector-workbench-badge is-${node.state}">${ctx.escapeHtml(node.stateLabel)}</span>`
    : '<span class="selector-workbench-badge is-idle">未选择</span>';
  const icon = node && !node.fog
    ? `<span class="selector-workbench-icon is-${node.state}" aria-hidden="true"><svg viewBox="-14 -14 28 28">${renderMapMainArt({escapeHtml:ctx.escapeHtml,pics:ctx.game.pics},node.appearance??{},24)}</svg></span>`
    : '';
  const title = node
    ? `<span class="selector-workbench-title">${ctx.escapeHtml(node.title)}</span>`
    : '<span class="selector-workbench-title">节点工作台</span>';
  const kind = node
    ? `<span class="selector-workbench-kind">${ctx.escapeHtml(node.kindLabel)}</span>`
    : '';
  return `
    <div data-next-selector-banner aria-hidden="true"></div><div class="selector-workbench-heading">
      <span class="eyebrow">当前节点</span>
      <div class="selector-workbench-identity">${icon}<div class="selector-workbench-titles">${title}${kind}</div></div>
    </div>
    ${badge}`;
}

/** 右侧固定工作台：独立滚动，不随画布平移 / 缩放。 */
export function renderSelectorWorkbench(
  ctx: UIContext,
  mode: InitSelectMode,
  selected: SelectorSelection | null,
  showBackToGame: boolean,
  graphId = 'main',
): string {
  const view = buildSelectorGraphView(ctx, graphId);
  const node = selected
    ? view.nodes.find(candidate => isNodeSelected(candidate,selected))
    : undefined;
  return `
    <button type="button" class="selector-workbench-toggle" data-selector-workbench-toggle aria-expanded="true" aria-controls="selector-node-workbench" aria-label="收起详情"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 6 6 6-6 6M19 5v14"/></svg></button>
    <aside id="selector-node-workbench" class="selector-workbench"${hostIntentAttributes('selector-workbench')} data-selector-workbench aria-label="节点工作台">
      <header class="selector-workbench-head">${renderSelectorWorkbenchHead(ctx, node)}</header>
      ${renderOverlayViewport('selector-workbench-body','data-selector-workbench-body',renderSelectorWorkbenchContent(ctx, mode, selected, showBackToGame, graphId))}
    </aside>`;
}
