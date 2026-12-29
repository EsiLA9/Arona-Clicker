import {effectiveMapElevation} from '../../../data-services/contracts/area-map';
export interface MapPoint { x:number; y:number }
export interface MapAnchor { position:MapPoint; appearance?:{elevation?:number} }

export function mapBody({position,appearance}:MapAnchor):MapPoint {
  const elevation=effectiveMapElevation(appearance);
  return {x:position.x,y:position.y-elevation};
}

export function nodeVisualScale(scale:number):number {
  return Math.min(1.5,scale>=1?scale:Math.max(.55,scale**.7));
}

export function viewportPoint(svg:SVGSVGElement,clientX:number,clientY:number):MapPoint {
  try {
    const matrix=svg.getScreenCTM?.();
    if(matrix && svg.createSVGPoint){
      const p=svg.createSVGPoint();
      p.x=clientX; p.y=clientY;
      const result=p.matrixTransform(matrix.inverse());
      if(Number.isFinite(result.x)&&Number.isFinite(result.y))return {x:result.x,y:result.y};
    }
  } catch { /* Detached or singular CTM. */ }
  const [x,y,w,h]=(svg.getAttribute('viewBox')||'0 0 1000 700').split(/[ ,]+/).map(Number);
  const rect=svg.getBoundingClientRect();
  const scale=Math.min(rect.width/w,rect.height/h)||1;
  return {x:x+w/2+(clientX-rect.left-(rect.width||w)/2)/scale,
    y:y+h/2+(clientY-rect.top-(rect.height||h)/2)/scale};
}

export function zoomAt(camera:MapPoint & {scale:number},anchor:MapPoint,scale:number) {
  const ratio=scale/camera.scale;
  return {scale,x:anchor.x-(anchor.x-camera.x)*ratio,y:anchor.y-(anchor.y-camera.y)*ratio};
}
