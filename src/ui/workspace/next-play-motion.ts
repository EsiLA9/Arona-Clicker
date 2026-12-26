type MotionPoint={x:number;y:number};
type Bounds={left:number;top:number;right:number;bottom:number;width:number;height:number};
type Piece={element:HTMLElement;key:string;rect:Bounds;fingerprint:string;name:string};
type Hit={rect:Bounds;signature:string};
type NameWrite={value:string;priority:string;assigned:string};
type WaveRun={
  token:string;origin:MotionPoint;geometry:ReturnType<typeof nextRippleGeometry>;update:()=>void;valid:()=>boolean;
  executed:boolean;cancelled:boolean;error?:unknown;transition?:ViewTransition;style:HTMLStyleElement;
  names:Map<HTMLElement,NameWrite>;old:Map<string,Piece>;next:Map<string,Piece>;hits:Map<HTMLElement,Hit>;
  revealAt:Map<HTMLElement,number>;readyAt?:number;serial:number;release:()=>void;
};
const LEAD=85,WAVE=380,OUT=115,ENTRY=145,MAX_PIECES=64;
let transitionSerial=0;
const pieceSelector='[data-next-motion-piece]';
const actionSelector='button,a[href],input,textarea,select,[role="button"],[role="tab"]';
const track=(r:DOMRect):Bounds=>({left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height});
const clamp=(n:number,max:number)=>Math.max(0,Math.min(n,max));
const farthest=(r:Bounds,x:number,y:number)=>Math.max(Math.hypot(r.left-x,r.top-y),Math.hypot(r.right-x,r.top-y),Math.hypot(r.left-x,r.bottom-y),Math.hypot(r.right-x,r.bottom-y));
/** Programmatic navigation has no pointer: reveal from the center of the same screen. */
export function defaultRippleOrigin(root:HTMLElement):MotionPoint{
  const rect=root.getBoundingClientRect(),view=root.ownerDocument.defaultView;
  return rect.width>=2&&rect.height>=2?{x:rect.left+rect.width/2,y:rect.top+rect.height/2}:{x:(view?.innerWidth??0)/2,y:(view?.innerHeight??0)/2};
}
export function nextRippleGeometry(origin:MotionPoint,rect:Bounds):{x:number;y:number;radius:number}{
  const x=clamp(origin.x-rect.left,rect.width),y=clamp(origin.y-rect.top,rect.height);
  return {x,y,radius:Math.ceil(farthest({left:0,top:0,right:rect.width,bottom:rect.height,width:rect.width,height:rect.height},x,y))+2};
}
function sameRect(a:Bounds,b:Bounds):boolean {
  return (['left','top','width','height'] as const).every(k=>Math.abs(a[k]-b[k])<1);
}
function inside(a:Bounds,b:Bounds):boolean {
  return a.width>=2&&a.height>=2&&a.left>=b.left-.5&&a.top>=b.top-.5&&a.right<=b.right+.5&&a.bottom<=b.bottom+.5;
}
const isClipping=(value:string)=>value!=='visible'&&value!=='';
type Ancestor={rect:Bounds;style:CSSStyleDeclaration;clip:boolean};
function ancestorOf(node:HTMLElement,view:Window,cache:Map<HTMLElement,Ancestor>):Ancestor{
  let value=cache.get(node);if(value)return value;
  const style=view.getComputedStyle(node),rect=track(node.getBoundingClientRect());
  const clipping=node.hasAttribute('data-next-motion-clip')||isClipping(style.overflowX)||isClipping(style.overflowY);
  const width=node.clientWidth,height=node.clientHeight;
  const bounds=clipping&&width>0&&height>0?{
    left:rect.left+node.clientLeft,top:rect.top+node.clientTop,
    right:rect.left+node.clientLeft+width,bottom:rect.top+node.clientTop+height,width,height
  }:rect;
  value={rect:bounds,style,clip:clipping};cache.set(node,value);return value;
}
/** Reject a piece whose corner is clipped by an ancestor's rounded edge. */
function roundedInside(rect:Bounds,outer:Bounds,style:CSSStyleDeclaration):boolean{
  const corners=[
    [rect.left,rect.top,outer.left,outer.top,style.borderTopLeftRadius,1,1],
    [rect.right,rect.top,outer.right,outer.top,style.borderTopRightRadius,-1,1],
    [rect.left,rect.bottom,outer.left,outer.bottom,style.borderBottomLeftRadius,1,-1],
    [rect.right,rect.bottom,outer.right,outer.bottom,style.borderBottomRightRadius,-1,-1]
  ] as const;
  const length=(raw:string,size:number)=>raw.endsWith('%')?Number.parseFloat(raw)*size/100:Number.parseFloat(raw);
  for(const [x,y,bx,by,raw,sx,sy] of corners){
    const [a,b]=raw.split(/\s+/),rx=Math.min(outer.width/2,length(a,outer.width)||0),ry=Math.min(outer.height/2,length(b??a,outer.height)||0);
    if(rx<=0||ry<=0)continue;
    const dx=(x-bx)*sx,dy=(y-by)*sy;
    if(dx<rx&&dy<ry&&Math.pow((rx-dx)/rx,2)+Math.pow((ry-dy)/ry,2)>1.02)return false;
  }
  return true;
}
function visibleRect(node:HTMLElement,root:HTMLElement,frame:Bounds,view:Window,cache:Map<HTMLElement,Ancestor>):Bounds|undefined{
  const rect=track(node.getBoundingClientRect());if(!inside(rect,frame))return;
  for(let parent:HTMLElement|null=node;parent;parent=parent.parentElement){
    const a=ancestorOf(parent,view,cache);
    if(a.style.display==='none'||a.style.visibility==='hidden'||a.style.visibility==='collapse'||a.style.opacity==='0'||parent.hidden)return;
    if(parent!==node&&a.clip&&(!inside(rect,a.rect)||!roundedInside(rect,a.rect,a.style)))return;
    if(parent===root)break;
  }
  return rect;
}
function pieceKey(node:HTMLElement):string|undefined{
  const marker=node.dataset.nextMotionPiece;
  const stream=node.closest<HTMLElement>('[data-flow-stream-key]');
  const replay=node.closest<HTMLElement>('[data-story-replay-id]')?.dataset.storyReplayId??'';
  const region=node.closest<HTMLElement>('[data-next-motion-clip]')?.dataset.nextMotionClip??'root';
  const key=marker||node.dataset.flowEntryKey||node.dataset.uiKey;
  if(!key||(!marker&&node.dataset.flowEntryKey&&!stream?.dataset.flowStreamKey))return;
  return JSON.stringify([region,stream?.dataset.flowStreamKey??'',replay,key]);
}
function fingerprint(node:HTMLElement,style:CSSStyleDeclaration):string {
  // Never use an author ID as a CSS name. Compare actual retained content and
  // presentation only to decide whether old/new really deserve one name.
  const attrs=[...node.attributes].filter(a=>a.name!=='style').map(a=>[a.name,a.value]);
  const inline=Array.from(node.style).filter(k=>k!=='view-transition-name').map(k=>[k,node.style.getPropertyValue(k)]);
  return JSON.stringify([attrs,inline,node.innerHTML,style.color,style.backgroundColor,style.backgroundImage,style.borderColor,style.boxShadow,
    style.getPropertyValue('--game-primary'),style.getPropertyValue('--game-paper'),style.getPropertyValue('--game-surface')]);
}
function candidates(root:HTMLElement,frame:Bounds):Omit<Piece,'name'>[]{
  const view=root.ownerDocument.defaultView!;const cache=new Map<HTMLElement,Ancestor>();
  const declared:{element:HTMLElement;key:string}[]=[],counts=new Map<string,number>();
  for(const element of root.querySelectorAll<HTMLElement>(pieceSelector)){
    const key=pieceKey(element);if(!key)continue;
    counts.set(key,(counts.get(key)??0)+1);declared.push({element,key});
  }
  const selected:Omit<Piece,'name'>[]=[];
  for(const {element,key} of declared){
    if(selected.length>=MAX_PIECES)break;
    if(counts.get(key)!==1||selected.some(piece=>piece.element.contains(element)))continue;
    const rect=visibleRect(element,root,frame,view,cache);if(!rect||rect.width>frame.width*.8||rect.height>frame.height*.5||rect.width*rect.height>frame.width*frame.height*.22)continue;
    const style=ancestorOf(element,view,cache).style,already=style.getPropertyValue('view-transition-name');
    if(already&&already!=='none')continue;
    selected.push({element,key,rect,fingerprint:element.hasAttribute('data-next-motion-retain')?'':fingerprint(element,style)});
  }
  return selected;
}
function actionOf(target:EventTarget|null):HTMLElement|undefined{
  return target instanceof Element?target.closest<HTMLElement>(actionSelector)??undefined:undefined;
}
function actionSignature(element:HTMLElement):string{
  return JSON.stringify([element.tagName,Array.from(element.attributes).filter(a=>a.name.startsWith('data-')||['type','href','disabled','aria-disabled','name'].includes(a.name)).map(a=>[a.name,a.value]),element.textContent?.trim()]);
}
const actionable=(element:HTMLElement)=>!element.matches(':disabled,[aria-disabled="true"]');
function hits(root:HTMLElement,frame:Bounds):Map<HTMLElement,Hit>{
  const view=root.ownerDocument.defaultView!,cache=new Map<HTMLElement,Ancestor>(),out=new Map<HTMLElement,Hit>();
  for(const element of root.querySelectorAll<HTMLElement>(actionSelector)){
    if(!actionable(element))continue;
    const rect=visibleRect(element,root,frame,view,cache);if(!rect)continue;
    const hit=root.ownerDocument.elementFromPoint?.(rect.left+rect.width/2,rect.top+rect.height/2);
    if(hit&&!element.contains(hit))continue;
    out.set(element,{rect,signature:actionSignature(element)});
  }
  return out;
}
function documentTransition(doc:Document):ViewTransition|null|undefined{
  return (doc as Document&{activeViewTransition?:ViewTransition|null}).activeViewTransition;
}
const viewport=(view:Window):Bounds=>({left:0,top:0,right:view.innerWidth,bottom:view.innerHeight,width:view.innerWidth,height:view.innerHeight});
function restoreNames(run:WaveRun):void{
  for(const [node,prior] of run.names){
    if(node.style.getPropertyValue('view-transition-name')!==prior.assigned)continue;
    if(prior.value)node.style.setProperty('view-transition-name',prior.value,prior.priority);
    else node.style.removeProperty('view-transition-name');
  }
  run.names.clear();
}
function namePiece(run:WaveRun,part:Omit<Piece,'name'>,name?:string):Piece{
  name??='next-play-'+run.token+'-'+(++run.serial);
  const {element}=part;
  run.names.set(element,{value:element.style.getPropertyValue('view-transition-name'),priority:element.style.getPropertyPriority('view-transition-name'),assigned:name});
  element.style.setProperty('view-transition-name',name,'important');
  return {...part,name};
}
/** The sole native same-document Play transition owner. Real commands remain
 * synchronous outside this class. Only a caller's validated visual projection
 * can be deferred to the browser update callback, and it runs at most once. */
export class NextPlayMotion {
  private wave?:WaveRun;
  private local?:{animation:Animation;release:()=>void};
  private disposed=false;
  private executing=false;
  private inputGuard?:()=>void;
  private ownedTransitions=new WeakSet<ViewTransition>();
  constructor(private readonly root:HTMLElement){}
  get pending():boolean {return !!this.wave&&!this.wave.executed&&!this.wave.cancelled;}
  get updating():boolean {return this.executing;}
  private enabled():boolean {
    const doc=this.root.ownerDocument,view=doc.defaultView;
    return !this.disposed&&this.root.isConnected&&!!view&&!doc.hidden&&!view.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }
  runWave(origin:MotionPoint|undefined,update:()=>void,valid:()=>boolean=()=>true):boolean{
    if(this.executing)return false;
    this.cancel();
    const doc=this.root.ownerDocument,view=doc.defaultView;
    if(!origin||!Number.isFinite(origin.x)||!Number.isFinite(origin.y)||!this.enabled()||!view||
      typeof doc.startViewTransition!=='function'||doc.documentElement.hasAttribute('data-next-play-transition')||
      doc.querySelector('[role="dialog"][aria-modal="true"],dialog[open]'))return false;
    const foreign=documentTransition(doc);
    if(foreign&&!this.ownedTransitions.has(foreign))return false;
    const frame=viewport(view),rect=track(this.root.getBoundingClientRect());
    if(frame.width<2||frame.height<2||!sameRect(frame,rect))return false;
    const token='p'+(++transitionSerial),style=doc.createElement('style');
    style.dataset.nextPlayTransitionStyle=token;
    const run:WaveRun={token,origin:{...origin},geometry:nextRippleGeometry(origin,frame),update,valid,executed:false,cancelled:false,
      style,names:new Map(),old:new Map(),next:new Map(),hits:new Map(),revealAt:new Map(),serial:0,release:()=>{}};
    this.wave=run;
    try{
      const old=candidates(this.root,frame);run.hits=hits(this.root,frame);
      for(const part of old)run.old.set(part.key,namePiece(run,part));
      doc.head.append(style);doc.documentElement.dataset.nextPlayTransition=token;this.root.dataset.nextMotionActive='wave';
      this.configure(run);
      run.release=this.listenWave(run);
      const transition=doc.startViewTransition(()=>this.execute(run,true));
      run.transition=transition;this.ownedTransitions.add(transition);
      if(run.cancelled)this.skip(run);
      void transition.ready.then(()=>{if(this.wave===run)run.readyAt=view.performance.now();},()=>this.end(run,true));
      void transition.updateCallbackDone.catch(error=>{
        if(run.error!==undefined)console.error('Next Play transition projection failed',error);
        if(this.wave===run)this.end(run,false);
      });
      void transition.finished.then(()=>this.end(run,true),()=>this.end(run,true));
      return true;
    }catch(error){
      this.cleanup(run);
      if(run.executed&&run.error!==undefined)throw error;
      return run.executed;
    }
  }
  private execute(run:WaveRun,animate:boolean):void{
    if(run.executed)return;run.executed=true;
    let live=false;
    try{live=!this.disposed&&this.root.isConnected&&run.valid();}
    catch(error){run.error=error;throw error;}
    if(!live){run.cancelled=true;this.skip(run);return;}
    this.executing=true;
    try{run.update();}
    catch(error){run.error=error;throw error;}
    finally{this.executing=false;}
    if(!animate||run.cancelled||this.wave!==run)return;
    restoreNames(run);
    const view=this.root.ownerDocument.defaultView!;
    for(const part of candidates(this.root,viewport(view))){
      const old=run.old.get(part.key);
      // A retained ledger item may change its selected state without leaving the scene.
      const keep=!!old&&sameRect(old.rect,part.rect)&&(part.element.hasAttribute('data-next-motion-retain')?old.element===part.element:old.fingerprint===part.fingerprint);
      run.next.set(part.key,namePiece(run,part,keep?old.name:undefined));
    }
    this.configure(run);
  }
  private configure(run:WaveRun):void{
    const {x,y,radius}=run.geometry,selector=':root[data-next-play-transition="'+run.token+'"]';
    const rules=[
      selector+'::view-transition-old(root){opacity:1}',
      selector+'::view-transition-new(root){--next-play-origin-x:'+x+'px;--next-play-origin-y:'+y+'px;--next-play-radius:'+radius+'px;animation:next-play-root-reveal '+WAVE+'ms linear '+LEAD+'ms both}'
    ];
    const incomingNames=new Set([...run.next.values()].map(piece=>piece.name));
    const outgoingNames=new Set([...run.old.values()].map(piece=>piece.name));
    for(const piece of run.old.values())rules.push(selector+'::view-transition-old('+piece.name+'){'+(incomingNames.has(piece.name)?'opacity:0':'animation:next-play-piece-out '+OUT+'ms ease-out both')+'}');
    run.revealAt.clear();
    for(const piece of run.next.values()){
      if(outgoingNames.has(piece.name)){run.revealAt.set(piece.element,0);continue;}
      const delay=LEAD+WAVE*Math.min(1,farthest(piece.rect,x,y)/radius);
      run.revealAt.set(piece.element,delay+ENTRY);
      rules.push(selector+'::view-transition-new('+piece.name+'){animation:next-play-piece-in '+ENTRY+'ms ease-out '+delay.toFixed(1)+'ms both}');
    }
    run.style.textContent=rules.join('\n');
  }
  private visibleControl(run:WaveRun,element:HTMLElement,event:Pick<MouseEvent,'clientX'|'clientY'>):boolean{
    if(!this.root.contains(element)||!actionable(element))return false;
    const old=run.hits.get(element),rect=track(element.getBoundingClientRect());
    if(old&&old.signature===actionSignature(element)&&sameRect(old.rect,rect)&&
      event.clientX>=old.rect.left&&event.clientX<=old.rect.right&&event.clientY>=old.rect.top&&event.clientY<=old.rect.bottom)return true;
    if(run.readyAt===undefined)return false;
    const elapsed=this.root.ownerDocument.defaultView!.performance.now()-run.readyAt;
    for(let node:HTMLElement|null=element;node&&node!==this.root;node=node.parentElement){
      const reveal=run.revealAt.get(node);if(reveal!==undefined)return elapsed>=reveal;
    }
    const {x,y,radius}=run.geometry;
    return elapsed>=LEAD+WAVE*Math.min(1,farthest(rect,x,y)/radius);
  }
  private suppress(event:Event):void{event.preventDefault();event.stopImmediatePropagation();}
  /** Guard only the already interrupted pointer sequence. The next pointerdown
   * removes the guard before its own native handling. Never synthesize a click. */
  private guardClick(pointer:PointerEvent,allowed?:HTMLElement,signature?:string):void{
    this.inputGuard?.();
    const doc=this.root.ownerDocument,view=doc.defaultView!;let timer:number|undefined;
    const clear=()=>{
      doc.removeEventListener('pointerdown',nextDown,true);doc.removeEventListener('pointercancel',clear,true);
      doc.removeEventListener('pointerup',up,true);doc.removeEventListener('click',click,true);view.removeEventListener('blur',clear);
      if(timer!==undefined)view.clearTimeout(timer);if(this.inputGuard===clear)this.inputGuard=undefined;
    };
    const nextDown=(event:PointerEvent)=>{if(event!==pointer)clear();};
    const up=(event:PointerEvent)=>{if(event.pointerId===pointer.pointerId)timer=view.setTimeout(clear,600);};
    const click=(event:MouseEvent)=>{
      if(event.detail===0)return;
      const target=actionOf(event.target);
      if(!allowed||target!==allowed||!this.root.contains(allowed)||!actionable(allowed)||actionSignature(allowed)!==signature)this.suppress(event);
      clear();
    };
    this.inputGuard=clear;
    doc.addEventListener('pointerdown',nextDown,true);doc.addEventListener('pointercancel',clear,true);
    doc.addEventListener('pointerup',up,true);doc.addEventListener('click',click,true);view.addEventListener('blur',clear);
  }
  private listenWave(run:WaveRun):()=>void{
    const doc=this.root.ownerDocument,view=doc.defaultView!,media=view.matchMedia?.('(prefers-reduced-motion: reduce)');
    const cancel=()=>{if(this.wave===run)this.cancel();};
    const hidden=()=>{if(doc.hidden)cancel();};
    const reduced=()=>{if(media?.matches)cancel();};
    const down=(event:PointerEvent)=>{
      if(this.wave!==run)return;
      if(event.button!==0){cancel();return;}
      const action=actionOf(event.target),signature=action&&actionSignature(action);
      const safe=!!action&&this.visibleControl(run,action,event);
      try{cancel();}finally{
        const allowed=safe&&action&&this.root.contains(action)&&actionable(action)&&actionSignature(action)===signature?action:undefined;
        if(!allowed)this.suppress(event);
        this.guardClick(event,allowed,signature);
      }
    };
    const click=(event:MouseEvent)=>{
      if(this.wave!==run)return;
      const action=actionOf(event.target),signature=action&&actionSignature(action);
      const safe=!!action&&this.visibleControl(run,action,event);
      try{cancel();}finally{
        if(!safe||!action||!this.root.contains(action)||actionSignature(action)!==signature)this.suppress(event);
      }
    };
    const key=(event:KeyboardEvent)=>{
      if(this.wave!==run)return;
      const action=actionOf(event.target);
      const activates=event.key==='Enter'||event.key===' ';
      const rect=action?.getBoundingClientRect();
      const safe=!activates||!!action&&!!rect&&this.visibleControl(run,action,{clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2});
      try{cancel();}finally{if(!safe||activates&&action&&!this.root.contains(action))this.suppress(event);}
    };
    doc.addEventListener('pointerdown',down,true);doc.addEventListener('click',click,true);
    doc.addEventListener('wheel',cancel,{capture:true,passive:true});doc.addEventListener('keydown',key,true);
    doc.addEventListener('visibilitychange',hidden);view.addEventListener('resize',cancel);view.addEventListener('blur',cancel);view.addEventListener('pagehide',cancel);
    media?.addEventListener?.('change',reduced);
    return ()=>{
      doc.removeEventListener('pointerdown',down,true);doc.removeEventListener('click',click,true);
      doc.removeEventListener('wheel',cancel,true);doc.removeEventListener('keydown',key,true);
      doc.removeEventListener('visibilitychange',hidden);view.removeEventListener('resize',cancel);view.removeEventListener('blur',cancel);view.removeEventListener('pagehide',cancel);
      media?.removeEventListener?.('change',reduced);
    };
  }
  private cleanup(run:WaveRun):void{
    run.release();restoreNames(run);run.style.remove();
    if(this.wave!==run)return;
    this.wave=undefined;
    const doc=this.root.ownerDocument;
    if(doc.documentElement.dataset.nextPlayTransition===run.token)doc.documentElement.removeAttribute('data-next-play-transition');
    this.root.removeAttribute('data-next-motion-active');
  }
  private end(run:WaveRun,flush:boolean):void{
    if(this.wave!==run)return;
    try{if(flush&&!run.executed)this.execute(run,false);}
    catch(error){console.error('Next Play transition completion projection failed',error);}
    finally{this.cleanup(run);}
  }
  playLocal(target?:HTMLElement|null):void{
    this.cancel();
    if(!target||!this.root.contains(target)||!this.enabled()||typeof target.animate!=='function')return;
    const view=this.root.ownerDocument.defaultView!,doc=this.root.ownerDocument,media=view.matchMedia?.('(prefers-reduced-motion: reduce)');
    const cancel=()=>this.cancel(),hidden=()=>{if(doc.hidden)cancel();},reduced=()=>{if(media?.matches)cancel();};
    try{
      const animation=target.animate([{opacity:.55,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],{duration:170,easing:'ease-out'});
      const release=()=>{
        doc.removeEventListener('pointerdown',cancel,true);doc.removeEventListener('wheel',cancel,true);doc.removeEventListener('keydown',cancel,true);
        view.removeEventListener('resize',cancel);view.removeEventListener('blur',cancel);doc.removeEventListener('visibilitychange',hidden);
        media?.removeEventListener?.('change',reduced);
      };
      const local={animation,release};this.local=local;this.root.dataset.nextMotionActive='local';
      doc.addEventListener('pointerdown',cancel,true);doc.addEventListener('wheel',cancel,{capture:true,passive:true});doc.addEventListener('keydown',cancel,true);
      view.addEventListener('resize',cancel);view.addEventListener('blur',cancel);doc.addEventListener('visibilitychange',hidden);media?.addEventListener?.('change',reduced);
      void animation.finished.then(()=>{if(this.local===local)this.stopLocal();},()=>{if(this.local===local)this.stopLocal();});
    }catch{/* optional visual effect: real projection already completed */}
  }
  private stopLocal():void{
    const local=this.local;if(!local)return;this.local=undefined;local.release();local.animation.cancel();
    this.root.removeAttribute('data-next-motion-active');
  }
  private skip(run:WaveRun):void {
    try{run.transition?.skipTransition();}catch{/* failed optional effect is never a second projection */}
  }
  cancel():void{
    this.stopLocal();
    const run=this.wave;if(!run)return;
    run.cancelled=true;
    try{this.skip(run);if(!run.executed)this.execute(run,false);}finally{this.cleanup(run);}
  }
  dispose():void{
    if(this.disposed)return;this.disposed=true;this.inputGuard?.();this.cancel();
  }
}
