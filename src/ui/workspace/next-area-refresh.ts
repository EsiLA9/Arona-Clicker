import { renderNextContactRegions } from '../components/character/next-contacts-page';
import type { UIContext } from '../runtime/context';
import type { NextPageRefresh, NextPagePart } from './game-page-renderers';
import { renderNextAreaRegionsFromModel,renderFacilityRow,facilityFactShape,facilityPurchaseFacts,facilityOutput } from '../components/world/next-area-page';
import { buildNextAreaModel,type NextAreaModel,type NextAreaSpot } from '../components/world/next-area-model';
import { patchEditorDOM } from './editor-dom';
import { captureFocusWithin,restoreFocusWithin } from '../interaction/focus';
import { compareNextPlayScenes } from './next-play-scene';

const setText=(node:Element|null,text:string)=>{if(node&&node.textContent!==text)node.textContent=text;};
const setAttr=(node:Element|null,name:string,value:string)=>{if(node&&node.getAttribute(name)!==value)node.setAttribute(name,value);};
const setDisabled=(node:HTMLButtonElement|HTMLFieldSetElement|null|undefined,value:boolean)=>{if(node&&node.disabled!==value)node.disabled=value;};
const setHidden=(node:HTMLElement|null|undefined,value:boolean)=>{if(node&&node.hidden!==value)node.hidden=value;};
function slotKey(node:HTMLElement):string {return JSON.stringify([node.dataset.nextImagePart,node.dataset.nextImageEntity,node.dataset.nextImageFallback]);}
/** Compare action bindings, not mutable visual descendants or SVG serialization. */
function bindingShape(root:HTMLElement):string {
  return JSON.stringify(Array.from(root.querySelectorAll('button,a,input,select,textarea,[role=button]'),node=>
    [node.tagName,node.id,Array.from(node.attributes).filter(a=>a.name.startsWith('data-')&&a.name!=='data-locked'&&a.name!=='data-theme-state')
      .map(a=>[a.name,a.value]).sort()]));
}
function managedSlots(root:HTMLElement){return [...root.querySelectorAll<HTMLElement>('[data-next-image-part]')];}
function sameSlots(current:HTMLElement,next:HTMLElement):boolean{
  return JSON.stringify(managedSlots(current).map(slotKey))===JSON.stringify(managedSlots(next).map(slotKey));
}
function patchUnit(current:HTMLElement,next:HTMLElement,update:NextPageRefresh):HTMLElement{
  if(current.isEqualNode(next))return current;
  if(current.tagName===next.tagName&&bindingShape(current)===bindingShape(next)&&sameSlots(current,next)){
    patchEditorDOM(current,next,update.beforeRemove);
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
function patchChild(current:HTMLElement,next:HTMLElement,selector:string,update:NextPageRefresh):boolean {
  const old=current.querySelector<HTMLElement>(selector),target=next.querySelector<HTMLElement>(selector);
  if(!old||!target)return false;
  patchUnit(old,target,update);return true;
}
/** Left Hero and center panorama outlive their independent controls/content. */
function patchAreaSections(current:HTMLElement,next:HTMLElement,update:NextPageRefresh):boolean{
  if(current.hasAttribute('data-next-area-left')){
    const old=current.querySelector<HTMLElement>('.next-area-hero'),fresh=next.querySelector<HTMLElement>('.next-area-hero');
    if(!old||!fresh||!current.querySelector('.next-area-places')||!next.querySelector('.next-area-places'))return false;
    patchUnit(old,fresh,update);
    patchChild(current,next,'.next-area-places',update);
    return true;
  }
  if(current.hasAttribute('data-next-area-center')){
    const old=current.querySelector<HTMLElement>('.next-area-mast'),fresh=next.querySelector<HTMLElement>('.next-area-mast');
    if(!old||!fresh||!current.querySelector('.next-area-detail-body')||!next.querySelector('.next-area-detail-body'))return false;
    if(old.dataset.nextVisualOwnerId===fresh.dataset.nextVisualOwnerId&&sameSlots(old,fresh)){
      patchChild(old,fresh,'.next-area-mast-tools',update);
      patchChild(old,fresh,'.next-area-mast-caption',update);
    }else patchUnit(old,fresh,update);
    patchChild(current,next,'.next-area-detail-body',update);
    return true;
  }
  return false;
}
function patchEnhancementRow(old:HTMLElement,row:HTMLElement,update:NextPageRefresh):HTMLElement{
  const head=old.querySelector<HTMLElement>('.next-area-enh-head'),nextHead=row.querySelector<HTMLElement>('.next-area-enh-head');
  if(!head||!nextHead)return patchUnit(old,row,update);
  for(const attr of ['data-next-visual-owner-kind','data-next-visual-owner-id','data-next-visual-owner-host']){
    if(old.getAttribute(attr)!==row.getAttribute(attr))return patchUnit(old,row,update);
  }
  patchUnit(head,nextHead,update);
  const detail=old.querySelector<HTMLElement>('.next-area-enhancement-detail'),target=row.querySelector<HTMLElement>('.next-area-enhancement-detail');
  if(detail&&target)patchUnit(detail,target,update);
  else if(detail){update.beforeRemove(detail);detail.remove();}
  else if(target){old.append(target);update.bindRegion(target);}
  return old;
}
function patchRightLedger(current:HTMLElement,next:HTMLElement,update:NextPageRefresh):boolean{
  const list=current.querySelector<HTMLElement>('.next-area-facilities,.next-area-enhancements'), target=next.querySelector<HTMLElement>('.next-area-facilities,.next-area-enhancements');
  const header=current.querySelector<HTMLElement>('.next-area-facility-tabs'), nextHeader=next.querySelector<HTMLElement>('.next-area-facility-tabs');
  const resources=current.querySelector<HTMLElement>('.resource-bar'), nextResources=next.querySelector<HTMLElement>('.resource-bar');
  const scroll=current.querySelector<HTMLElement>('[data-next-area-right-scroll]'),nextScroll=next.querySelector<HTMLElement>('[data-next-area-right-scroll]');
  if(!list||!target||!header||!nextHeader||!resources||!nextResources||!scroll||!nextScroll)return false;
  patchUnit(header,nextHeader,update);patchUnit(resources,nextResources,update);
  scroll.dataset.uiScrollKey=nextScroll.dataset.uiScrollKey;
  const tools=scroll.querySelector<HTMLElement>('.next-area-enh-tools'),nextTools=nextScroll.querySelector<HTMLElement>('.next-area-enh-tools');
  if(tools&&nextTools)patchUnit(tools,nextTools,update);
  else if(tools){update.beforeRemove(tools);tools.remove();}
  else if(nextTools){scroll.append(nextTools);update.bindRegion(nextTools);}
  if(list.className!==target.className){update.beforeRemove(list);list.replaceWith(target);update.bindRegion(target);return true;}
  const key=(node:HTMLElement)=>node.dataset.uiKey??'empty';
  const existing=new Map([...list.children].map(node=>[key(node as HTMLElement),node as HTMLElement]));
  for(const [index,row] of ([...target.children] as HTMLElement[]).entries()){
    const id=key(row), old=existing.get(id);existing.delete(id);
    let live=row;
    if(old)live=row.matches('.next-area-enh-row')?patchEnhancementRow(old,row,update):patchUnit(old,row,update);
    else{list.append(row);update.bindRegion(row);}
    if(list.children[index]!==live)list.insertBefore(live,list.children[index]??null);
  }
  for(const row of existing.values()){update.beforeRemove(row);row.remove();}
  return true;
}
function patchContactRoster(current:HTMLElement,next:HTMLElement,update:NextPageRefresh):boolean{
  const old=current.querySelector<HTMLElement>('[data-next-contacts-roster]'),fresh=next.querySelector<HTMLElement>('[data-next-contacts-roster]');
  if(!old||!fresh)return false;
  patchChild(current,next,'.next-contact-hero',update);
  patchChild(current,next,'[data-next-contact-blocked]',update);
  patchChild(current,next,'[data-next-contact-themes]',update);
  const sync=(dest:HTMLElement,source:HTMLElement,group=false)=>{
    const prior=new Map([...dest.children].map(n=>[(n as HTMLElement).dataset.uiKey,n as HTMLElement]));
    for(const [i,item] of ([...source.children] as HTMLElement[]).entries()){
      const key=item.dataset.uiKey,existing=prior.get(key);prior.delete(key);
      let live=item;
      if(existing){
        const rows=group?existing.querySelector<HTMLElement>('[data-next-contact-rows]'):null;
        const nextRows=group?item.querySelector<HTMLElement>('[data-next-contact-rows]'):null;
        if(rows&&nextRows){sync(rows,nextRows);live=existing;}
        else live=patchUnit(existing,item,update);
      }else {dest.append(item);update.bindRegion(item);}
      if(dest.children[i]!==live)dest.insertBefore(live,dest.children[i]??null);
    }
    for(const item of prior.values()){update.beforeRemove(item);item.remove();}
  };
  sync(old,fresh,true);return true;
}
function updateRegion(current:HTMLElement|null,markup:string,update:NextPageRefresh,resetScroll=false):void {
  if(!current)return;
  const next=current.cloneNode(false) as HTMLElement;next.innerHTML=markup;
  const focus=captureFocusWithin(current);
  const sceneChanged=update.scene&&compareNextPlayScenes(update.previousScene,update.scene).sceneChanged;
  const scrolls=sceneChanged?undefined:new Map(Array.from(current.querySelectorAll<HTMLElement>('[data-ui-scroll-key]'),node=>[node.dataset.uiScrollKey,node.scrollTop]));
  if(current.hasAttribute('data-next-area-right')&&patchRightLedger(current,next,update)){}
  else if(patchContactRoster(current,next,update)){}
  else if(patchAreaSections(current,next,update)){}
  else if(bindingShape(current)===bindingShape(next)&&sameSlots(current,next))patchEditorDOM(current,next,update.beforeRemove);
  else{update.beforeRemove(current);current.replaceChildren(...next.childNodes);update.bindRegion(current);}
  for(const node of current.querySelectorAll<HTMLElement>('[data-ui-scroll-key]')){
    const top=scrolls?(resetScroll?0:scrolls.get(node.dataset.uiScrollKey)):undefined;if(top!==undefined)node.scrollTop=top;
  }
  restoreFocusWithin(current,focus);
}

function patchResources(root:HTMLElement,ctx:UIContext):void{
  for(const amount of root.querySelectorAll<HTMLElement>('[data-resource]')){
    const id=amount.dataset.resource! ,value=ctx.view.resources[id]??0;
    setText(amount,ctx.formatNumber(value));
    const parent=amount.closest<HTMLElement>('[data-resource-has-amount]');setHidden(parent,value<=0);
  }
  for(const gain of root.querySelectorAll<HTMLElement>('[data-gain]')){
    const id=gain.dataset.gain!;
    setText(gain,'+'+ctx.formatNumber(ctx.game.gameNumSystem.evaluateResourceGain(id,ctx.game.state))+'/t');
  }
}
function patchFacilityFacts(row:HTMLElement,ctx:UIContext,model:NextAreaModel,spot:NextAreaSpot,focus:string):boolean{
  if(row.dataset.nextFacilityShape!==facilityFactShape(ctx,spot))return false;
  // Map/operation controls carry a dynamic plan or admission result; use original projection.
  if(row.querySelector('[data-map-entry-open],[data-operation-entry]'))return false;
  if(row.classList.contains('is-selected')!==(focus===spot.id))row.classList.toggle('is-selected',focus===spot.id);
  const head=row.querySelector<HTMLButtonElement>('[data-next-spot-focus]');
  if(head){setDisabled(head,!model.overviewAllowed);setAttr(head,'aria-pressed',String(focus===spot.id));}
  setText(row.querySelector('[data-next-spot-name]'),spot.name);
  if(spot.level!==undefined)setText(row.querySelector('[data-next-spot-level]'),'Lv.'+spot.level);
  setText(row.querySelector('[data-next-spot-status]'),spot.status);
  const output=row.querySelector<HTMLElement>('.next-area-facility-output'),text=facilityOutput(ctx,spot);
  if(output){setHidden(output,!text);setText(output,text);}
  const purchase=facilityPurchaseFacts(ctx,spot),button=row.querySelector<HTMLButtonElement>('.next-area-facility-price');
  if(button&&purchase){setDisabled(button,!purchase.enabled);setAttr(button,'aria-label',purchase.text);setText(button.querySelector('span'),purchase.text);}
  const shortage=row.querySelector<HTMLElement>('.next-area-facility-shortage');
  if(shortage){setHidden(shortage,!purchase?.detail);setText(shortage,purchase?.detail??'');}
  const links=row.querySelector<HTMLFieldSetElement>('.next-area-facility-links');
  setDisabled(links,!model.overviewAllowed);
  return true;
}
function refreshRightFacts(root:HTMLElement,ctx:UIContext,model:NextAreaModel,update:NextPageRefresh):boolean{
  const list=root.querySelector<HTMLElement>('.next-area-facilities');
  if(!list)return false;
  const rows=[...list.querySelectorAll<HTMLElement>(':scope > [data-ui-key]')];
  if(rows.length!==model.spots.length||rows.some((row,i)=>row.dataset.uiKey!=='spot:'+model.spots[i].id))return false;
  patchResources(root.querySelector<HTMLElement>('[data-next-area-right]')??root,ctx);
  for(const [i,row] of rows.entries()){
    if(patchFacilityFacts(row,ctx,model,model.spots[i],update.state.nextAreaSpotId??''))continue;
    const tpl=document.createElement('template');tpl.innerHTML=renderFacilityRow(ctx,model,update.state,model.spots[i]);
    patchUnit(row,tpl.content.firstElementChild as HTMLElement,update);
  }
  return true;
}

function patchLeftFacts(root:HTMLElement,model:NextAreaModel,mode:'chat'|'area'):boolean{
  const left=root.querySelector<HTMLElement>('[data-next-area-left]');
  if(!left)return false;
  const buttons=[...left.querySelectorAll<HTMLButtonElement>('[data-area]')];
  if(buttons.length!==model.destinations.length||buttons.some((b,i)=>b.dataset.area!==model.destinations[i].id||b.hasAttribute('data-locked')!==model.destinations[i].locked))return false;
  const storyRows=[...left.querySelectorAll<HTMLButtonElement>('[data-area-story-quick-enter]')];
  const stories=mode==='chat'?model.stories.slice(0,5):[];
  if(storyRows.length!==stories.length||storyRows.some((b,i)=>b.dataset.areaStoryQuickEnter!==stories[i].id))return false;
  const mapButtons=[...left.querySelectorAll<HTMLButtonElement>('[data-area-map-open],[data-area-map-open-collected]')];
  const mapId=mode==='chat'?(model.map?.areaId??(model.collectedMapIndex===undefined?undefined:String(model.collectedMapIndex))):undefined;
  if(mapId===undefined?mapButtons.length!==0:mapButtons.length!==1||(mapButtons[0].dataset.areaMapOpen??mapButtons[0].dataset.areaMapOpenCollected)!==mapId)return false;
  const hero=left.querySelector<HTMLButtonElement>('[data-area-workspace-open]');
  setDisabled(hero,!model.overviewAllowed||mode==='area');
  for(const [i,button] of buttons.entries()){
    const place=model.destinations[i];
    setAttr(button,'aria-disabled',String(place.current||place.locked));
    setText(button.querySelector('strong'),place.name);
    setText(button.querySelector('small'),place.current?'当前':place.locked?place.reason??'暂不可前往':place.method==='mapDirect'?'导览直达':place.method==='transit'?'交通':place.method==='visited'?'已探索通路':'相邻通路');
  }
  for(const [i,button] of storyRows.entries()){
    setDisabled(button,stories[i].blocked);setText(button.querySelector('strong'),stories[i].title);
  }
  setDisabled(mapButtons[0],model.map?.blocked??!!model.collectedMapBlocked);
  return true;
}
function patchCenterFacts(root:HTMLElement,ctx:UIContext,model:NextAreaModel,update:NextPageRefresh):boolean{
  const center=root.querySelector<HTMLElement>('[data-next-area-center]');
  if(!center)return false;
  const mapButtons=[...center.querySelectorAll<HTMLButtonElement>('[data-area-map-open],[data-area-map-open-collected]')];
  const expectedMap=model.map?.areaId??(model.collectedMapIndex===undefined?undefined:String(model.collectedMapIndex));
  if(expectedMap!==undefined?(mapButtons.length!==1||(mapButtons[0].dataset.areaMapOpen??mapButtons[0].dataset.areaMapOpenCollected)!==expectedMap):mapButtons.length!==0)return false;
  setDisabled(mapButtons[0],model.map?.blocked??!!model.collectedMapBlocked);
  const spot=model.spots.find(s=>s.id===update.state.nextAreaSpotId);
  if(spot)return false; // detailed growth uses the formal read-only preview and scoped patch
  const services=[...center.querySelectorAll<HTMLButtonElement>('[data-next-spot-focus]')];
  const stories=[...center.querySelectorAll<HTMLButtonElement>('[data-area-story-accept]')];
  if(services.length!==model.spots.length||services.some((b,i)=>b.dataset.nextSpotFocus!==model.spots[i].id)
    ||stories.length!==model.stories.length||stories.some((b,i)=>b.dataset.areaStoryAccept!==model.stories[i].id))return false;
  for(const button of services)setDisabled(button,!model.overviewAllowed);
  for(const [i,button] of stories.entries())setDisabled(button,model.stories[i].blocked);
  return true;
}
/** The classic chat owns its own updates; only mode/owner changes exchange the center subtree. */
export function refreshNextAreaPage(root:HTMLElement,ctx:UIContext,update:NextPageRefresh):NextAreaModel {
  if(update.route.kind==='contacts'){
    const scene=update.scene,change=scene?compareNextPlayScenes(update.previousScene,scene):undefined;
    const modeChanged=root.dataset.nextAreaMode!=='contacts';
    const parts:NextPagePart[]=modeChanged?['left','center','right']:[...new Set<NextPagePart>([...(update.parts??['left','center','right']),...(change?.chatChanged||change?.selectionChanged?['left','center','right'] as const:[])])];
    // The existing chat refresh owns the live stream; exchange the pane only on owner/channel entry.
    const thread=root.querySelector<HTMLElement>('[data-next-contact-thread]');
    const owner=update.state.workspace?.type==='contacts'?update.state.workspace.conversationVariantId??'':'';
    const includeChat=modeChanged||update.includeChat===true||thread?.dataset.nextContactThread!==owner;
    if(!includeChat&&parts.includes('center'))parts.splice(parts.indexOf('center'),1);
    const fragments=renderNextContactRegions(ctx,update.state,includeChat,parts);
    for(const part of parts){
      const region=root.querySelector<HTMLElement>('[data-next-area-'+part+']');
      if(part==='center'&&includeChat&&region){update.beforeRemove(region);region.innerHTML=fragments.center;update.bindRegion(region);}
      else updateRegion(region,fragments[part],update);
    }
    setText(root.querySelector('[data-next-game-hud] h1'),'通讯录');
    setAttr(root,'data-next-area-mode','contacts');setAttr(root,'data-next-area-id',fragments.areaId);setAttr(root,'data-next-area-focus','');
    return fragments.model;
  }
  const areaId=ctx.view.currentAreaId??'',mode=update.route.kind==='area'?'area':'chat',focusId=update.state.nextAreaSpotId??'';
  const change=update.scene?compareNextPlayScenes(update.previousScene,update.scene):undefined;
  const changedArea=change?.areaChanged??root.dataset.nextAreaId!==areaId;
  const changedMode=change?.modeChanged??root.dataset.nextAreaMode!==mode;
  const changedFocus=change?.focusChanged??root.dataset.nextAreaFocus!==focusId;
  const parts:NextPagePart[]=changedArea?['left','center','right']:[...new Set<NextPagePart>([...(update.parts??['left','center','right']),...(changedMode?['left','center','right'] as const:changedFocus?['center','right'] as const:[])])];
  const model=buildNextAreaModel(ctx,update.state,{parts});
  const title=model.area?.name??'当前区域';
  setText(root.querySelector('[data-next-game-hud] h1'),title);
  setText(root.querySelector('[data-next-area-chat-title]'),title);
  // Navigation within one Area changes selection/gates, not the entire facility ledger.
  if(!changedArea&&(update.factsOnly||changedMode||changedFocus)&&parts.includes('right')&&refreshRightFacts(root,ctx,model,update))parts.splice(parts.indexOf('right'),1);
  if(update.factsOnly&&!changedArea&&!changedMode&&!changedFocus){
    if(parts.includes('left')&&patchLeftFacts(root,model,mode))parts.splice(parts.indexOf('left'),1);
    // A focused card's standard controls can have their own dynamic eligibility.
    // Its panel alone is reprojected if explicitly requested; not the entire Play tree.
    if(parts.includes('center')&&(mode==='chat'||patchCenterFacts(root,ctx,model,update)))parts.splice(parts.indexOf('center'),1);
  }
  const shouldChat=mode==='chat'&&(changedMode||update.includeChat===true);
  if(mode==='chat'&&!shouldChat&&parts.includes('center'))parts.splice(parts.indexOf('center'),1);
  if(parts.length){
    const fragments=renderNextAreaRegionsFromModel(ctx,update.state,update.route,model,shouldChat,parts);
    for(const part of parts){
      const region=root.querySelector<HTMLElement>('[data-next-area-'+part+']');
      if(part==='center'&&shouldChat&&region){
        // A newly entered chat owns new markup and the original classic bindings.
        // A compatible tag/action name alone must not preserve an old context's listeners.
        const next=region.ownerDocument.createElement('template');next.innerHTML=fragments.center;
        update.beforeRemove(region);region.replaceChildren(next.content);update.bindRegion(region);
      }else updateRegion(region,fragments[part],update,changedArea);
    }
  }
  setAttr(root,'data-next-area-id',areaId);setAttr(root,'data-next-area-mode',mode);setAttr(root,'data-next-area-focus',focusId);
  return model;
}