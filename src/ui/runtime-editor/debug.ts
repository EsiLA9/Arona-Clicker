// ============================================================
// ui/runtime-editor/debug.ts — 本地编辑草稿只读恢复
// ============================================================

import type { UIController } from '../controller/controller';
import { createRuntimeDatapackEditorState, restoreRuntimeEditorSnapshot } from './state';

/** 恢复独立于 SaveData 的 Runtime Editor 草稿；只恢复编辑态，不触发 Apply。 */
export function restoreRuntimeEditorDraft(ctrl: UIController): boolean {
  if (ctrl.panelState.runtimeDatapackEditor) return false;
  const loaded = ctrl.runtimeEditorPersistence.load();
  if (loaded.status === 'invalid') ctrl.toast.show(loaded.reason, 'error');
  if (loaded.status !== 'restored') return false;
  const view = ctrl.game.getView();
  const areaId = loaded.snapshot.selectedAreaId ?? view.currentAreaId ?? [...ctrl.game.registry.areas.keys()][0] ?? null;
  const editor = createRuntimeDatapackEditorState(areaId, loaded.snapshot.draftSourceId, loaded.snapshot.packRecordId ?? null);
  restoreRuntimeEditorSnapshot(editor, loaded.snapshot);
  ctrl.panelState.runtimeDatapackEditor = editor;
  ctrl.runtimeEditorDraftRestored = true;
  return true;
}
