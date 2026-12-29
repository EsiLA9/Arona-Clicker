import type { GameCommands } from '../../arona-clicker/contracts/runtime/runtime';
import type { UISurfaceToken } from '../update/ui-surface';
import type { ToastLevel } from '../components/shared/toast';
import type { ModalManager } from '../interaction/modal';
import type { PanelState } from '../workspace/panel-state';
import type { PlayerState } from '../../arona-clicker/types/state';
import type { PaymentOptionView } from '../../arona-clicker/services/economy/payment-service';
import type { CommerceLabels } from '../controller/commerce-feedback';
import { actualCharges, commerceUnknown } from '../controller/commerce-feedback';
import { enhPurchaseErrorText } from '../components/shared/errors';
import { formatEconomyAmount } from '../components/tooltip/economy-format';
import { nextSpotPortalOrigin } from '../controller/next-spot-portal-origin';

export interface SpotActionPort {
  readonly root:HTMLElement;
  readonly state:Pick<PanelState,'workspaceNavigation'|'nextAreaEnhancementId'|'nextAreaEnhancementFeedback'>;
  facts():Pick<PlayerState,'progressId'|'worldProgressId'|'currentAreaId'|'spotLevels'|'activeInit'>;
  spotName(id:string):string|undefined;
  enhancementName(id:string):string|undefined;
  spotLevel(id:string):number;
  hasFunctionality(id:string,kind:'parkInit'|'retireInitRun',functionId:string):boolean;
  paymentOptions(spotId:string,action:SpotPaymentAction):readonly PaymentOptionView[];
  labelContext():CommerceLabels;
  readonly modal:Pick<ModalManager,'closeIfOriginLost'|'open'|'owns'|'close'>;
  decoratePortal(owner:{kind:'spot';id:string;opener:HTMLElement}):((panel:HTMLElement)=>void)|undefined;
  readonly commands:Pick<GameCommands,'unlockSpot'|'upgradeSpot'|'purchaseEnhancement'|'collectSpotResource'>;
  surface():UISurfaceToken;
  isCurrent(token:UISurfaceToken,requireMounted?:boolean):boolean;
  worldGeneration():string;
  toast(message:string,level?:ToastLevel):void;
  refreshCurrentAreaNav(reason:string):unknown;
  refreshCurrentSpotCards(reason:string):boolean;
  refreshCurrentEnhancementCards(reason:string):boolean;
  refreshPanels(panels:Array<'left'|'center'|'right'>):void;
  isNextPlayPageMounted():boolean;
  openEnhancementManager():void;
  openGlobalEnhancementSelect():void;
  parkInit():void;
  previewRetireInitRun(id:string,source?:import('../../arona-clicker/services/world/init-service').RunRetirementSource):void;
}
type SpotPaymentAction = 'unlock' | 'upgrade';

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character] ?? character));
}

function renderPaymentCost(ctx: CommerceLabels, cost: PaymentOptionView['costs'][number]): string {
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

function openSpotPaymentModal(ctrl: SpotActionPort, spotId: string, action: SpotPaymentAction,
  options: readonly PaymentOptionView[], priceChanged = false, origin?:()=>HTMLElement|null): void {
  const opener=origin?.();
  if(origin&&!opener){ctrl.modal.closeIfOriginLost();return;}
  const decorate=opener?ctrl.decoratePortal({kind:'spot',id:spotId,opener}):undefined;
  const spot = ctrl.spotName(spotId);
  const quoted = new Map(options.map(option => [option.id, option]));
  const ctx = ctrl.labelContext();
  const actionText = action === 'unlock' ? '解锁' : '升级';
  const navigation = ctrl.state.workspaceNavigation;
  const page = ctrl.surface().key;
  const world = ctrl.worldGeneration();
  const { progressId, worldProgressId, currentAreaId } = ctrl.facts();
  const level = ctrl.facts().spotLevels[spotId] ?? 0;
  const targetLevel = action === 'upgrade' ? `至 Lv.${level + 1}` : '';
  const dialog = ctrl.modal.open({
    ...(decorate ? {panelClass: 'next-spot-payment', presentationOpener:origin, returnFocus:origin, mount:({panel,publish})=>{decorate(panel);publish();}} : {}),
    title: `选择支付方式 · ${spot ?? spotId}`,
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
      const surface = ctrl.surface();
      const state = ctrl.facts();
      if (!ctrl.isCurrent(surface, false) || ctrl.state.workspaceNavigation !== navigation
        || surface.key !== page || ctrl.worldGeneration() !== world
        || state.progressId !== progressId || state.worldProgressId !== worldProgressId || state.currentAreaId !== currentAreaId) {
        ctrl.modal.close();
        return;
      }
      if ((state.spotLevels[spotId] ?? 0) !== level) {
        ctrl.modal.close();
        ctrl.toast('设施等级已变化，请重新选择要执行的操作。', 'info');
        return;
      }
      const latestOptions = ctrl.paymentOptions(spotId, action);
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

function executeSpotPayment(ctrl: SpotActionPort, spotId: string, action: SpotPaymentAction, paymentOptionId?: string, origin?:()=>HTMLElement|null): void {
  const spotName = escapeHtml(ctrl.spotName(spotId) ?? spotId);
  const surface = ctrl.surface();
  const outcome = action === 'unlock'
    ? ctrl.commands.unlockSpot(spotId, paymentOptionId)
    : ctrl.commands.upgradeSpot(spotId, paymentOptionId);
  if (!ctrl.isCurrent(surface)) return;
  const name = action === 'unlock' ? '解锁' : '升级';
  if (outcome.status === 'committed') {
    if (outcome.replayed) return;
    const result = outcome.result;
    const summary = 'newLevel' in result ? `<b>${spotName}</b> 已升级至 Lv.${result.newLevel}` : `已解锁 <b>${spotName}</b>`;
    // This receipt proves the facility state, not an amount or a full commerce ledger.
    ctrl.toast(summary, 'success');
    // A purchased level can unlock an area without changing its revealed name or existence.
    // Do not rely on the throttled broad reveal sweep to update this existing route.
    ctrl.refreshCurrentAreaNav('spot-growth-payment');
  } else if (outcome.status === 'indeterminate') {
    ctrl.toast(escapeHtml(commerceUnknown(outcome)), 'info');
  } else {
    const denied = outcome.detail;
    if (denied?.error === 'PaymentOptionRequired' && denied.paymentOptionIds?.length) {
      const options = ctrl.paymentOptions(spotId, action).filter(option => denied.paymentOptionIds!.includes(option.id));
      openSpotPaymentModal(ctrl, spotId, action, options, false, origin);
      return;
    }
    ctrl.toast(`${name}失败：${denied ? spotPaymentErrorText(denied.error) : (outcome.category === 'rule-fault' ? '规则执行失败，未提交' : '暂时无法操作')}`, 'error');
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
  return errorText[error] ?? '当前设施暂时无法操作';
}

export function bindSpotActions(ctrl:SpotActionPort,scope:ParentNode=ctrl.root):void {
  scope.querySelectorAll<HTMLButtonElement>('[data-purchase-enh]').forEach(button => {
    button.addEventListener('click', () => {
      if (button.disabled || !button.isConnected) return;
      const enhId = button.dataset.purchaseEnh!;
      const surface = ctrl.surface();
      const result = ctrl.commands.purchaseEnhancement(enhId);
      if (!ctrl.isCurrent(surface)) return;
      if (result.status === 'committed') {
        if (result.replayed) return;
        const enh = ctrl.enhancementName(result.result.enhancementId);
        ctrl.toast(escapeHtml(`已获得强化 ${enh ?? result.result.enhancementId} · 实付 `
          + actualCharges(ctrl.labelContext(), result.result.payment)), 'success');
      } else {
        ctrl.toast(result.status === 'indeterminate' ? escapeHtml(commerceUnknown(result))
          : `购买失败：${(result.detail && enhPurchaseErrorText[result.detail]) || '请核对是否仍可购买'}`,
        result.status === 'indeterminate' ? 'info' : 'error');
      }
      if(ctrl.isNextPlayPageMounted()&&ctrl.state.nextAreaEnhancementId===enhId){
        ctrl.state.nextAreaEnhancementFeedback={id:enhId,text:result.status==='committed'
          ?'已获得 · 实付 '+actualCharges(ctrl.labelContext(),result.result.payment)
          :result.status==='indeterminate'?commerceUnknown(result):'购买失败：'+((result.detail&&enhPurchaseErrorText[result.detail])||'请核对当前状态')};
      }
      if (!ctrl.refreshCurrentEnhancementCards('enhancement-purchase')) ctrl.refreshPanels(['right']);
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
      if (result.status !== 'committed') ctrl.toast('当前不能采集。', 'error');
      else if (result.result.credited === 0) ctrl.toast('本次采集未改变持有量。', 'info');
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-upgrade]').forEach(button => {
    button.addEventListener('click', () => {
      if (button.disabled || !button.isConnected) return;
      const spotId = button.dataset.upgrade!;
      const level = ctrl.spotLevel(spotId);
      executeSpotPayment(ctrl, spotId, level <= 0 ? 'unlock' : 'upgrade', undefined, nextSpotPortalOrigin(ctrl.root,button,spotId,'data-upgrade'));
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-park-init]').forEach(button => {
    button.addEventListener('click', () => {
      if (!button.isConnected||!button.dataset.spotFunction||!ctrl.hasFunctionality(button.dataset.parkInit ?? '', 'parkInit',button.dataset.spotFunction)) return;
      ctrl.parkInit();
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-retire-init-run]').forEach(button => {
    button.addEventListener('click', () => {
      if (!button.isConnected||!button.dataset.spotFunction||!ctrl.hasFunctionality(button.dataset.retireInitRun ?? '', 'retireInitRun',button.dataset.spotFunction)) return;
      const activeInit=ctrl.facts().activeInit;
      if (activeInit) ctrl.previewRetireInitRun(activeInit,{spotId:button.dataset.retireInitRun!,functionalityId:button.dataset.spotFunction});
    });
  });
}
