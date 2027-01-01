/** One real Click at a time, without capturing an old DOM node or game token. */
export const holdStartDelay=420
export function holdInterval(elapsed:number){return Math.round(520-220*Math.min(1,Math.max(0,elapsed)/40000))}
const family=(el:HTMLElement)=>{const a=el.dataset.act??'';return a==='chatter'?'chatter':a.startsWith('press:')?'story':a.startsWith('roam-step:')?'roam':undefined}
type Hold={pointer:number,x:number,y:number,start:number,kind:string,repeated:boolean,stopped:boolean}
export function installHoldClick(canRepeat:(el:HTMLButtonElement)=>boolean){
 let hold:Hold|undefined,timer:number|undefined,suppress:{x:number,y:number}|undefined
 const clear=()=>{if(timer!==undefined)window.clearTimeout(timer);timer=undefined}
 const stop=()=>{clear();if(hold)hold.stopped=true}
 const near=(x:number,y:number,p:{x:number,y:number})=>Math.hypot(x-p.x,y-p.y)<16
 const at=(x:number,y:number)=>document.elementFromPoint(x,y)?.closest<HTMLButtonElement>('button.storyPress')
 function repeat(h:Hold){
  timer=undefined
  if(hold!==h||h.stopped)return
  const el=at(h.x,h.y)
  if(document.hidden||!el||el.disabled||family(el)!==h.kind||!canRepeat(el)){stop();return}
  h.repeated=true
  el.click() // Existing delegated Click performs the real current action, including token validation.
  if(hold===h&&!h.stopped)timer=window.setTimeout(()=>repeat(h),holdInterval(performance.now()-h.start))
 }
 document.addEventListener('pointerdown',e=>{
  clear();hold=undefined;suppress=undefined
  if(!e.isPrimary||e.button!==0)return
  const el=(e.target as Element)?.closest<HTMLButtonElement>('button.storyPress'),kind=el&&family(el)
  if(!el||!kind||el.disabled||!canRepeat(el))return
  const h:Hold={pointer:e.pointerId,x:e.clientX,y:e.clientY,start:performance.now(),kind,repeated:false,stopped:false}
  hold=h;timer=window.setTimeout(()=>repeat(h),holdStartDelay)
 })
 document.addEventListener('pointermove',e=>{
  if(hold?.pointer===e.pointerId&&(!near(e.clientX,e.clientY,hold)||e.pointerType==='mouse'&&!(e.buttons&1)))stop()
 },true)
 function release(e:PointerEvent){
  if(hold?.pointer!==e.pointerId)return
  if(hold.repeated||hold.stopped)suppress={x:e.clientX,y:e.clientY}
  clear();hold=undefined
 }
 document.addEventListener('pointerup',release,true)
 document.addEventListener('pointercancel',release,true)
 // A release after repeats is not an extra click, even if rendering replaced the button.
 document.addEventListener('click',e=>{
  if(e.detail>0&&suppress&&near(e.clientX,e.clientY,suppress)){suppress=undefined;e.preventDefault();e.stopImmediatePropagation()}
 },true)
 window.addEventListener('blur',stop)
 window.addEventListener('pagehide',stop)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 document.addEventListener('contextmenu',e=>{if(hold)e.preventDefault() })
}
