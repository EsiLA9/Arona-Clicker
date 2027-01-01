import { applyPlayTheme,resolveThemeDeclarations } from './play-theme';
import { checkPlayReferences } from '../validation/play-view';
import { normalizeOwnedAffectorRules, normalizeWearableAffectorRules } from '../../engine/contracts/affector-normalize';
import {normalizeAreaMap} from '../contracts/map-node-art-migration';
import { effectiveGlobalTriggerId } from '../datapack/trigger-id';
import { validateThemeDeclarations, projectThemeOwner, themeOwnerTables } from './theme-references';
import { createRegistryTables } from './registry-tables';
import { createRegistryTableSteps, type TableStep } from './registry-table-steps';
import { mergeStoryRows, validateStoryAuthoringShape, type StoryAuthoringPatch } from '../authoring/story-authoring';
import type { AchievementDef, Datapack, MilestoneDef, MilestoneListenerDef } from '../contracts/datapack';
import type { CharacterData } from '../contracts/character-data';
import type { CharacterVariantDef } from '../contracts/character-variant';
import type { CultivateCurveDef } from '../contracts/cultivate-curve';
import type { AffectionConfigDef } from '../contracts/affection-config';
import type { CharaProfileDef } from '../contracts/chara-profile';
import type { DropTableDef } from '../contracts/drop-table';
import type { ItemDef } from '../contracts/item';
import type { EnhancementDef } from '../contracts/enhancement';
import type { PassivePoolDef } from '../contracts/passive-pool';
import type { StoryDef } from '../contracts/story';
import type { ActiveStoryEntry, PassiveStoryEntry } from '../contracts/story-entry';
import type { StoryEntryDef } from '../contracts/story-entry';
import type { CharacterPersistConfig, CharacterPersistScope } from '../contracts/character-persist';
import type { GachaPoolDef } from '../contracts/gacha-pool';
import type { ColorEquipmentDef, ColorGroupDef, ThemeDesignDef } from '../contracts/color';
import type { FavoriteItemDef, GearConfigDef, GearDef, TraitDef, UniqueWeaponDef } from '../contracts/character-progression-def';
import type { ShopDef } from '../contracts/shop';
import type { PaymentOptionDef } from '../contracts/cost';
import type { EntityPresentationDef } from '../contracts/entity-presentation';
import type { FieldTripMapDef } from '../contracts/field-trip';
import {spotProvidedFunctionKinds} from '../../engine/contracts/provided-functionality';
import {findClickYieldIssue} from '../contracts/click-yield';
import {isWorldCondition} from './world-reveal-validation';
import {areaMapOwner} from './area-map-ownership';
import { expandMapDiscovery,areaMapFunctionKinds,areaOnly, type AreaMapDef } from '../contracts/area-map';
import {validateInformationTargetReference} from './world-reveal-validation';
import { checkAtlasGrant, validateAreaMapReferences, validateAreaMapShapes } from './area-map-validation';
import { prepareStoryDefinition } from './registry-story-mutation';
import { validateStoryContinuations } from '../validation/story-continuations';
// ============================================================
// data-services/registry.ts — 注册表 (Datapack 编译、校验、合并)
// ============================================================

import type { FuncletDef } from '../../engine/types/expression';
import type { Character } from '../../engine/types/ids';
import type { ExtraCompound, ExtraPath, ExtraValue } from '../../engine/types/extra';
import type { SpotTagOverrideState as SpotTagOverride } from '../../engine/contracts/state-query';
import { TagPath, tagDisplay, tagKey, parseTagRef, isTagRef, qualifyTagPath } from '../../engine/core/tag';
import { getAtPath } from '../../engine/extra/extra-navigation';
import { RegistryError, validateDatapack } from './registry-validate';
import { validateStoryDirectories, validateStoryDirectoryPlacements } from './story-directory-validation';
import type { RegisteredStoryDirectory } from '../contracts/story-directory';
import { effectiveDefMetadata } from '../contracts/common';
import type { EffectiveDefMetadata, EffectiveResourceDefinition, ResourceWalletScope, ResolvedTagDef } from '../contracts/common';
import type { AreaDef, InitDef, SpotDef,SpotFunctionalityDef } from '../contracts/world';
import type { PicDef, PicKind } from '../contracts/pic';
import { parseEntityId } from '../../engine/core/entity-id';
import type { RegistrySpotMutation, RegistrySpotMutationReceipt } from './registry-spot-mutation';
import type {
  RegistryAreaMapMutation,
  RegistryAreaMapMutationBatchReceipt,
  RegistryAreaMapMutationReceipt,
  RegistryAreaMutation,
  RegistryAreaMutationReceipt,
  RegistryInitMutation,
  RegistryInitMutationReceipt,
} from './registry-world-mutation';

export { RegistryError };
export type { RegistrySpotMutation, RegistrySpotMutationReceipt } from './registry-spot-mutation';
export type {
  RegistryAreaMapMutation,
  RegistryAreaMapMutationBatchReceipt,
  RegistryAreaMapMutationReceipt,
  RegistryAreaMutation,
  RegistryAreaMutationReceipt,
  RegistryInitMutation,
  RegistryInitMutationReceipt,
} from './registry-world-mutation';

export interface RegistryBuildLocations {
  readonly initIds: ReadonlySet<string>;
  readonly areaIds: ReadonlySet<string>;
  readonly spotIds?: ReadonlySet<string>;
}

export class Registry {
  /**
   * 表步骤清单（构造期建一次）：新增一张表 = 私有字段 + getter + 本清单 1 条 step，
   * merge/clear 自动同步，不再各自手写清单。
   */
  private readonly tableSteps: readonly TableStep[];
  private readonly data = createRegistryTables();

  constructor() {
    this.tableSteps = createRegistryTableSteps(this.data, {
      addAreaToIndex: area => this.addAreaToIndex(area),
      removeAreaFromIndex: area => this.removeAreaFromIndex(area),
      addSpotToIndexes: (spot, owner) => this.addSpotToIndexes(spot, owner),
      removeSpotFromIndexes: (spot, owner) => this.removeSpotFromIndexes(spot, owner),
      rebuildSpotTagIndex: () => this.rebuildSpotTagIndex(),
    });
  }

  // 只读访问器
  get inits(): ReadonlyMap<string, InitDef> { return this.data._inits; }
  get areas(): ReadonlyMap<string, AreaDef> { return this.data._areas; }
  get spots(): ReadonlyMap<string, SpotDef> { return this.data._spots; }
  /** 当前 Init / Area 定义的来源 Mod；不存在时返回 undefined。 */
  initOwnerOf(initId: string): string | undefined { return this.data._initSourceModNames.get(initId); }
  areaOwnerOf(areaId: string): string | undefined { return this.data._areaSourceModNames.get(areaId); }
  /** 当前 Spot 的来源 Mod；不存在时返回 undefined。 */
  spotOwnerOf(spotId: string): string | undefined { return this.data._spotSourceModNames.get(spotId); }
  /** 当前解析结果之外仍保留的 Spot source record（仅供编辑/撤回协调层读取）。 */
  spotIncludingSuspended(spotId: string): SpotDef | undefined {
    return this.data._spots.get(spotId) ?? this.data._suspendedSpots.get(spotId)?.spot;
  }
  /** 当前 Spot 是否被 Registry 的 blocking record 挂起。 */
  isSpotSuspended(spotId: string): boolean { return this.data._suspendedSpots.has(spotId); }

  /**
   * 对单个 Spot 执行受控局部变更，并返回可回滚 receipt。
   * 校验在任何索引或主表写入前完成；本方法不触碰其他 Definition 或 Runtime 子系统。
   */
  applySpotMutation(mutation: RegistrySpotMutation): RegistrySpotMutationReceipt {
    const ownerModName = mutation.ownerModName;
    this.validateSpotOwner(ownerModName);

    const spotId = mutation.operation === 'delete' || mutation.operation === 'suspend' || mutation.operation === 'resume'
      ? mutation.spotId
      : mutation.spot.id;
    this.validateSpotId(spotId, ownerModName);
    const previousSpot = this.data._spots.get(spotId);
    const previousSuspended = this.data._suspendedSpots.get(spotId);
    const previousSourceSpot = previousSpot ?? previousSuspended?.spot;
    const previousOwner = this.data._spotSourceModNames.get(spotId) ?? previousSuspended?.ownerModName;

    if (mutation.operation === 'create') {
      if (previousSpot || previousSuspended) {
        throw new RegistryError(`Spot "${spotId}" 已存在；局部变更应使用 replace`);
      }
      this.validateSpotCandidate(mutation.spot, ownerModName);
    } else {
      if (!previousSourceSpot) {
        throw new RegistryError(`Spot "${spotId}" 不存在`);
      }
      if (previousOwner !== ownerModName) {
        throw new RegistryError(`Spot "${spotId}" 属于 Mod "${previousOwner ?? 'unknown'}"，不能由 Mod "${ownerModName}" 修改`);
      }
      if (mutation.operation === 'replace') {
        if (previousSuspended) throw new RegistryError(`Spot "${spotId}" 当前已挂起；请先 resume 后再 replace`);
        this.validateSpotCandidate(mutation.spot, ownerModName);
        if (mutation.spot.id !== spotId) {
          throw new RegistryError(`replace 的 Spot id 必须保持为 "${spotId}"`);
        }
      }
    }

    const previousAreaIndex = previousSpot ? this.removeSpotFromIndexes(previousSpot, previousOwner ?? ownerModName) : -1;
    if (mutation.operation === 'delete') {
      this.data._spots.delete(spotId);
      this.data._suspendedSpots.delete(spotId);
      this.data._spotSourceModNames.delete(spotId);
      this.data._spotTagModNames.delete(spotId);
      this.data._tagOwnerModNames.delete(spotId);
    } else if (mutation.operation === 'suspend') {
      if (previousSuspended) throw new RegistryError(`Spot "${spotId}" 已经处于挂起状态`);
      this.data._spots.delete(spotId);
      this.data._suspendedSpots.set(spotId, { spot: previousSourceSpot!, ownerModName });
    } else if (mutation.operation === 'resume') {
      if (!previousSuspended) throw new RegistryError(`Spot "${spotId}" 当前未挂起`);
      this.data._suspendedSpots.delete(spotId);
      this.data._spots.set(spotId, previousSuspended.spot);
      this.addSpotToIndexes(previousSuspended.spot, ownerModName);
    } else {
      this.data._spots.set(spotId, mutation.spot);
      this.data._spotSourceModNames.set(spotId, ownerModName);
      this.data._spotTagModNames.set(spotId, ownerModName);
      this.data._tagOwnerModNames.set(spotId, ownerModName);
      this.addSpotToIndexes(mutation.spot, ownerModName, mutation.operation === 'replace' && mutation.spot.areaId === previousSpot?.areaId ? previousAreaIndex : undefined);
    }

    const mutationRevision = ++this.data._spotMutationRevision;
    let rolledBack = false;
    return {
      operation: mutation.operation,
      ownerModName,
      spotId,
      previousSpot: previousSourceSpot,
      currentSpot: mutation.operation === 'delete' || mutation.operation === 'suspend'
        ? undefined
        : mutation.operation === 'resume' ? previousSuspended?.spot : mutation.spot,
      rollback: () => {
        if (rolledBack) return;
        if (this.data._spotMutationRevision !== mutationRevision) {
          throw new RegistryError(`Spot "${spotId}" 在 receipt 创建后已再次变更，不能安全回滚`);
        }
        const currentSpot = this.data._spots.get(spotId);
        const currentSuspended = this.data._suspendedSpots.get(spotId);
        const currentOwner = this.data._spotSourceModNames.get(spotId);
        const expectedCurrent = mutation.operation === 'delete'
          ? undefined
          : mutation.operation === 'suspend' ? undefined
          : mutation.operation === 'resume' ? previousSuspended?.spot : mutation.spot;
        const expectedSuspended = mutation.operation === 'suspend' ? previousSourceSpot : undefined;
        if (currentSpot !== expectedCurrent || currentSuspended?.spot !== expectedSuspended || ((expectedCurrent || expectedSuspended) && currentOwner !== ownerModName)) {
          throw new RegistryError(`Spot "${spotId}" 当前状态与 receipt 不一致，不能安全回滚`);
        }

        if (currentSpot) {
          this.removeSpotFromIndexes(currentSpot, currentOwner ?? ownerModName);
          this.data._spots.delete(spotId);
        }
        this.data._suspendedSpots.delete(spotId);
        if (previousSourceSpot) {
          if (previousSuspended) {
            this.data._suspendedSpots.set(spotId, { spot: previousSourceSpot, ownerModName: previousOwner ?? 'base' });
          } else {
            this.data._spots.set(spotId, previousSourceSpot);
            this.addSpotToIndexes(previousSourceSpot, previousOwner ?? 'base', previousAreaIndex >= 0 ? previousAreaIndex : undefined);
          }
          this.data._spotSourceModNames.set(spotId, previousOwner ?? 'base');
          this.data._spotTagModNames.set(spotId, previousOwner ?? 'base');
          this.data._tagOwnerModNames.set(spotId, previousOwner ?? 'base');
        } else {
          this.data._spots.delete(spotId);
          this.data._spotSourceModNames.delete(spotId);
          this.data._spotTagModNames.delete(spotId);
          this.data._tagOwnerModNames.delete(spotId);
        }
        this.data._spotMutationRevision++;
        rolledBack = true;
      },
    };
  }

  /**
   * 对 Init 执行局部热 CRUD。归属由实体 ID 的 mod 段和 ownerModName 双重约束，
   * 因而基础包 / 其他 Mod 的定义不能被 Runtime Editor 越权覆盖。
   */
  applyInitMutation(mutation: RegistryInitMutation): RegistryInitMutationReceipt {
    const initId = mutation.operation === 'delete' ? mutation.initId : mutation.init.id;
    this.validateWorldId(initId, 'init', mutation.ownerModName, 'Init');
    const previousInit = this.data._inits.get(initId);
    const previousOwner = this.data._initSourceModNames.get(initId);

    if (previousInit && previousOwner !== undefined && previousOwner !== mutation.ownerModName) {
      throw new RegistryError(`Init "${initId}" 属于 Mod "${previousOwner}"，不能由 Mod "${mutation.ownerModName}" 修改`);
    }

    if (mutation.operation === 'create') {
      if (previousInit) throw new RegistryError(`Init "${initId}" 已存在；局部变更应使用 replace`);
      this.validateInitCandidate(mutation.init, mutation.ownerModName);
      this.data._inits.set(initId, mutation.init);
      this.data._initSourceModNames.set(initId, mutation.ownerModName);
    } else if (mutation.operation === 'replace') {
      if (!previousInit) throw new RegistryError(`Init "${initId}" 不存在`);
      this.validateInitCandidate(mutation.init, mutation.ownerModName);
      this.data._inits.set(initId, mutation.init);
      this.data._initSourceModNames.set(initId, mutation.ownerModName);
    } else {
      if (!previousInit) throw new RegistryError(`Init "${initId}" 不存在`);
      const areas = [...this.data._areas.values()].filter(area => area.initId === initId);
      if (areas.length > 0) {
        throw new RegistryError(`Init "${initId}" 仍被 Area 引用：${areas.map(area => area.id).join('、')}`);
      }
      const stories = [...this.data._stories.values()].filter(story => story.initId === initId);
      if (stories.length > 0) {
        throw new RegistryError(`Init "${initId}" 仍被 Story 归属引用：${stories.map(story => story.id).join('、')}`);
      }
      const directories = [...this.data._storyDirectories.values()].filter(row => row.definition.initId === initId);
      const placements = [...this.storyEntries.values()].filter(entry => entry.directoryPlacements?.some(row => row.initId === initId));
      if (directories.length || placements.length) {
        throw new RegistryError(`Init "${initId}" 仍被故事目录引用：${[...directories.map(row => row.definition.id), ...placements.map(row => row.id)].join('、')}`);
      }
      this.data._inits.delete(initId);
      this.data._initSourceModNames.delete(initId);
    }

    let rolledBack = false;
    const currentInit = mutation.operation === 'delete' ? undefined : mutation.init;
    return {
      operation: mutation.operation,
      ownerModName: mutation.ownerModName,
      initId,
      previousInit,
      currentInit,
      rollback: () => {
        if (rolledBack) return;
        const current = this.data._inits.get(initId);
        const expected = currentInit;
        if (current !== expected) {
          throw new RegistryError(`Init "${initId}" 当前状态与 receipt 不一致，不能安全回滚`);
        }
        if (previousInit) this.data._inits.set(initId, previousInit);
        else this.data._inits.delete(initId);
        if (previousInit && previousOwner !== undefined) this.data._initSourceModNames.set(initId, previousOwner);
        else this.data._initSourceModNames.delete(initId);
        rolledBack = true;
      },
    };
  }

  /**
   * 对 Area 执行局部热 CRUD，并同步 `_areasByInit`。Area 的 initId 在 replace 中保持不变，
   * 避免单条热编辑隐式改变世界线归属和 per-Init 状态边界。
   */
  applyAreaMutation(mutation: RegistryAreaMutation): RegistryAreaMutationReceipt {
    const areaId = mutation.operation === 'delete' ? mutation.areaId : mutation.area.id;
    this.validateWorldId(areaId, 'area', mutation.ownerModName, 'Area');
    const previousArea = this.data._areas.get(areaId);
    const previousOwner = this.data._areaSourceModNames.get(areaId);
    let previousAreaIndex = -1;

    if (previousArea && previousOwner !== undefined && previousOwner !== mutation.ownerModName) {
      throw new RegistryError(`Area "${areaId}" 属于 Mod "${previousOwner}"，不能由 Mod "${mutation.ownerModName}" 修改`);
    }

    if (mutation.operation === 'create') {
      if (previousArea) throw new RegistryError(`Area "${areaId}" 已存在；局部变更应使用 replace`);
      this.validateAreaCandidate(mutation.area, mutation.ownerModName);
      this.data._areas.set(areaId, mutation.area);
      this.addAreaToIndex(mutation.area);
      this.data._areaSourceModNames.set(areaId, mutation.ownerModName);
    } else if (mutation.operation === 'replace') {
      if (!previousArea) throw new RegistryError(`Area "${areaId}" 不存在`);
      if (previousArea.initId !== mutation.area.initId) {
        throw new RegistryError(`Area "${areaId}" 的所属 Init 不能在热 CRUD 中变更`);
      }
      this.validateAreaCandidate(mutation.area, mutation.ownerModName);
      const index = this.removeAreaFromIndex(previousArea);
      previousAreaIndex = index;
      this.data._areas.set(areaId, mutation.area);
      this.addAreaToIndex(mutation.area, index);
      this.data._areaSourceModNames.set(areaId, mutation.ownerModName);
    } else {
      if (!previousArea) throw new RegistryError(`Area "${areaId}" 不存在`);
      const spots = this.spotsOfArea(areaId);
      if (spots.length > 0) throw new RegistryError(`Area "${areaId}" 仍被 Spot 引用：${spots.join('、')}`);
      const defaultAreas = [...this.data._inits.values()].filter(init => init.defaultAreas.includes(areaId));
      if (defaultAreas.length > 0) {
        throw new RegistryError(`Area "${areaId}" 仍是 Init 默认区域：${defaultAreas.map(init => init.id).join('、')}`);
      }
      const adjacentAreas = [...this.data._areas.values()].filter(area => area.id !== areaId && area.adjacentAreaIds?.includes(areaId));
      if (adjacentAreas.length > 0) {
        throw new RegistryError(`Area "${areaId}" 仍被邻接关系引用：${adjacentAreas.map(area => area.id).join('、')}`);
      }
      previousAreaIndex = this.removeAreaFromIndex(previousArea);
      this.data._areas.delete(areaId);
      this.data._areaSourceModNames.delete(areaId);
    }

    let rolledBack = false;
    const currentArea = mutation.operation === 'delete' ? undefined : mutation.area;
    return {
      operation: mutation.operation,
      ownerModName: mutation.ownerModName,
      areaId,
      previousArea,
      currentArea,
      rollback: () => {
        if (rolledBack) return;
        const current = this.data._areas.get(areaId);
        if (current !== currentArea) {
          throw new RegistryError(`Area "${areaId}" 当前状态与 receipt 不一致，不能安全回滚`);
        }
        if (current) this.removeAreaFromIndex(current);
        this.data._areas.delete(areaId);
        if (previousArea) {
          this.data._areas.set(areaId, previousArea);
          this.addAreaToIndex(previousArea, previousAreaIndex >= 0 ? previousAreaIndex : undefined);
          if (previousOwner !== undefined) this.data._areaSourceModNames.set(areaId, previousOwner);
        } else {
          this.data._areaSourceModNames.delete(areaId);
        }
        rolledBack = true;
      },
    };
  }

  /** AreaMap 局部 CRUD；所有最终引用在替换后复核，失败时原子还原。 */
  applyAreaMapMutation(mutation: RegistryAreaMapMutation): RegistryAreaMapMutationReceipt {
    const areaMapId = mutation.operation === 'delete' ? mutation.areaMapId : mutation.areaMap.id;
    const receipt = this.applyAreaMapMutations([mutation]);
    const change = receipt.changes[0];
    return {
      operation: mutation.operation, ownerModName: mutation.ownerModName, areaMapId,
      previousAreaMap: change.previousAreaMap, currentAreaMap: change.currentAreaMap,
      rollback: () => receipt.rollback(),
    };
  }

  /** Multi-map commit allows mutually linked maps to be created or replaced atomically. */
  applyAreaMapMutations(mutations: readonly RegistryAreaMapMutation[]): RegistryAreaMapMutationBatchReceipt {
    const ids = new Set<string>();
    const changes = mutations.map(raw => {
      const mutation=raw.operation==='delete'?raw:{...raw,areaMap:normalizeAreaMap(raw.areaMap)};
      const areaMapId = mutation.operation === 'delete' ? mutation.areaMapId : mutation.areaMap.id;
      this.validateWorldId(areaMapId, (mutation.operation==='delete' ? this.data._areaMaps.get(areaMapId) : mutation.areaMap)?.type==='atlas' ? 'graph' : 'area-map', mutation.ownerModName, 'AreaMap');
      if (ids.has(areaMapId)) throw new RegistryError(`AreaMap batch 中 ID 重复：${areaMapId}`);
      ids.add(areaMapId);
      const previousAreaMap = this.data._areaMaps.get(areaMapId);
      const previousOwner = this.data._areaMapSourceModNames.get(areaMapId);
      if (previousAreaMap && previousOwner !== undefined && previousOwner !== mutation.ownerModName) {
        throw new RegistryError(`AreaMap "${areaMapId}" 属于 Mod "${previousOwner}"，不能由 Mod "${mutation.ownerModName}" 修改`);
      }
      if (mutation.operation === 'create' && previousAreaMap) throw new RegistryError(`AreaMap "${areaMapId}" 已存在；局部变更应使用 replace`);
      if (mutation.operation !== 'create' && !previousAreaMap) throw new RegistryError(`AreaMap "${areaMapId}" 不存在`);
      if (mutation.operation !== 'delete') validateAreaMapShapes([mutation.areaMap], message => { throw new RegistryError(message); });
      return {
        operation: mutation.operation, ownerModName: mutation.ownerModName, areaMapId,
        previousAreaMap, previousOwner,
        currentAreaMap: mutation.operation === 'delete' ? undefined : mutation.areaMap,
      };
    });
    const restore = (usePrevious: boolean): void => {
      for (const change of changes) {
        const value = usePrevious ? change.previousAreaMap : change.currentAreaMap;
        const owner = usePrevious ? change.previousOwner : change.currentAreaMap ? change.ownerModName : undefined;
        if (value) this.data._areaMaps.set(change.areaMapId, value);
        else this.data._areaMaps.delete(change.areaMapId);
        if (owner !== undefined) this.data._areaMapSourceModNames.set(change.areaMapId, owner);
        else this.data._areaMapSourceModNames.delete(change.areaMapId);
      }
    };
    for (const change of changes) {
      if (change.currentAreaMap) {
        this.data._areaMaps.set(change.areaMapId, change.currentAreaMap);
        this.data._areaMapSourceModNames.set(change.areaMapId, change.ownerModName);
      } else {
        this.data._areaMaps.delete(change.areaMapId);
        this.data._areaMapSourceModNames.delete(change.areaMapId);
      }
    }
    try { this.validateAreaMapRefs(); }
    catch (error) { restore(true); throw error; }
    let rolledBack = false;
    return {
      areaMapIds: changes.map(change => change.areaMapId),
      changes: changes.map(({ operation, ownerModName, areaMapId, previousAreaMap, currentAreaMap }) => ({ operation, ownerModName, areaMapId, previousAreaMap, currentAreaMap })),
      rollback: () => {
        if (rolledBack) return;
        for (const change of changes) if (this.data._areaMaps.get(change.areaMapId) !== change.currentAreaMap) {
          throw new RegistryError(`AreaMap "${change.areaMapId}" 当前状态与 receipt 不一致，不能安全回滚`);
        }
        restore(true);
        try { this.validateAreaMapRefs(); }
        catch (error) { restore(false); throw error; }
        rolledBack = true;
      },
    };
  }
  get enhancements(): ReadonlyMap<string, EnhancementDef> { return this.data._enhancements; }
  get stories(): ReadonlyMap<string, StoryDef> { return this.data._stories; }
  private storyDefinitionReferences(stories: ReadonlyMap<string, StoryDef> = this.stories, storyEntries = this.storyEntries) {
    const entityPresentationOptions = new Map<string, ReadonlySet<string>>();
    const collectPresentationOptions = (type: string, entries: ReadonlyMap<string, unknown>) => {
      for (const [id, raw] of entries) {
        const definition = raw as { presentation?: { additions?: readonly { id: string }[] } };
        const optionIds = new Set((definition.presentation?.additions ?? []).map(option => option.id));
        entityPresentationOptions.set(`${type}:${id}`, optionIds);
      }
    };
    collectPresentationOptions('init', this.inits);
    collectPresentationOptions('area', this.areas);
    collectPresentationOptions('spot', this.spots);
    collectPresentationOptions('enhancement', this.enhancements);
    collectPresentationOptions('variant', this.characterVariants);
    return {
      stories, areas: this.areas, areaMaps: this.areaMaps, spots: this.spots, enhancements: this.enhancements,
      items: this.items, inits: this.inits, characterVariants: this.characterVariants, npcs: this.npcs, characters: this.characters,
      storyEntries, colorGroups: this.colorGroups, entityPresentationOptions,
      pics: this.pics, funclets: this.funcletDefs, resources: this.resourceDefinitions,
    };
  }
  /** Current-session authoring upsert; validation and cloning finish before mutation. */
  saveStoryDefinition(story: StoryDef): void {
    const candidate = prepareStoryDefinition(story, this.storyDefinitionReferences());
    validateStoryDirectoryPlacements([candidate], [], this.data._storyDirectories, this.data._storyDirectoryCharacterMods,
      new Set(this.inits.keys()), (id, kind) => this.storyDirectoryContentOwner(id, kind));
    validateStoryContinuations([...this.storyEntries.values()], [...this.data._stories.values()].filter(value => value.id !== candidate.id).concat(candidate), new Set(this.areas.keys()));
    this.data._stories.set(candidate.id, candidate);
  }
  /** Validate the whole Story author transaction before touching any live table. */
  saveStoryAuthoring(patch: StoryAuthoringPatch, validateOnly = false, checkDirectoryPlacements = true): void {
    validateStoryAuthoringShape(patch);
    if (checkDirectoryPlacements) validateStoryDirectoryPlacements(patch.stories, [...patch.activeStories, ...patch.passiveStories], this.data._storyDirectories,
      this.data._storyDirectoryCharacterMods, new Set(this.inits.keys()), (id, kind) => this.storyDirectoryContentOwner(id, kind));
    const stories = new Map(mergeStoryRows([...this.stories.values()].filter(x => !patch.removed?.stories?.includes(x.id)), patch.stories).map(x => [x.id, x]));
    const active = mergeStoryRows([...this.activeStories.values()].filter(x => !patch.removed?.activeStories?.includes(x.id)), patch.activeStories);
    const passive = mergeStoryRows([...this.passiveStories.values()].filter(x => !patch.removed?.passiveStories?.includes(x.id)), patch.passiveStories);
    const pools = mergeStoryRows([...this.passivePools.values()].filter(x => !patch.removed?.passivePools?.includes(x.id)), patch.passivePools);
    const entries = new Map([...active, ...passive].map(x => [x.id, x]));
    const refs = this.storyDefinitionReferences(stories, entries);
    for (const story of patch.stories) stories.set(story.id, prepareStoryDefinition(story, refs));
    if (patch.removed?.stories?.length || patch.removed?.activeStories?.length || patch.removed?.passiveStories?.length) {
      for (const story of stories.values()) prepareStoryDefinition(story, refs);
      for (const entry of entries.values()) for (const follow of entry.followUps ?? []) if (!entries.has(follow.outcome.storyEntryId)) throw new Error(`独立后续目标不存在：${follow.outcome.storyEntryId}`);
      for (const init of this.inits.values()) if (init.startStoryId && !stories.has(init.startStoryId) && !entries.has(init.startStoryId)) throw new Error(`Init 起始故事不存在：${init.startStoryId}`);
    }
    this.validateDefinitions({ name: 'Story authoring', version: '1', inits: [], areas: [], spots: [], enhancements: [],
      items: [], characters: [], characterVariants: [...this.characterVariants.values()], funcletDefs: [], stories: [...stories.values()], activeStories: active, passiveStories: passive, passivePools: pools }, true);
    const poolMap = new Map(pools.map(x => [x.id, x]));
    const walk = (id: string, path: Set<string>): void => {
      if (path.has(id)) throw new Error(`被动池不能循环引用：${id}`);
      const pool = poolMap.get(id);
      if (!pool) { if (!passive.some(x => x.id === id)) throw new Error(`被动池子项不存在：${id}`); return; }
      if (!Array.isArray(pool.children)) throw new Error(`被动池缺少 children：${id}`);
      path.add(id);
      for (const child of pool.children) {
        if (child.weight !== undefined && (!Number.isFinite(child.weight) || child.weight < 0)) throw new Error(`被动池权重非法：${id}`);
        if (child.cooldownFrames !== undefined && (!Number.isFinite(child.cooldownFrames) || child.cooldownFrames < 0)) throw new Error(`被动池冷却非法：${id}`);
        walk(child.id, path);
      }
      path.delete(id);
    };
    for (const pool of pools) walk(pool.id, new Set());
    if (validateOnly) return;
    for (const [table, ids] of Object.entries(patch.removed ?? {})) {
      const map = table === 'stories' ? this.data._stories : table === 'activeStories' ? this.data._activeStories : table === 'passiveStories' ? this.data._passiveStories : this.data._passivePools;
      for (const id of ids) { map.delete(id); this.data._tagOwnerModNames.delete(id); }
    }
    for (const row of patch.stories) this.data._stories.set(row.id, stories.get(row.id)!);
    for (const row of patch.activeStories) this.data._activeStories.set(row.id, structuredClone(row));
    for (const row of patch.passiveStories) this.data._passiveStories.set(row.id, structuredClone(row));
    for (const row of patch.passivePools) this.data._passivePools.set(row.id, structuredClone(row));
    for (const row of [...patch.activeStories,...patch.passiveStories]) if (row.tags && !this.data._tagOwnerModNames.has(row.id)) this.data._tagOwnerModNames.set(row.id,row.id.split(':')[0]);
  }
  /** Restore one Story from the data currently loaded into this Runtime, or remove a runtime-only addition. */
  restoreStoryDefinition(storyId: string, source?: StoryDef): void {
    if (!source) { this.data._stories.delete(storyId); return; }
    if (source.id !== storyId) throw new RegistryError(`Story source id "${source.id}" does not match "${storyId}"`);
    this.data._stories.set(storyId, structuredClone(source));
  }
  /** 剧情入口（对外故事 id → Entry）。 */
  get activeStories(): ReadonlyMap<string, ActiveStoryEntry> { return this.data._activeStories; }
  /** 随机闲聊入口（对外故事 id → Entry）。 */
  get passiveStories(): ReadonlyMap<string, PassiveStoryEntry> { return this.data._passiveStories; }
  get passivePools(): ReadonlyMap<string, PassivePoolDef> { return this.data._passivePools; }
  get storyDirectories(): ReadonlyMap<string, RegisteredStoryDirectory> { return this.data._storyDirectories; }
  storyDirectoryContentOwner(id: string, kind: 'story' | 'entry' = 'entry'): string | undefined {
    return (kind === 'story' ? this.data._storyDirectoryContentMods : this.data._storyDirectoryEntryMods).get(id);
  }
  storyDirectoryCharacterOwner(id: string): string | undefined { return this.data._storyDirectoryCharacterMods.get(id); }
  /**
   * 剧情入口合并只读视图（active + passive）。供需要统一遍历/按 id 查询的消费方（指纹、可见性、剧情服务）。
   */
  get storyEntries(): ReadonlyMap<string, StoryEntryDef> {
    return new Map<string, StoryEntryDef>([...this.data._activeStories, ...this.data._passiveStories]);
  }
  get items(): ReadonlyMap<string, ItemDef> { return this.data._items; }
  get dropTables(): ReadonlyMap<string, DropTableDef> { return this.data._dropTables; }
  get milestones(): ReadonlyMap<string, MilestoneDef> { return this.data._milestones; }
  get milestoneListeners(): ReadonlyMap<string, MilestoneListenerDef> { return this.data._milestoneListeners; }
  get achievements(): ReadonlyMap<string, AchievementDef> { return this.data._achievements; }
  get funcletDefs(): ReadonlyMap<string, FuncletDef> { return this.data._funcletDefs; }
  get characters(): ReadonlyMap<Character, CharacterData> { return this.data._characters; }
  /** 角色差分表（VariantId → Def）。 */
  get npcs(): ReadonlyMap<string, import('../contracts/datapack').NpcDef> { return this.data._npcs; }
  get characterVariants(): ReadonlyMap<string, CharacterVariantDef> { return this.data._characterVariants; }
  /** 当前角色差分定义的来源 Datapack modName。 */
  characterVariantOwnerOf(variantId: string): string | undefined { return this.data._characterVariantSourceModNames.get(variantId); }
  /** 培养曲线表。 */
  get cultivateCurves(): ReadonlyMap<string, CultivateCurveDef> { return this.data._cultivateCurves; }
  /** 爱用品表。 */
  get favoriteItems(): ReadonlyMap<string, FavoriteItemDef> { return this.data._favoriteItems; }
  /** 专武表。 */
  get uniqueWeapons(): ReadonlyMap<string, UniqueWeaponDef> { return this.data._uniqueWeapons; }
  /** 特性表。 */
  get traits(): ReadonlyMap<string, TraitDef> { return this.data._traits; }
  /** 装备类型线表（GearId → Def）。 */
  get gears(): ReadonlyMap<string, GearDef> { return this.data._gears; }
  /** 装备成长全局配置（数据包声明；未声明返回 undefined）。 */
  get gearConfig(): GearConfigDef | undefined { return this.data._gearConfig; }
  /** 卡池表（PoolId → Def）。 */
  get gachaPools(): ReadonlyMap<string, GachaPoolDef> { return this.data._gachaPools; }
  get shops(): ReadonlyMap<string, ShopDef> { return this.data._shops; }
  /** Gameplay B Map definitions (MapId → Def). */
  get maps(): ReadonlyMap<string, FieldTripMapDef> { return this.data._maps; }
  get areaMaps(): ReadonlyMap<string, AreaMapDef> { return this.data._areaMaps; }

  /** Finalize after all enabled packs are loaded; load/validate alone only prove local shape. */
  /** World membership is a property of the complete effective graph, not the source pack that names the child. */
  validateWorldBindings(): void {
    for (const area of this.areas.values()) {
      if (!this.inits.has(area.initId)) throw new RegistryError(`Area "${area.id}" references unknown Init: "${area.initId}"`);
      for (const id of area.defaultSpots) {
        const spot = this.spots.get(id);
        if (!spot) throw new RegistryError(`Area "${area.id}" references unknown default spot: "${id}"`);
        if (spot.areaId !== area.id) throw new RegistryError(`Area "${area.id}" references default spot "${id}" owned by "${spot.areaId}"`);
      }
    }
    for (const spot of this.spots.values()) {
      if (!this.areas.has(spot.areaId)) throw new RegistryError(`Spot "${spot.id}" references unknown Area: "${spot.areaId}"`);
    }
    for (const entry of this.activeStories.values()) {
      const fallback = entry.activation.fallback;
      if (fallback?.kind === 'fixed-area' && fallback.spotId !== undefined) {
        const spot = this.spots.get(fallback.spotId);
        if (!spot || spot.areaId !== fallback.areaId) {
          throw new RegistryError(`StoryEntry "${entry.id}" fallback.spotId "${fallback.spotId}" 必须属于接取地区 "${fallback.areaId}"`);
        }
      }
    }
    for (const init of this.inits.values()) {
      for (const id of init.defaultAreas) {
        const area = this.areas.get(id);
        if (!area) throw new RegistryError(`Init "${init.id}" references unknown default area: "${id}"`);
        if (area.initId !== init.id) throw new RegistryError(`Init "${init.id}" references default area "${id}" owned by "${area.initId}"`);
      }
    }
  }

  validateAreaMapRefs(): void {
    validateAreaMapReferences(this.data._areaMaps, this.data._areas, this.data._pics, this.inits, this.enhancements, message => { throw new RegistryError(message); });
    const owners=[...Array.from(this.items.values(),o=>[o.id,normalizeOwnedAffectorRules(o)] as const),...Array.from(this.enhancements.values(),o=>[o.id,normalizeOwnedAffectorRules(o)] as const),...Array.from(this.colorEquipments.values(),o=>[o.id,normalizeWearableAffectorRules(o.whileEquipped)] as const)];
    for(const [id,rules] of owners)for(const {rule} of rules)for(const [i,g] of [...(rule.capabilities??[]), ...rule.entries.flatMap(entry=>entry.capabilities??[])].entries()){
      if(g.kind==='graph')checkAtlasGrant(this.areaMaps,g,id+'.capabilities['+i+']',m=>{throw new RegistryError(m)});
      if(g.kind==='information')validateInformationTargetReference(g.target,this.areaMaps,this.areas,id+'.capabilities['+i+'].target',m=>{throw new RegistryError(m)});
      if(g.kind==='functionality')this.validateProvidedFunctionality(g,this.itemOwnerOf(id)??this.enhancementOwnerOf(id)??this.colorEquipmentOwnerOf(id)??id.split(':')[0]);
    }
  }
  /** 色彩组表（ColorGroupId → Def；唯一色彩实体）。 */
  get colorGroups(): ReadonlyMap<string, ColorGroupDef> { return this.data._colorGroups; }
  /** 色彩装备表（EquipmentId → Def）。 */
  get colorEquipments(): ReadonlyMap<string, ColorEquipmentDef> { return this.data._colorEquipments; }
  /** 实体配色设计表（DesignId → Def）。 */
  themeOwnerOf(id: string): string | undefined { return this.themeDeclarationSource('theme',id)?.modName; }
  viewOwnerOf(id: string): string | undefined { return this.themeDeclarationSource('view',id)?.modName; }
  get views() { return this.data._views as ReadonlyMap<string, import('../contracts/play-view').PlayViewDef>; }
  get themes() { return this.data._resolvedThemes as ReadonlyMap<string, import('../contracts/color').ResolvedThemeDeclaration>; }
  get themeDesigns(): ReadonlyMap<string, ThemeDesignDef> { return this.data._themeDesigns; }
  /** 好感数值配置（数据包声明；未声明返回 undefined = 引擎内置阶梯）。 */
  get affectionConfig(): AffectionConfigDef | undefined { return this.data._affectionConfig; }

  /** CharacterPersistScope 合法值（加载期 fail-fast 校验用）。 */
  /** 归属缺省：收集类资产 global，已读记录随世界线。 */
  private static readonly PERSIST_DEFAULTS: Record<'roster' | 'gacha' | 'equips' | 'chatRead', CharacterPersistScope> = {
    roster: 'global',
    gacha: 'global',
    equips: 'global',
    chatRead: 'init',
  };

  /**
   * 读取某状态块的持久层归属（数据包 characterPersistConfig 声明，未声明用缺省）。
   * 快照逻辑（init-savepoint.ts）据此决定进快照还是跨世界线保留。
   */
  characterScopeOf(key: 'roster' | 'gacha' | 'equips' | 'chatRead'): CharacterPersistScope {
    return this.data._characterPersistConfig?.[key] ?? Registry.PERSIST_DEFAULTS[key];
  }

  /**
   * Character 表引用完整性校验：卡池引用的差分必须已定义。
   * 在全部数据包加载完成后调用（跨包引用允许后加载补齐）。
   */
  validateCharacterRefs(): void {
    this.projectResolvedThemes(true);
    for(const row of this.views.values())checkPlayReferences(row,'views/'+row.id,this);
    for(const [table,rows] of [['inits',this.inits],['areas',this.areas]] as const)
      for(const row of rows.values())if(row.playPresentation){
        const label=table+'/'+row.id+'/playPresentation';
        checkPlayReferences(row.playPresentation,label,this);
        // Validate all authored theme alternatives against the same sparse
        // replacement rule that the actual game uses, before adoption.
        const alternatives=[row.theme,row.presentation?.default.theme,...(row.presentation?.additions??[]).map(v=>v.override.theme)];
        for(const base of alternatives.filter((v,i)=>v!==undefined||i===0))
          applyPlayTheme(base,row.playPresentation,this,label);
      }
    const checkPresentationThemes = (id: string, presentation: EntityPresentationDef | undefined, label: string): void => {
      if (!presentation) return;
      const themes = [
        { source: 'default', theme: presentation.default.theme },
        ...(presentation.additions ?? []).map(option => ({ source: `option:${option.id}`, theme: option.override.theme })),
      ];
      for (const { source, theme } of themes) {
        if (theme?.colorGroupId && !this.data._colorGroups.has(theme.colorGroupId)) {
          throw new RegistryError(`${label} ${id} 的 presentation ${source} 引用了未定义的颜色组 "${theme.colorGroupId}"`);
        }
      }
    };
    for (const init of this.data._inits.values()) checkPresentationThemes(init.id, init.presentation, 'Init');
    for (const area of this.data._areas.values()) checkPresentationThemes(area.id, area.presentation, 'Area');
    for (const spot of this.data._spots.values()) checkPresentationThemes(spot.id, spot.presentation, 'Spot');
    for (const enhancement of this.data._enhancements.values()) checkPresentationThemes(enhancement.id, enhancement.presentation, 'Enhancement');
    for (const variant of this.data._characterVariants.values()) checkPresentationThemes(variant.id, variant.presentation, 'CharacterVariant');
    for (const pool of this.data._gachaPools.values()) {
      for (const id of [...pool.members, ...(pool.featured ?? [])]) {
        if (!this.data._characterVariants.has(id)) {
          throw new RegistryError(`卡池 ${pool.id} 引用了未定义的差分 "${id}"`);
        }
      }
      for (const v of this.data._characterVariants.values()) {
        if (v.curve && !this.data._cultivateCurves.has(v.curve)) {
          throw new RegistryError(`差分 ${v.id} 引用了未定义的培养曲线 "${v.curve}"`);
        }
      }
    }
    for (const e of this.data._colorEquipments.values()) {
      if (!this.data._colorGroups.has(e.colorGroupId)) {
        throw new RegistryError(`色彩装备 ${e.id} 引用了未定义的颜色组 "${e.colorGroupId}"`);
      }
      if (e.theme?.colorGroupId && !this.data._colorGroups.has(e.theme.colorGroupId)) {
        throw new RegistryError(`色彩装备 ${e.id} 的主题引用了未定义的颜色组 "${e.theme.colorGroupId}"`);
      }
    }
    for (const d of this.themes.values()) {
      if (d.theme.colorGroupId && !this.data._colorGroups.has(d.theme.colorGroupId)) throw new RegistryError("Unknown theme colorGroupId: " + d.id + "/" + d.theme.colorGroupId);
    }
    for (const d of this.data._themeDesigns.values()) {
      if (d.theme.colorGroupId && !this.data._colorGroups.has(d.theme.colorGroupId)) {
        throw new RegistryError(`配色设计 ${d.id} 引用了未定义的颜色组 "${d.theme.colorGroupId}"`);
      }
    }
    for (const v of this.data._characterVariants.values()) {
      const p = v.progression;
      if (p?.favoriteItem && !this.data._favoriteItems.has(p.favoriteItem)) {
        throw new RegistryError(`差分 ${v.id} 引用了未定义的爱用品 "${p.favoriteItem}"`);
      }
      if (p?.uniqueWeapon && !this.data._uniqueWeapons.has(p.uniqueWeapon)) {
        throw new RegistryError(`差分 ${v.id} 引用了未定义的专武 "${p.uniqueWeapon}"`);
      }
      for (const t of p?.initialTraits ?? []) {
        if (!this.data._traits.has(t)) throw new RegistryError(`差分 ${v.id} 引用了未定义的特性 "${t}"`);
      }
      for (const slot of p?.gearSlots ?? []) {
        if (!this.data._gears.has(slot.gear)) {
          throw new RegistryError(`差分 ${v.id} 的装备槽引用了未定义的装备 "${slot.gear}"`);
        }
      }
    }
    for (const gear of this.data._gears.values()) {
      const tiers = new Set<number>();
      for (const tier of gear.tiers) {
        if (tiers.has(tier.tier)) throw new RegistryError(`装备 ${gear.id} 含重复层级 "${tier.tier}"`);
        tiers.add(tier.tier);
        for (const cost of tier.upgradeCost ?? []) {
          if (!this.data._items.has(cost.itemId)) {
            throw new RegistryError(`装备 ${gear.id} 的层级 ${tier.tier} 引用了未定义的物品 "${cost.itemId}"`);
          }
        }
      }
    }
    for (const material of this.data._gearConfig?.expItems ?? []) {
      if (!this.data._items.has(material.itemId)) {
        throw new RegistryError(`gearConfig 引用了未定义的经验材料 "${material.itemId}"`);
      }
    }
  }
  /** 有效钱包定义及其展示元数据。每个 Registry 独立解析合并结果。 */
  get resourceDefinitions(): ReadonlyMap<string, EffectiveResourceDefinition> { return this.data._resourceDefinitions; }
  resourceWalletOf(resourceId: string): ResourceWalletScope | undefined {
    return this.data._resourceDefinitions.get(resourceId)?.wallet;
  }
  /** 当前资源定义的来源 Datapack modName。 */
  resourceDefinitionOwnerOf(resourceId: string): string | undefined { return this.data._resourceDefinitionSourceModNames.get(resourceId); }

  /** Spot 审计时间查询；缺失时间只在查询结果中按极早值表达，不改写 Def。 */
  getEffectiveSpotMetadata(spotId: string): EffectiveDefMetadata {
    return effectiveDefMetadata(this.data._spots.get(spotId)?.metadata);
  }

  /** 标签表现定义（完整 TagRef → 名称、简介，驱动 UI 中 Tag 的展示）。 */
  get tagDefs(): ReadonlyMap<string, ResolvedTagDef> { return this.data._tagDefs; }

  /** 图片资产表（完整索引 `mod:type(pic):id` → Def）。 */
  get pics(): ReadonlyMap<string, PicDef> { return this.data._pics; }

  /** 按用途类别（typeName 段）查询图片完整索引。 */
  picsOfKind(kind: PicKind): string[] {
    return [...(this.data._picsByKind.get(kind) ?? [])];
  }

  /** Chara 资料表（原型 id → CharaProfileDef）。 */
  get charaProfiles(): ReadonlyMap<Character, CharaProfileDef> { return this.data._charaProfiles; }

  /**
   * 解析 Tag 的展示名：优先精确匹配 TagDef；否则沿路径逐级向上找最长前缀定义；
   * 都未定义则回退为路径串（tagDisplay）。
   */
  tagName(path: TagPath): string {
    const name = this.resolveTagDef(path)?.name;
    return name !== undefined && name !== '' ? name : tagDisplay(path);
  }

  /**
   * 解析 Tag 的简介（tooltip）：优先精确匹配；否则沿路径向上找最长前缀定义。
   */
  tagDescription(path: TagPath): string | undefined {
    return this.resolveTagDef(path)?.description;
  }

  /** Shop / Spot 支付项 / Item / Spot Function 的跨包引用完整性。 */
  validateShopRefs(): void {
    for (const spot of this.data._spots.values()) {
      const checkPaymentOptions = (options: readonly PaymentOptionDef[], label: string): void => {
        const paymentOptionIds = new Set<string>();
        for (const option of options) {
          if (!option.id || paymentOptionIds.has(option.id)) {
            throw new RegistryError(`Spot ${spot.id} 的${label}支付方案 ID 重复或为空："${option.id}"`);
          }
          paymentOptionIds.add(option.id);
          for (const cost of option.costs) {
            if (cost.type === 'item' && !this.data._items.has(cost.itemId)) {
              throw new RegistryError(`Spot ${spot.id} 的支付方案 ${option.id} 引用了未定义的 Item "${cost.itemId}"`);
            }
          }
        }
      };
      checkPaymentOptions(spot.purchaseOptions, '购买');
      for (const upgrade of spot.levelUpgrades ?? []) checkPaymentOptions(upgrade.paymentOptions, `Lv.${upgrade.level} `);
      this.validateSpotFunctionalityRefs('Spot '+spot.id,spot.functionalities);
    }
    for(const enhancement of this.data._enhancements.values())this.validateSpotFunctionalityRefs('Enhancement '+enhancement.id,enhancement.addsFunctionalities);
    for (const shop of this.data._shops.values()) {
      const sections = new Set<string>();
      for (const section of shop.sections ?? []) {
        if (sections.has(section.id)) throw new RegistryError(`Shop ${shop.id} 含重复 Section id "${section.id}"`);
        sections.add(section.id);
      }
      const entries = new Set<string>();
      for (const entry of shop.entries) {
        if (entries.has(entry.id)) throw new RegistryError(`Shop ${shop.id} 含重复 Entry id "${entry.id}"`);
        entries.add(entry.id);
        if (entry.sectionId && !sections.has(entry.sectionId)) throw new RegistryError(`Shop ${shop.id} 的 Entry ${entry.id} 引用了未定义的 Section "${entry.sectionId}"`);
        const itemRefs = [
          ...(entry.offer.type === 'item' ? [entry.offer.itemId] : []),
          ...entry.price.unitCosts.filter(cost => cost.type === 'item').map(cost => cost.itemId),
        ];
        for (const itemId of itemRefs) if (!this.data._items.has(itemId)) throw new RegistryError(`Shop ${shop.id} 的 Entry ${entry.id} 引用了未定义的 Item "${itemId}"`);
      }
    }
  }

  tagNameForSpotTag(spotId: string, path: TagPath): string {
    return this.tagName(qualifyTagPath(path, this.data._spotTagModNames.get(spotId) ?? 'base'));
  }

  tagDescriptionForSpotTag(spotId: string, path: TagPath): string | undefined {
    return this.tagDescription(qualifyTagPath(path, this.data._spotTagModNames.get(spotId) ?? 'base'));
  }

  /** 精确命中再沿路径向上找 TagDef，返回最长匹配（含精确命中本身）。 */
  private resolveTagDef(path: TagPath): ResolvedTagDef | undefined {
    for (const key of this.tagAncestorKeys(path)) {
      const def = this.data._tagDefs.get(key);
      if (def) return def;
    }
    return undefined;
  }

  /** 校验已合并 Registry 中所有显式 Tag parent；应在完整启用集 merge 后调用。 */
  validateTagRefs(): void {
    const parents = new Map<string, string>();
    for (const [key, def] of this.data._tagDefs) {
      if (def.parent === undefined) continue;
      const parentKey = tagKey([def.parent]);
      if (!this.data._tagDefs.has(parentKey)) {
        throw new RegistryError(`Tag "${key}" references unknown parent: "${def.parent}"`);
      }
      if (parentKey === key) {
        throw new RegistryError(`Tag "${key}" cannot parent itself`);
      }
      parents.set(key, parentKey);
    }
    const visiting = new Set<string>();
    const visited = new Set<string>();
    const visit = (key: string): void => {
      if (visited.has(key)) return;
      if (visiting.has(key)) throw new RegistryError(`Tag parent cycle detected at "${key}"`);
      visiting.add(key);
      const parent = parents.get(key);
      if (parent) visit(parent);
      visiting.delete(key);
      visited.add(key);
    }
    for (const key of parents.keys()) visit(key);
  }

  private tagAncestorKeys(path: TagPath, defaultModName = this.data.currentPackModName): string[] {
    const keys: string[] = [];
    const visited = new Set<string>();
    let currentKey = tagKey(path, defaultModName);
    while (currentKey && !visited.has(currentKey)) {
      visited.add(currentKey);
      keys.push(currentKey);
      const def = this.data._tagDefs.get(currentKey);
      if (def?.parent !== undefined) {
        currentKey = tagKey([def.parent], defaultModName);
        continue;
      }
      const parsed = parseTagRef(currentKey);
      if (!parsed || parsed.path.length <= 1) break;
      currentKey = tagKey([`${parsed.modName}:${parsed.path.slice(0, -1).join('/')}`], defaultModName);
    }
    return keys;
  }

  tagKeysForTag(path: TagPath, defaultModName = 'base'): string[] {
    return this.tagAncestorKeys(path, defaultModName);
  }

  /**
   * Extra 全局常量树（数据包 extras 常量表深合并结果）。
   * 返回内部引用，调用方不得直接修改；查询请用 getExtra()。
   */
  get extras(): ExtraCompound { return this.data._extras; }

  /** 沿路径读取 Extra 全局常量；不存在返回 undefined。 */
  getExtra(path: ExtraPath): ExtraValue | undefined { return getAtPath(this.data._extras, path); }

  /** 查询 Init 下的所有 Area ID */
  areasOfInit(initId: string): string[] { return [...(this.data._areasByInit.get(initId) ?? [])]; }
  /** 查询 Area 下的所有 Spot ID */
  spotsOfArea(areaId: string): string[] { return [...(this.data._spotsByArea.get(areaId) ?? [])]; }
  /** 查询 Init 下所有 Area 覆盖的 Spot ID（隔离于其他 Init） */
  spotsOfInit(initId: string): string[] {
    return this.areasOfInit(initId).flatMap(areaId => this.spotsOfArea(areaId));
  }

  /**
   * 查询拥有指定标签（含其 child，前缀匹配）的所有 Spot ID。
   * @param tag 查询标签路径，如 tagPath('office') 命中 office 与 office/*。
   * @param overrides 运行时 tag 增撤覆盖（PlayerState.spotTagOverrides）；缺省只查声明。
   */
  spotsWithTag(tag: TagPath, overrides?: Record<string, SpotTagOverride>): string[] {
    const key = tagKey(tag);
    const result = new Set(this.data._spotsByTag.get(key) ?? []);
    // 运行时新增的 tag 不在声明索引里：按覆盖表补齐（含其前缀命中）
    for (const [spotId, override] of Object.entries(overrides ?? {})) {
      for (const added of override.added) {
        if (this.tagAncestorKeys(added).includes(key)) result.add(spotId);
      }
    }
    // 声明索引命中可能已被运行时撤出；按有效 tags 前缀匹配复核
    return [...result].filter(spotId => this.effectiveSpotTags(spotId, overrides)
      .some(t => this.tagAncestorKeys(t, this.data._spotTagModNames.get(spotId) ?? this.data.currentPackModName).includes(key)));
  }

  /**
   * Spot 的有效 tags = 声明 tags + 运行时新增 − 运行时撤出。
   * 纯查询：Registry 恒只读，运行时增撤经 mutations 落 PlayerState.spotTagOverrides（docs-824/08 T6）。
   */
  effectiveSpotTags(spotId: string, overrides?: Record<string, SpotTagOverride>): TagPath[] {
    const spot = this.data._spots.get(spotId);
    if (!spot) return [];
    const override = overrides?.[spotId];
    const defaultModName = this.data._spotTagModNames.get(spotId) ?? this.data.currentPackModName;
    const removed = new Set((override?.removed ?? []).map(path => tagKey(path)));
    const out: TagPath[] = [];
    for (const t of spot.tags ?? []) {
      if (!removed.has(tagKey(t, defaultModName))) out.push(qualifyTagPath(t, defaultModName));
    }
    for (const t of override?.added ?? []) {
      if (!removed.has(tagKey(t))) out.push(t);
    }
    return out;
  }

  private validateWorldId(id: string, expectedType: 'init' | 'area' | 'area-map' | 'graph', ownerModName: string, label: string): void {
    if (!/^[a-z0-9-]+$/.test(ownerModName)) {
      throw new RegistryError(`${label} owner Mod "${ownerModName}" 格式无效`);
    }
    const parts = parseEntityId(id);
    if (!parts || parts.type !== expectedType) {
      throw new RegistryError(`${label} id "${id}" 不符合 mod:${expectedType}:id 格式`);
    }
    if (parts.mod !== ownerModName) {
      throw new RegistryError(`${label} id "${id}" 不属于 Mod "${ownerModName}"`);
    }
  }

  private validateInitCandidate(init: InitDef, ownerModName: string): void {
    this.validateWorldId(init.id, 'init', ownerModName, 'Init');
    const startStoryEntry = init.startStoryId ? this.data._activeStories.get(init.startStoryId) : undefined;
    if (init.startStoryId && !this.data._stories.has(init.startStoryId) && !startStoryEntry?.storyId) {
      throw new RegistryError(`Init "${init.id}" references unknown start story: "${init.startStoryId}"`);
    }
    validateDatapack({
      modName: ownerModName,
      name: 'runtime-init-mutation',
      version: '0',
      inits: [{ ...init, defaultAreas: [] }],
      areas: [],
      spots: [],
      enhancements: [],
      activeStories: [],
      passiveStories: [],
      stories: [],
      items: [],
      funcletDefs: [],
      characters: [],
    });
    for (const areaId of init.defaultAreas) {
      const area = this.data._areas.get(areaId);
      if (!area) throw new RegistryError(`Init "${init.id}" references unknown default area: "${areaId}"`);
      if (area.initId !== init.id) {
        throw new RegistryError(`Init "${init.id}" 的默认区域 "${areaId}" 不属于该 Init`);
      }
    }
  }

  private validateAreaCandidate(area: AreaDef, ownerModName: string): void {
    this.validateWorldId(area.id, 'area', ownerModName, 'Area');
    if (area.navigationMapId !== undefined && !areaOnly(this.data._areaMaps.get(area.navigationMapId))) {
      throw new RegistryError(`Area "${area.id}" navigationMapId 引用不存在的区域地图`);
    }
    validateDatapack({
      modName: ownerModName,
      name: 'runtime-area-mutation',
      version: '0',
      inits: [],
      areas: [{ ...area, defaultSpots: [], adjacentAreaIds: [] }],
      spots: [],
      enhancements: [],
      activeStories: [],
      passiveStories: [],
      stories: [],
      items: [],
      funcletDefs: [],
      characters: [],
    }, { initIds: new Set(this.data._inits.keys()) });
    const init = this.data._inits.get(area.initId);
    if (!init) throw new RegistryError(`Area "${area.id}" references unknown init: "${area.initId}"`);
    for (const spotId of area.defaultSpots) {
      const spot = this.data._spots.get(spotId);
      if (!spot) throw new RegistryError(`Area "${area.id}" references unknown default spot: "${spotId}"`);
      if (spot.areaId !== area.id) throw new RegistryError(`Area "${area.id}" 的默认 Spot "${spotId}" 不属于该 Area`);
    }
    for (const adjacentId of area.adjacentAreaIds ?? []) {
      if (adjacentId === area.id) throw new RegistryError(`Area "${area.id}" 不能与自身相邻`);
      const adjacent = this.data._areas.get(adjacentId);
      if (!adjacent) throw new RegistryError(`Area "${area.id}" references unknown adjacent area: "${adjacentId}"`);
      if (adjacent.initId !== area.initId) throw new RegistryError(`Area "${area.id}" 的邻接区域必须属于同一 Init`);
    }
    void init;
  }

  private addAreaToIndex(area: AreaDef, index?: number): void {
    const areaIds = this.data._areasByInit.get(area.initId);
    if (!areaIds) {
      this.data._areasByInit.set(area.initId, [area.id]);
      return;
    }
    if (index === undefined || index < 0 || index >= areaIds.length) areaIds.push(area.id);
    else areaIds.splice(index, 0, area.id);
  }

  private removeAreaFromIndex(area: AreaDef): number {
    const areaIds = this.data._areasByInit.get(area.initId);
    if (!areaIds) return -1;
    const index = areaIds.indexOf(area.id);
    const remaining = areaIds.filter(id => id !== area.id);
    if (remaining.length === 0) this.data._areasByInit.delete(area.initId);
    else this.data._areasByInit.set(area.initId, remaining);
    return index;
  }

  private validateSpotOwner(ownerModName: string): void {
    if (!/^[a-z0-9-]+$/.test(ownerModName)) {
      throw new RegistryError(`Spot owner Mod "${ownerModName}" 格式无效`);
    }
  }

  private validateSpotId(spotId: string, ownerModName: string): void {
    const parts = parseEntityId(spotId);
    if (!parts || parts.type !== 'spot') {
      throw new RegistryError(`Spot id "${spotId}" 不符合 mod:spot:id 格式`);
    }
    if (parts.mod !== ownerModName) {
      throw new RegistryError(`Spot id "${spotId}" 不属于 Mod "${ownerModName}"`);
    }
  }

  private validateSpotCandidate(spot: SpotDef, ownerModName: string): void {
    this.validateSpotId(spot.id, ownerModName);
    if (!this.data._areas.has(spot.areaId)) {
      throw new RegistryError(`Spot "${spot.id}" references unknown area: "${spot.areaId}"`);
    }
    validateDatapack({
      modName: ownerModName,
      name: 'runtime-spot-mutation',
      version: '0',
      inits: [],
      areas: [],
      spots: [spot],
      enhancements: [],
      activeStories: [],
      passiveStories: [],
      stories: [],
      items: [],
      funcletDefs: [],
      characters: [],
    }, {
      initIds: new Set(this.data._inits.keys()),
      areaIds: new Set(this.data._areas.keys()),
    });
    this.validateSpotFunctionalityRefs('Spot '+spot.id,spot.functionalities);
  }

  /** Author declarations resolve one concrete host in the same pack and a legal existing operation. */
  validateProvidedFunctionality(grant:import('../../engine/contracts/provided-functionality').ProvidedFunctionality,sourceMod?:string):void{
    const {host,definition}=grant;
    const fail=(text:string):never=>{throw new RegistryError('提供功能 '+definition.id+'：'+text);};
    if(host.kind==='spot'){
      if(!this.spots.has(host.id))fail('未知设施 '+host.id);
      if(sourceMod&&this.spotOwnerOf(host.id)!==sourceMod)fail('暂不支持跨包提供设施功能');
      if(!spotProvidedFunctionKinds.some(k=>k===definition.kind))fail('不允许提供持续生产功能');
      const fn=definition as SpotFunctionalityDef;
      if(fn.requiresOwned!==undefined&&typeof fn.requiresOwned!=='boolean')fail('requiresOwned 不合法');
      if(fn.condition&&!isWorldCondition(fn.condition))fail('功能条件不合法');
      const issue=findClickYieldIssue([fn],'spot');if(issue)fail(issue.message);
      if(fn.kind==='clickYield'&&!this.resourceDefinitions.has(fn.resource??''))fail('未知采集资源');
      this.validateSpotFunctionalityRefs(host.id,[fn]);return;
    }
    const map=this.areaMaps.get(host.mapId);
    if(!map||map.nodes.filter(n=>n.id===host.nodeId).length!==1)fail('未知或重复地图节点 '+host.mapId+'/'+host.nodeId);
    if(sourceMod&&this.data._areaMapSourceModNames.get(host.mapId)!==sourceMod)fail('暂不支持跨包提供地图功能');
    const fn=definition as import('../contracts/area-map').AreaMapNodeFunction;
    const kinds:readonly string[]=areaMapFunctionKinds[map!.type==='atlas'?'atlas':'area'];
    if(!kinds.includes(fn.kind))fail('功能不适用于地图类型');
    if(fn.condition&&!isWorldCondition(fn.condition))fail('功能条件不合法');
    const owner=areaMapOwner(this.areaMaps,this.areas,host.mapId);
    switch(fn.kind){
      case 'investigate':if(fn.label!==undefined&&(typeof fn.label!=='string'||!fn.label.trim())||!expandMapDiscovery(map!,fn.discovery))fail('调查名称或本图发现名单无效');break;
      case 'attemptAreaTravel':if(!owner||this.areas.get(fn.areaId)?.initId!==owner)fail('目标区域不属于本世界线');if(fn.travelMode&&fn.travelMode!=='route'&&fn.travelMode!=='mapDirect')fail('移动方式非法');break;
      case 'openMap':if(!owner||areaMapOwner(this.areaMaps,this.areas,fn.mapId)!==owner)fail('目标普通地图不属于本世界线');break;
      case 'selectInit':if(!this.inits.has(fn.initId))fail('未知世界线');break;
      case 'selectEnhancement':if(this.enhancements.get(fn.enhancementId)?.attachment?.kind!=='global')fail('目标不是全局强化');break;
    }
  }

  validateSpotFunctionalityRefs(host:string,functions:readonly SpotFunctionalityDef[]|undefined):void {
    for (const fn of functions??[]) {
      if(fn.kind==='shop'&&(!fn.shopId||!this.data._shops.has(fn.shopId)))throw new RegistryError(`${host} 的 shop Function ${fn.id} 引用了未定义的 Shop "${fn.shopId??''}"`);
      if (fn.kind !== 'mapEntry') continue;
      if (fn.mapEntryLabel !== undefined
        && (typeof fn.mapEntryLabel !== 'string' || fn.mapEntryLabel.trim().length === 0)) {
        throw new RegistryError(`${host} 的 mapEntry Function ${fn.id} 的 mapEntryLabel 必须是非空字符串`);
      }
      if (!fn.mapId || !this.data._maps.has(fn.mapId)) {
        throw new RegistryError(`${host} 的 mapEntry Function ${fn.id} 引用了未定义的 Map "${fn.mapId ?? ''}"`);
      }
    }
  }

  /** 登记某 Spot 的某 Tag 的所有前缀（父含子）——数据包加载时建立声明索引用。 */
  private indexSpotTag(spotId: string, tag: TagPath, defaultModName = this.data._spotTagModNames.get(spotId) ?? this.data.currentPackModName): void {
    for (const key of this.tagAncestorKeys(tag, defaultModName)) {
      if (!this.data._spotsByTag.has(key)) this.data._spotsByTag.set(key, new Set());
      this.data._spotsByTag.get(key)!.add(spotId);
    }
  }

  private addSpotToIndexes(spot: SpotDef, ownerModName: string, areaIndex?: number): void {
    const spotIds = this.data._spotsByArea.get(spot.areaId);
    if (!spotIds) {
      this.data._spotsByArea.set(spot.areaId, [spot.id]);
    } else if (areaIndex === undefined || areaIndex < 0 || areaIndex >= spotIds.length) {
      spotIds.push(spot.id);
    } else {
      spotIds.splice(areaIndex, 0, spot.id);
    }
    for (const tag of spot.tags ?? []) this.indexSpotTag(spot.id, tag, ownerModName);
  }

  private removeSpotFromIndexes(spot: SpotDef, ownerModName: string): number {
    const spotIds = this.data._spotsByArea.get(spot.areaId);
    let areaIndex = -1;
    if (spotIds) {
      areaIndex = spotIds.indexOf(spot.id);
      const remaining = spotIds.filter(id => id !== spot.id);
      if (remaining.length === 0) this.data._spotsByArea.delete(spot.areaId);
      else this.data._spotsByArea.set(spot.areaId, remaining);
    }

    for (const tag of spot.tags ?? []) {
      for (const key of this.tagAncestorKeys(tag, ownerModName)) {
        const spotSet = this.data._spotsByTag.get(key);
        if (!spotSet) continue;
        spotSet.delete(spot.id);
        if (spotSet.size === 0) this.data._spotsByTag.delete(key);
      }
    }
    return areaIndex;
  }

  private rebuildSpotTagIndex(): void {
    this.data._spotsByTag.clear();
    for (const spot of this.data._spots.values()) {
      for (const tag of spot.tags ?? []) this.indexSpotTag(spot.id, tag);
    }
  }


  /**
   * Seal effective definitions, ownership and order after successful validation.
   * Table steps and their closures are never copied. Every installation gets its own
   * nested values and index containers; retained Registry views keep Map identity.
   */
  captureInstallation() {
    const material = structuredClone(this.data);
    return {
      bind: (target: Registry) => target.bindInstallation(structuredClone(material)),
      facts: () => Registry.installationFacts(material),
      mergedDefinition: (table: string, key: string): unknown => {
        switch (table) {
          case 'gearConfig': return structuredClone(material._gearConfig);
          case 'characterPersistConfig': return structuredClone(material._characterPersistConfig);
          case 'affectionConfig': return structuredClone(material._affectionConfig);
          case 'extras': return structuredClone(getAtPath(material._extras, key));
          default: return undefined;
        }
      },
    };
  }

  /** A detached JSON digest input preserves every effective table and index order. */
  private static installationFacts(data: Registry['data']): Record<string, unknown> {
    const encode = (value: unknown): unknown => {
      if (value instanceof Map) return [...value].map(([id, row]) => [id, encode(row)]);
      if (value instanceof Set) return [...value].map(encode);
      return structuredClone(value);
    };
    return Object.fromEntries(Object.entries(data).map(([key, value]) => [key, encode(value)]));
  }

  private bindInstallation(next: Registry['data']): void {
    for (const key of Object.keys(next) as Array<keyof Registry['data']>) {
      const current = this.data[key];
      const value = next[key];
      if (current instanceof Map && value instanceof Map) {
        current.clear();
        for (const [id, row] of value) (current as Map<unknown, unknown>).set(id,
          key === '_resourceDefinitions' ? Object.freeze(row) : row);
      } else if (current instanceof Set && value instanceof Set) {
        current.clear();
        for (const row of value) (current as Set<unknown>).add(row);
      } else {
        this.setInstallationField(key, next[key]);
      }
    }
  }

  private setInstallationField<K extends keyof Registry['data']>(key: K, value: Registry['data'][K]): void {
    this.data[key] = value;
  }

  /** 加载并验证数据包 */
  load(datapack: Datapack, buildLocations?: RegistryBuildLocations): void {
    this.validate(datapack, buildLocations);
    this.data.currentPackModName = datapack.modName ?? 'base';
    const incomingTagKeys = new Set<string>();
    for (const tag of datapack.tags ?? []) {
      const key = tagKey([tag.id], this.data.currentPackModName);
      if (incomingTagKeys.has(key) || (this.data._tagDefs.has(key) && this.data._tagDefSources.get(key) !== this.data.currentPackModName)) {
        throw new RegistryError(`Duplicate canonical tag id: "${key}"`);
      }
      incomingTagKeys.add(key);
    }
    this.data._loadedModNames.add(this.data.currentPackModName);
    this.merge(datapack.areaMaps?{...datapack,areaMaps:datapack.areaMaps.map(normalizeAreaMap)}:datapack);
    for (const tag of datapack.tags ?? []) this.data._tagDefSources.set(tagKey([tag.id], this.data.currentPackModName), this.data.currentPackModName);
  }

  /** 使用当前注册表的已知 Init / Area 校验一个待合并数据包，不改变注册表。 */
  validate(datapack: Datapack, buildLocations?: RegistryBuildLocations): void {
    this.validateDefinitions(datapack, false, buildLocations);
    validateThemeDeclarations(datapack, this.data._themes, this.colorGroups);
    validateStoryDirectories(datapack, this.data._storyDirectories,
      buildLocations?.initIds ?? new Set(this.inits.keys()), this.data._storyDirectoryCharacterMods,
      new Set(this.pics.keys()), new Set(this.themeDesigns.keys()));
  }

  private validateDefinitions(datapack: Datapack, completeStoryTables = false, buildLocations?: RegistryBuildLocations): void {
    if(datapack.areaMaps)datapack={...datapack,areaMaps:datapack.areaMaps.map(normalizeAreaMap)};
    validateDatapack(datapack, {
      initIds: buildLocations?.initIds ?? new Set(this.data._inits.keys()),
      spotIds: buildLocations?.spotIds ?? new Set(this.data._spots.keys()),
      areaIds: buildLocations?.areaIds ?? new Set(this.data._areas.keys()),
      deferDefaultSpots: Boolean(buildLocations),
      ...(completeStoryTables ? {} : {
        storyEntryIds: new Set(this.storyEntries.keys()), storyEntries: this.storyEntries,
        passivePools: this.passivePools, storyIds: new Set(this.stories.keys()), storyDocuments: this.stories,
      }),
      characterVariantIds: new Set(this.characterVariants.keys()),
      npcIds: new Set(this.npcs.keys()),
      milestoneIds: new Set(this.data._milestones.keys()),
      milestoneListeners: this.data._milestoneListeners,
      achievements: this.data._achievements,
      characterIds: new Set<string>(this.data._characters.keys()),
      itemTypes: new Map(Array.from(this.data._items, ([id, item]) => [id, item.type] as const)),
      gearIds:new Set(this.gears.keys()),
      skillIds:new Set([...this.characterVariants.values()].flatMap(variant=>(variant.progression?.skills??[]).map(skill=>skill.id))),
    });
  }

  themeDeclarationSource(type:string,id:string):{modName:string;version:string}|undefined {
    const source=this.data._themeDeclarationSources.get(type+':'+id);
    return source?{...source}:undefined;
  }

  get loadedModNames(): ReadonlySet<string> { return this.data._loadedModNames; }

  /** 清空所有注册数据（遍历表步骤清单，与 merge 共用同一清单） */
  clear(): void {
    for (const step of this.tableSteps) step.clear();
    this.data._tagOwnerModNames.clear();
    this.data._themeDeclarationSources.clear();
    this.data._ruleOwnerModNames.clear();
    this.data._loadedModNames = new Set(['base']);
  }


  /** 合并数据包到注册表（遍历表步骤清单，与 clear 共用同一清单） */
  private merge(dp: Datapack): void {
    for (const step of this.tableSteps) step.merge(dp);
    const source={modName:dp.modName??'base',version:dp.version};
    for (const item of dp.items) this.data._ruleOwnerModNames.set('item:'+item.id,source.modName);
    for (const trigger of dp.triggerDefs ?? []) {
      const id = effectiveGlobalTriggerId(trigger);
      this.data._ruleOwnerModNames.set('trigger:'+id,source.modName);
    }
    const themeTables=[['init',dp.inits],['area',dp.areas],['variant',dp.characterVariants],['enhancement',dp.enhancements],
      ['color-group',dp.colorGroups],['theme-design',dp.themeDesigns],['color-equipment',dp.colorEquipments],['spot',dp.spots],['shop',dp.shops]] as const;
    for(const [kind,items] of themeTables)for(const item of items??[])this.data._themeDeclarationSources.set(kind+':'+item.id,source);
    for (const theme of dp.themes ?? []) this.data._themeDeclarationSources.set('theme:'+theme.id, source);
    for (const view of dp.views ?? []) this.data._themeDeclarationSources.set('view:'+view.id, source);
    this.projectResolvedThemes(false);

    for (const table of [
      dp.inits, dp.areas, dp.spots, dp.enhancements, dp.passiveStories,
      dp.activeStories, dp.characters, dp.characterVariants, dp.npcs,
    ]) {
      for (const entity of table ?? []) {
        if ('tags' in entity && entity.tags) this.data._tagOwnerModNames.set(entity.id, this.data.currentPackModName);
      }
    }
  }

  private projectResolvedThemes(strict:boolean):void {
    const resolvedThemes=resolveThemeDeclarations(this.data._themes,this.colorGroups,strict);
    this.data._resolvedThemes.clear();for(const [id,row] of resolvedThemes)this.data._resolvedThemes.set(id,row);
    // Re-resolve previous references too, so a later winning declaration is observed by every consumer.
    for (const table of themeOwnerTables) {
      const rows = this.data[('_'+table) as '_inits'] as Map<string, InitDef>;
      for (const [id, row] of rows) {
        const resolved = projectThemeOwner(row, this.themes);
        if (resolved !== row) rows.set(id, resolved);
      }
    }
  }

  itemOwnerOf(id: string): string | undefined { return this.data._ruleOwnerModNames.get('item:'+id); }
  enhancementOwnerOf(id: string): string | undefined { return this.data._themeDeclarationSources.get('enhancement:'+id)?.modName; }
  colorEquipmentOwnerOf(id: string): string | undefined { return this.data._themeDeclarationSources.get('color-equipment:'+id)?.modName; }
  storyEntryOwnerOf(id: string): string | undefined { return this.data._storyDirectoryEntryMods.get(id); }
  triggerOwnerOf(id: string): string | undefined { return this.data._ruleOwnerModNames.get('trigger:'+id); }

  tagOwnerOf(entityId: string): string { return this.data._tagOwnerModNames.get(entityId) ?? 'base'; }

  tagKeyForSpotTag(spotId: string, path: TagPath): string {
    return tagKey(path, this.data._spotTagModNames.get(spotId) ?? this.data.currentPackModName);
  }
}
