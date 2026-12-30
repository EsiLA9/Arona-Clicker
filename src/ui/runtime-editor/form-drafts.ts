

import { getContentPolicy, SPOT_CONTENT_POLICY, type ContentAuthoringPolicy } from '../../data-services/authoring/content-policy';
import { getSelectedRuntimeEditorDefinition, getSelectedRuntimeEditorSpot, updateRuntimeEditorFields } from './state';

import { readRuntimeEditorFields, runtimeEditorInitialValues } from './form';

import { collectionPrototype, collectionPrototypes, readCollection } from './collection-prototypes';
import type { RuntimeEditorHost } from './host';

import { createUIContext } from '../runtime/context';

/** Validation and working draft calculation stay independent of the floating panel. */
type RuntimeEditorFormPort=Pick<RuntimeEditorHost,'panelState'|'game'>;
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