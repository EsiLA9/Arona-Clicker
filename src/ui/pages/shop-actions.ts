import type { GameCommands } from '../../arona-clicker/contracts/runtime/runtime';
import type { ShopQueryPort } from '../../arona-clicker/contracts/economy/shop-query';
import type { ToastLevel } from '../components/shared/toast';
import type { CommerceLabels } from '../controller/commerce-feedback';
import type { ShopWorkspaceState } from '../workspace/workspace-state';
import { escapeHtml } from '../runtime/context';
import { commerceLedgerFeedback, commerceRejected, commerceUnknown } from '../controller/commerce-feedback';
import { installNextShopOffer, nextShopShownOffer } from '../components/inventory/next-shop-page';

export interface ShopActionPort {
  readonly root: HTMLElement;
  currentShop(): ShopWorkspaceState | undefined;
  labels(): CommerceLabels;
  checkout: GameCommands['checkoutShop'];
  getShop: ShopQueryPort['getShop'];
  availability: ShopQueryPort['availability'];
  toast(text:string, level?:ToastLevel):void;
  reportProblem?(error:unknown):void;
  requestRefresh(hosts:readonly string[], reason:string):void;
  flush():void;
  leave():void;
}
export const SHOP_REGION_HOST_IDS=['leftPanel.shop.feed','centerPanel.shop.catalog','rightPanel.shop.settlement'] as const;
type Offer=NonNullable<ShopWorkspaceState['displayedOffer']>;
/** A rendered offer owns exactly one explicit submission. No view re-quotes on click. */
export function settleShownShopOffer(ctrl:ShopActionPort,w:ShopWorkspaceState,shown:Offer,owned:()=>boolean):void{
  if(w.checkoutSubmitting||w.checkoutUnconfirmed||shown.revision!==w.session.revision||!owned())return;
  const ctx=ctrl.labels();
  const entries=ctrl.getShop(w.shopId)?.entries;
  w.checkoutSubmitting=true;
  try{
    const result=ctrl.checkout(shown.confirmation);
    // Formal settlement belongs to the original visit, not the DOM that submitted it.
    // A synchronous observation may already have retired the originating root.
    if(result.status!=='committed'){
      if(shown.revision!==w.session.revision)return;
      const message=result.status==='indeterminate'?commerceUnknown(result):commerceRejected(ctx,'结算',result.reason,result.detail?.quote.payment);
      if(result.status==='indeterminate')w.checkoutUnconfirmed=message;
      w.feed.push({kind:'error',text:message});
      if(owned())ctrl.toast(escapeHtml(message),result.status==='indeterminate'?'info':'error');
      return;
    }
    if(result.replayed)return;
    if(w.session.revision===shown.revision)w.session.clear();
    const lines=result.result.lines.map(line=>`${entries?.find(entry=>entry.id===line.entryId)?.name??line.entryId} ×${line.quantity}`+
      (line.remaining===null?'':`（余量 ${line.remaining}）`));
    const message=['购买完成',...lines,commerceLedgerFeedback(ctx,result.result.ledger),
      ...(result.notificationWarnings.length ? ['交易已入账，部分通知未送达'] : [])].join(' · ');
    w.feed.push({kind:'checkout',text:message});
    if(owned())ctrl.toast('购买完成 · '+escapeHtml(`${result.result.lines.length} 种商品`),'success');
  }finally{
    w.checkoutSubmitting=false;
    if(owned())try{ctrl.requestRefresh(SHOP_REGION_HOST_IDS,'shop.checkout');ctrl.flush();}
    catch(error){ctrl.reportProblem?.(error);ctrl.toast('交易已完成，请重新打开商店查看最新结果。','info');}
  }
}

/** Next shop has one delegated listener set for this physical view and the actual ShopSession. */
export function bindNextShopActions(ctrl:ShopActionPort,root:HTMLElement):()=>void{
  const w=ctrl.currentShop();
  if(w?.type!=='shop')return ()=>{};
  const life=new AbortController();
  const owned=()=>!life.signal.aborted&&root.isConnected&&ctrl.root.contains(root)&&ctrl.currentShop()===w;
  const refresh=(reason:string)=>{
    if(!owned())return;
    ctrl.requestRefresh(SHOP_REGION_HOST_IDS,reason);
    ctrl.flush();
  };
  const bad=()=>ctrl.toast('请输入 1 到 999 的整数件数。','error');
  const number=(value:string)=>{const n=Number(value);return Number.isSafeInteger(n)&&n>=1&&n<=999?n:undefined;};
  const selected=()=>root.querySelector<HTMLInputElement>('[data-next-shop-quantity]');
  installNextShopOffer(root,w);
  root.addEventListener('input',event=>{
    const input=event.target;
    if(!owned()||!(input instanceof HTMLInputElement)||!input.matches('[data-next-shop-quantity]'))return;
    const count=number(input.value);if(count!==undefined)w.detailQuantity=count;
  },{signal:life.signal});
  root.addEventListener('change',event=>{
    const input=event.target;
    if(!owned()||w.checkoutSubmitting||!(input instanceof HTMLInputElement)||!input.matches('[data-next-shop-cart-quantity]'))return;
    const id=input.dataset.nextShopCartQuantity,count=number(input.value);
    if(!id||!w.session.lines().some(line=>line.entryId===id))return;
    if(count===undefined||!w.session.setQuantity(id,count)){bad();refresh('shop.quantity-invalid');return;}
    refresh('shop.quantity');
  },{signal:life.signal});
  root.addEventListener('click',event=>{
    const button=event.target instanceof Element?event.target.closest<HTMLButtonElement>('button'):null;
    if(!owned()||!button||!root.contains(button)||button.disabled||w.checkoutSubmitting)return;
    if(button.hasAttribute('data-next-shop-leave')){ctrl.leave();return;}
    if(button.hasAttribute('data-next-shop-basket')){
      w.rightMode=w.rightMode==='basket'?'detail':'basket';
      refresh('shop.basket-view');return;
    }
    const id=button.dataset.nextShopSelect;
    if(id!==undefined){
      if(id!==w.selectedEntryId){w.selectedEntryId=id;w.detailQuantity=1;}
      w.rightMode='detail';refresh('shop.select');return;
    }
    if(button.hasAttribute('data-next-shop-clear')){
      w.session.clear();refresh('shop.clear');return;
    }
    const remove=button.dataset.nextShopRemove;
    if(remove!==undefined){if(w.session.remove(remove))refresh('shop.remove');return;}
    const add=button.dataset.nextShopAdd;
    if(add!==undefined){
      if(w.checkoutUnconfirmed||add!==w.selectedEntryId||ctrl.availability(w.shopId,w.spotId,add,w.functionalityId)?.status!=='available')return;
      const count=number(selected()?.value??''),old=w.session.lines().find(row=>row.entryId===add)?.quantity??0;
      if(count===undefined||!w.session.setQuantity(add,old+count)){bad();return;}
      w.detailQuantity=count;refresh('shop.add');return;
    }
    if(button.hasAttribute('data-next-shop-checkout')){
      const shown=nextShopShownOffer(button);
      if(shown)settleShownShopOffer(ctrl,w,shown,owned);
    }
  },{signal:life.signal});
  return ()=>life.abort();
}
