import type { NextPageRefresh } from './game-page-renderers';
import { patchEditorDOM } from './editor-dom';
import { captureFocusWithin,restoreFocusWithin } from '../interaction/focus';
import { compareNextPlayScenes } from './next-play-scene';

export const setText=(node:Element|null,text:string)=>{if(node&&node.textContent!==text)node.textContent=text;};
export const setAttr=(node:Element|null,name:string,value:string)=>{if(node&&node.getAttribute(name)!==value)node.setAttribute(name,value);};
export const setDisabled=(node:HTMLButtonElement|HTMLFieldSetElement|null|undefined,value:boolean)=>{if(node&&node.disabled!==value)node.disabled=value;};
export const setHidden=(node:HTMLElement|null|undefined,value:boolean)=>{if(node&&node.hidden!==value)node.hidden=value;};
function slotKey(node:HTMLElement):string {return JSON.stringify([node.dataset.nextImagePart,node.dataset.nextImageEntity,node.dataset.nextImageFallback]);}
/** Compare action bindings, not mutable visual descendants or SVG serialization. */
export function bindingShape(root:HTMLElement):string {
  const controls='button,a,input,select,textarea,[role=button]';
  return JSON.stringify([...(root.matches(controls)?[root]:[]),...root.querySelectorAll(controls)].map(node=>
    [node.tagName,node.id,Array.from(node.attributes).filter(a=>a.name.startsWith('data-')&&a.name!=='data-locked'&&a.name!=='data-theme-state')
      .map(a=>[a.name,a.value]).sort()]));
}
function managedSlots(root:HTMLElement){return [...root.querySelectorAll<HTMLElement>('[data-next-image-part]')];}
export function sameSlots(current:HTMLElement,next:HTMLElement):boolean{
  return JSON.stringify(managedSlots(current).map(slotKey))===JSON.stringify(managedSlots(next).map(slotKey));
}
/** Names belong to the active native transition, not to authored templates.
 * Preserve only retained physical nodes. A removed/replaced node must not
 * donate its snapshot identity to a different piece. */
function patchRetained(current:HTMLElement,next:HTMLElement,update:NextPageRefresh):void{
  const named=[current,...current.querySelectorAll<HTMLElement>('[style*="view-transition-name"]')]
    .flatMap(node=>{
      const value=node.style.getPropertyValue('view-transition-name');
      return value?[{node,value,priority:node.style.getPropertyPriority('view-transition-name')}]:[];
    });
  patchEditorDOM(current,next,update.beforeRemove);
  for(const {node,value,priority} of named)if(current.contains(node)&&node.style.getPropertyValue('view-transition-name')!==value)
    node.style.setProperty('view-transition-name',value,priority);
}
export function patchUnit(current:HTMLElement,next:HTMLElement,update:NextPageRefresh):HTMLElement{
  if(current.isEqualNode(next))return current;
  if(current.tagName===next.tagName&&bindingShape(current)===bindingShape(next)&&sameSlots(current,next)){
    patchRetained(current,next,update);
    return current;
  }
  // A structural change in nearby actions need not discard the still-owned illustration.
  const oldSlots=new Map(managedSlots(current).map(slot=>[slotKey(slot),slot]));
  for(const slot of managedSlots(next)){
    const old=oldSlots.get(slotKey(slot));
    if(old)slot.replaceWith(old);
  }
  update.beforeRemove(current);
  current.replaceWith(next);
  update.bindRegion(next);
  return next;
}
export function patchChild(current:HTMLElement,next:HTMLElement,selector:string,update:NextPageRefresh):boolean {
  const old=current.querySelector<HTMLElement>(selector),target=next.querySelector<HTMLElement>(selector);
  if(!old||!target)return false;
  patchUnit(old,target,update);return true;
}
export function updateRegion(current:HTMLElement|null,markup:string,update:NextPageRefresh,patch?:(current:HTMLElement,next:HTMLElement,update:NextPageRefresh)=>boolean,resetScroll=false):void {
  if(!current)return;
  const next=current.cloneNode(false) as HTMLElement;next.innerHTML=markup;
  const focus=captureFocusWithin(current);
  // Scene navigation owns restoration in Controller; temporary local patch
  // preservation must never copy a source route's scroll into the next owner.
  const sceneChanged=update.scene&&compareNextPlayScenes(update.previousScene,update.scene).sceneChanged;
  const scrolls=sceneChanged?undefined:new Map(Array.from(current.querySelectorAll<HTMLElement>('[data-ui-scroll-key]'),node=>[node.dataset.uiScrollKey,node.scrollTop]));
  if(patch?.(current,next,update)){}
  else if(bindingShape(current)===bindingShape(next)&&sameSlots(current,next))patchRetained(current,next,update);
  else{update.beforeRemove(current);current.replaceChildren(...next.childNodes);update.bindRegion(current);}
  for(const node of current.querySelectorAll<HTMLElement>('[data-ui-scroll-key]')){
    const top=scrolls?(resetScroll?0:scrolls.get(node.dataset.uiScrollKey)):undefined;if(top!==undefined)node.scrollTop=top;
  }
  restoreFocusWithin(current,focus);
}
