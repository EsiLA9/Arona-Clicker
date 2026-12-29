import {mapBody,nodeVisualScale} from './area-map-geometry';
import {layer,mapLayers,type Constellation} from './area-map-layers';
import {renderOverlayViewport} from '../../interaction/overlay-scrollbar';
import type { UIContext } from '../../runtime/context';
import {areaMapGlyphs,areaMapPictures} from '../../../arona-clicker/content/other-pics';
import {renderBuiltinSvg} from '../../../data-services/builtin-svg';
import {safePictureUrl} from '../../../data-services/contracts/pic';
import {matchedBuiltinSvg,svgPictureMask} from '../shared/selected-picture';



import type { AreaMapNodeView } from '../../../arona-clicker/contracts/world/area-map-query';
import type { AreaMapCamera, AreaMapSession } from '../../workspace/area-map-session';




import { travelErrorText } from '../shared/errors';
import { buildConditionView, renderConditionTree } from '../../presentation/condition-presentation';

export function areaMapReason(reason?: string): string {
  if (reason === 'TravelUnconfirmed') return '无法确认移动结果，请重新打开游戏核对。';
  if (reason === 'CommandPreparationFailed') return '本次移动没有提交，可以检查后重试。';
  if (reason === 'Unavailable') return '目标不可用';
  if (reason === 'Locked') return '条件尚未满足';
  return reason ? travelErrorText[reason as keyof typeof travelErrorText] ?? '暂时无法操作' : '';
}

export function areaMapTravelLabel(node?: AreaMapNodeView): string {
  return node?.travelMethod === 'visited' ? '快速返回'
    : node?.travelMethod === 'transit' ? '乘交通前往'
      : node?.travelMethod === 'mapDirect' ? '导览直达' : '尝试前往';
}


function outerRadius({size=32,ring}:AreaMapNodeView['appearance']):number{
  return size/2+(ring?.style==='none'?0:(ring?.gap??10)+(ring?.width??1.5));
}

export type CanvasNode = Pick<AreaMapNodeView,'id'|'name'|'description'|'position'|'appearance'|'ready'|'current'|'reason'> & {constellation?:Constellation};
export type CanvasResources = Pick<UIContext,'escapeHtml'> & {
  pics: Pick<UIContext['game']['pics'],'urlOf'|'defOf'>;
};
export type MapCanvas = Pick<AreaMapSession,'currentMapId'|'selectedNodeId'|'revision'|'sessionId'> & {
  atlas?: { node:(node:CanvasNode,scale:number)=>string; backdrop:string };
  view: { background?:AreaMapSession['view']['background']; name:string; nodes:readonly CanvasNode[]; edges:AreaMapSession['view']['edges'] };
};

export function renderAreaMapCanvas(ctx: CanvasResources, session: MapCanvas, camera: AreaMapCamera): string {
  const esc = ctx.escapeHtml;
  const layers=mapLayers(ctx,session);
  const atlas=session.atlas;
  const [w,h]=atlas?[900,620]:[1000,700];
  return `<svg class="area-map-viewport${atlas?' selector-graph-canvas':''}" ${atlas?'data-selector-graph-viewport':''} data-camera-scale="${camera.scale}" data-area-map-viewport data-area-map-session="${esc(session.sessionId)}" viewBox="0 0 ${w} ${h}" aria-label="${esc(session.view.name)}">
      <defs><marker id="area-map-arrow-${esc(session.sessionId)}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 Z" fill="var(--muted-on-panel)" /></marker></defs>
      ${layer('fixed',layers.fixed)}
      <g data-area-map-world ${atlas?'class="selector-graph-world" data-selector-graph-world':''} transform="translate(${camera.x} ${camera.y}) scale(${camera.scale})">
        ${layer('background',layers.background)}${atlas?.backdrop??''}${layer('previews',layers.previews)}${layer('ground',layers.ground)}
        <g data-area-map-edges ${atlas?'class="selector-graph-edges"':''}>${renderAreaMapEdges(session)}</g>
        ${layer('heights',layers.heights)}
        <g data-area-map-nodes>${session.view.nodes.map(node => renderAreaMapNode(ctx, session, node,camera.scale)).join('')}</g>
      </g>
      <text data-area-map-empty x="500" y="350" text-anchor="middle" ${session.view.nodes.length ? 'hidden display="none"' : ''}>这张地图暂无可见节点</text>
    </svg>`;
}

export function renderMapNodeArt(ctx:CanvasResources,appearance:CanvasNode['appearance'],size:number){
  const esc=ctx.escapeHtml,radius=size/2,symbol=appearance.symbol??(appearance.kind==='portal'?'gate':appearance.kind==='landmark'?'pin':'circle');
  // Circle remains an independent map primitive. Other node drawings also have
  // a selectable Pic identity, including the built-in semantic symbol choices.
  const fallbackPicture=symbol==='circle'?undefined:areaMapPictures[symbol];
  const pathArt=(key:keyof typeof areaMapGlyphs,ref:string)=>
    `<path class="area-map-node__point" data-pic-id="${esc(ref)}" data-pic-theme="" transform="scale(${size/24}) translate(-12 -12)" d="${areaMapGlyphs[key]}" fill-rule="evenodd" stroke-linecap="round" stroke-linejoin="round" />`;
  const fallback=symbol==='circle'?`<circle class="area-map-node__point" r="${radius}" />`:pathArt(symbol,fallbackPicture!.id);
  const preferred=appearance.iconPicId;
  const preferredUrl=preferred?ctx.pics.urlOf(preferred):undefined;
  const pictureId=safePictureUrl(preferredUrl)?preferred:fallbackPicture?.id;
  const picture=pictureId?ctx.pics.defOf(pictureId):undefined;
  const icon=pictureId?ctx.pics.urlOf(pictureId):undefined;
  const trusted=matchedBuiltinSvg(picture,icon);
  const selectedSymbol=(Object.keys(areaMapPictures) as (keyof typeof areaMapPictures)[]).find(key=>areaMapPictures[key]===trusted);
  const box=`x="${-radius}" y="${-radius}" width="${size}" height="${size}"`;
  const mask=trusted?'':svgPictureMask(picture,icon,box);
  return selectedSymbol?pathArt(selectedSymbol,pictureId!)
    :trusted?renderBuiltinSvg({...trusted,id:esc(pictureId!)},`class="area-map-node__picture" data-area-map-picture x="${-radius}" y="${-radius}" width="${size}" height="${size}" aria-hidden="true"`)
    :mask&&icon?`<g data-area-map-picture>${fallback}</g><g style="display:none">${mask}</g><image opacity="0" pointer-events="none" href="${esc(icon)}" ${box} onload="this.previousElementSibling.style.display='';this.previousElementSibling.previousElementSibling.style.display='none';this.remove()" onerror="this.remove()" />`
    :safePictureUrl(icon)?`<g data-area-map-picture>${fallback}</g><image data-pic-id="${esc(pictureId!)}" href="${esc(icon)}" x="${-radius}" y="${-radius}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet" onload="this.previousElementSibling.style.display='none'" onerror="this.remove()" />`:fallback;
}

export function renderAreaMapNode(ctx: CanvasResources, session: MapCanvas, node: CanvasNode,scale=1): string {
  if(session.atlas)return session.atlas.node(node,scale);
  const esc = ctx.escapeHtml;
  const {kind,symbol=kind==='portal'?'gate':kind==='landmark'?'pin':'circle',size=32,ring,shadow}=node.appearance;
  const body=mapBody(node);
  const compensate=node.appearance.compensateScale;
  const radius=size/2, width=ring?.width??1.5;
  const dashed=(ring?.style??(kind==='portal'?'dashed':'solid'))==='dashed';
  const outer=outerRadius(node.appearance);
  const bottom=shadow?(shadow.offsetY??radius)+(shadow.height??size*.32)/2:0;
  const core=renderMapNodeArt(ctx,node.appearance,size);
  return `<g class="area-map-node area-map-node--${node.appearance.kind}" data-area-map-node="${esc(node.id)}"
      data-area-map-id="${esc(session.currentMapId)}" data-area-map-revision="${session.revision}"
      ${compensate?`data-map-anchor="translate(${body.x} ${body.y})"`:''}
      transform="translate(${body.x} ${body.y})${compensate?' scale('+nodeVisualScale(scale)/scale+')':''}" role="button" tabindex="0"
      aria-label="${esc(node.name)}" aria-pressed="${session.selectedNodeId === node.id}" data-available="${node.ready}" data-current="${!!node.current}">
    <title>${esc([node.name, node.description, node.ready ? '' : areaMapReason(node.reason)].filter(Boolean).join(' · '))}</title>
    ${shadow?`<ellipse class="area-map-node__shadow" pointer-events="none" cx="${shadow.offsetX??0}" cy="${shadow.offsetY??radius}" rx="${(shadow.width??size*1.25)/2}" ry="${(shadow.height??size*.32)/2}" fill="${esc(shadow.color??'#29456138')}"/>`:''}
    ${node.appearance.plate?`<circle class="area-map-node__plate" r="${radius+5}" fill="var(--panel)" stroke="var(--line)"/>`:''}
    <circle class="area-map-node__hit" fill="transparent" r="${Math.max(28,outer)}" />
    ${ring?.style==='none'?'':`<circle class="area-map-node__ring" r="${outer-width/2}" stroke="${esc(ring?.color??'var(--muted-on-panel)')}" stroke-width="${width}" stroke-dasharray="${dashed?'5 5':'none'}" />`}
    ${core}
    <circle class="area-map-node__focus" r="${outer+3}" pointer-events="none" />
    <text class="area-map-node__name" y="${Math.max(49,outer+21,bottom+18)}" text-anchor="middle">${esc(node.name)}</text>
  </g>`;
}

export function renderAreaMapEdges(session: MapCanvas): string {
  const nodes = new Map(session.view.nodes.map(node => [node.id, node]));
  return session.view.edges.map(edge => {
    const from = nodes.get(edge.fromNodeId)!, to = nodes.get(edge.toNodeId)!;
    if(!from||!to)return '';
    const a=mapBody(from), b=mapBody(to);
    const dx = b.x - a.x, dy = b.y - a.y;
    const length = Math.hypot(dx, dy) || 1;
    const start=from.appearance.compensateScale?0:outerRadius(from.appearance)+4;
    const end=to.appearance.compensateScale?0:outerRadius(to.appearance)+4;
    if((!dx&&!dy)||start+end>=length)return '';
    return `<line ${session.atlas?'class="selector-graph-edge is-'+(('tone' in edge && ['open','owned'].includes(String(edge.tone)))?edge.tone:'base')+'"':''} data-area-map-edge="${encodeURIComponent(edge.fromNodeId)}:${encodeURIComponent(edge.toNodeId)}" x1="${a.x + dx / length * start}" y1="${a.y + dy / length * start}" x2="${b.x - dx / length * end}" y2="${b.y - dy / length * end}" ${edge.directed ? `marker-end="url(#area-map-arrow-${session.sessionId})"` : ''} />`;
  }).join('');
}

export function renderAreaMapDetail(ctx: UIContext, session: AreaMapSession): string {
  const node = session.view.nodes.find(node => node.id === session.selectedNodeId);
  const esc = ctx.escapeHtml;
  const title = node?.name ?? session.view.name;
  const description = node ? node.description : session.view.description;
  const conditions = node?.conditions?.map(condition => renderConditionTree(buildConditionView(condition, {
    nameOf: ctx.nameOf, formatNumber: ctx.formatNumber, evaluate: cond => ctx.game.conditionSystem.evaluateExpr(cond, ctx.game.state),
  }), esc)).join('') ?? '';
  return `<h2>${esc(title)}</h2>${description ? `<p>${esc(description)}</p>` : ''}
    ${node?.visited !== undefined ? `<p class="area-map-detail__visit">${node.current ? '当前位置' : node.visited ? '已到访' : '尚未到访'}</p>` : ''}
    ${node ? `<p class="area-map-detail__status">${esc(node.ready ? node.actionKind === 'openMap' ? '点击节点打开地图' : node.actionKind === 'attemptAreaTravel' ? areaMapTravelLabel(node) : '信息节点' : areaMapReason(node.reason))}</p>`
      : '<p class="area-map-detail__status">选择节点查看详情</p>'}${conditions}`;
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
  const center = toolbar + renderAreaMapCanvas({escapeHtml:ctx.escapeHtml,pics:ctx.game.pics}, session, camera);
  const detail = `<section data-area-map-detail>${renderAreaMapDetail(ctx, session)}</section>`;
  const right = renderOverlayViewport('area-map-detail','data-area-map-detail-scroll data-scroll-owner="content-region"',detail);
  const actions = `<div class="area-map-actions" data-area-map-actions>
         <button type="button" data-area-map-action="travel" data-next-wave-navigation data-area-map-travel-node="${esc(selected?.id ?? '')}" data-area-map-id="${esc(session.currentMapId)}" data-area-map-revision="${session.revision}" ${selected?.actionKind === 'attemptAreaTravel' ? '' : 'hidden'} ${selected?.ready && !session.submitting ? '' : 'disabled'}>${areaMapTravelLabel(selected)}</button>
         <p data-area-map-feedback role="status">${esc(session.feedback?.text ?? '')}</p>
       </div>`;
  return {center,right,actions};
}

export function renderAreaMapCollection(ctx: UIContext): string {
  const collectedMaps = ctx.game.areaMap.getCollectedMapEntries();
  return `<div class="area-map-collection" role="group" aria-label="已收录地图"><span>图册</span>${collectedMaps.length
    ? collectedMaps.map((entry, index) => `<button type="button" data-area-map-switch="${index}"${entry.available ? '' : ' disabled'}>${ctx.escapeHtml(entry.name)}</button>`).join('')
    : '<small>暂无已收录地图</small>'}</div>`;
}
