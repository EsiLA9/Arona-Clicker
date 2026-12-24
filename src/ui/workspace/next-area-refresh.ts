import type { UIContext } from '../runtime/context';
import type { NextPageRefresh } from './game-page-renderers';
import { renderNextAreaRegions } from '../components/world/next-area-page';
import { patchEditorDOM } from './editor-dom';
import { captureFocusWithin,restoreFocusWithin } from '../interaction/focus';

/** Same action identities/element structure can be patched without rebinding existing listeners. */
function bindingShape(root:HTMLElement):string {
  return JSON.stringify(Array.from(root.querySelectorAll('*'),node=>{
    if(node instanceof SVGElement)return [node.tagName,node.outerHTML];
    const action=node.matches('button,a,input,select,textarea,[role=button]');
    return [node.tagName,node.id,node.getAttribute('data-ui-key'),
      node.childElementCount,
      action?Array.from(node.attributes).filter(a=>a.name.startsWith('data-')&&a.name!=='data-locked')
        .map(a=>[a.name,a.value]).sort():undefined];
  }));
}
/** An actual structure change retires only that unit and its direct action bindings. */
function patchUnit(current:HTMLElement,next:HTMLElement,update:NextPageRefresh):HTMLElement{
  if(current.isEqualNode(next))return current;
  if(current.tagName===next.tagName&&bindingShape(current)===bindingShape(next)){
    patchEditorDOM(current,next,update.beforeRemove);
    return current;
  }
  update.beforeRemove(current);
  current.replaceWith(next);
  update.bindRegion(next);
  return next;
}
/** An affordability/reveal change in one facility must not retire its neighbors. */
function patchRightLedger(current:HTMLElement,next:HTMLElement,update:NextPageRefresh):boolean{
  const list=current.querySelector<HTMLElement>('.next-area-facilities'), target=next.querySelector<HTMLElement>('.next-area-facilities');
  const header=current.querySelector<HTMLElement>('.next-area-facility-tabs'), nextHeader=next.querySelector<HTMLElement>('.next-area-facility-tabs');
  const resources=current.querySelector<HTMLElement>('.resource-bar'), nextResources=next.querySelector<HTMLElement>('.resource-bar');
  if(!list||!target||!header||!nextHeader||!resources||!nextResources)return false;
  patchUnit(header,nextHeader,update);
  patchUnit(resources,nextResources,update);
  const key=(node:HTMLElement)=>node.dataset.uiKey??'empty';
  const existing=new Map([...list.children].map(node=>[key(node as HTMLElement),node as HTMLElement]));
  for(const [index,row] of ([...target.children] as HTMLElement[]).entries()){
    const id=key(row), old=existing.get(id);
    existing.delete(id);
    let live=row;
    if(old)live=patchUnit(old,row,update);
    else{list.append(row);update.bindRegion(row);}
    if(list.children[index]!==live)list.insertBefore(live,list.children[index]??null);
  }
  for(const row of existing.values()){update.beforeRemove(row);row.remove();}
  return true;
}
function updateRegion(current:HTMLElement|null,markup:string,update:NextPageRefresh,resetScroll=false):void {
  if(!current)return;
  const next=current.cloneNode(false) as HTMLElement;
  next.innerHTML=markup;
  if(current.isEqualNode(next))return;
  const focus=captureFocusWithin(current);
  const scrolls=new Map(Array.from(current.querySelectorAll<HTMLElement>('[data-ui-scroll-key]'),node=>[node.dataset.uiScrollKey,node.scrollTop]));
  if(current.hasAttribute('data-next-area-right')&&patchRightLedger(current,next,update)){
    // Each actual ledger row keeps its identity independently of the others.
  }else if(bindingShape(current)===bindingShape(next))patchEditorDOM(current,next,update.beforeRemove);
  else{
    update.beforeRemove(current);
    current.replaceChildren(...next.childNodes);
    update.bindRegion(current);
  }
  if(!resetScroll)for(const node of current.querySelectorAll<HTMLElement>('[data-ui-scroll-key]')){
    const top=scrolls.get(node.dataset.uiScrollKey);
    if(top!==undefined)node.scrollTop=top;
  }
  else for(const node of current.querySelectorAll<HTMLElement>('[data-ui-scroll-key]'))node.scrollTop=0;
  restoreFocusWithin(current,focus);
}
/** Project only the mounted scene's sidebar/detail contents. The classic chat owns its own refresh. */
export function refreshNextAreaPage(root:HTMLElement,ctx:UIContext,update:NextPageRefresh):void {
  const model=renderNextAreaRegions(ctx,update.state,update.route,false);
  const changedArea=root.dataset.nextAreaId!==model.areaId;
  const focusId=update.state.nextAreaSpotId??'', changedFocus=root.dataset.nextAreaFocus!==focusId;
  root.dataset.nextAreaId=model.areaId;
  root.dataset.nextAreaFocus=focusId;
  const title=root.querySelector<HTMLElement>('[data-next-game-hud] h1');
  if(title&&title.textContent!==model.title)title.textContent=model.title;
  const chatTitle=root.querySelector<HTMLElement>('[data-next-area-chat-title]');
  if(chatTitle&&chatTitle.textContent!==model.title)chatTitle.textContent=model.title;
  const wants=(part:'left'|'right'|'center')=>changedArea||!update.parts||update.parts.includes(part);
  if(wants('left'))updateRegion(root.querySelector('[data-next-area-left]'),model.left,update,changedArea);
  if(wants('right'))updateRegion(root.querySelector('[data-next-area-right]'),model.right,update,changedArea);
  if(model.mode==='area'&&(wants('center')||changedFocus))updateRegion(root.querySelector('[data-next-area-center]'),model.center,update,changedArea||changedFocus);
}