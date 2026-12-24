import type { UIController } from './controller';
import type { ShopWorkspaceState } from '../components/shared/app-shell';
import { createUIContext, escapeHtml } from '../runtime/context';
import { commerceLedgerFeedback, commerceRejected, commerceUnknown } from './commerce-feedback';
import { installNextShopOffer, nextShopShownOffer } from '../components/inventory/next-shop-page';

const hosts=['leftPanel.shop.feed','centerPanel.shop.catalog','rightPanel.shop.settlement'] as const;
type Offer=NonNullable<ShopWorkspaceState['displayedOffer']>;
/** A rendered offer owns exactly one explicit submission. No view re-quotes on click. */
export function settleShownShopOffer(ctrl:UIController,w:ShopWorkspaceState,shown:Offer,owned:()=>boolean):void{
  if(w.checkoutSubmitting||w.checkoutUnconfirmed||shown.revision!==w.session.revision||!owned())return;
  const ctx=createUIContext(ctrl.game);
  w.checkoutSubmitting=true;
  try{
    const result=ctrl.commands.checkoutShop(shown.confirmation);
    if(!owned())return;
    if(result.status!=='committed'){
      if(shown.revision!==w.session.revision)return;
      const message=result.status==='indeterminate'?commerceUnknown(result):commerceRejected(ctx,'结算',result.reason,result.detail?.quote.payment);
      if(result.status==='indeterminate')w.checkoutUnconfirmed=message;
      w.feed.push({kind:'error',text:message});
      ctrl.toast.show(escapeHtml(message),result.status==='indeterminate'?'info':'error');
      return;
    }
    if(result.replayed)return;
    if(w.session.revision===shown.revision)w.session.clear();
    const entries=ctrl.game.shopService.getShop(result.result.shopId)?.entries;
    const lines=result.result.lines.map(line=>`${entries?.find(entry=>entry.id===line.entryId)?.name??line.entryId} ×${line.quantity}`+
      (line.remaining===null?'':`（余量 ${line.remaining}）`));
    const warning=result.notificationWarnings.length?' · 部分表现未送达，交易已入账':'';
    const message=['购买完成',...lines,commerceLedgerFeedback(ctx,result.result.ledger)].join(' · ')+warning;
    w.feed.push({kind:'checkout',text:message});
    ctrl.toast.show(escapeHtml(message),'success');
  }finally{
    w.checkoutSubmitting=false;
    if(owned()){ctrl.requestShopWorkspaceRefresh(hosts,'shop.checkout');ctrl.flushUIUpdates();}
  }
}

/** Next shop has one delegated listener set for this physical view and the actual ShopSession. */
export function bindNextShopActions(ctrl:UIController,root:HTMLElement):()=>void{
  const w=ctrl.panelState.workspace;
  if(w?.type!=='shop')return ()=>{};
  const life=new AbortController();
  const owned=()=>!life.signal.aborted&&root.isConnected&&ctrl.root.contains(root)&&ctrl.panelState.workspace===w;
  const refresh=(reason:string)=>{
    if(!owned())return;
    ctrl.requestShopWorkspaceRefresh(hosts,reason);
    ctrl.flushUIUpdates();
  };
  const bad=()=>ctrl.toast.show('请输入 1 到 999 的整数件数。','error');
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
    if(button.hasAttribute('data-next-shop-leave')){ctrl.disposeShopWorkspace();return;}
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
      if(w.checkoutUnconfirmed||add!==w.selectedEntryId||ctrl.game.shopService.availability(w.shopId,w.spotId,add)?.status!=='available')return;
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
