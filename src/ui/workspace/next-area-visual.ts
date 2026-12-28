import type { UIContext } from '../runtime/context';
import {fallbackArtCatalog,renderPreparedFallback,type EntityFallback} from '../components/world/entity-fallback-art';
import {matchedBuiltinSvg} from '../components/shared/selected-picture';
import type { Scheme } from '../../engine/theme-next/types';
import { NextImageReadiness, type NextImageState, type NextVisualSource } from '../components/world/next-visual-image';
import type { NextPageVisualModel } from '../components/world/next-visual-layers';
import type { NextVisualStack } from '../components/world/next-visual-layers';
import { applyNextLocalPaint, applyNextPagePaint, buildNextPagePaint, prepareNextLocalPaint, type NextVisualColorOwner } from './game-page-theme';
import { prepareNextVisualLayerPaint, nextVisualLayerPaintChanged, applyNextVisualLayerPaint, clearNextVisualLayerPaint,
  resolveNextVisualLayerScheme, refreshNextVisualLayerTint, type NextVisualLayerPaint } from './next-visual-layer-paint';

type Paint=Readonly<Record<string,string>>;
interface PaintPlan {
  root:Paint;local:Map<HTMLElement,Paint>;colors:Map<string,Paint>;schemes:Map<string,Scheme>;
  parts:string[];signature:string;areaId:string;
}
export interface NextVisualCommit {
  parts:readonly string[];previousParts:readonly string[];nextParts:readonly string[];
  layers:readonly string[];previousLayers:readonly string[];nextLayers:readonly string[];origin?:{x:number;y:number};
}
export interface NextVisualHooks {
  /** Finish a still-pending visual-only transition before evaluating a newer image/paint commit. */
  flushPendingPresentation?():void;
  /** An accepted transition owns this exact write, not a notification after it. */
  deferCommit?(change:NextVisualCommit,apply:()=>void):boolean;
  before?(change:NextVisualCommit):void;
  after?(change:NextVisualCommit):void;
  paintPortal?(ctx:UIContext):void;
}
function imageSlots(root:HTMLElement):HTMLElement[]{return [...root.querySelectorAll<HTMLElement>('[data-next-image-part][data-next-image-entity]')];}
function fallbackKey(slot:HTMLElement):EntityFallback|undefined {
  const key=slot.dataset.nextImageFallback;
  return key&&Object.prototype.hasOwnProperty.call(fallbackArtCatalog,key)?key as EntityFallback:undefined;
}
const fallbackRequestKey=(part:string,key:EntityFallback)=>JSON.stringify(['fallback',part,key]);
const layerRequestKey=(stack:NextVisualStack,key:string)=>JSON.stringify([stack.part,stack.entity.kind,stack.entity.id,stack.source,key]);
const signature=(stack:NextVisualStack)=>JSON.stringify([stack.entity,stack.source,stack.hostId,stack.opacity,stack.roles,stack.cleared,stack.layers]);
const equalStamps=(a:ReadonlyMap<string,string>,b:ReadonlyMap<string,string>)=>a.size===b.size&&[...a].every(([key,value])=>b.get(key)===value);
function colorOwner(node:HTMLElement):NextVisualColorOwner|undefined{
  const kind=node.dataset.nextVisualOwnerKind,id=node.dataset.nextVisualOwnerId,hostId=node.dataset.nextVisualOwnerHost;
  return (kind==='area'||kind==='spot'||kind==='enhancement'||kind==='variant')&&id&&hostId?{kind,id,hostId}:undefined;
}
function prepare(root:HTMLElement,ctx:UIContext,stacks:ReadonlyMap<string,NextVisualStack>,previous?:PaintPlan,targetVariantId?:string):PaintPlan{
  const page=buildNextPagePaint(ctx),local=new Map<HTMLElement,Paint>(),colors=new Map<string,Paint>(),schemes=new Map<string,Scheme>();
  for(const node of root.querySelectorAll<HTMLElement>('[data-next-visual-owner-kind]')){
    const owner=colorOwner(node);
    if(owner){
      const retained=targetVariantId&&previous?.root===page&&!(owner.kind==='variant'&&owner.id===targetVariantId)?previous.local.get(node):undefined;
      const paint=retained??prepareNextLocalPaint(ctx,owner);local.set(node,paint);
      colors.set('color:'+owner.kind+':'+owner.id+':'+owner.hostId,paint);
    }
  }
  // Capture the intended scheme now. A later Pic event must not resolve
  // colors against a new live entity declaration before its joint commit.
  for(const [part,stack] of stacks)if(!stack.cleared&&stack.layers.some(layer=>layer.paint.kind==='solid'||layer.paint.kind==='gradient'))
    schemes.set(part,targetVariantId&&previous?.root===page&&!(stack.entity.kind==='variant'&&stack.entity.id===targetVariantId)?previous.schemes.get(part)??resolveNextVisualLayerScheme(ctx,stack):resolveNextVisualLayerScheme(ctx,stack));
  const parts=[...new Set(['page-color',...colors.keys(),...imageSlots(root).map(node=>node.dataset.nextImagePart!)])];
  return {root:page,local,colors,schemes,parts,areaId:ctx.view.currentAreaId??'',signature:JSON.stringify([page,[...colors]])};
}
interface Pending {plan:PaintPlan;ctx:UIContext;waiting:Set<string>;origin?:{x:number;y:number};timer:ReturnType<typeof setTimeout>}
function paintLayers(plans:ReadonlyMap<string,NextVisualLayerPaint>):Map<string,string>{
  const result=new Map<string,string>();
  for(const plan of plans.values())for(const [index,layer] of plan.layers.entries())
    result.set(JSON.stringify([plan.scope,layer.key]),JSON.stringify([index,plan.opacity,layer.styles,layer.url]));
  return result;
}

/** One real Play mount. Per-layer resource receipts feed fixed inert
 * compositing hosts; the controller never waits on business commands. */
export class NextAreaVisualRuntime {
  private readonly readiness:NextImageReadiness;
  private stacks=new Map<string,NextVisualStack>();
  private consumers=new Map<string,string>();
  private receipts=new Map<string,number>();
  private mountedSlots=new Set<HTMLElement>();
  private fallbackStamps=new WeakMap<HTMLElement,string>();
  private stamps=new Map<string,string>();
  private committedStamps=new Map<string,string>();
  private painted=new Map<string,NextVisualLayerPaint>();
  private readyStamps=new Map<string,string>();
  private committed?:PaintPlan;
  private pending?:Pending;
  private latestCtx?:UIContext;
  private disposed=false;
  constructor(private readonly root:HTMLElement,private readonly hooks:NextVisualHooks={},
    options:ConstructorParameters<typeof NextImageReadiness>[1]={}){
    this.readiness=new NextImageReadiness(parts=>this.onImages(parts),options);
  }
  private clearPending():void{if(this.pending){clearTimeout(this.pending.timer);this.pending=undefined;}}
  private syncImages(ctx:UIContext):ReadonlyMap<string,NextImageState>{
    const requests:NextVisualSource[]=[];
    this.consumers.clear();
    for(const stack of this.stacks.values())if(stack.opacity>0&&!stack.cleared)for(const layer of stack.layers){
      if(layer.paint.kind!=='image'||layer.opacity<=0)continue;
      const part=layerRequestKey(stack,layer.key);
      // Opacity and drawing parameters belong to the frame, not the resource
      // request. Reorder or alpha/position edits keep the decoded receipt.
      requests.push({part,entity:stack.entity,candidates:[{picId:layer.paint.picId,opacity:1}]});
      this.consumers.set(part,stack.part);
    }
    // A default Pic is a normal resource candidate. Retain trusted geometry
    // until replacement bytes are ready, using the same loader/retry lifecycle.
    for(const slot of this.mountedSlots){
      const key=fallbackKey(slot),part=slot.dataset.nextImagePart!;
      const entity=this.stacks.get(part)?.entity;
      if(!key||!entity)continue;
      const request=fallbackRequestKey(part,key);
      requests.push({part:request,entity,candidates:[{picId:fallbackArtCatalog[key].id,opacity:1}]});
      this.consumers.set(request,part);
    }
    return this.readiness.sync(requests,ctx.game.pics);
  }
  update(ctx:UIContext,model?:NextPageVisualModel,options:{replaceSources?:boolean;immediate?:boolean;factsOnly?:boolean;origin?:{x:number;y:number}}={}):void{
    if(this.disposed)return;
    this.hooks.flushPendingPresentation?.();
    if(this.disposed)return;
    this.latestCtx=ctx;
    if(options.replaceSources)this.stacks.clear();
    const target=model?.visualVariantId;
    // Partial projections replace only their authoritative Variant's sources.
    if(target)for(const [part,stack] of this.stacks)
      if(stack.entity.kind==='variant'&&stack.entity.id===target)this.stacks.delete(part);
    if(model)for(const source of model.sources)this.stacks.set(source.part,source);
    const slots=imageSlots(this.root);
    const visible=new Map(slots.map(n=>[n.dataset.nextImagePart!,n.dataset.nextImageEntity!]));
    for(const [part,stack] of this.stacks)if(visible.get(part)!==stack.entity.kind+':'+stack.entity.id)this.stacks.delete(part);
    this.stamps=new Map([...this.stacks].map(([part,stack])=>[part,signature(stack)]));
    const slotChanged=slots.length!==this.mountedSlots.size||slots.some(slot=>!this.mountedSlots.has(slot));
    this.mountedSlots=new Set(slots);
    const states=this.syncImages(ctx);
    const changed=new Set([...states].filter(([key,state])=>this.receipts.get(key)!==state.receipt).map(([key])=>key));
    this.receipts=new Map([...states].map(([key,state])=>[key,state.receipt]));
    const sameDeclarations=equalStamps(this.stamps,this.committedStamps);
    const nodes=[...this.root.querySelectorAll<HTMLElement>('[data-next-visual-owner-kind]')];
    // Numeric-only refreshes keep both business controls and decor unchanged.
    if(options.factsOnly&&!this.pending&&!slotChanged&&!changed.size&&sameDeclarations&&this.committed?.root===buildNextPagePaint(ctx)
      &&nodes.length===this.committed.local.size&&nodes.every(node=>this.committed!.local.has(node)))return;
    const plan=prepare(this.root,ctx,this.stacks,this.pending?undefined:this.committed,target);
    const immediate=options.immediate||!this.committed||this.committed.areaId!==plan.areaId;
    const targetChanged=this.committed?.signature!==plan.signature||!sameDeclarations;
    // Concurrent image layers share one bounded visual opportunity. A new
    // receipt can supersede its previous target; unrelated facts cannot
    // restart a deadline or make a previously unavailable layer authoritative.
    const waiting=new Set([...changed,...(this.pending?.waiting??[])].filter(key=>states.get(key)?.status==='pending'));
    if(!immediate&&targetChanged&&waiting.size){
      if(this.pending){
        // A superseding target retains the first joint deadline. Neither an
        // unrelated layer nor rapid switching can extend the wait indefinitely.
        this.pending.plan=plan;this.pending.ctx=ctx;this.pending.waiting=waiting;
        if(options.origin)this.pending.origin=options.origin;
        return;
      }
      this.clearPending();
      const timer=setTimeout(()=>this.finishPending(),1200);
      this.pending={plan,ctx,waiting,origin:options.origin,timer};
      return;
    }
    this.clearPending();
    this.commit(plan,ctx,states,[...visible.keys()],options.origin);
  }
  private onImages(keys:readonly string[]):void{
    if(this.disposed||!this.latestCtx)return;
    this.hooks.flushPendingPresentation?.();
    if(this.disposed||!this.latestCtx)return;
    const states=this.readiness.snapshot();
    this.receipts=new Map([...states].map(([key,state])=>[key,state.receipt]));
    if(this.pending){
      if([...this.pending.waiting].every(key=>states.get(key)?.status!=='pending'))this.finishPending();
      // The whole intended visual commit retains its last coherent paint;
      // independent ready images are still valid and will join at commit.
      return;
    }
    const parts=[...new Set(keys.flatMap(key=>{const part=this.consumers.get(key);return part?[part]:[];}))];
    if(parts.length)this.commit(this.committed??prepare(this.root,this.latestCtx,this.stacks),this.latestCtx,states,parts);
  }
  private finishPending():void{
    const pending=this.pending;if(!pending||this.disposed)return;
    this.clearPending();
    // At the deadline missing layers are transparent (or the fixed fallback);
    // all already decoded layers keep their declared position.
    this.commit(pending.plan,pending.ctx,this.readiness.snapshot(),[...this.stacks.keys()],pending.origin);
  }
  private prepareStack(ctx:UIContext,plan:PaintPlan,stack:NextVisualStack,states:ReadonlyMap<string,NextImageState>):NextVisualLayerPaint{
    const ready=new Map<string,{picId:string;url:string}>();
    for(const layer of stack.layers){
      const image=states.get(layerRequestKey(stack,layer.key))?.ready;
      if(image)ready.set(layer.key,image);
    }
    const stamp=JSON.stringify([...ready].map(([key,image])=>[key,image.picId,image.url]));
    const prior=this.painted.get(stack.part);
    if(prior&&this.committedStamps.get(stack.part)===this.stamps.get(stack.part)
      &&this.committed?.schemes.get(stack.part)===plan.schemes.get(stack.part)&&this.readyStamps.get(stack.part)===stamp)return prior;
    this.readyStamps.set(stack.part,stamp);
    return prepareNextVisualLayerPaint(ctx,stack,ready,plan.schemes.get(stack.part));
  }
  private fallbackPlan(slot:HTMLElement,ctx:UIContext,states:ReadonlyMap<string,NextImageState>){
    const key=fallbackKey(slot);
    if(!key)return;
    const picture=fallbackArtCatalog[key];
    const ready=states.get(fallbackRequestKey(slot.dataset.nextImagePart!,key))?.ready;
    const definition=ready?ctx.game.pics.defOf(picture.id):undefined;
    const url=definition?ready?.url:undefined;
    // An unchanged built-in leaves its original SVG and identity alone.
    const stamp=!url||matchedBuiltinSvg(definition,url)?.id===picture.id?'stock':JSON.stringify([url,definition?.tintable]);
    return {key,definition,url,stamp,changed:stamp!==(this.fallbackStamps.get(slot)??'stock')};
  }
  private applyFallback(slot:HTMLElement,frame:NonNullable<ReturnType<NextAreaVisualRuntime['fallbackPlan']>>):void{
    if(!frame.changed)return;
    const placeholder=[...slot.children].find(node=>node.hasAttribute('data-next-image-placeholder'));
    if(!placeholder)return;
    if(placeholder.tagName.toLowerCase()==='svg'){
      placeholder.outerHTML=renderPreparedFallback(frame.key,'banner',frame.definition,frame.url);
    }else placeholder.innerHTML=renderPreparedFallback(frame.key,'icon',frame.definition,frame.url);
    this.fallbackStamps.set(slot,frame.stamp);
  }
  private commit(plan:PaintPlan,ctx:UIContext,states:ReadonlyMap<string,NextImageState>,parts:readonly string[],origin?:{x:number;y:number}):void{
    if(this.disposed)return;
    const previous=this.committed,slots=imageSlots(this.root);
    const rootChanged=previous?.root!==plan.root;
    const changedColors=[...new Set([...plan.colors.keys(),...(previous?.colors.keys()??[])])]
      .filter(part=>JSON.stringify(plan.colors.get(part))!==JSON.stringify(previous?.colors.get(part)));
    const nextPainted=new Map(this.painted),selected=new Set(parts),frames=new Map<string,NextVisualLayerPaint|undefined>();
    const visible=new Set(slots.map(slot=>slot.dataset.nextImagePart!)),changedParts=new Set<string>();
    // Retired hosts cannot be painted by a late receipt.
    for(const part of nextPainted.keys())if(!visible.has(part)){nextPainted.delete(part);this.readyStamps.delete(part);changedParts.add(part);}
    for(const part of selected){
      const stack=this.stacks.get(part);
      const frame=stack?this.prepareStack(ctx,plan,stack,states):undefined;
      frames.set(part,frame);
      if(frame)nextPainted.set(part,frame);else{nextPainted.delete(part);this.readyStamps.delete(part);}
      if(this.painted.get(part)?.signature!==frame?.signature)changedParts.add(part);
    }
    const fallbacks=new Map<HTMLElement,NonNullable<ReturnType<NextAreaVisualRuntime['fallbackPlan']>>>();
    for(const slot of slots){
      const part=slot.dataset.nextImagePart!;
      if(frames.has(part)&&nextVisualLayerPaintChanged(slot,frames.get(part)))changedParts.add(part);
      const fallback=this.fallbackPlan(slot,ctx,states);
      if(fallback?.changed){
        fallbacks.set(slot,fallback);
        if(!slot.hasAttribute('data-next-image-ready')&&!slot.hasAttribute('data-next-author-cleared'))changedParts.add(part);
      }
    }
    const oldLayers=paintLayers(this.painted),newLayers=paintLayers(nextPainted);
    const layers=[...new Set([...oldLayers.keys(),...newLayers.keys()])].filter(key=>oldLayers.get(key)!==newLayers.get(key));
    const affected=[...new Set([...(rootChanged?['page-color']:[]),...changedColors,...changedParts])];
    const change:NextVisualCommit={parts:affected,previousParts:previous?.parts??[],nextParts:plan.parts,
      layers,previousLayers:[...oldLayers.keys()],nextLayers:[...newLayers.keys()],origin};
    let applied=false;
    const apply=()=>{
      if(applied||this.disposed)return;
      applied=true;
      if(affected.length)this.hooks.before?.(change);
      if(previous!==plan){
        applyNextPagePaint(this.root,plan.root);
        for(const [node,paint] of plan.local)if(this.root.contains(node))applyNextLocalPaint(node,paint);
        this.hooks.paintPortal?.(ctx);
      }
      for(const slot of slots){
        const part=slot.dataset.nextImagePart!;
        if(this.root.contains(slot)){
          const fallback=fallbacks.get(slot);
          if(fallback)this.applyFallback(slot,fallback);
          if(frames.has(part))applyNextVisualLayerPaint(slot,frames.get(part));
          // Retained drawing hosts still need to follow global/local theme changes.
          if(rootChanged||changedColors.length)refreshNextVisualLayerTint(slot);
        }
      }
      this.painted=nextPainted;this.committed=plan;this.committedStamps=new Map(this.stamps);
      if(affected.length)this.hooks.after?.(change);
    };
    if(affected.length&&this.hooks.deferCommit?.(change,apply))return;
    apply();
  }
  dispose():void{
    if(this.disposed)return;
    this.disposed=true;this.clearPending();this.readiness.dispose();
    for(const slot of imageSlots(this.root))clearNextVisualLayerPaint(slot);
    this.stacks.clear();this.consumers.clear();this.receipts.clear();this.painted.clear();this.readyStamps.clear();this.stamps.clear();this.committedStamps.clear();this.mountedSlots.clear();
    this.committed=undefined;this.latestCtx=undefined;
  }
}
