import type { WorkingFieldInput } from '../../data-services/datapack/working-copy';
import type { ValuePath } from './structured-value';

export const ENTRY_FIELD_SEEDS: Record<string, { label: string; value: unknown }> = {
  owner: { label: '归属角色', value: '' },
  openingTitle: { label: '开幕标题', value: '' }, travelToStartContext: { label: '前往起始场景', value: true },
  availableInits: { label: '允许的 Init', value: [] },
  triggerCondition: { label: '触发条件', value: { type: 'OR', conditions: [] } },
  completionReward: { label: '完成奖励', value: { first: [], repeat: [] } }, completionStrategy: { label: '完成策略', value: 'simple' },
  conditionalRewards: { label: '条件奖励', value: [] }, branchGuards: { label: '分支门控', value: [] }, revealTriggers: { label: '揭示条件', value: [] },
  reactions: { label: '完结反应', value: [] }, followUps: { label: '独立后续', value: [] }, kizuna: { label: '羁绊邀请', value: { entryId: '' } },
  block: { label: '解除阻塞条件', value: { type: 'AND', conditions: [] } }, interruptible: { label: '可打断', value: true },
  leaveArea: { label: '允许离开区域', value: true }, blocksInteraction: { label: '阻塞玩家交互', value: false },
  tags: { label: '标签', value: [] }, extra: { label: '扩展数据', value: { t: 'dict', v: {} } },
};

export function workingEntryInput(entry: Record<string, unknown>, pending: readonly WorkingFieldInput[] | undefined, field: string): unknown {
  const raw = pending?.find(input => input.field === field)?.raw;
  if (raw !== undefined) {
    try { return JSON.parse(raw); } catch { return raw; }
  }
  return entry[field];
}

export const entryOutcomeFields = [
  'completionStrategy', 'completionReward', 'conditionalRewards', 'block', 'interruptible', 'leaveArea', 'blocksInteraction',
  'travelToStartContext', 'revealTriggers', 'branchGuards', 'reactions', 'followUps', 'kizuna',
] as const;

export type EntryOutcomeField = typeof entryOutcomeFields[number];

export function isEntryOutcomeField(path: ValuePath): path is readonly [EntryOutcomeField, ...(string | number)[]] {
  return entryOutcomeFields.includes(path[0] as EntryOutcomeField);
}
