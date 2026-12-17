import type { DatapackListField, DatapackSingletonField } from '../../data-services/datapack/fragment-parser';

export type EntityTable = DatapackListField | DatapackSingletonField | 'extras';
export const entityRoutes = {
  datapacks: { label: '数据包', fields: {
    gearConfig: '装备配置', characterPersistConfig: '角色持久化', affectionConfig: '好感配置', extras: '扩展值',
  } },
  story: { label: '剧情', fields: {
    stories: '故事', activeStories: '主动入口', passiveStories: '被动入口', passivePools: '被动池', storyDirectories: '剧情目录',
  } },
  world: { label: 'IAS', fields: {
    inits: '世界线', areas: '区域', spots: '地点', areaMaps: '区域导航图', maps: '玩法地图',
  } },
  characters: { label: '角色', fields: {
    characters: '角色原型', characterVariants: '变体', charaProfiles: '演出档案', cultivateCurves: '培养曲线', gears: '装备', favoriteItems: '爱用品', uniqueWeapons: '专属武器', traits: '特质',
  } },
  economy: { label: '物资', fields: {
    items: '物品', dropTables: '掉落表', shops: '商店', gachaPools: '招募池',
  } },
  rules: { label: '规则', fields: {
    enhancements: '强化', triggerDefs: '触发器', affectorPacks: '效果包', funcletDefs: '函数', milestones: '里程碑', milestoneListeners: '监听', achievements: '成就',
  } },
  operations: { label: '行动', fields: {
    operationEvents: '事件', operationLocations: '行动地点', operationActions: '动作', studentOperationProfiles: '学生档案', operationStrategyProfiles: '策略', operationCardPools: '卡池',
  } },
  presentation: { label: '表现', fields: {
    pics: '图片', resourceDefinitions: '资源定义', tags: '标签', colorGroups: '配色组', colorEquipments: '配色装备', themeDesigns: '主题',
  } },
} as const satisfies Record<string, {label: string; fields: Partial<Record<EntityTable, string>>}>;

export type EntitySection = keyof typeof entityRoutes;
export const entityFields = (Object.keys(entityRoutes) as EntitySection[]).flatMap(section =>
  Object.entries(entityRoutes[section].fields).map(([key, label]) => ({
    section, table: key as EntityTable, label,
    identity: section === 'datapacks' ? 'config' : key === 'resourceDefinitions' ? 'resourceId' : 'id',
  })));
export const entityRoute = (table: string) => entityFields.find(field => field.table === table);
