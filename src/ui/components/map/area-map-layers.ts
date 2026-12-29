import {safePictureUrl} from '../../../data-services/contracts/pic';
import {mapBody,type MapPoint} from './area-map-geometry';
import type {MapCanvas,CanvasResources} from './area-map-workspace';

export interface Constellation {
  motion?:import('../../../data-services/contracts/area-map').AtlasStarMotion;
  depth?:import('../../../data-services/contracts/area-map').AtlasStarDepth;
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
  const key=(id:string)=>encodeURIComponent(id);
  const line=(a:MapPoint,b:MapPoint,attrs:string)=>`<line ${attrs} x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`;
  const stars=[...points].map(([id,p])=>{
    const primary=id===targetId,hash=[...id].reduce((h,c)=>Math.imul(h,31)+c.charCodeAt(0)|0,0)>>>0;
    const bright=primary||hash%4===0,r=primary?2.6:bright?1.7:1.2,ray=primary?8:5;
    return `<g class="atlas-star${primary?' atlas-star--anchor':bright?' atlas-star--bright':''}" data-star-key="${key(id)}" style="--star-period:${4+hash%4}s;--star-delay:-${(hash%67)/10}s" transform="translate(${p.x} ${p.y})">
      ${bright?`<circle class="atlas-star-halo" r="${ray*.85}"/><path class="atlas-star-ray" d="M0 ${-ray} Q1 0 ${ray} 0 Q0 1 0 ${ray} Q-1 0 ${-ray} 0 Q0 -1 0 ${-ray}Z"/>`:''}
      <circle class="atlas-star-core" r="${r}"/></g>`;
  }).join('');
  let glintPlaced=false;
  const links=edges.map(edge=>{
    const a=points.get(edge.fromNodeId),b=points.get(edge.toNodeId);
    if(!a||!b)return '';
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),gap=Math.min(4,d*.24);
    if(d<.001)return '';
    const start={x:a.x+dx/d*gap,y:a.y+dy/d*gap},end={x:b.x-dx/d*gap,y:b.y-dy/d*gap};
    const track=line(start,end,`class="atlas-star-line" data-star-edge="${key(JSON.stringify([edge.fromNodeId,edge.toNodeId]))}"`);
    if(preview.motion!=='glint'||glintPlaced)return track;
    glintPlaced=true;
    return track+line(start,end,'class="atlas-star-glint" pathLength="1"');
  }).join('');
  return (preview.renderLink?line(origin,anchor,'class="atlas-star-connector" data-preview-link'):'')+
    `<g class="atlas-constellation-body${preview.motion?' atlas-stars--'+preview.motion:''}" data-constellation-body data-depth="${preview.depth??'flat'}" data-anchor-x="${anchor.x}" data-anchor-y="${anchor.y}">${links}${stars}</g>`;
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
    return edge.ground&&a&&b?`<line data-ground-edge="${ctx.escapeHtml(JSON.stringify([edge.fromNodeId,edge.toNodeId]))}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`:'';
  }).join('');
  const heights=nodes.map(n=>{
    const {x,y}=n.position,body=mapBody(n),a=n.appearance;
    const d=a.elevation!==undefined?a.elevationDecoration:undefined;
    if(!d)return '';
    const r=(a.size??32)*.75,p=d.projection,l=d.support,esc=ctx.escapeHtml;
    return (d.style!=='support'?'<ellipse data-map-ground-projection data-node-owner="'+esc(n.id)+'" cx="'+x+'" cy="'+y+'" rx="'+(p?.width??r*2)/2+'" ry="'+(p?.height??r*.64)/2+'"'+(p?.color?' style="fill:'+esc(p.color)+';stroke:'+esc(p.color)+'"':'')+'/>':'')+
      (d.style!=='projection'&&y!==body.y?'<line data-map-elevation-support data-node-owner="'+esc(n.id)+'" x1="'+x+'" y1="'+y+'" x2="'+x+'" y2="'+body.y+'"'+(l?.style?' style="stroke-dasharray:'+(l.style==='dashed'?'5 5':'none')+';'+(l.color?'stroke:'+esc(l.color)+';':'')+(l.width?'stroke-width:'+l.width:'')+'"':l?.color||l?.width?' style="'+(l.color?'stroke:'+esc(l.color)+';':'')+(l.width?'stroke-width:'+l.width:'')+'"':'')+'/>':'');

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
