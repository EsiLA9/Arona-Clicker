// ============================================================
// ui/components/collection-modal.ts — 图鉴弹窗（含收集类型 Switch）
//
// 汇总"被动闲聊收集"与"色彩收集"两个子面板，顶部用 Switch
// 在两类之间切换。内容体由 controller 的弹窗按钮打开。
// 弹窗挂载于 body（ModalManager），Tooltip 由 PopoverManager
// 事件委托处理，切换重渲染不影响悬停详情。
// ============================================================

import { createUIContext, type UIContext } from '../../runtime/context';
import type { GameReadModel } from '../../../arona-clicker/contracts/index';
import type { ModalManager } from '../../interaction/modal';
import { renderCollectionBody, renderGroupCodex, renderEquipmentCodex } from './collection';
import { playerCharacterCollection, renderCurrentCharacterStats, renderHistoricalCharacterStats } from '../character/character-history';

interface CharacterSelection {
  selected?: string;
  last?: string;
  variants: Map<string,string>;
  indexScroll: number;
}
const initialCharacterSelection = (): CharacterSelection => ({ variants:new Map(), indexScroll:0 });

/** 图鉴弹窗的收集类型。 */
export type CollectionTab = 'stories' | 'groups' | 'equipments' | 'characters';

const TABS: { id: CollectionTab; label: string }[] = [
  { id: 'stories', label: '闲聊收集' },
  { id: 'groups', label: '色彩组收集' },
  { id: 'equipments', label: '装备图鉴' },
  { id: 'characters', label: '角色收藏' },
];

/** Switch 头部：当前类型高亮。 */
function tabBar(ctx: UIContext, tab: CollectionTab, scope: string): string {
  return `
    <div class="switch-tabs coll-switch" role="tablist" aria-label="图鉴分类">
      ${TABS.filter(row => row.id !== 'characters' || ctx.game.registry.characterVariants.size > 0).map(t => `
        <button type="button" role="tab" aria-selected="${t.id === tab}" aria-controls="${scope}-tabpanel-${t.id}" tabindex="${t.id === tab ? '0' : '-1'}" class="switch-tab ${t.id === tab ? 'active' : ''}" data-collection-tab="${t.id}">${t.label}</button>
      `).join('')}
    </div>`;
}

/** 按当前类型渲染正文（含分区标题）。 */
function bodyHtml(ctx: UIContext, tab: CollectionTab, selection: CharacterSelection): string {
  if (tab === 'characters') return renderCharacterCollection(ctx,selection);
  if (tab === 'groups') {
    return `
      <section class="codex-section">
        <h2 class="codex-section-title">色彩组收集与管理</h2>
        <p class="codex-section-hint">每份色彩组都是可收集的「主题皮肤」：解锁后可在顶栏色彩面板切换。</p>
        ${renderGroupCodex(ctx)}
      </section>`;
  }
  if (tab === 'equipments') {
    return `
      <section class="codex-section">
        <h2 class="codex-section-title">色彩装备图鉴</h2>
        <p class="codex-section-hint">装备捆绑头像视觉 + 数值效用，可装备到学生身上。</p>
        ${renderEquipmentCodex(ctx)}
      </section>`;
  }
  return `
    <section class="codex-section">
      <h2 class="codex-section-title">被动闲聊收集</h2>
      <p class="codex-section-hint">按闲聊池归类你触发过的被动剧情，打勾表示已收集。</p>
      ${renderCollectionBody(ctx)}
    </section>`;
}

function renderCharacterCollection(ctx: UIContext, selection: CharacterSelection): string {
  const list = playerCharacterCollection(ctx);
  const row = list.find(entry => entry.id === selection.selected);
  const esc = ctx.escapeHtml;
  if (!row) {
    selection.selected = undefined;
    return `<section class="codex-section" data-collection-character-list>
      <h2 class="codex-section-title">角色收藏 · 全局</h2>
      <p class="codex-section-hint">角色历史跟随存档。当前持有随角色的持有范围变化。</p>
      ${list.length ? `<div class="coll-character-choices">${list.map(entry => `<button type="button" class="switch-tab${selection.last===entry.id?' active':''}" data-collection-character="${esc(entry.id)}">${esc(entry.name)} · ${entry.variants.length} 个形态</button>`).join('')}</div>` : '<p>还没有获得过角色。</p>'}
    </section>`;
  }
  const requested = selection.variants.get(row.id);
  const variant = row.variants.find(entry => entry.id === requested) ?? row.variants[0]!;
  const stats = ctx.game.statsService.characterStatistics('global',{kind:'character',id:row.id});
  return `<section class="codex-section" data-collection-character-detail>
    <button type="button" class="switch-tab" data-collection-back>‹ 返回角色列表</button>
    <h2 class="codex-section-title">${esc(row.name)}</h2>
    <p class="codex-section-hint">原型 · 全局 · 曾获 ${stats?.variantsAcquired ?? 0} 个形态 / ${stats?.acquisitions ?? 0} 次</p>
    <div class="coll-character-choices" aria-label="已获形态">
      ${row.variants.map(entry => `<button type="button" class="switch-tab${entry.id===variant.id?' active':''}" aria-pressed="${entry.id===variant.id}" data-collection-variant="${esc(entry.id)}">${esc(entry.name)}</button>`).join('')}
    </div>
    <h3>${esc(variant.name)}</h3>
    <h4>当前持有与进度</h4>
    ${renderCurrentCharacterStats(ctx,variant.id)}
    <h4>形态历史 · 全局</h4>
    ${renderHistoricalCharacterStats(ctx,variant.stats)}
  </section>`;
}

/** The modal owns only navigation. Runtime state is read afresh after relevant committed events. */
export function renderCollectionModalBody(ctx: UIContext, tab: CollectionTab, selection = initialCharacterSelection(), scope = 'collection'): string {
  return `${tabBar(ctx,tab,scope)}<div class="collection-body" id="${scope}-tabpanel-${tab}" role="tabpanel" aria-label="${TABS.find(item => item.id === tab)?.label ?? '图鉴内容'}">${bodyHtml(ctx,tab,selection)}</div>`;
}

let nextCollectionSurface = 0;
const refreshByOwner = new WeakMap<ModalManager,() => void>();

export function refreshCharacterCollection(modal: ModalManager): void {
  refreshByOwner.get(modal)?.();
}

export function openCollectionModal(modal: ModalManager, game: GameReadModel, decorate?: (panel: HTMLElement) => void): void {
  const selection = initialCharacterSelection();
  const scope = 'collection-' + (++nextCollectionSurface);
  let tab: CollectionTab = 'stories';
  const panel = modal.open({
    title:'图鉴 · 收集',
    body:renderCollectionModalBody(createUIContext(game),tab,selection,scope),
    width:640,
    ...(decorate ? {mount: ({panel,publish}) => { decorate(panel); publish(); }} : {}),
    onClose:() => { refreshByOwner.delete(modal); },
  });
  const body = panel.querySelector<HTMLElement>('.modal-body')!;
  const repaint = (focus?: (node: HTMLButtonElement) => boolean) => {
    if (!modal.owns(panel) || !modal.isOpen()) return;
    if (tab === 'characters' && game.registry.characterVariants.size === 0) tab = 'stories';
    const scroll = body.scrollTop;
    const active = body.ownerDocument.activeElement;
    body.innerHTML = renderCollectionModalBody(createUIContext(game),tab,selection,scope);
    body.scrollTop = scroll;
    const matches = focus ?? (active instanceof HTMLButtonElement ? (node: HTMLButtonElement) =>
      ['collectionTab','collectionCharacter','collectionVariant'].some(key =>
        active.dataset[key] !== undefined && active.dataset[key] === node.dataset[key]) : undefined);
    if (matches) [...body.querySelectorAll<HTMLButtonElement>('button')].find(matches)?.focus({preventScroll:true});
  };
  refreshByOwner.set(modal,() => { if (tab === 'characters') repaint(); });
  body.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const button = event.target;
    if (!(button instanceof HTMLButtonElement) || !button.matches('[data-collection-tab][role="tab"]')) return;
    const tablist = button.closest('[role="tablist"]');
    if (!tablist || !body.contains(tablist)) return;
    const tabs = [...tablist.querySelectorAll<HTMLButtonElement>('[data-collection-tab]:not(:disabled):not([hidden])')];
    const index = tabs.indexOf(button);
    if (index < 0) return;
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
      : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    event.preventDefault();
    tabs[next].click();
  });
  body.addEventListener('click', event => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button');
    if (!button) return;
    const change = button.dataset.collectionTab as CollectionTab | undefined;
    if (change && TABS.some(row => row.id === change)) {
      tab = change;
      repaint(node => node.dataset.collectionTab === change);
    } else if (button.dataset.collectionCharacter) {
      selection.indexScroll = body.scrollTop;
      selection.selected = selection.last = button.dataset.collectionCharacter;
      repaint(node => node.hasAttribute('data-collection-back'));
      body.scrollTop = 0;
    } else if (button.dataset.collectionVariant && selection.selected) {
      const id = button.dataset.collectionVariant;
      selection.variants.set(selection.selected,id);
      repaint(node => node.dataset.collectionVariant === id);
    } else if (button.hasAttribute('data-collection-back')) {
      selection.selected = undefined;
      repaint(node => node.dataset.collectionCharacter === selection.last);
      body.scrollTop = selection.indexScroll;
    }
  });
}
