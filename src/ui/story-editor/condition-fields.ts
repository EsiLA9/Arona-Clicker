export function entryConditionField(path: readonly (string | number)[]): { label: string; optional?: boolean; absent?: string } | undefined {
  if (path.length === 1) {
    if (path[0] === 'triggerCondition') return { label: '触发条件' };
    if (path[0] === 'block') return { label: '解除阻塞条件', optional: true, absent: '未设置阻塞' };
  }
  if (path.length !== 3 || typeof path[1] !== 'number' || path[2] !== 'condition') return;
  if (path[0] === 'conditionalRewards') return { label: '奖励条件' };
  if (path[0] === 'revealTriggers') return { label: '揭示条件', optional: true, absent: '无条件揭示' };
  if (path[0] === 'reactions') return { label: '反应条件', optional: true, absent: '匹配事件即执行' };
}
