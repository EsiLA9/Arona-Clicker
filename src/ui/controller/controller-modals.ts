import { submitGachaOffer, type GachaOfferPort } from './controller-gacha-feedback';
import { actualCharges, commerceRejected } from './commerce-feedback';
import { escapeHtml } from '../presentation/view-format';
import { renderGachaBody, renderSpotGachaBody } from '../components/character/contacts';
import { ShopSession } from './shop-session';
import type { ShopWorkspaceState } from '../workspace/workspace-state';
import { renderEnhancementManager } from '../components/inventory/enhancements';
import type { GameReadModel,GameCommands } from '../../arona-clicker/contracts/runtime/runtime';
import type { UIContext } from '../runtime/context-contracts';
import type { ModalOptions,ModalCandidate } from '../interaction/modal';
import type { ToastLevel } from '../components/shared/toast';
import type { WorkspaceLocation,WorkspaceRoute } from '../workspace/workspace-router';

export interface CommercePortalHost {
  readonly root:HTMLElement;
  readonly game:Pick<GameReadModel,'world'|'state'|'spotFunctionalitySystem'|'gachaService'|'registry'>;
  readonly modal:{open(options:ModalOptions):HTMLElement;close():void;owns(node:Node):boolean;closeIfOriginLost():boolean};
  readonly toast:{show(text:string,level?:ToastLevel):void};
  readonly commands:Pick<GameCommands,'removeEnhancement'>;
  readonly gachaOffer:GachaOfferPort;
  readonly nextTheme:boolean;
  mountEditorPortal(candidate:ModalCandidate):void;
  pagePortal(owner:{kind:'spot';id:string;opener:HTMLElement}):((panel:HTMLElement)=>void)|undefined;
  currentSurface():()=>boolean;
  context():UIContext;
  refreshPanels(panels:Array<'left'|'center'|'right'>):void;
  refreshLight():void;
  clearEnhancementFeedback(id:string):void;
  render():void;
}
export interface ShopOpenHost {
  readonly game:Pick<GameReadModel,'world'|'state'|'spotFunctionalitySystem'|'shopService'|'conditionSystem'|'getView'>;
  readonly commands:Pick<GameCommands,'pushEphemeralTheme'|'popEphemeralTheme'>;
  undoOnFailure(action:()=>void):void;
  readonly gamePageRenderer:'next'|'legacy';
  isShopActive():boolean;
  disposeShopWorkspace():void;
  workspaceLocation():WorkspaceLocation;
  enterWorkspaceRoute(route:Extract<WorkspaceRoute,{kind:'shop'}>):boolean;
  installWorkspace(workspace:ShopWorkspaceState):void;
  refreshTheme():void;
  render():void;
}
import { nextSpotPortalOrigin } from './next-spot-portal-origin';

/** 招募补给弹窗：卡池列表 + 抽取按钮（结果经 chat/toast 反馈）。 */
export function openGachaModal(ctrl: CommercePortalHost): void {
  const modal = ctrl.modal.open({
    title: '招募补给 · Gacha',
    body: renderGachaBody(ctrl.context()),
    width: 560,
  });
  // 弹窗挂在 body 级 .app-modal，不在 #app 内——bindActions 覆盖不到，
  // 需在每次 open 后对弹窗 DOM 单独绑定抽取按钮
  bindGachaButtons(ctrl, modal.querySelectorAll('[data-gacha]'));
}

/** Spot 招募弹窗：专有卡池 / 通用卡池 经 Switch 切换。 */
export function openSpotGachaModal(ctrl: CommercePortalHost, spotId: string, scope: 'own' | 'global' = 'own',opener?:HTMLElement|null): void {
  const spot = ctrl.game.world.spots.get(spotId);
  if (!spot || !ctrl.game.spotFunctionalitySystem.hasFunctionality(spot, ctrl.game.state, 'gacha')) return;
  const origin=opener;
  if(!origin){ctrl.modal.closeIfOriginLost();ctrl.toast.show('招募入口已关闭，请从设施重新进入。','error');return;}
  const originColumn=origin.closest<HTMLElement>('[data-column-instance]')?.dataset.columnInstance;
  const actionMatch=(button:HTMLElement)=>button.dataset.openSpotGacha===spotId&&button.closest<HTMLElement>('[data-column-instance]')?.dataset.columnInstance===originColumn;
  const nextOrigin=nextSpotPortalOrigin(ctrl.root,origin,spotId,'data-open-spot-gacha');
  const decorate=nextOrigin?ctrl.pagePortal({kind:'spot',id:spotId,opener:origin}):undefined;
  const presentationOpener=nextOrigin??(()=>{
    if(ctrl.root.contains(origin)&&actionMatch(origin))return origin;
    const matches=[...ctrl.root.querySelectorAll<HTMLElement>('[data-open-spot-gacha]')].filter(actionMatch);
    return matches.length===1?matches[0]:null;
  });
  try{ctrl.modal.open({
    template:'spot-gacha',presentationOpener,returnFocus:presentationOpener,
    mount:decorate?({panel,publish})=>{decorate(panel);publish();}:ctrl.nextTheme?candidate=>ctrl.mountEditorPortal(candidate):undefined,
    title: `招募 · ${spot.name}`,
    body: renderSpotGachaBody(ctrl.context(), spotId),
    width: 560,
    bind:modalEl=>{
  // 监听器在首次发布前就绪。
  modalEl.querySelectorAll<HTMLButtonElement>('[data-gacha-scope-switch] .switch-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const scope = tab.dataset.scope!;
      modalEl.querySelectorAll<HTMLElement>('[data-gacha-scope-switch] .switch-tab').forEach(t => {
        const selected=t===tab;t.classList.toggle('active',selected);
        t.dataset.themeState=selected?'active':'inactive';t.setAttribute('aria-pressed',String(selected));
      });
      modalEl.querySelectorAll<HTMLElement>('[data-scope-panel]').forEach(panel => {
        panel.hidden = panel.dataset.scopePanel !== scope;
      });
    });
  });
  if (scope === 'global') modalEl.querySelector<HTMLButtonElement>('[data-gacha-scope-switch] [data-scope="global"]')?.click();
  bindGachaButtons(ctrl, modalEl.querySelectorAll<HTMLButtonElement>('[data-gacha]'), spotId,presentationOpener);
  }});}catch(error){ctrl.toast.show(escapeHtml('招募窗口未打开：'+(error instanceof Error?error.message:String(error))),'error');}
}

/** 绑定抽取按钮（root 内与弹窗内共用）。 */
export function bindGachaButtons(ctrl: CommercePortalHost, buttons: NodeListOf<HTMLButtonElement>, spotId?: string,origin?:()=>HTMLElement|null|undefined): void {
  if (!buttons.length) return;
  const surfaceCurrent = ctrl.currentSurface();
  const ctx = ctrl.context();
  buttons.forEach(button => {
    const host = button.closest('.app-modal');
    const current = () => surfaceCurrent() && (host ? ctrl.modal.owns(button) : ctrl.root.contains(button));
    const poolId = button.dataset.gacha!;
    const count = Number(button.dataset.gachaCount);
    const own = !!button.closest('[data-scope-panel="own"]');
    const offered = ctrl.game.gachaService.quotePull({ poolId, count, via: spotId
      ? { kind:'spot', spotId, tab: own ? 'own' : 'global' }
      : { kind:'general' },
    });
    const actionLabel = count === 1 ? '单抽' : count + ' 连';
    if (offered.status === 'ready') button.textContent = actionLabel + '（每抽实时报价 ' + actualCharges(ctx, offered.payment.accounts) + '）';
    let submitted = false;
    button.addEventListener('click', () => {
      if (!button.isConnected || !current() || button.disabled || submitted) return;
      if(spotId&&host?.hasAttribute('data-next-page-portal')&&origin&&!origin()){ctrl.modal.close();return;}
      if (spotId) {
        const spot = ctrl.game.world.spots.get(spotId);
        if (!spot || !ctrl.game.spotFunctionalitySystem.hasFunctionality(spot, ctrl.game.state, 'gacha')) return;
      }
      if (offered.status !== 'ready') {
        ctrl.toast.show(escapeHtml(commerceRejected(ctx, '抽取', offered.reason, offered.payment)), 'error');
        return;
      }
      submitted = true;
      const submission=submitGachaOffer(ctrl.gachaOffer,ctx,offered,current);
      if(!submission||!current())return;
      const {outcome}=submission;
      if(outcome.status==='rejected'){
        if(host){
          if(spotId)openSpotGachaModal(ctrl,spotId,own?'own':'global',origin?.()??undefined);
          else openGachaModal(ctrl);
        }else ctrl.refreshPanels(['right']);
        return;
      }
      if(outcome.status==='committed'&&outcome.replayed)return;
      if (host && ctrl.modal.owns(button) && !spotId) ctrl.modal.close();
      ctrl.refreshPanels(['left', 'center', 'right']);
      ctrl.refreshLight();
      if(host&&spotId&&ctrl.modal.owns(button))openSpotGachaModal(ctrl,spotId,own?'own':'global',origin?.()??undefined);
    });
  });
}

/** 打开"当前游戏 · 强化管理"弹窗：查看 + 移除已购买的 Enhancement。 */
export function openEnhancementManager(ctrl: CommercePortalHost): void {
  const render = () => {
    const modal = ctrl.modal.open({
      title: '当前游戏 · 强化管理',
      body: renderEnhancementManager(ctrl.context()),
      footer: `<button class="primary-button modal-close">关闭</button>`,
      onClose: reason => { if (reason === 'close') ctrl.render(); },
    });
    // 弹窗位于 body（不在 #app 内），此处动态绑定移除按钮
    modal.querySelectorAll<HTMLButtonElement>('[data-remove-enh]').forEach(btn => {
      btn.addEventListener('click', () => {
        if(btn.disabled||!btn.isConnected)return;
        const enhId = btn.dataset.removeEnh!;
        const removed = ctrl.commands.removeEnhancement(enhId);
        if (removed) {
          ctrl.clearEnhancementFeedback(enhId);
          const enh = ctrl.game.registry.enhancements.get(enhId);
          ctrl.toast.show(`已移除强化 <b>${enh?.name ?? enhId}</b>`, 'info');
        }
        else ctrl.toast.show('无法移除该强化（不可撤回或当前状态已变化）','error');
        render(); // 刷新弹窗内容
      });
    });
  };
  render();
}

/** Spot Shop：进入三栏 workspace；Session 与主题由 controller 状态管理。 */
export function openSpotShopModal(ctrl: ShopOpenHost, spotId: string): void {
  const spot = ctrl.game.world.spots.get(spotId);
  const functionality = spot && ctrl.game.spotFunctionalitySystem.functionalitiesOf(spot, ctrl.game.state)
    .find(fn => fn.kind === 'shop' && fn.shopId);
  if (!spot || spot.areaId!==ctrl.game.getView().currentAreaId || !functionality?.shopId) return;
  const shop = ctrl.game.shopService.getShop(functionality.shopId);
  if(!shop||shop.condition&&!ctrl.game.conditionSystem.evaluateGroup(shop.condition,ctrl.game.state))return;
  if (ctrl.isShopActive()) ctrl.disposeShopWorkspace();
  const returnContext = ctrl.workspaceLocation();
  const sessionId = `${spotId}:${functionality.shopId}`;
  if(!ctrl.enterWorkspaceRoute({ kind: 'shop', sessionId }))return;
  const themeId = `shop-workspace:${spotId}:${functionality.shopId}`;
  if (shop?.theme) {
    ctrl.commands.pushEphemeralTheme({
      id: themeId,
      owner: `workspace:shop:${spotId}:${functionality.shopId}`,
      scope: 'ephemeral',
      groupId: shop.theme.colorGroupId,
      palette: shop.theme.palette,
      tokens: shop.theme.tokens,
      nodeOverrides: shop.theme.nodes,
      background: shop.theme.background,
      presentation: shop.theme.presentation,
    });
    ctrl.undoOnFailure(()=>ctrl.commands.popEphemeralTheme(themeId));
    // A native page transition captures the existing picture before painting the shop.
    if(ctrl.gamePageRenderer!=='next')ctrl.refreshTheme();
  }
  const workspace: ShopWorkspaceState = {
    type: 'shop', spotId, shopId: functionality.shopId!, session: new ShopSession(),
    feed: [{ kind: 'enter', text: `进入 ${shop?.name ?? '商店'}。` }],
    returnContext,
    themeId,
  };
  ctrl.installWorkspace(workspace);
  ctrl.render();
}
