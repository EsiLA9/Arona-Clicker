import type { FieldTripCard, FieldTripRun } from '../../arona-clicker/contracts/map/field-trip';
import type { GameCommands } from '../../arona-clicker/contracts/runtime/runtime';
import type { UIContext } from '../runtime/context';
import type { PanelState } from '../workspace/panel-state';
import { FlowScroll } from '../flow/flow-scroll';
import { renderFlowEntries } from '../flow/flow-render';
import { patchMapDOM } from '../workspace/map-dom-updates';
import { renderFieldTripEntry, renderFieldTripRun, renderTripCardFace, tripPartySelection, tripFlowEntries } from '../components/map/field-trip-page';
import type { WorkspaceRoute } from '../workspace/workspace-router';
type Commands=Pick<GameCommands,'startFieldTrip'|'aimFieldTrip'|'swapFieldTrip'|'advanceFieldTrip'|'abandonFieldTrip'>;
type Notice=(text:string)=>void;
const MOUNT='[data-field-trip-page],[data-field-trip-entry]';
const child=<T extends HTMLElement=HTMLElement>(root:ParentNode,selector:string)=>root.querySelector<T>(selector);
const selection=(root:ParentNode,key:'tripActor'|'tripCard',id:string)=>Array.from(root.querySelectorAll<HTMLElement>(key==='tripActor'?'[data-trip-actor]':'[data-trip-card]')).find(el=>el.dataset[key]===id)??null;
const sourceSlot=(card:HTMLElement|null)=>card?.closest<HTMLElement>('.trip-card-slot')??null;
function animationPreference(){
  try{return localStorage.getItem('acprogram.trip-motion.v1')!=='off';}catch{return true;}
}
interface TripPagePort {
  root:HTMLElement;context():UIContext;state():PanelState;commands:Commands;
  route():WorkspaceRoute;entryAvailable(id:string):boolean;
  replaceRoute(route:WorkspaceRoute):boolean;permitRoute(route:WorkspaceRoute):boolean;
  back(runId:string):boolean;entry(runId:string,mapId:string):boolean;render():void;
  beforeRemove(range:HTMLElement):void;notify:Notice;confirmAbandon(action:()=>void):void;
}
interface AimDrag {
  pointerId:number;x:number;y:number;origin:HTMLElement;card:FieldTripCard;revision:number;runId:string;
  ghost?:HTMLElement;guide?:SVGSVGElement;destination?:string;swap?:boolean;
}
interface Playback { generation:number; final:FieldTripRun; cancel:()=>void; }

export class FieldTripInteraction {
  private mounted:HTMLElement|null=null;
  private life:AbortController|null=null;
  private readonly scroll=new FlowScroll();
  private selectedCard:string|null=null;
  private hoverGuide:SVGSVGElement|null=null;
  private aim:AimDrag|null=null;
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
    this.release();
    if(!next)return;
    this.mounted=next;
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
    next.addEventListener('scroll',()=>this.repositionExpanded(),{...options,capture:true});
    next.ownerDocument.defaultView?.addEventListener('resize',()=>this.repositionExpanded(),options);
    next.ownerDocument.defaultView?.addEventListener('blur',()=>this.cancelAim(),options);
    this.updateMotionLabel();
    const feed=child(next,'[data-trip-flow]');
    if(feed)this.scroll.restore(feed,{mode:'anchor',streamKey:next.dataset.tripRunId,initialFollow:true});
  }

  release():void{
    const old=this.mounted;
    if(old){
      const feed=child(old,'[data-trip-flow]');
      if(feed){this.scroll.capture(feed,old.dataset.tripRunId);this.scroll.release(feed);}
    }
    this.generation++;
    this.playback?.cancel();this.playback=null;this.busy=false;
    this.cancelAim();this.clearTargets();
    this.selectedCard=null;this.swapCard=null;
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
      this.patch(root,renderFieldTripEntry(ctx,this.port.state(),mapId),['[data-trip-seat-list]','[data-trip-selected-list]','[data-trip-selected-count]','[data-trip-entry-controls]']);
      return true;
    }
    const run=ctx.game.mapRun.getFieldTrip(root.dataset.tripRunId);
    if(!run)return false;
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
    this.cancelAim();
    const ctx=this.port.context();
    const feed=child(root,'[data-trip-flow]')!;
    const oldKeys=Array.from(feed.querySelectorAll<HTMLElement>('[data-flow-entry-key]')).map(row=>row.dataset.flowEntryKey);
    const changedFlow=run.flow.length!==oldKeys.length||run.flow.at(-1)?.id!==oldKeys.at(-1);
    const scrollPositions=['[data-trip-party]','[data-trip-opponents]'].map(selector=>({node:child(root,selector),top:child(root,selector)?.scrollTop??0}));
    if(changedFlow)this.scroll.capture(feed,run.runId);
    const selectors=['[data-next-hud-title]','[data-trip-objective]','[data-trip-party]','[data-trip-opponents]','[data-trip-item-list]','[data-trip-controls]'];
    this.patch(root,renderFieldTripRun(ctx,run),selectors);
    if(changedFlow){
      const entries=tripFlowEntries(run);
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
    if(this.selectedCard&&!run.hand.some(card=>card.id===this.selectedCard))this.selectedCard=null;
    if(this.selectedCard)this.expand(this.selectedCard);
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
    const target=(event.target instanceof Element?event.target:null)?.closest<HTMLElement>('button');
    if(!root||!target||!root.contains(target)){
      if(!this.aim&&!this.busy)this.collapse();
      return;
    }
    if(performance.now()<this.suppressClickUntil){event.preventDefault();event.stopPropagation();return;}
    if(target instanceof HTMLButtonElement&&target.disabled)return;
    const route=this.port.route();
    if(route.kind==='map-entry'){
      if(!target.matches('[data-trip-select],[data-trip-start],[data-trip-resume]'))return;
      const {mapId}=route;
      const state=this.port.state(),ctx=this.port.context();
      if(target.hasAttribute('data-trip-select')){
        const party=ctx.game.mapRun.getFieldTripParty(),id=target.dataset.tripSelect!;
        if(!party.some(row=>row.characterId===id))return;
        const ids=tripPartySelection(state,mapId,party);
        const next=ids.includes(id)?ids.filter(member=>member!==id):ids.length<3?[...ids,id]:ids;
        state.fieldTripPartySelection={mapId,characterIds:next};this.refresh();
        return;
      }
      if(state.mapEntrySubmitting||!this.port.entryAvailable(mapId)||ctx.game.story.isBlockingInteraction()||state.sendGate||state.storyGate||state.openingBanner){
        this.port.notify('请先完成当前对话，并确认设施可用。');return;
      }
      state.mapEntrySubmitting=true;
      try{
        if(target.hasAttribute('data-trip-resume')){
          const run=ctx.game.mapRun.getFieldTrip();
          if(!run||run.mapId!==mapId||run.status!=='inProgress')return;
          if(this.port.replaceRoute({kind:'map',runId:run.runId}))this.port.render();
          return;
        }
        const binding=state.mapEntrySource;
        if(!binding||binding.mapId!==mapId)return;
        const ids=tripPartySelection(state,mapId,ctx.game.mapRun.getFieldTripParty());
        if(!ids.length||ids.length>3)return;
        if(!this.port.permitRoute({kind:'map',runId:''}))return;
        const result=this.port.commands.startFieldTrip(binding.spotId,binding.functionalityId,ids);
        if(result.status!=='committed'){this.port.notify('未能出发，请检查队伍或设施。');return;}
        if(this.port.replaceRoute({kind:'map',runId:result.result.runId}))this.port.render();
      }finally{state.mapEntrySubmitting=false;}
      return;
    }
    const run=this.activeRun();
    if(!run)return;
    if(target.matches('[data-trip-motion-toggle]')){this.motion=!this.motion;try{localStorage.setItem('acprogram.trip-motion.v1',this.motion?'on':'off');}catch{}this.updateMotionLabel();return;}
    if(target.matches('[data-trip-return]')){this.finishPlayback();if(run.status==='inProgress'){this.port.entry(run.runId,run.mapId)&&this.port.render();}else this.port.back(run.runId)&&this.port.render();return;}
    if(this.busy){if(target.matches('[data-trip-click]'))this.finishPlayback();return;}
    if(target.matches('[data-trip-abandon]')){
      this.port.confirmAbandon(()=>{
        const latest=this.activeRun();if(!latest||latest.runId!==run.runId)return;
        const result=this.port.commands.abandonFieldTrip(run.runId);
        if(result.status==='committed'){this.port.back(run.runId)&&this.port.render();}
        else this.port.notify('未能撤离，本次调查已保留。');
      });
      return;
    }
    if(target.matches('[data-trip-items-toggle]')){
      const panel=child(root,'[data-trip-items]')!;
      panel.hidden=!panel.hidden;child(root,'[data-trip-controls] [data-trip-items-toggle]')?.setAttribute('aria-expanded',String(!panel.hidden));return;
    }
    if(target.hasAttribute('data-trip-swap-cancel')){this.closeSwap();return;}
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
      if(run.phase==='won'||run.phase==='lost'){this.port.back(run.runId)&&this.port.render();return;}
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
    const rect=slot.getBoundingClientRect(),right=!!slot.closest('.trip-actor--opponent');
    const x=Math.min(innerWidth-230,Math.max(8,right?rect.right-218:rect.left));
    // Positioning in the viewport allows detail to escape scroll clipping without a second card DOM.
    const y=Math.max(8,Math.min(rect.top,innerHeight-12-card.offsetHeight));
    card.style.left=x+'px';card.style.top=y+'px';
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
    const node=event.target instanceof Element?event.target.closest<HTMLElement>('[data-trip-card]'):null;
    if(!node||node.contains(event.relatedTarget as Node|null))return;
    const card=this.activeRun()?.hand.find(c=>c.id===node.dataset.tripCard);
    if(card){this.showTargets(card);this.showHoverGuide(node,card);}
  }
  private pointerOut(event:PointerEvent):void{
    if(this.aim)return;
    const card=event.target instanceof Element?event.target.closest('[data-trip-card]'):null;
    if(card&&!card.contains(event.relatedTarget as Node|null))this.clearTargets();
  }
  private clearTargets():void{
    this.mounted?.querySelectorAll('[data-target-state]').forEach(node=>node.removeAttribute('data-target-state'));
    this.hoverGuide?.remove();this.hoverGuide=null;
  }
  private showHoverGuide(source:HTMLElement,card:FieldTripCard):void{
    const root=this.mounted,id=card.targetId;
    if(!root||!id||id===card.id||id===card.ownerId)return;
    const target=selection(root,'tripActor',id)??selection(root,'tripCard',id);
    if(!target)return;
    const a=source.getBoundingClientRect(),b=target.getBoundingClientRect();
    const x=a.left+a.width/2,y=a.top+a.height/2,u=b.left+b.width/2,v=b.top+b.height/2;
    const guide=root.ownerDocument.createElementNS('http://www.w3.org/2000/svg','svg');
    guide.setAttribute('class','trip-guide trip-guide-hover');
    guide.innerHTML='<path class="back"/><path class="front"/>';
    guide.querySelectorAll('path').forEach(node=>node.setAttribute('d',`M${x} ${y} Q${(x+u)/2} ${(y+v)/2-25} ${u} ${v}`));
    root.ownerDocument.body.append(guide);this.hoverGuide=guide;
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
      this.expand(drag.card.id);
      const ghost=root.ownerDocument.createElement('div');ghost.className='trip-ghost';
      ghost.innerHTML=drag.origin.querySelector('.trip-card-face')?.outerHTML??'';
      root.ownerDocument.body.append(ghost);drag.ghost=ghost;
      drag.origin.style.opacity='.8';
      const guide=root.ownerDocument.createElementNS('http://www.w3.org/2000/svg','svg');
      guide.setAttribute('class','trip-guide');guide.innerHTML='<path class="back"/><path class="front"/>';root.ownerDocument.body.append(guide);drag.guide=guide;
    }
    event.preventDefault();
    drag.ghost.style.left=event.clientX-46+'px';drag.ghost.style.top=event.clientY-61+'px';
    const underneath=root.ownerDocument.elementFromPoint(event.clientX,event.clientY);
    const target=underneath?.closest<HTMLElement>('[data-trip-actor],[data-trip-card]');
    const id=target?.dataset.tripCard??target?.dataset.tripActor;
    drag.destination=id&&drag.card.retarget&&drag.card.targets.includes(id)?id:undefined;
    drag.swap=!!underneath?.closest('[data-trip-click]')&&drag.card.replacements.length>0;
    this.showTargets(drag.card,drag.destination);
    child(root,'[data-trip-click]')?.setAttribute('data-swap-hit',String(drag.swap));
    const source=drag.origin.getBoundingClientRect(),sx=source.left+source.width/2,sy=source.top+source.height/2;
    const hit=drag.destination?selection(root,'tripActor',drag.destination)??selection(root,'tripCard',drag.destination):null;
    const rect=hit?.getBoundingClientRect(),ex=rect?rect.left+rect.width/2:event.clientX,ey=rect?rect.top+rect.height/2:event.clientY;
    const hidden=drag.destination===drag.card.ownerId||drag.destination===drag.card.id;
    drag.guide!.style.display=hidden?'none':'';
    const path=`M${sx} ${sy} Q${(sx+ex)/2} ${(sy+ey)/2-25} ${ex} ${ey}`;
    drag.guide!.querySelectorAll('path').forEach(node=>node.setAttribute('d',path));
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
    if(swap&&card.replacements.length){this.openSwap(current,card);return;}
    if(id&&card.retarget&&card.targets.includes(id)){
      if(id===card.targetId){this.collapse();this.feedback(id);return;}
      const result=this.port.commands.aimFieldTrip(current.runId,current.revision,card.id,id);
      if(result.status==='committed'){this.collapse();this.present(result.result);this.feedback(id);}
      else this.port.notify('未能调整目标，原行动保留。');
    }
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
    target.classList.add('trip-feedback');
    target.addEventListener('animationend',()=>target.classList.remove('trip-feedback'),{once:true});
  }
  private openSwap(run:FieldTripRun,card:FieldTripCard):void{
    const panel=this.mounted&&child(this.mounted,'[data-trip-swap]');if(!panel)return;
    const ctx=this.port.context(),e=ctx.escapeHtml;
    this.swapCard={runId:run.runId,revision:run.revision,cardId:card.id};
    panel.innerHTML=`<header>选择普通牌 <button type="button" data-trip-swap-cancel>×</button></header><p>当前行动：${e(card.name)} · 换牌不会消耗技力</p><div class="trip-swap-list">${card.replacements.map(choice=>`<button type="button" data-trip-swap-choice="${e(choice.actionId)}" title="${e(choice.description)}">${renderTripCardFace(ctx,{...choice,kind:'normal',level:card.level},choice.waste?'可能无收益':'可使用')}</button>`).join('')}</div>`;
    panel.hidden=false;
    child(this.mounted!,'[data-trip-click]')?.setAttribute('disabled','');
  }
  private closeSwap():void{
    const panel=this.mounted&&child(this.mounted,'[data-trip-swap]');
    if(panel){panel.hidden=true;panel.replaceChildren();}
    this.swapCard=null;
    child(this.mounted??this.port.root,'[data-trip-click]')?.removeAttribute('disabled');
  }
  private updateMotionLabel():void{
    const toggle=this.mounted&&child(this.mounted,'[data-trip-motion-toggle]');
    if(toggle){toggle.setAttribute('aria-pressed',String(this.motion));const span=toggle.querySelector('span');if(span)span.textContent=this.motion?'播片 · 开':'播片 · 关';}
  }
  private advance(before:FieldTripRun):void{
    if(this.busy)return;
    this.busy=true;
    let result:ReturnType<Commands['advanceFieldTrip']>;
    try{result=this.port.commands.advanceFieldTrip(before.runId,before.revision);}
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
      const duration=reduced?0:this.motion?220:100;
      const rect=origin?.getBoundingClientRect(),dest=target?.getBoundingClientRect();
      if(this.motion&&rect&&dest&&step.status==='executed'&&step.ownerId!==step.targetId&&duration>0){
        const ghost=root.ownerDocument.createElement('div');ghost.className='trip-ghost';ghost.innerHTML=origin!.querySelector('.trip-card-face')?.outerHTML??'';
        ghost.style.left=rect.left+'px';ghost.style.top=rect.top+'px';
        root.ownerDocument.body.append(ghost);ghosts.add(ghost);
        try{const anim=ghost.animate([{opacity:1},{transform:`translate(${dest.left+dest.width/2-rect.left-46}px,${dest.top+dest.height/2-rect.top-61}px) scale(.62)`,opacity:0}],{duration,easing:'ease-in',fill:'forwards'});clips.add(anim);}catch{}
      }
      if(origin&&duration>0)try{const anim=origin.animate([{opacity:1},{opacity:0}],{duration:Math.min(duration,130),fill:'forwards'});clips.add(anim);}catch{}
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
        for(const change of step.changes)this.feedback(change.id);
        perform(index+1);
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
