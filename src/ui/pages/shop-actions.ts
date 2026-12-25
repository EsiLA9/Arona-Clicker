import type { UISurfaceToken } from '../update/ui-surface';
import type { ModalManager } from '../interaction/modal';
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
    const warning=result.notificationWarnings.length?' · 部分表现未送达，交易已入账':'';
    const message=['购买完成',...lines,commerceLedgerFeedback(ctx,result.result.ledger)].join(' · ')+warning;
    w.feed.push({kind:'checkout',text:message});
    if(owned())ctrl.toast(escapeHtml(message),'success');
  }finally{
    w.checkoutSubmitting=false;
    if(owned())try{ctrl.requestRefresh(SHOP_REGION_HOST_IDS,'shop.checkout');ctrl.flush();}
    catch(error){ctrl.toast('交易结果已记录，但页面更新失败，请重新打开商店查看：'+escapeHtml(String(error)),'error');}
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
      if(w.checkoutUnconfirmed||add!==w.selectedEntryId||ctrl.availability(w.shopId,w.spotId,add)?.status!=='available')return;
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


export interface LegacyShopActionPort extends ShopActionPort {
  surface():UISurfaceToken;
  isCurrent(token:UISurfaceToken):boolean;
  readonly modal:Pick<ModalManager,'open'|'close'>;
}
export function bindLegacyShopActions(ctrl:LegacyShopActionPort,scope:ParentNode=ctrl.root):void {
  if (ctrl.currentShop()) {
    const workspace = ctrl.currentShop()!;
    const surface = ctrl.surface();
    const owned = () => ctrl.currentShop() === workspace && ctrl.isCurrent(surface);
    scope.querySelectorAll<HTMLButtonElement>('[data-shop-select]').forEach(button => button.addEventListener('click', () => {
      const id = button.dataset.shopSelect;
      if (!id || !button.isConnected || !owned()) return;
      const entry = ctrl.getShop(workspace.shopId)?.entries.find(item => item.id === id);
      if (!entry) return;
      const dialog = ctrl.modal.open({
        title: entry.name,
        body: `<label class="shop-quantity-field">购买数量 <input id="shop-quantity" type="number" min="1" max="999" value="1" inputmode="numeric"></label>`,
        footer: '<button class="modal-close">取消</button><button class="primary-button" data-modal-action="shop-add">加入清单</button>',
        onAction: action => {
          if (action !== 'shop-add' || !dialog.isConnected || !owned()) return;
          const amount = Number(dialog.querySelector<HTMLInputElement>('#shop-quantity')?.value);
          const line = workspace.session.lines().find(item => item.entryId === id);
          if (!Number.isSafeInteger(amount) || amount < 1 || !workspace.session.setQuantity(id, (line?.quantity ?? 0) + amount)) {
            ctrl.toast('请输入 1 到 999 的整数件数', 'error');
            return;
          }
          workspace.feed.push({ kind: 'add', text: `已加入 ${entry.name} ×${amount}。` });
          ctrl.modal.close();
          ctrl.requestRefresh([
            'leftPanel.shop.feed',
            'centerPanel.shop.catalog',
            'rightPanel.shop.settlement',
          ], 'shop.add');
          ctrl.flush();
        },
      });
    }));
    const cancel = scope.querySelector('[data-shop-cancel]');
    cancel?.addEventListener('click', () => {
      if (!cancel.isConnected || !owned()) return;
      workspace.session.clear();
      workspace.feed.push({ kind: 'cancel', text: '已撤销当前选择。' });
      ctrl.requestRefresh([
        'leftPanel.shop.feed',
        'centerPanel.shop.catalog',
        'rightPanel.shop.settlement',
      ], 'shop.cancel');
      ctrl.flush();
    });
    const checkout = scope.querySelector<HTMLButtonElement>('[data-shop-checkout]');
    // The rendered control owns this quote even if another region calculates a newer one.
    const shown = workspace.displayedOffer;
    let issued = false;
    checkout?.addEventListener('click', () => {
      if (issued || checkout.disabled || !checkout.isConnected || !owned()
        || !shown || shown.revision !== workspace.session.revision) return;
      issued = true;
      settleShownShopOffer(ctrl,workspace,shown,owned);
    });
    scope.querySelectorAll('[data-shop-leave]').forEach(button => button.addEventListener('click', () => ctrl.leave()));
  }
}
