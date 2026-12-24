import { findClickYieldIssue } from '../contracts/click-yield';
import { isResourceWalletScope } from '../contracts/common';
import explicitOrder from './explicit-order.json';
import { DATAPACK_LIST_FIELDS, isListField, isSingletonField, type DatapackListField } from './fragment-parser';
import { StoryEntryError, validateStoryEntryActivation } from '../validation/story-entry';
import type { DefinitionRecord } from './project-contract';

// Candidate traversal, first match, display order and event dispatch are observable.
const orderPolicy: Record<DatapackListField, boolean> = explicitOrder;

export function usesManifestOrder(table: string): boolean {
  return isListField(table) && orderPolicy[table];
}

export function declarationKey(table: string, value: unknown): string | undefined {
  if (isSingletonField(table)) return table;
  if (!isListField(table) || !value || typeof value !== 'object') return undefined;
  const key = (value as Record<string, unknown>)[table === 'resourceDefinitions' ? 'resourceId' : 'id'];
  return typeof key === 'string' && key.trim() ? key : undefined;
}

export function pointerToken(key: string): string {
  return key.replace(/~/g, '~0').replace(/\//g, '~1');
}

export function localIssue({ table, value, key }: Pick<DefinitionRecord, 'table' | 'value' | 'key'>) {
  if (key === undefined) {
    const field = table === 'resourceDefinitions' ? 'resourceId' : 'id';
    return { code: 'key.required', field, message: field + ' 必须是非空字符串。' };
  }
  if (table === 'resourceDefinitions') {
    const row = value as Record<string, unknown>;
    if (Object.prototype.hasOwnProperty.call(row, 'wallet') && !isResourceWalletScope(row.wallet)) {
      return { code: 'resource.wallet', field: 'wallet', message: '资源钱包只允许 Global 或 InitRun。' };
    }
  }
  if (table === 'spots' || table === 'enhancements') {
    const field = table === 'spots' ? 'functionalities' : 'addsFunctionalities';
    const row = value as Record<string, unknown>;
    const issue = findClickYieldIssue(row[field], table === 'spots' ? 'spot' : 'enhancement');
    if (issue) return { code: 'spot.click', field: `${field}.${issue.index}.${issue.field}`, message: issue.message };
  }
  if (table !== 'activeStories' && table !== 'passiveStories') return;
  try {
    validateStoryEntryActivation(value, table === 'activeStories' ? 'active' : 'passive');
  } catch (error) {
    if (!(error instanceof StoryEntryError)) throw error;
    return { code: error.code, field: error.field, message: error.message };
  }
  const id = (value as Record<string, unknown>).storyId;
  if (typeof id !== 'string' || !id.trim()) {
    return { code: 'entry.storyId', field: 'storyId', message: 'storyId 必须是非空字符串。' };
  }
}

export function declarationOrder(datapack: object) {
  const order: Record<string, string[]> = {};
  for (const table of DATAPACK_LIST_FIELDS) {
    const rows: unknown = Reflect.get(datapack, table);
    if (!Array.isArray(rows) || !rows.length || !usesManifestOrder(table)) continue;
    order[table] = rows.map(row => {
      const key = declarationKey(table, row);
      if (!key) throw new Error(table + ' 声明缺少稳定键。');
      return key;
    });
  }
  return order;
}
