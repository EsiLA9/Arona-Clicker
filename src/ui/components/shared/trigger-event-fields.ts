import type {TriggerEventDef} from '../../../engine/types/trigger';

/** Single set of event choices for both standalone and inline triggers. */
export const triggerEventLabels={tick:'周期检查',resource:'资源变化',spotLevel:'设施等级',item:'物品变化',story:'剧情完成',init:'世界线变化',area:'区域变化',shop:'商店交易',character:'获得角色',cultivated:'角色培养'} as const satisfies Record<TriggerEventDef['kind'],string>;
export const triggerEventReferences:Partial<Record<TriggerEventDef['kind'],readonly [string,string,readonly string[]][]>>={
 resource:[['resource','资源',['resourceDefinitions']]],spotLevel:[['spotId','设施',['spots']]],item:[['itemId','物品',['items']]],story:[['storyId','剧情',['stories']]],init:[['initId','世界线',['inits']]],area:[['areaId','区域',['areas']]],shop:[['shopId','商店',['shops']]],character:[['variantId','角色差分',['characterVariants']]],cultivated:[['variantId','角色差分',['characterVariants']]]
};
