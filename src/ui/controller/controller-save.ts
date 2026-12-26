import type { ProgressPresentation,RestoredProgressReceipt,RuntimeProgressPort } from '../../arona-clicker/contracts/runtime/progress-port';
import type { ToastService } from '../components/shared/toast';

type Presentation=ProgressPresentation;
export type LoadedProgress=RestoredProgressReceipt;
export interface SaveActionPorts {
  readonly progress:Pick<RuntimeProgressPort,'hasPersistentSession'> & Partial<Pick<RuntimeProgressPort,'persistProgress'|'restoreProgress'|'resetSavedProgress'>>;
  readonly toast:Pick<ToastService,'show'>;
  captureOwnership(reset:boolean):()=>boolean;
  collectPresentation():Presentation;
  acceptRestored(data:LoadedProgress):void;
  resetTemporary():void;
  acceptReset():void;
  recordSuccess(message:string):void;
  reportProblem?(error:unknown):void;
  render():void;
  focusAfterRestore():void;
  contains(node:Node):boolean;
}

import type {DurableHead} from '../../data-services/datapack/adoption-store';

const pending = new WeakMap<SaveActionPorts, object>();
function saveFailure(ctrl:SaveActionPorts,error:unknown,action:string):void{
  const reason=error instanceof Error?error.message:String(error);
  // These are ordinary actionable refusals, not engine faults.
  if(/^(临时会话|这是临时会话|此会话|没有当前|没有可以重置|当前有未采用|存档在确认期间|本窗口保存凭据|保存请求属于|本窗口的游戏版本|游戏正在切换|游戏授权已变化)/.test(reason)){
    ctrl.toast.show(reason,'error');return;
  }
  ctrl.reportProblem?.(error);
  ctrl.toast.show(action+'结果待核对，请重新打开存档页查看。','error');
}

function begin(ctrl: SaveActionPorts, reset = false) {
  if (pending.has(ctrl)) return;
  const action = {};
  const owns = ctrl.captureOwnership(reset);
  pending.set(ctrl, action);
  return {
    current: () => pending.get(ctrl) === action && owns(),
    finish: () => { if (pending.get(ctrl) === action) pending.delete(ctrl); },
  };
}

/** Manual and automatic saves share the one adopted progress slot. */
export async function handleSave(ctrl: SaveActionPorts): Promise<void> {
  const action = begin(ctrl);
  if (!action) return;
  const port = ctrl.progress;
  try {
    if (!port.hasPersistentSession || !port.persistProgress) throw new Error('这是临时会话，不能写入正式存档。');
    await port.persistProgress(ctrl.collectPresentation());
    if (!action.current()) return;
    ctrl.recordSuccess('本地存档已保存');
    ctrl.toast.show('存档已保存', 'success');
  } catch (error) {
    if (!action.current()) return;
    saveFailure(ctrl,error,'保存');
  } finally { action.finish(); }
  ctrl.render();
}

export async function handleLoad(ctrl: SaveActionPorts,selected?:DurableHead): Promise<void> {
  const action = begin(ctrl);
  if (!action) return;
  const port = ctrl.progress;
  let restored = false;
  try {
    if (!port.restoreProgress || !port.hasPersistentSession) throw new Error('此会话没有当前存档。');
    const data = await port.restoreProgress(selected);
    if (!action.current()) return;
    ctrl.acceptRestored(data);
    ctrl.recordSuccess('本地存档已读取');
    if (data.holds.length) {
      const held = [...new Set(data.holds.map(({ domain, reason }) =>
        (domain === 'map' ? '地图活动' : '行动会话') + (reason === 'missing-content' ? '缺少原内容' : '规则或来源已变化')))].join('、');
      ctrl.toast.show(`存档已加载；${held}，相关会话仍保留但不会自行继续。`, 'info');
    } else ctrl.toast.show('存档已加载', 'success');
    restored = true;
  } catch (error) {
    if (!action.current()) return;
    saveFailure(ctrl,error,'读取');
  } finally { action.finish(); }
  ctrl.render();
  if (restored) ctrl.focusAfterRestore();
}

export async function handleResetSavedGame(ctrl: SaveActionPorts,selected?:DurableHead): Promise<void> {
  // Only leaving the reset navigation loses ownership; rebuilding its DOM does not.
  const action = begin(ctrl, true);
  if (!action) return;
  try {
    if (!action.current()) return;
    const port = ctrl.progress;
    try {
      if (port.hasPersistentSession && port.resetSavedProgress) await port.resetSavedProgress(selected);
      else ctrl.resetTemporary();
    } catch (error) {
      if (action.current()) saveFailure(ctrl,error,'重置');
      return;
    }
    // The accepted reset can finish after this view closes. Only its feedback and navigation are scoped here.
    if (!action.current()) return;
    ctrl.acceptReset();
  } finally { action.finish(); }
}

export function bindSaveActions(ctrl: SaveActionPorts, scope: ParentNode): void {
  scope.querySelector('#save-game')?.addEventListener('click', event => {
    if (event.currentTarget instanceof Node && ctrl.contains(event.currentTarget)) void handleSave(ctrl);
  });
  scope.querySelector('#load-game')?.addEventListener('click', event => {
    if (event.currentTarget instanceof Node && ctrl.contains(event.currentTarget)) void handleLoad(ctrl);
  });
}
