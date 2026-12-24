import type { UIController } from './controller';
import type {DurableHead} from '../../data-services/datapack/adoption-store';

const pending = new WeakMap<UIController, object>();

function begin(ctrl: UIController, owns?: () => boolean) {
  if (pending.has(ctrl)) return;
  const action = {};
  const surface = ctrl.getCurrentSurfaceToken();
  pending.set(ctrl, action);
  return {
    current: () => pending.get(ctrl) === action && (owns?.() ?? ctrl.isSurfaceCurrent(surface, false)),
    finish: () => { if (pending.get(ctrl) === action) pending.delete(ctrl); },
  };
}

/** Manual and automatic saves share the one adopted progress slot. */
export async function handleSave(ctrl: UIController): Promise<void> {
  const action = begin(ctrl);
  if (!action) return;
  const port = ctrl.host.progress;
  try {
    if (!port.hasPersistentSession || !port.persistProgress) throw new Error('这是临时会话，不能写入正式存档。');
    await port.persistProgress({ chatHistories: ctrl.withHistories({ chatHistories: undefined } as Pick<ReturnType<UIController['commands']['save']>, 'chatHistories'>).chatHistories });
    if (!action.current()) return;
    ctrl.commands.recordUiDiagnostic('本地存档已保存', { source: 'save', level: 'success' });
    ctrl.toast.show('存档已保存', 'success');
  } catch (error) {
    if (!action.current()) return;
    ctrl.toast.show(error instanceof Error ? error.message : String(error), 'error');
  } finally { action.finish(); }
  ctrl.render();
}

export async function handleLoad(ctrl: UIController,selected?:DurableHead): Promise<void> {
  const action = begin(ctrl);
  if (!action) return;
  const port = ctrl.host.progress;
  let restored = false;
  try {
    if (!port.restoreProgress || !port.hasPersistentSession) throw new Error('此会话没有当前存档。');
    const data = await port.restoreProgress(selected);
    if (!action.current()) return;
    ctrl.resetSessionPanel();
    if (data.presentation) ctrl.restoreHistories(data.presentation);
    ctrl.started = Boolean(ctrl.game.state.activeInit);
    ctrl.navigateToService('game');
    ctrl.commands.recordUiDiagnostic('本地存档已读取', { source: 'save', level: 'success' });
    if (data.holds.length) {
      const held = [...new Set(data.holds.map(({ domain, reason }) =>
        (domain === 'map' ? '地图活动' : '行动会话') + (reason === 'missing-content' ? '缺少原内容' : '规则或来源已变化')))].join('、');
      ctrl.toast.show(`存档已加载；${held}，相关会话仍保留但不会自行继续。`, 'info');
    } else ctrl.toast.show('存档已加载', 'success');
    restored = true;
  } catch (error) {
    if (!action.current()) return;
    ctrl.toast.show(error instanceof Error ? error.message : String(error), 'error');
  } finally { action.finish(); }
  ctrl.render();
  const document = ctrl.root.ownerDocument;
  // The old load trigger is gone after the owned navigation; do not leave keyboard users at BODY.
  if (restored && document.activeElement === document.body && ctrl.getCurrentSurfaceToken().key === 'game') {
    ctrl.root.querySelector<HTMLButtonElement>('[data-service="game"]:not(:disabled)')?.focus({ preventScroll: true });
  }
}

export async function handleResetSavedGame(ctrl: UIController,selected?:DurableHead): Promise<void> {
  const { workspaceNavigation, service } = ctrl.panelState;
  const route = workspaceNavigation?.current;
  // The save page can rebuild its DOM while the formal reset is pending. Only leaving that navigation loses ownership.
  const action = begin(ctrl, () => ctrl.panelState.service === service
    && ctrl.panelState.workspaceNavigation === workspaceNavigation && workspaceNavigation?.current === route
    && ctrl.isSurfaceCurrent(ctrl.getCurrentSurfaceToken(), false));
  if (!action) return;
  try {
    if (!action.current()) return;
    const port = ctrl.host.progress;
    try {
      if (port.hasPersistentSession && port.resetSavedProgress) await port.resetSavedProgress(selected);
      else ctrl.commands.reset();
    } catch (error) {
      if (action.current()) ctrl.toast.show(error instanceof Error ? error.message : String(error), 'error');
      return;
    }
    // The accepted reset can finish after this view closes. Only its feedback and navigation are scoped here.
    if (!action.current()) return;
    if (ctrl.panelState.workspace) ctrl.disposeWorkspace();
    ctrl.started = false;
    ctrl.navigateToService('game');
    ctrl.toast.show('已彻底重置，回到世界线选择', 'info');
    ctrl.themeFloatOpen = false;
    ctrl.renderInitSelect();
  } finally { action.finish(); }
}

export function bindSaveActions(ctrl: UIController, scope: ParentNode = ctrl.root): void {
  scope.querySelector('#save-game')?.addEventListener('click', event => {
    if (event.currentTarget instanceof Node && ctrl.root.contains(event.currentTarget)) void handleSave(ctrl);
  });
  scope.querySelector('#load-game')?.addEventListener('click', event => {
    if (event.currentTarget instanceof Node && ctrl.root.contains(event.currentTarget)) void handleLoad(ctrl);
  });
}
