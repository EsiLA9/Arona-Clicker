import {
  isNumericAuthoringKind,
  type ContentAuthoringPolicy,
  type WritableFieldDef,
} from '../../data-services/authoring/content-policy';
import type { UIContext } from '../runtime/context';
import type { RuntimeEditorProblemLocation } from './state';
import { runtimeEditorReferenceOptions, type RuntimeEditorReferenceOption } from './reference-options';

export function runtimeEditorInitialValues(
  ctx: UIContext,
  policy: ContentAuthoringPolicy,
  options: { readonly preferredRefValue?: string | null; readonly preferredRefOnly?: boolean } = {},
): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const field of policy.fields) {
    if (field.initialValue !== undefined) {
      values[field.key] = field.initialValue;
      continue;
    }
    switch (field.kind) {
      case 'entityName':
        values[field.key] = '';
        break;
      case 'string':
      case 'nonEmptyString':
        // 可选字符串以 undefined 表达「未设置」，避免空串在差异面板产生噪音。
        values[field.key] = field.required === false ? undefined : '';
        break;
      case 'boolean':
        values[field.key] = field.required === false ? undefined : false;
        break;
      case 'ref': {
        const candidates = refOptions(ctx, field);
        const preferred = options.preferredRefValue && candidates.some(option => option.value === options.preferredRefValue)
          ? options.preferredRefValue
          : options.preferredRefOnly ? '' : candidates[0]?.value ?? '';
        values[field.key] = preferred;
        break;
      }
      default:
        // 可选数值以空输入表达「未设置」，编码时整键省略。
        values[field.key] = field.required === false ? '' : 0;
    }
  }
  for (const extension of policy.extensions ?? []) {
    if (extension.initialValue !== undefined) values[extension.inputKey] = structuredClone(extension.initialValue);
  }
  return values;
}


export function readRuntimeEditorFields(
  policy: ContentAuthoringPolicy,
  scope: ParentNode,
): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const field of policy.fields) {
    const element = scope.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-runtime-editor-field="${field.key}"]`);
    // 锁定字段（如已应用条目的 ID）也要回读：DOM 已禁止修改，值不会偏离原值。
    if (!element) continue;
    const raw = element.value;
    values[field.key] = field.kind === 'boolean'
      ? (element as HTMLInputElement).checked === true
      : isNumericAuthoringKind(field.kind) && raw.trim() !== '' ? Number(raw) : raw;
  }
  return values;
}


export interface RuntimeEditorProblemInput {
  readonly path?: string;
  readonly message: string;
  readonly sectionId?: RuntimeEditorProblemLocation['sectionId'];
  readonly collectionId?: RuntimeEditorProblemLocation['collectionId'];
  readonly itemIndex?: RuntimeEditorProblemLocation['itemIndex'];
  readonly childCollectionId?: RuntimeEditorProblemLocation['childCollectionId'];
  readonly childIndex?: RuntimeEditorProblemLocation['childIndex'];
}


function refOptions(ctx: UIContext, field: WritableFieldDef): RuntimeEditorReferenceOption[] {
  if (field.key === 'startStoryId') {
    const activeStories = [...(ctx.game.registry.activeStories?.values() ?? [])];
    if (activeStories.length > 0) {
      return activeStories.map(entry => ({
        value: entry.id,
        label: `主动入口 · ${entry.openingTitle || ctx.game.registry.stories.get(entry.storyId)?.name || entry.id}`,
      }));
    }
  }
  if (field.refType === 'area' || field.refType === 'init' || field.refType === 'story') {
    return runtimeEditorReferenceOptions(ctx, field.refType);
  }
  return [];
}
