import {safePictureUrl} from '../../../data-services/contracts/pic';
import {mapBody,type MapPoint} from './area-map-geometry';
import type {MapCanvas,CanvasResources} from './area-map-workspace';

export interface Constellation {
  graphId:string;
  targetId:string;
  offset:MapPoint;
  scale:number;
  renderLink:boolean;
  nodes:readonly {id:string;position:MapPoint}[];
  edges:readonly {fromNodeId:string;toNodeId:string}[];
}

export function renderConstellation(origin:MapPoint,preview:Constellation):string {
  const {targetId,scale,offset,nodes,edges}=preview;
  const target=nodes.find(n=>n.id===targetId)?.position;
  if(!target || !Number.isFinite(scale) || scale<=0)return '';
  const anchor={x:origin.x+offset.x,y:origin.y+offset.y};
  const points=new Map(nodes.map(({id,position})=>[id,{
    x:anchor.x+(position.x-target.x)*scale,y:anchor.y+(position.y-target.y)*scale,
  }]));
  const line=(a:MapPoint,b:MapPoint)=>`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`;
  return (preview.renderLink?line(origin,anchor).replace('<line ','<line data-preview-link '):'')+edges.map(edge=>{
    const a=points.get(edge.fromNodeId),b=points.get(edge.toNodeId);
    return a&&b?line(a,b):'';
  }).join('')+[...points].map(([id,p])=>`<circle cx="${p.x}" cy="${p.y}" r="${id===targetId?6:4}"/>`).join('');
}

export function mapLayers(ctx:CanvasResources,session:MapCanvas){
  const {background,nodes,edges}=session.view;
  const url=background?.picId?ctx.pics.urlOf(background.picId):undefined;
  const image=safePictureUrl(url)?`<image href="${ctx.escapeHtml(url)}" width="1000" height="700" preserveAspectRatio="xMidYMid meet"/>`:'';
  const fixed=background?.mode!=='world';
  const id='map-grid-'+ctx.escapeHtml(session.sessionId);
  const s=background?.spacing??64;
  const diamond=background?.grid==='diamond';
  const grid=background?.grid && background.grid!=='none' && Number.isFinite(s) && s>0?
    `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${diamond?2*s:s}" height="${s}">
      <path d="${diamond?`M0 0L${2*s} ${s}M0 ${s}L${2*s} 0`:`M0 ${s}V0H${s}`}" fill="none" stroke="var(--muted-on-panel)" stroke-width="${diamond?1:2}" vector-effect="non-scaling-stroke"/>
    </pattern><rect data-map-grid x="-5000" y="-3500" width="10000" height="7000" fill="url(#${id})" opacity=".18"/>`:'';
  const positions=new Map(nodes.map(n=>[n.id,n.position]));
  const ground=edges.map(edge=>{
    const a=positions.get(edge.fromNodeId),b=positions.get(edge.toNodeId);
    return edge.ground&&a&&b?`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`:'';
  }).join('');
  const heights=nodes.map(n=>{
    const {x,y}=n.position,body=mapBody(n),a=n.appearance;
    const r=(a.size??32)*.75;
    return (a.footprint?`<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r*.32}"/>`:'')+
      (a.pillar&&y!==body.y?`<line x1="${x}" y1="${y}" x2="${x}" y2="${body.y}"/>`:'');
  }).join('');
  const previews=nodes.map(n=>{
    const p=n.constellation;
    if(!p)return '';
    const content=renderConstellation(mapBody(n),p);
    return content?`<g data-preview="${ctx.escapeHtml(JSON.stringify([n.id,p.graphId,p.targetId]))}">${content}</g>`:'';
  }).join('');
  return {fixed:fixed?image:'',background:(fixed?'':image)+grid,previews,ground,heights};
}

export function layer(name:string,markup:string){
  return `<g data-map-layer="${name}" pointer-events="none" aria-hidden="true">${markup}</g>`;
}
