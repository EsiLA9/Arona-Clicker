import type { Datapack } from '../contracts/datapack';
import type { AreaDef, SpotDef } from '../contracts/world';
import { GachaMode } from '../contracts/gacha-pool';
import { stripLegacyStoryReplies } from '../authoring/story-definition-projection';
import { parseTagRef, tagRef } from '../../engine/core/tag';
import { parsePicId } from '../contracts/pic';
import { extra } from '../../engine/def-factory/extra';
import { expandFlatKeys, mergeExtra } from '../../engine/extra/extra-merge';
import { RegistryError } from '../validation/registry-error';
import type { RegistryTables } from './registry-tables';

const PERSIST_SCOPES: ReadonlySet<string> = new Set(['global', 'init']);

export interface TableStep {
  readonly table: string;
  merge(dp: Datapack): void;
  clear(): void;
}

/** World indexes share their mutation implementation with the registry's explicit mutation paths. */
interface WorldIndexMutations {
  addAreaToIndex(area: AreaDef): void;
  removeAreaFromIndex(area: AreaDef): number;
  addSpotToIndexes(spot: SpotDef, ownerModName: string): void;
  removeSpotFromIndexes(spot: SpotDef, ownerModName: string): number;
  rebuildSpotTagIndex(): void;
}

/** Ordered per-table merge and reset operations, using only the supplied installation. */
export function createRegistryTableSteps(data: RegistryTables, indexes: WorldIndexMutations): readonly TableStep[] {
  return [
      {
        table: 'inits',
        merge: dp => {
          for (const init of dp.inits) {
            data._inits.set(init.id, init);
            data._initSourceModNames.set(init.id, data.currentPackModName);
          }
        },
        clear: () => { data._inits.clear(); data._initSourceModNames.clear(); },
      },
      {
        table: 'areas',
        merge: dp => {
          for (const area of dp.areas) {
            const previous = data._areas.get(area.id);
            if (previous?.initId !== area.initId) {
              if (previous) indexes.removeAreaFromIndex(previous);
              indexes.addAreaToIndex(area);
            }
            data._areas.set(area.id, area);
            data._areaSourceModNames.set(area.id, data.currentPackModName);
          }
        },
        clear: () => { data._areas.clear(); data._areaSourceModNames.clear(); data._areasByInit.clear(); },
      },
      {
        table: 'spots',
        merge: dp => {
          for (const spot of dp.spots) {
            const previous = data._spots.get(spot.id);
            if (previous) {
              indexes.removeSpotFromIndexes(previous, data._spotSourceModNames.get(spot.id) ?? data.currentPackModName);
            }
            data._suspendedSpots.delete(spot.id);
            data._spots.set(spot.id, spot);
            data._spotSourceModNames.set(spot.id, data.currentPackModName);
            data._spotTagModNames.set(spot.id, data.currentPackModName);
            // 层级标签索引：把每个声明标签的所有前缀都登记（父含子）
            indexes.addSpotToIndexes(spot, data.currentPackModName);
          }
        },
        clear: () => {
          data._spots.clear();
          data._suspendedSpots.clear();
          data._spotSourceModNames.clear();
          data._spotsByArea.clear();
          data._spotsByTag.clear();
          data._spotTagModNames.clear();
          data._spotMutationRevision = 0;
        },
      },
      {
        table: 'enhancements',
        merge: dp => { for (const enh of dp.enhancements) data._enhancements.set(enh.id, enh); },
        clear: () => data._enhancements.clear(),
      },
      {
        table: 'stories',
        merge: dp => { for (const story of dp.stories) { const candidate = structuredClone(story); data._stories.set(story.id, stripLegacyStoryReplies(candidate) ? candidate : story); } },
        clear: () => data._stories.clear(),
      },
      {
        table: 'storyDirectories',
        merge: dp => {
          for (const definition of dp.storyDirectories ?? []) data._storyDirectories.set(definition.id, { definition, modName: data.currentPackModName });
          for (const row of dp.stories) data._storyDirectoryContentMods.set(row.id, data.currentPackModName);
          for (const row of [...dp.activeStories, ...dp.passiveStories]) data._storyDirectoryEntryMods.set(row.id, data.currentPackModName);
          for (const character of dp.characters ?? []) if (!data._storyDirectoryCharacterMods.has(character.id)) data._storyDirectoryCharacterMods.set(character.id, data.currentPackModName);
        },
        clear: () => {
          data._storyDirectories.clear();
          data._storyDirectoryContentMods.clear();
          data._storyDirectoryEntryMods.clear();
          data._storyDirectoryCharacterMods.clear();
        },
      },
      {
        table: 'activeStories',
        merge: dp => { for (const entry of dp.activeStories) data._activeStories.set(entry.id, entry); },
        clear: () => data._activeStories.clear(),
      },
      {
        table: 'passiveStories',
        merge: dp => { for (const entry of dp.passiveStories) data._passiveStories.set(entry.id, entry); },
        clear: () => data._passiveStories.clear(),
      },
      {
        table: 'passivePools',
        merge: dp => { for (const pool of dp.passivePools ?? []) data._passivePools.set(pool.id, pool); },
        clear: () => data._passivePools.clear(),
      },
      {
        table: 'items',
        merge: dp => { for (const item of dp.items) data._items.set(item.id, item); },
        clear: () => data._items.clear(),
      },
      {
        table: 'dropTables',
        merge: dp => {
          if (dp.dropTables) for (const table of dp.dropTables) data._dropTables.set(table.id, table);
        },
        clear: () => data._dropTables.clear(),
      },
      {
        table: 'milestones',
        merge: dp => { for (const milestone of dp.milestones ?? []) data._milestones.set(milestone.id, milestone); },
        clear: () => data._milestones.clear(),
      },
      {
        table: 'milestoneListeners',
        merge: dp => { for (const listener of dp.milestoneListeners ?? []) data._milestoneListeners.set(listener.id, listener); },
        clear: () => data._milestoneListeners.clear(),
      },
      {
        table: 'achievements',
        merge: dp => { for (const achievement of dp.achievements ?? []) data._achievements.set(achievement.id, achievement); },
        clear: () => data._achievements.clear(),
      },
      {
        table: 'funcletDefs',
        merge: dp => {
          if (dp.funcletDefs) for (const fd of dp.funcletDefs) data._funcletDefs.set(fd.id, fd);
        },
        clear: () => data._funcletDefs.clear(),
      },
      {
        table: 'characters',
        merge: dp => {
          if (dp.characters) for (const ch of dp.characters) data._characters.set(ch.id, ch);
        },
        clear: () => data._characters.clear(),
      },
      {
        table: 'characterVariants',
        merge: dp => {
          if (dp.characterVariants) for (const v of dp.characterVariants) {
            data._characterVariants.set(v.id, v);
            data._characterVariantSourceModNames.set(v.id, data.currentPackModName);
          }
        },
        clear: () => { data._characterVariants.clear(); data._characterVariantSourceModNames.clear(); },
      },
      {
        table: 'cultivateCurves',
        merge: dp => {
          if (dp.cultivateCurves) for (const c of dp.cultivateCurves) data._cultivateCurves.set(c.id, c);
        },
        clear: () => data._cultivateCurves.clear(),
      },
      {
        table: 'favoriteItems',
        merge: dp => {
          if (dp.favoriteItems) for (const f of dp.favoriteItems) data._favoriteItems.set(f.id, f);
        },
        clear: () => data._favoriteItems.clear(),
      },
      {
        table: 'uniqueWeapons',
        merge: dp => {
          if (dp.uniqueWeapons) for (const w of dp.uniqueWeapons) data._uniqueWeapons.set(w.id, w);
        },
        clear: () => data._uniqueWeapons.clear(),
      },
      {
        table: 'traits',
        merge: dp => {
          if (dp.traits) for (const t of dp.traits) data._traits.set(t.id, t);
        },
        clear: () => data._traits.clear(),
      },
      {
        table: 'gears',
        merge: dp => {
          if (dp.gears) for (const g of dp.gears) data._gears.set(g.id, g);
        },
        clear: () => data._gears.clear(),
      },
      {
        table: 'gearConfig',
        merge: dp => {
          if (!dp.gearConfig) return;
          data._gearConfig = { ...data._gearConfig, ...dp.gearConfig };
        },
        clear: () => { data._gearConfig = undefined; },
      },
      {
        table: 'gachaPools',
        merge: dp => {
          if (!dp.gachaPools) return;
          const knownModes = new Set<string>(Object.values(GachaMode));
          for (const pool of dp.gachaPools) {
            if (!knownModes.has(pool.mode)) {
              throw new RegistryError(
                `卡池 ${pool.id} 的抽取模式 "${pool.mode}" 未在引擎注册（GachaMode 为代码定义，不可由数据包扩展）`,
              );
            }
            data._gachaPools.set(pool.id, pool);
          }
        },
        clear: () => data._gachaPools.clear(),
      },
      {
        table: 'shops',
        merge: dp => { for (const shop of dp.shops ?? []) data._shops.set(shop.id, shop); },
        clear: () => data._shops.clear(),
      },
      {
        table: 'colorGroups',
        merge: dp => {
          if (dp.colorGroups) for (const g of dp.colorGroups) data._colorGroups.set(g.id, g);
        },
        clear: () => data._colorGroups.clear(),
      },
      {
        table: 'colorEquipments',
        merge: dp => {
          if (dp.colorEquipments) for (const e of dp.colorEquipments) data._colorEquipments.set(e.id, e);
        },
        clear: () => data._colorEquipments.clear(),
      },
      {
        table: 'themeDesigns',
        merge: dp => {
          if (dp.themeDesigns) for (const d of dp.themeDesigns) data._themeDesigns.set(d.id, d);
        },
        clear: () => data._themeDesigns.clear(),
      },
      {
        table: 'maps',
        merge: dp => { if (dp.maps) for (const map of dp.maps) data._maps.set(map.id, map); },
        clear: () => data._maps.clear(),
      },
      {
        table: 'areaMaps',
        merge: dp => {
          for (const map of dp.areaMaps ?? []) {
            data._areaMaps.set(map.id, map);
            data._areaMapSourceModNames.set(map.id, data.currentPackModName);
          }
        },
        clear: () => { data._areaMaps.clear(); data._areaMapSourceModNames.clear(); },
      },
      {
        table: 'operationEvents',
        merge: dp => { if (dp.operationEvents) for (const event of dp.operationEvents) data._operationEvents.set(event.id, event); },
        clear: () => data._operationEvents.clear(),
      },
      {
        table: 'operationLocations',
        merge: dp => { if (dp.operationLocations) for (const location of dp.operationLocations) data._operationLocations.set(location.id, location); },
        clear: () => data._operationLocations.clear(),
      },
      {
        table: 'operationActions',
        merge: dp => { if (dp.operationActions) for (const action of dp.operationActions) data._operationActions.set(action.id, action); },
        clear: () => data._operationActions.clear(),
      },
      {
        table: 'studentOperationProfiles',
        merge: dp => {
          if (dp.studentOperationProfiles) {
            for (const profile of dp.studentOperationProfiles) data._studentOperationProfiles.set(profile.id, profile);
          }
        },
        clear: () => data._studentOperationProfiles.clear(),
      },
      {
        table: 'operationStrategyProfiles',
        merge: dp => { if (dp.operationStrategyProfiles) for (const profile of dp.operationStrategyProfiles) data._operationStrategyProfiles.set(profile.id, profile); },
        clear: () => data._operationStrategyProfiles.clear(),
      },
      {
        table: 'operationCardPools',
        merge: dp => { if (dp.operationCardPools) for (const pool of dp.operationCardPools) data._operationCardPools.set(pool.id, pool); },
        clear: () => data._operationCardPools.clear(),
      },
      {
        table: 'characterPersistConfig',
        merge: dp => {
          if (!dp.characterPersistConfig) return;
          for (const [key, scope] of Object.entries(dp.characterPersistConfig)) {
            if (scope !== undefined && !PERSIST_SCOPES.has(scope)) {
              throw new RegistryError(`characterPersistConfig.${key} 非法值 "${scope}"（应为 global | init）`);
            }
          }
          data._characterPersistConfig = { ...data._characterPersistConfig, ...dp.characterPersistConfig };
        },
        clear: () => { data._characterPersistConfig = undefined; },
      },
      {
        table: 'affectionConfig',
        merge: dp => {
          if (!dp.affectionConfig) return;
          const cfg = dp.affectionConfig;
          for (const key of ['expBeyond', 'maxLevel'] as const) {
            const v = cfg[key];
            if (v !== undefined && (!Number.isFinite(v) || v < 0)) {
              throw new RegistryError(`affectionConfig.${key} 非法值 "${v}"（应为非负数）`);
            }
          }
          if (cfg.expCurve?.some(v => !Number.isFinite(v) || v <= 0)) {
            throw new RegistryError('affectionConfig.expCurve 含非法值（应为正数阶梯）');
          }
          if (cfg.defaultLevelCapByStar?.some(v => !Number.isFinite(v) || v <= 0)) {
            throw new RegistryError('affectionConfig.defaultLevelCapByStar 含非法值（应为正数上限）');
          }
          data._affectionConfig = { ...data._affectionConfig, ...cfg };
        },
        clear: () => { data._affectionConfig = undefined; },
      },
      {
        table: 'resourceDefinitions',
        merge: dp => {
          if (dp.resourceDefinitions) for (const rd of dp.resourceDefinitions) {
            data._resourceDefinitions.set(rd.resourceId, Object.freeze({ ...rd, wallet: rd.wallet ?? 'InitRun' }));
            data._resourceDefinitionSourceModNames.set(rd.resourceId, data.currentPackModName);
          }
        },
        clear: () => { data._resourceDefinitions.clear(); data._resourceDefinitionSourceModNames.clear(); },
      },
      {
        table: 'tags',
        merge: dp => {
          if (dp.tags) for (const t of dp.tags) {
            const parsedId = parseTagRef(t.id);
            const resolvedId = tagRef(parsedId?.modName ?? data.currentPackModName, parsedId?.path ?? [t.id]);
            const parsedParent = t.parent ? parseTagRef(t.parent) : undefined;
            const resolvedParent = parsedParent ? tagRef(parsedParent.modName, parsedParent.path) : undefined;
            const { parent: _parent, ...tagWithoutParent } = t;
            void _parent;
            data._tagDefs.set(resolvedId, { ...tagWithoutParent, id: resolvedId, ...(resolvedParent ? { parent: resolvedParent } : {}) });
          }
          indexes.rebuildSpotTagIndex();
        },
          clear: () => { data._tagDefs.clear(); data._tagDefSources.clear(); },
      },
      {
        table: 'pics',
        merge: dp => {
          if (!dp.pics) return;
          for (const p of dp.pics) {
            data._pics.set(p.id, p);
            const parsed = parsePicId(p.id);
            if (!parsed) continue; // 非法 id 由 registry-validate 加载期拦截；此处防御
            if (!data._picsByKind.has(parsed.type)) data._picsByKind.set(parsed.type, new Set());
            data._picsByKind.get(parsed.type)!.add(p.id);
          }
        },
        clear: () => { data._pics.clear(); data._picsByKind.clear(); },
      },
      {
        table: 'charaProfiles',
        merge: dp => {
          if (dp.charaProfiles) for (const cp of dp.charaProfiles) data._charaProfiles.set(cp.id, cp);
        },
        clear: () => data._charaProfiles.clear(),
      },
      {
        // Extra 常量表：扁平键展开为树后深合并进全局树（后加载覆盖同路径叶子）
        table: 'extras',
        merge: dp => {
          if (dp.extras) data._extras = mergeExtra(data._extras, expandFlatKeys(dp.extras));
        },
        clear: () => { data._extras = extra.dict({}); },
      },
  ];
}
