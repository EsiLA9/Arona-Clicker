import type { UIContext } from '../../runtime/context';
import type { NextPageRefresh } from '../../workspace/game-page-contracts';
import { renderFacilityRow,facilityServiceStamp,facilityFactShape,facilityPurchaseFacts,facilityOutput,renderSpotPurchaseActions,renderAreaAppearances } from './next-area-page';
import type { NextAreaModel,NextAreaSpot } from './next-area-model';
import { patchUnit,patchChild,sameSlots,setText,setAttr,setDisabled,setHidden } from '../../workspace/next-region-patch';

/** Left Hero and center panorama outlive their independent controls/content. */
export function patchAreaSections(current:HTMLElement,next:HTMLElement,update:NextPageRefresh):boolean{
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
  if(old.className!==row.className)old.className=row.className;
  patchUnit(head,nextHead,update);
  const actions=old.querySelector<HTMLElement>(':scope > .next-area-facility-actions'),nextActions=row.querySelector<HTMLElement>(':scope > .next-area-facility-actions');
  if(actions&&nextActions)patchUnit(actions,nextActions,update);
  else if(actions){update.beforeRemove(actions);actions.remove();}
  else if(nextActions){old.append(nextActions);update.bindRegion(nextActions);}
  return old;
}
export function patchRightLedger(current:HTMLElement,next:HTMLElement,update:NextPageRefresh):boolean{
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
  if(row.querySelector('[data-map-entry-open]'))return false;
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
export function refreshRightFacts(root:HTMLElement,ctx:UIContext,model:NextAreaModel,update:NextPageRefresh):boolean{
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

export function patchLeftFacts(root:HTMLElement,model:NextAreaModel,mode:'chat'|'area'):boolean{
  const left=root.querySelector<HTMLElement>('[data-next-area-left]');
  if(!left)return false;
  const buttons=[...left.querySelectorAll<HTMLButtonElement>('[data-area]')];
  if(buttons.length!==model.destinations.length||buttons.some((b,i)=>b.dataset.area!==model.destinations[i].id||b.hasAttribute('data-locked')!==model.destinations[i].locked||(b.dataset.nextAreaNavArt??'')!==(model.destinations[i].fallbackArt??'')))return false;
  const storyRows=[...left.querySelectorAll<HTMLButtonElement>('[data-area-story-quick-enter]')];
  const stories=mode==='chat'?model.stories.filter(story=>!story.spotId).slice(0,5):[];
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
export function patchCenterFacts(root:HTMLElement,ctx:UIContext,model:NextAreaModel,update:NextPageRefresh):boolean{
  const center=root.querySelector<HTMLElement>('[data-next-area-center]');
  if(!center)return false;
  const mapButtons=[...center.querySelectorAll<HTMLButtonElement>('[data-area-map-open],[data-area-map-open-collected]')];
  const expectedMap=model.map?.areaId??(model.collectedMapIndex===undefined?undefined:String(model.collectedMapIndex));
  if(expectedMap!==undefined?(mapButtons.length!==1||(mapButtons[0].dataset.areaMapOpen??mapButtons[0].dataset.areaMapOpenCollected)!==expectedMap):mapButtons.length!==0)return false;
  setDisabled(mapButtons[0],model.map?.blocked??!!model.collectedMapBlocked);
  const spot=model.spots.find(s=>s.id===update.state.nextAreaSpotId);
  if(spot||update.state.nextAreaEnhancementId)return false; // detail uses formal current quotes and the scoped patch
  const appearance=center.querySelector<HTMLElement>('.next-area-appearances');
  const appearanceMarkup=renderAreaAppearances(ctx,model.area);
  if(!!appearance!==!!appearanceMarkup)return false;
  if(appearance){const fresh=center.ownerDocument.createElement('template');fresh.innerHTML=appearanceMarkup;patchUnit(appearance,fresh.content.firstElementChild as HTMLElement,update);}
  const services=[...center.querySelectorAll<HTMLButtonElement>('[data-next-spot-focus]')];
  const stories=[...center.querySelectorAll<HTMLButtonElement>('[data-area-story-accept]')];
  const offers=[...model.spots.flatMap(spot=>model.stories.filter(story=>story.spotId===spot.id)),...model.stories.filter(story=>!story.spotId)];
  if(services.length!==model.spots.length||services.some((b,i)=>b.dataset.nextSpotFocus!==model.spots[i].id)
    ||stories.length!==offers.length||stories.some((b,i)=>b.dataset.areaStoryAccept!==offers[i].id||b.dataset.areaStoryEntry!==offers[i].entryId||b.dataset.areaStorySpot!==offers[i].spotId))return false;
  for(const [i,button] of services.entries()){
    const spot=model.spots[i],card=button.closest<HTMLElement>('.next-area-gallery-card');
    const level=card?.querySelector('[data-next-spot-level]');
    if(!card||card.dataset.galleryServices!==facilityServiceStamp(ctx,spot)||Boolean(level)!==(spot.level!==undefined))return false;
    const links=card.querySelector('fieldset');
    if(links)links.disabled=!model.overviewAllowed;
    const expectedOwner=spot.utilityKnown?spot.id:'';
    if((card.dataset.nextVisualOwnerId??'')!==expectedOwner)return false;
    setDisabled(button,!model.overviewAllowed);
    setText(card.querySelector('[data-next-spot-name]'),spot.name);
    if(level)setText(level,'Lv.'+spot.level);
    setText(card.querySelector('.next-area-gallery-desc'),spot.description||(spot.utilityKnown?'区域服务':'效用尚未揭示'));
    setText(card.querySelector('[data-next-gallery-output]'),facilityOutput(ctx,spot)||spot.status);
    const controls=card.querySelector<HTMLElement>('[data-next-spot-purchase-actions]');
    if(!controls)return false;
    const fresh=document.createElement('template');fresh.innerHTML=renderSpotPurchaseActions(ctx,spot);
    patchUnit(controls,fresh.content.firstElementChild as HTMLElement,update);
  }
  for(const [i,button] of stories.entries()){
    setDisabled(button,offers[i].blocked);
    setText(button.querySelector('strong'),offers[i].title);
  }
  return true;
}
