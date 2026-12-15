import { isListField, isSingletonField, type DatapackListField } from './fragment-parser';
import { StoryEntryError, validateStoryEntryActivation } from '../validation/story-entry';
import type { DefinitionRecord } from './project-source';

// Candidate traversal, first match, display order and event dispatch are observable.
const orderPolicy: Record<DatapackListField, 'explicit' | 'key'> = {
  inits: 'explicit', areas: 'explicit', spots: 'explicit', maps: 'key', areaMaps: 'key',
  operationEvents: 'explicit', operationLocations: 'explicit', operationActions: 'explicit',
  studentOperationProfiles: 'key', operationStrategyProfiles: 'key', operationCardPools: 'key',
  enhancements: 'explicit', activeStories: 'explicit', passiveStories: 'explicit',
  stories: 'key', storyDirectories: 'explicit', items: 'explicit', dropTables: 'key',
  affectorPacks: 'key', triggerDefs: 'explicit', milestones: 'explicit',
  milestoneListeners: 'explicit', achievements: 'explicit', funcletDefs: 'key',
  characters: 'explicit', resourceDisplays: 'explicit', pics: 'key', charaProfiles: 'key',
  passivePools: 'explicit', characterVariants: 'explicit', cultivateCurves: 'key',
  colorGroups: 'explicit', colorEquipments: 'explicit', themeDesigns: 'explicit',
  favoriteItems: 'key', uniqueWeapons: 'key', traits: 'explicit', gears: 'explicit',
  gachaPools: 'explicit', shops: 'explicit', tags: 'explicit',
};

export function usesManifestOrder(table: string): boolean {
  return isListField(table) && orderPolicy[table] === 'explicit';
}

export function declarationKey(table: string, value: unknown): string | undefined {
  if (isSingletonField(table)) return table;
  if (!isListField(table) || !value || typeof value !== 'object') return undefined;
  const key = (value as Record<string, unknown>)[table === 'resourceDisplays' ? 'resourceId' : 'id'];
  return typeof key === 'string' && key.trim() ? key : undefined;
}

export function pointerToken(key: string): string {
  return key.replace(/~/g, '~0').replace(/\//g, '~1');
}

export function localIssue({ table, value, key }: DefinitionRecord) {
  if (key === undefined) {
    const field = table === 'resourceDisplays' ? 'resourceId' : 'id';
    return { code: 'key.required', field, message: field + ' 必须是非空字符串。' };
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
