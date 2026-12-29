import type { AtlasStarDepth } from '../../data-services/contracts/area-map';
import {selectorGraphLinkPath} from '../components/navigation/selector-graph';
type Point={x:number;y:number};
type GraphCamera=Point & {scale:number};
const params:Record<AtlasStarDepth,readonly [number,number,number,number]>={flat:[1,0,1,0],near:[.85,20,.85,4],far:[.7,36,.65,6],distant:[.5,56,.5,8]};
const center={x:450,y:310};
const cap=(p:Point,limit:number):Point=>{
  const d=Math.hypot(p.x,p.y);if(!d||!limit)return {x:0,y:0};
  const factor=limit*Math.tanh(d/limit)/d;return {x:p.x*factor,y:p.y*factor};
};
export function starPose(depth:AtlasStarDepth,anchor:Point,camera:GraphCamera,reference:GraphCamera,unit:number,velocity:Point={x:0,y:0}){
  const [follow,limit,exponent,lag]=params[depth]??params.flat;
  unit=unit||1;
  const dx=(center.x-reference.x)/reference.scale*camera.scale+camera.x-center.x;
  const dy=(center.y-reference.y)/reference.scale*camera.scale+camera.y-center.y;
  const shift=cap({x:-dx*unit*(1-follow),y:-dy*unit*(1-follow)},limit);
  const inertia=cap({x:-velocity.x*unit,y:-velocity.y*unit},lag);
  const x=anchor.x+(shift.x+inertia.x)/(camera.scale*unit),y=anchor.y+(shift.y+inertia.y)/(camera.scale*unit);
  return {x,y,scale:Math.pow(camera.scale,exponent-1)};
}
export function atlasBodyPose(body:SVGElement|null|undefined) {
  if(!body)return undefined;
  const x=Number(body.dataset.displayX??body.dataset.anchorX),y=Number(body.dataset.displayY??body.dataset.anchorY);
  return {x,y,scale:Number(body.dataset.displayScale??1)};
}
/** Geometry is attached to the displayed graph, never to the author's coordinates. */
export function applyAtlasDepth(world:SVGGElement,camera:GraphCamera,reference:GraphCamera,unit:number,reduced:boolean,velocity:Point){
  for(const body of world.querySelectorAll<SVGGElement>('[data-constellation-body]')){
    const anchor={x:Number(body.dataset.anchorX),y:Number(body.dataset.anchorY)};
    const pose=starPose(reduced?'flat':body.dataset.depth as AtlasStarDepth,anchor,camera,reference,unit,velocity);
    body.setAttribute('transform',`translate(${pose.x} ${pose.y}) scale(${pose.scale}) translate(${-anchor.x} ${-anchor.y})`);
    body.dataset.displayX=String(pose.x);body.dataset.displayY=String(pose.y);body.dataset.displayScale=String(pose.scale);
    const root=body.parentElement,link=root?.querySelector('[data-preview-link]'),back=root?.querySelector<SVGElement>('[data-backdrop-link]');
    if(link){link.setAttribute('x2',String(pose.x));link.setAttribute('y2',String(pose.y));}
    if(back)back.setAttribute('d',selectorGraphLinkPath(pose,{x:Number(back.dataset.frontX),y:Number(back.dataset.frontY)}));
  }
}
export class AtlasDepthMotion {
  private frame:number|null=null;
  private velocity:Point={x:0,y:0};
  private sampledAt=0;
  get current(){return this.velocity;}
  drag(previous:GraphCamera,next:GraphCamera){
    this.stopFrame();const now=performance.now(),dt=this.sampledAt?Math.max(10,now-this.sampledAt):16;
    this.sampledAt=now;
    this.velocity={x:(next.x-previous.x)*16/dt,y:(next.y-previous.y)*16/dt};
  }
  settle(update:()=>void){
    this.stopFrame();const from={...this.velocity},start=performance.now();
    if(start-this.sampledAt>100){this.clear();update();return;}
    const tick=(now:number)=>{
      this.frame=null;const p=Math.min(1,(now-start)/280),k=(1-p)**3;
      this.velocity={x:from.x*k,y:from.y*k};update();
      if(p<1)this.frame=requestAnimationFrame(tick);else this.sampledAt=0;
    };
    this.frame=requestAnimationFrame(tick);
  }
  stopFrame(){if(this.frame!==null)cancelAnimationFrame(this.frame);this.frame=null;}
  clear(){this.stopFrame();this.sampledAt=0;this.velocity={x:0,y:0};}
}
