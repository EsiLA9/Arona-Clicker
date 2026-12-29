import {bindMapCameraInput} from '../components/map/map-camera-input';
import {viewportPoint as point, zoomAt} from '../components/map/area-map-geometry';
import type { AreaMapCamera, AreaMapSession } from './area-map-session';
import { applyAreaMapCamera } from './area-map-dom';

export function areaMapHit(target:EventTarget|null, viewport:SVGSVGElement|undefined|null) {
  if (!viewport || !(target instanceof Element) || !viewport.contains(target)) return null;
  return target.closest<SVGElement>('[data-area-map-node]');
}

/** Zoom about a point expressed in the viewport viewBox coordinate system. */
export function zoomAreaMap(camera: AreaMapCamera, x: number, y: number, factor: number): AreaMapCamera {
  const scale = Math.max(0.2, Math.min(3, camera.scale * factor));
  return zoomAt(camera,{x,y},scale);
}

// The visible logical rectangle includes the space beside a letterboxed viewBox.
export function revealAreaMapPoint(svg:SVGSVGElement,camera:AreaMapCamera,position:{x:number;y:number}):AreaMapCamera {
  const rect=svg.getBoundingClientRect();
  if(!rect.width || !rect.height)return camera;
  const start=point(svg,rect.left,rect.top);
  const end=point(svg,rect.right,rect.bottom);
  const x=camera.x+position.x*camera.scale, y=camera.y+position.y*camera.scale;
  if(x>=start.x && x<=end.x && y>=start.y && y<=end.y)return camera;
  return {...camera,x:camera.x+(start.x+end.x)/2-x,y:camera.y+(start.y+end.y)/2-y};
}

export function bindAreaMapCamera(svg:SVGSVGElement,session:Pick<AreaMapSession,'currentMapId'|'viewports'|'submitting'>,suppressClick:()=>void,allowStart?:(target:EventTarget|null)=>boolean):()=>void {
  return bindMapCameraInput(svg,{key:()=>session.currentMapId,blocked:()=>session.submitting,read:()=>session.viewports.get(session.currentMapId)!,
    write:c=>{session.viewports.set(session.currentMapId,c);applyAreaMapCamera(svg,session)},
    zoom:(c,p,d)=>zoomAreaMap(c,p.x,p.y,Math.exp(-Math.max(-300,Math.min(300,d))*.0015)),
    allowStart,afterDrag:suppressClick,onResize:()=>applyAreaMapCamera(svg,session)}).dispose;
}
