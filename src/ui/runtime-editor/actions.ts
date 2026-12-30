import { readRuntimeEditorModFields, stashRuntimeDefinitionForm, stashSpotForm } from './form-drafts';
import type { RuntimeEditorHost } from './host';

/** 页面隐藏 / 面板关闭 / 销毁前先把 DOM 中尚未点击保存的字段并入 formDraft。 */
export function captureRuntimeForm(ctrl: RuntimeEditorHost): void {
  const editor = ctrl.panelState.runtimeDatapackEditor;
  if (!editor || (editor.packRecordId && ctrl.workbenchContentRuntime?.workingCopies.owns(editor.packRecordId))) return;
  const host = document.querySelector<HTMLElement>('[data-runtime-editor-panel-host]');
  if (host) {
    if (host.querySelector('[data-runtime-editor-mod-field]')) readRuntimeEditorModFields(ctrl, host);
    if (host.querySelector('[data-runtime-editor-spot-form]')) stashSpotForm(ctrl, host);
    else if (host.querySelector('[data-runtime-editor-definition-form]')) stashRuntimeDefinitionForm(ctrl, host);
  }
}
