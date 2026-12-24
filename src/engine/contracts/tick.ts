import type { TimedAffectorTransition } from './timed-affector';

// Offline estimates and the live clock use the same nominal frame duration.
export const TICK_INTERVAL_MS = 1000;

/** One actual credit operation on a resource account, not the contribution of any individual Spot. */
export interface ProductionResult {
  readonly scope: 'resource';
  readonly frame: number;
  readonly resource: string;
  readonly amount: number;
}

export interface TickResult {
  readonly frame: number;
  readonly productions: readonly ProductionResult[];
  readonly grants: TimedAffectorTransition;
}

export interface AdvanceReport {
  readonly requested: number;
  readonly completed: number;
  readonly fromF: number;
  readonly throughF: number;
  readonly totals: readonly Readonly<{ resource: string; actual: number }>[];
  readonly stop: 'complete' | 'cancelled' | 'interrupted' | 'frame-rejected' | 'indeterminate';
  readonly failedFrame?: number;
  readonly reason?: string;
  readonly lastOperationId?: string;
}
