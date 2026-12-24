import type { Amount } from '../../../arona-clicker/contracts/economy/payment';
import type { UIContext } from '../../runtime/context';
import type { ShopWorkspaceState } from '../../workspace/workspace-state';
import { commerceReason } from '../../controller/commerce-feedback';
import { renderResourceStrip } from '../shared/header';
import { renderWorkspaceFrame } from '../shared/workspace-frame';
import type { WorkspaceFrameSpec } from '../../workspace/workspace-frame-contracts';
import { renderUIHost } from '../../presentation/presentation-service';

interface ShopWorkspaceView {
  shop: any;
  entries: string;
  feed: string;
  cart: string;
  costs: string;
  canCheckout: boolean;
}

export function exactPrice(amount: Amount, quantity = 1): string {
  const units = (BigInt(amount.units) * BigInt(quantity)).toString();
  if (!amount.scale) return units;
  const padded = units.padStart(amount.scale + 1, '0');
  const whole = padded.slice(0, -amount.scale);
  const small = padded.slice(-amount.scale).replace(/0+$/, '');
  return small ? whole + '.' + small : whole;
}

function buildView(ctx: UIContext, workspace: ShopWorkspaceState): ShopWorkspaceView | null {
  const shop = ctx.game.shopService.getShop(workspace.shopId);
  if (!shop) return null;
  const cart = workspace.session.lines();
  const preview = cart.length ? ctx.game.shopService.quote({ shopId: workspace.shopId, spotId: workspace.spotId, lines: cart }) : null;
  workspace.displayedOffer = preview?.status === 'ready'
    ? { revision: workspace.session.revision, confirmation: { accepted: preview.terms } }
    : undefined;
  const entryCard = (entry: typeof shop.entries[number]) => {
    const availability = ctx.game.shopService.availability(workspace.shopId, workspace.spotId, entry.id);
    if (!availability || availability.status === 'hidden') return '';
    const count = cart.find(line => line.entryId === entry.id)?.quantity ?? 0;
    const disabled = availability.status !== 'available';
    const status = availability.status === 'sold-out' ? '售罄' : availability.status === 'locked' ? '未满足条件' : '可购买';
    const remaining = availability.stockRemaining === null ? '库存不限' : `余量 ${availability.stockRemaining}`;
    const unitPreview = ctx.game.shopService.unitPrice(workspace.shopId, workspace.spotId, entry.id);
    const price = unitPreview === null ? '报价不可用' : unitPreview
      .map(row => `${exactPrice(row.unit, row.quantity)} ${ctx.escapeHtml(ctx.nameOf(row.account.kind === 'resource' ? 'resource' : 'item', row.account.id))}`)
      .join(' · ') || '无消耗';
    return `<article class="mini-card shop-product-card ${disabled ? 'closed' : ''}"><div class="mini-card-title-row"><strong class="mini-card-title">${ctx.escapeHtml(entry.name)}</strong><small class="mini-status">${status}</small></div><div class="shop-product-card__price">${price}</div><div class="shop-product-card__meta"><span>${remaining}</span>${count ? `<span>已选 ${count}</span>` : ''}</div><button class="mini-action shop-product-card__action" data-shop-select="${ctx.escapeHtml(entry.id)}" ${disabled ? 'disabled' : ''}>选择</button></article>`;
  };
  const sections = (shop.sections ?? []).map(section => {
    if (section.condition && !ctx.game.conditionSystem.evaluateGroup(section.condition, ctx.game.state)) return '';
    const entries = shop.entries.filter(entry => entry.sectionId === section.id).map(entryCard).join('');
    return entries ? `<section class="shop-workspace__section"><header><h3>${ctx.escapeHtml(section.name)}</h3>${section.description ? `<p>${ctx.escapeHtml(section.description)}</p>` : ''}</header>${entries}</section>` : '';
  }).join('');
  const unsectioned = shop.entries.filter(entry => !entry.sectionId).map(entryCard).join('');
  const entries = sections || unsectioned ? `${sections}${unsectioned ? `<section class="shop-workspace__section">${unsectioned}</section>` : ''}` : '<p class="modal-empty">暂无可见商品。</p>';
  const costs = preview?.payment?.accounts
    .map(row => {
      const label = ctx.escapeHtml(ctx.nameOf(row.account.kind === 'resource' ? 'resource' : 'item', row.account.id));
      return [
        row.debit.units !== '0' ? `付 ${exactPrice(row.debit)} ${label}` : '',
        row.credit.units !== '0' ? `得 ${exactPrice(row.credit)} ${label}` : '',
        row.missing.units !== '0' ? `缺 ${exactPrice(row.missing)} ${label}` : '',
        row.capacityExceeded ? `${label} 超过背包容量` : '',
      ].filter(Boolean).join(' · ');
    }).filter(Boolean).join('，') || (preview?.status === 'blocked' ? ctx.escapeHtml(commerceReason(preview.reason)) : '无');
  const cartRows = cart.map(line => `<li><span>${ctx.escapeHtml(shop.entries.find(entry => entry.id === line.entryId)?.name ?? line.entryId)}</span><span>× ${line.quantity}</span></li>`).join('') || '<li>购物车为空</li>';
  const feed = workspace.feed.slice(-8).map(item => `<li class="shop-feed-${item.kind}">${ctx.escapeHtml(item.text)}</li>`).join('') || '<li>欢迎光临。</li>';
  return { shop, entries, feed, cart: cartRows, costs, canCheckout: preview?.status === 'ready' && !workspace.checkoutUnconfirmed };
}

export function createShopWorkspaceFrame(ctx: UIContext, workspace: ShopWorkspaceState): WorkspaceFrameSpec {
  const view = buildView(ctx, workspace);
  const shopTabs = (panel: 'left' | 'center' | 'right', content: string) => renderUIHost(ctx, { hostId: `${panel}Panel.tabs`, surface: 'tabs', className: `ui-cluster ui-cluster--${panel}-tabs-region panel-tabs-region shop-workspace__tab`, content: `<div class="switch-tabs"><div class="switch-tabs-content">${content}</div></div>` });
  const leftHeader = shopTabs('left', '<button class="ui-control ui-control--tab switch-tab active" data-shop-leave>← 返回 Spot</button>');
  const centerHeader = shopTabs('center', `<span class="shop-workspace__title">${ctx.escapeHtml(view?.shop.name ?? '商店')}</span>`);
  const rightHeader = shopTabs('right', '<span class="shop-workspace__title">持有与结算</span>');
  const left = view ? `<div class="shop-workspace__feed"><h3>店内消息</h3><ul>${view.feed}</ul></div>` : '<p class="modal-empty">商店不存在。</p>';
  const center = view ? `<div class="shop-workspace__catalog"><header><p>${ctx.escapeHtml(view.shop.description ?? '')}</p></header>${view.entries}</div>` : '<p class="modal-empty">无法加载商店。</p>';
  const right = view ? `<section class="shop-workspace__settlement">${renderResourceStrip(ctx)}<div class="shop-workspace__holdings">${renderHoldings(ctx)}</div><h4>待结算清单</h4><ul>${view.cart}</ul><p>预计消耗：${view.costs}</p></section>` : '<p class="modal-empty">无法加载商店。</p>';
  const actions = view
    ? `<div class="shop-workspace__actions"><button data-shop-cancel ${workspace.session.lines().length ? '' : 'disabled'}>撤销</button><button class="primary-button" data-shop-checkout ${view.canCheckout ? '' : 'disabled'}>结算</button></div>`
    : '<div class="shop-workspace__actions"><button data-shop-leave>返回 Spot</button></div>';
  return { updates: 'external', id: 'shop',
    layout: { responsive: 'single-column' },
    columns: [{ key: 'left', width: 'var(--workspace-left-width)', slot: 'left', workspaceOwner: 'shop', hostId: 'leftPanel.shop.feed', themeScope: 'left.shop.feed', surface: 'panel', className: 'shop-workspace__left', header: leftHeader, content: left },
      { key: 'center', width: 'var(--workspace-center-width)', slot: 'center', workspaceOwner: 'shop', hostId: 'centerPanel.shop.catalog', themeScope: 'center.shop.catalog', surface: 'panel', className: 'shop-workspace__center', header: centerHeader, content: center, scroll: 'content' },
      { key: 'right', width: 'var(--workspace-right-width)', slot: 'right', workspaceOwner: 'shop', hostId: 'rightPanel.shop.settlement', themeScope: 'right.shop.settlement', surface: 'panel', className: 'shop-workspace__right', header: rightHeader, content: right, footer: actions }]
  };
}

export function renderShopWorkspace(ctx: UIContext, workspace: ShopWorkspaceState): string {
  return renderWorkspaceFrame(ctx, createShopWorkspaceFrame(ctx, workspace));
}

function renderHoldings(ctx: UIContext): string {
  return ctx.game.shopService.listResourceDefinitions().slice(0, 8).map(def => `<span class="shop-holding"><small>${ctx.escapeHtml(def.label)}</small><strong data-resource="${ctx.escapeHtml(def.resourceId)}">${ctx.formatNumber(ctx.game.getView().resources[def.resourceId] ?? 0)}</strong></span>`).join('') || '<span>暂无可用货币</span>';
}
