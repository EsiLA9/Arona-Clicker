// ============================================================
// ui/components/tooltip-enhancement.ts — 强化诊断：条件/统计/产出描述
// 从 tooltip.ts 拆出：STAT_TEXT / describeStatDsl / describeConditionItem /
//   describeCondition / getSpotYieldBreakdown
// ============================================================

import { Condition, ConditionGroup } from '../../../engine/types/index';
import type { SpotDef } from '../../../data-services/contracts/world';
import type { YieldContext } from './tooltip-read-context';
import { renderConditionText } from '../../presentation/condition-presentation';

export { statText as describeStatDsl } from '../../presentation/condition-presentation';

/** 条件文本描述：单条原子条件或条件组（仅覆盖原型中使用的常见形式）。 */
export function describeCondition(
  cond: Condition | ConditionGroup | undefined,
  nameOf: (type: string, id: string) => string = (_, id) => id,
): string {
  return renderConditionText(cond, { nameOf, style: 'plain' });
}

export interface YieldBreakdown {
  outputs: readonly { resource: string; amount: number }[];
  total: number;
}

/** 与 TickSystem 一致地读取 Spot 各资源产出，供 hover 展示。 */
export function getSpotYieldBreakdown(ctx: YieldContext, spot: SpotDef): YieldBreakdown {
  const outputs = Object.entries(ctx.game.gameNumSystem.evaluateSpotYields(spot.id, ctx.game.state))
    .map(([resource, amount]) => ({ resource, amount }));
  return { outputs, total: outputs.reduce((sum, output) => sum + output.amount, 0) };
}
