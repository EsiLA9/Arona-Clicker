import type { UIController } from './controller';

/** Manual and automatic saves share the one adopted progress slot. */
export async function handleSave(ctrl: UIController): Promise<void> {
  const port = ctrl.host.progress;
  try {
    if (!port.hasPersistentSession || !port.persistProgress) throw new Error('这是临时会话，不能写入正式存档。');
    await port.persistProgress({ chatHistories: ctrl.withHistories({ chatHistories: undefined } as Pick<ReturnType<UIController['commands']['save']>, 'chatHistories'>).chatHistories });
    ctrl.commands.recordUiDiagnostic('本地存档已保存', { source: 'save', level: 'success' });
    ctrl.toast.show('存档已保存', 'success');
  } catch (error) {
    ctrl.toast.show(error instanceof Error ? error.message : String(error), 'error');
  }
  ctrl.render();
}

export async function handleLoad(ctrl: UIController): Promise<void> {
  const port = ctrl.host.progress;
  try {
    if (!port.restoreProgress || !port.hasPersistentSession) throw new Error('此会话没有当前存档。');
    const data = await port.restoreProgress();
    ctrl.resetSessionPanel();
    if (data) ctrl.restoreHistories(data);
    ctrl.started = Boolean(ctrl.game.state.activeInit);
    ctrl.navigateToService('game');
    ctrl.commands.recordUiDiagnostic('本地存档已读取', { source: 'save', level: 'success' });
    ctrl.toast.show('存档已加载', 'success');
  } catch (error) {
    ctrl.toast.show(error instanceof Error ? error.message : String(error), 'error');
  }
  ctrl.render();
}

export async function resetSavedGame(ctrl: UIController): Promise<boolean> {
  const port = ctrl.host.progress;
  try {
    if (port.hasPersistentSession && port.resetSavedProgress) await port.resetSavedProgress();
    else ctrl.commands.reset();
    return true;
  } catch (error) {
    ctrl.toast.show(error instanceof Error ? error.message : String(error), 'error');
    return false;
  }
}

export function bindSaveActions(ctrl: UIController, scope: ParentNode = ctrl.root): void {
  scope.querySelector('#save-game')?.addEventListener('click', () => void handleSave(ctrl));
  scope.querySelector('#load-game')?.addEventListener('click', () => void handleLoad(ctrl));
}
