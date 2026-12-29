import {runtimeMapResources,mapThemeStyle} from './map-theme';
import {mapNodeSize,mapNodeRadius,renderMapMainArt,renderMapNodeLayers,mapNodeFeedback,mapEdgeAnchor,mapEdgeEndpoints} from './map-node-art';
import {mapBody,nodeVisualScale} from './area-map-geometry';
import {layer,mapLayers,type Constellation} from './area-map-layers';
import {renderOverlayViewport} from '../../interaction/overlay-scrollbar';
import type { UIContext } from '../../runtime/context';







import type { AreaMapNodeView,AreaMapFunctionView } from '../../../arona-clicker/contracts/world/area-map-query';
import type { AreaMapCamera, AreaMapSession } from '../../workspace/area-map-session';




import { travelErrorText } from '../shared/errors';
import { buildConditionView, renderConditionTree } from '../../presentation/condition-presentation';

export function areaMapReason(reason?: string): string {
  if (reason === 'TravelUnconfirmed') return '无法确认移动结果，请重新打开游戏核对。';
  if (reason === 'CommandPreparationFailed') return '本次移动没有提交，可以检查后重试。';
  if (reason === 'Unavailable') return '目标不可用';
  if (reason === 'Locked') return '条件尚未满足';
  if (reason === 'AlreadyDiscovered') return '已调查';
  return reason ? travelErrorText[reason as keyof typeof travelErrorText] ?? '暂时无法操作' : '';
}

export function areaMapTravelLabel(node?: AreaMapFunctionView): string {
  return node?.travelMethod === 'visited' ? '快速返回'
    : node?.travelMethod === 'transit' ? '乘交通前往'
      : node?.travelMethod === 'mapDirect' ? '导览直达' : '尝试前往';
}


export type CanvasNode = Pick<AreaMapNodeView,'id'|'name'|'description'|'position'|'appearance'|'ready'|'current'|'reason'> & {constellation?:Constellation};
export type CanvasResources = Pick<UIContext,'escapeHtml'> & {
  pics: Pick<UIContext['game']['pics'],'urlOf'|'defOf'>;
  themeVars?:Readonly<Record<string,string>>;
};
export type MapCanvas = Pick<AreaMapSession,'currentMapId'|'selectedNodeId'|'revision'|'sessionId'> & {
  atlasLayout?:boolean;
  atlas?: { node:(node:CanvasNode,scale:number)=>string; backdrop:string };
  view: { background?:AreaMapSession['view']['background']; name:string; nodes:readonly CanvasNode[]; edges:AreaMapSession['view']['edges'] };
};

export function renderAreaMapCanvas(ctx: CanvasResources, session: MapCanvas, camera: AreaMapCamera): string {
  const esc = ctx.escapeHtml;
  const layers=mapLayers(ctx,session);
  const atlas=session.atlas;
  const [w,h]=atlas||session.atlasLayout?[900,620]:[1000,700];
  return `<svg class="area-map-viewport${atlas?' selector-graph-canvas':''}" ${atlas?'data-selector-graph-viewport':''} data-camera-scale="${camera.scale}" data-area-map-viewport data-area-map-session="${esc(session.sessionId)}" viewBox="0 0 ${w} ${h}"${ctx.themeVars?' style="'+esc(mapThemeStyle(ctx.themeVars))+'"':''} aria-label="${esc(session.view.name)}">
      <defs><marker id="area-map-arrow-${esc(session.sessionId)}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 Z" fill="var(--muted-on-panel)" /></marker></defs>
      ${layer('fixed',layers.fixed)}
      <g data-area-map-world ${atlas?'class="selector-graph-world" data-selector-graph-world':''} transform="translate(${camera.x} ${camera.y}) scale(${camera.scale})">
        ${layer('background',layers.background)}${atlas?.backdrop??''}${layer('previews',layers.previews)}${layer('ground',layers.ground)}
        <g data-area-map-edges ${atlas?'class="selector-graph-edges"':''}>${renderAreaMapEdges(session,camera.scale)}</g>
        ${layer('heights',layers.heights)}
        <g data-area-map-nodes>${session.view.nodes.map(node => renderAreaMapNode(ctx, session, node,camera.scale)).join('')}</g>
      </g>
      <text data-area-map-empty x="500" y="350" text-anchor="middle" ${session.view.nodes.length ? 'hidden display="none"' : ''}>这张地图暂无可见节点</text>
    </svg>`;
}

export const renderMapNodeArt=renderMapMainArt;

export function renderAreaMapNode(ctx: CanvasResources, session: MapCanvas, node: CanvasNode,scale=1): string {
  if(session.atlas)return session.atlas.node(node,scale);
  const esc = ctx.escapeHtml;
  const body=mapBody(node),a=node.appearance,size=mapNodeSize(a),outer=mapNodeRadius(a),compensate=a.compensateScale;
  const shadow=a.shadow;
  const bottom=shadow?(shadow.offsetY??size/2)+(shadow.height??size*.32)/2:0;
  return `<g class="area-map-node" data-area-map-node="${esc(node.id)}"
      data-area-map-id="${esc(session.currentMapId)}" data-map-session-key="${esc(session.sessionId)}" data-area-map-revision="${session.revision}"
      ${compensate?`data-map-anchor="translate(${body.x} ${body.y})"`:''}
      transform="translate(${body.x} ${body.y})${compensate?' scale('+nodeVisualScale(scale)/scale+')':''}" role="button" tabindex="0"
      aria-label="${esc(node.name)}" aria-pressed="${session.selectedNodeId === node.id}" data-map-hide-rings="${!!a.hideRings}" data-available="${node.ready}" data-current="${!!node.current}">
    <title>${esc([node.name, node.description, node.ready ? '' : areaMapReason(node.reason)].filter(Boolean).join(' · '))}</title>
    ${renderMapNodeLayers(ctx,a)}
    <circle class="area-map-node__hit" fill="transparent" r="${Math.max(28,outer)}" />
    ${mapNodeFeedback(a)}
    <text class="area-map-node__name" y="${Math.max(49,outer+21,bottom+18)}" text-anchor="middle">${esc(node.name)}</text>
  </g>`;
}

export function renderAreaMapEdges(session: MapCanvas,scale=1): string {
  const nodes = new Map(session.view.nodes.map(node => [node.id, node]));
  return session.view.edges.map(edge => {
    const from = nodes.get(edge.fromNodeId)!, to = nodes.get(edge.toNodeId)!;
    if(!from||!to)return '';
    const anchors=[mapEdgeAnchor(mapBody(from),from.appearance),mapEdgeAnchor(mapBody(to),to.appearance)] as const;
    const pos=mapEdgeEndpoints(...anchors,scale);
    const encode=JSON.stringify(anchors);
    const cls=session.atlas?' class="selector-graph-edge is-'+(('tone' in edge&&['open','owned'].includes(String(edge.tone)))?edge.tone:'base')+'"':'';
    return '<line'+cls+' data-area-map-edge="'+encodeURIComponent(edge.fromNodeId)+':'+encodeURIComponent(edge.toNodeId)+'" data-map-edge-anchors="'+encode.replace(/"/g,'&quot;')+'" x1="'+pos.x1+'" y1="'+pos.y1+'" x2="'+pos.x2+'" y2="'+pos.y2+'"'+(pos.hidden?' display="none"':'')+(edge.directed?' marker-end="url(#area-map-arrow-'+session.sessionId+')"':'')+'/>';

  }).join('');
}

export function renderAreaMapDetail(ctx: UIContext, session: AreaMapSession): string {
  const node = session.view.nodes.find(node => node.id === session.selectedNodeId);
  const esc = ctx.escapeHtml;
  const title = node?.name ?? session.view.name;
  const description = node ? node.description : session.view.description;
  const functions=node?.functionalities.map(f=>{
    const conditions=f.conditions?.map(condition => renderConditionTree(buildConditionView(condition, {
    nameOf: ctx.nameOf, formatNumber: ctx.formatNumber, evaluate: cond => ctx.game.conditionSystem.evaluateExpr(cond, ctx.game.state),
  }), esc)).join('') ?? '';
    const button=f.action.kind==='openMap'?'打开地图':areaMapTravelLabel(f);
    return '<section class="area-map-detail__function"><h3>'+esc(f.name)+'</h3><p>'+esc(f.ready?(f.current?'当前位置':f.visited?'已到访':'可用'):areaMapReason(f.reason))+'</p>'+conditions+'</section>';
  }).join('')??'';
  return `<h2>${esc(title)}</h2>${description ? `<p>${esc(description)}</p>` : ''}
    ${node ? `<p class="area-map-detail__status">${node.functionCount===0?'信息节点':''}</p>` : '<p class="area-map-detail__status">选择节点查看详情</p>'}${functions}`;
}

export function renderAreaMapSurface(ctx: UIContext, session: AreaMapSession): {center:string;right:string;actions:string} {
  const esc = ctx.escapeHtml;
  const camera = session.viewports.get(session.currentMapId)!;
  const selected = session.view.nodes.find(node => node.id === session.selectedNodeId);
  const collection = renderAreaMapCollection(ctx);
  const toolbar = `<nav class="area-map-toolbar" aria-label="地图操作">
    <strong data-area-map-title>${esc(session.view.name)}</strong>
    ${collection}
    <button type="button" data-area-map-action="back" ${session.history.length ? '' : 'disabled'}>上一图</button>
    <button type="button" data-area-map-action="current">当前区域地图</button>
    <button type="button" data-area-map-action="fit">适应视图</button>
    <button type="button" data-area-map-action="reset">重置视角</button>
    <button type="button" data-area-map-action="close" data-next-wave-navigation>关闭地图</button>
  </nav>`;
  const center = toolbar + renderAreaMapCanvas(runtimeMapResources(ctx,session.currentMapId,session.view.nameKnown), session, camera);
  const detail = `<section data-area-map-detail>${renderAreaMapDetail(ctx, session)}</section>`;
  const right = renderOverlayViewport('area-map-detail','data-area-map-detail-scroll data-scroll-owner="content-region"',detail);
  const actions = `<div class="area-map-actions" data-area-map-actions>
         ${renderMapFunctionActions(ctx,session)}
         <p data-area-map-feedback role="status">${esc(session.feedback?.text ?? '')}</p>
       </div>`;
  return {center,right,actions};
}

export function renderMapFunctionActions(ctx:UIContext,session:AreaMapSession){
  const esc=ctx.escapeHtml,node=session.view.nodes.find(n=>n.id===session.selectedNodeId);
  return node?.functionalities.map((f,index)=>{
    const a=f.action;
    if(a.kind!=='attemptAreaTravel'&&a.kind!=='openMap'&&a.kind!=='investigate')return '';
    const travel=a.kind==='attemptAreaTravel', investigate=a.kind==='investigate';
    const action=investigate?'investigate':travel?'travel':'open-function';
    const label=investigate?f.reason==='AlreadyDiscovered'?f.name+' · 已调查':f.name:(travel?areaMapTravelLabel(f):'打开地图')+(node.functionCount>1?' · '+f.name:'');
    return '<button type="button" data-area-map-action="'+action+'"'+(investigate?'':' data-next-wave-navigation')+' data-area-map-travel-node="'+esc(node.id)+'" data-area-map-function="'+index+'" data-area-map-id="'+esc(session.currentMapId)+'" data-map-session-key="'+esc(session.sessionId)+'" data-area-map-revision="'+session.revision+'" '+(f.ready&&!session.submitting?'':'disabled')+'>'+esc(label)+'</button>';
  }).join('')??'';
}
export function renderAreaMapCollection(ctx: UIContext): string {
  const collectedMaps = ctx.game.areaMap.getCollectedMapEntries();
  return `<div class="area-map-collection" role="group" aria-label="已收录地图"><span>图册</span>${collectedMaps.length
    ? collectedMaps.map((entry, index) => `<button type="button" data-area-map-switch="${index}"${entry.available ? '' : ' disabled'}>${ctx.escapeHtml(entry.name)}</button>`).join('')
    : '<small>暂无已收录地图</small>'}</div>`;
}
