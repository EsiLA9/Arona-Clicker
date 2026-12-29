import type {MapNodeAppearance,MapNodeShape} from '../../../data-services/contracts/area-map';
import {nodeVisualScale,type MapPoint} from './area-map-geometry';
import type {CanvasResources} from './area-map-workspace';
import {safePictureUrl} from '../../../data-services/contracts/pic';
import {renderBuiltinSvg} from '../../../data-services/builtin-svg';
import {matchedBuiltinSvg,svgPictureMask} from '../shared/selected-picture';

export const mapNodeSize=(a:MapNodeAppearance)=>a.size??32;
export function mapNodeOutline(a:MapNodeAppearance):MapNodeShape {
  return a.plate?.shape??(a.art?.kind==='picture'?'square':a.art?.shape??'circle');
}
export function mapNodeRadius(a:MapNodeAppearance):number{
  return mapNodeSize(a)/2+(a.plate?.expand??(a.plate?5:0))+(a.ring&&!a.hideRings?(a.ring.gap??10)+(a.ring.width??1.5):0);
}
export function mapShape(shape:MapNodeShape,r:number,attrs:string):string {
  if(shape==='circle')return '<circle r="'+r+'" '+attrs+'/>';
  if(shape==='square')return '<rect x="'+(-r)+'" y="'+(-r)+'" width="'+r*2+'" height="'+r*2+'" '+attrs+'/>';
  const points=shape==='diamond'?[[0,-r],[r,0],[0,r],[-r,0]]:shape==='triangle'?[[0,-r],[r,r],[-r,r]]:
    Array.from({length:10},(_,i)=>{const angle=i*Math.PI/5-Math.PI/2,rr=i%2?r*.45:r;return [Math.cos(angle)*rr,Math.sin(angle)*rr]});
  return '<polygon points="'+points.map(p=>p.join(',')).join(' ')+'" '+attrs+'/>';
}
const diagnosed=new Set<string>();
function reportMissing(id:string){
  if(diagnosed.has(id))return;
  diagnosed.add(id);console.warn('地图节点主图不可用，使用圆形：'+id);
}
let listening=false;
function observeImageErrors(){
  if(listening||typeof document==='undefined')return;
  listening=true;
  document.addEventListener('map-art-unavailable',event=>{
    const id=(event.target as Element|null)?.getAttribute('data-map-art-id');if(id)reportMissing(id);
  });
}
export function renderMapMainArt(ctx:CanvasResources,a:MapNodeAppearance,size=mapNodeSize(a)):string{
  const e=ctx.escapeHtml,r=size/2,main=a.art;
  const fallback=mapShape('circle',r,'class="area-map-node__point" data-map-main-shape');
  if(!main||main.kind==='shape')return mapShape(main?.shape??'circle',r,'class="area-map-node__point" data-map-main-shape'+(main?.color?' style="fill:'+e(main.color)+'"':''));
  const id=main.picId,url=ctx.pics.urlOf(id),def=ctx.pics.defOf(id);
  if(!def||!safePictureUrl(url)){
    reportMissing(id);
    return '<g data-map-main data-map-art-missing="'+e(id)+'"><title>图片不可用：'+e(id)+'</title>'+fallback+'</g>';
  }
  const trusted=matchedBuiltinSvg(def,url),box='x="'+(-r)+'" y="'+(-r)+'" width="'+size+'" height="'+size+'"';
  if(trusted)return renderBuiltinSvg({...trusted,id:e(id)},'class="area-map-node__picture" data-map-main '+box+' aria-hidden="true"');
  observeImageErrors();
  const mask=svgPictureMask(def,url,box);
  // Fallback remains mounted while decoding. Failed loads never expose a broken icon.
  // A keyed live group retains its result on ordinary redraw, and is replaced on source/size change.
  const success=mask?"this.previousElementSibling.style.display='';this.previousElementSibling.previousElementSibling.style.display='none';this.parentElement.dataset.mapArtState='loaded';this.remove()":"this.previousElementSibling.style.display='none';this.parentElement.dataset.mapArtState='loaded'";
  const error="this.parentElement.dataset.mapArtState='failed';this.parentElement.dispatchEvent(new Event('map-art-unavailable',{bubbles:true}));this.remove()";
  return '<g class="map-node-image" data-map-main data-map-art-id="'+e(id)+'" data-map-art-key="'+e(JSON.stringify([id,url,size,!!mask]))+'"><g data-map-art-fallback>'+fallback+'</g>'
    +(mask?'<g style="display:none">'+mask+'</g>':'')+'<image data-pic-id="'+e(id)+'" '+(mask?'opacity="0" pointer-events="none" ':'')+'href="'+e(url)+'" '+box+' preserveAspectRatio="xMidYMid meet" onload="'+success+'" onerror="'+error+'"/></g>';
}
export function renderMapNodeLayers(ctx:CanvasResources,a:MapNodeAppearance):string {
  const e=ctx.escapeHtml,size=mapNodeSize(a),r=size/2,plate=a.plate,ring=a.hideRings?undefined:a.ring,shadow=a.shadow;
  const plateRadius=r+(plate?.expand??(plate?5:0));
  const shadowMarkup=shadow?'<ellipse class="area-map-node__shadow" pointer-events="none" cx="'+(shadow.offsetX??0)+'" cy="'+(shadow.offsetY??r)+'" rx="'+(shadow.width??size*1.25)/2+'" ry="'+(shadow.height??size*.32)/2+'" fill="'+e(shadow.color??'#29456138')+'"/>':'';
  const plateMarkup=plate?mapShape(plate.shape,plateRadius,'class="area-map-node__plate" data-map-author-plate fill="'+e(plate.color??'var(--panel)')+'"'):'';
  const ringMarkup=ring?mapShape(mapNodeOutline(a),plateRadius+(ring.gap??10)+(ring.width??1.5)/2,
    'class="area-map-node__ring" data-map-author-ring stroke="'+e(ring.color??'var(--muted-on-panel)')+'" stroke-width="'+(ring.width??1.5)+'" stroke-dasharray="'+(ring.style==='dashed'?'5 5':'none')+'" fill="none"'):'';
  return shadowMarkup+plateMarkup+'<g class="map-node-main" data-map-main-host>'+renderMapMainArt(ctx,a,size)+'</g>'+ringMarkup;
}
export function mapNodeFeedback(a:MapNodeAppearance,attrs=''):string{
  if(a.hideRings)return '';
  return mapShape(mapNodeOutline(a),mapNodeRadius(a)+3,'class="map-node-feedback" pointer-events="none" '+attrs);
}

export type MapEdgeAnchor=[number,number,number,MapNodeShape,boolean];
export function mapEdgeAnchor(position:MapPoint,a:MapNodeAppearance):MapEdgeAnchor{
  return [position.x,position.y,mapNodeRadius(a)+4,mapNodeOutline(a),!!a.compensateScale];
}
export function mapEdgeEndpoints(from:MapEdgeAnchor,to:MapEdgeAnchor,scale:number){
  const dx=to[0]-from[0],dy=to[1]-from[1],length=Math.hypot(dx,dy);
  const ux=length?dx/length:0,uy=length?dy/length:0;
  const inset=([,,radius,shape,compensate]:MapEdgeAnchor)=>{
    const denominator=shape==='square'?Math.max(Math.abs(ux),Math.abs(uy)):shape==='diamond'?Math.abs(ux)+Math.abs(uy):1;
    return radius/(denominator||1)*(compensate?nodeVisualScale(scale)/scale:1);
  };
  const start=inset(from),end=inset(to),hidden=length<=start+end;
  return {x1:from[0]+ux*start,y1:from[1]+uy*start,x2:to[0]-ux*end,y2:to[1]-uy*end,hidden};
}
export function refreshMapEdgeInsets(root:ParentNode,scale:number):void{
  for(const line of root.querySelectorAll<SVGElement>('[data-map-edge-anchors]')){
    const raw=line.dataset.mapEdgeAnchors;if(!raw)continue;
    const [a,b]=JSON.parse(raw) as [MapEdgeAnchor,MapEdgeAnchor];
    const {hidden,...points}=mapEdgeEndpoints(a,b,scale);
    for(const [name,value] of Object.entries(points))line.setAttribute(name,String(value));
    if(hidden)line.setAttribute('display','none');else line.removeAttribute('display');
  }
}
