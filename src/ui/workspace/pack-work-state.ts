import type { PackApplyResult, PackRestartTarget, PackWorkState } from '../../arona-clicker/contracts/runtime/runtime';

export const packSelectionHelp = '把想用的包拖到右边，数字表示加载顺序。依赖的包会先加载。点击「应用到游戏」才会生效。';

export function packWorkNeedsApply(state: PackWorkState): boolean {
  return state.editing && (state.hasUnsavedInput || state.pendingInputCount > 0 || state.savedPendingInputCount > 0
    || (state.savedRevision !== undefined && state.savedRevision !== state.runningRevision));
}

/** Only facts that change what the user can do next. Technical revisions stay in details. */
export function packWorkSummary(state: PackWorkState, localInput = false): string {
  if (!state.editing) return '';
  if (state.saveStatus === 'conflict') return '有保存冲突';
  if (state.saveStatus === 'checking') return '正在核对保存结果';
  if (state.saveStatus === 'failed') return '没保存成功，编辑内容仍在';
  if (localInput || state.pendingInputCount > 0 || state.savedPendingInputCount > 0) return '有输入尚未提交';
  if (state.hasUnsavedInput) return '有文件尚未保存';
  if (state.running && state.savedRevision !== undefined && state.savedRevision !== state.runningRevision) {
    return '已保存，游戏还没用上';
  }
  return '';
}

function describeRestart(state?: PackRestartTarget): string {
  if (!state || state.kind === 'session-only') return '下次启动：无正式采用存储';
  if (state.kind === 'missing') return '下次启动：尚无持久采用记录';
  if (state.kind === 'unavailable') return '下次启动：无法核对 · ' + state.message;
  const label = !state.included ? '不包含此包' : state.authorRevision === undefined ? '包含固定来源'
    : '作者文件 r' + state.authorRevision;
  return `下次启动：${label}（进度 r${state.saveRevision}）`;
}

export function describePackWorkState(state: PackWorkState, options: { localInput?: boolean } = {}): string {
  const loaded = state.running;
  const running = loaded
    ? `实际装载 ${loaded.name} · ${loaded.modName} · ${loaded.version} · ${loaded.editing ? '编辑态' : '普通态'}`
    : '当前未装载';
  const restart = describeRestart(state.restart);
  if (!state.editing) return running + ' · ' + restart;
  const { workingRevision, hasUnsavedInput, savedRevision, baselineRevision, pendingInputCount, savedPendingInputCount } = state;
  const status = state.saveStatus === 'checking' ? '正在核查保存结果' : state.saveStatus === 'conflict' ? '保存冲突，请先核对'
    : state.saveStatus === 'failed' ? '保存失败，工作稿仍在' : hasUnsavedInput ? '工作稿尚未落盘'
    : savedRevision === undefined ? '尚未建立本机文件' : '无待保存工作稿';
  const current = workingRevision === undefined ? '当前编辑未打开' : `工作副本 r${workingRevision} · ${status}`;
  const saved = savedRevision === undefined ? '尚未提交作者文件'
    : savedRevision === baselineRevision ? `已保存导入或创建基线 r${savedRevision}` : `已保存文件 r${savedRevision}`;
  const applied = state.runningRevision === undefined ? loaded ? '当前运行没有可核对的作者修订' : '此包未参与当前运行'
    : `当前采用作者文件 r${state.runningRevision}`;
  const comparison = !loaded || savedRevision === undefined || state.runningRevision === undefined ? ''
    : savedRevision === state.runningRevision ? ' · 已保存文件与运行修订一致' : ' · 已保存文件待采用';
  const history = !loaded && state.lastSuccessfulRevision !== undefined ? ' · 历史最近成功运行 r' + state.lastSuccessfulRevision : '';
  const recovery = pendingInputCount ? ` · ${pendingInputCount} 个待修正输入`
    : savedPendingInputCount ? ` · 存储中有 ${savedPendingInputCount} 个待修正输入` : '';
  const local = options.localInput ? '有标签输入尚未提交 · ' : '';
  return `${local}${current} · ${saved} · ${applied}${comparison}${history}${recovery} · ${running} · ${restart}`;
}

export function packApplyNotice(result: Pick<PackApplyResult, 'ok' | 'committed' | 'pendingOperationId' | 'observationWarning'>): 'success' | 'info' | 'error' {
  if (result.pendingOperationId || result.observationWarning || (result.committed && !result.ok)) return 'info';
  return result.ok ? 'success' : 'error';
}

export function renderPackWorkStatus(recordId: string, escape: (value: string) => string): string {
  return `<div class="pack-work-state" data-pack-work-state="${escape(recordId)}">
    <p data-pack-work-summary role="status" hidden></p>
    <details data-pack-work-details hidden><summary>文件与运行版本详情</summary><p></p></details>
  </div>`;
}

export async function showPackWorkState(
  node: HTMLElement, read: () => Promise<readonly PackWorkState[]>,
  current: () => boolean, localInput: () => boolean = () => false,
): Promise<void> {
  const summary = node.querySelector<HTMLElement>('[data-pack-work-summary]');
  const details = node.querySelector<HTMLElement>('[data-pack-work-details]');
  const update = (text: string, technical: string) => {
    // The explicit file/definition editing dialogs still use a single revision line.
    if (!summary || !details) { node.textContent = technical || text; return; }
    summary.hidden = !text;
    summary.textContent = text;
    details.hidden = !technical;
    details.querySelector('p')!.textContent = technical;
  };
  try {
    const [state] = await read();
    if (!node.isConnected || !current()) return;
    const local = localInput();
    if (state) update(packWorkSummary(state, local), describePackWorkState(state, { localInput: local }));
    else update('暂时找不到这个数据包。', '');
  } catch (error) {
    if (node.isConnected && current()) {
      update('暂时读不到文件状态。', error instanceof Error ? error.message : String(error));
    }
  }
}
