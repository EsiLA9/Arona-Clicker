import type { PackWorkState } from '../../arona-clicker/contracts/runtime/runtime';

export function packWorkNeedsApply(state: PackWorkState): boolean {
  return state.editing && (state.hasUnsavedInput || state.pendingInputCount > 0 || state.savedPendingInputCount > 0
    || (state.savedRevision !== undefined && state.savedRevision !== state.lastSuccessfulRevision));
}

export function describePackWorkState(state: PackWorkState, appliedRevision = state.lastSuccessfulRevision): string {
  const loaded = state.running;
  const running = loaded
    ? `已装载 ${loaded.name} · ${loaded.modName} · ${loaded.version} · ${loaded.editing ? '编辑态' : '普通态'}`
    : '当前未装载';
  if (!state.editing) return running;

  const { workingRevision, hasUnsavedInput, savedRevision, baselineRevision, pendingInputCount, savedPendingInputCount } = state;
  const status = state.saveStatus === 'checking' ? '正在核查保存结果' : state.saveStatus === 'conflict' ? '保存冲突，请先核对'
    : state.saveStatus === 'failed' ? '保存失败，输入仍在' : hasUnsavedInput ? '有待保存输入'
    : savedRevision === undefined ? '尚未建立本机文件' : '已保存到本机';
  const current = workingRevision === undefined ? '当前编辑未打开' : `当前编辑${status}`;
  const saved = savedRevision === undefined ? '尚未提交作者文件'
    : savedRevision === baselineRevision ? `已保存导入或创建基线 r${savedRevision}` : `已保存文件 r${savedRevision}`;
  const applied = appliedRevision === undefined ? loaded ? '尚无作者修订运行记录' : '尚未成功运行'
    : `上次成功运行 r${appliedRevision}`;
  const comparison = !loaded || savedRevision === undefined ? ''
    : savedRevision === appliedRevision ? ' · 已保存文件与运行内容一致' : ' · 已保存文件待应用';
  const recovery = pendingInputCount ? ` · ${pendingInputCount} 个待修正输入`
    : savedPendingInputCount ? ` · 存储中有 ${savedPendingInputCount} 个待修正输入` : '';
  return `${current} · ${saved} · ${applied}${comparison}${recovery} · ${running}`;
}

export async function showPackWorkState(
  node: HTMLElement, read: () => Promise<readonly PackWorkState[]>,
  current: () => boolean,
): Promise<void> {
  try {
    const [state] = await read();
    if (!node.isConnected || !current()) return;
    node.textContent = state ? describePackWorkState(state) : '数据包记录已不可用';
  } catch (error) {
    if (node.isConnected && current()) node.textContent = `无法读取工作状态 · ${error instanceof Error ? error.message : String(error)}`;
  }
}
