import { collectedCharacterCount } from '../character/character-history';
import type { UIContext } from '../../runtime/context';
import type { AchievementViewItem } from '../../../arona-clicker/read-model/achievement-view';

export function groupRecordAchievements(items: readonly AchievementViewItem[]) {
  const groups = new Map<string, { initId: string; areaId: string; items: AchievementViewItem[] }>();
  for (const item of items) {
    const key = JSON.stringify([item.initId, item.areaId]);
    let group = groups.get(key);
    if (!group) {
      group = { initId: item.initId, areaId: item.areaId, items: [] };
      groups.set(key, group);
    }
    group.items.push(item);
  }
  return groups;
}

export function recordCounts(ctx: UIContext): readonly { id:string; label:string; value:number }[] {
  const registry = ctx.game.registry;
  return [
    {id:'students',label:'已收录学生',value:collectedCharacterCount(ctx.game)},
    {id:'stories',label:'故事',value:registry.stories.size},
    {id:'spots',label:'设施',value:registry.spots.size},
    {id:'items',label:'物品',value:registry.items.size},
  ];
}
