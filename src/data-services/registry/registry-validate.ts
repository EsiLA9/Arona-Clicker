import { validatePlayDeclarations } from '../validation/play-view';
import {spotFunctionalityKinds} from '../contracts/world';
import {functionalityIdIssue} from '../../engine/contracts/functionality-identity';
import { normalizeAffectorRule } from '../../engine/contracts/affector-normalize';
import type { AffectorBundle, WearableAffectorDeclaration } from '../../engine/contracts/affector';
import { validateFieldTripMap } from '../validation/field-trip';
import { RegistryError } from '../validation/registry-error';
import { isRecord } from '../validation/plain-record';
import { validateCommandEffects, validateMilestoneListenerEffects } from '../validation/datapack-effect-declarations';
import { validateStoryDeclarations, type StoryDeclarationReferences } from '../validation/story-declarations';

export { RegistryError };

import { findClickYieldIssue } from '../contracts/click-yield';
import type { AchievementDef, Datapack, MilestoneListenerDef } from '../contracts/datapack';
import { retiredGameplayIssue } from '../validation/retired-gameplay';
// ============================================================
// data-services/registry-validate.ts — 数据包静态校验（纯函数）
// 从 registry.ts 拆出：只读检查 Datapack，不触碰注册表实例状态。
// 校验项：ID 唯一性、引用完整性（init/area/spot/story）、Extra 合法性。
// ============================================================

import type { ExtraValue } from '../../engine/types/extra';
import { parsePicId,isZipPicSrc,safePictureUrl } from '../contracts/pic';
import { isTagRef } from '../../engine/core/tag';
import type { TagPath } from '../../engine/core/tag';
import { parseEntityId, validateEntityId } from '../../engine/core/entity-id';
import { assertValidExtra } from '../../engine/extra/extra-validate';
import { expandFlatKeys } from '../../engine/extra/extra-merge';
import { ExtraError } from '../../engine/extra/extra-core';
import type { EntityPresentationDef } from '../contracts/entity-presentation';
import { validateAreaMapShapes } from './area-map-validation';
import { isWorldCondition, validateWorldReveal } from './world-reveal-validation';
import type { ItemDef } from '../contracts/item';

/**
 * 三段式 id 校验：formatOnly = true 时只查格式，否则同时校验 typeName 已登记。
 * 当前规则与数据契约见 docs/docs-830/02-data-and-state/datapack-and-registry.md。
 */
const checkEntityIds = (
  items: { id: string }[] | undefined,
  expectedType: string,
  label: string,
  formatOnly = false,
) => {
  if (!items) return;
  for (const item of items) {
    const issue = validateEntityId(item.id);
    if (issue === 'format') {
      throw new RegistryError(
        `${label} id "${item.id}" 不符合三段式格式 modName:typeName:idName（段字符集 [a-z0-9-_]）`,
      );
    }
    if (formatOnly || issue === null) continue;
    throw new RegistryError(
      `${label} id "${item.id}" 的 typeName 段须为 "${expectedType}"（注册表见 core/entity-id.ts ENTITY_TYPES）`,
    );
  }
};

/** Operation tables require the exact registered typeName for their own definition table. */
const checkExpectedEntityType = (items: { id: string }[] | undefined, expectedType: string, label: string): void => {
  for (const item of items ?? []) {
    if (parseEntityId(item.id)?.type !== expectedType) {
      throw new RegistryError(`${label} id "${item.id}" 的 typeName 段须为 "${expectedType}"`);
    }
  }
};

const PRESENTATION_OPTION_ID = /^[a-z0-9][a-z0-9_-]*$/;
const CONDITION_COMPARATORS = new Set(['==', '!=', '>=', '<=', '>', '<']);
function isCondition(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return typeof value.target === 'string'
    && typeof value.key === 'string'
    && typeof value.comparator === 'string'
    && CONDITION_COMPARATORS.has(value.comparator)
    && typeof value.value === 'number'
    && Number.isFinite(value.value);
}

function isConditionExpression(value: unknown): boolean {
  if (isCondition(value)) return true;
  if (!isRecord(value) || (value.type !== 'AND' && value.type !== 'OR') || !Array.isArray(value.conditions)) return false;
  return value.conditions.length > 0 && value.conditions.every(isConditionExpression);
}

function checkEntityPresentation(items: Array<{ id: string; presentation?: EntityPresentationDef }> | undefined, label: string): void {
  for (const item of items ?? []) {
    const presentation = item.presentation;
    if (presentation === undefined) continue;
    const base = presentation.default as unknown as Record<string, unknown> | undefined;
    if (!isRecord(base) || (base.name !== undefined && (typeof base.name !== 'string' || !base.name.length)) || (base.description !== undefined && typeof base.description !== 'string')) {
      throw new RegistryError(`${label} "${item.id}" 的 presentation.default 覆写字段类型错误`);
    }
    if (base?.theme !== undefined && !isRecord(base.theme)) {
      throw new RegistryError(`${label} "${item.id}" 的 presentation.default.theme 必须是对象`);
    }
    if (presentation.additions === undefined) continue;
    if (!Array.isArray(presentation.additions)) {
      throw new RegistryError(`${label} "${item.id}" 的 presentation.additions 必须是数组`);
    }
    const ids = new Set<string>();
    for (const [index, option] of presentation.additions.entries()) {
      const optionValue = option as unknown as Record<string, unknown>;
      if (!isRecord(optionValue)) throw new RegistryError(`${label} "${item.id}" 的 presentation.additions[${index}] 必须是对象`);
      const optionId = optionValue.id;
      if (typeof optionId !== 'string' || !PRESENTATION_OPTION_ID.test(optionId)) {
        throw new RegistryError(`${label} "${item.id}" 的 presentation option ID "${String(optionId)}" 非法`);
      }
      if (ids.has(optionId)) throw new RegistryError(`${label} "${item.id}" 的 presentation option ID 重复："${optionId}"`);
      ids.add(optionId);
      if (typeof optionValue.label !== 'string' || optionValue.label.length === 0) {
        throw new RegistryError(`${label} "${item.id}" 的 presentation option "${optionId}" 缺少非空 label`);
      }
      const override = optionValue.override;
      if (!isRecord(override)) throw new RegistryError(`${label} "${item.id}" 的 presentation option "${optionId}" 缺少 override 对象`);
      const overrideKeys = Object.keys(override);
      const allowedKeys = new Set(['name', 'description', 'theme', 'themeId']);
      if (overrideKeys.length === 0 || overrideKeys.some(key => !allowedKeys.has(key))) {
        throw new RegistryError(`${label} "${item.id}" 的 presentation option "${optionId}" override 只能覆盖 name、description、theme，且至少一项`);
      }
      if (override.name !== undefined && typeof override.name !== 'string') {
        throw new RegistryError(`${label} "${item.id}" 的 presentation option "${optionId}" name 覆盖必须是字符串`);
      }
      if (override.description !== undefined && typeof override.description !== 'string') {
        throw new RegistryError(`${label} "${item.id}" 的 presentation option "${optionId}" description 覆盖必须是字符串`);
      }
      if (override.theme !== undefined && !isRecord(override.theme)) {
        throw new RegistryError(`${label} "${item.id}" 的 presentation option "${optionId}" theme 覆盖必须是对象`);
      }
      if (optionValue.availableWhen !== undefined && !isConditionExpression(optionValue.availableWhen)) {
        throw new RegistryError(`${label} "${item.id}" 的 presentation option "${optionId}" availableWhen 非法`);
      }
    }
  }
}

/** 校验数据包；非法即抛 RegistryError。 */
export interface DatapackValidationContext extends StoryDeclarationReferences {
  readonly npcIds?: ReadonlySet<string>;
  readonly initIds?:ReadonlySet<string>;
  readonly characterIds?:ReadonlySet<string>;
  readonly gearIds?:ReadonlySet<string>;
  readonly skillIds?:ReadonlySet<string>;
  readonly itemTypes?: ReadonlyMap<string, ItemDef['type']>;
  readonly spotIds?: ReadonlySet<string>;
  readonly areaIds?: ReadonlySet<string>;
  /** A strict prepared build validates membership and ownership after all selected definitions merge. */
  readonly deferDefaultSpots?: boolean;
  readonly storyEntryIds?: ReadonlySet<string>;
  readonly milestoneIds?: ReadonlySet<string>;
  readonly milestoneListeners?: ReadonlyMap<string, MilestoneListenerDef>;
  readonly achievements?: ReadonlyMap<string, AchievementDef>;
}

export function validateDatapack(dp: Datapack, context: DatapackValidationContext = {}): void {
  const retired = retiredGameplayIssue(dp);
  if (retired) throw new RegistryError(retired);
  validateAreaMapShapes(dp.areaMaps, message => { throw new RegistryError(`[${dp.modName ?? dp.name}] ${message}`); });
  for (const area of dp.areas ?? []) {
    if (area.quickPassage !== undefined && typeof area.quickPassage !== 'boolean') throw new RegistryError(`Area "${area.id}" quickPassage 必须是布尔值`);
    validateWorldReveal(area.reveal, `Area "${area.id}" reveal`, message => { throw new RegistryError(message); });
    if (area.enterCondition !== undefined && !isWorldCondition(area.enterCondition)) throw new RegistryError(`Area "${area.id}" enterCondition 必须是有效条件`);
    if (area.onVisitReveal !== undefined && (!Array.isArray(area.onVisitReveal) || area.onVisitReveal.some(target => !['existence', 'name', 'utility', 'condition'].includes(target)))) throw new RegistryError(`Area "${area.id}" onVisitReveal 含非法信息面`);
  }
  if (dp.modName !== undefined && !/^[a-z0-9-]+$/.test(dp.modName)) {
    throw new RegistryError(`Datapack modName "${dp.modName}" 格式无效`);
  }
  // 检查 ID 唯一性
  const checkDup = <T extends { id: string }>(items: T[], label: string) => {
    const seen = new Set<string>();
    for (const item of items) {
      if (seen.has(item.id)) {
        throw new RegistryError(`Duplicate ${label} id: "${item.id}"`);
      }
      seen.add(item.id);
    }
  };

  checkDup(dp.inits, 'init');
  checkDup(dp.areas, 'area');
  checkDup(dp.spots, 'spot');
  if (dp.maps) checkDup(dp.maps, 'map');
  checkDup(dp.enhancements, 'enhancement');
  checkDup(dp.stories, 'story');
  checkDup(dp.activeStories, 'active story entry');
  checkDup(dp.passiveStories, 'passive story entry');
  checkDup(dp.items, 'item');
  if (dp.shops) checkDup(dp.shops, 'shop');
  if (dp.dropTables) checkDup(dp.dropTables, 'drop table');
  if (dp.milestones) checkDup(dp.milestones, 'milestone');
  if (dp.milestoneListeners) checkDup(dp.milestoneListeners, 'milestone listener');
  if (dp.achievements) checkDup(dp.achievements, 'achievement');
  if (dp.funcletDefs) checkDup(dp.funcletDefs, 'funclet');
  if (dp.characters) checkDup(dp.characters, 'character');
  if (dp.characterVariants) checkDup(dp.characterVariants, 'character variant');
  if (dp.resourceDefinitions) {
    checkDup(
      dp.resourceDefinitions.map(rd => ({ id: rd.resourceId })),
      'resource display',
    );
    for (const rd of dp.resourceDefinitions) {
      if (!rd.resourceId) {
        throw new RegistryError('Resource definition entry missing resourceId');
      }
      if (rd.wallet !== undefined && rd.wallet !== 'Global' && rd.wallet !== 'InitRun') {
        throw new RegistryError(`resourceDefinitions[${rd.resourceId}].wallet must be Global or InitRun`);
      }
    }
  }
  if (dp.tags) {
    checkDup(dp.tags, 'tag');
    for (const t of dp.tags) {
      if (!t.id) {
        throw new RegistryError('Tag def missing id');
      }
      if (t.id.includes(':') && !isTagRef(t.id)) {
        throw new RegistryError(`Tag id "${t.id}" 不符合 modName:tagPath 格式`);
      }
      if (t.parent !== undefined && !isTagRef(t.parent)) {
        throw new RegistryError(`Tag "${t.id}" 的 parent 必须是完整 TagRef`);
      }
    }
  }
  checkTaggedItems(dp.inits, 'Init');
  checkTaggedItems(dp.areas, 'Area');
  checkTaggedItems(dp.spots, 'Spot');
  checkTaggedItems(dp.enhancements, 'Enhancement');
  checkTaggedItems(dp.activeStories, 'Active story entry');
  checkTaggedItems(dp.passiveStories, 'Passive story entry');
  checkTaggedItems(dp.passivePools, 'Passive pool');
  checkTaggedItems(dp.characters, 'Character');
  checkEntityPresentation(dp.inits, 'Init');
  checkEntityPresentation(dp.areas, 'Area');
  checkEntityPresentation(dp.spots, 'Spot');
  checkEntityPresentation(dp.enhancements, 'Enhancement');
  checkEntityPresentation(dp.characterVariants, 'CharacterVariant');
  const bundles: Array<{ path:string; bundle:AffectorBundle }> = [];
  const collectBundles = (path:string, values:readonly WearableAffectorDeclaration[] | undefined, groups?:boolean) => {
    if (values === undefined) return;
    if (!Array.isArray(values)) throw new RegistryError(path+' 必须是规则组数组');
    for (const [index,declaration] of values.entries()) {
      let bundle: AffectorBundle;
      try {
        if (groups === true && !('affectors' in declaration) || groups === false && 'affectors' in declaration) throw new Error('InvalidAffectorGroupField');
        bundle = normalizeAffectorRule(declaration);
      }
      catch(error) { throw new RegistryError(path+'['+index+']：'+(error instanceof Error ? error.message : String(error))); }
      bundles.push({path:path+'['+index+']',bundle});
    }
  };
  if ('affectorPacks' in dp) throw new RegistryError('独立 affectorPacks 表已退役，请使用所属实体的规则组');
  for (const row of [...dp.enhancements,...dp.items]) {
    if ('affectorPackIds' in row) throw new RegistryError(row.id+' 的 affectorPackIds 已退役');
    collectBundles(row.id+'.affectors',row.affectors,false);
    collectBundles(row.id+'.affectorBundles',row.affectorBundles,true);
  }
  for (const row of dp.colorEquipments ?? []) collectBundles(row.id+'.whileEquipped',row.whileEquipped);
  for (const {path,bundle} of bundles) for (const entry of bundle.entries) {
    for (const modifier of entry.zoneModifiers ?? []) if (modifier.target.kind === 'tag') {
      checkTagPath(modifier.target.tag, path+' 的标签');
    }
  }
  if (dp.pics) {
    checkDup(dp.pics, 'pic');
    for (const p of dp.pics) {
      if (!p.id) throw new RegistryError('Pic def missing id');
      const parsed = parsePicId(p.id);
      if (!parsed) {
        throw new RegistryError(`Pic id "${p.id}" 不符合三段式格式（modName:typeName(pic):idName，中段须以 (pic) 结尾）`);
      }
      if(typeof p.src==='string'&&/^[a-z][a-z\d.+-]*:/i.test(p.src)&&!isZipPicSrc(p.src)&&!safePictureUrl(p.src))throw new RegistryError('Invalid Pic source: '+p.id);
      if (!p.src) {
        throw new RegistryError(`Pic "${p.id}" missing src`);
      }
    }
  }
  if (dp.charaProfiles) {
    checkDup(dp.charaProfiles, 'chara profile');    for (const cp of dp.charaProfiles) {
      if (!cp.names || cp.names.length === 0) {
        throw new RegistryError(`Chara profile "${cp.id}" name 表至少一条`);
      }
      for (const n of cp.names) {
        if (!n.id || !n.text) {
          throw new RegistryError(`Chara profile "${cp.id}" name 条目缺 id 或 text`);
        }
      }
      const nameIds = new Set(cp.names.map(n => n.id));
      if (cp.activeName !== undefined && !nameIds.has(cp.activeName)) {
        throw new RegistryError(`Chara profile "${cp.id}" activeName "${cp.activeName}" 不在 name 表`);
      }
      const avatarIds = new Set((cp.avatars ?? []).map(a => a.id));
      if (cp.activeAvatar !== undefined && !avatarIds.has(cp.activeAvatar)) {
        throw new RegistryError(`Chara profile "${cp.id}" activeAvatar "${cp.activeAvatar}" 不在 avatar 表`);
      }
      for (const a of cp.avatars ?? []) {
        if (!a.id || !a.pic) {
          throw new RegistryError(`Chara profile "${cp.id}" avatar 条目缺 id 或 pic`);
        }
        if (!parsePicId(a.pic)) {
          throw new RegistryError(`Chara profile "${cp.id}" avatar "${a.id}" 的 pic 非 PicId（须为 mod:type(pic):id，不得持有裸 URL）`);
        }
      }
    }
  }

  if (dp.colorGroups) checkDup(dp.colorGroups, 'color group');
  if (dp.colorEquipments) checkDup(dp.colorEquipments, 'color equipment');
  if (dp.gears) checkDup(dp.gears, 'gear');
  if (dp.favoriteItems) checkDup(dp.favoriteItems, 'favorite item');
  if (dp.uniqueWeapons) checkDup(dp.uniqueWeapons, 'unique weapon');
  if (dp.traits) checkDup(dp.traits, 'trait');

  // 三段式 id 规范校验（§2）：强校验表按表名核对 typeName；
  // story / character 域 S1b/c 归位前仅查格式。
  checkEntityIds(dp.inits, 'init', 'Init');
  checkEntityIds(dp.areas, 'area', 'Area');
  checkEntityIds(dp.spots, 'spot', 'Spot');
  checkEntityIds(dp.maps, 'map', 'Map');
  checkExpectedEntityType(dp.maps, 'map', 'Map');
  const fieldTripCharacters = new Set([...(context.characterIds ?? []), ...(dp.characters ?? []).map(character=>character.id)]);
  for (const map of dp.maps ?? []) {
    validateFieldTripMap(map, `Map "${map.id}"`, fieldTripCharacters,
      new Set([...(context.gearIds??[]), ...(dp.gears??[]).map(gear=>gear.id)]),
      new Set([...(context.skillIds??[]), ...(dp.characterVariants??[]).flatMap(variant=>(variant.progression?.skills??[]).map(skill=>skill.id))]));
  }
  checkEntityIds(dp.enhancements, 'enhancement', 'Enhancement');
  checkEntityIds(dp.items, 'item', 'Item');
  checkEntityIds(dp.shops, 'shop', 'Shop');
  checkEntityIds(dp.dropTables, 'droptable', 'Drop table');
  checkEntityIds(dp.milestones, 'milestone', 'Milestone');
  for (const milestone of dp.milestones ?? []) {
    if (parseEntityId(milestone.id)?.type !== 'milestone') {
      throw new RegistryError(`Milestone id "${milestone.id}" 的 typeName 段须为 "milestone"`);
    }
  }
  checkEntityIds(dp.milestoneListeners, 'milestone-listener', 'MilestoneListener');
  for (const listener of dp.milestoneListeners ?? []) {
    if (parseEntityId(listener.id)?.type !== 'milestone-listener') {
      throw new RegistryError(`MilestoneListener id "${listener.id}" 的 typeName 段须为 "milestone-listener"`);
    }
  }
  checkEntityIds(dp.achievements, 'achievement', 'Achievement');
  for (const achievement of dp.achievements ?? []) {
    if (parseEntityId(achievement.id)?.type !== 'achievement') {
      throw new RegistryError(`Achievement id "${achievement.id}" 的 typeName 段须为 "achievement"`);
    }
  }
  // 匿名 Trigger（id 缺省 / anon: 派生前缀）不参与三段式校验
  checkEntityIds(
    dp.triggerDefs?.filter(t => t.id !== undefined && !t.id.startsWith('anon:')) as { id: string }[] | undefined,
    'trigger',
    'Trigger',
  );
  checkEntityIds(dp.funcletDefs, 'funclet', 'Funclet');
  checkEntityIds(dp.passivePools, 'passivepool', 'Passive pool');
  checkEntityIds(dp.gachaPools, 'gachapool', 'Gacha pool');
  checkEntityIds(dp.cultivateCurves, 'cultivatecurve', 'Cultivate curve');
  checkEntityIds(dp.colorGroups, 'colorgroup', 'Color group');
  checkEntityIds(dp.colorEquipments, 'colorequipment', 'Color equipment');
  checkEntityIds(dp.gears, 'gear', 'Gear');
  checkEntityIds(dp.themeDesigns, 'themedesign', 'Theme design');
  checkEntityIds(dp.themes, 'theme', 'Theme');
  checkExpectedEntityType(dp.themes, 'theme', 'Theme');
  checkDup(dp.themes ?? [], 'theme');
  checkEntityIds(dp.views, 'view', 'Play view');
  checkExpectedEntityType(dp.views, 'view', 'Play view');
  checkDup(dp.views ?? [], 'view');
  validatePlayDeclarations(dp);
  checkEntityIds(dp.resourceDefinitions?.map(rd => ({ id: rd.resourceId })), 'resource', 'Resource definition');
  // story 三表强校验（S1b 落地）：本体 / 主动投放位 / 被动投放位各自中段归位；
  if (dp.npcs) checkDup(dp.npcs, 'NPC');
  for (const npc of dp.npcs ?? []) {
    if (parseEntityId(npc.id)?.type !== 'npc' || (dp.modName && parseEntityId(npc.id)?.mod !== dp.modName && !context.npcIds?.has(npc.id)) || typeof npc.name !== 'string' || !npc.name.trim()
      || (npc.avatar !== undefined && (typeof npc.avatar !== 'string' || !npc.avatar.trim()))
      || Object.keys(npc).some(key => !['id','name','avatar'].includes(key))) throw new RegistryError(`Invalid NPC: ${npc.id}`);
  }
  for (const variant of dp.characterVariants ?? []) {
    if (parseEntityId(variant.id)?.type !== 'variant' || (dp.modName && parseEntityId(variant.id)?.mod !== dp.modName && !context.characterVariantIds?.has(variant.id))) throw new RegistryError(`Invalid variant ID: ${variant.id}`);
  }
  checkEntityIds(dp.stories, 'story', 'Story');
  checkEntityIds(dp.activeStories, 'activestory', 'Active story entry');
  checkEntityIds(dp.passiveStories, 'passivestory', 'Passive story entry');

  // 检查引用完整性
  const initIds = new Set([...context.initIds ?? [], ...dp.inits.map(i => i.id)]);
  for (const story of dp.stories) {
    if (story.initId !== undefined && !initIds.has(story.initId)) {
      throw new RegistryError(`Story "${story.id}" references unknown Init: "${story.initId}"`);
    }
  }
  const areaIds = new Set([...context.areaIds ?? [], ...dp.areas.map(a => a.id)]);
  const storyEntryIds = new Set([
    ...context.storyEntryIds ?? [],
    ...dp.activeStories.map(entry => entry.id),
    ...dp.passiveStories.map(entry => entry.id),
  ]);
  for (const item of dp.items ?? []) {
    validateCommandEffects(item.useEffects, `Item "${item.id}" useEffects`, storyEntryIds);
    validateCommandEffects(item.pickupEffects, `Item "${item.id}" pickupEffects`, storyEntryIds);
  }
  for (const enhancement of dp.enhancements ?? []) if (enhancement.autoApply) {
    validateCommandEffects(enhancement.effects, `Enhancement "${enhancement.id}" effects`, storyEntryIds);
  }
  const milestoneIds = new Set([...context.milestoneIds ?? [], ...(dp.milestones ?? []).map(milestone => milestone.id)]);
  const listenersById = new Map(context.milestoneListeners ?? []);
  for (const listener of dp.milestoneListeners ?? []) listenersById.set(listener.id, listener);
  const achievementsById = new Map(context.achievements ?? []);
  for (const achievement of dp.achievements ?? []) achievementsById.set(achievement.id, achievement);

  for (const area of dp.areas) {
    if (!initIds.has(area.initId)) {
      throw new RegistryError(`Area "${area.id}" references unknown init: "${area.initId}"`);
    }
  }
  for (const spot of dp.spots) {
    if (!areaIds.has(spot.areaId)) {
      throw new RegistryError(`Spot "${spot.id}" references unknown area: "${spot.areaId}"`);
    }
    const duplicate=functionalityIdIssue(spot.functionalities);
    if(duplicate)throw new RegistryError(`Spot "${spot.id}" functionalities[${duplicate.index}].id 非法或重复：${duplicate.id}`);
    for(const [i,fn] of (spot.functionalities??[]).entries())if(!spotFunctionalityKinds.includes(fn.kind))throw new RegistryError(`Spot "${spot.id}" functionalities[${i}].kind 非法`);
    validateSpotPayments(spot);
    const issue = findClickYieldIssue(spot.functionalities, 'spot');
    if (issue) throw new RegistryError(`Spot "${spot.id}" functionalities[${issue.index}].${issue.field}: ${issue.message}`);
  }
  for (const init of dp.inits) {
    for (const aid of init.defaultAreas) {
      if (!areaIds.has(aid)) {
        throw new RegistryError(`Init "${init.id}" references unknown default area: "${aid}"`);
      }
    }
  }
  if (!context.deferDefaultSpots) for (const area of dp.areas) {
    for (const sid of area.defaultSpots) {
      const spotExists = dp.spots.some(s => s.id === sid);
      if (!spotExists) {
        throw new RegistryError(`Area "${area.id}" references unknown default spot: "${sid}"`);
      }
    }
  }
  const spotIds = new Set([...context.spotIds ?? [], ...dp.spots.map(s => s.id)]);
  for (const enhancement of dp.enhancements) {
    const host = enhancement.attachment;
    if (!(host?.kind === 'global' || host?.kind === 'area' && areaIds.has(host.areaId)
        || host?.kind === 'spot' && spotIds.has(host.spotId))) {
      throw new RegistryError(`Enhancement "${enhancement.id}" attachment 必须指定星图、有效 Area 或 Spot`);
    }
    const duplicate=functionalityIdIssue(enhancement.addsFunctionalities);
    if(duplicate)throw new RegistryError(`Enhancement "${enhancement.id}" addsFunctionalities[${duplicate.index}].id 非法或重复：${duplicate.id}`);
    for(const [i,fn] of (enhancement.addsFunctionalities??[]).entries())if(!spotFunctionalityKinds.includes(fn.kind))throw new RegistryError(`Enhancement "${enhancement.id}" addsFunctionalities[${i}].kind 非法`);
    const issue = findClickYieldIssue(enhancement.addsFunctionalities, 'enhancement');
    if (issue) throw new RegistryError(`Enhancement "${enhancement.id}" addsFunctionalities[${issue.index}].${issue.field}: ${issue.message}`);
  }
  const listenerByMilestone = new Map<string, string>();
  for (const listener of listenersById.values()) {
    if (!milestoneIds.has(listener.milestoneId)) {
      throw new RegistryError(`MilestoneListener "${listener.id}" references unknown milestone: "${listener.milestoneId}"`);
    }
    if (!areaIds.has(listener.areaId)) {
      throw new RegistryError(`MilestoneListener "${listener.id}" references unknown area: "${listener.areaId}"`);
    }
    const otherListenerId = listenerByMilestone.get(listener.milestoneId);
    if (otherListenerId && otherListenerId !== listener.id) {
      throw new RegistryError(`MilestoneListeners "${otherListenerId}" and "${listener.id}" reference the same Milestone "${listener.milestoneId}"`);
    }
    listenerByMilestone.set(listener.milestoneId, listener.id);
    validateMilestoneListenerEffects(listener);
  }
  const achievementByListener = new Map<string, string>();
  for (const achievement of achievementsById.values()) {
    if (!listenersById.has(achievement.listenerId)) {
      throw new RegistryError(`Achievement "${achievement.id}" references unknown MilestoneListener: "${achievement.listenerId}"`);
    }
    const otherAchievementId = achievementByListener.get(achievement.listenerId);
    if (otherAchievementId && otherAchievementId !== achievement.id) {
      throw new RegistryError(`Achievements "${otherAchievementId}" and "${achievement.id}" reference the same MilestoneListener "${achievement.listenerId}"`);
    }
    achievementByListener.set(achievement.listenerId, achievement.id);
  }
  for (const {path,bundle} of bundles) {
    for (const [index,entry] of bundle.entries.entries()) {
      for (const network of entry.areaTransitNetworks ?? []) {
        if (!network.name?.trim() || !Array.isArray(network.areaIds) || network.areaIds.length < 2 ||
          new Set(network.areaIds).size !== network.areaIds.length || network.areaIds.some(id => !areaIds.has(id))) {
          throw new RegistryError(`${path}.entries[${index}] 的交通网络名称或成员非法`);
        }
      }
      for (const connection of entry.areaConnections ?? []) {
        if (!areaIds.has(connection.fromAreaId)) {
          throw new RegistryError(`${path}.entries[${index}] references unknown source area: "${connection.fromAreaId}"`);
        }
        if (!areaIds.has(connection.toAreaId)) {
          throw new RegistryError(`${path}.entries[${index}] references unknown target area: "${connection.toAreaId}"`);
        }
        if (connection.fromAreaId === connection.toAreaId) {
          throw new RegistryError(`${path}.entries[${index}] cannot connect an Area to itself`);
        }
      }
    }
  }
  validateStoryDeclarations(dp, context, areaIds, storyEntryIds);

  // 校验 Extra 数据：各 Def 的 extra 字段 + 数据包 extras 常量表（统一规则，见 docs/13 §8）
  const checkDefExtras = <T extends { id?: unknown; extra?: ExtraValue }>(
    items: T[] | undefined,
    label: string,
  ): void => {
    if (!items) return;
    for (const item of items) {
      if (item.extra === undefined) continue;
      try {
        assertValidExtra(item.extra);
      } catch (e) {
        if (e instanceof ExtraError) {
          throw new RegistryError(`Invalid extra on ${label} "${item.id ?? '<anonymous>'}": ${e.message}`);
        }
        throw e;
      }
    }
  };
  checkDefExtras(dp.inits, 'init');
  checkDefExtras(dp.areas, 'area');
  checkDefExtras(dp.spots, 'spot');
  checkDefExtras(dp.enhancements, 'enhancement');
  checkDefExtras(dp.stories, 'story');
  checkDefExtras(dp.activeStories, 'active story entry');
  checkDefExtras(dp.passiveStories, 'passive story entry');
  checkDefExtras(dp.items, 'item');
  checkDefExtras(dp.dropTables, 'drop table');
  checkDefExtras(dp.funcletDefs, 'funclet');
  checkDefExtras(dp.characters, 'character');
  for (const {path,bundle} of bundles) checkDefExtras([bundle],path);
  checkDefExtras(dp.triggerDefs, 'trigger');
  if (dp.extras) {
    try {
      assertValidExtra(expandFlatKeys(dp.extras));
    } catch (e) {
      if (e instanceof ExtraError) {
        throw new RegistryError(`Invalid datapack extras: ${e.message}`);
      }
      throw e;
    }
  }
}

function validateSpotPayments(spot: Datapack['spots'][number]): void {
  const check = (options: unknown, path: string, allowEmpty = false): void => {
    if (!Array.isArray(options)) {
      throw new RegistryError(`Spot "${spot.id}" 的 ${path} 必须显式声明为支付方案数组`);
    }
    if (!allowEmpty && options.length === 0) {
      throw new RegistryError(`Spot "${spot.id}" 的 ${path} 至少需要一个支付方案；免费支付请声明 costs: []`);
    }
    const ids = new Set<string>();
    for (const [index, option] of options.entries()) {
      if (!option || typeof option !== 'object') throw new RegistryError(`Spot "${spot.id}" 的 ${path}[${index}] 必须是支付方案对象`);
      const id = (option as { id?: unknown }).id;
      if (typeof id !== 'string' || !id || ids.has(id)) throw new RegistryError(`Spot "${spot.id}" 的 ${path}[${index}] 支付方案 ID 重复或为空`);
      ids.add(id);
      if (!Array.isArray((option as { costs?: unknown }).costs)) throw new RegistryError(`Spot "${spot.id}" 的 ${path}[${index}].costs 必须是数组`);
    }
  };
  check(spot.purchaseOptions, 'purchaseOptions', true);
  for (const upgrade of spot.levelUpgrades ?? []) check(upgrade.paymentOptions, `Lv.${upgrade.level}.paymentOptions`);
}

function checkTagPath(path: TagPath, label: string): void {
  if (!Array.isArray(path) || path.length === 0 || path.some(segment => typeof segment !== 'string' || segment.length === 0)) {
    throw new RegistryError(`${label} 必须是非空 TagPath`);
  }
  const key = path.join('/');
  if (path.some((segment, index) => segment.includes(':') && index !== 0) || (path[0].includes(':') && !isTagRef(key))) {
    throw new RegistryError(`${label} 不符合 modName:tagPath 格式`);
  }
  const normalized = path[0].includes(':') ? key : `base:${key}`;
  if (!isTagRef(normalized)) throw new RegistryError(`${label} 含非法 TagPath 段`);
}

function checkTaggedItems(items: Array<{ id: string; tags?: TagPath[] }> | undefined, label: string): void {
  for (const item of items ?? []) for (const [index, path] of (item.tags ?? []).entries()) {
    checkTagPath(path, `${label} "${item.id}" tags[${index}]`);
  }
}
