

import { runtimePackId } from '../workspace/runtime-pack-source';

import { runtimeEditorInitProblems } from './view';
import { createRuntimeDatapackEditorState, findRuntimeEditorAppliedSpot, getSelectedRuntimeEditorSpot, markRuntimeEditorApplied, markRuntimeEditorWorldApplied, removeRuntimeEditorSpot, runtimeEditorPendingDefinitions, runtimeEditorPendingSpots, setRuntimeEditorError, setRuntimeEditorProblems, toRuntimeModDraft, type RuntimeDatapackEditorState, type RuntimeEditorProblem } from './state';

import type { RuntimeEditorHost } from './host';

import { createUIContext } from '../runtime/context';

import type { RuntimeSpotMutationResult, RuntimeWorldDraft } from '../../arona-clicker/contracts/runtime/runtime-content';

/** Applying real commands neither owns form input nor defines how the panel mounts. */
type RuntimeEditorApplyPort=Pick<RuntimeEditorHost,
  'panelState'|'packs'|'game'|'commands'|'modal'|'toast'|'selectorPage'|'workbenchContentRuntime'|'runtimeEditorDraftRestored'|
  'navigateToService'|'render'|'refreshRuntimeSpotContent'|'beginContentRefreshBatch'|'endContentRefreshBatch'>;
export interface RuntimeEditorApplyPresentation{syncPanel():void;syncCreate():void;openSpot():void;openMod():void;openPanel(surface:RuntimeEditorHost['runtimeEditorSurface']):void;}
type RuntimeApplyFailureView = 'datapack' | 'spot';
export function removeRuntimeSpot(ctrl: RuntimeEditorApplyPort, presentation:RuntimeEditorApplyPresentation, preservePlayerData: boolean): void {
  const host = ctrl.packs;
  const editor = ctrl.panelState.runtimeDatapackEditor;
  if (!editor || !editor.selectedSpotId) return;
  const spot = getSelectedRuntimeEditorSpot(editor);
  if (!spot) return;
  const spotId = `${editor.modName}:spot:${spot.idName}`;
  const runtimeState = host.getRuntimeContentState?.();
  const editorCommands = ctrl.commands.runtimeDefinitionEditor;
  const wasApplied = runtimeState?.spots.has(spotId) ?? Boolean(editor.applied);
  let result: { ok: boolean; message: string } = { ok: true, message: `Spot 草稿已删除：${spot.idName}。` };
  if (wasApplied) {
    if (!runtimeEditorWriteSourceReady(ctrl,presentation, editor)) return;
    if (editorCommands && runtimeState) {
      const hotResult = editorCommands.deleteSpot(spot.idName, preservePlayerData ? 'retain' : 'purge');
      if (!hotResult.ok) {
        ctrl.modal.close();
        ctrl.toast.show(hotResult.message, 'error');
        presentation.openSpot();
        return;
      }
      removeRuntimeEditorSpot(editor, spot.idName);
      markRuntimeEditorApplied(editor, true);
      result = { ok: true, message: preservePlayerData ? `临时 Spot 已删除，PlayerData 已保留：${spot.idName}。` : `临时 Spot 与对应 PlayerData 已删除：${spot.idName}。` };
    } else {
      ctrl.modal.close();
      ctrl.toast.show('当前运行时不支持 Runtime Editor Command Facade。', 'error');
      return;
    }
  } else {
    if (!removeRuntimeEditorSpot(editor, spot.idName)) return;
  }
  ctrl.modal.close();
  ctrl.toast.show(result.message, 'success');
  if (wasApplied) {
    ctrl.navigateToService('game');
    ctrl.render();
  } else {
    ctrl.render();
  }
}

function hasRuntimeWorldContent(editor: ReturnType<typeof createRuntimeDatapackEditorState>): boolean {
  return runtimeEditorPendingDefinitions(editor, 'inits').length > 0
    || runtimeEditorPendingDefinitions(editor, 'areas').length > 0
    || runtimeEditorPendingDefinitions(editor, 'areaMaps').length > 0;
}

export function runtimeEditorWriteSourceReady(ctrl: RuntimeEditorApplyPort, presentation:RuntimeEditorApplyPresentation, editor: RuntimeDatapackEditorState): boolean {
  if (!editor.packRecordId) return !ctrl.runtimeEditorDraftRestored;
  if (ctrl.workbenchContentRuntime?.workingCopies.owns(editor.packRecordId)) {
    setRuntimeEditorError(editor, '原编辑态数据包已由工作文件接管，请从数据包管理打开工作文件。');
    presentation.syncPanel();
    return false;
  }
  const host = ctrl.packs;
  if (editor.packRecordId && runtimePackId(host, editor.modName) === editor.packRecordId) return true;
  setRuntimeEditorError(editor, '原编辑态数据包当前未载入。草稿已保留，请先载入原包。');
  presentation.syncPanel();
  return false;
}

function applyRuntimeWorldEditorDraft(ctrl: RuntimeEditorApplyPort, presentation:RuntimeEditorApplyPresentation): void {
  const editor = ctrl.panelState.runtimeDatapackEditor;
  if (!editor || !runtimeEditorWriteSourceReady(ctrl,presentation, editor)) return;
  const selectedInitId = ctrl.selectorPage.selectedInitId;
  if (!editor.packRecordId) {
    setRuntimeEditorError(editor, '请先选择要写入的编辑态数据包。');
    presentation.syncPanel();
    return;
  }
  if (!editor.modName || !editor.displayName) {
    setRuntimeEditorError(editor, '请先完成 Mod 元信息。');
    presentation.syncPanel();
    return;
  }
  if (!ctrl.commands.applyRuntimeWorldDraft) {
    setRuntimeEditorError(editor, '当前运行时不支持 Init / Area 热 CRUD。');
    presentation.syncPanel();
    return;
  }
  const initProblems = editor.inits.flatMap(init => runtimeEditorInitProblems(createUIContext(ctrl.game), editor, init));
  if (initProblems.length > 0) {
    setRuntimeEditorProblems(editor, initProblems);
    setRuntimeEditorError(editor, initProblems[0].message);
    presentation.syncPanel();
    return;
  }
  const setMetadata = ctrl.commands.setRuntimeModMetadata;
  if (!setMetadata) {
    setRuntimeEditorError(editor, '当前运行时不支持临时 Mod 命名空间。');
    presentation.syncPanel();
    return;
  }
  const metadata = setMetadata({
    modName: editor.modName,
    displayName: editor.displayName,
    version: editor.version,
    author: editor.author,
    description: editor.description,
    targetPackRecordId: editor.packRecordId,
  });
  if (!metadata.ok) {
    setRuntimeEditorError(editor, metadata.message);
    presentation.syncPanel();
    return;
  }
  const draft: RuntimeWorldDraft = {
    modName: editor.modName,
    targetPackRecordId: editor.packRecordId,
    inits: editor.inits,
    areas: editor.areas,
    areaMaps: editor.areaMaps,
  };
  const result = ctrl.commands.applyRuntimeWorldDraft(draft);
  if (!result.ok) {
    setRuntimeEditorError(editor, result.message);
    setRuntimeEditorProblems(editor, result.diagnostics.map(item => ({ code: item.code, path: item.path, message: item.message })));
    presentation.syncPanel();
    return;
  }
  markRuntimeEditorWorldApplied(editor);
  setRuntimeEditorError(editor, null);
  setRuntimeEditorProblems(editor, []);
  ctrl.selectorPage.restoreInitSelection(selectedInitId);
  presentation.syncPanel();
  ctrl.toast.show(result.message, 'success');
  ctrl.render();
  presentation.syncCreate();
}

export function applyRuntimeEditorDraft(
  ctrl: RuntimeEditorApplyPort, presentation:RuntimeEditorApplyPresentation,
  idNames?: readonly string[],
  failureView: RuntimeApplyFailureView = 'datapack',
): void {
  const editor = ctrl.panelState.runtimeDatapackEditor;
  if (!editor || !runtimeEditorWriteSourceReady(ctrl,presentation, editor)) return;
  if (!editor.packRecordId) {
    setRuntimeEditorError(editor, '请先选择要写入的编辑态数据包。');
    presentation.openPanel(failureView === 'spot' ? 'spot' : 'browser');
    return;
  }
  if (editor.selectedContentKind === 'inits' || editor.selectedContentKind === 'areas' || editor.selectedContentKind === 'areaMaps' || hasRuntimeWorldContent(editor)) {
    applyRuntimeWorldEditorDraft(ctrl,presentation);
    return;
  }
  if (editor.selectedContentKind === 'enhancements') {
    if (!ctrl.commands.applyRuntimeMod) {
      setRuntimeEditorError(editor, '当前运行时不支持 Enhancement 数据包 Apply。');
      presentation.openMod();
      return;
    }
    const draft = toRuntimeModDraft(editor);
    if (!draft) {
      setRuntimeEditorError(editor, '请先完成 Mod 元信息。');
      presentation.openMod();
      return;
    }
    const result = ctrl.commands.applyRuntimeMod(draft);
    if (!result.ok) {
      setRuntimeEditorError(editor, result.message);
      presentation.openMod();
      return;
    }
    markRuntimeEditorApplied(editor, true);
    setRuntimeEditorError(editor, null);
    setRuntimeEditorProblems(editor, []);
    ctrl.toast.show(result.message, 'success');
    ctrl.render();
    return;
  }
  const reopenAfterFailure = (): void => {
    if (failureView === 'spot') {
      presentation.openSpot();
      return;
    }
    presentation.openMod();
  };
  const targets = idNames
    ? editor.spots.filter(spot => idNames.includes(spot.idName))
    : runtimeEditorPendingSpots(editor);
  if (!editor.modName || !editor.displayName) {
    setRuntimeEditorError(editor, '请先完成 Mod 元信息。');
    reopenAfterFailure();
    return;
  }
  if (targets.length === 0) {
    setRuntimeEditorError(editor, '没有需要应用的草稿改动。');
    reopenAfterFailure();
    return;
  }

  const editorCommands = ctrl.commands.runtimeDefinitionEditor;
  const setMetadata = ctrl.commands.setRuntimeModMetadata;
  if (!editorCommands || !setMetadata) {
    setRuntimeEditorError(editor, '当前运行时不支持 Runtime Editor Command Facade。');
    reopenAfterFailure();
    return;
  }
  const metadata = setMetadata({
    modName: editor.modName,
    displayName: editor.displayName,
    version: editor.version,
    author: editor.author,
    description: editor.description,
    targetPackRecordId: editor.packRecordId,
  });
  if (!metadata.ok) {
    setRuntimeEditorError(editor, metadata.message);
    reopenAfterFailure();
    return;
  }

  const fail = (message: string, diagnostics: readonly RuntimeEditorProblem[]): void => {
    setRuntimeEditorError(editor, message);
    setRuntimeEditorProblems(editor, diagnostics);
    // 批次中途失败时，前面已成功提交的内容仍需一次明确内容刷新；
    // 批次事件本身被抑制，避免逐项刷新覆盖当前编辑器状态。
    if (appliedCount > 0) ctrl.refreshRuntimeSpotContent('runtime-editor-spot-partial-failure');
    reopenAfterFailure();
  };
  let appliedCount = 0;
  ctrl.beginContentRefreshBatch();
  try {
    for (const spot of targets) {
      const applied = findRuntimeEditorAppliedSpot(editor, spot.idName);
      const suspended = editor.suspendedSpotIds.includes(spot.idName);
      if (suspended) {
        if (!applied) continue;
        const suspendedResult = editorCommands.suspendSpot(spot.idName);
        if (!suspendedResult.ok) {
          fail(suspendedResult.message, suspendedResult.diagnostics);
          return;
        }
        appliedCount += 1;
        continue;
      }
      if (spot.unsupportedFunctionalityIds?.length) {
        fail(`Spot 含 Demo 编辑器无法 round-trip 的资源功能：${spot.unsupportedFunctionalityIds.join('、')}`, [{
          code: 'invalid-field',
          path: 'spot.affectors',
          message: '请先在 Datapack 中处理该资源功能，Runtime Editor 不会静默覆盖它。',
        }]);
        return;
      }
      if (spot.unsupportedPaymentOptionPaths?.length) {
        fail(`Spot 含 Runtime Editor 无法无损回写的支付方案：${spot.unsupportedPaymentOptionPaths.join('、')}`, [{
          code: 'invalid-field',
          path: 'spot.purchaseOptions',
          message: '当前支付金额不是常量或结构不受支持；请先在 Datapack 中处理，Runtime Editor 不会静默覆盖它。',
        }]);
        return;
      }
      // 字段集由策略表保证；此处只是 DOM 值到命令输入的静态类型边界。
      const { unsupportedFunctionalityIds: _unsupported, unsupportedPaymentOptionPaths: _unsupportedPayments, ...input } = spot;
      const result: RuntimeSpotMutationResult = applied
        ? editorCommands.replaceSpot(spot.idName, input)
        : editorCommands.createSpot(input);
      if (!result.ok) {
        fail(result.message, result.diagnostics);
        return;
      }
      appliedCount += 1;
    }
  } finally {
    ctrl.endContentRefreshBatch();
  }

  markRuntimeEditorApplied(editor, true);
  setRuntimeEditorError(editor, null);
  setRuntimeEditorProblems(editor, []);
  presentation.openSpot();
  ctrl.toast.show(`${appliedCount} 项已应用到运行时`, 'success');
  ctrl.refreshRuntimeSpotContent('runtime-editor-spot-apply');
  presentation.syncCreate();
}