// ============================================================
// ui/controller-actions-inventory.ts — UI 控制器：背包 / 区域 / 强化 / 升级 / 重启
// 从 controller.ts 的 bindActions 拆出：use-item / area / purchase-enh /
//   enh-manager / global-enh-select / upgrade / restart-init / hard-reset-init
// ============================================================

import { actualCharges, commerceUnknown } from './commerce-feedback';
import { enhPurchaseErrorText, travelErrorText, itemUseErrorText } from '../components/shared/errors';
import { storyErrorText } from '../components/story/story';
import type { UIController } from './controller';
import { createInventoryWorkspaceState, deriveInventoryRows, type InventoryWorkspaceState } from '../utilities/inventory-view';
import { createUIContext } from '../runtime/context';
import { formatEconomyAmount } from '../components/tooltip/economy-format';
import type { PaymentOptionView } from '../../arona-clicker/services/economy/payment-service';
import { nextSpotPortalOrigin } from './next-spot-portal-origin';
import { getForegroundInteractionStatus } from '../workspace/foreground-interaction';

function inventoryWorkspace(ctrl: UIController): InventoryWorkspaceState {
  return ctrl.panelState.inventoryWorkspace ??= createInventoryWorkspaceState();
}

function inventoryOrder(ctrl: UIController, state: InventoryWorkspaceState): string[] {
  const rows = deriveInventoryRows(ctrl.game.registry.items, ctrl.game.getView().inventory, {
    ...state,
    typeFilter: 'all',
    rarityFilter: 'all',
    usabilityFilter: 'all',
    ownedOnly: false,
    query: '',
    sortMode: 'name',
    sortDirection: 'asc',
    customOrder: [],
    selectedItemId: null,
  }, itemId => ctrl.game.getView().visibility.items[itemId] !== false);
  const known = new Set(rows.allRows.map(row => row.id));
  const order = state.customOrder.filter(id => known.has(id));
  for (const row of rows.allRows) if (!order.includes(row.id)) order.push(row.id);
  state.customOrder = order;
  return order;
}

function moveInventoryItem(ctrl: UIController, itemId: string, direction: 'up' | 'down'): void {
  const state = inventoryWorkspace(ctrl);
  const order = inventoryOrder(ctrl, state);
  const index = order.indexOf(itemId);
  const target = direction === 'up' ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= order.length) return;
  [order[index], order[target]] = [order[target], order[index]];
  state.sortMode = 'custom';
  state.sortDirection = 'asc';
  ctrl.render();
}

type SpotPaymentAction = 'unlock' | 'upgrade';

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character] ?? character));
}

function renderPaymentCost(ctx: ReturnType<typeof createUIContext>, cost: PaymentOptionView['costs'][number]): string {
  const name = ctx.nameOf(cost.type, cost.id);
  const owned = formatEconomyAmount(cost.owned);
  const required = formatEconomyAmount(cost.required);
  const shortage = cost.missing > 0 ? ` · 缺 ${formatEconomyAmount(cost.missing)}` : '';
  return `${required} ${escapeHtml(name)} <small>（持有 ${owned}${shortage}）</small>`;
}

function sameSpotPaymentCost(shown: PaymentOptionView, current: PaymentOptionView): boolean {
  // PaymentService has already aggregated all lines for each account. Ownership and shortages
  // affect eligibility, not the price this button represents.
  const account = ({ type, id }: PaymentOptionView['costs'][number]) => JSON.stringify([type, id]);
  const quoted = new Map(shown.costs.filter(cost => cost.required > 0).map(cost => [account(cost), cost.required]));
  const actual = current.costs.filter(cost => cost.required > 0);
  return quoted.size === actual.length && actual.every(cost => quoted.get(account(cost)) === cost.required);
}

function openSpotPaymentModal(ctrl: UIController, spotId: string, action: SpotPaymentAction,
  options: readonly PaymentOptionView[], priceChanged = false, origin?:()=>HTMLElement|null): void {
  const opener=origin?.();
  if(origin&&!opener){ctrl.modal.closeIfOriginLost();return;}
  const decorate=opener?ctrl.gamePagePortalDecorator({kind:'spot',id:spotId,opener}):undefined;
  const spot = ctrl.game.world.spots.get(spotId);
  const quoted = new Map(options.map(option => [option.id, option]));
  const ctx = createUIContext(ctrl.game);
  const actionText = action === 'unlock' ? '解锁' : '升级';
  const navigation = ctrl.panelState.workspaceNavigation;
  const page = ctrl.getCurrentSurfaceToken().key;
  const world = ctrl.game.getWorldGeneration();
  const { progressId, worldProgressId, currentAreaId } = ctrl.game.state;
  const level = ctrl.game.state.spotLevels[spotId] ?? 0;
  const targetLevel = action === 'upgrade' ? `至 Lv.${level + 1}` : '';
  const dialog = ctrl.modal.open({
    ...(decorate ? {panelClass: 'next-spot-payment', presentationOpener:origin, returnFocus:origin, mount:({panel,publish})=>{decorate(panel);publish();}} : {}),
    title: `选择支付方式 · ${spot?.name ?? spotId}`,
    body: `<p>${priceChanged ? '所选方案的费用已变化，请核对新费用。' : '该操作有多种可用支付方式。'}请选择一种进行${actionText}${targetLevel}。</p><div class="spot-payment-options">${[...quoted.values()].map(option => `
      <button type="button" class="spot-payment-option" data-spot-payment-option="${escapeHtml(option.id)}" ${option.status === 'available' ? '' : 'disabled'}>
        <strong>${escapeHtml(option.label)}</strong>
        <span>${option.costs.length > 0 ? option.costs.map(cost => renderPaymentCost(ctx, cost)).join(' · ') : '免费'}</span>
      </button>`).join('')}</div>`,
    footer: '<button class="modal-close">取消</button>',
  });
  dialog.querySelectorAll<HTMLButtonElement>('[data-spot-payment-option]').forEach(button => {
    button.addEventListener('click', () => {
      const optionId = button.dataset.spotPaymentOption;
      const old = optionId === undefined ? undefined : quoted.get(optionId);
      if (!old || button.disabled || !button.isConnected || !ctrl.modal.owns(button)) return;
      if(origin&&!origin()){ctrl.modal.close();return;}
      const surface = ctrl.getCurrentSurfaceToken();
      const state = ctrl.game.state;
      if (!ctrl.isSurfaceCurrent(surface, false) || ctrl.panelState.workspaceNavigation !== navigation
        || surface.key !== page || ctrl.game.getWorldGeneration() !== world
        || state.progressId !== progressId || state.worldProgressId !== worldProgressId || state.currentAreaId !== currentAreaId) {
        ctrl.modal.close();
        return;
      }
      if ((state.spotLevels[spotId] ?? 0) !== level) {
        ctrl.modal.close();
        ctrl.toast.show('设施等级已变化，请重新选择要执行的操作。', 'info');
        return;
      }
      const latestOptions = ctrl.game.spot.getPaymentOptions(spotId, action);
      const latest = latestOptions.find(option => option.id === old.id);
      if (latest && (latest.status === 'available' || latest.status === 'insufficient') && !sameSpotPaymentCost(old, latest)) {
        openSpotPaymentModal(ctrl, spotId, action, latestOptions.filter(option => quoted.has(option.id)), true, origin);
        return;
      }
      ctrl.modal.close();
      // Price recheck and the command are synchronous. The domain still owns target availability,
      // eligibility and balance checks as well as the single transaction that deducts and applies.
      executeSpotPayment(ctrl, spotId, action, old.id, origin);
    });
  });
}

function executeSpotPayment(ctrl: UIController, spotId: string, action: SpotPaymentAction, paymentOptionId?: string, origin?:()=>HTMLElement|null): void {
  const spotName = escapeHtml(ctrl.game.world.spots.get(spotId)?.name ?? spotId);
  const surface = ctrl.getCurrentSurfaceToken();
  const outcome = action === 'unlock'
    ? ctrl.commands.unlockSpot(spotId, paymentOptionId)
    : ctrl.commands.upgradeSpot(spotId, paymentOptionId);
  if (!ctrl.isSurfaceCurrent(surface)) return;
  const name = action === 'unlock' ? '解锁' : '升级';
  if (outcome.status === 'committed') {
    if (outcome.replayed) return;
    const result = outcome.result;
    const summary = 'newLevel' in result ? `<b>${spotName}</b> 已升级至 Lv.${result.newLevel}` : `已解锁 <b>${spotName}</b>`;
    // This receipt proves the facility state, not an amount or a full commerce ledger.
    ctrl.toast.show(summary + (outcome.notificationWarnings.length ? ' · 部分表现未送达，设施已更新' : ''), 'success');
    // A purchased level can unlock an area without changing its revealed name or existence.
    // Do not rely on the throttled broad reveal sweep to update this existing route.
    ctrl.refreshCurrentAreaNav('spot-growth-payment');
  } else if (outcome.status === 'indeterminate') {
    ctrl.toast.show(escapeHtml(commerceUnknown(outcome)), 'info');
  } else {
    const denied = outcome.detail;
    if (denied?.error === 'PaymentOptionRequired' && denied.paymentOptionIds?.length) {
      const options = ctrl.game.spot.getPaymentOptions(spotId, action).filter(option => denied.paymentOptionIds!.includes(option.id));
      openSpotPaymentModal(ctrl, spotId, action, options, false, origin);
      return;
    }
    ctrl.toast.show(`${name}失败：${denied ? spotPaymentErrorText(denied.error) : (outcome.category === 'rule-fault' ? '规则执行失败，未提交' : '暂时无法操作')}`, 'error');
  }
  if (!ctrl.refreshCurrentSpotCards('spot-payment')) ctrl.refreshPanels(['right']);
}

function spotPaymentErrorText(error: string): string {
  const errorText: Record<string, string> = {
      NotFound: '未找到该设施',
      NotVisible: '设施尚不可见',
      AlreadyOwned: '已拥有该设施',
      NotOwned: '尚未拥有该设施',
      InsufficientResource: '支付材料不足',
      MaxLevel: '已达等级上限',
      ConditionNotMet: '条件未满足',
      PaymentNotDeclared: '尚未声明支付方案',
      NoPurchaseRoute: '该设施没有购买途径',
      PaymentOptionRequired: '请选择支付方式',
      PaymentConditionNotMet: '该支付方式的条件未满足',
      PaymentOptionNotFound: '支付方式不存在或已失效',
      InvalidPayment: '支付方式定义无效',
  };
  return errorText[error] ?? error;
}

function reorderInventoryItem(ctrl: UIController, fromId: string, toId: string): void {
  if (fromId === toId) return;
  const state = inventoryWorkspace(ctrl);
  const order = inventoryOrder(ctrl, state);
  const from = order.indexOf(fromId);
  const to = order.indexOf(toId);
  if (from < 0 || to < 0) return;
  order.splice(from, 1);
  order.splice(order.indexOf(toId), 0, fromId);
  state.sortMode = 'custom';
  state.sortDirection = 'asc';
  ctrl.render();
}

/** One formal consumable transaction, invoked by either authorized UI path. */
function executeInventoryUse(ctrl:UIController,itemId:string):void {
  const result=ctrl.commands.useItem(itemId);
  if(result.status==='committed'){
    const item=ctrl.game.registry.items.get(itemId);
    ctrl.toast.show('已使用 <b>'+escapeHtml(item?.name??itemId)+'</b>'+(result.notificationWarnings.length?'；部分表现未显示':''),'success');
  }else ctrl.toast.show(result.status==='indeterminate'?'无法确认使用结果，请重新打开游戏核对。':
    '使用失败：'+(itemUseErrorText[result.reason]??result.reason),'error');
  ctrl.render();
}
function canUseInventoryItem(ctrl:UIController,id:string):boolean {
  const item=ctrl.game.registry.items.get(id);
  return !!item&&item.type==='consumable'&&(ctrl.game.state.inventory[id]??0)>0&&
    (!item.useCondition||ctrl.game.conditionSystem.evaluateGroup(item.useCondition,ctrl.game.state));
}
function confirmInventoryUse(ctrl:UIController,root:HTMLElement,id:string,opener:HTMLElement):void {
  if(ctrl.modal.isOpen()||inventoryWorkspace(ctrl).selectedItemId!==id||!canUseInventoryItem(ctrl,id))return;
  const item=ctrl.game.registry.items.get(id)!,surface=ctrl.getCurrentSurfaceToken(),owner=ctrl.game.getWorldGeneration();
  let done=false;
  ctrl.modal.open({title:'使用物品',body:'<p>确定使用 1 件 <strong>'+escapeHtml(item.name)+'</strong>？</p>',
    footer:'<button type="button" class="modal-close">取消</button><button type="button" class="primary-button" data-modal-action="confirm-inventory-use">确认使用</button>',
    returnFocus:()=>opener.isConnected?opener:null,
    onAction:action=>{
      if(action!=='confirm-inventory-use'||done)return;
      done=true;
      ctrl.modal.close();
      if(!root.isConnected||!ctrl.isNextInventoryPageMounted()||!ctrl.isSurfaceCurrent(surface,false)||ctrl.game.getWorldGeneration()!==owner||
        inventoryWorkspace(ctrl).selectedItemId!==id||!canUseInventoryItem(ctrl,id)){
        ctrl.toast.show('物品或使用条件已变化，请重新确认。','info');ctrl.render();return;
      }
      executeInventoryUse(ctrl,id);
    }
  });
}
/** The mounted Next page owns one delegated listener set. Keyed cell changes
 * never give actions another owner or require rebinding the whole page. */
export function bindNextInventoryActions(ctrl:UIController,root:HTMLElement):()=>void {
  const life=new AbortController(),opts={signal:life.signal};
  const current=()=>root.isConnected&&ctrl.root.contains(root)&&ctrl.isNextInventoryPageMounted();
  const select=(event:Event)=>event.target instanceof Element?event.target.closest<HTMLElement>('button,input,select'):null;
  const valid=(el:HTMLElement|null):el is HTMLElement=>!!el&&current()&&root.contains(el)&&!el.matches(':disabled,[aria-disabled="true"]');
  root.addEventListener('click',event=>{
    const el=select(event);if(!valid(el)||ctrl.modal.isOpen())return;
    const state=inventoryWorkspace(ctrl);
    if(el.dataset.inventoryType){state.typeFilter=el.dataset.inventoryType as InventoryWorkspaceState['typeFilter'];ctrl.render();}
    else if(el.dataset.inventorySelect){if(state.selectedItemId!==el.dataset.inventorySelect){state.selectedItemId=el.dataset.inventorySelect;ctrl.render();}}
    else if(el.dataset.inventoryUse)confirmInventoryUse(ctrl,root,el.dataset.inventoryUse,el);
    else if(el.hasAttribute('data-inventory-clear')){
      state.typeFilter='all';state.rarityFilter='all';state.usabilityFilter='all';state.ownedOnly=true;state.query='';ctrl.render();
    }else if(el.hasAttribute('data-inventory-sort-direction')){state.sortDirection=state.sortDirection==='asc'?'desc':'asc';ctrl.render();}
    else if(el.hasAttribute('data-inventory-reset-order')){state.customOrder=[];state.sortMode='custom';state.sortDirection='asc';ctrl.render();}
    else if(el.dataset.nextInventoryMove&&state.selectedItemId)moveInventoryItem(ctrl,state.selectedItemId,el.dataset.nextInventoryMove==='up'?'up':'down');
  },opts);
  root.addEventListener('input',event=>{
    const input=select(event);if(!valid(input)||!(input instanceof HTMLInputElement)||!input.hasAttribute('data-inventory-query'))return;
    const state=inventoryWorkspace(ctrl);if(state.query!==input.value){state.query=input.value;ctrl.render();}
  },opts);
  root.addEventListener('change',event=>{
    const el=select(event);if(!valid(el))return;
    const state=inventoryWorkspace(ctrl);
    if(el instanceof HTMLInputElement&&el.hasAttribute('data-inventory-owned-only'))state.ownedOnly=el.checked;
    else if(el instanceof HTMLSelectElement){
      if(el.hasAttribute('data-inventory-rarity'))state.rarityFilter=el.value as InventoryWorkspaceState['rarityFilter'];
      else if(el.hasAttribute('data-inventory-usability'))state.usabilityFilter=el.value as InventoryWorkspaceState['usabilityFilter'];
      else if(el.hasAttribute('data-inventory-sort'))state.sortMode=el.value as InventoryWorkspaceState['sortMode'];
      else return;
    }else return;
    ctrl.render();
  },opts);
  let dragging:string|undefined;
  const dragRow=(event:Event)=>event.target instanceof Element?event.target.closest<HTMLElement>('[data-inventory-item-id]'):null;
  root.addEventListener('dragstart',event=>{
    const row=dragRow(event);if(!row||!current()||inventoryWorkspace(ctrl).sortMode!=='custom')return;
    dragging=row.dataset.inventoryItemId;row.classList.add('is-dragging');
    if(dragging&&event instanceof DragEvent)event.dataTransfer?.setData('text/plain',dragging);
  },opts);
  root.addEventListener('dragover',event=>{if(dragging&&dragRow(event)&&current())event.preventDefault();},opts);
  root.addEventListener('dragend',()=>{dragging=undefined;root.querySelector('.is-dragging')?.classList.remove('is-dragging');},opts);
  root.addEventListener('drop',event=>{
    const target=dragRow(event)?.dataset.inventoryItemId;
    if(dragging&&target&&current()){event.preventDefault();const source=dragging;dragging=undefined;reorderInventoryItem(ctrl,source,target);}
  },opts);
  return ()=>life.abort();
}
/** The inventory page retains its UI reading position only for the same runtime owner.
 * Capture actual rendered selection, since route state may already change on unmount. */
type InventoryPagePosition={owner:string;top:number;detailTop:number;selectedId:string|null;secondaryOpen:boolean};
const inventoryPagePosition=new WeakMap<UIController,InventoryPagePosition>();
export function bindNextInventoryPage(ctrl:UIController,root:HTMLElement,owner:string):()=>void{
  const grid=()=>root.querySelector<HTMLElement>('[data-next-inventory-scroll]');
  const detail=()=>root.querySelector<HTMLElement>('[data-next-inventory-detail]');
  const filters=()=>root.querySelector<HTMLDetailsElement>('[data-next-inventory-secondary]');
  const selection=()=>root.querySelector<HTMLElement>('[data-inventory-select][aria-pressed="true"]')?.dataset.inventorySelect??null;
  const resume=inventoryPagePosition.get(ctrl);
  if(resume?.owner===owner){
    const gridNode=grid(),detailNode=detail(),filterNode=filters();
    if(gridNode)gridNode.scrollTop=resume.top;
    if(detailNode&&selection()===resume.selectedId)detailNode.scrollTop=resume.detailTop;
    if(filterNode)filterNode.open=resume.secondaryOpen;
  }
  const dispose=bindNextInventoryActions(ctrl,root);
  return ()=>{
    inventoryPagePosition.set(ctrl,{owner,top:grid()?.scrollTop??0,detailTop:detail()?.scrollTop??0,selectedId:selection(),secondaryOpen:filters()?.open??false});
    dispose();
  };
}
function bindInventoryWorkspaceActions(ctrl: UIController, scope: ParentNode): void {
  if(ctrl.isNextInventoryPageMounted())return;
  scope.querySelector('[data-open-inventory]')?.addEventListener('click', () => {
    if (ctrl.panelState.workspace) ctrl.disposeWorkspace();
    ctrl.navigateToService('inventory');
    ctrl.render();
  });

  scope.querySelectorAll<HTMLButtonElement>('[data-inventory-type]').forEach(button => {
    button.addEventListener('click', () => {
      inventoryWorkspace(ctrl).typeFilter = (button.dataset.inventoryType ?? 'all') as InventoryWorkspaceState['typeFilter'];
      inventoryWorkspace(ctrl).selectedItemId = null;
      ctrl.render();
    });
  });
  scope.querySelector<HTMLSelectElement>('[data-inventory-rarity]')?.addEventListener('change', event => {
    inventoryWorkspace(ctrl).rarityFilter = (event.currentTarget as HTMLSelectElement).value as InventoryWorkspaceState['rarityFilter'];
    inventoryWorkspace(ctrl).selectedItemId = null;
    ctrl.render();
  });
  scope.querySelector<HTMLSelectElement>('[data-inventory-usability]')?.addEventListener('change', event => {
    inventoryWorkspace(ctrl).usabilityFilter = (event.currentTarget as HTMLSelectElement).value as InventoryWorkspaceState['usabilityFilter'];
    inventoryWorkspace(ctrl).selectedItemId = null;
    ctrl.render();
  });
  scope.querySelector<HTMLInputElement>('[data-inventory-owned-only]')?.addEventListener('change', event => {
    inventoryWorkspace(ctrl).ownedOnly = (event.currentTarget as HTMLInputElement).checked;
    inventoryWorkspace(ctrl).selectedItemId = null;
    ctrl.render();
  });
  scope.querySelector<HTMLInputElement>('[data-inventory-query]')?.addEventListener('input', event => {
    const input = event.currentTarget as HTMLInputElement;
    inventoryWorkspace(ctrl).query = input.value;
    inventoryWorkspace(ctrl).selectedItemId = null;
    const cursor = input.selectionStart ?? input.value.length;
    ctrl.render();
    const next = ctrl.root.querySelector<HTMLInputElement>('[data-inventory-query]');
    next?.focus();
    next?.setSelectionRange(cursor, cursor);
  });
  scope.querySelector('[data-inventory-clear]')?.addEventListener('click', () => {
    const state = inventoryWorkspace(ctrl);
    state.typeFilter = 'all';
    state.rarityFilter = 'all';
    state.usabilityFilter = 'all';
    state.ownedOnly = true;
    state.query = '';
    state.selectedItemId = null;
    ctrl.render();
  });
  scope.querySelector<HTMLSelectElement>('[data-inventory-sort]')?.addEventListener('change', event => {
    inventoryWorkspace(ctrl).sortMode = (event.currentTarget as HTMLSelectElement).value as InventoryWorkspaceState['sortMode'];
    ctrl.render();
  });
  scope.querySelector('[data-inventory-sort-direction]')?.addEventListener('click', () => {
    const state = inventoryWorkspace(ctrl);
    state.sortDirection = state.sortDirection === 'asc' ? 'desc' : 'asc';
    ctrl.render();
  });
  scope.querySelector('[data-inventory-reset-order]')?.addEventListener('click', () => {
    const state = inventoryWorkspace(ctrl);
    state.customOrder = [];
    state.sortMode = 'custom';
    state.sortDirection = 'asc';
    ctrl.render();
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-inventory-select]').forEach(button => {
    button.addEventListener('click', () => {
      inventoryWorkspace(ctrl).selectedItemId = button.dataset.inventorySelect ?? null;
      ctrl.render();
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-inventory-use]').forEach(button => {
    button.addEventListener('click', () => {
      const itemId = button.dataset.inventoryUse;
      if (!itemId) return;
      const result = ctrl.commands.useItem(itemId);
      if (result.status === 'committed') {
        const item = ctrl.game.registry.items.get(itemId);
        ctrl.toast.show(`已使用 <b>${item?.name ?? itemId}</b>${result.notificationWarnings.length ? '；部分表现未显示' : ''}`, 'success');
      } else {
        ctrl.toast.show(result.status === 'indeterminate' ? '无法确认使用结果，请重新打开游戏核对。'
          : `使用失败：${itemUseErrorText[result.reason] ?? result.reason}`, 'error');
      }
      ctrl.render();
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-inventory-move]').forEach(button => {
    button.addEventListener('click', () => {
      const itemId = button.closest<HTMLElement>('[data-inventory-item-id]')?.dataset.inventoryItemId;
      const direction = button.dataset.inventoryMove as 'up' | 'down' | undefined;
      if (itemId && direction) moveInventoryItem(ctrl, itemId, direction);
    });
  });
  let draggingId: string | null = null;
  scope.querySelectorAll<HTMLElement>('[data-inventory-item-id]').forEach(row => {
    row.addEventListener('dragstart', event => {
      if (inventoryWorkspace(ctrl).sortMode !== 'custom') return;
      draggingId = row.dataset.inventoryItemId ?? null;
      if (draggingId && event instanceof DragEvent && event.dataTransfer) event.dataTransfer.setData('text/plain', draggingId);
      row.classList.add('is-dragging');
    });
    row.addEventListener('dragend', () => {
      draggingId = null;
      row.classList.remove('is-dragging');
    });
    row.addEventListener('dragover', event => {
      if (!draggingId || inventoryWorkspace(ctrl).sortMode !== 'custom') return;
      event.preventDefault();
      row.classList.add('is-drop-target');
    });
    row.addEventListener('dragleave', () => row.classList.remove('is-drop-target'));
    row.addEventListener('drop', event => {
      event.preventDefault();
      row.classList.remove('is-drop-target');
      const fromId = draggingId ?? (event instanceof DragEvent ? event.dataTransfer?.getData('text/plain') : null);
      const toId = row.dataset.inventoryItemId;
      draggingId = null;
      if (fromId && toId) reorderInventoryItem(ctrl, fromId, toId);
    });
  });
}

/** 首次渲染和局部替换后的区域按钮共享同一条移动命令。 */
export function bindAreaTravelButton(ctrl: UIController, button: HTMLButtonElement): void {
  button.addEventListener('click', () => {
    // aria-disabled 行（当前 Area / 锁定 Area）不可移动
    if (!button.isConnected || button.getAttribute('aria-disabled') === 'true') return;
    if (!getForegroundInteractionStatus(ctrl.game, ctrl.panelState, 'attemptAreaTravel').allowed) return;
    const areaId = button.dataset.area!;
    const owner = ctrl.panelState.conversationVariantId;
    const before = ctrl.game.story.getPlaybackView(owner);
    const timestamp = Date.now();
    const afterStoryOutput = { epoch: before.epoch, sequence: before.entries.at(-1)?.sequence ?? 0 };
    const result = ctrl.commands.travelToArea(areaId);
    if (result.status === 'committed') {
      const area = ctrl.game.world.areas.get(result.result.areaId);
      ctrl.toast.show(`已前往 ${area?.name ?? areaId}`, 'success');
      // 与 Talklet 的 travelToArea（notice=true）一致：在聊天流显示「移动到了 XX」迷你条目。
      // 进 travel 队列：移动触发的剧情与通知在同一次 render，通知必须先于剧情内容入流
      ctrl.pendingTravelChats.push({ text: `移动到了 ${area?.name ?? areaId}`, owner, timestamp, afterStoryOutput });
    } else {
      ctrl.toast.show(result.status === 'indeterminate' ? '无法确认移动结果，请重新打开游戏核对。'
        : `无法移动：${result.detail ? travelErrorText[result.detail.error] : '本次移动没有提交，可以检查后重试。'}`, 'error');
    }
    ctrl.refreshPanels(['left', 'center', 'right']);
    ctrl.refreshChatPanel();
  });
}

/** 绑定背包 / 区域 / 强化 / 升级 / 重启事件（render 后调用）。 */
export function bindInventoryActions(ctrl: UIController, scope: ParentNode = ctrl.root): void {
  bindInventoryWorkspaceActions(ctrl, scope);
  scope.querySelectorAll<HTMLButtonElement>('[data-area-workspace-open]').forEach(button => {
    button.addEventListener('click', () => {
      if (!getForegroundInteractionStatus(ctrl.game, ctrl.panelState, 'openAreaOverview', { confirmation: ctrl.modal.isOpen() }).allowed) return;
      const areaId = button.dataset.areaWorkspaceOpen;
      if (!areaId || ctrl.game.getView().currentAreaId !== areaId) return;
      const currentRoute = ctrl.panelState.workspaceNavigation?.current;
      if (currentRoute?.kind === 'area' && currentRoute.areaId === areaId) return;
      ctrl.enterWorkspaceRoute({ kind: 'area', areaId });
      ctrl.render();
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-area-workspace-leave]').forEach(button => {
    button.addEventListener('click', () => {
      if (ctrl.returnFromAreaWorkspace()) ctrl.render();
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-area-story-accept], [data-area-story-quick-enter]').forEach(button => {
    button.addEventListener('click', () => {
      const quickEnter = button.hasAttribute('data-area-story-quick-enter');
      const storyEntryId = quickEnter ? button.dataset.areaStoryQuickEnter : button.dataset.areaStoryAccept;
      const route = ctrl.panelState.workspaceNavigation?.current;
      const currentAreaId = ctrl.game.getView().currentAreaId;
      if (!storyEntryId || !currentAreaId) return;
      if (!getForegroundInteractionStatus(ctrl.game, ctrl.panelState, 'openAreaOverview', { confirmation: ctrl.modal.isOpen() }).allowed) return;
      if (quickEnter) {
        if (ctrl.panelState.service !== 'game' || ctrl.panelState.workspace || (route?.kind ?? 'game') !== 'game') return;
      } else if (route?.kind !== 'area' || route.areaId !== currentAreaId) return;
      const delivery = ctrl.game.story.getAreaStoryDeliveries(currentAreaId)
        .find(candidate => (candidate.id ?? candidate.entryId) === storyEntryId);
      if (!delivery) {
        ctrl.toast.show('这条区域故事已无法接取，请返回区域列表后重试', 'error');
        return;
      }

      const result = ctrl.commands.acceptAreaStoryDelivery(storyEntryId, currentAreaId);
      if (!result.success) {
        ctrl.commands.recordUiDiagnostic(`区域故事接取失败：${storyErrorText[result.error] ?? result.error}`, {
          source: 'story',
          level: 'warning',
          details: result.error,
        });
        ctrl.toast.show(`接取失败：${storyErrorText[result.error] ?? result.error}`, 'error');
        return;
      }

      // A continuation may already have routed through its own scene nodes.
      if (ctrl.game.story.getActiveStoryChannel()) {
        ctrl.deliverPendingRewardsBeforeStory();
        ctrl.scheduleRender();
        ctrl.scroll.forceToBottom();
        return;
      }
      ctrl.panelState.conversationVariantId = delivery.owner;
      ctrl.deliverPendingRewardsBeforeStory();
      if (quickEnter) {
        ctrl.panelState.centerTab = 'chat';
        ctrl.panelState.storyGate = null;
        ctrl.refreshPanels(['left', 'center']);
      } else {
        if (!ctrl.returnFromAreaWorkspaceForStory(delivery.owner)) return;
        ctrl.render();
      }
      ctrl.scroll.forceToBottom();
    });
  });
  // 背包 / 区域 / 强化 / 升级
  scope.querySelectorAll<HTMLButtonElement>('[data-use-item]').forEach(button => {
    button.addEventListener('click', () => {
      const itemId = button.dataset.useItem!;
      const result = ctrl.commands.useItem(itemId);
      if (result.status === 'committed') {
        const item = ctrl.game.registry.items.get(itemId);
        ctrl.toast.show(`已使用 <b>${item?.name ?? itemId}</b>${result.notificationWarnings.length ? '；部分表现未显示' : ''}`, 'success');
      } else {
        ctrl.toast.show(result.status === 'indeterminate' ? '无法确认使用结果，请重新打开游戏核对。'
          : `使用失败：${itemUseErrorText[result.reason] ?? result.reason}`, 'error');
      }
      if (!ctrl.refreshColumnContaining(button)) ctrl.refreshPanels(['right']);
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-area]').forEach(button => bindAreaTravelButton(ctrl, button));
  scope.querySelectorAll<HTMLButtonElement>('[data-purchase-enh]').forEach(button => {
    button.addEventListener('click', () => {
      if (button.disabled || !button.isConnected) return;
      const enhId = button.dataset.purchaseEnh!;
      const surface = ctrl.getCurrentSurfaceToken();
      const result = ctrl.commands.purchaseEnhancement(enhId);
      if (!ctrl.isSurfaceCurrent(surface)) return;
      if (result.status === 'committed') {
        if (result.replayed) return;
        const enh = ctrl.game.registry.enhancements.get(result.result.enhancementId);
        ctrl.toast.show(escapeHtml(`已获得强化 ${enh?.name ?? result.result.enhancementId} · 实付 `
          + actualCharges(createUIContext(ctrl.game), result.result.payment)
          + (result.notificationWarnings.length ? '；部分表现未显示' : '')), 'success');
      } else {
        ctrl.toast.show(result.status === 'indeterminate' ? escapeHtml(commerceUnknown(result))
          : `购买失败：${result.detail ? enhPurchaseErrorText[result.detail] : '请核对是否仍可购买'}`,
        result.status === 'indeterminate' ? 'info' : 'error');
      }
      if(ctrl.isNextAreaPageMounted()&&ctrl.panelState.nextAreaEnhancementId===enhId){
        ctrl.panelState.nextAreaEnhancementFeedback={id:enhId,text:result.status==='committed'
          ?'已获得 · 实付 '+actualCharges(createUIContext(ctrl.game),result.result.payment)
          :result.status==='indeterminate'?commerceUnknown(result):'购买失败：'+(result.detail?enhPurchaseErrorText[result.detail]:'请核对当前状态')};
      }
      if (!ctrl.refreshCurrentEnhancementCards('enhancement-purchase') && !ctrl.refreshColumnContaining(button)) ctrl.refreshPanels(['right']);
    });
  });
  scope.querySelector('[data-open-enh-manager]')?.addEventListener('click', () => {
    ctrl.openEnhancementManager();
  });
  // 全局强化选择页入口（mid-game 热插拔）：打开镜像盘的 GlobalEnhancement 面
  scope.querySelector('[data-open-global-enh-select]')?.addEventListener('click', () => {
    ctrl.openGlobalEnhancementSelect();
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-collect-spot][data-collect-function]').forEach(button => {
    button.addEventListener('click', () => {
      const { collectSpot, collectFunction } = button.dataset;
      if (!collectSpot || !collectFunction) return;
      const result = ctrl.commands.collectSpotResource(collectSpot, collectFunction);
      if (result.status !== 'committed') ctrl.toast.show('当前不能采集。', 'error');
      else if (result.result.credited === 0) ctrl.toast.show('本次采集未改变持有量。', 'info');
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-upgrade]').forEach(button => {
    button.addEventListener('click', () => {
      const spotId = button.dataset.upgrade!;
      const level = ctrl.game.getView().spotLevels[spotId] ?? 0;
      executeSpotPayment(ctrl, spotId, level <= 0 ? 'unlock' : 'upgrade', undefined, nextSpotPortalOrigin(ctrl.root,button,spotId,'data-upgrade'));
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-park-init]').forEach(button => {
    button.addEventListener('click', () => {
      const spot = ctrl.game.world.spots.get(button.dataset.parkInit ?? '');
      if (!spot || !ctrl.game.spotFunctionalitySystem.hasFunctionality(spot, ctrl.game.state, 'parkInit')) return;
      ctrl.parkInit();
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-retire-init-run]').forEach(button => {
    button.addEventListener('click', () => {
      const spot = ctrl.game.world.spots.get(button.dataset.retireInitRun ?? '');
      if (!spot || !ctrl.game.spotFunctionalitySystem.hasFunctionality(spot, ctrl.game.state, 'retireInitRun')) return;
      if (ctrl.game.state.activeInit) ctrl.previewRetireInitRun(ctrl.game.state.activeInit);
    });
  });
}
