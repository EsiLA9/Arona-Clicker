import type { GameReadModel } from '../../arona-clicker/contracts/index';
import type { RuntimeUiReadModel } from '../../arona-clicker/contracts/runtime/ui-read-model';

/** Physical runtime lifetime, shared by Next page and plain reading positions. */
export function nextPlayOwnerKey(input:{
  progressId?:string;worldProgressId?:string;activeInit?:string;generation:string;revision?:string|number;
}):string{return JSON.stringify([input.progressId??'',input.worldProgressId??'',input.activeInit??'',input.generation,input.revision??null]);}
export function nextScrollOwner(game:GameReadModel):string{
  const {progressId,worldProgressId,activeInit}=game.state,read=game as Partial<RuntimeUiReadModel>;
  return nextPlayOwnerKey({progressId,worldProgressId,activeInit,generation:read.getWorldGeneration?.()??'',revision:read.getRunningPackRevision?.()});
}

/** Page-owned, in-memory positions; replacing the owner invalidates the map. */
export function createNextScrollMemory<T extends object>(){
  const memory=new WeakMap<T,{owner:string;positions:Map<string,number>}>();
  return (page:T,owner:string):Map<string,number>=>{
    const old=memory.get(page);if(old?.owner===owner)return old.positions;
    const positions=new Map<string,number>();memory.set(page,{owner,positions});return positions;
  };
}
type PendingRestore={top:number;at:number;cancel:()=>void};
const pending=new WeakMap<HTMLElement,PendingRestore>();
/** Capture an outstanding requested position rather than the transient clamped
 * offset, unless the user has taken control. Also release its pending work. */
export function takeNextScrollTop(node:HTMLElement):number{
  const restore=pending.get(node);
  const top=restore&&Math.abs(node.scrollTop-restore.at)<1?restore.top:node.scrollTop;
  restore?.cancel();return top;
}
/** Never force a short loading viewport to a clamped position. Retry briefly
 * on layout/content changes, not on a per-frame global loop. User input or a
 * different measured offset cancels the old request. Chat/graph are separate. */
export function restoreNextScrollTop(node:HTMLElement,top:number):void{
  top=Math.max(0,top);
  const old=pending.get(node);
  if(old?.top===top&&Math.abs(node.scrollTop-old.at)<1)return;
  old?.cancel();
  const view=node.ownerDocument.defaultView;
  if(Math.abs(node.scrollTop-top)<1)return;
  const tryApply=()=>{
    // Zero layout also covers detached test DOMs; real DOM simply refuses the
    // assignment until layout exists. Do not guess a new clamped position.
    if(top<=0||node.clientHeight<=0||node.scrollHeight-node.clientHeight>=top-1){
      node.scrollTop=top;
      return Math.abs(node.scrollTop-top)<1;
    }
    return false;
  };
  if(tryApply()||!view||!node.isConnected)return;
  let frame:number|undefined,timer:number|undefined,resize:ResizeObserver|undefined,mutation:MutationObserver|undefined;
  const request:PendingRestore={top,at:node.scrollTop,cancel};
  function cancel(){
    if(pending.get(node)!==request)return;
    pending.delete(node);resize?.disconnect();mutation?.disconnect();
    if(frame!==undefined)view!.cancelAnimationFrame(frame);
    if(timer!==undefined)view!.clearTimeout(timer);
    for(const type of ['wheel','pointerdown','touchstart','keydown','scroll'])node.removeEventListener(type,interrupt,true);
    node.removeEventListener('load',schedule,true);
  }
  function interrupt(event:Event){
    if(event.type==='scroll'&&Math.abs(node.scrollTop-request.at)<1)return;
    if(event.type==='keydown'&&!['PageUp','PageDown','Home','End','ArrowUp','ArrowDown',' '].includes((event as KeyboardEvent).key))return;
    cancel();
  }
  function schedule(){
    if(pending.get(node)!==request||frame!==undefined)return;
    frame=view!.requestAnimationFrame(()=>{
      frame=undefined;
      if(!node.isConnected||Math.abs(node.scrollTop-request.at)>=1){cancel();return;}
      if(tryApply())cancel();
    });
  }
  pending.set(node,request);
  for(const type of ['wheel','pointerdown','touchstart','keydown','scroll'])node.addEventListener(type,interrupt,{capture:true,passive:true});
  node.addEventListener('load',schedule,true);
  if(typeof ResizeObserver!=='undefined'){
    resize=new ResizeObserver(schedule);resize.observe(node);
    for(const child of node.children)resize.observe(child);
  }
  if(typeof MutationObserver!=='undefined'){
    mutation=new MutationObserver(()=>{if(resize)for(const child of node.children)resize.observe(child);schedule();});
    mutation.observe(node,{childList:true,subtree:true});
  }
  timer=view.setTimeout(cancel,4000);schedule();
}

type ScrollKey=(node:HTMLElement)=>string|undefined;
const defaultKey:ScrollKey=node=>node.dataset.uiScrollKey;
function targets(root:ParentNode,selector:string):HTMLElement[]{
  if(!selector)return [];
  return [...(root instanceof HTMLElement&&root.matches(selector)?[root]:[]),...root.querySelectorAll<HTMLElement>(selector)];
}
export function captureNextScrolls(root:ParentNode,positions:Map<string,number>,key:ScrollKey=defaultKey,selector='[data-ui-scroll-key]'):void{
  for(const node of targets(root,selector)){const id=key(node);if(id!==undefined)positions.set(id,takeNextScrollTop(node));}
}
export function restoreNextScrolls(root:ParentNode,positions:ReadonlyMap<string,number>,key:ScrollKey=defaultKey,selector='[data-ui-scroll-key]',resetMissing=false):void{
  for(const node of targets(root,selector)){const id=key(node),top=id===undefined?undefined:positions.get(id);if(top!==undefined||resetMissing)restoreNextScrollTop(node,top??0);}
}
