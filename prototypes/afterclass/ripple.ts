import {topology,type RegionChange} from './view-topology'

export type ViewChange={from:string;to:string;regions:RegionChange[]}
type Point={x:number;y:number}
export type RippleMode='wave'|'local'|'none'
type Piece={name:string;rect:DOMRect;element:HTMLElement}
type Hit={element:Element;rect:DOMRect;action:string;scope:string}
type Request={origin:Point;perform:()=>void}
type Run={
 request:Request;origin:Point;started:number;pending:boolean;executed:boolean;cancelled:boolean;
 transition?:ViewTransition;style:HTMLStyleElement;prior:Map<HTMLElement,string>;
 names:Map<string,string>;old:Map<string,Piece>;plan?:ViewChange;detail?:ViewChange;mode:RippleMode;updateMs:number;
 readyAt?:number;oldHits:Hit[];revealAt:Map<HTMLElement,number>;timing?:{lead:number;wave:number;radius:number}
}

/** Determine the effect from the committed view relationship, not resource changes. */
export function rippleMode(detail:ViewChange):RippleMode{
 if(detail.regions.every(r=>r.kind==='keep')&&detail.from===detail.to)return 'none'
 if(!detail.from)return 'none'
 if(detail.from===detail.to)return 'local'
 const area=(s:string)=>s.match(/^(world:\d+:area:\d+):(?:guide|facility:.+)$/)?.[1]
 if(area(detail.from)&&area(detail.from)===area(detail.to))return 'local'
 return 'wave'
}
/** Capture only navigation candidates. The topology event makes the final decision.
 * Economy updates, message presses, ordinary reply/choice/hover and menus bypass it. */
export function navigationCandidate(act:string){
 return /^(spot:|preview:|dm[0-2]$|area[01345]$|route[01345]$|svc:\d+:\d+:[^:]+:(?:map|contacts|park|story|tune|districtRoam|dailyChat)$)/.test(act)||
 ['detail','facilityBack','switch','contacts','attributes','localmap','meetPreview','cancelMap','travel','localServices','meet','atlas','home','overview','resumeWorld','lobby','enter','hudBack','fac','enh','begin','daily','task','choice','toggle','resume','park','tune'].includes(act)
}
let current:Run|null=null
const queued:Request[]=[]
const artSlots=new Set(['space','hero','mast','portrait','map','tabs'])
const widgetRegions=new Set(['navigation','flow','actions','title','economy','goal','facts','body','unread','enhancement'])
function widgets(el:HTMLElement,slot:string):HTMLElement[]{
 if(!widgetRegions.has(slot)&&!slot.startsWith('facility:'))return [el]
 // Keep the scrollport, header/foot backgrounds and panel edges in the root
 // picture. Extract small visible widgets rather than huge rectangular slices.
 const children=(e:Element)=>Array.from(e.children).filter((n):n is HTMLElement=>n instanceof HTMLElement)
 return children(el).flatMap(c=>c.matches('.todo,.quickServices,.facilityDetail')?children(c):[c])
}
const notify=(name:string,detail:unknown)=>document.dispatchEvent(new CustomEvent('afterclass:ripple-'+name,{detail}))
const reduced=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches
function pieceMap(run:Run){
 const root=document.getElementById('playSurface'),pieces=new Map<string,Piece>()
 if(!root)return pieces
 const elements=Array.from(root.querySelectorAll<HTMLElement>('[data-view-slot]')),regions=topology(root)
 elements.forEach((el,j)=>{
  const reg=regions[j],slot=el.dataset.viewSlot!
  // Hero photographs, scene maps and the common pane/background stay in one root snapshot.
  if(el.hasAttribute('data-view-branch')||artSlots.has(slot)||!reg)return
  const region=el.getBoundingClientRect(),pane=el.closest('[data-pane]')?.getBoundingClientRect()
  const left=Math.max(region.left,pane?.left??0,0),right=Math.min(region.right,pane?.right??innerWidth,innerWidth)
  const top=Math.max(region.top,pane?.top??0,0),bottom=Math.min(region.bottom,pane?.bottom??innerHeight,innerHeight)
  widgets(el,slot).forEach((widget,k)=>{
   const r=widget.getBoundingClientRect()
   // A partly clipped message stays in the root picture, instead of placing
   // a floating unbounded snapshot across a rounded edge or scrollport.
   if(pieces.size>=64||r.width<2||r.height<2||r.left<left-1||r.right>right+1||r.top<top-1||r.bottom>bottom+1)return
   const identity=reg.slot+'|'+reg.key+'|'+k+'|'+(widget.getAttribute('data-act')??'')
   let name=run.names.get(identity)
   if(!name){name='ac-piece-'+(run.names.size+1);run.names.set(identity,name)}
   if(!run.prior.has(widget))run.prior.set(widget,widget.style.getPropertyValue('view-transition-name'))
   widget.style.setProperty('view-transition-name',name)
   pieces.set(identity,{name,rect:r,element:widget})
  })
 })
 return pieces
}
function removePaint(run:Run){
 for(const [el,value] of run.prior)if(value)el.style.setProperty('view-transition-name',value);else el.style.removeProperty('view-transition-name')
 run.prior.clear();run.style.remove()
 if(current===run)document.documentElement.removeAttribute('data-ac-ripple')
}
function cancel(run=current){
 if(!run)return
 run.cancelled=true;run.transition?.skipTransition();removePaint(run)
}
function clear(run:Run){
 if(current===run){removePaint(run);current=null}
}
const scopeFor=(el:Element)=>el.closest('[data-view-key]')?.getAttribute('data-view-key')??document.getElementById('app')?.dataset.scene??''
function hitMap():Hit[]{
 return Array.from(document.querySelectorAll('[data-act]')).flatMap(element=>{
  const rect=element.getBoundingClientRect(),x=rect.left+rect.width/2,y=rect.top+rect.height/2
  if(element.hasAttribute('disabled')||rect.width<2||rect.height<2||x<0||y<0||x>innerWidth||y>innerHeight||!element.contains(document.elementFromPoint(x,y)))return []
  return [{element,rect,action:element.getAttribute('data-act')!,scope:scopeFor(element)}]
 })
}
function visibleControl(run:Run,el:Element,p:Point){
 const a=el.getAttribute('data-act'),scope=scopeFor(el)
 // A persistent control or the same reversible navigation in the exact
 // old hit area is safe even before the wave reaches it.
 if(run.oldHits.some(h=>p.x>=h.rect.left&&p.x<=h.rect.right&&p.y>=h.rect.top&&p.y<=h.rect.bottom&&
  (h.element===el||h.action===a&&(h.scope===scope||a==='switch'||a==='hudBack'))))return true
 if(run.readyAt===undefined)return false
 const elapsed=performance.now()-run.readyAt
 for(let target:Element|null=el;target;target=target.parentElement){
  const reveal=run.revealAt.get(target as HTMLElement)
  if(reveal!==undefined)return elapsed>=reveal
 }
 if(run.mode==='local')return true
 const t=run.timing
 return !!t&&elapsed>=t.lead+t.wave*Math.min(1,Math.hypot(p.x-run.origin.x,p.y-run.origin.y)/t.radius)
}
const pointFor=(origin:Point):Point=>({x:Math.max(0,Math.min(innerWidth,origin.x)),y:Math.max(0,Math.min(innerHeight,origin.y))})
function launch(req:Request){
 if(current){cancel();current=null}
 const style=document.createElement('style'),origin=pointFor(req.origin)
 style.id='afterclass-ripple-plan';document.head.append(style)
 const run:Run={request:req,origin,started:performance.now(),pending:true,executed:false,cancelled:false,style,prior:new Map(),names:new Map(),old:new Map(),oldHits:hitMap(),revealAt:new Map(),mode:'none',updateMs:0}
 current=run
 document.documentElement.dataset.acRipple='preparing'
 run.old=pieceMap(run)
 const update=()=>{
  if(run.executed)return
  run.executed=true
  const start=performance.now()
  try{
   req.perform()
   run.mode=run.cancelled||!run.detail?'none':rippleMode(run.detail)
   if(run.mode==='none'){cancel(run);return}
   const next=pieceMap(run)
   configure(run,next)
  }finally{run.updateMs=performance.now()-start;run.pending=false}
 }
 try{
  const vt=document.startViewTransition(update)
  run.transition=vt
  vt.ready.then(()=>{
   run.readyAt=performance.now()
   notify('ready',{mode:run.mode,origin:run.origin,from:run.detail?.from,to:run.detail?.to,captureMs:Math.round(run.readyAt-run.started),updateMs:Math.round(run.updateMs)})
  }).catch(()=>{})
  vt.updateCallbackDone.then(drain,drain)
  vt.finished.then(()=>finish(run),()=>finish(run))
 }catch{
  // Browser rejected a transition before taking ownership: do the real operation once.
  cancel(run);clear(run);if(!run.executed)req.perform();drain()
 }
}
function finish(run:Run){
 const elapsed=performance.now()-run.started
 clear(run)
 if(run.mode!=='none')notify('end',{mode:run.mode,from:run.detail?.from,to:run.detail?.to,elapsedMs:Math.round(elapsed),captureMs:run.readyAt===undefined?null:Math.round(run.readyAt-run.started),updateMs:Math.round(run.updateMs),cancelled:run.cancelled})
 if(!run.executed){run.executed=true;run.pending=false;run.request.perform();drain()}
}
function drain(){
 if(current?.pending)return
 // If someone clicked before the browser captured the previous navigation,
 // honor their actual operations in order rather than dropping clicks.
 if(queued.length){cancel();current=null;while(queued.length)queued.shift()!.perform()}
}

function configure(run:Run,next:Map<string,Piece>){
 const {x,y}=run.origin
 const radius=Math.ceil(Math.max(Math.hypot(x,y),Math.hypot(innerWidth-x,y),Math.hypot(x,innerHeight-y),Math.hypot(innerWidth-x,innerHeight-y)))+2
 // Testable without a player-facing settings panel. Only read once per transition.
 const scale=Math.max(.5,Math.min(5,Number(getComputedStyle(document.documentElement).getPropertyValue('--ac-ripple-speed').trim())||1))
 const lead=85*scale,wave=380*scale,out=115*scale,entry=145*scale
 const duration=run.mode==='wave'?wave:0
 run.timing={lead,wave:duration,radius}
 const rules=[
  ':root[data-ac-ripple]::view-transition-new(root){--ac-origin-x:'+x+'px;--ac-origin-y:'+y+'px;--ac-radius:'+radius+'px;}',
  run.mode==='wave'?':root[data-ac-ripple]::view-transition-new(root){animation:ac-reveal '+wave+'ms linear '+lead+'ms both}':':root[data-ac-ripple]::view-transition-old(root){opacity:0}'
 ]
 for(const [id,piece] of run.old){
  rules.push(':root[data-ac-ripple]::view-transition-old('+piece.name+'){'+(next.has(id)?'opacity:0':'animation:ac-piece-out '+out+'ms ease-out both')+'}')
 }
 for(const [id,piece] of next){
  if(run.old.has(id)){run.revealAt.set(piece.element,0);continue}
  const r=piece.rect,dist=Math.max(Math.hypot(r.left-x,r.top-y),Math.hypot(r.right-x,r.top-y),Math.hypot(r.left-x,r.bottom-y),Math.hypot(r.right-x,r.bottom-y))
  // Delay until the entire small widget lies inside the single revealed
  // circle, not just its center. Nothing floats over the departing picture.
  const delay=run.mode==='wave'?lead+duration*Math.min(1,dist/radius):75*scale
  run.revealAt.set(piece.element,delay+entry*.25)
  rules.push(':root[data-ac-ripple]::view-transition-new('+piece.name+'){animation:ac-piece-in '+entry+'ms ease-out '+Math.round(delay)+'ms both}')
 }
 run.style.textContent=rules.join('\n')
 document.documentElement.dataset.acRipple=run.mode
 notify('start',{mode:run.mode,origin:run.origin,radius,from:run.detail?.from,to:run.detail?.to,regions:run.detail?.regions,oldPieces:run.old.size,newPieces:next.size,lead,duration,entry})
}

/** The operation owns the real DOM and state. Native snapshots are noninteractive
 * browser images, never a duplicated application or an alternate command path. */
export function navigateWithRipple(act:string,origin:Point,perform:()=>void){
 const req={origin,perform}
 if(current?.pending){queued.push(req);cancel();return}
 if(current){cancel();current=null}
 const sameChat=document.getElementById('app')?.dataset.scene==='chat'&&(['begin','daily','task','choice','toggle','resume','tune'].includes(act)||/^svc:.*:(?:story|tune)$/.test(act))
 if(sameChat||document.querySelector('[role=dialog]')||!navigationCandidate(act)||!document.startViewTransition||document.hidden||reduced()){perform();return}
 launch(req)
}
document.addEventListener('afterclass:before-transition',e=>{if(current?.pending)current.plan=(e as CustomEvent<ViewChange>).detail})
document.addEventListener('afterclass:transition',e=>{
 const d=(e as CustomEvent<ViewChange>).detail
 if(current?.pending&&current.plan?.from===d.from&&current.plan?.to===d.to)current.detail=d
})
window.addEventListener('resize',()=>cancel())
window.addEventListener('pagehide',()=>cancel())
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()})
if(typeof matchMedia==='function')matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change',e=>{if(e.matches)cancel()})
/** Native snapshots cannot be hit-tested. A new pointer action first cancels
 * the snapshot; when the browser initially targets the document element,
 * redirect that one click to the now-live control. All gameplay still enters
 * the existing delegated click handler. */
type InterruptedPress={pointer:number;down:Point;control:Element|null;blocked:boolean;detail:number;up?:Point}
let interrupted:InterruptedPress|null=null,replaying=false,suppress:Point|null=null
const commandAt=(p:Point)=>document.elementFromPoint(p.x,p.y)?.closest('[data-act]')??null
const valid=(el:Element|null):el is Element=>!!el&&el.isConnected&&!el.hasAttribute('disabled')
const near=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)<9
function forward(el:Element,p:Point,detail:number){
 replaying=true
 try{el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,clientX:p.x,clientY:p.y,button:0,detail}))}
 finally{replaying=false}
}
document.addEventListener('pointerdown',e=>{
 if(replaying)return
 interrupted=null;suppress=null
 if(!current||!e.isPrimary||e.button!==0)return
 const run=current,blocked=e.target===document.documentElement||e.target===document.body
 cancel(run)
 if(!blocked)return
 const down={x:e.clientX,y:e.clientY},hit=document.elementFromPoint(down.x,down.y),control=hit?.closest('[data-act]')??null
 // Never send a click through an outgoing snapshot to an unrelated new
 // control not yet revealed. End the effect; only valid visible/stable input
 // is forwarded to the ordinary handler.
 const hidden=!!control&&!visibleControl(run,control,down)
 interrupted={pointer:e.pointerId,down,control,blocked:hidden,detail:e.detail||1}
 // A drag on the atlas is a real pointer operation, not a command click.
 if(!hidden&&hit?.closest('#map')){
  replaying=true
  try{hit.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:e.pointerId,pointerType:e.pointerType,isPrimary:true,button:e.button,buttons:e.buttons,clientX:down.x,clientY:down.y}))}
  finally{replaying=false}
 }
},true)
document.addEventListener('pointerup',e=>{
 const press=interrupted
 if(!press||press.pointer!==e.pointerId)return
 const p={x:e.clientX,y:e.clientY}
 if(!near(press.down,p)){interrupted=null;return}
 press.up=p
 // A native click normally follows pointerup. The timeout covers a browser
 // which discarded it because pointerdown hit the snapshot/document instead.
 window.setTimeout(()=>{
  if(interrupted!==press)return
  interrupted=null
  const actual=commandAt(p),el=press.control??actual
  if(press.blocked){suppress=p;return}if(valid(el)&&actual===el){suppress=p;forward(el,p,press.detail)}
 },0)
},true)
document.addEventListener('pointercancel',()=>{interrupted=null},true)
document.addEventListener('click',e=>{
 if(replaying)return
 const p={x:e.clientX,y:e.clientY}
 if(suppress&&near(suppress,p)){suppress=null;e.preventDefault();e.stopImmediatePropagation();return}
 const press=interrupted
 if(!press?.up||!near(press.up,p))return
 interrupted=null
 if(press.blocked){e.preventDefault();e.stopImmediatePropagation();return}
 const actual=commandAt(p),el=press.control??actual
 if(!valid(el)||actual!==el)return
 if((e.target as Element)?.closest?.('[data-act]')===el)return
 e.preventDefault();e.stopImmediatePropagation();forward(el,p,e.detail||press.detail)
},true)
document.addEventListener('wheel',e=>{
 if(!current||replaying)return
 const blocked=e.target===document.documentElement||e.target===document.body
 cancel()
 if(!blocked)return
 const hit=document.elementFromPoint(e.clientX,e.clientY)
 if(!hit)return
 if(hit.closest('#map')){
  e.preventDefault();replaying=true
  try{hit.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,clientX:e.clientX,clientY:e.clientY,deltaX:e.deltaX,deltaY:e.deltaY,deltaMode:e.deltaMode}))}
  finally{replaying=false}
  return
 }
 const scroll=hit.closest<HTMLElement>('#flow,#areaScroll,.side,.right,.modal,.trainingScroll,#groups')
 if(scroll){e.preventDefault();const factor=e.deltaMode===1?16:e.deltaMode===2?scroll.clientHeight:1;scroll.scrollBy(e.deltaX*factor,e.deltaY*factor)}
},{capture:true,passive:false})