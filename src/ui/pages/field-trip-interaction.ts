import type { FieldTripCard, FieldTripRun } from '../../arona-clicker/contracts/map/field-trip';
import type { GameCommands } from '../../arona-clicker/contracts/runtime/runtime';
import type { UIContext } from '../runtime/context';
import type { PanelState } from '../workspace/panel-state';
import { FlowScroll } from '../flow/flow-scroll';
import { renderFlowEntries } from '../flow/flow-render';
import { patchMapDOM } from '../workspace/map-dom-updates';
import {renderFieldTripEntry,tripPartySelection,tripRearSelection} from '../components/map/field-trip-entry';
import {tripWord} from '../../arona-clicker/contracts/map/field-trip-presentation';
import {fieldTripExits} from '../../arona-clicker/contracts/map/field-trip';
import { renderFieldTripRun, renderTripCardFace, tripFlowEntries,tripRunCardAppearance } from '../components/map/field-trip-page';
import type { WorkspaceRoute } from '../workspace/workspace-router';
type Commands=Pick<GameCommands,'startFieldTrip'|'aimFieldTrip'|'moveFieldTripSeat'|'swapFieldTrip'|'advanceFieldTrip'|'endHeldFieldTrip'>;
type Notice=(text:string)=>void;
const MOUNT='[data-field-trip-page],[data-field-trip-entry]';
const mountedTrips=new WeakMap<HTMLElement,FieldTripInteraction>();
/** The Next host can retain this exact page during unrelated application refresh. */
export function refreshMountedFieldTrip(root:HTMLElement):void {
  mountedTrips.get(root)?.refresh();
}
const child=<T extends HTMLElement=HTMLElement>(root:ParentNode,selector:string)=>root.querySelector<T>(selector);
const selection=(root:ParentNode,key:'tripActor'|'tripCard',id:string)=>Array.from(root.querySelectorAll<HTMLElement>(key==='tripActor'?'[data-trip-actor]':'[data-trip-card]')).find(el=>el.dataset[key]===id)??null;
const sourceSlot=(card:HTMLElement|null)=>card?.closest<HTMLElement>('.trip-card-slot')??null;
/** The flying/dragged copy leaves the page's local theme scope. Keep the
 * same three native paper tokens; the rank/attribute colours remain CSS. */
function cloneTripCardFace(source:HTMLElement,ghost:HTMLElement){
  const face=source.querySelector<HTMLElement>('.trip-card-face');
  if(!face)return;
  ghost.innerHTML=face.outerHTML;
  const style=source.ownerDocument.defaultView?.getComputedStyle(face);
  for(const key of ['--game-paper','--game-paper-ink','--game-paper-muted']){
    const value=style?.getPropertyValue(key).trim();
    if(value)ghost.style.setProperty(key,value);
  }
}
function animationPreference(){
  try{return localStorage.getItem('acprogram.trip-motion.v1')!=='off';}catch{return true;}
}
/** Only screen geometry; landing still obtains formal validation. */
type Point={x:number;y:number};
type Frame=Point&{w:number;h:number;angle:number};
type Curve=[Point,Point,Point,Point];
const GUIDE_RADIUS=14;
function visualTarget(node:HTMLElement):HTMLElement{
  return child(node,'.trip-actor-body')??node;
}
function frame(node:HTMLElement):Frame{
  node=visualTarget(node);
  const r=node.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
  const transform=node.ownerDocument.defaultView?.getComputedStyle(node).transform;
  if(transform?.startsWith('matrix(')&&node.offsetWidth&&node.offsetHeight){
    const [a,b,c,d]=transform.slice(7,-1).split(',').map(Number);
    return {x,y,w:node.offsetWidth*Math.hypot(a,b),h:node.offsetHeight*Math.hypot(c,d),angle:Math.atan2(b,a)};
  }
  return {x,y,w:r.width,h:r.height,angle:0};
}
function edge(f:Frame,dx:number,dy:number,gap=0):Point{
  const c=Math.cos(f.angle),s=Math.sin(f.angle);
  const u=dx*c+dy*s,v=-dx*s+dy*c;
  const reach=Math.min(f.w/2/Math.max(Math.abs(u),1e-9),f.h/2/Math.max(Math.abs(v),1e-9))+gap;
  return {x:f.x+dx*reach,y:f.y+dy*reach};
}
function guideCurve(a:Frame,b:Frame,locked:boolean):Curve|null{
  if(![a.x,a.y,b.x,b.y].every(Number.isFinite))return null;
  if(locked){
    const sameSide=(a.x<innerWidth/2)===(b.x<innerWidth/2);
    const side=sameSide?(a.x<innerWidth/2?1:-1):(b.x>=a.x?1:-1),endSide=sameSide?side:-side;
    const start=edge(a,side,0,GUIDE_RADIUS),end=edge(b,endSide,0,GUIDE_RADIUS);
    const span=Math.hypot(end.x-start.x,end.y-start.y);
    const reach=sameSide?Math.min(115,36+span*.2):Math.min(320,span*.36);
    const lift=sameSide?0:Math.min(64,span*.09,Math.max(0,Math.min(start.y,end.y)-20));
    return [start,{x:start.x+side*reach,y:start.y-lift},{x:end.x+endSide*reach,y:end.y-lift},end];
  }
  const dx=b.x-a.x,dy=b.y-a.y,span=Math.hypot(dx,dy);
  if(!span)return null;
  const ux=dx/span,uy=dy/span,start=edge(a,ux,uy),end=edge(b,-ux,-uy);
  const gap=(end.x-start.x)*ux+(end.y-start.y)*uy;
  if(gap<=2*GUIDE_RADIUS)return null;
  const p={x:start.x+ux*GUIDE_RADIUS,y:start.y+uy*GUIDE_RADIUS};
  const q={x:end.x-ux*GUIDE_RADIUS,y:end.y-uy*GUIDE_RADIUS};
  const length=gap-2*GUIDE_RADIUS,reach=length/3,sag=Math.min(36,length*.13)*Math.abs(ux);
  return [p,{x:p.x+ux*reach,y:p.y+uy*reach+sag},{x:q.x-ux*reach,y:q.y-uy*reach+sag},q];
}
function sampleCurve([a,b,c,d]:Curve,t:number):Point{
  const u=1-t,axis=(k:'x'|'y')=>u*u*u*a[k]+3*u*u*t*b[k]+3*u*t*t*c[k]+t*t*t*d[k];
  return {x:axis('x'),y:axis('y')};
}
type GuidePaint=(phase:number)=>void;
const guidePaints=new WeakMap<SVGSVGElement,GuidePaint>();
function createGuide(doc:Document,hover=false):SVGSVGElement {
  const guide=doc.createElementNS('http://www.w3.org/2000/svg','svg');
  guide.setAttribute('class','trip-guide'+(hover?' trip-guide-hover':''));
  guide.setAttribute('aria-hidden','true');
  guide.innerHTML='<path class="back"/><path class="front"/>';
  doc.body.append(guide);
  const window=doc.defaultView;
  if(window&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
    const tick=(time:number)=>{if(!guide.isConnected)return;guidePaints.get(guide)?.((time*.075)%23);window.requestAnimationFrame(tick);};
    window.requestAnimationFrame(tick);
  }
  return guide;
}
function drawGuide(guide:SVGSVGElement,a:Frame,b:Frame,locked:boolean):void {
  const curve=guideCurve(a,b,locked);
  guide.classList.toggle('trip-guide-locked',locked);
  const points=curve?Array.from({length:33},(_,i)=>sampleCurve(curve,i/32)):[];
  const distances=[0];
  for(let i=1;i<points.length;i++)distances.push(distances[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y));
  const front=guide.querySelector('.front'),back=guide.querySelector('.back');
  const paint:GuidePaint=phase=>{
    const marks:string[]=[],length=distances.at(-1)??0;
    let index=1;
    for(let at=phase+1;at<length-1;at+=23){
      while(index<distances.length-1&&distances[index]<at)index++;
      const start=points[index-1],end=points[index],distance=distances[index]-distances[index-1];
      if(!distance)continue;
      const t=(at-distances[index-1])/distance,ux=(end.x-start.x)/distance,uy=(end.y-start.y)/distance;
      const x=start.x+t*(end.x-start.x),y=start.y+t*(end.y-start.y);
      const scale=Math.min(1,(at+2)/7,(length-at+2)/7),dx=6*scale,dy=8*scale;
      if(scale<.35)continue;
      marks.push(`M${x-ux*dx-uy*dy} ${y-uy*dx+ux*dy} L${x+ux*dx} ${y+uy*dx} L${x-ux*dx+uy*dy} ${y-uy*dx-ux*dy}`);
    }
    const path=marks.join(' ');front?.setAttribute('d',path);back?.setAttribute('d',path);
  };
  guidePaints.set(guide,paint);paint((performance.now()*.075)%23);
}
interface TripPagePort {
  root:HTMLElement;loadStyles():Promise<void>|undefined;worldGeneration():string;context():UIContext;state():PanelState;commands:Commands;
  route():WorkspaceRoute;entryAvailable(id:string):boolean;
  replaceRoute(route:WorkspaceRoute):boolean;permitRoute(route:WorkspaceRoute):boolean;commitPermittedRoute(route:WorkspaceRoute):void;
  finish(runId:string):boolean;entry(runId:string,mapId:string):boolean;render():void;
  beforeRemove(range:HTMLElement):void;notify:Notice;confirmAbandon(action:()=>void):void;confirmHeld(action:()=>void):void;
}
interface AimDrag {
  pointerId:number;x:number;y:number;origin:HTMLElement;card:FieldTripCard;revision:number;runId:string;
  ghost?:HTMLElement;guide?:SVGSVGElement;ghostSide?:number;destination?:string;swap?:boolean;
}
interface Playback { generation:number; final:FieldTripRun; cancel:()=>void; }

export class FieldTripInteraction {
  private mounted:HTMLElement|null=null;
  private life:AbortController|null=null;
  private readonly scroll=new FlowScroll();
  private selectedCard:string|null=null;
  private hoverGuide:SVGSVGElement|null=null;
  private buffTip:HTMLElement|null=null;
  private aim:AimDrag|null=null;
  private exitRevision:number|null=null;
  private swapCard:{runId:string;revision:number;cardId:string}|null=null;
  private motion=animationPreference();
  private suppressClickUntil=0;
  private busy=false;
  private playback:Playback|null=null;
  private generation=0;
  constructor(private readonly port:TripPagePort){}

  get active():boolean{return !!this.mounted?.isConnected;}
  /** Mount exactly once per physical root; existing page lifetime owns the call. */
  reconcile():void{
    const next=child(this.port.root,MOUNT);
    if(next===this.mounted)return;
    const previousRun=this.mounted?.dataset.tripRunId;
    this.release();
    // Completed/abandoned journeys must not accumulate old scroll owners.
    if(previousRun&&!this.port.context().game.mapRun.getFieldTrip(previousRun))this.scroll.reset();
    if(!next)return;
    this.mounted=next;mountedTrips.set(next,this);
    this.life=new AbortController();
    const options={signal:this.life.signal};
    next.addEventListener('click',event=>this.click(event),options);
    next.addEventListener('pointerdown',event=>this.pointerDown(event),options);
    next.addEventListener('pointermove',event=>this.pointerMove(event),options);
    next.addEventListener('pointerup',event=>this.pointerUp(event),options);
    next.addEventListener('pointercancel',()=>this.cancelAim(),options);
    next.addEventListener('lostpointercapture',()=>{if(this.aim)this.cancelAim();},options);
    next.addEventListener('pointerover',event=>this.pointerOver(event),options);
    next.addEventListener('pointerout',event=>this.pointerOut(event),options);
    next.addEventListener('scroll',()=>{this.repositionExpanded();this.hoverGuide?.remove();this.hoverGuide=null;this.clearBuffTip();},{...options,capture:true});
    next.ownerDocument.defaultView?.addEventListener('resize',()=>this.repositionExpanded(),options);
    next.ownerDocument.defaultView?.addEventListener('blur',()=>this.cancelAim(),options);
    this.updateMotionLabel();
    this.prepareStyle(next);
  }
  /** A normal Spot click waits on the single lazy surface before navigation.
   * Programmatic restoration may mount directly; reveal that same root once
   * styles arrive, not by replacing the page or replaying route commands. */
  private prepareStyle(root:HTMLElement):void{
    const live=()=>this.mounted===root&&root.isConnected&&!this.life?.signal.aborted;
    const finish=()=>{
      if(!live())return;
      root.removeAttribute('data-trip-style-loading');root.removeAttribute('aria-busy');
      child(root,'[data-trip-style-status]')?.remove();
      const feed=child(root,'[data-trip-flow]');
      if(feed)this.scroll.restore(feed,{mode:'anchor',streamKey:root.dataset.tripRunId,initialFollow:true});
    };
    const wait=this.port.loadStyles();
    if(!wait){finish();return;}
    root.setAttribute('data-trip-style-loading','');root.setAttribute('aria-busy','true');
    let status=child(root,'[data-trip-style-status]');
    if(!status){status=root.ownerDocument.createElement('div');status.setAttribute('data-trip-style-status','');status.setAttribute('role','status');root.append(status);}
    status.textContent='正在装载调查界面…';
    void wait.then(finish,()=>{
      if(!live()||!status)return;
      root.removeAttribute('aria-busy');
      status.textContent='调查界面暂未加载。';
      const retry=root.ownerDocument.createElement('button');retry.type='button';retry.textContent='重试';
      retry.addEventListener('click',()=>this.prepareStyle(root),{once:true,signal:this.life?.signal});
      status.append(retry);
    });
  }

  capturePosition():void{
    const old=this.mounted,feed=old&&child(old,'[data-trip-flow]');
    if(old&&feed?.isConnected)this.scroll.capture(feed,old.dataset.tripRunId);
  }
  release():void{
    const old=this.mounted;
    if(old){
      const feed=child(old,'[data-trip-flow]');
      if(feed){if(feed.isConnected)this.scroll.capture(feed,old.dataset.tripRunId);this.scroll.release(feed);}
      mountedTrips.delete(old);
    }
    this.generation++;
    this.playback?.cancel();this.playback=null;this.busy=false;
    this.cancelAim();this.clearTargets();this.clearBuffTip();
    this.selectedCard=null;this.swapCard=null;this.exitRevision=null;
    this.life?.abort();this.life=null;this.mounted=null;
  }

  dispose():void{this.release();this.scroll.reset();}
  /** Refresh from the sole current detached snapshot, not from an operation-specific projection. */
  refresh():boolean{
    this.reconcile();
    const root=this.mounted;
    if(!root)return false;
    const route=this.port.route();
    if(route.kind==='map'&&root.dataset.tripRunId!==route.runId||route.kind==='map-entry'&&root.dataset.tripMapId!==route.mapId||route.kind!=='map'&&route.kind!=='map-entry')return false;
    if(this.busy)return true;
    const ctx=this.port.context();
    if(root.hasAttribute('data-field-trip-entry')){
      const mapId=root.dataset.tripMapId!;
      this.patch(root,renderFieldTripEntry(ctx,this.port.state(),mapId),['[data-trip-seat-list]','[data-trip-selected-list]','[data-trip-selected-count]','[data-trip-entry-info]','[data-trip-entry-controls]']);
      return true;
    }
    const run=ctx.game.mapRun.getFieldTrip(root.dataset.tripRunId);
    if(!run)return false;
    // This is a detached MapRun snapshot; ordinary world ticks do not
    // alter local actors or the prepared plan. Preserve active gestures.
    if(root.dataset.tripRevision===String(run.revision))return true;
    this.present(run);
    return true;
  }
  private patch(root:HTMLElement,markup:string,selectors:readonly string[]):void{
    const tpl=root.ownerDocument.createElement('template');tpl.innerHTML=markup;
    const next=tpl.content.firstElementChild!;
    for(const selector of selectors){
      const live=child(root,selector),target=child(next,selector);
      if(live&&target)patchMapDOM(live,target,range=>this.port.beforeRemove(range));
    }
  }
  private present(run:FieldTripRun):void{
    const root=this.mounted;
    if(!root||root.dataset.tripRunId!==run.runId||!root.isConnected)return;
    this.cancelAim();this.clearBuffTip();this.clearTargets();
    const ctx=this.port.context();
    const feed=child(root,'[data-trip-flow]')!;
    const oldKeys=Array.from(feed.querySelectorAll<HTMLElement>('[data-flow-entry-key]')).map(row=>row.dataset.flowEntryKey);
    const changedFlow=run.flow.length!==oldKeys.length||run.flow.at(-1)?.id!==oldKeys.at(-1);
    const scrollPositions=['[data-trip-party]','[data-trip-opponents]'].map(selector=>({node:child(root,selector),top:child(root,selector)?.scrollTop??0}));
    if(changedFlow)this.scroll.capture(feed,run.runId);
    const selectors=['[data-next-hud-title]','[data-trip-objective]','[data-trip-party]','[data-trip-opponents]','[data-trip-item-list]','[data-trip-controls]'];
    this.patch(root,renderFieldTripRun(ctx,run,false),selectors);
    if(changedFlow){
      const entries=tripFlowEntries(ctx,run);
      // A normal round only appends; a genuinely replaced history still reconciles by persisted entry identity.
      if(oldKeys.every((key,index)=>entries[index]?.instanceKey===key)){
        feed.insertAdjacentHTML('beforeend',renderFlowEntries(ctx,entries.slice(oldKeys.length)));
      }else{
        const desired=feed.cloneNode(false) as HTMLElement;
        desired.innerHTML=renderFlowEntries(ctx,entries);
        patchMapDOM(feed,desired,range=>this.port.beforeRemove(range));
      }
    }
    root.dataset.tripRevision=String(run.revision);
    for(const {node,top} of scrollPositions)if(node?.isConnected)node.scrollTop=top;
    if(changedFlow&&feed.isConnected)this.scroll.restore(feed,{mode:'anchor',streamKey:run.runId,follow:true});
    this.updateMotionLabel();
    const items=child(root,'[data-trip-items]');
    child(root,'[data-trip-controls] [data-trip-items-toggle]')?.setAttribute('aria-expanded',String(!!items&&!items.hidden));
    if(this.selectedCard&&!run.hand.some(card=>card.id===this.selectedCard))this.selectedCard=null;
    if(this.selectedCard)this.expand(this.selectedCard);
    if(this.exitRevision!==null&&this.exitRevision!==run.revision)this.closeSwap();
    if(this.exitRevision===run.revision||this.swapCard?.revision===run.revision)child(root,'[data-trip-click]')?.setAttribute('disabled','');
    if(this.swapCard && (this.swapCard.revision!==run.revision||this.swapCard.runId!==run.runId))this.closeSwap();
  }

  private activeRun():FieldTripRun|null{
    const root=this.mounted;
    if(!root||!root.isConnected||!root.dataset.tripRunId)return null;
    const route=this.port.route();
    if(route.kind!=='map'||route.runId!==root.dataset.tripRunId)return null;
    return this.port.context().game.mapRun.getFieldTrip(route.runId);
  }
  private click(event:MouseEvent):void{
    const root=this.mounted;
    const raw=event.target instanceof Element?event.target:null;
    const target=raw?.closest<HTMLElement>('button');
    if(root&&raw&&!target?.hasAttribute('data-trip-move')&&this.selectedCard&&!this.aim&&!this.busy&&performance.now()>=this.suppressClickUntil){
      const picked=raw.closest<HTMLElement>('[data-trip-card],[data-trip-actor]');
      const to=picked?.dataset.tripCard??picked?.dataset.tripActor;
      const run=this.activeRun(),card=run?.hand.find(row=>row.id===this.selectedCard);
      if(to&&to!==this.selectedCard&&run&&card&&card.retarget&&card.targets.includes(to)){
        this.commitAim(run,card,to);return;
      }
    }
    if(root?.hasAttribute('data-trip-style-loading')&&target?.closest('.trip-layout'))return;
    if(!root||!target||!root.contains(target)){
      if(!this.aim&&!this.busy)this.collapse();
      return;
    }
    if(performance.now()<this.suppressClickUntil){event.preventDefault();event.stopPropagation();return;}
    if(target instanceof HTMLButtonElement&&target.disabled)return;
    const route=this.port.route();
    if(route.kind==='map-entry'){
      if(!target.matches('[data-trip-row-toggle],[data-trip-select],[data-trip-start],[data-trip-resume],[data-trip-end-held]'))return;
      const {mapId}=route;
      const state=this.port.state(),ctx=this.port.context();
      if(target.hasAttribute('data-trip-select')||target.hasAttribute('data-trip-row-toggle')){
        const existing=ctx.game.mapRun.getFieldTrip();
        if(existing||ctx.game.mapRun.getHeldFieldTrip().length)return;
        const party=ctx.game.mapRun.getFieldTripParty(mapId),id=target.dataset.tripRowToggle??target.dataset.tripSelect!;
        if(!party.some(row=>row.characterId===id))return;
        const ids=tripPartySelection(state,mapId,party);
        const rear=tripRearSelection(state,mapId,ids);
        if(target.hasAttribute('data-trip-row-toggle')){
          if(!ids.includes(id))return;
          state.fieldTripPartySelection={mapId,characterIds:ids,rearIds:rear.includes(id)?rear.filter(x=>x!==id):[...rear,id]};
          this.refresh();return;
        }
        const next=ids.includes(id)?ids.filter(member=>member!==id):ids.length<3?[...ids,id]:ids;
        state.fieldTripPartySelection={mapId,characterIds:next,rearIds:ids.includes(id)?rear.filter(x=>x!==id):ids.length>0&&next.includes(id)?[...rear,id]:rear};this.refresh();
        return;
      }
      if(state.mapEntrySubmitting||!this.port.entryAvailable(mapId)||ctx.game.story.isBlockingInteraction()||state.sendGate||state.storyGate||state.openingBanner){
        this.port.notify('请先完成当前对话，并确认设施可用。');return;
      }
      if(target.hasAttribute('data-trip-end-held')){
        const binding=state.mapEntrySource;
        const world=this.port.worldGeneration();
        const heldKey=(game:UIContext['game'])=>JSON.stringify(game.mapRun.getHeldFieldTrip().map(item=>[item.domain,item.key]).sort());
        const held=heldKey(ctx.game);
        if(!binding||held==='[]')return;
        this.port.confirmHeld(()=>{
          const latestRoute=this.port.route(),latest=this.port.context().game;
          if(this.mounted!==root||!root.isConnected||latestRoute.kind!=='map-entry'||latestRoute.mapId!==mapId
            ||this.port.state().mapEntrySource!==binding||this.port.worldGeneration()!==world||heldKey(latest)!==held||!this.port.entryAvailable(mapId))return;
          const result=this.port.commands.endHeldFieldTrip();
          if(result.status==='committed')this.refresh();
          else this.port.notify('旧进度未被清除。');
        });return;
      }
      state.mapEntrySubmitting=true;
      try{
        if(target.hasAttribute('data-trip-resume')){
          const run=ctx.game.mapRun.getFieldTrip();
          if(!run||run.mapId!==mapId)return;
          if(this.port.replaceRoute({kind:'map',runId:run.runId}))this.port.render();
          return;
        }
        const binding=state.mapEntrySource;
        if(!binding||binding.mapId!==mapId)return;
        const ids=tripPartySelection(state,mapId,ctx.game.mapRun.getFieldTripParty(mapId));
        if(!ids.length||ids.length>3)return;
        if(!this.port.permitRoute({kind:'map',runId:''}))return;
        const result=this.port.commands.startFieldTrip(binding.spotId,binding.functionalityId,ids,tripRearSelection(state,mapId,ids));
        if(result.status!=='committed'){this.port.notify('未能出发，请检查队伍或设施。');return;}
        this.port.commitPermittedRoute({kind:'map',runId:result.result.runId});this.port.render();
      }finally{state.mapEntrySubmitting=false;}
      return;
    }
    const run=this.activeRun();
    if(!run)return;
    if(target.matches('[data-trip-motion-toggle]')){this.motion=!this.motion;try{localStorage.setItem('acprogram.trip-motion.v1',this.motion?'on':'off');}catch{}this.updateMotionLabel();return;}
    if(target.matches('[data-trip-return]')){this.finishPlayback();if(run.status==='inProgress'){this.port.entry(run.runId,run.mapId)&&this.port.render();}else this.port.finish(run.runId)&&this.port.render();return;}
    if(this.busy){if(target.matches('[data-trip-click]'))this.finishPlayback();return;}
    if(target.matches('[data-trip-abandon]')){
      this.port.confirmAbandon(()=>{
        const latest=this.activeRun();if(!latest||latest.runId!==run.runId)return;
        if(this.port.finish(run.runId))this.port.render();
      });
      return;
    }
    if(target.hasAttribute('data-trip-move')){
      if(run.phase!=='ready'||this.aim)return;
      this.closeSwap();this.collapse();this.clearTargets();
      const {tripMove:id,tripRow:row,tripMoveRevision:revision}=target.dataset;
      if(id===undefined||(row!=='front'&&row!=='back')||Number(revision)!==run.revision){this.refresh();return;}
      const result=this.port.commands.moveFieldTripSeat(run.runId,run.revision,id,row);
      if(result.status==='committed')this.present(result.result);
      else {this.port.notify('当前无法调整站位，原编成保留。');this.refresh();}
      return;
    }
    if(target.matches('[data-trip-items-toggle],[data-trip-items-close]')){
      const panel=child(root,'[data-trip-items]')!;
      const open=target.matches('[data-trip-items-toggle]')&&panel.hidden;
      if(open){this.closeSwap();this.collapse();this.clearTargets();}
      panel.hidden=!open;
      child(root,'[data-trip-controls] [data-trip-items-toggle]')?.setAttribute('aria-expanded',String(open));return;
    }
    if(target.hasAttribute('data-trip-swap-cancel')){this.closeSwap();return;}
    if(target.hasAttribute('data-trip-exit')){
      if(this.exitRevision!==run.revision||run.phase!=='continue'){this.closeSwap();return;}
      const destination=target.dataset.tripExit!;
      this.closeSwap();this.advance(run,destination);return;
    }
    if(target.hasAttribute('data-trip-swap-choice')){
      const swap=this.swapCard;
      if(!swap||swap.runId!==run.runId||swap.revision!==run.revision){this.closeSwap();return;}
      const result=this.port.commands.swapFieldTrip(run.runId,run.revision,swap.cardId,target.dataset.tripSwapChoice!);
      if(result.status==='committed'){this.closeSwap();this.collapse();this.present(result.result);}
      else this.port.notify('这张牌目前无法换入，请重新选择。');
      return;
    }
    if(target.hasAttribute('data-trip-card')){
      const id=target.dataset.tripCard!;
      if(this.selectedCard===id)this.collapse();
      else this.expand(id);
      return;
    }
    if(target.hasAttribute('data-trip-click')){
      this.closeSwap();this.collapse();
      if(run.phase==='won'||run.phase==='lost'){this.port.finish(run.runId)&&this.port.render();return;}
      const def=run.phase==='continue'&&this.port.context().game.registry.maps.get(run.mapId)?.fieldTrip;
      const exits=def?fieldTripExits(def,run.sceneId):[];
      if(exits.length>1){this.openRoutePicker(run,exits);return;}
      this.advance(run);return;
    }
    this.collapse();
  }

  private expand(id:string):void{
    const root=this.mounted;if(!root)return;
    this.collapse();
    const card=selection(root,'tripCard',id);
    if(!card)return;
    this.selectedCard=id;
    sourceSlot(card)?.setAttribute('data-expanded','true');
    card.setAttribute('aria-expanded','true');
    // Expanded detail stays anchored to the same slot; collision clamps it against the viewport.
    this.repositionExpanded();
  }
  private repositionExpanded():void{
    if(!this.selectedCard||!this.mounted)return;
    const card=selection(this.mounted,'tripCard',this.selectedCard),slot=sourceSlot(card);
    if(!card||!slot)return;
    const r=slot.getBoundingClientRect(),pane=slot.closest('.trip-side-scroll')?.getBoundingClientRect();
    if(pane?.width&&(r.bottom<pane.top||r.top>pane.bottom||r.right<pane.left||r.left>pane.right)){this.collapse();return;}
    // Position within the full rotated envelope, anchored at the compact slot.
    const w=card.offsetWidth||218,h=card.offsetHeight||245,tilt=2.4*Math.PI/180;
    const outerW=w*Math.cos(tilt)+h*Math.sin(tilt),outerH=h*Math.cos(tilt)+w*Math.sin(tilt);
    const fit=(anchor:number,extent:number,limit:number)=>extent+16>limit?limit/2:Math.min(Math.max(anchor,8+extent/2),limit-8-extent/2);
    const ratio=window.devicePixelRatio||1,align=(v:number)=>Math.round(v*ratio)/ratio;
    card.style.left=align(fit(r.left+r.width/2,outerW,innerWidth)-w/2)+'px';
    card.style.top=align(fit(r.top+r.height/2,outerH,innerHeight)-h/2)+'px';
  }
  private collapse():void{
    if(this.selectedCard&&this.mounted){
      const card=selection(this.mounted,'tripCard',this.selectedCard);
      sourceSlot(card)?.removeAttribute('data-expanded');card?.setAttribute('aria-expanded','false');
      if(card){card.style.removeProperty('translate');card.style.removeProperty('left');card.style.removeProperty('top');}
    }
    this.selectedCard=null;
  }

  private pointerOver(event:PointerEvent):void{
    if(this.busy||this.aim)return;
    const buff=event.target instanceof Element?event.target.closest<HTMLElement>('[data-trip-buff-tip]'):null;
    if(buff&&!buff.contains(event.relatedTarget as Node|null)){
      this.clearBuffTip();
      const tip=buff.ownerDocument.createElement('div');
      tip.className='trip-buff-float';
      const [title,...details]=(buff.dataset.tripBuffTip??'').split(' · ');
      const strong=buff.ownerDocument.createElement('strong');strong.textContent=title;tip.append(strong);
      if(details.length)tip.append(details.join(' · '));
      const rect=buff.getBoundingClientRect();buff.ownerDocument.body.append(tip);
      tip.style.left=Math.max(8,Math.min(rect.left,innerWidth-tip.offsetWidth-8))+'px';tip.style.top=Math.min(rect.bottom+7,innerHeight-tip.offsetHeight-8)+'px';
      this.buffTip=tip;
    }
    const node=event.target instanceof Element?event.target.closest<HTMLElement>('[data-trip-card]'):null;
    if(!node||node.contains(event.relatedTarget as Node|null))return;
    const card=this.activeRun()?.hand.find(c=>c.id===node.dataset.tripCard);
    if(card){this.showTargets(card);this.showHoverGuide(node,card);}
  }
  private pointerOut(event:PointerEvent):void{
    const buff=event.target instanceof Element?event.target.closest<HTMLElement>('[data-trip-buff-tip]'):null;
    if(buff&&!buff.contains(event.relatedTarget as Node|null))this.clearBuffTip();
    if(this.aim)return;
    const card=event.target instanceof Element?event.target.closest('[data-trip-card]'):null;
    if(card&&!card.contains(event.relatedTarget as Node|null))this.clearTargets();
  }
  private clearBuffTip():void{this.buffTip?.remove();this.buffTip=null;}
  private clearTargets():void{
    this.mounted?.querySelectorAll('[data-target-state]').forEach(node=>node.removeAttribute('data-target-state'));
    this.hoverGuide?.remove();this.hoverGuide=null;
  }
  private showHoverGuide(source:HTMLElement,card:FieldTripCard):void{
    const root=this.mounted,id=card.targetId;
    if(!root||!id||id===card.id||id===card.ownerId)return;
    const target=selection(root,'tripActor',id)??selection(root,'tripCard',id);
    if(!target)return;
    const guide=createGuide(root.ownerDocument,true);drawGuide(guide,frame(source),frame(target),true);this.hoverGuide=guide;
  }
  private showTargets(card:FieldTripCard,hit?:string):void{
    const root=this.mounted;if(!root)return;
    this.clearTargets();
    for(const id of card.targets){
      const node=selection(root,'tripActor',id)??selection(root,'tripCard',id);
      node?.setAttribute('data-target-state',id===hit?'hit':id===card.targetId?'current':'legal');
    }
  }
  private pointerDown(event:PointerEvent):void{
    if(this.busy||event.button!==0||this.aim||this.swapCard)return;
    const node=event.target instanceof Element?event.target.closest<HTMLElement>('[data-trip-card]'):null;
    const run=this.activeRun(),card=run?.hand.find(c=>c.id===node?.dataset.tripCard);
    if(!node||!run||!card||run.phase!=='ready'||(!card.retarget&&!card.replacements.length))return;
    this.aim={pointerId:event.pointerId,x:event.clientX,y:event.clientY,origin:node,card,runId:run.runId,revision:run.revision};
    try{node.setPointerCapture(event.pointerId);}catch{}
  }
  private pointerMove(event:PointerEvent):void{
    const drag=this.aim,root=this.mounted;
    if(!drag||!root||drag.pointerId!==event.pointerId)return;
    if(!drag.ghost&&Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<6)return;
    if(!drag.ghost){
      if(this.selectedCard!==drag.card.id)this.collapse();
      const ghost=root.ownerDocument.createElement('div');ghost.className='trip-ghost';
      ghost.setAttribute('aria-hidden','true');
      const tilt=root.ownerDocument.defaultView?.getComputedStyle(drag.origin).getPropertyValue('--trip-tilt');
      if(tilt?.trim())ghost.style.setProperty('--trip-tilt',tilt);
      cloneTripCardFace(drag.origin,ghost);
      root.ownerDocument.body.append(ghost);drag.ghost=ghost;drag.ghostSide=drag.x<innerWidth/2?1:-1;
      drag.origin.style.opacity='.8';
      drag.guide=createGuide(root.ownerDocument);
    }
    event.preventDefault();
    const clamp=(v:number,size:number,limit:number)=>Math.min(Math.max(8,v),Math.max(8,limit-size-8));
    const w=drag.ghost.offsetWidth||98,h=drag.ghost.offsetHeight||120;
    drag.ghost.style.left=clamp(drag.ghostSide===1?event.clientX+13:event.clientX-13-w,w,innerWidth)+'px';
    drag.ghost.style.top=clamp(event.clientY-h/2,h,innerHeight)+'px';
    const underneath=root.ownerDocument.elementFromPoint(event.clientX,event.clientY);
    const target=underneath?.closest<HTMLElement>('[data-trip-actor],[data-trip-card]');
    const id=target?.dataset.tripCard??target?.dataset.tripActor;
    drag.destination=id&&drag.card.retarget&&drag.card.targets.includes(id)?id:undefined;
    drag.swap=!!underneath?.closest('[data-trip-click]')&&drag.card.replacements.length>0;
    this.showTargets(drag.card,drag.destination);
    child(root,'[data-trip-click]')?.setAttribute('data-swap-hit',String(drag.swap));
    const hit=drag.swap?child(root,'[data-trip-click]'):drag.destination?selection(root,'tripActor',drag.destination)??selection(root,'tripCard',drag.destination):null;
    drag.ghost.classList.toggle('trip-ghost-locked',!!hit);
    const hidden=drag.destination===drag.card.ownerId||drag.destination===drag.card.id;
    drag.guide!.style.display=hidden?'none':'';
    if(!hidden)drawGuide(drag.guide!,frame(drag.origin),frame(hit??drag.ghost),!!hit);
  }
  private pointerUp(event:PointerEvent):void{
    const drag=this.aim;if(!drag||event.pointerId!==drag.pointerId)return;
    const moved=!!drag.ghost;const id=drag.destination,swap=drag.swap;
    this.cancelAim();
    if(!moved)return;
    event.preventDefault();this.suppressClickUntil=performance.now()+250;
    const current=this.activeRun();
    if(!current||current.runId!==drag.runId||current.revision!==drag.revision)return;
    const card=current.hand.find(c=>c.id===drag.card.id);
    if(!card)return;
    if(swap&&card.replacements.length){this.collapse();this.openSwap(current,card);return;}
    if(id&&card.retarget&&card.targets.includes(id))this.commitAim(current,card,id);
  }
  private commitAim(run:FieldTripRun,card:FieldTripCard,id:string):void{
    if(id===card.targetId){this.collapse();this.feedback(id);return;}
    const result=this.port.commands.aimFieldTrip(run.runId,run.revision,card.id,id);
    if(result.status==='committed'){this.collapse();this.present(result.result);this.feedback(id);}
    else this.port.notify('未能调整目标，原行动保留。');
  }
  private cancelAim():void{
    const drag=this.aim;this.aim=null;if(!drag)return;
    try{if(drag.origin.hasPointerCapture(drag.pointerId))drag.origin.releasePointerCapture(drag.pointerId);}catch{}
    drag.ghost?.remove();drag.guide?.remove();drag.origin.style.removeProperty('opacity');
    child(this.mounted??this.port.root,'[data-trip-click]')?.removeAttribute('data-swap-hit');
    this.clearTargets();
  }
  private feedback(id:string):void{
    const root=this.mounted;if(!root)return;
    const target=selection(root,'tripActor',id)??selection(root,'tripCard',id);
    if(!target)return;
    const surface=visualTarget(target);
    surface.classList.add('trip-feedback');
    surface.addEventListener('animationend',()=>surface.classList.remove('trip-feedback'),{once:true});
  }
  private openSwap(run:FieldTripRun,card:FieldTripCard):void{
    const panel=this.mounted&&child(this.mounted,'[data-trip-swap]');if(!panel)return;
    const ctx=this.port.context(),e=ctx.escapeHtml;
    this.swapCard={runId:run.runId,revision:run.revision,cardId:card.id};
    const items=child(this.mounted!,'[data-trip-items]');if(items)items.hidden=true;
    child(this.mounted!,'[data-trip-controls] [data-trip-items-toggle]')?.setAttribute('aria-expanded','false');
    const definitions=ctx.game.registry.maps.get(run.mapId)?.fieldTrip?.cards??[];
    panel.innerHTML=`<header>选择普通牌 <button type="button" data-trip-swap-cancel aria-label="关闭">×</button></header><p>当前行动：${e(card.name)} · 换牌不会消耗${tripWord(run.skin,'技力')}</p><div class="trip-swap-list">${card.replacements.map(choice=>{
      const appearance=tripRunCardAppearance(ctx,run,card.ownerId,choice.actionId);
      return `<button type="button" data-trip-swap-choice="${e(choice.actionId)}" title="${e(choice.description)}">${renderTripCardFace(ctx,{...choice,kind:'normal',effect:definitions.find(def=>def.id===choice.actionId)?.effect},appearance.target,'',run.skin,{...appearance,detail:`<small class="trip-card-choice-note">${choice.waste?'可能无收益':'可使用'}</small>`})}</button>`;
    }).join('')}</div>`;
    panel.hidden=false;
    child(this.mounted!,'[data-trip-click]')?.setAttribute('disabled','');
  }
  private openRoutePicker(run:FieldTripRun,choices:ReturnType<typeof fieldTripExits>):void{
    const root=this.mounted,panel=root&&child(root,'[data-trip-swap]');if(!root||!panel)return;
    const e=this.port.context().escapeHtml;
    this.exitRevision=run.revision;
    const items=child(root,'[data-trip-items]');if(items)items.hidden=true;
    child(root,'[data-trip-items-toggle]')?.setAttribute('aria-expanded','false');
    panel.innerHTML=`<header>选择下一步<button type="button" data-trip-swap-cancel aria-label="暂不选择">×</button></header>
      <p>${e(run.sceneName)}已结束。选择一条路线，调查队就会出发。</p>
      <div class="trip-route-choices">${choices.map(({scene,location,note})=>`<button type="button" class="trip-exit-card" data-trip-exit="${e(scene.id)}">
      <small>${e(location.name)}</small><strong>${e(scene.name)}</strong><span>${e(note)}</span><b>前往 ›</b></button>`).join('')}</div>`;
    panel.hidden=false;child(root,'[data-trip-click]')?.setAttribute('disabled','');
  }
  private closeSwap():void{
    const panel=this.mounted&&child(this.mounted,'[data-trip-swap]');
    if(panel){panel.hidden=true;panel.replaceChildren();}
    this.swapCard=null;this.exitRevision=null;
    child(this.mounted??this.port.root,'[data-trip-click]')?.removeAttribute('disabled');
  }
  private updateMotionLabel():void{
    const toggle=this.mounted&&child(this.mounted,'[data-trip-motion-toggle]');
    if(toggle){toggle.setAttribute('aria-pressed',String(this.motion));const span=toggle.querySelector('span');if(span)span.textContent=this.motion?'播片 · 开':'播片 · 关';}
  }
  private advance(before:FieldTripRun,destination?:string):void{
    if(this.busy)return;
    this.busy=true;
    let result:ReturnType<Commands['advanceFieldTrip']>;
    try{result=this.port.commands.advanceFieldTrip(before.runId,before.revision,destination);}
    catch{this.port.notify('当前行动的结果暂不可核定，请检查调查进度。');return;}
    finally{this.busy=false;}
    if(result.status!=='committed'){this.port.notify('当前行动未完成，请检查最新状态。');this.refresh();return;}
    const after=result.result;
    if(before.phase!=='ready'||result.replayed||!after.lastRound?.steps.length){
      this.present(after);return;
    }
    this.play(before,after);
  }
  private play(before:FieldTripRun,after:FieldTripRun):void{
    const root=this.mounted;if(!root)return;
    const generation=++this.generation;
    const clips=new Set<Animation>(),ghosts=new Set<HTMLElement>();
    let timer:number|undefined;
    let displayed=structuredClone(before);
    this.busy=true;
    const cancelled=()=>this.generation!==generation||!root.isConnected||this.mounted!==root;
    const click=child(root,'[data-trip-click]');
    if(click){click.textContent='跳过演出';click.classList.add('trip-primary');}
    const reduced=root.ownerDocument.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cancel=()=>{if(timer!==undefined)clearTimeout(timer);clips.forEach(a=>a.cancel());ghosts.forEach(node=>node.remove());};
    this.playback={generation,final:after,cancel};
    if(reduced){this.finishPlayback();return;}
    const steps=after.lastRound!.steps;
    const perform=(index:number)=>{
      if(cancelled())return;
      if(index>=steps.length){this.finishPlayback();return;}
      const step=steps[index],origin=selection(root,'tripCard',step.cardId);
      const target=step.targetId?selection(root,'tripActor',step.targetId)??selection(root,'tripCard',step.targetId):null;
      const duration=reduced?0:this.motion?290:155;
      const rect=origin?.getBoundingClientRect(),dest=target?visualTarget(target).getBoundingClientRect():undefined;
      if(this.motion&&rect&&dest&&step.status==='executed'&&step.ownerId!==step.targetId&&step.cardId!==step.targetId&&duration>0){
        const ghost=root.ownerDocument.createElement('div');ghost.className='trip-ghost trip-flight';ghost.setAttribute('aria-hidden','true');cloneTripCardFace(origin!,ghost);
        ghost.style.left=rect.left+'px';ghost.style.top=rect.top+'px';
        root.ownerDocument.body.append(ghost);ghosts.add(ghost);
        const dx=dest.left+dest.width/2-rect.left-49,dy=dest.top+dest.height/2-rect.top-60;
        try{const anim=ghost.animate([{opacity:1},{offset:.64,transform:`translate(${dx*.72}px,${dy*.72-12}px) rotate(0deg) scale(.88)`,opacity:1},{transform:`translate(${dx}px,${dy}px) rotate(0deg) scale(.38)`,opacity:0}],{duration,easing:'ease-in-out',fill:'forwards'});clips.add(anim);void anim.finished.catch(()=>{});}catch{}
      }
      if(origin&&duration>0)try{const anim=origin.animate([{opacity:1},{opacity:0,transform:'translateY(-4px) scale(.76)'}],{duration:Math.min(duration,155),fill:'forwards'});clips.add(anim);void anim.finished.catch(()=>{});}catch{}
      timer=window.setTimeout(()=>{
        if(cancelled())return;
        ghosts.forEach(node=>node.remove());ghosts.clear();
        displayed.hand=displayed.hand.filter(card=>card.id!==step.cardId);
        for(const change of step.changes){
          const actor=displayed.actors.find(a=>a.id===change.id);if(actor)Object.assign(actor,change.after);
        }
        const row=after.flow.find(item=>item.id===step.flowId);if(row&&!displayed.flow.some(item=>item.id===row.id))displayed.flow.push(row);
        for(const find of step.finds??[]){const item=displayed.items.find(i=>i.id===find.id);if(item)item.count+=find.count;else displayed.items.push({...find});}
        // Present only observed values; next hand and unmentioned outcome remain unrevealed until final.
        this.present(displayed);
        const control=child(root,'[data-trip-click]');if(control)control.textContent='跳过演出';
        // Labels describe only the actual committed differences. No damage estimate
        // or target preview enters the result presentation.
        for(const change of step.changes){
          const actor=displayed.actors.find(a=>a.id===change.id),surface=selection(root,'tripActor',change.id);
          if(!actor||!surface)continue;
          this.feedback(change.id);
          const differences=[
            [actor.meter,change.after.hp-change.before.hp],
            [actor.energy,change.after.sCost-change.before.sCost],
            [tripWord(displayed.skin,'护盾'),change.after.shield-change.before.shield],
            [tripWord(displayed.skin,'弱点'),change.after.weakness-change.before.weakness],
          ] as const;
          const impact=root.ownerDocument.createElement('div');impact.className='trip-impact';impact.setAttribute('aria-hidden','true');
          for(const [label,delta] of differences){
            if(!delta)continue;
            const line=root.ownerDocument.createElement('span');line.textContent=label+' '+(delta>0?'+':'')+delta;
            line.dataset.tone=delta>0?'gain':'loss';impact.append(line);
          }
          if(change.after.retired&&!change.before.retired){
            const line=root.ownerDocument.createElement('strong');line.textContent='已结束行动';impact.append(line);
          }
          if(impact.childElementCount){visualTarget(surface).append(impact);ghosts.add(impact);}
        }
        if(step.finds?.length){
          const control=child(root,'[data-trip-items-toggle]');
          if(control){
            const label=root.ownerDocument.createElement('div');label.className='trip-found';label.setAttribute('aria-hidden','true');
            label.textContent=step.finds.map(item=>item.name+' +'+item.count).join('、');
            control.append(label);ghosts.add(label);
          }
        }
        timer=window.setTimeout(()=>{
          ghosts.forEach(node=>node.remove());ghosts.clear();
          perform(index+1);
        },this.motion?280:145);
      },duration);
    };
    perform(0);
  }
  private finishPlayback():void{
    const active=this.playback;if(!active)return;
    this.generation++;active.cancel();this.playback=null;this.busy=false;
    this.present(active.final);
  }
}
