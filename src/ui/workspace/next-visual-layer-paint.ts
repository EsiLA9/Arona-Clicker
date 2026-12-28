import { applyRolePatch } from '../../engine/theme-next/scheme';
import { resolvePaintColor } from '../../engine/theme-next/slots';
import type { LayerColor,Scheme } from '../../engine/theme-next/types';
import type {PicDef} from '../../data-services/contracts/pic';
import {selectedPictureUrl} from '../components/shared/selected-picture';
import type { UIContext } from '../runtime/context';
import type { NextVisualStack } from '../components/world/next-visual-layers';
import { layerStyles,paintImage } from '../presentation/next-render-plan';
import { resolvePaint,safeImageUrl,type ResolvedLayer,type ResolvedPaint } from '../presentation/next-surfaces';
import { resolveNextLocalScheme } from './game-page-theme';

type Styles=Readonly<Record<string,string>>;
export interface NextVisualLayerFrame {
  readonly key:string;
  readonly kind:'solid'|'gradient'|'image';
  readonly picId?:string;
  readonly url?:string;
  /** Theme-responsive source; geometry and compositing remain CSS-owned. */
  readonly tintPic?:PicDef;
  readonly styles:Styles;
}
export interface NextVisualLayerPaint {
  readonly part:string;
  readonly scope:string;
  readonly signature:string;
  readonly opacity:number;
  readonly layers:readonly NextVisualLayerFrame[];
  readonly hasPaint:boolean;
  readonly hasImage:boolean;
  readonly cleared:boolean;
}
type Ready=Readonly<{picId:string;url:string}>;
const noImages:ReadonlyMap<string,Ready>=new Map();
const visible=(paint:ResolvedPaint):paint is Exclude<ResolvedPaint,{kind:'empty'}>=>
  paint.kind==='image'||paint.kind==='solid'&&paint.color.a>0||
  paint.kind==='gradient'&&paint.stops.some(stop=>stop.color.a>0);

/** Capture exactly the scheme the stack uses before its joint commit. An image
 * readiness callback must reuse it, not read a newer live entity declaration. */
export function resolveNextVisualLayerScheme(ctx:UIContext,stack:NextVisualStack):Scheme {
  const {kind,id}=stack.entity;
  const scheme=kind==='item'?ctx.next!.root:resolveNextLocalScheme(ctx,{kind,id,hostId:stack.hostId});
  return stack.roles?applyRolePatch(scheme,stack.roles,scheme.slots,stack.hostId):scheme;
}
/** Resolve drawing values using the existing Next scheme and trusted paint compiler.
 * Images are special only at the resource boundary: no CSS URL before preparation. */
export function prepareNextVisualLayerPaint(ctx:UIContext,stack:NextVisualStack,
  readyByLayer:ReadonlyMap<string,Ready>=noImages,schemeOverride?:Scheme):NextVisualLayerPaint {
  const scope=JSON.stringify([stack.part,stack.entity.kind,stack.entity.id,stack.source]);
  // Image-only and explicitly blank artwork has no authored color to resolve.
  // Avoid a second entity/host color pass for such slots.
  const scheme=schemeOverride??(stack.layers.some(layer=>layer.paint.kind==='solid'||layer.paint.kind==='gradient')&&!stack.cleared
    ?resolveNextVisualLayerScheme(ctx,stack):ctx.next!.root);
  const resolve=(value:LayerColor,path:string)=>{
    if(value.kind==='role')return scheme.roles[value.role]?.value;
    const result=resolvePaintColor(value,scheme.slots,scope,path);
    return result.ok?result.value:undefined;
  };
  const layers:NextVisualLayerFrame[]=[];
  if(stack.opacity>0&&!stack.cleared)for(const layer of stack.layers){
    if(layer.opacity<=0||layer.paint.kind==='empty')continue;
    const {paint:authored,key,...geometry}=layer;
    let paint:ResolvedPaint|undefined;
    if(authored.kind==='image'){
      const ready=readyByLayer.get(key);
      if(!ready||ready.picId!==authored.picId||!safeImageUrl(ready.url))continue;
      paint={...authored,url:ready.url};
    }else paint=resolvePaint(authored,resolve,{urlOf:()=>undefined},()=>{},'layers.'+key);
    if(!paint||!visible(paint))continue;
    // A native illustration is clipped into a component, not a fixed viewport.
    // A fixed attachment is rendered as scroll at that local boundary.
    const resolved:ResolvedLayer={...geometry,id:key,paint,attachment:geometry.attachment==='fixed'?'scroll':geometry.attachment};
    const styles={...layerStyles(resolved)};
    // The shared solid color primitive is a gradient when explicit size and
    // positioning matter; no second color parser and no raw author CSS.
    if(paint.kind==='solid'&&resolved.size!=='cover'){
      styles['background-color']='transparent';styles['background-image']=paintImage(paint);
    }
    const pic=paint.kind==='image'?ctx.game.pics.defOf?.(paint.picId):undefined;
    layers.push(Object.freeze({key,kind:paint.kind,styles:Object.freeze(styles),
      ...(paint.kind==='image'?{picId:paint.picId,url:paint.url,...(pic?.tintable?{tintPic:pic}:{})}: {})}));
  }
  const hasPaint=layers.length>0,hasImage=layers.some(layer=>layer.kind==='image');
  const cleared=stack.cleared||stack.opacity===0;
  const signature=JSON.stringify([scope,stack.opacity,cleared,layers]);
  return Object.freeze({part:stack.part,scope,signature,opacity:stack.opacity,
    layers:Object.freeze(layers),hasPaint,hasImage,cleared});
}

interface Mount {scope:string;signature:string;group?:HTMLElement}
const mounts=new WeakMap<HTMLElement,Mount>();
const appliedFrames=new WeakMap<HTMLElement,NextVisualLayerFrame>();
const ownedGroup=(slot:HTMLElement)=>[...slot.children].find(child=>child.hasAttribute('data-next-managed-stack')) as HTMLElement|undefined;
export function nextVisualLayerPaintChanged(slot:HTMLElement,plan?:NextVisualLayerPaint):boolean {
  const prior=mounts.get(slot),group=ownedGroup(slot);
  if(!plan)return !!(group||prior||slot.hasAttribute('data-next-author-paint')||slot.hasAttribute('data-next-author-cleared')||slot.hasAttribute('data-next-image-ready'));
  if(prior?.signature!==plan.signature)return true;
  return plan.hasPaint?group!==prior.group||!group:!!group;
}
function mark(slot:HTMLElement,name:string,value:boolean):void{
  if(slot.hasAttribute(name)!==value)slot.toggleAttribute(name,value);
}
function style(node:HTMLElement,fields:Styles,previous?:Styles):void{
  for(const key of Object.keys(previous??{}))if(!Object.prototype.hasOwnProperty.call(fields,key))node.style.removeProperty(key);
  // CSSOM can serialize rgba, gradient and geometry differently from our
  // canonical compiler output. Compare the stored authored value first.
  for(const [key,value] of Object.entries(fields))if(previous?.[key]!==value&&node.style.getPropertyValue(key)!==value)node.style.setProperty(key,value);
}
function tintLayer(node:HTMLElement,frame:NextVisualLayerFrame,scope:HTMLElement):void{
  if(!frame.tintPic||!frame.url)return;
  const url=selectedPictureUrl(frame.tintPic,frame.url,scope);
  // CSS background drawing keeps repeat, positioning, fit, blending and
  // stacking intact. No additional image children or permanent painted assets.
  const image=url?paintImage({kind:'image',url,picId:frame.picId!,fit:'cover',position:[.5,.5]}):frame.styles['background-image'];
  if(node.style.backgroundImage!==image)node.style.backgroundImage=image;
}
export function refreshNextVisualLayerTint(slot:HTMLElement):void {
  const group=ownedGroup(slot);
  if(group)for(const child of group.children){
    const node=child as HTMLElement,frame=appliedFrames.get(node);
    if(frame?.tintPic)tintLayer(node,frame,slot);
  }
}
function decorate(node:HTMLElement,frame:NextVisualLayerFrame,scope:HTMLElement):void{
  const previous=appliedFrames.get(node);
  if(node.dataset.nextManagedLayer!==frame.key)node.dataset.nextManagedLayer=frame.key;
  if(node.dataset.nextLayerKind!==frame.kind)node.dataset.nextLayerKind=frame.kind;
  if(frame.picId!==undefined){if(node.dataset.nextLayerPic!==frame.picId)node.dataset.nextLayerPic=frame.picId;}
  else if(node.hasAttribute('data-next-layer-pic'))delete node.dataset.nextLayerPic;
  if(frame.url!==undefined){if(node.dataset.nextLayerUrl!==frame.url)node.dataset.nextLayerUrl=frame.url;}
  else if(node.hasAttribute('data-next-layer-url'))delete node.dataset.nextLayerUrl;
  style(node,frame.styles,previous?.styles);
  if(frame.tintPic&&(!previous?.tintPic||previous.url!==frame.url||previous.tintPic!==frame.tintPic))tintLayer(node,frame,scope);
  if(previous?.tintPic&&!frame.tintPic)node.style.backgroundImage=frame.styles['background-image'];
  appliedFrames.set(node,frame);
}
/** Stable slot, stable compositing group, keyed inert members in bottom-first order.
 * No business nodes, dimensions, text, focus, or layout are owned here. */
export function applyNextVisualLayerPaint(slot:HTMLElement,plan?:NextVisualLayerPaint):boolean {
  if(!nextVisualLayerPaintChanged(slot,plan))return false;
  const prior=mounts.get(slot);
  let group=ownedGroup(slot);
  if(!plan){
    group?.remove();mounts.delete(slot);
    mark(slot,'data-next-author-paint',false);mark(slot,'data-next-author-cleared',false);mark(slot,'data-next-image-ready',false);
    return true;
  }
  if(plan.hasPaint){
    if(!group){
      group=slot.ownerDocument.createElement('span');group.dataset.nextManagedStack='';
      group.setAttribute('aria-hidden','true');slot.append(group);
    }else if(prior?.scope!==plan.scope)group.replaceChildren();
    if(group.style.opacity!==String(plan.opacity))group.style.opacity=String(plan.opacity);
    const retained=new Map([...group.children].map(child=>[child.getAttribute('data-next-managed-layer'),child as HTMLElement]));
    let current=group.firstElementChild;
    for(const frame of plan.layers){
      const node=retained.get(frame.key)??slot.ownerDocument.createElement('span');
      retained.delete(frame.key);
      decorate(node,frame,slot);
      // Moving an existing element preserves its identity. Already ordered
      // children aren't appended again, which would create needless mutations.
      if(node!==current)group.insertBefore(node,current);
      current=node.nextElementSibling;
    }
    for(const node of retained.values())node.remove();
  }else {group?.remove();group=undefined;}
  mark(slot,'data-next-author-paint',plan.hasPaint);
  mark(slot,'data-next-author-cleared',plan.cleared);
  mark(slot,'data-next-image-ready',plan.hasImage);
  mounts.set(slot,{scope:plan.scope,signature:plan.signature,group});
  return true;
}
export function clearNextVisualLayerPaint(slot:HTMLElement):void {applyNextVisualLayerPaint(slot);}
