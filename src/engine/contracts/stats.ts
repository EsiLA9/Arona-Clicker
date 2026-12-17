import type { AreaId, InitId, StoryId } from '../types/ids';

export type ResourceAmounts = Record<string, number>;
export const FLOW_COUNTERS = ['inflow', 'produced', 'clicked', 'rewarded', 'tradeCredit', 'consumed'] as const;
export type FlowCounter = (typeof FLOW_COUNTERS)[number];
export type ResourceFlowOrigin = Exclude<FlowCounter, 'inflow'> | 'adjustment';
export interface StatCounters extends Record<FlowCounter, ResourceAmounts> {
  itemsCollected: Record<string, number>;
  itemsUsed: Record<string, number>;
  spotsUnlocked: number;
  spotsUpgraded: number;
  storiesCompleted: number;
  enhancementsUnlocked: number;
  initsUnlocked: number;
  framesActive: number;
}
export interface InitStatCounters extends StatCounters { framesInInit: number; }
export interface RunStatsView {
  worldProgressId: string;
  counters: StatCounters;
  currentInit: InitId | null;
  currentArea: AreaId | null;
  resources: ResourceAmounts;
  completedStoryIdsThisRun: StoryId[];
}
export type InitStatsMap = Partial<Record<InitId, InitStatCounters>>;
export interface StatsSnapshot { global: StatCounters; init: InitStatsMap; currentRun: RunStatsView | null; }
export interface PersistedRunStats { initId: InitId; counters: StatCounters; completedStoryIdsThisRun: StoryId[]; }
export interface PersistedStats { global: StatCounters; init: InitStatsMap; runs: Record<string, PersistedRunStats>; }
export interface StatsContext {
  global: StatCounters; currentInit: InitId | null; currentInitStats: InitStatCounters | null; currentRun: RunStatsView | null;
}

/** 统计消费者（Condition / Runtime / UI）所需的只读查询端口。 */
export interface StatsQueryContext {
  getSnapshot(): StatsSnapshot;
  getContext(): StatsContext;
  evaluate(dsl: string): number | null;
  hasCompletedStoryThisRun(storyId: StoryId): boolean;
}
