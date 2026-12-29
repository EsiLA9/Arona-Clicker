import {resourceCoins} from '../../../arona-clicker/content/other-pics';
import {renderCatalogPicture} from '../shared/catalog-picture';
import {renderOverlayScrollbar,renderOverlayViewport} from '../../interaction/overlay-scrollbar';
import {spotFallback,renderFallbackArt} from '../world/entity-fallback-art';
import {captureNextScrolls,restoreNextScrolls,createNextScrollMemory,nextScrollOwner} from '../../workspace/next-scroll';
import type { UIContext } from '../../runtime/context';
import type { PanelState } from '../../workspace/panel-state';
type ShopPageState = Pick<PanelState, 'workspace'>;

import type { ShopWorkspaceState } from '../../workspace/workspace-state';
import type { NextPageRefresh } from '../../workspace/game-page-contracts';
import type { ShopEntryAvailability, ShopQuote } from '../../../arona-clicker/contracts/economy/shop-query';
import type { ShopEntryDef } from '../../../data-services/contracts/shop';
import type { PaymentRow } from '../../../arona-clicker/contracts/economy/payment';
import { renderNextGameHud } from '../shared/next-game-hud';
import { renderNextItemArt, renderNextItemTile } from './next-item-grid';
import { buildNextItemIconStack,buildNextVisualStacks,type NextVisualStack,type NextPageVisualModel } from '../world/next-visual-layers';
import { getSpotReveal } from '../tooltip/tooltip';
import { resolveEntityPresentation } from '../presentation/entity-presentation';
import { accountLabel, commerceReason } from '../../controller/commerce-feedback';
import { exactPrice } from './shop';
import { patchUnit } from '../../workspace/next-region-patch';

type EntryView={entry:ShopEntryDef;availability:ShopEntryAvailability;price:readonly PaymentRow[]|null;cartQuantity:number};
type ShopView=ReturnType<typeof project>;
type ShownOffer=NonNullable<ShopWorkspaceState['displayedOffer']>;
const offers=new WeakMap<HTMLButtonElement,ShownOffer>();
export function nextShopShownOffer(button:HTMLButtonElement):ShownOffer|undefined{return offers.get(button);}
export function installNextShopOffer(root:HTMLElement,workspace:ShopWorkspaceState):void{
  const button=root.querySelector<HTMLButtonElement>('[data-next-shop-checkout]');
  if(button&&workspace.displayedOffer)offers.set(button,workspace.displayedOffer);
  else if(button)offers.delete(button);
}

function project(ctx:UIContext,w:ShopWorkspaceState){
  const shop=ctx.game.shopService.getShop(w.shopId),spot=ctx.game.world.spots.get(w.spotId);
  const active=!!spot&&spot.areaId===ctx.view.currentAreaId&&ctx.game.spotFunctionalitySystem.actionsOf(spot,ctx.game.state,getSpotReveal(ctx,spot).utilityKnown)
    .filter(row=>row.ready&&row.definition.kind==='shop'&&row.definition.shopId===w.shopId&&(w.functionalityId===undefined||row.definition.id===w.functionalityId)).length===1;
  const cart=w.session.lines(),counts=new Map(cart.map(row=>[row.entryId,row.quantity]));
  const entries:EntryView[]=[];
  if(shop&&active)for(const entry of shop.entries){
    const section=entry.sectionId?shop.sections?.find(row=>row.id===entry.sectionId):undefined;
    if(entry.sectionId&&(!section||section.condition&&!ctx.game.conditionSystem.evaluateGroup(section.condition,ctx.game.state)))continue;
    const availability=ctx.game.shopService.availability(w.shopId,w.spotId,entry.id,w.functionalityId);
    if(!availability||availability.status==='hidden')continue;
    entries.push({entry,availability,price:ctx.game.shopService.unitPrice(w.shopId,w.spotId,entry.id,w.functionalityId),cartQuantity:counts.get(entry.id)??0});
  }
  const selected=entries.find(row=>row.entry.id===w.selectedEntryId)??entries[0];
  if(w.selectedEntryId!==selected?.entry.id){w.selectedEntryId=selected?.entry.id;w.detailQuantity=1;}
  const hero=spot&&active?resolveEntityPresentation(ctx,'spot',spot.id):undefined;
  const area=spot&&active?ctx.game.world.areas.get(spot.areaId):undefined;
  return {shop:active?shop:undefined,spot:active?spot:undefined,active,area,hero,cart:active?cart:[],entries,selected,total:active?cart.reduce((sum,row)=>sum+row.quantity,0):0,w};
}
const itemId=(row:EntryView)=>row.entry.offer.type==='item'?row.entry.offer.itemId:undefined;
const part=(entry:ShopEntryDef,detail=false)=>(detail?'shop-detail:':'shop-grid:')+entry.id;
function heroStack(ctx:UIContext,v:ShopView):NextVisualStack|undefined{
  if(!v.spot||!v.active)return;
  const shopArt=v.shop?.theme?buildNextVisualStacks(ctx,{kind:'spot',id:v.spot.id},v.shop.theme)[0]:undefined;
  if(shopArt?.layers.length||shopArt?.cleared)return {...shopArt,part:'shop-cover'};
  const own=buildNextVisualStacks(ctx,{kind:'spot',id:v.spot.id},v.hero?.theme??v.spot.theme,'default',v.spot.iconPicId)[0];
  if(own?.layers.length||own?.cleared)return {...own,part:'shop-cover'};
  if(v.area){
    const area=buildNextVisualStacks(ctx,{kind:'area',id:v.area.id},resolveEntityPresentation(ctx,'area',v.area.id)?.theme??v.area.theme,'default',v.area.coverPicId)[0];
    if(area)return {...area,part:'shop-cover'};
  }
  return own?{...own,part:'shop-cover'}:undefined;
}
function visuals(ctx:UIContext,v:ShopView):NextPageVisualModel{
  const sources:NextVisualStack[]=[],hero=heroStack(ctx,v);
  if(hero)sources.push(hero);
  for(const row of v.entries){
    const id=itemId(row),stack=id&&buildNextItemIconStack(ctx,id,part(row.entry));
    if(stack)sources.push(stack);
  }
  if(v.selected&&v.w.rightMode!=='basket'){
    const id=itemId(v.selected),stack=id&&buildNextItemIconStack(ctx,id,part(v.selected.entry,true));
    if(stack)sources.push(stack);
  }
  return {sources};
}
export function nextShopVisualModel(ctx:UIContext,state:ShopPageState):NextPageVisualModel{
  return state.workspace?.type==='shop'?visuals(ctx,project(ctx,state.workspace)):{sources:[]};
}
const status=(v:EntryView)=>v.availability.status==='sold-out'?'售罄':v.availability.status==='locked'?'未满足条件':'可购买';
const remaining=(v:EntryView)=>v.availability.stockRemaining===null?'库存不限':'余量 '+v.availability.stockRemaining;
const priceText=(ctx:UIContext,v:EntryView)=>v.price===null?'报价不可用':v.price.filter(row=>row.flow==='debit').map(row=>exactPrice(row.unit,row.quantity)+' '+accountLabel(ctx,row.account)).join(' · ')||'免费';
const shortPrice=(ctx:UIContext,v:EntryView)=>{
  if(v.availability.status!=='available')return status(v);
  if(v.price===null)return '待报价';
  const rows=v.price.filter(row=>row.flow==='debit');
  return rows.length===0?'免费':rows.length===1?exactPrice(rows[0].unit,rows[0].quantity):'多项支付';
};
const resourceArt=(ctx:UIContext)=>'<span class="next-item-art">'+renderCatalogPicture(ctx,resourceCoins,'class="next-item-fallback-art" aria-hidden="true"')+'</span>';
function renderHero(ctx:UIContext,v:ShopView):string{
  const e=ctx.escapeHtml,stack=heroStack(ctx,v),name=v.shop?.name??'商店';
  const fallback=v.spot&&v.active?spotFallback(v.spot,ctx.world.effectiveSpotTags(v.spot.id,ctx.game.state.spotTagOverrides)):'spot:shop';
  return `<div class="next-shop-left-body overlay-scrollbar__viewport overlay-scrollbar__fill" data-ui-key="shop-hero:${e(v.w.spotId)}">
    <div class="next-area-hero next-shop-hero"${v.spot&&v.active?` data-next-visual-owner-kind="spot" data-next-visual-owner-id="${e(v.spot.id)}" data-next-visual-owner-host="card"`:''}>
      <span class="next-area-image-slot next-area-image-slot--area" data-next-typed-fallback${stack?` data-next-image-part="shop-cover" data-next-image-entity="${e(stack.entity.kind+':'+stack.entity.id)}" data-next-image-fallback="${fallback}"`:''}>${renderFallbackArt(fallback,'banner',stack?undefined:ctx.game.pics)}</span>
      <div class="next-area-hero-open"><span><small>${e(v.area?.name??'区域商店')}</small><strong>${e(name)}</strong></span></div>
      <div class="next-area-corner"><button type="button" class="next-area-small" data-next-shop-leave data-next-wave-navigation><span>‹ 返回区域</span></button></div>
    </div>
    <div class="next-shop-left-continuation"><small>当前位置</small><strong>${e(v.hero?.name??v.spot?.name??'店铺')}</strong>${v.shop?.description?`<p>${e(v.shop.description)}</p>`:''}</div>
  </div>`;
}
function renderTile(ctx:UIContext,v:ShopView,row:EntryView):string{
  const id=itemId(row),item=id?ctx.game.registry.items.get(id):undefined,e=ctx.escapeHtml;
  return renderNextItemTile(ctx,{key:'shop-entry:'+row.entry.id,pieceId:'shop-entry:'+row.entry.id,name:row.entry.name,rarity:item?.rarity,
    quantity:row.cartQuantity?'篮 '+row.cartQuantity:'',meta:shortPrice(ctx,row),selected:v.selected===row,
    art:id?renderNextItemArt(ctx,item,part(row.entry)):resourceArt(ctx),
    actionAttrs:'data-next-shop-select="'+e(row.entry.id)+'"',ownerAttrs:'data-next-shop-entry="'+e(row.entry.id)+'" data-next-shop-status="'+e(row.availability.status)+'"'});
}
function renderCatalog(ctx:UIContext,v:ShopView):string{
  const e=ctx.escapeHtml,section=(id:string,name?:string,description?:string)=>{
    const rows=v.entries.filter(row=>(row.entry.sectionId??'')===id);
    return rows.length?`<section class="next-shop-section" data-ui-key="section:${e(id)}">${name?`<header><h3>${e(name)}</h3>${description?`<small>${e(description)}</small>`:''}</header>`:''}<div class="next-item-grid">${rows.map(row=>renderTile(ctx,v,row)).join('')}</div></section>`:'';
  };
  return `<div class="next-shop-catalog" data-ui-key="shop-catalog">${(v.shop?.sections??[]).map(row=>section(row.id,row.name,row.description)).join('')+section('')||'<div class="next-inventory-empty"><h3>暂无可见商品</h3><p>请核对设施与商店的开放情况。</p></div>'}</div>`;
}
function renderDetail(ctx:UIContext,v:ShopView):string{
  const row=v.selected,e=ctx.escapeHtml;
  if(!row)return '<article class="next-shop-empty" data-ui-key="shop-empty"><h3>未选择商品</h3><p>从中间商品方格选择一项。</p></article>';
  const item=row.entry.offer.type==='item'?ctx.game.registry.items.get(row.entry.offer.itemId):undefined,offer=row.entry.offer;
  const contents=offer.type==='item'?ctx.formatNumber(offer.amount)+' × '+ctx.nameOf('item',offer.itemId):ctx.nameOf('resource',offer.resourceId)+' · 按实际报价交付';
  const held=offer.type==='item'?'持有 '+ctx.formatNumber(ctx.view.inventory[offer.itemId]??0):'余额 '+ctx.formatNumber(ctx.view.resources[offer.resourceId]??0);
  return `<article class="next-inventory-detail next-shop-detail" data-ui-key="shop-detail:${e(row.entry.id)}" data-next-motion-piece="shop-detail:${e(row.entry.id)}">
    <div class="next-inventory-art" data-item-rarity="${e(item?.rarity??'unknown')}">${offer.type==='item'?renderNextItemArt(ctx,item,part(row.entry,true)):resourceArt(ctx)}</div>
    <div class="next-inventory-heading"><small>${e(status(row)+' · '+remaining(row))}</small><h2>${e(row.entry.name)}</h2><strong>${e(held)}</strong></div>
    ${row.entry.description||item?.description?`<p>${e(row.entry.description??item?.description??'')}</p>`:''}
    <section><small>每份内容</small><strong>${e(contents)}</strong><small>每份价格</small><strong data-next-shop-unit-price>${e(priceText(ctx,row))}</strong>${row.entry.purchase?.maxPerCheckout?`<small>单次最多 ${row.entry.purchase.maxPerCheckout} 份</small>`:''}</section>
    <label class="next-shop-quantity">购买份数<input type="number" inputmode="numeric" min="1" max="999" step="1" data-next-shop-quantity value="${v.w.detailQuantity??1}"></label>
    <button type="button" class="next-area-small next-shop-main-action" data-next-shop-add="${e(row.entry.id)}"${row.availability.status!=='available'||v.w.checkoutSubmitting||v.w.checkoutUnconfirmed?' disabled':''}><span>加入购物篮</span></button>
    <small>${row.cartQuantity?'购物篮已有 '+row.cartQuantity+' 份':row.availability.status==='available'?'结算前可以在购物篮调整数量。':e(status(row))}</small>
  </article>`;
}
function renderQuote(ctx:UIContext,quote:ShopQuote|null):string{
  const e=ctx.escapeHtml,rows=quote?.payment?.accounts??[];
  return `<section class="next-shop-quote"><h3>整篮结算报价</h3>${rows.map(r=>`<div class="next-shop-account"><strong>${e(accountLabel(ctx,r.account))}</strong><dl><div><dt>余额</dt><dd>${e(exactPrice(r.before))}</dd></div>${r.debit.units!=='0'?`<div><dt>应付</dt><dd>${e(exactPrice(r.debit))}</dd></div>`:''}${r.credit.units!=='0'?`<div><dt>获得</dt><dd>${e(exactPrice(r.credit))}</dd></div>`:''}${r.missing.units!=='0'?`<div class="next-shop-shortage"><dt>缺口</dt><dd>${e(exactPrice(r.missing))}</dd></div>`:''}</dl>${r.capacityExceeded?'<small class="next-shop-shortage">超过背包容量</small>':''}</div>`).join('')||'<small>暂无支付项。</small>'}
    <p class="${quote?.status==='blocked'?'next-shop-shortage':''}">${quote?.status==='ready'?'核对以上价格后确认结算':quote?.status==='blocked'?e(commerceReason(quote.reason)):'购物篮为空'}</p></section>`;
}
function renderBasket(ctx:UIContext,v:ShopView):string{
  const e=ctx.escapeHtml,w=v.w;
  if(!v.active){w.displayedOffer=undefined;return '<p>该商店入口当前不可用，请返回。</p>';}
  const quote=v.cart.length?ctx.game.shopService.quote({shopId:w.shopId,spotId:w.spotId,functionalityId:w.functionalityId,lines:v.cart}):null;
  w.displayedOffer=quote?.status==='ready'&&!w.checkoutSubmitting&&!w.checkoutUnconfirmed?{revision:w.session.revision,confirmation:{accepted:quote.terms}}:undefined;
  return `<article class="next-shop-basket" data-ui-key="shop-basket">
    <div class="next-shop-basket-heading"><h3>购物篮 · ${v.total} 份</h3><button type="button" class="next-area-small" data-next-shop-clear${!v.cart.length||w.checkoutSubmitting?' disabled':''}><span>清空</span></button></div>
    ${v.cart.map(line=>{
      const entry=v.entries.find(row=>row.entry.id===line.entryId),name=v.shop?.entries.find(row=>row.id===line.entryId)?.name??line.entryId;
      return `<div class="next-shop-cart-line" data-ui-key="line:${e(line.entryId)}"><strong>${e(name)}</strong><small>${entry?e(status(entry)+' · '+remaining(entry)):'当前商品不可用'}</small><label>份数 <input type="number" min="1" max="999" step="1" inputmode="numeric" data-next-shop-cart-quantity="${e(line.entryId)}" value="${line.quantity}"${w.checkoutSubmitting?' disabled':''}></label><button type="button" class="next-area-small" data-next-shop-remove="${e(line.entryId)}"${w.checkoutSubmitting?' disabled':''}><span>移除</span></button></div>`;
    }).join('')||'<p>购物篮还没有商品。可点击商品方格返回详情。</p>'}
    ${renderQuote(ctx,quote)}
    <button type="button" class="next-area-small next-shop-main-action" data-next-shop-checkout data-ui-key="checkout:${w.session.revision}:${w.displayedOffer?.confirmation.accepted.stamp.decisionId??'blocked'}"${w.displayedOffer?'':' disabled'}><span>确认整篮结算</span></button>
    ${w.checkoutUnconfirmed?'<p class="next-shop-shortage">'+e(w.checkoutUnconfirmed)+'</p>':''}
  </article>`;
}
function renderInspector(ctx:UIContext,v:ShopView):string{
  if(v.w.rightMode!=='basket'){v.w.displayedOffer=undefined;return renderDetail(ctx,v);}
  return renderBasket(ctx,v);
}
function renderFooter(ctx:UIContext,v:ShopView):string{
  const notice=v.active?v.w.feed.filter(row=>row.kind==='checkout'||row.kind==='error').at(-1):undefined;
  return `<div class="next-shop-footer-body" data-ui-key="shop-footer">${notice?`<p role="status" class="next-shop-notice ${notice.kind==='error'?'next-shop-shortage':''}">${ctx.escapeHtml(notice.text)}</p>`:''}
    <button type="button" class="next-area-small" data-next-shop-basket aria-pressed="${v.w.rightMode==='basket'}"><span>${v.w.rightMode==='basket'?'查看商品详情':'购物篮'} · ${v.total} 份</span></button>
  </div>`;
}
export function renderNextShopPage(ctx:UIContext,state:ShopPageState):string{
  if(state.workspace?.type!=='shop')return '<main class="next-area-page">商店不可用</main>';
  const v=project(ctx,state.workspace);
  return `<main class="next-area-page next-shop-page" data-next-shop-page>
    ${renderNextGameHud(v.shop?.name??'商店',{back:{label:'返回区域',attrs:'data-next-shop-leave data-next-wave-navigation'}})}
    <div class="next-area-layout next-shop-layout">
      <aside class="next-area-column next-shop-left" data-next-shop-left data-next-motion-clip="shop-left">${renderOverlayScrollbar(renderHero(ctx,v))}</aside>
      <section class="next-area-column" data-next-motion-clip="shop-center"><header class="next-shop-bar"><strong>商品目录</strong><small data-next-shop-count>${v.entries.length} 项</small></header>${renderOverlayViewport('next-inventory-grid-scroll','data-next-shop-grid-scroll data-next-motion-clip="shop-grid"',renderCatalog(ctx,v))}</section>
      <aside class="next-area-column" data-next-motion-clip="shop-right"><header class="next-shop-bar"><strong data-next-shop-heading>${v.w.rightMode==='basket'?'购物篮':'商品详情'}</strong></header>${renderOverlayViewport('next-shop-inspector','data-next-shop-detail data-next-motion-clip="shop-detail"',renderInspector(ctx,v))}<footer class="next-shop-footer" data-next-shop-footer>${renderFooter(ctx,v)}</footer></aside>
    </div>
  </main>`;
}
const shopPositions=createNextScrollMemory<ShopWorkspaceState>();
const shopScrollSelector='.next-shop-left-body,[data-next-shop-grid-scroll],[data-next-shop-detail]';
function shopPosition(node:HTMLElement):string{
  return node.hasAttribute('data-next-shop-detail')?'detail:'+(node.firstElementChild as HTMLElement|undefined)?.dataset.uiKey:node.hasAttribute('data-next-shop-grid-scroll')?'grid':'left';
}
export function bindNextShopPositions(root:HTMLElement,source:ShopWorkspaceState|undefined,owner:string):()=>void{
  if(!source)return ()=>{};
  const positions=shopPositions(source,owner);restoreNextScrolls(root,positions,shopPosition,shopScrollSelector);
  return ()=>captureNextScrolls(root,positions,shopPosition,shopScrollSelector);
}
const parsed=(root:HTMLElement,markup:string)=>{const box=root.ownerDocument.createElement('div');box.innerHTML=markup;return box.firstElementChild as HTMLElement;};
export function refreshNextShopPage(root:HTMLElement,ctx:UIContext,update:NextPageRefresh):NextPageVisualModel{
  const w=update.state.workspace;
  if(w?.type!=='shop')return {sources:[]};
  const v=project(ctx,w),positions=shopPositions(w,nextScrollOwner(ctx.game));
  captureNextScrolls(root,positions,shopPosition,shopScrollSelector);
  // Local painting may update a whole component, but never replaces the page,
  // its scroll owners, or unaffected keyed product tiles.
  for(const [selector,markup] of [
    ['[data-next-shop-left]',()=>renderHero(ctx,v)],
    ['[data-next-shop-grid-scroll]',()=>renderCatalog(ctx,v)],
    ['[data-next-shop-detail]',()=>renderInspector(ctx,v)],
    ['[data-next-shop-footer]',()=>renderFooter(ctx,v)],
  ] as const){
    const parent=root.querySelector<HTMLElement>(selector),live=(selector==='[data-next-shop-left]'?parent?.querySelector('.next-shop-left-body'):parent?.firstElementChild) as HTMLElement|undefined;
    if(!parent||!live)continue;
    const target=parsed(root,markup());
    if(live.dataset.uiKey!==target.dataset.uiKey){update.beforeRemove(live);live.replaceWith(target);}
    else patchUnit(live,target,update);
  }
  const title=root.querySelector('[data-next-shop-heading]'),count=root.querySelector('[data-next-shop-count]'),hudTitle=root.querySelector('[data-next-hud-title]');
  if(hudTitle)hudTitle.textContent=v.shop?.name??'商店';
  if(title)title.textContent=w.rightMode==='basket'?'购物篮':'商品详情';
  if(count)count.textContent=v.entries.length+' 项';
  restoreNextScrolls(root,positions,shopPosition,shopScrollSelector,true);
  installNextShopOffer(root,w);
  return visuals(ctx,v);
}
