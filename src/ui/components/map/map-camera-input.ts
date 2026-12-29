import {viewportPoint as point, type MapPoint} from './area-map-geometry';
type Camera=MapPoint & {scale:number};
export function bindMapCameraInput(svg:SVGSVGElement,opts:{key():string;blocked():boolean;read():Camera;write(camera:Camera,reason:'drag'|'wheel'):void;zoom(c:Camera,p:MapPoint,delta:number):Camera;allowStart?:(target:EventTarget|null)=>boolean;threshold?:number;afterDrag?:(reason:'release'|'cancel')=>void;onResize?:()=>void}){
  let drag: { id: number; mapId: string; clientX: number; clientY: number; x: number; y: number; camera: Camera; moved: boolean } | null = null;
  const down = (event: PointerEvent) => {
    if (drag || event.button !== 0 || opts.blocked() || opts.allowStart?.(event.target)===false) return;
    const p = point(svg, event.clientX, event.clientY);
    drag = { id: event.pointerId, mapId: opts.key(), clientX: event.clientX, clientY: event.clientY, ...p, camera: { ...opts.read() }, moved: false };
  };
  const move = (event: PointerEvent) => {
    if (drag && (opts.blocked() || drag.mapId!==opts.key())) return end();
    if (!drag || drag.id !== event.pointerId || drag.mapId !== opts.key()) return;
    if (!drag.moved && Math.hypot(event.clientX - drag.clientX, event.clientY - drag.clientY) > (opts.threshold??4)) {
      drag.moved = true;
      try { svg.setPointerCapture?.(event.pointerId); } catch { /* Capture starts only for a real drag. */ }
    }
    if (!drag.moved) return;
    const p = point(svg, event.clientX, event.clientY);
    opts.write({ ...drag.camera, x: drag.camera.x + p.x - drag.x, y: drag.camera.y + p.y - drag.y },'drag');
    svg.dataset.dragging = 'true';

    event.preventDefault();
  };
  const end = (event?: PointerEvent) => {
    if (!drag || event && drag.id !== event.pointerId) return;
    const ended = drag; drag = null;
    if (ended.moved) opts.afterDrag?.(event?.type==='pointerup'?'release':'cancel');
    try { svg.releasePointerCapture?.(ended.id); } catch { /* Capture may already have ended. */ }
    delete svg.dataset.dragging;
  };
  const wheel = (event: WheelEvent) => {
    if (opts.blocked()) return;
    event.preventDefault();
    const p = point(svg, event.clientX, event.clientY);
    const camera = opts.read();
    if(drag)end();
    opts.write(opts.zoom(camera,p,event.deltaY),'wheel');

  };
  const resize=typeof ResizeObserver==='undefined'||!opts.onResize?undefined:new ResizeObserver(opts.onResize);
  resize?.observe(svg);
  svg.addEventListener('pointerdown', down);
  svg.addEventListener('pointermove', move);
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);
  svg.addEventListener('lostpointercapture', end);
  svg.addEventListener('wheel', wheel, { passive: false });
  return {cancel:()=>end(),dispose:() => {
    resize?.disconnect();
    end();
    svg.removeEventListener('pointerdown', down); svg.removeEventListener('pointermove', move);
    svg.removeEventListener('pointerup', end); svg.removeEventListener('pointercancel', end);
    svg.removeEventListener('lostpointercapture', end); svg.removeEventListener('wheel', wheel);
  }};
}
