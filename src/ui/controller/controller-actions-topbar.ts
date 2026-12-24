// ============================================================
// ui/controller-actions-topbar.ts — UI 控制器：顶栏 / 全局工具条事件绑定
// 从 controller.ts 的 bindActions 拆出：tick / 图鉴 / 导入 / 主题浮窗 /
//   帮助 / 彻底重置 / 日志 / Tab 切换（存读档见 controller-save）
// ============================================================

import { handleResetSavedGame } from './controller-save';
import { openCollectionModal } from '../components/inventory/collection-modal';
import { hasDatapackWorkspaceChanges } from '../workspace/datapack-workspace-state';
import { bindDatapackActions } from './controller-actions-datapack';
import { bindRuntimeDatapackEditorActions, syncRuntimeEditorCreateActions } from '../runtime-editor/actions';
import type { UIController } from './controller';
import { withSurfaceStyles } from '../utilities/surface-styles';
import { refreshPresentationHostElements, restoreThemeFloat } from './controller-theme';
import type { PackCatalogReadModel } from '../../arona-clicker/contracts/index';

function refreshHeaderPresentation(ctrl: UIController): void {
  if (ctrl.root.querySelector('.selector-shell')) {
    ctrl.selectorPage.refreshTopbarPresentation();
    return;
  }
  refreshPresentationHostElements(ctrl, ['header.button']);
}

type TopbarService = 'game' | 'settings' | 'inventory' | 'datapack' | 'saves' | 'records';

function hasUnappliedDatapackDraft(ctrl: UIController): boolean {
  const workspace = ctrl.panelState.datapackWorkspace;
  const host = ctrl.host.packs;
  const formal = host.getPackConfiguration?.();
  return Boolean(workspace && hasDatapackWorkspaceChanges(workspace, formal));
}

function navigateFromTopbar(ctrl: UIController, service: TopbarService, rightTab?: string): void {
  const switchService = () => {
    if (!ctrl.storyEditor.beforeLeave()) return;
    if(service!=='inventory'&&service!=='game'&&ctrl.openNextSystemService(service))return;
    if(service==='game'&&ctrl.returnFromNextSystemService())return;
    if(service==='inventory'&&ctrl.openNextInventory())return;
    if(service==='game'&&ctrl.returnFromNextInventory())return;
    if (ctrl.panelState.workspace) ctrl.disposeWorkspace();
    ctrl.navigateToService(service);
    if (rightTab) ctrl.panelState.rightTab = rightTab;
    ctrl.render();
  };
  // 设置是数据包编辑的安全暂存页：进入设置不应丢弃或阻断草案。
  const target=service==='game'?ctrl.nextSystemReturnService()??service:service;
  const leavingDatapack = ctrl.panelState.service === 'datapack' && target !== 'datapack' && target !== 'settings';
  if (leavingDatapack && hasUnappliedDatapackDraft(ctrl)) {
    ctrl.modal.open({
      title: '还有未应用的数据包修改',
      body: '<p>当前数据包草案尚未应用。离开后可以继续保留草案，也可以放弃这些修改。</p>',
      footer: '<button class="modal-close">继续编辑</button><button class="toolbar-button" data-modal-action="keep-pack-draft">保留草案并离开</button><button class="toolbar-button" data-modal-action="discard-pack-draft">放弃修改并离开</button>',
      onAction: action => {
        if (action !== 'discard-pack-draft' && action !== 'keep-pack-draft') return;
        if (action === 'discard-pack-draft') ctrl.resetDatapackDraft();
        ctrl.modal.close();
        switchService();
      },
    });
    return;
  }
  switchService();
}

/** 绑定顶栏 / 全局工具条（render 后调用）；Workspace 栏动作由实例装配绑定。 */
export function bindTopBarActions(ctrl: UIController, scope: ParentNode = ctrl.root): void {
  for (const [id, surface, open] of [
    ['#story-editor-launch', 'story', () => ctrl.openStoryEditor()],
    ['#world-editor-launch', 'world-editor', () => ctrl.openWorldBrowser()],
  ] as const) {
    scope.querySelector(id)?.addEventListener('click', event => {
      const token = ctrl.getCurrentSurfaceToken();
      withSurfaceStyles(ctrl, surface, event.currentTarget as Element, open, () => ctrl.isSurfaceCurrent(token, false));
    });
  }
  bindDatapackActions(ctrl, scope);
  bindRuntimeDatapackEditorActions(ctrl, scope);
  scope.querySelectorAll<HTMLButtonElement>('[data-service]').forEach(button => {
    button.addEventListener('click', () => {
      const service = button.dataset.service as TopbarService | undefined;
      if (!service || !button.isConnected || !ctrl.root.contains(button)) return;
      navigateFromTopbar(ctrl, service);
    });
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-topbar-action="inventory"]').forEach(button => {
    button.addEventListener('click', () => navigateFromTopbar(ctrl, 'inventory'));
  });
  scope.querySelector('[data-topbar-action="world-lines"]')?.addEventListener('click', () => {
    if (!ctrl.game.state.activeInit || !ctrl.storyEditor.beforeLeave()) return;
    // Next Atlas is a temporary independent host: preserve the real Play
    // source, including a selected student's contact workspace. Successful
    // world entry already resets the session through the formal controller.
    if (ctrl.panelState.workspace && ctrl.gamePageRenderer!=='next') ctrl.disposeWorkspace();
    if(ctrl.gamePagePreference==='next'){
      ctrl.selectorPage.restoreInitSelection(ctrl.game.state.activeInit);
      if(!ctrl.projectNextNavigation(()=>ctrl.renderInitSelect()))ctrl.renderInitSelect();
    }else ctrl.renderInitOverview(ctrl.game.state.activeInit);
  });
  scope.querySelector('#collection-modal')?.addEventListener('click', event => {
    withSurfaceStyles(ctrl, 'collection', event.currentTarget as Element, () => openCollectionModal(ctrl.modal,ctrl.game,ctrl.gamePagePortalDecorator()));
  });
  scope.querySelector('#theme-palette-btn')?.addEventListener('click', () => {
    ctrl.themeFloatOpen = !ctrl.themeFloatOpen;
    restoreThemeFloat(ctrl);
    refreshHeaderPresentation(ctrl);
  });
  scope.querySelector('[data-theme-float-close]')?.addEventListener('click', event => {
    event.stopPropagation();
    ctrl.themeFloatOpen = false;
    restoreThemeFloat(ctrl);
    refreshHeaderPresentation(ctrl);
  });
  // 主题浮窗：拖动标题栏移动（position: fixed，绕开顶栏拥挤）
  const themeFloat = scope.querySelector<HTMLElement>('[data-theme-float]');
  const themeFloatHead = scope.querySelector<HTMLElement>('[data-theme-float-head]');
  if (themeFloat && themeFloatHead) {
    themeFloatHead.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('[data-theme-float-close]')) return;
      const startX = e.clientX;
      const startY = e.clientY;
      const rect = themeFloat.getBoundingClientRect();
      const baseX = rect.left;
      const baseY = rect.top;
      themeFloatHead.setPointerCapture(e.pointerId);
      const onMove = (ev: PointerEvent) => {
        const nx = baseX + (ev.clientX - startX);
        const ny = baseY + (ev.clientY - startY);
        const x = Math.max(0, Math.min(window.innerWidth - 80, nx));
        const y = Math.max(0, Math.min(window.innerHeight - 40, ny));
        themeFloat.style.left = `${x}px`;
        themeFloat.style.top = `${y}px`;
        themeFloat.style.right = 'auto';
        ctrl.themeFloatPos = { x, y };
      };
      const onUp = () => {
        themeFloatHead.releasePointerCapture(e.pointerId);
        themeFloatHead.removeEventListener('pointermove', onMove);
        themeFloatHead.removeEventListener('pointerup', onUp);
      };
      themeFloatHead.addEventListener('pointermove', onMove);
      themeFloatHead.addEventListener('pointerup', onUp);
    });
  }
  scope.querySelector('#help-modal')?.addEventListener('click', () => {
    ctrl.modal.open({
      title: '关于 AronaClicker',
      body: `
        <p>什亭之匣内的联邦搜查部模拟器。经营设施、调度学生、推进剧情。</p>
        <p>操作：<br>· 左侧面板切换 Area / 世界线<br>· 中间为聊天演出<br>· 右侧为设施与强化<br>· 悬停资源条 / 设施可查看详情</p>
        <p>本弹窗为通用弹窗母版的示例用法：<code>modal.open({ title, body, footer, onClose })</code>。</p>`,
      footer: `<button class="primary-button modal-close">知道了</button>`,
    });
  });
  scope.querySelector('#new-game')?.addEventListener('click', event => {
    if (event.currentTarget instanceof Node && ctrl.root.contains(event.currentTarget)) void handleResetSavedGame(ctrl);
  });
  syncRuntimeEditorCreateActions(ctrl);
}
