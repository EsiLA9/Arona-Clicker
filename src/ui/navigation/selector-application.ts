import {atlasDefinition} from '../components/navigation/atlas-layout';
import { enhPurchaseErrorText } from '../components/shared/errors';
import { actualCharges, commerceLedgerFeedback, commerceRejected, commerceUnknown } from '../controller/commerce-feedback';
import { createUIContext, escapeHtml } from '../runtime/context';
import { renderSelectorPage as renderSelectorPageView } from '../components/navigation/selector-page';
import type { InitSelectMode } from '../components/world/init-select';
import type { SelectorNodeKind } from '../navigation/selector-contracts';
import type { GameCommands } from '../../arona-clicker/contracts';
import type { RuntimeUiReadModel } from '../../arona-clicker/contracts/runtime/ui-read-model';
import type { SelectorPage } from './selector-page';
import type { SelectorMountIdentity,SelectorMountPlan } from './selector-contracts';
import type { UIContext } from '../runtime/context';
import type { UISurfaceToken } from '../update/ui-surface';
import type { ToastService } from '../components/shared/toast';
import type { PopoverManager } from '../interaction/popovers';
export interface SelectorApplicationPort{
  root:HTMLElement;game:RuntimeUiReadModel;started:boolean;
  mountedSelector?:SelectorMountIdentity;selectorPage:SelectorPage;
  commands:Pick<GameCommands,'quoteInit'|'purchaseInit'|'purchaseEnhancement'|'removeEnhancement'|'openAtlasMap'|'investigateMapNode'>;
  toast:ToastService;popovers:PopoverManager;signal:AbortSignal;
  beginSelectorNavigation(kind:SelectorNodeKind):boolean;
  syncOfflineFeedback():void;preparePageMount():void;
  commitSelectorMount(plan:SelectorMountPlan,root:HTMLElement,bind:()=>void):void;
  markSelectorMounted():void;bindShell():void;recoverSelectorNavigation(error:unknown,replaced:boolean):boolean;
  enterInit(id:string,selection?:import('../../engine/contracts/functionality-identity').FunctionalityIdentity):void|Promise<void>;parkInit():void;previewRetireInitRun(id:string):void;
  getCurrentSurfaceToken():UISurfaceToken;isSurfaceCurrent(token:UISurfaceToken):boolean;
  render():void;load():Promise<void>;
}

/** The atlas entry policy belongs to selection, not to the HUD. */
export function openWorldLines(ctrl:SelectorApplicationPort,visit:{prepare():boolean;project(render:()=>void):boolean}):void {
  const init=ctrl.game.state.activeInit;
  if(!init||!visit.prepare())return;
  ctrl.selectorPage.restoreInitSelection(init);
  if(!visit.project(()=>renderInitSelect(ctrl,true)))renderInitSelect(ctrl,true);
}

/** Init 选择界面模式：由当前流程决定（新建 vs 重启/重选），替代从 activeInit 推断。 */
export function initSelectMode(ctrl: SelectorApplicationPort): InitSelectMode {
  return ctrl.game.state.activeInit || Object.keys(ctrl.game.state.initSnapshots ?? {}).length ? 'restart' : 'new';
}

/** 选择页是否提供「返回游戏」：游戏进行中（started）从面板进入时保留逃生口。 */
export function showBackToGame(ctrl: SelectorApplicationPort): boolean {
  return ctrl.started && !!ctrl.game.state.activeInit;
}

/** 全量渲染选择页（Init / GlobalEnhancement 节点图）。initialKind 决定初始聚焦的节点类型。 */
export function renderSelectorPage(ctrl: SelectorApplicationPort, initialKind: SelectorNodeKind = 'init',actualEntry=false): void {
  if(!ctrl.beginSelectorNavigation(initialKind))return;
  ctrl.syncOfflineFeedback();
  // 离开世界线后的概览不能被已排队的主题 / 结构刷新重新展开成星图。
  const overviewInitId=initialKind==='init'?ctrl.mountedSelector?.previewedInitId??null:null;
  const contextForSelection=createUIContext(ctrl.game);
  const back=showBackToGame(ctrl);
  let replaced=false;
  const mount=()=>{
    const plan=ctrl.selectorPage.prepareMount(contextForSelection,initialKind,back?'game':'lobby');
    const context=ctrl.selectorPage.initialContext(plan);
    const markup=renderSelectorPageView(context,initSelectMode(ctrl),plan.initSelectedId,plan.enhSelectedId,back,initialKind,plan.selection);
    const template=ctrl.root.ownerDocument.createElement('template');template.innerHTML=markup.trim();
    const root=template.content.firstElementChild;
    if(!(root instanceof HTMLElement)||template.content.childElementCount!==1)throw Error('选择页必须提供独立根元素');

    ctrl.popovers.dismissBeforeRootMutation();
    ctrl.preparePageMount();
    ctrl.root.replaceChildren(template.content);replaced=true;
    ctrl.commitSelectorMount(plan,root,()=>{
      // CTA tokens belong to the newly mounted selector, before binding any actions.
      ctrl.markSelectorMounted();
      ctrl.popovers.retainIfAnchored();
      ctrl.popovers.bind();
      ctrl.selectorPage.bindStage();
      ctrl.bindShell();
      if(overviewInitId)ctrl.selectorPage.openInitOverview(overviewInitId,{animate:false});
    });
    const map=atlasDefinition(ctrl.game.registry.areaMaps,'main');
    if(map&&ctrl.commands.openAtlasMap(map.id,undefined,!actualEntry)&&actualEntry)ctrl.selectorPage.refreshGraph();
  };
  try{mount();}
  catch(error){if(!ctrl.recoverSelectorNavigation(error,replaced))throw error;}
}

/** 全量渲染选择页（默认聚焦世界线节点）。 */
export function renderInitSelect(ctrl: SelectorApplicationPort,actualEntry=false): void {
  renderSelectorPage(ctrl, 'init',actualEntry);
}

/** 全量渲染选择页（默认聚焦全局强化节点，mid-game 热插拔入口）。 */
export function renderGlobalEnhancementSelect(ctrl: SelectorApplicationPort,actualEntry=false): void {
  renderSelectorPage(ctrl, 'global-enh',actualEntry);
}

const initActionButtons = new WeakSet<HTMLButtonElement>();

/** 绑定世界线详情 CTA：先预览，再确认进入；工作台与中转页局部刷新后补绑。 */
export function bindDetailActions(ctrl: SelectorApplicationPort): void {
  ctrl.root.querySelectorAll<HTMLButtonElement>('[data-selector-investigate]').forEach(button=>{
    if(initActionButtons.has(button))return;initActionButtons.add(button);
    const source=ctrl.selectorPage.investigationAddress(button),surface=ctrl.getCurrentSurfaceToken();
    if(!source)return;
    button.addEventListener('click',()=>{
      if(button.disabled||!button.isConnected||!ctrl.mountedSelector||!ctrl.isSurfaceCurrent(surface))return;
      const now=ctrl.selectorPage.investigationAddress(button);
      if(!now||now.mapId!==source.mapId||now.nodeId!==source.nodeId||now.functionId!==source.functionId)return;
      const result=ctrl.commands.investigateMapNode(source.mapId,source.nodeId,source.functionId);
      ctrl.toast.show(result.success?'已调查':result.error==='AlreadyDiscovered'?'已调查':'暂不可用',result.success?'success':'info');
      ctrl.selectorPage.refreshGraph();
    });
  });
  // 详情 CTA 只打开概览；确认按钮才进入（新游戏 / 恢复）。
  ctrl.root.querySelectorAll<HTMLButtonElement>('[data-init]').forEach(button => {
    if (initActionButtons.has(button)) return;
    initActionButtons.add(button);
    button.addEventListener('click', () => {
      if(!button.isConnected||!ctrl.mountedSelector)return;
      const initId = button.dataset.init!;
      if (!button.hasAttribute('data-init-confirm')) {
        if(ctrl.selectorPage.canUseFunction('init',initId,button))ctrl.selectorPage.openInitOverview(initId,{functionId:button.closest<HTMLElement>('[data-selector-function]')?.dataset.selectorFunction});
        return;
      }
      if (button.disabled || !ctrl.selectorPage.canEnterInit(initId)) return;
      button.disabled = true;
      const finished = () => { if (button.isConnected && (!ctrl.started || ctrl.game.state.activeInit !== initId)) button.disabled = false; };
      const transition = ctrl.enterInit(initId,ctrl.selectorPage.overviewIdentity(initId));
      if (transition) void transition.finally(finished);
      else finished();
    });
  });

  ctrl.root.querySelectorAll<HTMLButtonElement>('[data-park-current-init]').forEach(button => {
    if (initActionButtons.has(button)) return;
    initActionButtons.add(button);
    button.addEventListener('click', () => { if (button.isConnected) ctrl.parkInit(); });
  });
  ctrl.root.querySelectorAll<HTMLButtonElement>('[data-retire-init]').forEach(button => {
    if (initActionButtons.has(button)) return;
    initActionButtons.add(button);
    button.addEventListener('click', () => {
      if (button.isConnected && button.dataset.retireInit) ctrl.previewRetireInitRun(button.dataset.retireInit);
    });
  });

  // 详情 CTA：购买按钮：先扣费，再局部刷新该行与详情（不触发整页重渲染）
  ctrl.root.querySelectorAll<HTMLButtonElement>('[data-init-purchase]').forEach(button => {
    if(initActionButtons.has(button))return;initActionButtons.add(button);
    const initId = button.dataset.initPurchase!;
    // The button confirms the terms that were actually shown, not the price at click time.
    const quote = ctrl.commands.quoteInit(initId,ctrl.selectorPage.functionIdentity('init',initId,button));
    const surface = ctrl.getCurrentSurfaceToken();
    const ctx = createUIContext(ctrl.game);
    let submitted = false;
    button.addEventListener('click', () => {
      if (submitted || !button.isConnected || !ctrl.isSurfaceCurrent(surface)||!ctrl.selectorPage.canUseFunction('init',initId,button)) return;
      if (quote.status === 'blocked') {
        ctrl.toast.show(escapeHtml(commerceRejected(ctx, '解锁', quote.reason, quote.payment)), 'error');
        ctrl.selectorPage.refreshInitNode(initId);
        ctrl.selectorPage.refreshWorkbench();
        return;
      }
      submitted = true;
      const result = ctrl.commands.purchaseInit({ accepted: quote.terms });
      if (!ctrl.isSurfaceCurrent(surface)) return;
      if (result.status !== 'committed') {
        const message = result.status === 'indeterminate' ? commerceUnknown(result)
          : result.reason === 'AlreadyUnlocked' ? '该世界线已解锁，可进入'
          : commerceRejected(ctx, '解锁', result.reason, result.detail?.quote.payment);
        ctrl.toast.show(escapeHtml(message), result.status === 'indeterminate' ? 'info' : 'error');
        if (result.status === 'indeterminate') button.disabled = true;
        else {
          ctrl.selectorPage.refreshInitNode(initId);
          ctrl.selectorPage.refreshWorkbench();
        }
        return;
      }
      if (result.replayed) return;
      const init = ctrl.game.world.inits.get(result.result.initId);
      ctrl.toast.show(escapeHtml(`已解锁世界线 ${init?.name ?? result.result.initId} · `
        + commerceLedgerFeedback(ctx, result.result.ledger)), 'success');
      // 解锁后局部刷新：仅同步该节点；若它正被选中则同步刷新工作台 CTA
      ctrl.selectorPage.refreshInitNode(initId);
      if (ctrl.selectorPage.selectedNode?.kind === 'init' && ctrl.selectorPage.selectedNode.entityId === initId) {
        ctrl.selectorPage.refreshWorkbench();
      }
    });
  });
}

/** 绑定全局强化节点详情 CTA（购买 / 停用）。工作台局部刷新后需重绑。 */
export function bindGlobalEnhancementDetailActions(ctrl: SelectorApplicationPort): void {
  // 购买全局强化
  ctrl.root.querySelectorAll<HTMLButtonElement>('[data-global-enh-purchase]').forEach(button => {
    if(initActionButtons.has(button))return;initActionButtons.add(button);
    button.addEventListener('click', () => {
      if (button.disabled || !button.isConnected || !ctrl.selectorPage.canUseFunction('global-enh',button.dataset.globalEnhPurchase!,button)) return;
      const enhId = button.dataset.globalEnhPurchase!;
      const surface = ctrl.getCurrentSurfaceToken();
      const result = ctrl.commands.purchaseEnhancement(enhId,'atlas',ctrl.selectorPage.functionIdentity('global-enh',enhId,button));
      if (!ctrl.isSurfaceCurrent(surface)) return;
      if (result.status !== 'committed') {
        ctrl.toast.show(result.status === 'indeterminate' ? '无法确认购买结果，请重新打开游戏核对。'
          : `购买失败：${result.detail ? enhPurchaseErrorText[result.detail] : result.reason}`, 'error');
        return;
      }
      if (result.replayed) return;
      const enh = ctrl.game.registry.enhancements.get(result.result.enhancementId);
      ctrl.toast.show(escapeHtml(`已获得全局强化 ${enh?.name ?? result.result.enhancementId} · 实付 `
        + actualCharges(createUIContext(ctrl.game), result.result.payment)
        ), 'success');
      ctrl.selectorPage.refreshEnhNode(enhId);
      if (ctrl.selectorPage.selectedNode?.kind === 'global-enh' && ctrl.selectorPage.selectedNode.entityId === enhId) {
        ctrl.selectorPage.refreshWorkbench();
      }
    });
  });

  // 停用（热插拔移除）全局强化
  ctrl.root.querySelectorAll<HTMLButtonElement>('[data-global-enh-deactivate]').forEach(button => {
    if(initActionButtons.has(button))return;initActionButtons.add(button);
    button.addEventListener('click', () => {
      if(!button.isConnected||!ctrl.mountedSelector||!ctrl.selectorPage.canUseFunction('global-enh',button.dataset.globalEnhDeactivate!,button))return;
      const enhId = button.dataset.globalEnhDeactivate!;
      const removed = ctrl.commands.removeEnhancement(enhId,ctrl.selectorPage.functionIdentity('global-enh',enhId,button));
      if (!removed) {
        ctrl.toast.show('无法停用（不可撤回或发生错误）', 'error');
        return;
      }
      const enh = ctrl.game.registry.enhancements.get(enhId);
      ctrl.toast.show(`已停用全局强化 <b>${enh?.name ?? enhId}</b>`, 'info');
      ctrl.selectorPage.refreshEnhNode(enhId);
      if (ctrl.selectorPage.selectedNode?.kind === 'global-enh' && ctrl.selectorPage.selectedNode.entityId === enhId) {
        ctrl.selectorPage.refreshWorkbench();
      }
    });
  });
}

const selectorCommonRoots = new WeakSet<HTMLElement>();

/** 在稳定 root 委托读档 / 返回游戏，工作台局部替换后无需重绑顶栏。 */
export function bindSelectorCommonActions(ctrl: SelectorApplicationPort): void {
  if (selectorCommonRoots.has(ctrl.root)) return;
  selectorCommonRoots.add(ctrl.root);
  ctrl.signal.addEventListener('abort',()=>selectorCommonRoots.delete(ctrl.root),{once:true});
  ctrl.root.addEventListener('click', event => {
    const target = event.target as Element | null;
    if (!ctrl.mountedSelector||!target?.closest('.selector-shell')) return;
    if (target.closest('[data-back-to-game]')) {
      ctrl.render();
      return;
    }
    if (!target.closest('#load-game-init')) return;
    void ctrl.load();
  },{signal:ctrl.signal});
}
