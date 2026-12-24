import type { GameplayBActionHost, OperationFocusTarget } from './gameplay-b-action-port';
import { moveOperationWorkspaceMap } from '../components/operation/operation-workspace';
import { bindOperationCardHoverOverlay, disposeOperationCardHoverOverlay } from '../presentation/operation-card-hover-overlay';
import { bindCardTargetGestures, disposeCardGestures } from './operation-card-gestures';
import { observePreparedCardLayout, disposePreparedCardLayout } from './operation-card-layout';
import { handleOperationClick } from './operation-click-actions';
import { handleMapClick } from './controller-actions-map';
const actionBindings=new WeakMap<GameplayBActionHost,AbortController>();
export function disposeOperationActions(ctrl:GameplayBActionHost):void {
  const abort=actionBindings.get(ctrl);if(!abort)return;
  actionBindings.delete(ctrl);abort.abort();
  disposePreparedCardLayout(ctrl);disposeCardGestures(ctrl);disposeOperationCardHoverOverlay(ctrl.root);
}
/** Stable #app delegation survives Operation region replacements and ordinary selections. */
export function bindOperationActions(ctrl: GameplayBActionHost): void {
  if (actionBindings.has(ctrl)) return;
  const abort=new AbortController();
  actionBindings.set(ctrl,abort);
  const resizeMap: EventListener = () => {
    const popup = ctrl.root.querySelector<HTMLElement>('[data-operation-map-popup]:not([hidden])');
    const opener = ctrl.root.querySelector<HTMLElement>('[data-operation-map-open]');
    const runId = opener?.dataset.runId;
    if (!popup || !runId) return;
    const rect = popup.getBoundingClientRect();
    const x = Math.max(8, Math.min(window.innerWidth - rect.width - 8, rect.left));
    const y = Math.max(8, Math.min(window.innerHeight - rect.height - 8, rect.top));
    popup.style.setProperty('--operation-map-x', `${x}px`);
    popup.style.setProperty('--operation-map-y', `${y}px`);
    moveOperationWorkspaceMap(runId, x, y);
  };
  window.addEventListener('resize',resizeMap,{signal:abort.signal});
  bindOperationCardHoverOverlay(ctrl.root);
  bindCardTargetGestures(ctrl,abort.signal);
  observePreparedCardLayout(ctrl);
  ctrl.root.addEventListener('click', event => { if(!handleMapClick(ctrl,event))handleOperationClick(ctrl,event); },{signal:abort.signal});
}
