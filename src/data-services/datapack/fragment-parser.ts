import {normalizeAreaMap} from '../contracts/map-node-art-migration';
import { retiredGameplayField } from '../validation/retired-gameplay';
import type { Datapack } from '../contracts/datapack';
import { validateStoryEntryActivation } from '../validation/story-entry';
import type { AffectionConfigDef } from '../contracts/affection-config';
import type { CharacterData } from '../contracts/character-data';
import type { DropTableDef } from '../contracts/drop-table';
import type { ItemDef } from '../contracts/item';
import type { EnhancementDef } from '../contracts/enhancement';
import type { PassivePoolDef } from '../contracts/passive-pool';
import type { StoryDef } from '../contracts/story';
import type { ActiveStoryEntry, PassiveStoryEntry } from '../contracts/story-entry';
import type {
  ExtraValue, FuncletDef,
  TriggerDef,
} from '../../engine/types';
import type { CharaProfileDef } from '../contracts/chara-profile';
import type { ResourceDefinition, TagDef } from '../contracts/common';
import type { AreaDef, InitDef, SpotDef } from '../contracts/world';
import type { PicDef } from '../contracts/pic';
import type { CharacterVariantDef } from '../contracts/character-variant';
import type { CultivateCurveDef } from '../contracts/cultivate-curve';
import type { FavoriteItemDef, GearConfigDef, GearDef, TraitDef, UniqueWeaponDef } from '../contracts/character-progression-def';
import type { CharacterPersistConfig } from '../contracts/character-persist';
import type { ColorEquipmentDef, ColorGroupDef, ThemeDesignDef } from '../contracts/color';
import type { GachaPoolDef } from '../contracts/gacha-pool';
import type { ShopDef } from '../contracts/shop';
import type { AchievementDef, MilestoneListenerDef } from '../contracts/datapack';

export const DATAPACK_LIST_FIELDS = [
  'inits', 'areas', 'spots', 'maps', 'areaMaps',
  'enhancements', 'activeStories', 'passiveStories', 'stories', 'storyDirectories',
  'items', 'dropTables', 'triggerDefs', 'milestones', 'milestoneListeners', 'achievements', 'funcletDefs', 'characters',
  'resourceDefinitions', 'pics', 'charaProfiles', 'passivePools',
  'npcs', 'characterVariants', 'cultivateCurves', 'colorGroups', 'colorEquipments', 'themeDesigns', 'themes', 'views',
  'favoriteItems', 'uniqueWeapons', 'traits', 'gears',
  'gachaPools', 'shops', 'tags',
] as const;
export type DatapackListField = (typeof DATAPACK_LIST_FIELDS)[number];

export const DATAPACK_SINGLETON_FIELDS = ['gearConfig', 'characterPersistConfig', 'affectionConfig'] as const;
export type DatapackSingletonField = (typeof DATAPACK_SINGLETON_FIELDS)[number];

export class FragmentParseError extends Error {
  readonly path: string;
  constructor(message: string, path: string) {
    super('[' + path + '] ' + message);
    this.name = 'FragmentParseError';
    this.path = path;
  }
}

export interface DatapackFragment {
  name?: string;
  version?: string;
  extras?: Record<string, ExtraValue>;
  lists: Partial<Record<DatapackListField, unknown[]>>;
  singletons: Partial<Pick<Datapack, DatapackSingletonField>>;
}

export function isListField(key: string): key is DatapackListField {
  return (DATAPACK_LIST_FIELDS as readonly string[]).includes(key);
}

export function isSingletonField(key: string): key is DatapackSingletonField {
  return (DATAPACK_SINGLETON_FIELDS as readonly string[]).includes(key);
}

export function parseFragment(path: string, content: string): DatapackFragment {
  let raw: unknown;
  try { raw = JSON.parse(content); }
  catch (error) { throw new FragmentParseError('JSON 解析失败：' + (error instanceof Error ? error.message : String(error)), path); }
  return parseFragmentValue(path, raw);
}

/** Reads the decoded object without changing the source declarations. */
export function parseFragmentValue(path: string, raw: unknown): DatapackFragment {
  if (Array.isArray(raw)) {
    throw new FragmentParseError('顶层是数组，无法推断所属字段。请改写为对象分片，例如 {"spots": [...]}，或完整 Datapack 对象。', path);
  }
  if (raw === null || typeof raw !== 'object') throw new FragmentParseError('顶层既非对象也非数组，无法构造成 Datapack。', path);
  const retired = retiredGameplayField(raw);
  if(retired) throw new FragmentParseError('已退役的 Gameplay B 声明：'+retired+'；请使用 maps.fieldTrip。',path);
  const fragment: DatapackFragment = { lists: {}, singletons: {} };
  let recognized = false;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (key === 'affectorPacks') throw new FragmentParseError('独立规则表已退役；请把规则写入使用它的实体。', path);
    if (key === 'name') {
      if (typeof value === 'string') fragment.name = value;
      recognized = true;
    } else if (key === 'version') {
      if (typeof value === 'string') fragment.version = value;
      recognized = true;
    } else if (key === 'extras') {
      if (value !== null && typeof value === 'object' && !Array.isArray(value)) fragment.extras = value as Record<string, ExtraValue>;
      recognized = true;
    } else if (isListField(key)) {
      if (!Array.isArray(value)) throw new FragmentParseError('字段 "' + key + '" 应为数组，实际为 ' + typeof value + '。', path);
      if (key === 'items' || key === 'enhancements' || key === 'colorEquipments') {
        for (const [index, row] of value.entries()) {
          if (row && typeof row === 'object' && ('affectorPackIds' in row || (key === 'colorEquipments' && Array.isArray(row.whileEquipped) && row.whileEquipped.some((x: unknown) => x && typeof x === 'object' && 'grantKey' in x)))) {
            throw new FragmentParseError(key+'['+index+'] 仍在使用旧规则引用；请将规则组直接写在主体内。',path);
          }
        }
      }
      if (key === 'activeStories' || key === 'passiveStories') {
        for (const [index, row] of value.entries()) {
          try { validateStoryEntryActivation(row, key === 'activeStories' ? 'active' : 'passive'); }
          catch (error) {
            throw new FragmentParseError(`${key}[${index}] 不符合当前 Entry 格式：${error instanceof Error ? error.message : String(error)}`, path);
          }
        }
      }
      fragment.lists[key] = key==='areaMaps'?value.map(normalizeAreaMap):value;
      recognized = true;
    } else if (isSingletonField(key)) {
      if (value === null || typeof value !== 'object' || Array.isArray(value)) {
        throw new FragmentParseError('字段 "' + key + '" 应为对象，实际为 ' + (value === null ? 'null' : typeof value) + '。', path);
      }
      (fragment.singletons as Record<string, unknown>)[key] = value;
      recognized = true;
    }
  }
  if (!recognized) throw new FragmentParseError('未包含任何 Datapack 字段。可用列表字段：' + DATAPACK_LIST_FIELDS.join(' / ') + '；另有单例字段：' + DATAPACK_SINGLETON_FIELDS.join(' / ') + '；以及 name / version / extras。', path);
  return fragment;
}

export function mergeFragments(fragments: readonly DatapackFragment[]): Datapack {
  const lists: Partial<Record<DatapackListField, unknown[]>> = {};
  let extras: Record<string, ExtraValue> | undefined;
  let name: string | undefined;
  let version: string | undefined;
  const singletons: Partial<Pick<Datapack, DatapackSingletonField>> = {};
  for (const frag of fragments) {
    if (frag.name !== undefined && name === undefined) name = frag.name;
    if (frag.version !== undefined && version === undefined) version = frag.version;
    if (frag.extras) extras = { ...(extras ?? {}), ...frag.extras };
    for (const field of DATAPACK_SINGLETON_FIELDS) {
      const value = frag.singletons[field];
      if (value !== undefined) (singletons as Record<string, unknown>)[field] = value;
    }
    for (const field of DATAPACK_LIST_FIELDS) {
      const items = frag.lists[field];
      if (items !== undefined) (lists[field] ??= []).push(...items);
    }
  }
  const datapack: Datapack = {
    name: name ?? 'unnamed-mod', version: version ?? '0.0.0',
    inits: (lists.inits as InitDef[] | undefined) ?? [],
    areas: (lists.areas as AreaDef[] | undefined) ?? [],
    spots: (lists.spots as SpotDef[] | undefined) ?? [],
    enhancements: (lists.enhancements as EnhancementDef[] | undefined) ?? [],
    activeStories: (lists.activeStories as ActiveStoryEntry[] | undefined) ?? [],
    passiveStories: (lists.passiveStories as PassiveStoryEntry[] | undefined) ?? [],
    stories: (lists.stories as StoryDef[] | undefined) ?? [],
    items: (lists.items as ItemDef[] | undefined) ?? [],
    funcletDefs: (lists.funcletDefs as FuncletDef[] | undefined) ?? [],
    characters: (lists.characters as CharacterData[] | undefined) ?? [],
  };
  if (lists.dropTables) datapack.dropTables = lists.dropTables as DropTableDef[];
  if (lists.maps) datapack.maps = lists.maps as Datapack['maps'];
  if (lists.areaMaps) datapack.areaMaps = lists.areaMaps as Datapack['areaMaps'];
  if (lists.triggerDefs) datapack.triggerDefs = lists.triggerDefs as TriggerDef[];
  if (lists.milestones) datapack.milestones = lists.milestones as Datapack['milestones'];
  if (lists.milestoneListeners) datapack.milestoneListeners = lists.milestoneListeners as MilestoneListenerDef[];
  if (lists.achievements) datapack.achievements = lists.achievements as AchievementDef[];
  if (lists.resourceDefinitions) datapack.resourceDefinitions = lists.resourceDefinitions as ResourceDefinition[];
  if (lists.pics) datapack.pics = lists.pics as PicDef[];
  if (lists.charaProfiles) datapack.charaProfiles = lists.charaProfiles as CharaProfileDef[];
  if (lists.passivePools) datapack.passivePools = lists.passivePools as PassivePoolDef[];
  if (lists.storyDirectories) datapack.storyDirectories = lists.storyDirectories as Datapack['storyDirectories'];
  if (lists.npcs) datapack.npcs = lists.npcs as Datapack['npcs'];
  if (lists.characterVariants) datapack.characterVariants = lists.characterVariants as CharacterVariantDef[];
  if (lists.cultivateCurves) datapack.cultivateCurves = lists.cultivateCurves as CultivateCurveDef[];
  if (lists.favoriteItems) datapack.favoriteItems = lists.favoriteItems as FavoriteItemDef[];
  if (lists.uniqueWeapons) datapack.uniqueWeapons = lists.uniqueWeapons as UniqueWeaponDef[];
  if (lists.traits) datapack.traits = lists.traits as TraitDef[];
  if (lists.gears) datapack.gears = lists.gears as GearDef[];
  if (lists.colorGroups) datapack.colorGroups = lists.colorGroups as ColorGroupDef[];
  if (lists.colorEquipments) datapack.colorEquipments = lists.colorEquipments as ColorEquipmentDef[];
  if (lists.themes) datapack.themes = lists.themes as Datapack['themes'];
  if (lists.views) datapack.views = lists.views as Datapack['views'];
  if (lists.themeDesigns) datapack.themeDesigns = lists.themeDesigns as ThemeDesignDef[];
  if (lists.gachaPools) datapack.gachaPools = lists.gachaPools as GachaPoolDef[];
  if (lists.shops) datapack.shops = lists.shops as ShopDef[];
  if (lists.tags) datapack.tags = lists.tags as TagDef[];
  if (singletons.gearConfig !== undefined) datapack.gearConfig = singletons.gearConfig as GearConfigDef;
  if (singletons.characterPersistConfig !== undefined) datapack.characterPersistConfig = singletons.characterPersistConfig as CharacterPersistConfig;
  if (singletons.affectionConfig !== undefined) datapack.affectionConfig = singletons.affectionConfig as AffectionConfigDef;
  if (extras) datapack.extras = extras;
  return datapack;
}
