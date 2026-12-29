import { normalizeOwnedAffectorRules } from '../../../engine/contracts/affector-normalize';
import {renderOverlayScrollbar,renderOverlayViewport} from '../../interaction/overlay-scrollbar';
import {captureNextScrolls,restoreNextScrolls,createNextScrollMemory,nextScrollOwner,takeNextScrollTop,restoreNextScrollTop} from '../../workspace/next-scroll';
import type { UIContext } from '../../runtime/context';
import type { PanelState } from '../../workspace/panel-state';
type InventoryPageState = Pick<PanelState, 'inventoryWorkspace'>;

import type { NextPageRefresh } from '../../workspace/game-page-contracts';
import { renderNextGameHud } from '../shared/next-game-hud';
import { createInventoryWorkspaceState,deriveInventoryRows,type InventoryWorkspaceState,type InventoryQueryResult,type InventoryRow } from '../../utilities/inventory-view';
import { renderNextItemArt,renderNextItemTile } from './next-item-grid';
import { buildNextItemIconStack,type NextPageVisualModel,type NextVisualStack } from '../world/next-visual-layers';
import { describeEffect, describeAffectorBundle } from '../../../engine/effect/affector-text';
import { patchEditorDOM } from '../../workspace/editor-dom';
import { patchUnit } from '../../workspace/next-region-patch';

const types={all:'全部',consumable:'消耗品',material:'材料',key:'关键道具'} as const;
const rarities={all:'全部',common:'普通',rare:'稀有',epic:'史诗',legendary:'传说'} as const;
const usability={all:'全部',usable:'可使用',unusable:'当前不可用'} as const;
const sorts={custom:'自定义顺序',name:'名称',type:'种类',rarity:'稀有度',count:'持有数量',stack:'堆叠占用'} as const;
const bag='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 21V10Q4 4 12 4t8 6v11ZM9 4V2h6v2M9 14h6v4H9z"/></svg>';
const selectOptions=(labels:Readonly<Record<string,string>>,selected:string)=>Object.entries(labels).map(([id,name])=>'<option value="'+id+'"'+(id===selected?' selected':'')+'>'+name+'</option>').join('');

function project(ctx:UIContext,state:InventoryPageState){
  const workspace=state.inventoryWorkspace??=createInventoryWorkspaceState();
  const rows=deriveInventoryRows(ctx.game.registry.items,ctx.view.inventory,workspace,
    id=>ctx.view.visibility.items[id]!==false,
    (item,count)=>item.type==='consumable'&&count>0&&(!item.useCondition||ctx.game.conditionSystem.evaluateGroup(item.useCondition,ctx.game.state)));
  const selected=rows.rows.find(row=>row.id===workspace.selectedItemId)??rows.rows[0];
  workspace.selectedItemId=selected?.id??null;
  return {workspace,rows,selected};
}
function artPart(id:string,detail=false){return (detail?'inventory-detail:':'inventory-grid:')+id;}
function visual(ctx:UIContext,rows:InventoryQueryResult,selected?:InventoryRow):NextPageVisualModel{
  const sources:NextVisualStack[]=[];
  for(const row of rows.rows){const stack=buildNextItemIconStack(ctx,row.id,artPart(row.id));if(stack)sources.push(stack);}
  if(selected){const stack=buildNextItemIconStack(ctx,selected.id,artPart(selected.id,true));if(stack)sources.push(stack);}
  return {sources};
}
export function nextInventoryVisualModel(ctx:UIContext,state:InventoryPageState):NextPageVisualModel{
  const {rows,selected}=project(ctx,state);return visual(ctx,rows,selected);
}
function renderLeft(ctx:UIContext,w:InventoryWorkspaceState,r:InventoryQueryResult){
  return `<div class="next-inventory-scroll overlay-scrollbar__viewport overlay-scrollbar__fill" data-next-inventory-filter-scroll data-next-motion-clip="inventory-filters"><div class="next-inventory-hero">${bag}<div><small>ITEM STORAGE</small><h2>背包</h2><span data-next-inventory-total>${r.counts.totalKinds} 种 · ${ctx.formatNumber(r.counts.totalCount)} 件</span></div></div>
    <div class="next-inventory-filters"><label>查找物品<input type="search" data-inventory-query value="${ctx.escapeHtml(w.query)}" placeholder="名称或 ID" autocomplete="off"></label>
      <div class="next-inventory-types">${Object.entries(types).map(([id,name])=>`<button type="button" class="next-area-small" data-inventory-type="${id}" aria-pressed="${w.typeFilter===id}"><span>${name}</span><small>${id==='all'?r.counts.totalKinds:r.counts.byType[id as keyof typeof r.counts.byType]}</small></button>`).join('')}</div>
      <details data-next-inventory-secondary><summary>更多筛选与排序</summary><div class="next-inventory-secondary">
        <label>品质<select data-inventory-rarity>${selectOptions(rarities,w.rarityFilter)}</select></label>
        <label>使用状态<select data-inventory-usability>${selectOptions(usability,w.usabilityFilter)}</select></label>
        <label class="next-inventory-check"><input type="checkbox" data-inventory-owned-only ${w.ownedOnly?'checked':''}> 仅显示持有物品</label>
        <label>排序<select data-inventory-sort>${selectOptions(sorts,w.sortMode)}</select></label>
        <div class="next-inventory-inline"><button type="button" class="next-area-small" data-inventory-sort-direction><span>${w.sortDirection==='asc'?'升序 ↑':'降序 ↓'}</span></button><button type="button" class="next-area-small" data-inventory-reset-order><span>恢复排序</span></button></div>
      </div></details><button type="button" class="next-area-small" data-inventory-clear><span>清除筛选</span></button>
    </div></div>`;
}
function tileStamp(w:InventoryWorkspaceState,row:InventoryRow):string{
  return JSON.stringify([row.name,row.rarity,row.count,row.item?.icon,row.item?.iconPicId,w.selectedItemId===row.id,w.sortMode==='custom']);
}
function renderTile(ctx:UIContext,w:InventoryWorkspaceState,row:InventoryRow):string{
  const e=ctx.escapeHtml;
  return renderNextItemTile(ctx,{
    key:'item:'+row.id, name:row.name, rarity:row.rarity,quantity:ctx.formatNumber(row.count), selected:w.selectedItemId===row.id,
    art:renderNextItemArt(ctx,row.item,artPart(row.id)),pieceId:'inventory-item:'+row.id,
    actionAttrs:'data-inventory-select="'+e(row.id)+'"',ownerAttrs:'data-inventory-item-id="'+e(row.id)+'" data-next-inventory-stamp="'+e(tileStamp(w,row))+'"',draggable:w.sortMode==='custom'
  });
}
function emptyGrid(r:InventoryQueryResult):string{
  return `<div class="next-inventory-empty" data-ui-key="empty"><h3>${r.allRows.length?'没有符合条件的物品':'背包目前为空'}</h3><p>${r.allRows.length?'调整筛选后继续查看。':'获得物品后会显示在这里。'}</p><button type="button" class="next-area-small" data-inventory-clear><span>清除筛选</span></button></div>`;
}
function renderGrid(ctx:UIContext,w:InventoryWorkspaceState,r:InventoryQueryResult){
  return r.rows.map(row=>renderTile(ctx,w,row)).join('')||emptyGrid(r);
}
function reason(row:InventoryRow):string{
  if(!row.item)return '物品定义缺失';
  if(row.type!=='consumable')return '这类物品无需直接使用';
  if(row.count<1)return '当前没有持有';
  return row.usable?'':'使用条件未满足';
}
function renderDetail(ctx:UIContext,w:InventoryWorkspaceState,row?:InventoryRow){
  if(!row)return '<div class="next-inventory-empty"><h3>尚未选择物品</h3><p>选择物品方格，查看它的说明与可用操作。</p></div>';
  const e=ctx.escapeHtml,item=row.item,why=reason(row);
  const effects=item?.useEffects??[], pickup=item?.pickupEffects??[];
  const held=normalizeOwnedAffectorRules(item).flatMap(row=>describeAffectorBundle(row.rule,ctx.nameOf));
  return `<article class="next-inventory-detail" data-ui-key="item-detail:${e(row.id)}" data-next-motion-piece="inventory-detail:${e(row.id)}">
     <div class="next-inventory-art" data-item-rarity="${e(row.rarity??'unknown')}">${renderNextItemArt(ctx,item,artPart(row.id,true))}</div>
     <div class="next-inventory-heading"><small>${row.rarity?rarities[row.rarity]:'未定义'} · ${row.type?types[row.type]:'未知物品'}</small><h2>${e(row.name)}</h2><strong>持有 <span data-next-inventory-owned>${ctx.formatNumber(row.count)}</span>${row.maxStack!==null?' / '+ctx.formatNumber(row.maxStack):''}</strong></div>
     <p>${e(row.description)}</p>
     ${effects.length?`<section><h3>使用效果</h3><ul>${effects.map(effect=>'<li>'+e(describeEffect(effect,ctx.nameOf))+'</li>').join('')}</ul></section>`:''}
     ${pickup.length?'<section><h3>获得时</h3><ul>'+pickup.map(effect=>'<li>'+e(describeEffect(effect,ctx.nameOf))+'</li>').join('')+'</ul></section>':''}
     ${held.length?`<section><h3>持有效果</h3><ul>${held.map(line=>'<li>'+e(line)+'</li>').join('')}</ul></section>`:''}
     ${item?.sellPrice?`<small>参考售价：${ctx.formatNumber(item.sellPrice.amount)} ${e(ctx.nameOf('resource',item.sellPrice.resourceId))}</small>`:''}
     <div class="next-inventory-use"><button type="button" class="next-area-small next-inventory-use-button" data-inventory-use="${e(row.id)}"${row.usable?'':' disabled'}><span>使用 1 件</span></button>${why?'<small>'+e(why)+'</small>':''}</div>
     ${w.sortMode==='custom'?'<div class="next-inventory-inline"><button type="button" class="next-area-small" data-next-inventory-move="up"><span>向前移</span></button><button type="button" class="next-area-small" data-next-inventory-move="down"><span>向后移</span></button></div>':''}
    </article>`;
}
const queryKey=(w:InventoryWorkspaceState)=>JSON.stringify([w.query,w.typeFilter,w.rarityFilter,w.usabilityFilter,w.ownedOnly]);
export function renderNextInventoryPage(ctx:UIContext,state:InventoryPageState):string{
  const {workspace:w,rows:r,selected}=project(ctx,state);
  return `<main class="next-area-page next-inventory-page" data-next-inventory-page data-next-inventory-query-key="${ctx.escapeHtml(queryKey(w))}">
     ${renderNextGameHud('背包')}
     <div class="next-area-layout next-inventory-layout">
       <aside class="next-area-column" data-next-inventory-left data-next-motion-clip="inventory-left">${renderOverlayScrollbar(renderLeft(ctx,w,r))}</aside>
       <section class="next-area-column" data-next-inventory-center data-next-motion-clip="inventory-center"><header class="next-inventory-bar"><strong>物品库</strong><small data-next-inventory-result>${r.counts.resultKinds} 种 · ${ctx.formatNumber(r.counts.resultCount)} 件</small></header>${renderOverlayViewport('next-inventory-grid-scroll','data-next-inventory-scroll data-next-motion-clip="inventory-grid"',`<div class="next-item-grid" data-next-inventory-grid>${renderGrid(ctx,w,r)}</div>`)}</section>
       <aside class="next-area-column" data-next-inventory-right data-next-motion-clip="inventory-right"><header class="next-inventory-bar"><strong>物品详情</strong></header>${renderOverlayViewport('next-inventory-scroll next-inventory-inspector','data-next-inventory-detail data-next-motion-clip="inventory-detail"',renderDetail(ctx,w,selected))}</aside>
     </div>
  </main>`;
}
const inventoryPositions=createNextScrollMemory<InventoryWorkspaceState>();
const inventoryFold=new WeakMap<InventoryWorkspaceState,{owner:string;open:boolean}>();
const inventoryScrollSelector='[data-next-inventory-filter-scroll],[data-next-inventory-scroll],[data-next-inventory-detail]';
function inventoryPosition(node:HTMLElement):string{
  if(node.hasAttribute('data-next-inventory-filter-scroll'))return 'filters';
  if(node.hasAttribute('data-next-inventory-scroll'))return 'grid:'+node.closest<HTMLElement>('[data-next-inventory-page]')?.dataset.nextInventoryQueryKey;
  return 'detail:'+(node.firstElementChild as HTMLElement|undefined)?.dataset.uiKey;
}
export function bindNextInventoryPositions(root:HTMLElement,w:InventoryWorkspaceState,owner:string):()=>void{
  const positions=inventoryPositions(w,owner),filters=root.querySelector<HTMLDetailsElement>('[data-next-inventory-secondary]');
  const previous=inventoryFold.get(w);if(filters&&previous?.owner===owner)filters.open=previous.open;
  restoreNextScrolls(root,positions,inventoryPosition,inventoryScrollSelector);
  return ()=>{
    captureNextScrolls(root,positions,inventoryPosition,inventoryScrollSelector);
    inventoryFold.set(w,{owner,open:root.querySelector<HTMLDetailsElement>('[data-next-inventory-secondary]')?.open??false});
  };
}
const parse=(root:HTMLElement,html:string)=>{const box=root.ownerDocument.createElement('div');box.innerHTML=html;return box;};
export function refreshNextInventoryPage(root:HTMLElement,ctx:UIContext,update:NextPageRefresh):NextPageVisualModel{
  const {workspace:w,rows:r,selected}=project(ctx,update.state);
  const left=root.querySelector<HTMLElement>('[data-next-inventory-left]')!;
  const fresh=parse(root,renderLeft(ctx,w,r));
  const live=left.querySelector<HTMLElement>('[data-next-inventory-filter-scroll]')!;
  const leftTop=takeNextScrollTop(live);
  const open=live.querySelector<HTMLDetailsElement>('[data-next-inventory-secondary]')?.open??false;
  fresh.querySelector<HTMLDetailsElement>('[data-next-inventory-secondary]')!.open=open;
  patchEditorDOM(live,fresh.firstElementChild as HTMLElement,update.beforeRemove);
  restoreNextScrollTop(live,leftTop);
  // The native checked property has a dirty flag after user input. The
  // attribute alone cannot restore the filter when clear resets its state.
  const owned=live.querySelector<HTMLInputElement>('[data-inventory-owned-only]');
  if(owned&&owned.checked!==w.ownedOnly)owned.checked=w.ownedOnly;
  const result=root.querySelector('[data-next-inventory-result]')!,resultText=r.counts.resultKinds+' 种 · '+ctx.formatNumber(r.counts.resultCount)+' 件';
  if(result.textContent!==resultText)result.textContent=resultText;
  const scroll=root.querySelector<HTMLElement>('[data-next-inventory-scroll]')!,grid=root.querySelector<HTMLElement>('[data-next-inventory-grid]')!;
  const changedQuery=root.dataset.nextInventoryQueryKey!==queryKey(w);
  root.dataset.nextInventoryQueryKey=queryKey(w);
  // Keep the first visible cell's identity and its viewport-relative offset.
  // On a genuine query change, begin reading the newly filtered result at the top.
  const viewport=scroll.getBoundingClientRect();
  const anchor=Array.from(grid.children).find(node=>node.getBoundingClientRect().bottom>viewport.top&&node instanceof HTMLElement&&!!node.dataset.inventoryItemId) as HTMLElement|undefined;
  const offset=anchor?anchor.getBoundingClientRect().top-viewport.top:0,oldTop=takeNextScrollTop(scroll);
  const old=new Map(Array.from(grid.children,node=>[(node as HTMLElement).dataset.uiKey,node as HTMLElement]));
  // Fact-only updates never re-render unrelated cells or their illustrations.
  for(const [index,row] of r.rows.entries()){
    const key='item:'+row.id,prior=old.get(key);old.delete(key);
    let cell=prior;
    if(!cell||cell.dataset.nextInventoryStamp!==tileStamp(w,row)){
      const target=parse(root,renderTile(ctx,w,row)).firstElementChild as HTMLElement;
      cell=prior?patchUnit(prior,target,update):target;
    }
    if(grid.children[index]!==cell)grid.insertBefore(cell,grid.children[index]??null);
  }
  if(!r.rows.length){
    const prior=old.get('empty');old.delete('empty');
    const target=parse(root,emptyGrid(r)).firstElementChild as HTMLElement;
    const empty=prior?patchUnit(prior,target,update):target;
    if(grid.firstElementChild!==empty)grid.insertBefore(empty,grid.firstElementChild);
  }
  for(const row of old.values()){update.beforeRemove(row);row.remove();}
  if(changedQuery)restoreNextScrollTop(scroll,0);
  else if(anchor?.isConnected&&Math.abs(oldTop-scroll.scrollTop)<1)restoreNextScrollTop(scroll,scroll.scrollTop+(anchor.getBoundingClientRect().top-viewport.top)-offset);
  else restoreNextScrollTop(scroll,oldTop);
  const detail=root.querySelector<HTMLElement>('[data-next-inventory-detail]')!,target=parse(root,renderDetail(ctx,w,selected)).firstElementChild as HTMLElement;
  const current=detail.firstElementChild as HTMLElement;
  const detailChanged=current.dataset.uiKey!==target.dataset.uiKey;
  const positions=inventoryPositions(w,nextScrollOwner(ctx.game));
  captureNextScrolls(detail,positions,inventoryPosition,'[data-next-inventory-detail]');
  if(detailChanged){update.beforeRemove(current);current.replaceWith(target);}
  else patchUnit(current,target,update);
  restoreNextScrolls(detail,positions,inventoryPosition,'[data-next-inventory-detail]',true);
  return visual(ctx,r,selected);
}