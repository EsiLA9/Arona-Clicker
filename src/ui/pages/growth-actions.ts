import type { GameCommands } from '../../arona-clicker/contracts/runtime/runtime';
import type { StarQuote } from '../../arona-clicker/contracts/character/star-settlement';
import type { CharacterCultivationView } from '../../arona-clicker/contracts/character/roster-query';
import type { UISurfaceToken } from '../update/ui-surface';
import type { ToastLevel } from '../components/shared/toast';
import type { CommerceLabels } from '../controller/commerce-feedback';
import { GEAR_REASON_TEXT } from '../components/character/contacts';
import { escapeHtml } from '../runtime/context';
import { commerceLedgerFeedback, commerceRejected, commerceUnknown } from '../controller/commerce-feedback';

export interface GrowthActionPort {
  readonly root:HTMLElement;
  selectedVariant():string|null;
  isNextContacts():boolean;
  cultivation(id:string):CharacterCultivationView|null|undefined;
  level(id:string):number;
  affection(id:string):number;
  patchCultivation(host:HTMLElement,id:string,view:CharacterCultivationView):void;
  labels():CommerceLabels;
  readonly commands:Pick<GameCommands,'equipEquipment'|'unequipEquipment'|'equipGear'|'feedGearExp'|'upgradeGearTier'|
    'addExp'|'addAffectionExp'|'quoteStar'|'breakthroughStar'>;
  surface():UISurfaceToken;
  isCurrent(token:UISurfaceToken):boolean;
  toast(message:string,level?:ToastLevel):void;
  refreshCharacterColumns(id:string):boolean;
  refreshPanels(panels:Array<'left'|'center'|'right'>):void;
}
const breakthroughBindings = new WeakMap<HTMLButtonElement, {
  shown: StarQuote;
  submitting: boolean;
  indeterminate: boolean;
}>();

/** An ordinary cultivation click updates its existing values and the matching contact level only. */
export function refreshCultivation(ctrl: GrowthActionPort, variantId: string, feedback?: string): void {
  if(ctrl.isNextContacts()){ctrl.refreshCharacterColumns(variantId);return;}
  const view = ctrl.cultivation(variantId);
  if (!view) return;
  const hosts = Array.from(ctrl.root.querySelectorAll<HTMLElement>('[data-character-cultivation]'))
    .filter(element => element.dataset.characterCultivation === variantId);
  if (!hosts.length) {
    // Recover only the inspector if its cultivation region is unexpectedly missing.
    if (feedback !== undefined) ctrl.refreshPanels(['right']);
    return;
  }
  let shown: StarQuote | undefined;
  for (const host of hosts) {
    ctrl.patchCultivation(host,variantId,view);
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

export function bindGrowthActions(ctrl:GrowthActionPort,scope:ParentNode=ctrl.root):void {
  scope.querySelectorAll<HTMLButtonElement>('[data-equip-equipment]').forEach(button => {
    button.addEventListener('click', () => {
      const variantId = button.closest<HTMLElement>('[data-character-owner]')?.dataset.characterOwner || ctrl.selectedVariant();
      if (!variantId) return;
      const r = ctrl.commands.equipEquipment(variantId, button.dataset.equipEquipment!);
      if (!r.ok) ctrl.toast(r.reason === 'not-owned' ? '尚未收集该装备' : '无法装备', 'error');
      if (!ctrl.refreshCharacterColumns(variantId)) ctrl.refreshPanels(['right']);
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-unequip-equipment]').forEach(button => {
    button.addEventListener('click', () => {
      const variantId = button.closest<HTMLElement>('[data-character-owner]')?.dataset.characterOwner || ctrl.selectedVariant();
      if (!variantId) return;
      ctrl.commands.unequipEquipment(variantId);
      if (!ctrl.refreshCharacterColumns(variantId)) ctrl.refreshPanels(['right']);
    });
  });
  // 装备（Gear）：放入装备 / 升级经验 / 升级 tier（BA 无取下，故无卸下入口）
  scope.querySelectorAll<HTMLButtonElement>('[data-gear-equip]').forEach(button => {
    button.addEventListener('click', () => {
      const variantId = button.closest<HTMLElement>('[data-character-owner]')?.dataset.characterOwner || ctrl.selectedVariant();
      if (!variantId) return;
      const r = ctrl.commands.equipGear(variantId, Number(button.dataset.gearEquip));
      if (!r.ok) ctrl.toast(gearReasonText(r.reason), 'error');
      if (!ctrl.refreshCharacterColumns(variantId)) ctrl.refreshPanels(['right']);
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-gear-feed]').forEach(button => {
    button.addEventListener('click', () => {
      const variantId = button.closest<HTMLElement>('[data-character-owner]')?.dataset.characterOwner || ctrl.selectedVariant();
      const itemId = button.dataset.gearMaterial;
      if (!variantId || !itemId) return;
      const r = ctrl.commands.feedGearExp(variantId, Number(button.dataset.gearFeed), itemId, 1);
      if (!r.ok) ctrl.toast(gearReasonText(r.reason), 'error');
      if (!ctrl.refreshCharacterColumns(variantId)) ctrl.refreshPanels(['right']);
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-gear-tierup]').forEach(button => {
    button.addEventListener('click', () => {
      const variantId = button.closest<HTMLElement>('[data-character-owner]')?.dataset.characterOwner || ctrl.selectedVariant();
      if (!variantId) return;
      const r = ctrl.commands.upgradeGearTier(variantId, Number(button.dataset.gearTierup));
      if (!r.ok) ctrl.toast(gearReasonText(r.reason), 'error');
      else ctrl.toast('装备已升级', 'success');
      if (!ctrl.refreshCharacterColumns(variantId)) ctrl.refreshPanels(['right']);
    });
  });
  // 角色成长
  scope.querySelectorAll<HTMLButtonElement>('[data-add-exp]').forEach(button => {
    button.addEventListener('click', () => {
      const variantId = button.dataset.addExp!;
      const before = ctrl.level(variantId);
      const r = ctrl.commands.addExp(variantId, 1000);
      refreshCultivation(ctrl, variantId, !r.ok ? '已达当前等级上限。'
        : r.newLevel > before ? `训练完成，提升至 Lv.${r.newLevel}。` : '训练完成，经验 +1000。');
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-add-affection]').forEach(button => {
    button.addEventListener('click', () => {
      const variantId = button.dataset.addAffection!;
      const before = ctrl.affection(variantId);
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
    const surface = ctrl.surface();
    const ctx = ctrl.labels();
    button.addEventListener('click', () => {
      if (bound.submitting || bound.indeterminate || button.disabled || !button.isConnected || !ctrl.isCurrent(surface)) return;
      const quote = bound.shown;
      if (quote.status !== 'ready') {
        ctrl.toast(escapeHtml(commerceRejected(ctx, '突破', quote.reason, quote.payment)), 'error');
        return;
      }
      bound.submitting = true;
      try {
        const r = ctrl.commands.breakthroughStar({ accepted: quote.terms });
        if (!ctrl.isCurrent(surface)) return;
        if (r.status === 'rejected') {
          ctrl.toast(escapeHtml(commerceRejected(ctx, '突破', r.reason, r.detail?.quote.payment)), 'error');
          // Refresh the shown terms together with the retained button's cost.
          // Repainting the inspector alone can keep the same stale binding.
          refreshCultivation(ctrl,variantId);
          if (!ctrl.refreshCharacterColumns(variantId)) ctrl.refreshPanels(['right']);
          return;
        }
        if (r.status === 'indeterminate') {
          bound.indeterminate = true;
          button.disabled = true;
          ctrl.toast(escapeHtml(commerceUnknown(r)), 'info');
          return;
        }
        if (!r.replayed) ctrl.toast(escapeHtml(`突破成功 ★${r.result.starsAfter} · ` + commerceLedgerFeedback(ctx, r.result.ledger)
          + (r.notificationWarnings.length ? ' · 部分表现未送达，突破已入账' : '')), 'success');
        refreshCultivation(ctrl, variantId);
      } finally { bound.submitting = false; }
    });
  });
}
