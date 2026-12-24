// ============================================================
// ui/controller-actions-contacts.ts — UI 控制器：通讯录 / 角色 / 招募 / 成长
// 从 controller.ts 的 bindActions 拆出：select-variant / 对话空间 /
//   输入中推送 / 装备 / Gacha 入口 / add-exp / breakthrough
// ============================================================

import type { StarQuote } from '../../arona-clicker/contracts/character/star-settlement';
import type { UIController } from './controller';
import { nextContactBlocked, nextContactValid } from '../components/character/next-contacts-page';
import { GEAR_REASON_TEXT } from '../components/character/contacts';
import { createUIContext, escapeHtml } from '../runtime/context';
import { commerceLedgerFeedback, commerceRejected, commerceUnknown } from './commerce-feedback';
import { patchCharacterCultivation } from '../components/character/character-cultivation';

const breakthroughBindings = new WeakMap<HTMLButtonElement, {
  shown: StarQuote;
  submitting: boolean;
  indeterminate: boolean;
}>();

/** An ordinary cultivation click updates its existing values and the matching contact level only. */
export function refreshCultivation(ctrl: UIController, variantId: string, feedback?: string): void {
  if(ctrl.isNextAreaPageMounted()&&ctrl.panelState.workspace?.type==='contacts'){ctrl.refreshMountedNextGamePage(undefined,['left','right']);return;}
  const view = ctrl.game.rosterSystem.cultivationOf(ctrl.game.state, variantId);
  if (!view) return;
  const hosts = Array.from(ctrl.root.querySelectorAll<HTMLElement>('[data-character-cultivation]'))
    .filter(element => element.dataset.characterCultivation === variantId);
  if (!hosts.length) {
    // Recover only the inspector if its cultivation region is unexpectedly missing.
    if (feedback !== undefined) ctrl.refreshPanels(['right']);
    return;
  }
  const ctx = createUIContext(ctrl.game);
  let shown: StarQuote | undefined;
  for (const host of hosts) {
    patchCharacterCultivation(ctx, host, variantId, view);
    const button = host.querySelector<HTMLButtonElement>('[data-breakthrough]');
    const binding = button && breakthroughBindings.get(button);
    if (button && binding) {
      // This update also replaces the displayed cost and tier, without replacing the button.
      binding.shown = shown ??= ctrl.commands.quoteStar(variantId);
      if (binding.indeterminate) button.disabled = true;
    }
    const status = host.querySelector<HTMLElement>('[data-cultivation-feedback]');
    if (status && feedback !== undefined) status.textContent = feedback;
  }
  ctrl.root.querySelectorAll<HTMLElement>('[data-contact-level]').forEach(element => {
    if (element.dataset.contactLevel === variantId) element.textContent = `Lv.${view.level}`;
  });
}

/** 装备动作失败提示（复用组件层文案表）。 */
function gearReasonText(reason?: string): string {
  return (reason && GEAR_REASON_TEXT[reason]) || '操作不可用';
}

/**
 * 打开对话空间即推：队列非空且无进行中演出时立即推送就绪队列顶
 * （§2 轴 B 进入即推 / §3 尾巴强制优先）。"正在输入"节奏由页级打字提示承担（§4）。
 */
function pushReadyTop(ctrl: UIController, variantId: string,activate=true): void {
  if(activate)ctrl.commands.activateStorySpace(variantId);
  if (!ctrl.game.rosterSystem.isOwned(ctrl.game.state, variantId)) return;
  if (ctrl.game.getStoryView(variantId)) return; // 沙盒有进行中演出：直接恢复，不打断
  if (ctrl.game.story.readyStepCount(variantId) <= 0) return;
  ctrl.commands.triggerAffectionPush(variantId);
}

const nextContactBindings = new WeakSet<HTMLElement>();

/** Incremental roster patches may provide the button itself rather than its parent. */
function contactTargets<T extends HTMLElement>(scope: ParentNode, selector: string): T[] {
  const targets = [...scope.querySelectorAll<T>(selector)];
  if(scope instanceof HTMLElement && scope.matches(selector) && scope.closest('[data-next-area-page]'))targets.unshift(scope as T);
  return targets;
}
function bindNextContactOnce(button:HTMLElement):boolean {
  if(nextContactBindings.has(button))return false;
  nextContactBindings.add(button);return true;
}
function nextContactEnabled(ctrl:UIController,button:HTMLElement):boolean {
  return button.isConnected&&ctrl.root.contains(button)&&!button.matches(':disabled,[aria-disabled="true"]');
}
/** 绑定通讯录 / 角色面板、招募入口与角色成长事件（render 后调用）。 */
export function bindContactsActions(ctrl: UIController, scope: ParentNode = ctrl.root): void {
  // --- 通讯录 / 角色（Character 重构 UI） ---
  contactTargets<HTMLButtonElement>(scope,'[data-select-variant]').forEach(button => {
    const next=!!button.closest('[data-next-area-page]');
    if(next&&!bindNextContactOnce(button))return;
    button.addEventListener('click', () => {
      const selectedVariantId = button.dataset.selectVariant;
      if (!selectedVariantId) return;
      if(next){
        const ctx=createUIContext(ctrl.game),w=ctrl.panelState.workspace;
        if(!nextContactEnabled(ctrl,button)||w?.type!=='contacts'||!nextContactValid(ctx,selectedVariantId)||nextContactBlocked(ctx,ctrl.panelState)||ctrl.modal.isOpen())return;
        if(w.selectedVariantId===selectedVariantId&&w.conversationVariantId===selectedVariantId)return;
      }
      if (ctrl.panelState.workspace?.type === 'contacts') {
        ctrl.selectContactsVariant(selectedVariantId);
      } else {
        ctrl.openCharacterWorkspace(selectedVariantId);
        ctrl.panelState.leftTab = 'contacts';
        ctrl.panelState.rightTab = 'character';
      }
      ctrl.panelState.storyGate = null; // 换流后浮层失效（owner 已不属于当前流）
      if(!next)ctrl.scroll.forceToBottom();
      // 未读即推：队列非空时立即送达队列顶（打字节奏由剧情首条 talk 页承担）
      const variantId = ctrl.panelState.conversationVariantId;
      if (variantId&&(!next||variantId===selectedVariantId)) pushReadyTop(ctrl, variantId,!next);
      if (ctrl.panelState.workspace?.type === 'contacts') ctrl.refreshPanels(['left', 'center', 'right']);
      else if (ctrl.panelState.workspace) ctrl.refreshWorkspace();
      else ctrl.refreshPanels(['left', 'center', 'right']);
    });
  });
  contactTargets<HTMLElement>(scope,'[data-character-workspace-leave], [data-contacts-workspace-leave]').forEach(button => {
    const next=!!button.closest('[data-next-area-page]');
    if(next&&!bindNextContactOnce(button))return;
    button.addEventListener('click', () => {
      if(next&&(!nextContactEnabled(ctrl,button)||nextContactBlocked(createUIContext(ctrl.game),ctrl.panelState)||ctrl.modal.isOpen()))return;
      ctrl.disposeWorkspace();
    });
  });
  contactTargets<HTMLButtonElement>(scope,'[data-next-character-inspect]').forEach(button=>{
    if(!bindNextContactOnce(button))return;
    button.addEventListener('click',()=>{
      const id=button.dataset.nextCharacterInspect,ctx=createUIContext(ctrl.game),w=ctrl.panelState.workspace;
      if(!id||!nextContactEnabled(ctrl,button)||w?.type!=='contacts'||w.selectedVariantId!==id||!nextContactValid(ctx,id)||nextContactBlocked(ctx,ctrl.panelState)||ctrl.modal.isOpen())return;
      ctrl.openCharacterWorkspace(id);ctrl.render();
    });
  });
  // 对话空间返回键：回到一般聊天（并取消左侧该学生的 active 选中态）
  scope.querySelector('[data-conversation-back]')?.addEventListener('click', () => {
    ctrl.commands.activateStorySpace(null);
    if (ctrl.panelState.workspace?.type === 'contacts') {
      ctrl.panelState.workspace.conversationVariantId = null;
      ctrl.panelState.conversationVariantId = null;
      ctrl.panelState.storyGate = null;
      ctrl.scroll.forceToBottom();
      ctrl.refreshPanels(['left', 'center']);
      return;
    }
    if (ctrl.panelState.workspace?.type === 'story') {
      ctrl.panelState.workspace.conversationOwner = null;
      ctrl.panelState.workspace.mode = 'overview';
      ctrl.panelState.conversationVariantId = null;
      ctrl.panelState.storyGate = null;
      ctrl.scroll.forceToBottom();
      ctrl.refreshPanels(['left', 'center']);
      return;
    }
    ctrl.panelState.conversationVariantId = null;
    ctrl.panelState.selectedVariantId = null;
    ctrl.panelState.centerTab = 'chat';
    ctrl.panelState.storyGate = null; // 换流后浮层失效（owner 已不属于当前流）
    ctrl.scroll.forceToBottom();
    ctrl.refreshPanels(['left', 'center', 'right']);
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-mark-read]').forEach(button => {
    button.addEventListener('click', () => {
      ctrl.commands.markChatRead(button.dataset.markRead!);
      ctrl.refreshPanels(['left', 'center']);
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-equip-equipment]').forEach(button => {
    button.addEventListener('click', () => {
      const variantId = button.closest<HTMLElement>('[data-character-owner]')?.dataset.characterOwner || ctrl.panelState.selectedVariantId;
      if (!variantId) return;
      const r = ctrl.commands.equipEquipment(variantId, button.dataset.equipEquipment!);
      if (!r.ok) ctrl.toast.show(r.reason === 'not-owned' ? '尚未收集该装备' : '无法装备', 'error');
      if (!ctrl.refreshCharacterColumns(variantId)) ctrl.refreshPanels(['right']);
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-unequip-equipment]').forEach(button => {
    button.addEventListener('click', () => {
      const variantId = button.closest<HTMLElement>('[data-character-owner]')?.dataset.characterOwner || ctrl.panelState.selectedVariantId;
      if (!variantId) return;
      ctrl.commands.unequipEquipment(variantId);
      if (!ctrl.refreshCharacterColumns(variantId)) ctrl.refreshPanels(['right']);
    });
  });
  // 装备（Gear）：放入装备 / 升级经验 / 升级 tier（BA 无取下，故无卸下入口）
  scope.querySelectorAll<HTMLButtonElement>('[data-gear-equip]').forEach(button => {
    button.addEventListener('click', () => {
      const variantId = button.closest<HTMLElement>('[data-character-owner]')?.dataset.characterOwner || ctrl.panelState.selectedVariantId;
      if (!variantId) return;
      const r = ctrl.commands.equipGear(variantId, Number(button.dataset.gearEquip));
      if (!r.ok) ctrl.toast.show(gearReasonText(r.reason), 'error');
      if (!ctrl.refreshCharacterColumns(variantId)) ctrl.refreshPanels(['right']);
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-gear-feed]').forEach(button => {
    button.addEventListener('click', () => {
      const variantId = button.closest<HTMLElement>('[data-character-owner]')?.dataset.characterOwner || ctrl.panelState.selectedVariantId;
      const itemId = button.dataset.gearMaterial;
      if (!variantId || !itemId) return;
      const r = ctrl.commands.feedGearExp(variantId, Number(button.dataset.gearFeed), itemId, 1);
      if (!r.ok) ctrl.toast.show(gearReasonText(r.reason), 'error');
      if (!ctrl.refreshCharacterColumns(variantId)) ctrl.refreshPanels(['right']);
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-gear-tierup]').forEach(button => {
    button.addEventListener('click', () => {
      const variantId = button.closest<HTMLElement>('[data-character-owner]')?.dataset.characterOwner || ctrl.panelState.selectedVariantId;
      if (!variantId) return;
      const r = ctrl.commands.upgradeGearTier(variantId, Number(button.dataset.gearTierup));
      if (!r.ok) ctrl.toast.show(gearReasonText(r.reason), 'error');
      else ctrl.toast.show('装备已升级', 'success');
      if (!ctrl.refreshCharacterColumns(variantId)) ctrl.refreshPanels(['right']);
    });
  });
  // Gacha 入口
  scope.querySelector('#open-gacha')?.addEventListener('click', () => ctrl.openGachaModal());
  scope.querySelectorAll<HTMLButtonElement>('[data-open-spot-gacha]').forEach(button => {
    button.addEventListener('click', () => ctrl.openSpotGachaModal(button.dataset.openSpotGacha!,button));
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-open-spot-shop]').forEach(button => {
    button.addEventListener('click', () => ctrl.openSpotShopModal(button.dataset.openSpotShop!));
  });
  // 抽取按钮在 body 级弹窗内，由 openGachaModal 打开时单独绑定（bindGachaButtons）
  ctrl.bindGachaButtons(scope.querySelectorAll('[data-gacha]'));
  // 角色成长
  scope.querySelectorAll<HTMLButtonElement>('[data-add-exp]').forEach(button => {
    button.addEventListener('click', () => {
      const variantId = button.dataset.addExp!;
      const before = ctrl.game.rosterSystem.getOwned(ctrl.game.state, variantId)?.level ?? 0;
      const r = ctrl.commands.addExp(variantId, 1000);
      refreshCultivation(ctrl, variantId, !r.ok ? '已达当前等级上限。'
        : r.newLevel > before ? `训练完成，提升至 Lv.${r.newLevel}。` : '训练完成，经验 +1000。');
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-add-affection]').forEach(button => {
    button.addEventListener('click', () => {
      const variantId = button.dataset.addAffection!;
      const before = ctrl.game.rosterSystem.affectionLevelOf(ctrl.game.state, variantId);
      const r = ctrl.commands.addAffectionExp(variantId, 15);
      refreshCultivation(ctrl, variantId, !r.ok ? '已达当前好感上限。'
        : r.newLevel > before ? `交流完成，好感提升至 Lv.${r.newLevel}。` : '交流完成，好感经验 +15。');
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-breakthrough]').forEach(button => {
    if (breakthroughBindings.has(button)) return;
    const variantId = button.dataset.breakthrough!;
    const bound = { shown: ctrl.commands.quoteStar(variantId), submitting: false, indeterminate: false };
    breakthroughBindings.set(button, bound);
    const surface = ctrl.getCurrentSurfaceToken();
    const ctx = createUIContext(ctrl.game);
    button.addEventListener('click', () => {
      if (bound.submitting || bound.indeterminate || button.disabled || !button.isConnected || !ctrl.isSurfaceCurrent(surface)) return;
      const quote = bound.shown;
      if (quote.status !== 'ready') {
        ctrl.toast.show(escapeHtml(commerceRejected(ctx, '突破', quote.reason, quote.payment)), 'error');
        return;
      }
      bound.submitting = true;
      try {
        const r = ctrl.commands.breakthroughStar({ accepted: quote.terms });
        if (!ctrl.isSurfaceCurrent(surface)) return;
        if (r.status === 'rejected') {
          ctrl.toast.show(escapeHtml(commerceRejected(ctx, '突破', r.reason, r.detail?.quote.payment)), 'error');
          if (!ctrl.refreshCharacterColumns(variantId)) ctrl.refreshPanels(['right']);
          return;
        }
        if (r.status === 'indeterminate') {
          bound.indeterminate = true;
          button.disabled = true;
          ctrl.toast.show(escapeHtml(commerceUnknown(r)), 'info');
          return;
        }
        if (!r.replayed) ctrl.toast.show(escapeHtml(`突破成功 ★${r.result.starsAfter} · ` + commerceLedgerFeedback(ctx, r.result.ledger)
          + (r.notificationWarnings.length ? ' · 部分表现未送达，突破已入账' : '')), 'success');
        refreshCultivation(ctrl, variantId);
      } finally { bound.submitting = false; }
    });
  });
  if (ctrl.panelState.workspace?.type === 'shop') {
    const workspace = ctrl.panelState.workspace;
    const surface = ctrl.getCurrentSurfaceToken();
    const owned = () => ctrl.panelState.workspace === workspace && ctrl.isSurfaceCurrent(surface);
    const ctx = createUIContext(ctrl.game);
    scope.querySelectorAll<HTMLButtonElement>('[data-shop-select]').forEach(button => button.addEventListener('click', () => {
      const id = button.dataset.shopSelect;
      if (!id || !button.isConnected || !owned()) return;
      const entry = ctrl.game.shopService.getShop(workspace.shopId)?.entries.find(item => item.id === id);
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
            ctrl.toast.show('请输入 1 到 999 的整数件数', 'error');
            return;
          }
          workspace.feed.push({ kind: 'add', text: `已加入 ${entry.name} ×${amount}。` });
          ctrl.modal.close();
          ctrl.requestShopWorkspaceRefresh([
            'leftPanel.shop.feed',
            'centerPanel.shop.catalog',
            'rightPanel.shop.settlement',
          ], 'shop.add');
          ctrl.flushUIUpdates();
        },
      });
    }));
    const cancel = scope.querySelector('[data-shop-cancel]');
    cancel?.addEventListener('click', () => {
      if (!cancel.isConnected || !owned()) return;
      workspace.session.clear();
      workspace.feed.push({ kind: 'cancel', text: '已撤销当前选择。' });
      ctrl.requestShopWorkspaceRefresh([
        'leftPanel.shop.feed',
        'centerPanel.shop.catalog',
        'rightPanel.shop.settlement',
      ], 'shop.cancel');
      ctrl.flushUIUpdates();
    });
    const checkout = scope.querySelector<HTMLButtonElement>('[data-shop-checkout]');
    // The rendered control owns this quote even if another region calculates a newer one.
    const shown = workspace.displayedOffer;
    let issued = false;
    checkout?.addEventListener('click', () => {
      if (issued || checkout.disabled || !checkout.isConnected || !owned()
        || !shown || shown.revision !== workspace.session.revision) return;
      issued = true;
      const result = ctrl.commands.checkoutShop(shown.confirmation);
      if (!owned()) return;
      if (result.status !== 'committed') {
        if (shown.revision !== workspace.session.revision) return;
        const message = result.status === 'indeterminate' ? commerceUnknown(result)
          : commerceRejected(ctx, '结算', result.reason, result.detail?.quote.payment);
        workspace.feed.push({ kind: 'error', text: message });
        ctrl.toast.show(escapeHtml(message), result.status === 'indeterminate' ? 'info' : 'error');
        if (result.status === 'indeterminate') checkout.disabled = true;
        ctrl.requestShopWorkspaceRefresh(result.status === 'indeterminate' ? ['leftPanel.shop.feed']
          : ['leftPanel.shop.feed', 'centerPanel.shop.catalog', 'rightPanel.shop.settlement'], 'shop.checkout-failed');
        ctrl.flushUIUpdates();
        return;
      }
      if (result.replayed) return;
      if (workspace.session.revision === shown.revision) workspace.session.clear();
      const entries = ctrl.game.shopService.getShop(result.result.shopId)?.entries;
      const lines = result.result.lines.map(line => `${entries?.find(entry => entry.id === line.entryId)?.name ?? line.entryId} ×${line.quantity}`
        + (line.remaining === null ? '' : `（余量 ${line.remaining}）`));
      const warning = result.notificationWarnings.length ? ' · 部分表现未送达，交易已入账' : '';
      const message = ['购买完成', ...lines, commerceLedgerFeedback(ctx, result.result.ledger)].join(' · ') + warning;
      workspace.feed.push({ kind: 'checkout', text: message });
      ctrl.toast.show(escapeHtml(message), 'success');
      ctrl.requestShopWorkspaceRefresh(['leftPanel.shop.feed', 'centerPanel.shop.catalog', 'rightPanel.shop.settlement'], 'shop.checkout');
      ctrl.flushUIUpdates();
    });
    scope.querySelectorAll('[data-shop-leave]').forEach(button => button.addEventListener('click', () => ctrl.disposeShopWorkspace()));
  }
}
