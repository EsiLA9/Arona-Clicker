import { itemUseErrorText } from '../components/shared/errors';
import type { GameCommands } from '../../arona-clicker/contracts/runtime/runtime';
import type { ItemDef } from '../../data-services/contracts/item';
import type { UISurfaceToken } from '../update/ui-surface';
import type { ToastLevel } from '../components/shared/toast';
import type { ModalManager } from '../interaction/modal';
import { escapeHtml } from '../runtime/context';

export interface InventoryActionPort {
  readonly root:HTMLElement;
  workspace():InventoryWorkspaceState;
  items():ReadonlyMap<string,ItemDef>;
  inventory():Readonly<Record<string,number>>;
  itemVisible(id:string):boolean;
  canUse(id:string):boolean;
  useItem:GameCommands['useItem'];
  readonly modal:Pick<ModalManager,'isOpen'|'open'|'close'>;
  surface():UISurfaceToken;
  isCurrent(token:UISurfaceToken):boolean;
  worldGeneration():string;
  mounted():boolean;
  openInventory():void;
  toast(text:string,level?:ToastLevel):void;
  render():void;
  refreshItemColumn(button:HTMLElement):void;
}
import { bindNextInventoryPositions } from '../components/inventory/next-inventory-page';
import { deriveInventoryRows, type InventoryWorkspaceState } from '../utilities/inventory-view';

function inventoryWorkspace(ctrl: InventoryActionPort): InventoryWorkspaceState {
  return ctrl.workspace();
}

function inventoryOrder(ctrl: InventoryActionPort, state: InventoryWorkspaceState): string[] {
  const rows = deriveInventoryRows(ctrl.items(), ctrl.inventory(), {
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
  }, itemId => ctrl.itemVisible(itemId));
  const known = new Set(rows.allRows.map(row => row.id));
  const order = state.customOrder.filter(id => known.has(id));
  for (const row of rows.allRows) if (!order.includes(row.id)) order.push(row.id);
  state.customOrder = order;
  return order;
}

function moveInventoryItem(ctrl: InventoryActionPort, itemId: string, direction: 'up' | 'down'): void {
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

function reorderInventoryItem(ctrl: InventoryActionPort, fromId: string, toId: string): void {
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
function executeInventoryUse(ctrl:InventoryActionPort,itemId:string):void {
  const result=ctrl.useItem(itemId);
  if(result.status==='committed'){
    const item=ctrl.items().get(itemId);
    ctrl.toast('已使用 <b>'+escapeHtml(item?.name??itemId)+'</b>'+(result.notificationWarnings.length?'；部分表现未显示':''),'success');
  }else ctrl.toast(result.status==='indeterminate'?'无法确认使用结果，请重新打开游戏核对。':
    '使用失败：'+(itemUseErrorText[result.reason]??result.reason),'error');
  ctrl.render();
}
function canUseInventoryItem(ctrl:InventoryActionPort,id:string):boolean {
  return ctrl.canUse(id);
}
function confirmInventoryUse(ctrl:InventoryActionPort,root:HTMLElement,id:string,opener:HTMLElement):void {
  if(ctrl.modal.isOpen()||inventoryWorkspace(ctrl).selectedItemId!==id||!canUseInventoryItem(ctrl,id))return;
  const item=ctrl.items().get(id)!,surface=ctrl.surface(),owner=ctrl.worldGeneration();
  let done=false;
  ctrl.modal.open({title:'使用物品',body:'<p>确定使用 1 件 <strong>'+escapeHtml(item.name)+'</strong>？</p>',
    footer:'<button type="button" class="modal-close">取消</button><button type="button" class="primary-button" data-modal-action="confirm-inventory-use">确认使用</button>',
    returnFocus:()=>opener.isConnected?opener:null,
    onAction:action=>{
      if(action!=='confirm-inventory-use'||done)return;
      done=true;
      ctrl.modal.close();
      if(!root.isConnected||!ctrl.mounted()||!ctrl.isCurrent(surface)||ctrl.worldGeneration()!==owner||
        inventoryWorkspace(ctrl).selectedItemId!==id||!canUseInventoryItem(ctrl,id)){
        ctrl.toast('物品或使用条件已变化，请重新确认。','info');ctrl.render();return;
      }
      executeInventoryUse(ctrl,id);
    }
  });
}
/** The mounted Next page owns one delegated listener set. Keyed cell changes
 * never give actions another owner or require rebinding the whole page. */
export function bindNextInventoryActions(ctrl:InventoryActionPort,root:HTMLElement):()=>void {
  const life=new AbortController(),opts={signal:life.signal};
  const current=()=>root.isConnected&&ctrl.root.contains(root)&&ctrl.mounted();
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
export function bindNextInventoryPage(ctrl:InventoryActionPort,root:HTMLElement,owner:string):()=>void{
  const positions=bindNextInventoryPositions(root,inventoryWorkspace(ctrl),owner);
  const dispose=bindNextInventoryActions(ctrl,root);
  return ()=>{positions();dispose();};
}
function bindInventoryWorkspaceActions(ctrl: InventoryActionPort, scope: ParentNode): void {
  if(ctrl.mounted())return;
  scope.querySelector('[data-open-inventory]')?.addEventListener('click', () => {
    ctrl.openInventory();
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
      const result = ctrl.useItem(itemId);
      if (result.status === 'committed') {
        const item = ctrl.items().get(itemId);
        ctrl.toast(`已使用 <b>${item?.name ?? itemId}</b>${result.notificationWarnings.length ? '；部分表现未显示' : ''}`, 'success');
      } else {
        ctrl.toast(result.status === 'indeterminate' ? '无法确认使用结果，请重新打开游戏核对。'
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

export function bindInventoryActions(ctrl: InventoryActionPort, scope: ParentNode = ctrl.root): void {
  bindInventoryWorkspaceActions(ctrl, scope);
  scope.querySelectorAll<HTMLButtonElement>('[data-use-item]').forEach(button => {
    button.addEventListener('click', () => {
      const itemId = button.dataset.useItem!;
      const result = ctrl.useItem(itemId);
      if (result.status === 'committed') {
        const item = ctrl.items().get(itemId);
        ctrl.toast(`已使用 <b>${item?.name ?? itemId}</b>${result.notificationWarnings.length ? '；部分表现未显示' : ''}`, 'success');
      } else {
        ctrl.toast(result.status === 'indeterminate' ? '无法确认使用结果，请重新打开游戏核对。'
          : `使用失败：${itemUseErrorText[result.reason] ?? result.reason}`, 'error');
      }
      ctrl.refreshItemColumn(button);
    });
  });
}
