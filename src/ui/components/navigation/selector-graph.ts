import {renderMapNodeArt,renderAreaMapCanvas,type MapCanvas} from '../map/area-map-workspace';
import {reconcileAreaMapCanvas} from '../../workspace/area-map-dom';
import {constellationIssue,type AtlasStarMotion,type AtlasStarDepth,type AreaMapDef,type AreaMapNodeDef} from '../../../data-services/contracts/area-map';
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
  iconPath: string;
  /** 是否处于迷雾态：只显示问号与占位名称。 */
  fog: boolean;
  ariaLabel: string;
  /** 该节点声明的图间关系；位置按轴测平面坐标解释。 */
  graphPortal?: SelectorGraphPortalDef;
  /** 当前由此实体挂载的 Active Affector 提供的具体图/节点目标。 */
  graphTargets: SelectorGraphTarget[];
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

const NODE_VISUAL_SCALE = 0.68;

/** 屏幕内的节点尺寸独立于布局间距；放大画布或退场时最多为原尺寸的 1.5 倍。 */
export function selectorNodeRenderScale(cameraScale: number): number {
  return nodeVisualScale(cameraScale);
}

/** 纯视觉高程；不参与可见性、购买、世界线归属或效果判断。 */
const KIND_LABEL: Record<SelectorNodeKind, string> = {
  'init': '世界线',
  'global-enh': '全局强化',
};

/** 节点内的线性图符；只做视觉区分，不代表新的实体类型。 */
const INIT_ICONS = [
  'M -9 7 L 0 -8 L 9 7 Z M -12 7 H 12',
  'M -9 8 V -6 M 9 8 V -6 M -9 -2 H 9 M -3 8 V -2',
  'M -10 0 A 10 6 0 1 0 10 0 A 10 6 0 1 0 -10 0 M -6 5 H 6',
  'M -12 3 H 12 M -12 -1 H 12 M -8 3 V -1 M 8 3 V -1 M -2 3 V -1 M 2 3 V -1',
  'M -6 8 V -8 M 6 8 V -8 M -6 -8 H 6 M -9 8 H 9 M -2 -3 V 2',
] as const;

const ENH_ICONS = [
  'M 0 -9 V -4 M 0 4 V 9 M -9 0 H -4 M 4 0 H 9 M -6.5 -6.5 L -3 -3 M 3 3 L 6.5 6.5 M 6.5 -6.5 L 3 -3 M -3 3 L -6.5 6.5',
  'M 0 -9 L 8 -4.5 V 4.5 L 0 9 L -8 4.5 V -4.5 Z M -3 0 H 3',
  'M -8 0 H -4 M 4 0 H 8 M 0 -8 V -4 M 0 4 V 8 M -5.5 -5.5 L -2.8 -2.8 M 2.8 2.8 L 5.5 5.5 M 5.5 -5.5 L 2.8 -2.8 M -2.8 2.8 L -5.5 5.5',
  'M -6 8 V 2 L -2 -6 V -8 H 2 V -6 L 6 2 V 8 Z M -6 8 H 6',
  'M -11 6 H -2 V 0 H 6 V -6 H 11 M -2 6 V 0 M 6 0 V -6',
  'M 0 -9 L 8 -5 V 2 C 8 6 4 8 0 9 C -4 8 -8 6 -8 2 V -5 Z',
] as const;

/** 二维画布坐标。 */
interface ScreenPoint { x: number; y: number }

/** 无单独图片时的简笔图标。 */
function iconFor(kind: SelectorNodeKind, index: number): string {
  const icons = kind === 'init' ? INIT_ICONS : ENH_ICONS;
  return icons[index % icons.length];
}

function nodeTitle(title: string, fog: boolean): string {
  return fog || title === '???' ? '未知节点' : title;
}

type Sources=ReturnType<NonNullable<UIContext['game']['affectorEngine']['getActiveGraphCapabilitySources']>>;
export function filterGraphTargets(sources:Sources,entityId:string,maps:ReadonlyMap<string,AreaMapDef>):SelectorGraphTarget[]{
  const unique=new Map<string,SelectorGraphTarget>();
  for(const [graphId,grants] of sources){
    const map=maps.get(graphId);if(map?.type!=='atlas')continue;
    for(const g of grants)if(g.mountEntityId===entityId&&map.nodes.some(n=>n.id===g.nodeId)){
      unique.set(JSON.stringify([graphId,g.nodeId]),{graphId,nodeId:g.nodeId,instanceId:g.instanceId,label:g.label});
    }
  }
  return [...unique.values()];
}

export function buildSelectorGraphView(ctx:UIContext,graphId='main',parent?:{graphId:string;sourceNode:SelectorSelection;targetNodeId:string;portal:SelectorGraphPortalDef}):SelectorGraphView{
  const maps=ctx.game.registry.areaMaps??new Map<string,AreaMapDef>(), sources=ctx.game.affectorEngine.getActiveGraphCapabilitySources?.()??new Map();
  const entities=[
    ...visibleInitsByTilt(ctx).map((s,i)=>({kind:'init' as const,entityId:s.id,index:i,state:initNodeState(s),title:initDisplayName(s),label:initStateLabel(s)})),
    ...visibleGlobalEnhancements(ctx).map((s,i)=>({kind:'global-enh' as const,entityId:s.id,index:i,state:enhancementNodeState(s),title:enhancementDisplayName(s),label:enhancementStateLabel(s)}))
  ];
  const byId=new Map(entities.map(e=>[e.entityId,e]));
  function flat(address:string):SelectorGraphView{
    const map=atlasDefinition(maps,address);
    const layout=atlasLayout(map,entities,address==='main');
    const nodes:SelectorGraphNodeView[]=layout.nodes.map(n=>{
      const e=byId.get(atlasEntity(n)!.entityId)!, fog=e.state==='fog', title=nodeTitle(e.title,fog), back=n.appearance?.sourceBackdrop;
      return {nodeId:n.id,kind:e.kind,entityId:e.entityId,index:e.index,title,state:e.state,stateLabel:e.label,kindLabel:KIND_LABEL[e.kind],
        position:mapBody(n),planePosition:n.position,elevation:n.appearance?.elevation??0,appearance:n.appearance,
        iconPath:iconFor(e.kind,e.index),fog,ariaLabel:KIND_LABEL[e.kind]+' '+title+'，'+e.label,
        graphPortal:back && back.enabled!==false && Number.isFinite(back.offset?.x)&&Number.isFinite(back.offset?.y)&&Number.isFinite(back.scale)&&back.scale>0?{otherGraphPosition:back.offset,renderLink:!!back.renderLink,renderOtherGraph:true,constellationScale:back.scale,motion:back.motion??'breathe',depth:back.depth??'far'}:undefined,
        graphTargets:filterGraphTargets(sources,e.entityId,maps).filter(t=>{if(t.graphId===map?.id)return false;const n=maps.get(t.graphId)?.nodes.find(n=>n.id===t.nodeId);const target=n&&atlasEntity(n);return !!target && byId.has(target.entityId)})};
    });
    const byNode=new Map(nodes.map(n=>[n.nodeId,n]));
    const edges=layout.edges.map(e=>{const a=byNode.get(e.fromNodeId)!,b=byNode.get(e.toNodeId)!;
      const owns=(n:SelectorGraphNodeView)=>n.state==='active'||n.state==='owned';
      return {from:a.nodeId,to:b.nodeId,ground:e.ground,tone:owns(a)&&owns(b)?'owned' as const:a.state==='buyable'||b.state==='buyable'?'open' as const:'base' as const};
    });
    return {graphId:address,mapId:map?.id,graphTitle:map?.name??(address==='main'?'世界星图':'星图不可用'),background:map?.background,nodes,edges,summaryText:nodes.length+' 个节点 · '+edges.length+' 条连线'};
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
  const selection=(n:SelectorGraphNodeView):SelectorSelection=>nodes.some(other=>other!==n && other.kind===n.kind && other.entityId===n.entityId)?{kind:n.kind,entityId:n.entityId,nodeId:n.nodeId}:{kind:n.kind,entityId:n.entityId};
  if (initialKind === 'global-enh') {
    const enh = enhancements.find(node => node.entityId === enhSelectedId) ?? enhancements[0];
    if (enh) return selection(enh);
  }
  const init = inits.find(node => node.entityId === initSelectedId) ?? inits[0];
  if (init) return selection(init);
  const fallback = enhancements[0];
  return fallback?selection(fallback):null;
}

function isNodeSelected(node: SelectorGraphNodeView, selected: SelectorSelection | null): boolean {
  return !!selected && (selected.nodeId===undefined||node.nodeId===selected.nodeId) && selected.kind === node.kind && selected.entityId === node.entityId;
}

function nodeClassName(node: SelectorGraphNodeView, selected: SelectorSelection | null): string {
  return [
    'selector-node',
    node.kind === 'init' ? 'is-init' : 'is-enh',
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
  const selectAttribute = !interactive ? '' : node.kind === 'init'
    ? `data-init-select="${ctx.escapeHtml(node.entityId)}"`
    : `data-global-enh-select="${ctx.escapeHtml(node.entityId)}"`;
  const appearance=node.appearance,ring=appearance?.ring,shadow=appearance?.shadow;
  const icon = node.fog
    ? ''
    : appearance && (appearance.iconPicId||appearance.symbol) && ctx.game?.pics
      ? '<g class="selector-node-icon">'+renderMapNodeArt({escapeHtml:ctx.escapeHtml,pics:ctx.game.pics},{...appearance,kind:appearance.kind??'point'},18)+'</g>'
      : `<path class="selector-node-icon" d="${node.iconPath}"></path>`;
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
      transform="translate(${node.position.x} ${node.position.y}) scale(${selectorNodeRenderScale(cameraScale)/cameraScale})">
      <circle class="selector-node-hit" r="42"></circle>
      ${shadow?`<ellipse class="map-actor-shadow" aria-hidden="true" pointer-events="none" cx="${shadow.offsetX??0}" cy="${shadow.offsetY??16}" rx="${(shadow.width??40)/2}" ry="${(shadow.height??10)/2}" fill="${ctx.escapeHtml(shadow.color??'#29456138')}"/>`:''}
      <g class="selector-node-visual" transform="scale(${NODE_VISUAL_SCALE*(appearance?.size??32)/32})">
        ${ring?.style==='none'?'':`<circle class="selector-node-ring" r="${27+(ring?.gap??9)}" style="${ring?.width!==undefined?'stroke-width:'+ring.width+';':''}${ring?.color?'stroke:'+ctx.escapeHtml(ring.color)+';':''}${ring?.style==='dashed'?'stroke-dasharray:5 5;':''}"></circle>`}
        <circle class="selector-node-body" r="27"></circle>
        ${appearance?.plate===false?'':'<circle class="selector-node-icon-plate" r="13" aria-hidden="true"></circle>'}
        ${icon}
        <text class="selector-node-glyph" text-anchor="middle" dy="0.35em">${presentation.glyph}</text>
        <circle class="selector-node-badge" cx="19" cy="-19" r="8"></circle>
        <path class="selector-node-check" d="M -3.4 0 L -1 2.6 L 3.6 -2.6" transform="translate(19 -19)"></path>
      </g>
      <text class="selector-node-label${node.elevation === 0 ? '' : ' is-elevated'}" text-anchor="middle" x="0" y="41"${labelLengthAttribute(presentation.label)}>${ctx.escapeHtml(presentation.label)}</text>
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
      position:n.planePosition,appearance:{...n.appearance,kind:n.appearance?.kind??'point'},ready:true,constellation:n.preview})),
      edges:view.edges.map(e=>({fromNodeId:e.from,toNodeId:e.to,ground:e.ground??false,tone:e.tone}))}};
  if(viewport){
    state.sessionId=viewport.dataset.areaMapSession??state.sessionId;
    reconcileAreaMapCanvas(viewport,{escapeHtml:ctx.escapeHtml,pics:ctx.game.pics},state);
    return '';
  }
  return '<div class="selector-graph-stage">'+renderAreaMapCanvas({escapeHtml:ctx.escapeHtml,pics:ctx.game.pics},state,{scale:1,x:0,y:0})+'</div>';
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
  const detail = selected.kind === 'init'
    ? renderInitDetail(ctx, mode, selected.entityId)
    : renderGlobalEnhancementDetail(ctx, selected.entityId, showBackToGame);
  const node = buildSelectorGraphView(ctx, graphId).nodes.find(candidate =>
    isNodeSelected(candidate,selected));
  const portal = node?.graphPortal;
  const graphTargets = node?.graphTargets ?? [];
  const graphAction = graphTargets.length > 0
    ? `<section class="selector-graph-portal"><span class="eyebrow">LINKED STAR MAP</span><p>由此可进入：</p>${graphTargets.map(target => {
        const title = ctx.game.registry.areaMaps.get(target.graphId)?.name ?? target.graphId;
        return `<button type="button" class="selector-graph-enter" data-selector-graph-enter="${ctx.escapeHtml(target.graphId)}" data-selector-graph-target-node="${ctx.escapeHtml(target.nodeId)}">进入 ${ctx.escapeHtml(title)} ↗</button>`;
      }).join('')}</section>`
    : portal
      ? `<section class="selector-graph-portal is-locked"><span class="eyebrow">LINKED STAR MAP</span><p>激活后可进入相连的星图。</p></section>`
      : '';
  return `${detail}${graphAction}`;
}

/** 工作台头部：图标、名称、类型与状态；首次渲染与选中刷新共用。 */
export function renderSelectorWorkbenchHead(ctx: UIContext, node: SelectorGraphNodeView | undefined): string {
  const badge = node
    ? `<span class="selector-workbench-badge is-${node.state}">${ctx.escapeHtml(node.stateLabel)}</span>`
    : '<span class="selector-workbench-badge is-idle">未选择</span>';
  const icon = node && !node.fog
    ? `<span class="selector-workbench-icon is-${node.state}" aria-hidden="true"><svg viewBox="-14 -14 28 28"><path d="${node.iconPath}"></path></svg></span>`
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
