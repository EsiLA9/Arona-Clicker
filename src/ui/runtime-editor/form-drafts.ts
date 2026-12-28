

import { AREA_CONTENT_POLICY, getContentPolicy, SPOT_CONTENT_POLICY, validateAuthoringInput, type ContentAuthoringPolicy } from '../../data-services/authoring/content-policy';
import { runtimeEditorInitProblems } from './view';
import { findRuntimeEditorAppliedSpot, getSelectedRuntimeEditorDefinition, getSelectedRuntimeEditorSpot, runtimeEditorAppliedDefinitions, runtimeEditorDefinitions, setRuntimeEditorDefinition, setRuntimeEditorError, setRuntimeEditorNotice, setRuntimeEditorProblems, setRuntimeEditorSpot, suggestedRuntimeDefaultAreaIdName, updateRuntimeEditorFields, type RuntimeEditorContentKind, type RuntimeEditorAreaDraft, type RuntimeEditorDefinitionDraft, type RuntimeEditorSpotDraft } from './state';

import { normalizeEntityNameValues, readRuntimeEditorFields, runtimeEditorInitialValues } from './form';

import { collectionPrototype, collectionPrototypes, readCollection } from './collection-prototypes';
import type { RuntimeEditorHost } from './host';

import { createUIContext } from '../runtime/context';

/** Validation and working draft calculation stay independent of the floating panel. */
type RuntimeEditorFormPort=Pick<RuntimeEditorHost,'panelState'|'packs'|'game'>;
export interface RuntimeEditorFormNavigation {openPanel(surface:RuntimeEditorHost['runtimeEditorSurface']):void;openDefinition(kind:RuntimeEditorContentKind):void;openSpot():void;syncEntries(scope:ParentNode):void;syncCreate():void;}
export function readRuntimeEditorModFields(ctrl: RuntimeEditorFormPort, scope: ParentNode): boolean {
  const editor = ctrl.panelState.runtimeDatapackEditor;
  if (!editor) return false;
  const value = (key: string): string | undefined => scope.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-runtime-editor-mod-field="${key}"]`)?.value;
  const rawModName = value('modName') ?? '';
  const modName = rawModName.toLowerCase();
  const displayName = value('displayName');
  const version = value('version');
  const author = value('author');
  const description = value('description');
  const selectedAreaId = value('selectedAreaId');
  updateRuntimeEditorFields(editor, {
    modName,
    displayName,
    version,
    author,
    description,
    selectedAreaId: selectedAreaId ?? undefined,
  });
  return modName !== rawModName;
}

function readRuntimeDefinitionExtensions(policy: ContentAuthoringPolicy, scope: ParentNode): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const extension of policy.extensions ?? []) {
    if (extension.editor === 'json-value') {
      const text = scope.querySelector<HTMLTextAreaElement>(`[data-runtime-editor-extension="${extension.inputKey}"]`)?.value.trim() ?? '';
      if (!text) { values[extension.inputKey] = undefined; continue; }
      try { values[extension.inputKey] = JSON.parse(text) as unknown; }
      catch { values[extension.inputKey] = text; }
      continue;
    }
    if (extension.editor === 'reference-list') {
      if (extension.inputKey === 'defaultAreas') {
        const rows = [...scope.querySelectorAll<HTMLElement>('[data-runtime-init-area-row]')];
        values[extension.inputKey] = rows.map(row => row.dataset.areaId ?? '').filter(Boolean);
        continue;
      }
      const text = scope.querySelector<HTMLTextAreaElement>(`[data-runtime-editor-extension="${extension.inputKey}"]`)?.value ?? '';
      values[extension.inputKey] = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
      continue;
    }
    if (extension.editor === 'area-topology') {
      values[extension.inputKey] = [...scope.querySelectorAll<HTMLElement>('[data-runtime-area-topology-row]')].map(row => ({
        areaId: row.dataset.areaId ?? '',
        type: row.dataset.topologyType === 'twoWay' ? 'twoWay' : 'oneWay',
      }));
      continue;
    }
    if (extension.editor === 'resource-amount-list') {
      const text = scope.querySelector<HTMLTextAreaElement>(`[data-runtime-editor-extension="${extension.inputKey}"]`)?.value ?? '';
      values[extension.inputKey] = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(line => {
        const [resourceId, amount] = line.includes('=') ? line.split(/=(.*)/s, 2) : [line, ''];
        return { resourceId: resourceId.trim(), amount: Number(amount?.trim()) };
      });
      continue;
    }
    if (extension.editor === 'attachment') {
      const kind = scope.querySelector<HTMLSelectElement>('[data-runtime-editor-attachment-kind]')?.value ?? 'area';
      const id = scope.querySelector<HTMLInputElement>('[data-runtime-editor-attachment-id]')?.value.trim() ?? '';
      values[extension.inputKey] = kind === 'spot' ? { kind, spotId: id } : kind === 'global' ? { kind } : { kind: 'area', areaId: id };
      continue;
    }
    const prototype = collectionPrototype(extension.editor ?? '');
    if (prototype) values[extension.inputKey] = readCollection(scope, prototype);
  }
  return values;
}

export function runtimeAuthoringContext(ctrl: RuntimeEditorFormPort) {
  const editor = ctrl.panelState.runtimeDatapackEditor;
  const host = ctrl.packs;
  const sourceRecord = editor?.packRecordId ? host.getPackRecord?.(editor.packRecordId) : null;
  return {
    resourceIds: new Set(ctrl.game.registry.resourceDefinitions.keys()),
    itemIds: new Set(ctrl.game.registry.items.keys()),
    gachaPoolIds: new Set(ctrl.game.registry.gachaPools.keys()),
    shopIds: new Set(ctrl.game.registry.shops.keys()),
    initIds: new Set(ctrl.game.registry.inits.keys()),
    areaIds: new Set(ctrl.game.registry.areas.keys()),
    sourceDatapack: sourceRecord?.datapack,
    sourceImages: sourceRecord?.images,
    sourceManifest: sourceRecord?.manifest,
  };
}

export function stashRuntimeDefinitionForm(ctrl: RuntimeEditorFormPort, scope: ParentNode): void {
  const editor = ctrl.panelState.runtimeDatapackEditor;
  if (!editor || editor.selectedContentKind === 'spots') return;
  const policy = getContentPolicy(editor.selectedContentKind);
  if (!policy) return;
  const definition = getSelectedRuntimeEditorDefinition(editor);
  const values: Record<string, unknown> = {
    ...runtimeEditorInitialValues(createUIContext(ctrl.game), policy),
    ...(definition ?? {}),
    ...(editor.formDraft ?? {}),
  };
  Object.assign(values, readRuntimeEditorFields(policy, scope), readRuntimeDefinitionExtensions(policy, scope));
  for (const field of policy.fields) {
    if (field.required !== false || typeof values[field.key] !== 'string') continue;
    if (String(values[field.key]).trim() === '') delete values[field.key];
  }
  const defaultAreaField = scope.querySelector<HTMLInputElement>('[data-runtime-editor-default-area-id-name]');
  if (defaultAreaField) {
    values.__defaultAreaIdName = defaultAreaField.value.trim();
    values.__defaultAreaTouched = editor.formDraft?.__defaultAreaTouched === true;
  }
  editor.formDraft = values;
}

export function saveRuntimeDefinitionDraft(ctrl: RuntimeEditorFormPort, scope: ParentNode, navigation:RuntimeEditorFormNavigation, reopenEditor = true): boolean {
  const editor = ctrl.panelState.runtimeDatapackEditor;
  if (!editor || editor.selectedContentKind === 'spots') return false;
  if (!editor.packRecordId) {
    setRuntimeEditorError(editor, '请先选择要写入的编辑态数据包。');
    if (reopenEditor) navigation.openPanel('browser');
    return false;
  }
  const kind = editor.selectedContentKind;
  const policy = getContentPolicy(kind);
  if (!policy) return false;
  const previousId = editor.selectedDefinitionId;
  stashRuntimeDefinitionForm(ctrl, scope);
  const rawValues: Record<string, unknown> = { ...(editor.formDraft ?? {}) };
  const values: Record<string, unknown> = { ...rawValues };
  delete values.__defaultAreaIdName;
  delete values.__defaultAreaTouched;
  const normalizedIds = normalizeEntityNameValues(policy, values);
  setRuntimeEditorNotice(editor, normalizedIds.length > 0 ? `ID 含大写字母，已自动转为小写：${normalizedIds.join('、')}` : null);
  let bootstrapArea: RuntimeEditorAreaDraft | null = null;
  if (kind === 'inits' && !previousId) {
    if (!editor.modName || !editor.displayName) {
      setRuntimeEditorError(editor, '请先完成 Mod 信息，再创建 Init。');
      if (reopenEditor) navigation.openDefinition(kind);
      return false;
    }
    const defaultAreaIdName = String(rawValues.__defaultAreaIdName ?? suggestedRuntimeDefaultAreaIdName(String(values.idName ?? ''))).trim().toLowerCase();
    if (!defaultAreaIdName) {
      setRuntimeEditorError(editor, '请填写 defaultArea ID 名。');
      if (reopenEditor) navigation.openDefinition(kind);
      return false;
    }
    const initId = `${editor.modName}:init:${String(values.idName ?? '')}`;
    const areaInput: RuntimeEditorAreaDraft = {
      idName: defaultAreaIdName,
      initId,
      name: '默认区域',
      description: '',
      defaultSpots: [],
      topology: [],
    };
    normalizeEntityNameValues(AREA_CONTENT_POLICY, areaInput as unknown as Record<string, unknown>);
    const areaId = `${editor.modName}:area:${areaInput.idName}`;
    const duplicateArea = runtimeEditorDefinitions(editor, 'areas').some(area => area.idName === areaInput.idName)
      || runtimeEditorAppliedDefinitions(editor, 'areas').some(area => area.idName === areaInput.idName);
    if (duplicateArea) {
      setRuntimeEditorError(editor, `当前 Draft 已存在 Area ID：${areaInput.idName}`);
      if (reopenEditor) navigation.openDefinition(kind);
      return false;
    }
    const areaProblem = validateAuthoringInput(AREA_CONTENT_POLICY, areaInput, runtimeAuthoringContext(ctrl));
    if (areaProblem) {
      setRuntimeEditorProblems(editor, [{ code: areaProblem.code, path: areaProblem.path, message: areaProblem.message }]);
      setRuntimeEditorError(editor, areaProblem.message);
      if (reopenEditor) navigation.openDefinition(kind);
      return false;
    }
    values.defaultAreas = [areaId];
    bootstrapArea = areaInput;
  }
  const policyProblem = validateAuthoringInput(policy, values, runtimeAuthoringContext(ctrl));
  const initValidationValues = bootstrapArea ? { ...values, defaultAreas: [] } : values;
  const initProblems = kind === 'inits' ? runtimeEditorInitProblems(createUIContext(ctrl.game), editor, initValidationValues) : [];
  const problem = policyProblem ?? initProblems[0];
  if (problem) {
    setRuntimeEditorProblems(editor, policyProblem ? [policyProblem, ...initProblems] : initProblems);
    setRuntimeEditorError(editor, problem.message);
    if (reopenEditor) navigation.openDefinition(kind);
    return false;
  }
  const idName = String(values.idName ?? '');
  if (previousId && previousId !== idName) {
    setRuntimeEditorError(editor, '已打开的内容不能直接修改 ID；如需更换 ID，请删除后新建。');
    setRuntimeEditorProblems(editor, []);
    if (reopenEditor) navigation.openDefinition(kind);
    return false;
  }
  const duplicate = runtimeEditorDefinitions(editor, kind).some(definition => definition.idName === idName && definition.idName !== previousId);
  if (duplicate) {
    setRuntimeEditorError(editor, `当前 Draft 已存在 ${policy.label} ID：${idName}`);
    setRuntimeEditorProblems(editor, []);
    if (reopenEditor) navigation.openDefinition(kind);
    return false;
  }
  if (bootstrapArea) {
    setRuntimeEditorDefinition(editor, 'areas', bootstrapArea);
    setRuntimeEditorDefinition(editor, kind, values as unknown as RuntimeEditorDefinitionDraft);
  } else {
    setRuntimeEditorDefinition(editor, kind, values as unknown as RuntimeEditorDefinitionDraft);
  }
  setRuntimeEditorProblems(editor, []);
  setRuntimeEditorError(editor, null);
  if (reopenEditor) {
    navigation.openDefinition(kind);
    navigation.syncEntries(scope);
  }
  return true;
}

export function saveRuntimeSpotDraft(ctrl: RuntimeEditorFormPort, scope: ParentNode, navigation:RuntimeEditorFormNavigation, reopenEditor = true): boolean {
  const editor = ctrl.panelState.runtimeDatapackEditor;
  if (!editor) return false;
  if (!editor.packRecordId) {
    setRuntimeEditorError(editor, '请先选择要写入的编辑态数据包。');
    if (reopenEditor) navigation.openPanel('browser');
    return false;
  }
  const previousId = editor.selectedSpotId;
  const previous = previousId ? editor.spots.find(spot => spot.idName === previousId) : undefined;
  // 页隔离渲染：先并入当前页，再与暂存汇总成一次提交。
  stashSpotForm(ctrl, scope);
  const values: Record<string, unknown> = { ...(editor.formDraft ?? {}) };
  const normalizedIds = normalizeEntityNameValues(SPOT_CONTENT_POLICY, values);
  setRuntimeEditorNotice(editor, normalizedIds.length > 0 ? `ID 含大写字母，已自动转为小写：${normalizedIds.join('、')}` : null);
  // unsupported* 是编辑器内部的来源诊断，不属于 Spot 输入字段；
  // 直接 Apply 也要先保存当前表单，但不能因此把诊断字段误判为未授权字段。
  const { unsupportedFunctionalityIds: _unsupported, unsupportedPaymentOptionPaths: _unsupportedPayments, ...authoringValues } = values;
  const problem = validateAuthoringInput(SPOT_CONTENT_POLICY, authoringValues, {
    resourceIds: new Set(ctrl.game.registry.resourceDefinitions.keys()),
    itemIds: new Set(ctrl.game.registry.items.keys()),
    gachaPoolIds: new Set(ctrl.game.registry.gachaPools.keys()),
    shopIds: new Set(ctrl.game.registry.shops.keys()),
  });
  if (problem) {
    setRuntimeEditorProblems(editor, [problem]);
    setRuntimeEditorError(editor, problem.message);
    navigation.openSpot();
    return false;
  }
  const idName = String(values.idName);
  const applied = findRuntimeEditorAppliedSpot(editor, idName);
  const duplicate = editor.spots.some(spot => spot.idName === idName && spot.idName !== previousId);
  if (applied && idName !== previousId) {
    setRuntimeEditorProblems(editor, []);
    setRuntimeEditorError(editor, '已应用 Spot 的 ID 不能修改；如需更换 ID，请删除后新建。');
    navigation.openSpot();
    return false;
  }
  if (duplicate) {
    setRuntimeEditorProblems(editor, []);
    setRuntimeEditorError(editor, `当前 Draft 已存在 Spot ID：${idName}`);
    navigation.openSpot();
    return false;
  }
  setRuntimeEditorSpot(editor, {
    ...values,
    ...(previous?.unsupportedFunctionalityIds ? { unsupportedFunctionalityIds: previous.unsupportedFunctionalityIds } : {}),
    ...(previous?.unsupportedPaymentOptionPaths ? { unsupportedPaymentOptionPaths: previous.unsupportedPaymentOptionPaths } : {}),
  } as unknown as RuntimeEditorSpotDraft);
  setRuntimeEditorProblems(editor, []);
  setRuntimeEditorError(editor, null);
  if (reopenEditor) {
    navigation.openSpot();
    navigation.syncEntries(scope);
  }
  navigation.syncCreate();
  return true;
}

export function stashSpotForm(ctrl: RuntimeEditorFormPort, scope: ParentNode): void {
  const editor = ctrl.panelState.runtimeDatapackEditor;
  if (!editor) return;
  const spot = getSelectedRuntimeEditorSpot(editor);
  // 基准值（初值 + Draft + 既有暂存）必须始终在场：当前页 DOM 只提供本页覆盖项。
  const values: Record<string, unknown> = {
    ...runtimeEditorInitialValues(createUIContext(ctrl.game), SPOT_CONTENT_POLICY, { preferredRefValue: editor.selectedAreaId }),
    ...(spot ?? {}),
    ...(editor.formDraft ?? {}),
  };
  Object.assign(values, readRuntimeEditorFields(SPOT_CONTENT_POLICY, scope));
  for (const prototype of collectionPrototypes()) {
    if (scope.querySelector(`[data-runtime-collection="${prototype.id}"]`)) {
      values[prototype.field] = readCollection(scope, prototype);
    }
  }
  editor.formDraft = values;
}