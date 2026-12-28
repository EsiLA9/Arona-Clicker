import {renderOverlayViewport} from '../../interaction/overlay-scrollbar';
import type { UIContext } from '../../runtime/context';



import type { AreaMapNodeView } from '../../../arona-clicker/contracts/world/area-map-query';
import type { AreaMapSession } from '../../workspace/area-map-session';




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

type SymbolId=NonNullable<AreaMapNodeView['appearance']['symbol']>;
// Flat primitives on a 24-unit grid keep the interactive anchor stable during refresh.
const glyphs:Record<Exclude<SymbolId,'circle'>,string>={
  diamond:'M12 1 23 12 12 23 1 12Z',
  square:'M5 2H19Q22 2 22 5V19Q22 22 19 22H5Q2 22 2 19V5Q2 2 5 2Z',
  star:'M12 1 15 8 23 9 17 15 19 22 12 18 5 22 7 15 1 9 9 8Z',
  pin:'M12 23S3 15 3 10A9 9 0 1 1 21 10Q21 15 12 23ZM15 10A3 3 0 1 1 9 10A3 3 0 1 1 15 10Z',
  home:'M2 11 12 2 22 11H20V22H15V14H9V22H4V11Z',
  school:'M2 22V10H7V7L12 3 17 7V10H22V22ZM7 10V22M17 10V22M10 22V16H14V22M12 3V1H17M12 8V10H14M4.5 14V15M19.5 14V15',
  book:'M12 6Q7 2 2 4V20Q7 18 12 22Q17 18 22 20V4Q17 2 12 6V22M5 9L9 10M15 10L19 9',
  shop:'M2 10 5 3H19L22 10Q22 16 17 12Q12 16 7 12Q2 16 2 10ZM4 14V22H20V14M10 22V16H14V22M7 12L9 3M17 12L15 3',
  gate:'M3 22V11A9 9 0 0 1 21 11V22H17V11A5 5 0 0 0 7 11V22ZM10 15H15M13 13L15 15 13 17',
  flag:'M5 22V2Q9 0 13 3T22 3L19 8 22 13Q17 15 13 13T5 13M2 22H9',
  train:'M4 16V5Q4 2 8 2H16Q20 2 20 5V16Q20 19 17 19H7Q4 19 4 16ZM4 6H20M4 12H20M12 6V12M8 16H9M15 16H16M8 19L5 23M16 19L19 23',
};

function outerRadius({size=32,ring}:AreaMapNodeView['appearance']):number{
  return size/2+(ring?.style==='none'?0:(ring?.gap??10)+(ring?.width??1.5));
}

export function renderAreaMapNode(ctx: UIContext, session: AreaMapSession, node: AreaMapNodeView): string {
  const esc = ctx.escapeHtml;
  const icon = node.appearance.iconPicId ? ctx.game.pics.urlOf(node.appearance.iconPicId) : undefined;
  const {kind,symbol=kind==='portal'?'gate':kind==='landmark'?'pin':'circle',size=32,ring,shadow}=node.appearance;
  const radius=size/2, width=ring?.width??1.5;
  const dashed=(ring?.style??(kind==='portal'?'dashed':'solid'))==='dashed';
  const outer=outerRadius(node.appearance);
  const bottom=shadow?(shadow.offsetY??radius)+(shadow.height??size*.32)/2:0;
  const fallback=symbol==='circle'? `<circle class="area-map-node__point" r="${radius}" />`
    : `<path class="area-map-node__point" transform="scale(${size/24}) translate(-12 -12)" d="${glyphs[symbol]}" fill-rule="evenodd" stroke-linecap="round" stroke-linejoin="round" />`;
  const core=icon?`<g>${fallback}</g><image href="${esc(icon)}" x="${-radius}" y="${-radius}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet" onload="this.previousElementSibling.style.display='none'" onerror="this.remove()" />`:fallback;
  return `<g class="area-map-node area-map-node--${node.appearance.kind}" data-area-map-node="${esc(node.id)}"
      data-area-map-id="${esc(session.currentMapId)}" data-area-map-revision="${session.revision}"
      transform="translate(${node.position.x} ${node.position.y})" role="button" tabindex="0"
      aria-label="${esc(node.name)}" aria-pressed="${session.selectedNodeId === node.id}" data-available="${node.ready}" data-current="${!!node.current}">
    <title>${esc([node.name, node.description, node.ready ? '' : areaMapReason(node.reason)].filter(Boolean).join(' · '))}</title>
    ${shadow?`<ellipse class="area-map-node__shadow" pointer-events="none" cx="${shadow.offsetX??0}" cy="${shadow.offsetY??radius}" rx="${(shadow.width??size*1.25)/2}" ry="${(shadow.height??size*.32)/2}" fill="${esc(shadow.color??'#29456138')}"/>`:''}
    <circle class="area-map-node__hit" fill="transparent" r="${Math.max(28,outer)}" />
    ${ring?.style==='none'?'':`<circle class="area-map-node__ring" r="${outer-width/2}" stroke="${esc(ring?.color??'var(--muted-on-panel)')}" stroke-width="${width}" stroke-dasharray="${dashed?'5 5':'none'}" />`}
    ${core}
    <circle class="area-map-node__focus" r="${outer+3}" pointer-events="none" />
    <text class="area-map-node__name" y="${Math.max(49,outer+21,bottom+18)}" text-anchor="middle">${esc(node.name)}</text>
  </g>`;
}

export function renderAreaMapEdges(session: AreaMapSession): string {
  const nodes = new Map(session.view.nodes.map(node => [node.id, node]));
  return session.view.edges.map(edge => {
    const from = nodes.get(edge.fromNodeId)!, to = nodes.get(edge.toNodeId)!;
    const dx = to.position.x - from.position.x, dy = to.position.y - from.position.y;
    const length = Math.hypot(dx, dy) || 1;
    const start=outerRadius(from.appearance)+4,end=outerRadius(to.appearance)+4;
    if(start+end>=length)return '';
    return `<line data-area-map-edge="${edge.fromNodeId}:${edge.toNodeId}" x1="${from.position.x + dx / length * start}" y1="${from.position.y + dy / length * start}" x2="${to.position.x - dx / length * end}" y2="${to.position.y - dy / length * end}" ${edge.directed ? `marker-end="url(#area-map-arrow-${session.sessionId})"` : ''} />`;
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
  const center = toolbar
    + `<svg class="area-map-viewport" data-area-map-viewport data-area-map-session="${esc(session.sessionId)}" viewBox="0 0 1000 700" aria-label="${esc(session.view.name)}">
      <defs><marker id="area-map-arrow-${esc(session.sessionId)}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 Z" fill="var(--muted-on-panel)" /></marker></defs>
      <g data-area-map-world transform="translate(${camera.x} ${camera.y}) scale(${camera.scale})">
        <g data-area-map-edges>${renderAreaMapEdges(session)}</g>
        <g data-area-map-nodes>${session.view.nodes.map(node => renderAreaMapNode(ctx, session, node)).join('')}</g>
      </g>
      <text data-area-map-empty x="500" y="350" text-anchor="middle" ${session.view.nodes.length ? 'hidden' : ''}>这张地图暂无可见节点</text>
    </svg>`;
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
