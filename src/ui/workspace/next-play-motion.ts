type MotionPoint={x:number;y:number};
type Bounds={left:number;top:number;right:number;bottom:number;width:number;height:number};
interface PaintCapture {root:Bounds;group:HTMLElement;sources:HTMLElement[]}
interface WaveCapture {epoch:number;origin:MotionPoint;paint:PaintCapture}
interface Active {epoch:number;animation?:Animation;overlay?:HTMLElement;frame?:Bounds;sources:HTMLElement[];release:()=>void}
const paintFields=[
  'background-color','background-image','background-size','background-position','background-repeat',
  'background-origin','background-clip','background-attachment','border-radius','box-shadow',
  'border-top-width','border-top-style','border-top-color','border-right-width','border-right-style','border-right-color',
  'border-bottom-width','border-bottom-style','border-bottom-color','border-left-width','border-left-style','border-left-color','color'
];
const paintSelector='[data-next-game-hud],[data-next-area-left],[data-next-area-center],[data-next-area-right],.next-area-hero,.next-area-mast,.next-area-chat-title,.chat-pane,.chat-stream,.next-area-facility-tabs,.resource-bar,.next-area-facility,.next-area-gallery-card,.next-area-enh-row,[data-next-image-part^="spot:"],[data-next-image-part^="spot-gallery:"],[data-next-image-part^="spot-detail:"],[data-next-image-part^="enhancement:"],.next-contact-hero,.next-contact-row,.next-contact-profile,[data-next-image-part^="contact-avatar:"],[data-next-image-part^="contact-summary-avatar:"]';
const scrollSelector='[data-ui-scroll-key],[data-next-area-left],[data-next-area-center],[data-next-area-right]';
const track=(r:DOMRect):Bounds=>({left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height});
const overlap=(a:Bounds,b:Bounds):boolean=>Math.min(a.right,b.right)>Math.max(a.left,b.left)&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top);
const clamp=(n:number,max:number)=>Math.max(0,Math.min(n,max));
export function nextRippleGeometry(origin:MotionPoint,rect:Bounds):{x:number;y:number;radius:number}{
  const x=clamp(origin.x-rect.left,rect.width),y=clamp(origin.y-rect.top,rect.height);
  return {x,y,radius:Math.ceil(Math.max(Math.hypot(x,y),Math.hypot(rect.width-x,y),Math.hypot(x,rect.height-y),Math.hypot(rect.width-x,rect.height-y)))+2};
}
function setRect(node:HTMLElement,rect:Bounds,back:Bounds):void{
  Object.assign(node.style,{left:(rect.left-back.left)+'px',top:(rect.top-back.top)+'px',width:rect.width+'px',height:rect.height+'px'});
}
function readPaint(view:Window,source:HTMLElement,box:HTMLElement,pseudo?:string):void{
  const style=view.getComputedStyle(source,pseudo);
  for(const field of paintFields){
    const value=style.getPropertyValue(field);
    if(value)box.style.setProperty(field,value);
  }
}
function clippedBounds(node:HTMLElement,root:Bounds):Bounds{
  let left=root.left,top=root.top,right=root.right,bottom=root.bottom;
  for(let parent=node.parentElement;parent;parent=parent.parentElement){
    if(parent.matches(scrollSelector)){
      const r=parent.getBoundingClientRect();
      left=Math.max(left,r.left);top=Math.max(top,r.top);right=Math.min(right,r.right);bottom=Math.min(bottom,r.bottom);
    }
    if(parent.hasAttribute('data-next-area-page'))break;
  }
  return {left,top,right,bottom,width:Math.max(0,right-left),height:Math.max(0,bottom-top)};
}
function clippedBy(rect:Bounds,{left,top,right,bottom}:Bounds):string|undefined{
  const edges=[Math.max(0,top-rect.top),Math.max(0,rect.right-right),Math.max(0,rect.bottom-bottom),Math.max(0,left-rect.left)];
  return edges.some(Boolean)?'inset('+edges.map(value=>value+'px').join(' ')+')':undefined;
}
function boxFor(view:Window,node:HTMLElement,rect:Bounds,root:Bounds,pseudo?:string):HTMLElement{
  const box=node.ownerDocument.createElement('span');box.dataset.nextMotionPiece='';
  const row=node.closest<HTMLElement>('[data-ui-key]');
  if(row?.dataset.uiKey){
    const region=row.closest('[data-next-area-right]')?'right':'center';
    box.dataset.nextMotionOwner=JSON.stringify([region,row.dataset.uiKey]);
  }
  setRect(box,rect,root);readPaint(view,node,box,pseudo);
  const clip=clippedBy(rect,clippedBounds(node,root));if(clip)box.style.clipPath=clip;
  return box;
}
function captureArt(view:Window,slot:HTMLElement,rect:Bounds,root:Bounds):HTMLElement{
  const box=boxFor(view,slot,rect,root);
  if(slot.dataset.nextImagePart){box.dataset.nextMotionArtPart=slot.dataset.nextImagePart;box.dataset.nextMotionArtEntity=slot.dataset.nextImageEntity??'';}
  // Only copy actual decorative output, never application nodes, actions, labels,
  // resource numbers or an alternate game tree. Remove runtime ownership markers.
  for(const child of slot.children){
    if(child.hasAttribute('data-next-managed-stack')){
      const copy=child.cloneNode(true) as HTMLElement;
      copy.removeAttribute('data-next-managed-stack');copy.classList.add('next-motion-art-group');
      for(const layer of copy.querySelectorAll<HTMLElement>('[data-next-managed-layer]')){
        for(const attr of ['data-next-managed-layer','data-next-layer-kind','data-next-layer-pic','data-next-layer-url'])layer.removeAttribute(attr);
        layer.classList.add('next-motion-art-layer');
      }
      box.append(copy);
    }else if(child.hasAttribute('data-next-image-placeholder')&&
      !slot.hasAttribute('data-next-author-paint')&&!slot.hasAttribute('data-next-author-cleared')){
      const copy=child.cloneNode(true) as Element;
      copy.removeAttribute('data-next-image-placeholder');copy.classList.add('next-motion-art-placeholder');
      box.append(copy);
    }
  }
  return box;
}
function snapshot(root:HTMLElement):PaintCapture|undefined{
  const view=root.ownerDocument.defaultView;if(!view)return;
  const frame=track(root.getBoundingClientRect());
  if(frame.width<=0||frame.height<=0)return;
  const group=root.ownerDocument.createElement('div');group.dataset.nextMotionPaint='';
  const sources:HTMLElement[]=[];
  function collect(node:HTMLElement,art=false){
    const rect=track(node.getBoundingClientRect());
    if(rect.width<=0||rect.height<=0||!overlap(rect,frame)||!overlap(rect,clippedBounds(node,frame)))return;
    const box=art?captureArt(view!,node,rect,frame):boxFor(view!,node,rect,frame);
    group.append(box);sources.push(node);
    return rect;
  }
  collect(root);
  for(const node of root.querySelectorAll<HTMLElement>(paintSelector)){
    if(node.matches('.next-area-hero,.next-area-mast')){
      const rect=collect(node);
      if(!rect)continue;
      const slot=node.querySelector<HTMLElement>('.next-area-image-slot--area');
      if(slot)collect(slot,true);
      // Reproduce the fixed readable mask separately, not authors' text.
      const mask=boxFor(view,node,rect,frame,'::after');
      mask.style.border='0';mask.style.boxShadow='none';group.append(mask);
    }else collect(node,node.hasAttribute('data-next-image-part'));
  }
  return {root:frame,group,sources};
}
/** An exited row is not an old backdrop: leaving its empty card or art
 * behind would suggest a control that no longer exists. Retain only old
 * row paint whose real owner still has a corresponding incoming row. */
function pruneExitedRowPaint(old:HTMLElement,next:HTMLElement):void{
  const owners=new Set([...next.querySelectorAll<HTMLElement>('[data-next-motion-owner]')].map(piece=>piece.dataset.nextMotionOwner));
  for(const piece of old.querySelectorAll<HTMLElement>('[data-next-motion-owner]'))
    if(!owners.has(piece.dataset.nextMotionOwner))piece.remove();
}
/** Native visual-only transition for one retained Play shell.
 * Gameplay, DOM projection and all input remain synchronous and authoritative.
 * Only old/new paint boxes participate in the single clipped circle. */
export class NextPlayMotion {
  private epoch=0;
  private active?:Active;
  private disposed=false;
  constructor(private readonly root:HTMLElement){}
  private enabled():boolean{
    const doc=this.root.ownerDocument,view=doc.defaultView;
    return !this.disposed&&this.root.isConnected&&!!view&&!doc.hidden&&
      !view.matchMedia?.('(prefers-reduced-motion: reduce)').matches&&typeof this.root.animate==='function';
  }
  capture(origin?:MotionPoint):WaveCapture|undefined{
    this.cancel();
    if(!origin||!Number.isFinite(origin.x)||!Number.isFinite(origin.y)||!this.enabled())return;
    try{
      const paint=snapshot(this.root);if(paint)return {epoch:this.epoch,origin:{...origin},paint};
    }catch{/* a failed visual capture may never block actual navigation */}
  }
  playWave(captured?:WaveCapture):void{
    if(!captured||captured.epoch!==this.epoch||!this.enabled())return;
    const epoch=++this.epoch;
    let overlay:HTMLElement|undefined;
    let sources:HTMLElement[]=[];
    try{
      const target=snapshot(this.root);
      if(!target||Math.abs(target.root.width-captured.paint.root.width)>1||Math.abs(target.root.height-captured.paint.root.height)>1||
        Math.abs(target.root.left-captured.paint.root.left)>1||Math.abs(target.root.top-captured.paint.root.top)>1)return;
      const {x,y,radius}=nextRippleGeometry(captured.origin,target.root);
      overlay=this.root.ownerDocument.createElement('div');overlay.dataset.nextMotionOverlay='';overlay.setAttribute('aria-hidden','true');overlay.inert=true;
      captured.paint.group.dataset.nextMotionPaint='old';target.group.dataset.nextMotionPaint='new';
      pruneExitedRowPaint(captured.paint.group,target.group);
      const start='circle(0px at '+x+'px '+y+'px)',end='circle('+radius+'px at '+x+'px '+y+'px)';
      target.group.style.clipPath=start;
      overlay.append(captured.paint.group,target.group);this.root.append(overlay);
      sources=target.sources;
      // All original sources remain the real live controls and scroll areas;
      // replace only their paint until the clipped reveal completes.
      this.root.dataset.nextMotionActive='wave';
      for(const source of sources)source.dataset.nextMotionSource='';
      const active:Active={epoch,overlay,frame:target.root,sources,release:()=>{}};this.active=active;
      active.release=this.listen(epoch);
      active.animation=target.group.animate([{clipPath:start},{clipPath:end}],{duration:440,easing:'cubic-bezier(.22,.62,.34,1)',fill:'both'});
      void active.animation.finished.then(()=>this.finish(epoch),()=>this.finish(epoch));
    }catch{if(this.active?.epoch===epoch)this.finish(epoch);else{overlay?.remove();for(const source of sources)source.removeAttribute('data-next-motion-source');this.root.removeAttribute('data-next-motion-active');}}
  }
  playLocal(target?:HTMLElement|null):void{
    this.cancel();
    if(!target||!this.root.contains(target)||!this.enabled())return;
    const epoch=++this.epoch;
    try{
      this.root.dataset.nextMotionActive='local';
      const active:Active={epoch,sources:[],release:()=>{}};this.active=active;
      active.release=this.listen(epoch);
      active.animation=target.animate([{opacity:.55,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],{duration:170,easing:'ease-out'});
      void active.animation.finished.then(()=>this.finish(epoch),()=>this.finish(epoch));
    }catch{this.finish(epoch);}
  }
  private listen(epoch:number):()=>void{
    const doc=this.root.ownerDocument,view=doc.defaultView!,media=view.matchMedia?.('(prefers-reduced-motion: reduce)');
    const cancel=()=>{if(this.active?.epoch===epoch)this.cancel();};
    const hidden=()=>{if(doc.hidden)cancel();};
    const reduced=()=>{if(media?.matches)cancel();};
    // Input cancels on capture, but is never consumed, redirected or replayed.
    // Wheel/keys/pointer cover real scrolling; do not cancel from a queued
    // programmatic scroll restoration belonging to this very scene change.
    doc.addEventListener('pointerdown',cancel,true);doc.addEventListener('wheel',cancel,{capture:true,passive:true});
    doc.addEventListener('keydown',cancel,true);
    doc.addEventListener('visibilitychange',hidden);view.addEventListener('resize',cancel);view.addEventListener('blur',cancel);view.addEventListener('pagehide',cancel);
    media?.addEventListener?.('change',reduced);
    return ()=>{
      doc.removeEventListener('pointerdown',cancel,true);doc.removeEventListener('wheel',cancel,true);
      doc.removeEventListener('keydown',cancel,true);
      doc.removeEventListener('visibilitychange',hidden);view.removeEventListener('resize',cancel);view.removeEventListener('blur',cancel);view.removeEventListener('pagehide',cancel);
      media?.removeEventListener?.('change',reduced);
    };
  }
  private finish(epoch:number):void{
    const active=this.active;if(!active||active.epoch!==epoch)return;
    this.active=undefined;active.release();
    // Cancel the temporary fill as well as unfinished animations. Late
    // finished/rejected callbacks cannot affect the next epoch.
    active.animation?.cancel();active.overlay?.remove();
    for(const source of active.sources)source.removeAttribute('data-next-motion-source');
    // A partial renderer may have recreated a marked source between commits.
    for(const marked of this.root.querySelectorAll('[data-next-motion-source]'))marked.removeAttribute('data-next-motion-source');
    this.root.removeAttribute('data-next-motion-source');this.root.removeAttribute('data-next-motion-active');
  }
  /** Business projection owns the real nodes. Reclaim flags stripped by a
   * retained patch. A same-scene subtree replacement refreshes just the
   * incoming paint boxes, never restarting or moving its animated group. */
  reconcile():void{
    const active=this.active;if(!active?.overlay||!active.frame)return;
    const frame=track(this.root.getBoundingClientRect());
    if(!this.root.isConnected||!this.root.contains(active.overlay)||(['left','top','width','height'] as const)
      .some(key=>Math.abs(frame[key]-active.frame![key])>1)){this.cancel();return;}
    if(active.sources.some(source=>!this.root.contains(source))){
      const group=active.overlay.querySelector<HTMLElement>('[data-next-motion-paint="new"]');
      if(!group){this.cancel();return;}
      try{
        // Restore real paint only for this synchronous capture. No browser
        // frame can observe that intermediate state, and no input is delayed.
        for(const source of active.sources)source.removeAttribute('data-next-motion-source');
        for(const marked of this.root.querySelectorAll('[data-next-motion-source]'))marked.removeAttribute('data-next-motion-source');
        const current=snapshot(this.root);
        if(!current){this.cancel();return;}
        group.replaceChildren(...current.group.childNodes);
        const old=active.overlay.querySelector<HTMLElement>('[data-next-motion-paint="old"]');
        if(old)pruneExitedRowPaint(old,group);
        active.sources=current.sources;
      }catch{this.cancel();return;}
    }
    if(this.root.dataset.nextMotionActive!=='wave')this.root.dataset.nextMotionActive='wave';
    for(const source of active.sources)if(!source.hasAttribute('data-next-motion-source'))source.dataset.nextMotionSource='';
  }
  /** Late decode updates only the matching incoming artwork; the old scenery
   * and the active clip animation retain their exact identity and progress. */
  refreshArtwork(parts:readonly string[]):void{
    if(!parts.length)return;
    const active=this.active,group=active?.overlay?.querySelector<HTMLElement>('[data-next-motion-paint="new"]');
    const view=this.root.ownerDocument.defaultView;
    if(!active||!group||!view)return;
    this.reconcile();if(this.active!==active)return;
    const selected=new Set(parts),frame=track(this.root.getBoundingClientRect());
    try{
      for(const piece of group.querySelectorAll<HTMLElement>('[data-next-motion-art-part]')){
        const part=piece.dataset.nextMotionArtPart!;
        if(!selected.has(part))continue;
        const matches=active.sources.filter(source=>source.dataset.nextImagePart===part
          &&source.dataset.nextImageEntity===piece.dataset.nextMotionArtEntity&&this.root.contains(source));
        if(matches.length!==1){this.cancel();return;}
        const source=matches[0],rect=track(source.getBoundingClientRect());
        const relative=[rect.left-frame.left,rect.top-frame.top,rect.width,rect.height];
        const original=[piece.style.left,piece.style.top,piece.style.width,piece.style.height].map(value=>Number.parseFloat(value));
        if(rect.width<=0||rect.height<=0||relative.some((value,i)=>Math.abs(value-original[i])>1)){this.cancel();return;}
        source.removeAttribute('data-next-motion-source');
        try{piece.replaceWith(captureArt(view,source,rect,frame));}
        finally{if(this.active===active)source.dataset.nextMotionSource='';}
      }
    }catch{this.cancel();}
  }
  cancel():void{++this.epoch;if(this.active)this.finish(this.active.epoch);}
  dispose():void{if(this.disposed)return;this.disposed=true;this.cancel();}
}
