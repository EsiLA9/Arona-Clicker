import type { UIContext } from '../runtime/context';
import { NextImageReadiness, type NextImageState, type NextVisualSource } from '../components/world/next-visual-image';
import type { NextAreaModel } from '../components/world/next-area-model';
import { applyNextLocalPaint, applyNextPagePaint, buildNextPagePaint, prepareNextLocalPaint, type NextVisualColorOwner } from './game-page-theme';

type Paint=Readonly<Record<string,string>>;
interface PaintPlan {root:Paint;local:Map<HTMLElement,Paint>;colors:Map<string,Paint>;parts:string[];signature:string;areaId:string}
export interface NextVisualCommit {parts:readonly string[];previousParts:readonly string[];nextParts:readonly string[];origin?:{x:number;y:number}}
export interface NextVisualHooks {
  before?(change:NextVisualCommit):void;
  after?(change:NextVisualCommit):void;
  paintPortal?(ctx:UIContext):void;
}
const match=(part:HTMLElement,state:NextImageState)=>part.dataset.nextImagePart===state.part&&part.dataset.nextImageEntity===state.entity.kind+':'+state.entity.id;
function imageSlots(root:HTMLElement):HTMLElement[]{return [...root.querySelectorAll<HTMLElement>('[data-next-image-part][data-next-image-entity]')];}
function colorOwner(node:HTMLElement):NextVisualColorOwner|undefined{
  const kind=node.dataset.nextVisualOwnerKind,id=node.dataset.nextVisualOwnerId,hostId=node.dataset.nextVisualOwnerHost;
  return (kind==='area'||kind==='spot')&&id&&hostId?{kind,id,hostId}:undefined;
}
function prepare(root:HTMLElement,ctx:UIContext):PaintPlan{
  const page=buildNextPagePaint(ctx),local=new Map<HTMLElement,Paint>(),colors=new Map<string,Paint>();
  for(const node of root.querySelectorAll<HTMLElement>('[data-next-visual-owner-kind]')){
    const owner=colorOwner(node);
    if(owner){
      const paint=prepareNextLocalPaint(ctx,owner);local.set(node,paint);
      colors.set('color:'+owner.kind+':'+owner.id+':'+owner.hostId,paint);
    }
  }
  const parts=[...new Set(['page-color',...colors.keys(),...imageSlots(root).map(node=>node.dataset.nextImagePart!)])];
  return {root:page,local,colors,parts,areaId:ctx.view.currentAreaId??'',signature:JSON.stringify([page,[...colors]])};
}
interface Pending {plan:PaintPlan;ctx:UIContext;parts:Set<string>;origin?:{x:number;y:number};timer:ReturnType<typeof setTimeout>}

/** One lifetime of the real Play shell. Owns image readiness and the bounded,
 * synchronous color/image commit, never a snapshot of business markup or facts. */
export class NextAreaVisualRuntime {
  private readonly readiness:NextImageReadiness;
  private sources=new Map<string,NextVisualSource>();
  private receipts=new Map<string,number>();
  private committed?:PaintPlan;
  private pending?:Pending;
  private latestCtx?:UIContext;
  private disposed=false;
  constructor(private readonly root:HTMLElement,private readonly hooks:NextVisualHooks={},
    options:ConstructorParameters<typeof NextImageReadiness>[1]={}){
    this.readiness=new NextImageReadiness(parts=>this.onImages(parts),options);
  }
  private clearPending():void{if(this.pending){clearTimeout(this.pending.timer);this.pending=undefined;}}
  update(ctx:UIContext,model?:NextAreaModel,options:{replaceSources?:boolean;immediate?:boolean;factsOnly?:boolean;origin?:{x:number;y:number}}={}):void{
    if(this.disposed)return;
    this.latestCtx=ctx;
    if(options.replaceSources)this.sources.clear();
    if(model)for(const source of model.sources)this.sources.set(source.part,source);
    const slots=imageSlots(this.root);
    // A removed/hidden entity has no right to keep a pending visual or stale source.
    const visible=new Map(slots.map(n=>[n.dataset.nextImagePart!,n.dataset.nextImageEntity!]));
    for(const [part,source] of this.sources)if(visible.get(part)!==source.entity.kind+':'+source.entity.id)this.sources.delete(part);
    const states=this.readiness.sync([...this.sources.values()],ctx.game.pics);
    const changed=new Set([...states].filter(([part,state])=>this.receipts.get(part)!==state.receipt).map(([part])=>part));
    for(const [part,state] of states)this.receipts.set(part,state.receipt);
    for(const part of [...this.receipts.keys()])if(!states.has(part))this.receipts.delete(part);
    // Common resource waves do not recompile themes or rewrite visual DOM.
    const nodes=[...this.root.querySelectorAll<HTMLElement>('[data-next-visual-owner-kind]')];
    if(options.factsOnly&&!this.pending&&!changed.size&&this.committed?.root===buildNextPagePaint(ctx)
      &&nodes.length===this.committed.local.size&&nodes.every(node=>this.committed!.local.has(node))){
      this.applyParts(states,[...states.keys()]);return;
    }
    const plan=prepare(this.root,ctx);
    const immediate=options.immediate||!this.committed||this.committed.areaId!==plan.areaId;
    const paletteChanged=this.committed?.signature!==plan.signature;
    // The current target can survive unrelated numeric updates while readiness
    // progresses. A different target supersedes only its affected parts.
    if(this.pending&&!immediate&&this.pending.plan.signature===plan.signature&&!changed.size){
      this.pending.plan=plan;this.pending.ctx=ctx;
      this.applyParts(states,[...states.keys()].filter(part=>!this.pending!.parts.has(part)));
      return;
    }
    const unresolved=new Set([...changed,...(this.pending?.parts??[])].filter(part=>states.get(part)?.status==='pending'));
    this.clearPending();
    if(!immediate&&paletteChanged&&unresolved.size){
      const timer=setTimeout(()=>this.finishPending(),1200);
      this.pending={plan,ctx,parts:unresolved,origin:options.origin,timer};
      this.applyParts(states,[...states.keys()].filter(part=>!unresolved.has(part)));
      return;
    }
    this.commit(plan,ctx,states,[...states.keys()],options.origin,Boolean(immediate));
  }
  private onImages(parts:readonly string[]):void{
    if(this.disposed||!this.latestCtx)return;
    const states=this.readiness.snapshot();
    // Pic notifications replace receipts, whereas decoding completion doesn't.
    for(const [part,state] of states)this.receipts.set(part,state.receipt);
    if(this.pending){
      if([...this.pending.parts].every(part=>states.get(part)?.status!=='pending'))this.finishPending();
      else this.applyParts(states,parts.filter(part=>!this.pending!.parts.has(part)));
      return;
    }
    // The readiness notification affects only these images, not any color
    // declaration or business subtree. The most recently committed paint remains valid.
    this.commit(this.committed??prepare(this.root,this.latestCtx),this.latestCtx,states,parts);
  }
  private finishPending():void{
    const pending=this.pending;if(!pending||this.disposed)return;
    this.clearPending();
    // Bounded commit: a still-pending image receives target placeholder, not old art.
    this.commit(pending.plan,pending.ctx,this.readiness.snapshot(),[...pending.parts],pending.origin,true);
  }
  private applyParts(states:ReadonlyMap<string,NextImageState>,parts:readonly string[],replacePending=false):string[]{
    const changed:string[]=[];
    const selected=new Set(parts);
    for(const slot of imageSlots(this.root)){
      const state=states.get(slot.dataset.nextImagePart!);
      if(!selected.has(slot.dataset.nextImagePart!)||!state||!match(slot,state))continue;
      const old=slot.querySelector<HTMLImageElement>('img[data-next-managed-image]');
      const ready=state.ready;
      if(ready){
        if(old?.getAttribute('src')===ready.url){
          if(old.style.opacity!==String(ready.opacity)){old.style.opacity=String(ready.opacity);changed.push(state.part);}
          if(old.dataset.nextImageReceipt!==String(state.receipt)){
            old.dataset.nextImageReceipt=String(state.receipt);
            old.onerror=()=>this.readiness.failPresented(state.part,state.receipt,ready.url);
          }
          if(!slot.hasAttribute('data-next-image-ready'))slot.dataset.nextImageReady='';
          continue;
        }
        const image=slot.ownerDocument.createElement('img');
        image.dataset.nextManagedImage='';image.dataset.nextImageReceipt=String(state.receipt);
        image.alt='';image.draggable=false;
        image.className=state.entity.kind==='area'?'next-area-art':'next-area-facility-image';
        image.style.opacity=String(ready.opacity);
        image.onerror=()=>this.readiness.failPresented(state.part,state.receipt,ready.url);
        image.src=ready.url;if(old){old.onerror=null;old.remove();}slot.append(image);slot.dataset.nextImageReady='';
        changed.push(state.part);
      }else if(state.status!=='pending'||replacePending){
        if(old){old.onerror=null;old.remove();changed.push(state.part);}
        slot.removeAttribute('data-next-image-ready');
      }
    }
    return changed;
  }
  private commit(plan:PaintPlan,ctx:UIContext,states:ReadonlyMap<string,NextImageState>,parts:readonly string[],origin?:{x:number;y:number},replacePending=false):void{
    if(this.disposed)return;
    const previous=this.committed;
    const rootChanged=previous?.root!==plan.root;
    const changedColors=[...new Set([...plan.colors.keys(),...(previous?.colors.keys()??[])])]
      .filter(part=>JSON.stringify(plan.colors.get(part))!==JSON.stringify(previous?.colors.get(part)));
    // Determine actual target changes before touching the DOM. A new mount or
    // hidden→visible slot also receives paint even when its scheme is unchanged.
    const imageChanges=imageSlots(this.root).flatMap(slot=>{
      const state=states.get(slot.dataset.nextImagePart!);
      if(!state||!parts.includes(state.part)||!match(slot,state))return [];
      const old=slot.querySelector<HTMLImageElement>('img[data-next-managed-image]');
      return state.ready?(old?.getAttribute('src')!==state.ready.url||old.style.opacity!==String(state.ready.opacity)?[state.part]:[])
        :old&&(state.status!=='pending'||replacePending)?[state.part]:[];
    });
    const affected=[...new Set([...(rootChanged?['page-color']:[]),...changedColors,...imageChanges])];
    const change:NextVisualCommit={parts:affected,previousParts:previous?.parts??[],nextParts:plan.parts,origin};
    if(affected.length)this.hooks.before?.(change);
    if(previous!==plan){
      applyNextPagePaint(this.root,plan.root);
      for(const [node,paint] of plan.local)if(this.root.contains(node))applyNextLocalPaint(node,paint);
      this.hooks.paintPortal?.(ctx);
    }
    this.applyParts(states,parts,replacePending);
    this.committed=plan;
    if(affected.length)this.hooks.after?.(change);
  }
  dispose():void{if(this.disposed)return;this.disposed=true;this.clearPending();this.readiness.dispose();this.sources.clear();this.receipts.clear();this.committed=undefined;this.latestCtx=undefined;}
}
