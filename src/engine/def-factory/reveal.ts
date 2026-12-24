// ============================================================
// engine/def-factory/reveal.ts — 揭示 Trigger 共享构造
// base 数据揭示递进的标准门槛：credit 持有量 / credit 累计流入。
// ============================================================

import type { RevealTarget, RevealTrigger } from '../contracts/reveal';
import { cond, and } from './condition';

/** 「全局累计流入达到 N 信用点」的统计 DSL key（揭示递进的标准门槛）。 */
export const CREDIT_INFLOW_STAT = '$GlobalInflowAmount base:resource:credit';

/** 持有指定资源 ≥ amount 门槛的揭示 Trigger。 */
export const revealResource = (
  target: RevealTarget,
  resourceId: string,
  amount: number,
): RevealTrigger => ({
  reveal: target,
  condition: and(cond('resource', resourceId, '>=', amount)),
});

/** 全局累计流入达到 N 信用点门槛的揭示 Trigger。 */
export const revealCredit = (
  target: RevealTarget,
  inflowAmount: number,
): RevealTrigger => ({
  reveal: target,
  condition: and(cond('stat', CREDIT_INFLOW_STAT, '>=', inflowAmount)),
});
