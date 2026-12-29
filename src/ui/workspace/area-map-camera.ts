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

/** Attaches only to the stable viewport and releases listeners/capture on close or replacement. */
export function bindAreaMapCamera(svg: SVGSVGElement, session: Pick<AreaMapSession,'currentMapId'|'viewports'|'submitting'>, suppressClick: () => void): () => void {
  let drag: { id: number; mapId: string; clientX: number; clientY: number; x: number; y: number; camera: AreaMapCamera; moved: boolean } | null = null;
  const down = (event: PointerEvent) => {
    if (drag || event.button !== 0 || session.submitting) return;
    const p = point(svg, event.clientX, event.clientY);
    drag = { id: event.pointerId, mapId: session.currentMapId, clientX: event.clientX, clientY: event.clientY, ...p, camera: { ...session.viewports.get(session.currentMapId)! }, moved: false };
  };
  const move = (event: PointerEvent) => {
    if (drag && (session.submitting || drag.mapId!==session.currentMapId)) return end();
    if (!drag || drag.id !== event.pointerId || drag.mapId !== session.currentMapId) return;
    if (!drag.moved && Math.hypot(event.clientX - drag.clientX, event.clientY - drag.clientY) > 4) {
      drag.moved = true;
      try { svg.setPointerCapture?.(event.pointerId); } catch { /* Capture starts only for a real drag. */ }
    }
    if (!drag.moved) return;
    const p = point(svg, event.clientX, event.clientY);
    session.viewports.set(session.currentMapId, { ...drag.camera, x: drag.camera.x + p.x - drag.x, y: drag.camera.y + p.y - drag.y });
    svg.dataset.dragging = 'true';
    applyAreaMapCamera(svg, session);
    event.preventDefault();
  };
  const end = (event?: PointerEvent) => {
    if (!drag || event && drag.id !== event.pointerId) return;
    const ended = drag; drag = null;
    if (ended.moved) suppressClick();
    try { svg.releasePointerCapture?.(ended.id); } catch { /* Capture may already have ended. */ }
    delete svg.dataset.dragging;
  };
  const wheel = (event: WheelEvent) => {
    if (session.submitting) return;
    event.preventDefault();
    const p = point(svg, event.clientX, event.clientY);
    const camera = session.viewports.get(session.currentMapId)!;
    session.viewports.set(session.currentMapId, zoomAreaMap(camera, p.x, p.y, Math.exp(-Math.max(-300, Math.min(300, event.deltaY)) * .0015)));
    applyAreaMapCamera(svg, session);
  };
  const resize=typeof ResizeObserver==='undefined'?undefined:new ResizeObserver(()=>applyAreaMapCamera(svg,session));
  resize?.observe(svg);
  svg.addEventListener('pointerdown', down);
  svg.addEventListener('pointermove', move);
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);
  svg.addEventListener('lostpointercapture', end);
  svg.addEventListener('wheel', wheel, { passive: false });
  return () => {
    resize?.disconnect();
    end();
    svg.removeEventListener('pointerdown', down); svg.removeEventListener('pointermove', move);
    svg.removeEventListener('pointerup', end); svg.removeEventListener('pointercancel', end);
    svg.removeEventListener('lostpointercapture', end); svg.removeEventListener('wheel', wheel);
  };
}
