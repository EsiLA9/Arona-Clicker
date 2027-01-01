import { isPicRef } from '../contracts/pic';
import type { ReferenceSubject, ReferenceEntry, ReferenceLocation, ReferenceRequest } from './runtime-content-reference-types';

type RecordValue = Record<string, unknown>;
type Rule = readonly [RegExp, string, readonly string[]];

const FIELD_RULES: Readonly<Record<string, readonly Rule[]>> = {
  inits: [
    [/^\$\.defaultAreas\[\d+\]$/, '默认 Area', ['areas']],
    [/^\$\.startStoryId$/, '起始剧情入口', ['stories', 'activeStories']],
    [/^\$\.purchaseCost\[\d+\]\.resourceId$/, '支付资源', ['resourceDefinitions']],
  ],
  areas: [
    [/^\$\.navigationMapId$/, '区域导航图', ['areaMaps']],
    [/^\$\.initId$/, '所属 Init', ['inits']],
    [/^\$\.defaultSpots\[\d+\]$/, '默认 Spot', ['spots']],
    [/^\$\.adjacentAreaIds\[\d+\]$/, '相邻 Area', ['areas']],
  ],
  spots: [
    [/^\$\.areaId$/, '所属 Area', ['areas']],
    [/^\$\.gachaPools\[\d+\]$/, '设施卡池', ['gachaPools']],
    [/^\$\.colorGroupId$/, '默认色组', ['colorGroups']],
  ],
  areaMaps: [
    [/^\$\.initId$/, '地图所属世界线', ['inits']],
    [/^\$\.themeId$/, '地图主题', ['themes']],
    [/^\$\.nodes\[\d+\]\.functionalities\[\d+\]\.initId$/, '星图世界线', ['inits']],
    [/^\$\.nodes\[\d+\]\.functionalities\[\d+\]\.enhancementId$/, '星图全局强化', ['enhancements']],
    [/^\$\.nodes\[\d+\]\.appearance\.constellation\.target\.graphId$/, '星座预览地图', ['areaMaps']],
    [/^\$\.background\.picId$/, '地图底图', ['pics']],
    [/^\$\.nodes\[\d+\]\.functionalities\[\d+\]\.areaId$/, '导航目标 Area', ['areas']],
    [/^\$\.nodes\[\d+\]\.functionalities\[\d+\]\.mapId$/, '导航目标 Map', ['areaMaps']],
    [/^\$\.nodes\[\d+\]\.appearance\.art\.picId$/, '节点主图', ['pics']],
    [/^\$\.nodes\[\d+\]\.appearance\.iconPicId$/, '旧节点图标', ['pics']],
    [/^\$\.reveal\.[^.]+\.condition(?:\.conditions\[\d+\])*(?:\.key)?$/, '地图信息条件', ['resources', 'areas', 'areaMaps', 'stories', 'storyEntries']],
    [/^\$\.nodes\[\d+\]\.reveal\.[^.]+\.condition(?:\.conditions\[\d+\])*(?:\.key)?$/, '节点信息条件', ['resources', 'areas', 'areaMaps', 'stories', 'storyEntries']],
  ],
  maps: [
    [/^\$\.fieldTrip\.cards\[\d+\]\.art\.centerPicId$/, '行动牌中心图', ['pics']],
    [/^\$\.fieldTrip\.items\[\d+\]\.iconPicId$/, '随行物品图', ['pics']],
    [/^\$\.fieldTrip\.locations\[\d+\]\.scenes\[\d+\]\.units\[\d+\]\.portraitPicId$/, '场景头像', ['pics']],
    [/^\$\.entryInfo\.coverPicId$/, '行动简报封面', ['pics']],
    [/^\$\.fieldTrip\.cards\[\d+\]\.characterIds\[\d+\]$/, '角色固有行为牌来源', ['characters']],
    [/^\$\.fieldTrip\.cards\[\d+\]\.gearIds\[\d+\]$/, '行为牌装备来源', ['gears']],
  ],
  enhancements: [
    [/^\$\.price\[\d+\]\.resourceId$/, '强化价格资源', ['resourceDefinitions']],
  ],
  items: [
    [/^\$\.sellPrice\.resourceId$/, '出售资源', ['resourceDefinitions']],
  ],
  dropTables: [
    [/^\$\.entries\[\d+\]\.itemId$/, '掉落物品', ['items']],
    [/^\$\.guaranteed\[\d+\]\.itemId$/, '保底物品', ['items']],
  ],
  colorEquipments: [[/^\$\.colorGroupId$/, '配色色组', ['colorGroups']]],
  stories: [
    [/^\$\.initId$/, '所属世界线', ['inits']],
    [/^\$\.startContext\.areaId$/, '起始 Area', ['areas']],
    [/^\$\.startContext\.characterId$/, '起始角色', ['characterVariants']],
    [/^\$\.nodes\[\d+\]\.areaId$/, '移动目标 Area', ['areas']],
    [/^\$\.nodes\[\d+\]\.characterId$/, '移动目标角色', ['characterVariants']],
    [/^\$\.nodes\[\d+\]\.transfer\.storyId$/, '剧情转移', ['stories']],
    [/^\$\.nodes\[\d+\]\.action\.storyId$/, '节点展示清理目标', ['stories']],
    [/^\$\.nodes\[\d+\]\.interaction\.areaId$/, '地点续播', ['areas']],
  ],
  storyEntries: [
    [/^\$\.storyId$/, '所属 Story', ['stories']],
    [/^\$\.availableInits\[\d+\]$/, '可用 Init', ['inits']],
    [/^\$\.branchGuards\[\d+\]\.storyId$/, '分支 Story', ['stories']],
    [/^\$\.branchGuards\[\d+\]\.prerequisites\[\d+\]\.storyId$/, '前置 Story', ['stories']],
    [/^\$\.followUps\[\d+\]\.waitFor\.areaId$/, '后续等待 Area', ['areas']],
    [/^\$\.followUps\[\d+\]\.outcome\.storyEntryId$/, '后续 StoryEntry', ['activeStories', 'passiveStories']],
    [/^\$\.activation\.when\.storyId$/, '前置剧情', ['stories']],
    [/^\$\.activation\.fallback\.areaId$/, '兜底接取地区', ['areas']],
    [/^\$\.activation\.fallback\.spotId$/, '兜底接取设施', ['spots']],
    [/^\$\.kizuna\.entryId$/, '关联羁绊', ['activeStories']],
    [/^\$\.kizuna\.areaId$/, '赴约地点', ['areas']],
  ],
  characterVariants: [
    [/^\$\.proto$/, '原型角色', ['characters']],
    [/^\$\.colorGroupId$/, '默认色组', ['colorGroups']],
    [/^\$\.curve$/, '培养曲线', ['cultivateCurves']],
    [/^\$\.progression\.favoriteItem$/, '爱用品', ['favoriteItems']],
    [/^\$\.progression\.uniqueWeapon$/, '专武', ['uniqueWeapons']],
    [/^\$\.progression\.initialTraits\[\d+\]$/, '初始特性', ['traits']],
    [/^\$\.progression\.gearSlots\[\d+\]\.gear$/, '装备类型线', ['gears']],
  ],
  favoriteItems: [[/^\$\.owner$/, '所属差分', ['characterVariants']]],
  uniqueWeapons: [[/^\$\.owner$/, '所属差分', ['characterVariants']]],
  gears: [[/^\$\.tiers\[\d+\]\.upgradeCost\[\d+\]\.itemId$/, '装备升级物品', ['items']]],
  gearConfig: [
    [/^\$\.expItems\[\d+\]\.itemId$/, '经验材料', ['items']],
    [/^\$\.levelCost\.itemId$/, '升级物品', ['items']],
  ],
  gachaPools: [
    [/^\$\.currency$/, '抽卡资源', ['resourceDefinitions']],
    [/^\$\.members\[\d+\]$/, '卡池成员', ['characterVariants']],
    [/^\$\.featured\[\d+\]$/, 'Featured 成员', ['characterVariants']],
  ],
  passivePools: [
    [/^\$\.owner$/, '所属角色差分', ['characterVariants']],
    [/^\$\.children\[\d+\]\.id$/, '闲聊池成员', ['passiveStories', 'passivePools']],
  ],
  milestoneListeners: [
    [/^\$\.milestoneId$/, '监听的里程碑', ['milestones']],
    [/^\$\.areaId$/, '监听限定区域', ['areas']],
  ],
  achievements: [[/^\$\.listenerId$/, '成就监听', ['milestoneListeners']]],
};


/** Relative to a bundle's authored owner field, never to a separate definition. */
const AFFECTOR_FIELDS: readonly Rule[] = [
  [/^\.network\.areaIds\[\d+\]$/, 'Affector transit member', ['areas']],
  [/^\.(?:flow|modifier)\.resource$/, 'Affector resource', ['resourceDefinitions']],
  [/^\.connection\.(?:fromAreaId|toAreaId)$/, 'Affector connection area', ['areas']],
  [/^\.entries\[\d+\]\.areaTransitNetworks\[\d+\]\.areaIds\[\d+\]$/, 'Affector transit member', ['areas']],
  [/^\.entries\[\d+\]\.(?:flows\[\d+\]|zoneModifiers\[\d+\])\.resource$/, 'Affector resource', ['resourceDefinitions']],
  [/^\.entries\[\d+\]\.areaConnections\[\d+\]\.(?:fromAreaId|toAreaId)$/, 'Affector connection area', ['areas']],
];
const AFFECTOR_EFFECT = /^(?:\.entries\[\d+\]\.(?:effects|perTickEffects)\[\d+\]|\.effect)$/;
const AFFECTOR_CONDITION = /^(?:\.entries\[\d+\])?\.condition(?:\.conditions\[\d+\])*$/;
const FLOW_TARGET_KINDS: Readonly<Record<string, string>> = { spot: 'spots', area: 'areas', init: 'inits' };
const HOST_KINDS: Readonly<Record<string, string>> = {
  ...FLOW_TARGET_KINDS, item: 'items', character: 'characterVariants', enhancement: 'enhancements',
};
const ZONE_ENTITY_KINDS: Readonly<Record<string, string>> = { ...FLOW_TARGET_KINDS, enhancement: 'enhancements' };

function typedTargetKind(kinds: Readonly<Record<string, string>>, targetKind: unknown): string | undefined {
  return typeof targetKind === 'string' && Object.prototype.hasOwnProperty.call(kinds, targetKind) ? kinds[targetKind] : undefined;
}

const EFFECT_PATHS: Readonly<Record<string, readonly RegExp[]>> = {
  inits: [/^\$\.enterEffects\[\d+\]\.effects\[\d+\]$/, /^\$\.triggers\[\d+\]\.effects\[\d+\]$/],
  areas: [/^\$\.enterEffects\[\d+\]\.effects\[\d+\]$/],
  spots: [/^\$\.levelUpgrades\[\d+\]\.effects\[\d+\]$/, /^\$\.triggers\[\d+\]\.effects\[\d+\]$/],
  enhancements: [/^\$\.effects\[\d+\]$/],
  items: [/^\$\.(useEffects|pickupEffects)\[\d+\]$/],
  stories: [],
  storyEntries: [/^\$\.conditionalRewards\[\d+\]\.effects\[\d+\]$/, /^\$\.completionReward\.(first|repeat)\[\d+\]$/, /^\$\.reactions\[\d+\]\.effects\[\d+\]$/],
  characters: [/^\$\.bond\.milestones\[\d+\]\.effects\[\d+\]$/],
  characterVariants: [/^\$\.progression\.skills\[\d+\]\.levelEffects\[\d+\]$/],
  favoriteItems: [/^\$\.stages\[\d+\]\.effects\[\d+\]$/],
  uniqueWeapons: [/^\$\.stars\[\d+\]\.effects\[\d+\]$/],
  traits: [/^\$\.effects\[\d+\]$/],
  gears: [/^\$\.tiers\[\d+\]\.(baseEffects|perLevelEffects)\[\d+\]$/],
  triggerDefs: [/^\$\.effects\[\d+\]$/],
  milestoneListeners: [/^\$\.then\[\d+\]$/],
  shops: [/^\$\.entries\[\d+\]\.onPurchase\[\d+\]$/],
};

const CONDITION_ROOTS: Readonly<Record<string, readonly RegExp[]>> = {
  areas: [/^\$\.enterEffects\[\d+\]\.condition$/, /^\$\.enterCondition$/, /^\$\.reveal\.[^.]+\.condition$/],
  areaMaps: [/^\$\.openCondition$/, /^\$\.reveal\.[^.]+\.condition$/, /^\$\.nodes\[\d+\]\.functionalities\[\d+\]\.condition$/, /^\$\.nodes\[\d+\]\.reveal\.[^.]+\.condition$/],
  spots: [/^\$\.purchaseOptions\[\d+\]\.condition$/, /^\$\.levelUpgrades\[\d+\]\.condition$/, /^\$\.levelUpgrades\[\d+\]\.paymentOptions\[\d+\]\.condition$/, /^\$\.functionalities\[\d+\]\.condition$/, /^\$\.revealTriggers\[\d+\]\.condition$/],
  inits: [/^\$\.enterEffects\[\d+\]\.condition$/, /^\$\.triggers\[\d+\]\.condition$/, /^\$\.revealTriggers\[\d+\]\.condition$/],
  stories: [/^\$\.nodes\[\d+\]\.interaction\.options\[\d+\]\.showWhen$/],
  storyEntries: [/^\$\.triggerCondition$/, /^\$\.conditionalRewards\[\d+\]\.condition$/, /^\$\.reactions\[\d+\]\.condition$/, /^\$\.block$/],
  gachaPools: [/^\$\.closeWhen$/],
  enhancements: [/^\$\.revealTriggers\[\d+\]\.condition$/, /^\$\.addsFunctionalities\[\d+\]\.condition$/],
  items: [/^\$\.useCondition$/, /^\$\.revealTriggers\[\d+\]\.condition$/],
  dropTables: [/^\$\.condition$/, /^\$\.entries\[\d+\]\.condition$/],
  passivePools: [/^\$\.condition$/],
  triggerDefs: [/^\$\.condition$/],
  milestones: [/^\$\.condition$/],
  shops: [/^\$\.condition$/, /^\$\.(?:sections|entries)\[\d+\]\.condition$/, /^\$\.entries\[\d+\]\.revealTriggers\[\d+\]\.condition$/],
  colorGroups: [/^\$\.unlock$/],
  themeDesigns: [/^\$\.unlock$/],
  colorEquipments: [/^\$\.unlock$/],
  favoriteItems: [/^\$\.stages\[\d+\]\.unlock$/],
  traits: [/^\$\.(learnCondition|abandonCondition)$/],
};

const PRESENTATION_CONDITION_KINDS = new Set(['inits', 'areas', 'spots', 'enhancements', 'characters', 'characterVariants']);
const PRESENTATION_CONDITION_ROOTS = [
  /^\$\.presentation\.additions\[\d+\]\.availableWhen$/,
  /^\$\.(theme|presentation\.(default\.theme|additions\[\d+\]\.override\.theme))\.presentation\.(components|infoItems)\[\d+\]\.visibleWhen$/,
];

const TRIGGER_EVENT_PATHS: Readonly<Record<string, readonly RegExp[]>> = {
  inits: [/^\$\.triggers\[\d+\]\.on$/], triggerDefs: [/^\$\.on$/],
  storyEntries: [/^\$\.reactions\[\d+\]\.on$/],
};

const STORY_ENTRY_KINDS = new Set(['storyEntries', 'activeStories', 'passiveStories']);

function rulesFor<T>(rules: Readonly<Record<string, readonly T[]>>, kind: string): readonly T[] {
  const own = rules[kind] ?? [];
  return STORY_ENTRY_KINDS.has(kind) && kind !== 'storyEntries' ? [...own, ...(rules.storyEntries ?? [])] : own;
}

const TARGET_RULES: Readonly<Record<string, readonly [string, string]>> = {
  resource: ['资源', 'resourceDefinitions'],
  spotLevel: ['Spot 等级', 'spots'],
  hasEnh: ['强化状态', 'enhancements'],
  hasReadStory: ['已读剧情', 'stories'],
  hasReadStoryInRun: ['本 Run 已读剧情', 'stories'],
  visitedStoryInChain: ['剧情链访问', 'stories'],
  affectionLevel: ['好感等级', 'characterVariants'],
  area: ['当前 Area', 'areas'],
  hasAreaMap: ['已收录地图', 'areaMaps'],
};

const EFFECT_TARGETS: Readonly<Record<string, readonly [string, string, 'target' | 'value']>> = {
  setResource: ['设置资源', 'resourceDefinitions', 'target'],
  addResource: ['增加资源', 'resourceDefinitions', 'target'],
  setSpotLevel: ['设置 Spot 等级', 'spots', 'target'],
  addSpotLevel: ['增加 Spot 等级', 'spots', 'target'],
  setSpotMaxLevel: ['设置 Spot 等级上限', 'spots', 'target'],
  removeSpotMaxLevel: ['移除 Spot 等级上限', 'spots', 'target'],
  addItem: ['增加物品', 'items', 'target'],
  loot: ['掉落表', 'dropTables', 'target'],
  triggerStory: ['触发剧情', 'stories', 'target'],
  travelToArea: ['移动 Area', 'areas', 'target'],
  grantCharacter: ['获得角色差分', 'characterVariants', 'target'],
  addAffectionExp: ['增加好感', 'characterVariants', 'target'],
  addEnhancement: ['获得强化', 'enhancements', 'value'],
  unlockInit: ['解锁 Init', 'inits', 'value'],
  acquireAreaMap: ['获得区域地图', 'areaMaps', 'target'],
};

const ENTITY_KINDS: Readonly<Record<string, string>> = {
  init: 'inits', area: 'areas', spot: 'spots', enhancement: 'enhancements', variant: 'characterVariants',
};

const STORY_ACTION_PATHS = [
  /^\$\.nodes\[\d+\]\.action$/,
];

const STORY_INTERACTION_PATH = /^\$\.nodes\[\d+\]\.interaction$/;
const STORY_IMAGE_PATHS = [
  /^\$\.cast\.[^.]+\.avatar$/,
  /^\$\.nodes\[\d+\]\.appearance\.presentation\.avatar$/,
  /^\$\.nodes\[\d+\]\.presentation\.avatar$/,
  /^\$\.nodes\[\d+\]\.action\.command\.content\.presentation\.avatar$/,
  /^\$\.nodes\[\d+\]\.content\.image$/,
  /^\$\.nodes\[\d+\]\.action\.command\.content\.content\.image$/,
];

const STORY_SPEAKER_PATHS = [
  /^\$\.cast\.[^.]+\.source$/,
  /^\$\.nodes\[\d+\]\.content\.speaker$/,
  /^\$\.nodes\[\d+\]\.action\.command\.content\.content\.speaker$/,
];

const STORY_STATE_REFERENCE_RULES: Readonly<Record<string, readonly [string, string, string]>> = {
  setResource: ['resourceId', '设置资源', 'resourceDefinitions'],
  addResource: ['resourceId', '增加资源', 'resourceDefinitions'],
  setSpotLevel: ['spotId', '设置Spot等级', 'spots'],
  addSpotLevel: ['spotId', '增加Spot等级', 'spots'],
  addEnhancement: ['enhancementId', '获得强化', 'enhancements'],
  addItem: ['itemId', '增加物品', 'items'],
  unlockInit: ['initId', '解锁Init', 'inits'],
  acquireAreaMap: ['mapId', '获得区域地图', 'areaMaps'],
  grantCharacter: ['variantId', '获得角色差分', 'characterVariants'],
  addAffectionExp: ['variantId', '增加好感', 'characterVariants'],
};

function isRecord(value: unknown): value is RecordValue {
  if (value === null || typeof value !== 'object' || Array.isArray(value) || value instanceof Map || value instanceof Set) return false;
  try {
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
  } catch {
    return false;
  }
}

function safeRecord(value: RecordValue): RecordValue {
  const result: RecordValue = Object.create(null) as RecordValue;
  for (const key of Object.getOwnPropertyNames(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (descriptor && 'value' in descriptor) result[key] = descriptor.value;
  }
  return result;
}

function walk(value: unknown, path: string, visit: (value: unknown, path: string, parent: unknown, parentPath: string) => void, parent: unknown = undefined, parentPath = '', ancestors = new WeakSet<object>()): void {
  if (value !== null && typeof value === 'object') {
    if (ancestors.has(value)) return;
    ancestors.add(value);
  }
  const safeValue = isRecord(value) ? safeRecord(value) : value;
  const safeParent = isRecord(parent) ? safeRecord(parent) : parent;
  visit(safeValue, path, safeParent, parentPath);
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (descriptor && 'value' in descriptor) walk(descriptor.value, `${path}[${index}]`, visit, value, path, ancestors);
    }
  } else if (value instanceof Map) {
    for (const [key, entry] of value) walk(entry, `${path}[${String(key)}]`, visit, value, path, ancestors);
  } else if (isRecord(value)) {
    for (const [key, entry] of Object.entries(safeValue as RecordValue)) walk(entry, path === '$' ? `$.${key}` : `${path}.${key}`, visit, value, path, ancestors);
  }
  if (value !== null && typeof value === 'object') ancestors.delete(value);
}

function isQualifiedId(value: string): boolean {
  return value.split(':').length >= 3 && !/^(https?|data):/i.test(value);
}

function matches(path: string, patterns: readonly RegExp[] | undefined): boolean {
  return patterns?.some(pattern => pattern.test(path)) ?? false;
}

function conditionPath(kind: string, path: string): boolean {
  const roots = [...rulesFor(CONDITION_ROOTS, kind), ...(PRESENTATION_CONDITION_KINDS.has(kind) ? PRESENTATION_CONDITION_ROOTS : [])];
  return roots.some(root => {
    if (root.test(path)) return true;
    const prefix = path.match(/^(.*?)(?:\.conditions\[\d+\])+$/)?.[1];
    if (!prefix) return false;
    return root.test(prefix);
  });
}

function targetKindOfEntityKey(value: string): { readonly kind: string; readonly id: string } | undefined {
  const separator = value.indexOf(':');
  if (separator < 1) return undefined;
  const kind = ENTITY_KINDS[value.slice(0, separator)];
  const id = value.slice(separator + 1);
  return kind && id ? { kind, id } : undefined;
}

function idFieldName(path: string): string {
  const segments = path.split(/[.\[\]]/).filter(Boolean);
  return segments[segments.length - 1]?.toLowerCase() ?? '';
}

function isLocalActionAddress(path: string): boolean {
  return /(?:action|location|actor|track|fact|position|scene|battle|mission)ids?$/.test(idFieldName(path));
}

function isIdLikeField(path: string): boolean {
  const field = idFieldName(path);
  return field !== 'id' && (/(?:id|ids|ref|refs)$/.test(field) || ['proto', 'curve', 'gear', 'members', 'featured', 'children'].includes(field));
}

function entityPresentationLocations(entry: ReferenceEntry | undefined, optionId: string): readonly ReferenceLocation[] {
  if (!entry || entry.derived || !isRecord(entry.value)) return [];
  const presentation = safeRecord(entry.value).presentation;
  if (!isRecord(presentation) || !Array.isArray(safeRecord(presentation).additions)) return [];
  const additions = safeRecord(presentation).additions as readonly unknown[];
  return additions.flatMap((option, index) =>
    isRecord(option) && safeRecord(option).id === optionId
      ? [{ ref: entry.ref, path: `$.presentation.additions[${index}]` }]
      : [],
  );
}

/** Collect only references whose source schema and discriminant give their meaning. */
export function collectDefinitionReferences(
  source: ReferenceSubject,
  value: unknown,
  entries: readonly ReferenceEntry[] | ((kind: string, id: string) => readonly ReferenceEntry[]),
): readonly ReferenceRequest[] {

  const requests: ReferenceRequest[] = [];
  const declaredPaths = new Set<string>();
  const seenRequests = new Set<string>();
  const themeEffectRoots = new Set<string>();
  const affectorRoots = new Set<string>();
  const add = (path: string, rawValue: unknown, relation: string, targetKinds?: readonly string[], scope: ReferenceRequest['scope'] = 'global', context?: ReferenceSubject, locations?: readonly ReferenceLocation[], confidence: ReferenceRequest['confidence'] = 'declared') => {
    if (typeof rawValue !== 'string' || !rawValue.trim()) return;
    const requestKey = `${path}\u0000${rawValue}\u0000${scope}\u0000${context?.definitionKind ?? ''}\u0000${context?.fullId ?? ''}`;
    if (seenRequests.has(requestKey)) return;
    seenRequests.add(requestKey);
    requests.push({ path, value: rawValue, relation, confidence, scope, ...(targetKinds ? { targetKinds } : {}), ...(locations ? { locations } : {}), ...(context ? { context } : {}) });
    if (confidence === 'declared') declaredPaths.add(path);
  };
  const kind = source.definitionKind;
  const findEntries = typeof entries === 'function' ? entries
    : (targetKind: string, id: string) => entries.filter(entry => entry.ref.definitionKind === targetKind && entry.ref.fullId === id);
  const addStoryEntryRequest = (requestPath: string, request: unknown) => {
    if (!isRecord(request)) return;
    const value = safeRecord(request);
    const targetKinds = value.entryType === 'active'
      ? ['activeStories']
      : value.entryType === 'passive' ? ['passiveStories'] : undefined;
    if (targetKinds) add(`${requestPath}.entryId`, value.entryId, '剧情入口请求', targetKinds);
    if (typeof value.owner === 'string' && value.owner) add(`${requestPath}.owner`, value.owner, '剧情沙盒角色', ['characterVariants']);
  };

  walk(value, '$', (node, path, parent, parentPath) => {
    if (((kind === 'enhancements' || kind === 'items') && /^\$\.(?:affectors|affectorBundles)\[\d+\]$/.test(path))
      || (kind === 'colorEquipments' && /^\$\.whileEquipped\[\d+\]$/.test(path))) {
      if (isRecord(node)) affectorRoots.add(path);
    }
    if (isRecord(node) && /^\.affectors\[\d+\]$/.test(path.slice([...affectorRoots].reverse().find(root => path.startsWith(root + '.'))?.length ?? path.length))) affectorRoots.add(path);
    const affectorPath = [...affectorRoots].reverse().find(root => path.startsWith(root + '.'));
    const relativeAffectorPath = affectorPath ? path.slice(affectorPath.length) : '';
    const affectorField = AFFECTOR_FIELDS.find(([pattern]) => pattern.test(relativeAffectorPath));
    if (affectorField) add(path, node, affectorField[1], affectorField[2]);
    if (isRecord(node) && /^\.(?:entries\[\d+\]\.flows\[\d+\]|flow)\.target$/.test(relativeAffectorPath)) {
      const targetKind = typedTargetKind(FLOW_TARGET_KINDS, node.kind);
      if (targetKind) add(path + '.id', node.id, 'Affector flow target', [targetKind]);
    }
    if (isRecord(node) && /^\.(?:entries\[\d+\]\.zoneModifiers\[\d+\]|modifier)\.target$/.test(relativeAffectorPath)
      && node.kind === 'entity' && isRecord(node.ref)) {
      const ref = safeRecord(node.ref);
      const targetKind = typedTargetKind(ZONE_ENTITY_KINDS, ref.kind);
      if (targetKind && ref.id !== '*') add(path + '.ref.id', ref.id, 'Affector zone target', [targetKind]);
    }
    const rule = rulesFor(FIELD_RULES, kind).find(([pattern]) => pattern.test(path));
    if (rule) add(path, node, rule[1], rule[2]);

    if (typeof node==='string' && (
      (kind==='areas'&&path==='$.coverPicId') ||
      (['spots','enhancements','gears','items'].includes(kind)&&path==='$.iconPicId') ||
      (kind==='charaProfiles'&&/^\$\.avatars\[\d+\]\.pic$/.test(path)) ||
      (isPicRef(node)&&((kind==='characterVariants'&&path==='$.avatar')||(kind==='items'&&path==='$.icon')))
    )) add(path,node,'Picture',['pics']);

    if (kind === 'stories' && matches(path, STORY_IMAGE_PATHS) && typeof node === 'string' && isQualifiedId(node)) {
      add(path, node, '剧情图片', ['pics']);
    }
    if (kind === 'stories' && matches(path, STORY_SPEAKER_PATHS) && typeof node === 'string' && node.includes(':')) {
      add(path, node, '剧情发出方', [node.split(':')[1] === 'npc' ? 'npcs' : 'characterVariants']);
    }
    if (kind === 'npcs' && path === '$.avatar' && typeof node === 'string' && isQualifiedId(node)) add(path, node, '人物头像', ['pics']);

    if (kind === 'stories' && STORY_INTERACTION_PATH.test(path) && isRecord(node)) {
      const interaction = safeRecord(node);
      if (interaction.kind === 'entryCard' && isRecord(interaction.card)) {
        const card = safeRecord(interaction.card);
        addStoryEntryRequest(`${path}.card.request`, card.request);
        if (isRecord(card.continuation)) {
          add(`${path}.card.continuation.areaId`, card.continuation.areaId, '续播返回 Area', ['areas']);
        }
      }
    }

    if (kind === 'stories' && matches(path, STORY_ACTION_PATHS) && isRecord(node)) {
      const action = safeRecord(node);
      if (action.kind === 'state' && Array.isArray(action.effects)) {
        for (let index = 0; index < action.effects.length; index += 1) {
          const effect = action.effects[index];
          if (!isRecord(effect)) continue;
          const state = safeRecord(effect);
          const reference = typeof state.op === 'string' ? STORY_STATE_REFERENCE_RULES[state.op] : undefined;
          if (reference) {
            const [field, relation, targetKind] = reference;
            add(`${path}.effects[${index}].${field}`, state[field], relation, [targetKind]);
          }
          if (state.op === 'revealInformation' && isRecord(state.target)) {
            const target = safeRecord(state.target);
            if (target.entityKind === 'area' && typeof target.entityId === 'string') {
              add(`${path}.effects[${index}].target.entityId`, target.entityId, '告知 Area 信息', ['areas']);
            } else if (target.entityKind === 'areaMap' && typeof target.entityId === 'string') {
              add(`${path}.effects[${index}].target.entityId`, target.entityId, '告知 AreaMap 信息', ['areaMaps']);
            } else if (target.entityKind === 'areaMapNode' && typeof target.mapId === 'string') {
              add(`${path}.effects[${index}].target.mapId`, target.mapId, '告知 AreaMap 节点信息', ['areaMaps']);
            }
          }
        }
      } else if (action.kind === 'travel') {
        add(`${path}.areaId`, action.areaId, '剧情移动Area', ['areas']);
      } else if (action.kind === 'entryRequest') {
        addStoryEntryRequest(`${path}.request`, action.request);
      } else if (action.kind === 'overlay' && isRecord(action.command)) {
        const command = safeRecord(action.command);
        const content = isRecord(command.content) ? safeRecord(command.content) : undefined;
        if (command.command === 'show' && content?.kind === 'entryCard' && isRecord(content.card)) {
          addStoryEntryRequest(`${path}.command.content.card.request`, safeRecord(content.card).request);
        }
      } else if (action.kind === 'presentation' && isRecord(action.command)) {
        const command = safeRecord(action.command);
        if (command.command === 'theme' && isRecord(command.value)) {
          const theme = safeRecord(command.value);
          themeEffectRoots.add(`${path}.command`);
          if ((theme.scope === 'area' || theme.scope === 'student') && typeof theme.entityKey === 'string') {
            const entity = targetKindOfEntityKey(theme.entityKey);
            const expectedKind = theme.scope === 'area' ? 'areas' : 'characterVariants';
            if (entity?.kind === expectedKind) add(`${path}.command.value.entityKey`, entity.id, '实体主题目标', [expectedKind]);
          }
        }
        if ((command.command === 'setEntityPresentation' || command.command === 'clearEntityPresentation') && typeof command.target === 'string') {
          const entity = targetKindOfEntityKey(command.target);
          if (entity) {
            const targetRef = { definitionKind: entity.kind, fullId: entity.id };
            add(`${path}.command.target`, entity.id, '实体表现目标', [entity.kind]);
            if (command.command === 'setEntityPresentation' && typeof command.optionId === 'string') {
              const locations = findEntries(entity.kind, entity.id)
                .flatMap(entry => entityPresentationLocations(entry, command.optionId as string));
              add(`${path}.command.optionId`, command.optionId, '实体表现选项', undefined, 'local', targetRef, locations);
            }
          }
          if (typeof command.owner === 'string' && command.owner) add(`${path}.command.owner`, command.owner, '表现Owner角色', ['characterVariants']);
        }
      }
    }

    if (kind === 'spots' && isRecord(node) && /^\$\.purchaseOptions\[\d+\]\.costs\[\d+\]$|^\$\.levelUpgrades\[\d+\]\.paymentOptions\[\d+\]\.costs\[\d+\]$/.test(path)) {
      const type = node.type;
      if (type === 'resource') add(`${path}.resourceId`, node.resourceId, '支付资源', ['resourceDefinitions']);
      else if (type === 'item') add(`${path}.itemId`, node.itemId, '支付物品', ['items']);
    }
    if (kind === 'shops' && isRecord(node) && /^\$\.entries\[\d+\]\.(offer|price\.unitCosts\[\d+\])$/.test(path)) {
      const relation = path.endsWith('.offer') ? '商店商品' : '商店支付';
      if (node.type === 'item') add(`${path}.itemId`, node.itemId, relation, ['items']);
      else if (node.type === 'resource') add(`${path}.resourceId`, node.resourceId, relation, ['resourceDefinitions']);
    }
    if ((kind === 'spots' || kind === 'enhancements') && path.endsWith('.resource') && isRecord(parent) && (parent.kind === 'linearYield' || parent.kind === 'flow' || parent.kind === 'clickYield')) {
      add(path, node, parent.kind === 'clickYield' ? '采集资源' : '产出资源', ['resourceDefinitions']);
    }
    if ((kind === 'spots' || kind === 'enhancements') && path.endsWith('.shopId') && isRecord(parent) && parent.kind === 'shop') {
      add(path, node, '目标商店', ['shops']);
    }
    if ((kind === 'spots' && path.startsWith('$.functionalities[') || kind === 'enhancements' && path.startsWith('$.addsFunctionalities[')) && path.endsWith('.mapId') && isRecord(parent) && parent.kind === 'mapEntry') {
      add(path, node, '设施出发路线', ['maps']);
    }
    if (kind === 'enhancements' && isRecord(parent) && parentPath === '$.attachment') {
      if (parent.kind === 'area' && path === '$.attachment.areaId') add(path, node, '强化挂靠 Area', ['areas']);
      if (parent.kind === 'spot' && path === '$.attachment.spotId') add(path, node, '强化挂靠 Spot', ['spots']);
    }
    const costTarget = (() => {
      if (kind === 'characterVariants' && /^\$\.progression\.skills\[\d+\]\.levelCosts\[\d+\]\.(resource|item)$/.test(path)) return idFieldName(path);
      if (kind === 'favoriteItems' && /^\$\.stages\[\d+\]\.cost\.(resource|item)$/.test(path)) return idFieldName(path);
      if (kind === 'uniqueWeapons' && /^\$\.stars\[\d+\]\.cost\.(resource|item)$/.test(path)) return idFieldName(path);
      return undefined;
    })();
    if (costTarget === 'resource') add(path, node, '养成消耗资源', ['resourceDefinitions']);
    if (costTarget === 'item') add(path, node, '养成消耗物品', ['items']);
    if (kind === 'gachaPools' && path.startsWith('$.dupRewards.bonusResources.') && parentPath === '$.dupRewards.bonusResources') {
      add(path, path.slice(parentPath.length + 1), '重复奖励资源', ['resourceDefinitions']);
    }

    if (matches(path, rulesFor(TRIGGER_EVENT_PATHS, kind)) && isRecord(node)) {
      const eventKind = node.kind;
      const eventRules: Readonly<Record<string, readonly [string, string]>> = {
        resource: ['resource', 'resourceDefinitions'], spotLevel: ['spotId', 'spots'], item: ['itemId', 'items'],
        story: ['storyId', 'stories'], init: ['initId', 'inits'], area: ['areaId', 'areas'],
        shop: ['shopId', 'shops'], character: ['variantId', 'characterVariants'], cultivated: ['variantId', 'characterVariants'],
      };
      const eventRule = typeof eventKind === 'string' ? eventRules[eventKind] : undefined;
      if (eventRule) add(`${path}.${eventRule[0]}`, node[eventRule[0]], `触发事件 ${eventKind}`, [eventRule[1]]);
    }

    if ((conditionPath(kind, path) || AFFECTOR_CONDITION.test(relativeAffectorPath)) && isRecord(node)) {
      const target = typeof node.target === 'string' && Object.prototype.hasOwnProperty.call(TARGET_RULES, node.target) ? TARGET_RULES[node.target] : undefined;
      if (target) add(`${path}.key`, node.key, target[0], [target[1]]);
    }

    if ((matches(path, rulesFor(EFFECT_PATHS, kind)) || AFFECTOR_EFFECT.test(relativeAffectorPath)) && isRecord(node) && typeof node.op === 'string') {
      if (node.op === 'setTheme') themeEffectRoots.add(path);
      const effectRule = Object.prototype.hasOwnProperty.call(EFFECT_TARGETS,node.op) ? EFFECT_TARGETS[node.op] : undefined;
      if (effectRule) {
        const [relation, targetKind, field] = effectRule;
        const targetKinds = node.op === 'triggerStory' ? ['activeStories', 'passiveStories'] : [targetKind];
        add(`${path}.${field}`, node[field], relation, targetKinds);
        if (node.op === 'triggerStory' && typeof node.owner === 'string' && node.owner) add(`${path}.owner`, node.owner, '剧情沙盒角色', ['characterVariants']);
      }
      if (node.op === 'clearAllChatFlow' && typeof node.target === 'string' && node.target) {
        add(`${path}.target`, node.target, '角色聊天流', ['characterVariants']);
      }
      if (node.op === 'revealInformation' && isRecord(node.value)) {
        const target = safeRecord(node.value);
        if (target.entityKind === 'area' && typeof target.entityId === 'string') add(`${path}.value.entityId`, target.entityId, '告知 Area 信息', ['areas']);
        else if (target.entityKind === 'areaMap' && typeof target.entityId === 'string') add(`${path}.value.entityId`, target.entityId, '告知 AreaMap 信息', ['areaMaps']);
        else if (target.entityKind === 'areaMapNode' && typeof target.mapId === 'string') add(`${path}.value.mapId`, target.mapId, '告知 AreaMap 节点信息', ['areaMaps']);
      }
      const effectValue = isRecord(node.value) ? safeRecord(node.value) : undefined;
      if (node.op === 'applyAffector' && effectValue) {
        if (isRecord(effectValue.rule)) affectorRoots.add(path + '.value.rule');
        for (const [key, kinds, relation] of [['host', HOST_KINDS, 'Timed affector host'], ['target', FLOW_TARGET_KINDS, 'Timed affector flow target']] as const) {
          const raw = effectValue[key];
          if (!isRecord(raw)) continue;
          const at = safeRecord(raw);
          const targetKind = typedTargetKind(kinds, at.kind);
          if (targetKind) add(path + '.value.' + key + '.id', at.id, relation, [targetKind]);
        }
      }
      if (node.op === 'setTheme' && effectValue) {
        if ((effectValue.scope === 'area' || effectValue.scope === 'student') && typeof effectValue.entityKey === 'string') {
          const entity = targetKindOfEntityKey(effectValue.entityKey);
          const expectedKind = effectValue.scope === 'area' ? 'areas' : 'characterVariants';
          if (entity?.kind === expectedKind) add(`${path}.value.entityKey`, entity.id, '实体主题目标', [expectedKind]);
        }
      }
      if ((node.op === 'setEntityPresentation' || node.op === 'clearEntityPresentation') && typeof node.target === 'string') {
        const entity = targetKindOfEntityKey(node.target);
        if (entity) {
          const targetRef = { definitionKind: entity.kind, fullId: entity.id };
          add(`${path}.target`, entity.id, '实体表现目标', [entity.kind]);
          if (node.op === 'setEntityPresentation' && effectValue && typeof effectValue.optionId === 'string') {
            const locations = findEntries(entity.kind, entity.id)
              .flatMap(entry => entityPresentationLocations(entry, effectValue.optionId as string));
            add(`${path}.value.optionId`, effectValue.optionId, '实体表现选项', undefined, 'local', targetRef, locations);
          }
        }
      }
    }

    const expressionValue = isRecord(node) && node.type === 'value' && isRecord(node.value) ? safeRecord(node.value) : undefined;
    if (expressionValue && expressionValue.type === 'value' && isRecord(expressionValue.params)) {
      const expression = expressionValue;
      const params = isRecord(expression.params) ? expression.params : {};
      if (expression.source === 'res') add(`${path}.value.params.resource`, params.resource, '表达式资源', ['resourceDefinitions']);
      if (expression.source === 'spotLevel') add(`${path}.value.params.spot`, params.spot, '表达式 Spot', ['spots']);
      if (expression.source === 'areaSpotCount') add(`${path}.value.params.area`, params.area, '表达式 Area', ['areas']);
    }

    const segments = path.split(/[.\[\]]/).filter(Boolean);
    const isThemePath = segments.includes('theme') || segments.includes('customTheme')
      || [...themeEffectRoots].some(root => path.startsWith(`${root}.value.`));
    if (typeof node === 'string' && ['inits','areas','spots','enhancements','characterVariants','shops','colorEquipments'].includes(kind)
      && /^\$\.(?:presentation\.(?:default|additions\[\d+\]\.override)\.)?themeId$/.test(path)) add(path, node, '主题声明', ['themes']);
    if(typeof node==='string'&&kind==='themes'&&path==='$.baseThemeId')add(path,node,'基础主题',['themes']);
    if(typeof node==='string'&&kind==='themes'&&path==='$.colorId')add(path,node,'派生配色',['colorGroups']);
    const playPath = kind === 'views' ? path : ['areas','inits'].includes(kind) && path.startsWith('$.playPresentation.') ? '$.'+path.slice('$.playPresentation.'.length) : '';
    if(typeof node==='string' && playPath){
      if(playPath==='$.viewId')add(path,node,'共享界面方案',['views']);
      if(playPath==='$.themeId')add(path,node,'界面主题',['themes']);
      if(playPath==='$.colorId')add(path,node,'界面配色',['colorGroups']);
      if(/^\$\.art\.(areaHero|areaInnerHero)\.picId$/.test(playPath))add(path,node,'用途图片',['pics']);
    }
    if (typeof node === 'string' && path.endsWith('.colorGroupId') && isThemePath) add(path, node, '主题色组', ['colorGroups']);
    if (typeof node === 'string' && path.endsWith('.asset') && segments.includes('components') && isThemePath) add(path, node, '表现图片', ['pics']);
    if (isThemePath && path.endsWith('.value') && isRecord(parent) && parent.kind === 'image' && typeof node === 'string') {
      if (isQualifiedId(node)) add(path, node, '背景图片', ['pics']);
      else if (node.trim() && !/^(https?|data):|^[/\\.]/i.test(node)) add(path, node, '可能的背景图片', undefined, 'candidate', undefined, undefined, 'inferred');
    }

    if(affectorPath&&isRecord(parent)&&/\.target\.(entityId|mapId|nodeId)$/.test(relativeAffectorPath)){
      if(path.endsWith('.entityId')&&(parent.entityKind==='area'||parent.entityKind==='areaMap'))add(path,node,'临时信息目标',[parent.entityKind==='area'?'areas':'areaMaps']);
      if(parent.entityKind==='areaMapNode'){
        if(path.endsWith('.mapId'))add(path,node,'临时信息目标图',['areaMaps']);
        if(path.endsWith('.nodeId')&&typeof parent.mapId==='string'){
          const context={definitionKind:'areaMaps',fullId:parent.mapId};
          const locations=findEntries('areaMaps',parent.mapId).flatMap(entry=>isRecord(entry.value)&&Array.isArray(entry.value.nodes)?entry.value.nodes.flatMap((n,i)=>isRecord(n)&&n.id===node?[{ref:entry.ref,path:'$.nodes['+i+']'}]:[]):[]);
          add(path,node,'临时信息目标节点',undefined,'local',context,locations);
        }
      }
    }
    if(affectorPath&&isRecord(parent)&&/\.host\.(id|mapId|nodeId)$/.test(relativeAffectorPath)){
      if(parent.kind==='spot'&&path.endsWith('.id'))add(path,node,'提供功能的设施',['spots']);
      if(parent.kind==='mapNode'){
        if(path.endsWith('.mapId'))add(path,node,'提供功能的地图',['areaMaps']);
        if(path.endsWith('.nodeId')&&typeof parent.mapId==='string'){
          const context={definitionKind:'areaMaps',fullId:parent.mapId};
          const locations=findEntries('areaMaps',parent.mapId).flatMap(entry=>isRecord(entry.value)&&Array.isArray(entry.value.nodes)?entry.value.nodes.flatMap((n,i)=>isRecord(n)&&n.id===node?[{ref:entry.ref,path:'$.nodes['+i+']'}]:[]):[]);
          add(path,node,'提供功能的节点',undefined,'local',context,locations);
        }
      }
    }
    if(affectorPath&&isRecord(parent)&&/\.definition\.(areaId|mapId|shopId|initId|enhancementId|resource)$/.test(relativeAffectorPath)){
      const field=path.split('.').pop(),table=field==='areaId'?'areas':field==='mapId'?(parent.kind==='openMap'?'areaMaps':'maps'):field==='shopId'?'shops':field==='initId'?'inits':field==='enhancementId'?'enhancements':'resourceDefinitions';
      add(path,node,'提供功能的操作目标',[table]);
    }
    if((affectorPath||affectorRoots.has(path))&&isRecord(node)&&node.kind==='functionality'
      &&isRecord(node.host)&&node.host.kind==='mapNode'&&typeof node.host.mapId==='string'
      &&isRecord(node.definition)&&node.definition.kind==='investigate'&&isRecord(node.definition.discovery)
      &&Array.isArray(node.definition.discovery.selectors)){
      const mapId=node.host.mapId,context={definitionKind:'areaMaps',fullId:mapId};
      for(const [i,selector] of node.definition.discovery.selectors.entries()){
        if(!isRecord(selector)||selector.kind!=='node'&&selector.kind!=='group')continue;
        const group=selector.kind==='group',field=group?'groupId':'nodeId',table=group?'nodeGroups':'nodes',id=selector[field];
        const locations=findEntries('areaMaps',mapId).flatMap(entry=>{
          const list=isRecord(entry.value)?entry.value[table]:undefined;
          return Array.isArray(list)?list.flatMap((row,j)=>isRecord(row)&&row.id===id?[{ref:entry.ref,path:'$.'+table+'['+j+']'}]:[]):[];
        });
        add(path+'.definition.discovery.selectors['+i+'].'+field,id,group?'调查发现节点组':'调查发现节点',undefined,'local',context,locations);
      }
    }
    // These fields name their own declaration or a target in the product's navigation graph.
    if (affectorPath && isRecord(parent) && parent.kind==='graph' && relativeAffectorPath === '.nodeId' && typeof parent.graphId === 'string') {
      const context = { definitionKind: 'areaMaps', fullId: parent.graphId };
      const locations = findEntries('areaMaps', parent.graphId).flatMap(entry => {
        if (!isRecord(entry.value)) return [];
        const map = safeRecord(entry.value);
        return Array.isArray(map.nodes) ? map.nodes.flatMap((n, i) => isRecord(n) && n.id === node ? [{ ref: entry.ref, path: '$.nodes['+i+']' }] : []) : [];
      });
      add(path, node, '星图授权落点', undefined, 'local', context, locations);
    }
    if (affectorPath && isRecord(parent) && parent.kind==='graph' && /^(?:(?:\.entries\[\d+\])?\.capabilities\[\d+\])?\.graphId$/.test(relativeAffectorPath)) add(path,node,'星图授权目的地',['areaMaps']);
    if(kind==='areaMaps'&&isRecord(value)){
      const selector=/^\$\.(?:firstEntryDiscovery|nodes\[\d+\]\.functionalities\[\d+\]\.discovery)\.selectors\[\d+\]\.(nodeId|groupId)$/.exec(path);
      const membership=/^\$\.nodeGroups\[\d+\]\.nodeIds\[\d+\]$/.test(path);
      if(membership||selector){
        const table=selector?.[1]==='groupId'?'nodeGroups':'nodes';
        const list=value[table];
        const locations=Array.isArray(list)?list.flatMap((row,i)=>isRecord(row)&&row.id===node?[{ref:source,path:'$.'+table+'['+i+']'}]:[]):[];
        add(path,node,membership?'节点组成员':table==='nodeGroups'?'发现节点组':'发现节点',undefined,'local',source,locations);
      }
    }
    const declarationOrGraphAddress = (kind==='areaMaps'&&/^\$\.(?:nodeGroups\[\d+\]\.id|nodes\[\d+\]\.(?:id|functionalities\[\d+\]\.id|appearance\.constellation\.target\.nodeId)|edges\[\d+\]\.(?:fromNodeId|toNodeId))$/.test(path))
      || (kind === 'resourceDefinitions' && path === '$.resourceId')
      || (affectorPath && isRecord(parent) && parent.kind === 'graph'
        && /^(?:(?:\.entries\[\d+\])?\.capabilities\[\d+\])?\.(graphId|nodeId)$/.test(relativeAffectorPath));
    if (isRecord(node) && node.t === 'str' && typeof node.v === 'string' && segments.includes('extra') && isQualifiedId(node.v)) {
      add(`${path}.v`, node.v, 'Extra 扩展候选', undefined, 'candidate', undefined, undefined, 'inferred');
    } else if (typeof node === 'string' && isQualifiedId(node) && isIdLikeField(path) && !declaredPaths.has(path)
      && !isLocalActionAddress(path) && !declarationOrGraphAddress) {
      add(path, node, '未知扩展候选', undefined, 'candidate', undefined, undefined, 'inferred');
    }
  });

  return requests;
}
