import type { ItemId, StoryId } from '../types/ids';
import type { InitStatCounters, ResourceFlowOrigin, PersistedRunStats, PersistedStats, StatCounters, StatsContext, StatsSnapshot } from '../contracts/stats';
import type { StatsState } from '../contracts/state-query';
import { parseStatCall } from '../expression/stat-dsl';
import type { StatsQueryContext, CharacterStatistics, CharacterStatSubject } from '../contracts/stats';
import { bump, emptyCounters, emptyInitCounters, copyCounters, copyInitMap, freshSnapshot } from './stats-counters';

/** Statistics have one owner per scope; the selected run view is projected, never persisted as a session. */
export class StatsService implements StatsQueryContext {
  private characterReader: (subject: CharacterStatSubject) => CharacterStatistics | null = () => null;

  setCharacterReader(read: (subject: CharacterStatSubject) => CharacterStatistics | null): void {
    this.characterReader = read;
  }

  characterStatistics(scope: 'global', subject: CharacterStatSubject): CharacterStatistics | null {
    return scope === 'global' ? this.characterReader(subject) : null;
  }

  private state: StatsState | null = null;
  private stats: PersistedStats = freshSnapshot();

  setState(state: StatsState): void { this.state = state; }

  beginCommandDraft(state: StatsState): { install(): void; discard(): void } {
    const prior = this.stats, priorState = this.state;
    const init = { ...prior.init }, runs = { ...prior.runs };
    if (state.activeInit && init[state.activeInit]) init[state.activeInit] = copyCounters(init[state.activeInit]!);
    const id = state.worldProgressId;
    if (id && runs[id]) runs[id] = cloneRun(runs[id]);
    this.state = state;
    this.stats = { global: copyCounters(prior.global), init, runs };
    let installed = false;
    return {
      install: () => { installed = true; this.state = priorState; },
      discard: () => { this.state = priorState; if (!installed) this.stats = prior; },
    };
  }

  reset(): void { this.stats = freshSnapshot(); }

  bindRun(): void {
    const initId = this.state?.activeInit, id = this.state?.worldProgressId;
    if (!id || !initId) return;
    const existing = this.stats.runs[id];
    if (existing && existing.initId !== initId) throw new Error('StatsRunOwnerMismatch');
    if (!existing) this.stats.runs[id] = { initId, counters: emptyCounters(), completedStoryIdsThisRun: [] };
  }

  retireRun(id: string | undefined): void { if (id) delete this.stats.runs[id]; }

  private activeRun(): PersistedRunStats | undefined {
    if (!this.state?.activeInit || !this.state?.worldProgressId) return undefined;
    return this.stats.runs[this.state.worldProgressId];
  }

  private runView(): StatsSnapshot['currentRun'] {
    const run = this.activeRun();
    if (!run || !this.state?.worldProgressId) return null;
    return {
      currentInit: run.initId, worldProgressId: this.state.worldProgressId, currentArea: this.state.currentAreaId ?? null,
      counters: copyCounters(run.counters), resources: { ...this.state.resources },
      completedStoryIdsThisRun: [...run.completedStoryIdsThisRun],
    };
  }

  getSnapshot(): StatsSnapshot {
    return { global: copyCounters(this.stats.global), init: copyInitMap(this.stats.init), currentRun: this.runView() };
  }

  getContext(): StatsContext {
    const initId = this.state?.activeInit, init = initId ? this.stats.init[initId] : null;
    return { global: copyCounters(this.stats.global), currentInit: initId || null,
      currentInitStats: init ? copyCounters(init) : null, currentRun: this.runView() };
  }

  // --- 统计查询 DSL ---

  /** 按受限函数 DSL 求值统计值；无法解析或目标不存在返回 null。 */
  evaluate(dsl: string): number | null {
    const query = parseStatCall(dsl);
    if (!query) return null;
    if ('subject' in query.def) {
      return query.key ? this.characterStatistics(query.def.scope, { kind: query.def.subject, id: query.key })?.[query.def.metric] ?? null : null;
    }
    const counters = this.selectCounters(query);
    if (!counters) return null;
    const value = (counters as unknown as Record<string, number | Record<string, number>>)[query.def.metric];
    if (typeof value === 'number') return value;
    if (!query.key) return null;
    return value[query.key] ?? 0;
  }

  // --- 持久化 ---

  getPersistable(): PersistedStats { return cloneStats(this.stats); }
  restore(input: PersistedStats): void { this.stats = cloneStats(input); }

  // --- mutation 同步钩子（由 StateMutationService 在同点调用） ---

  private activeCounters(): StatCounters[] {
    const rows = [this.stats.global], init = this.currentInitStats(), run = this.activeRun();
    if (init) rows.push(init);
    if (run) rows.push(run.counters);
    return rows;
  }

  /** Only the writer knows whether two credits are a production, a click, a gift or a trade.
   * A set/correction changes the balance without minting economic activity. */
  recordResourceFlow(resource: string, delta: number, origin: ResourceFlowOrigin): void {
    if (!Number.isFinite(delta)) throw new Error('NonFiniteResourceFlow:' + resource);
    if (!delta || origin === 'adjustment') return;
    if ((delta < 0) !== (origin === 'consumed')) throw new Error('InvalidResourceFlowDirection:' + origin);
    for (const row of this.activeCounters()) {
      if (delta > 0) bump(row.inflow, resource, delta);
      bump(row[origin], resource, Math.abs(delta));
    }
  }

  recordItemChange(itemId: ItemId, count: number): void {
    for (const row of this.activeCounters()) bump(count >= 0 ? row.itemsCollected : row.itemsUsed, itemId, Math.abs(count));
  }

  recordSpotLevel(oldLevel: number, newLevel: number): void {
    if (newLevel <= oldLevel) return;
    for (const row of this.activeCounters()) row[oldLevel <= 0 ? 'spotsUnlocked' : 'spotsUpgraded']++;
  }
  recordEnhancementUnlocked(): void { for (const row of this.activeCounters()) row.enhancementsUnlocked++; }
  recordInitUnlocked(): void { for (const row of this.activeCounters()) row.initsUnlocked++; }
  recordStoryCompleted(storyId: string): void {
    for (const row of this.activeCounters()) row.storiesCompleted++;
    const run = this.activeRun();
    if (run && !run.completedStoryIdsThisRun.includes(storyId)) run.completedStoryIdsThisRun.push(storyId);
  }
  hasCompletedStoryThisRun(storyId: StoryId): boolean { return this.activeRun()?.completedStoryIdsThisRun.includes(storyId) ?? false; }

  recordTick(frames = 1): void {
    for (const row of this.activeCounters()) row.framesActive += frames;
    const init = this.currentInitStats();
    if (init) init.framesInInit += frames;
  }

  private selectCounters(query: { def: { scope: string }; initId?: string }): StatCounters | null {
    switch (query.def.scope) {
      case 'global': return this.stats.global;
      case 'currentRun': return this.activeRun()?.counters ?? emptyCounters();
      case 'init': return query.initId ? (this.stats.init[query.initId] ?? emptyCounters()) : null;
      default: return null;
    }
  }
  private currentInitStats(): InitStatCounters | null {
    const id = this.state?.activeInit;
    if (!id) return null;
    return this.stats.init[id] ?? (this.stats.init[id] = emptyInitCounters());
  }
}

function cloneRun(row: PersistedRunStats): PersistedRunStats {
  return { initId: row.initId, counters: copyCounters(row.counters), completedStoryIdsThisRun: [...row.completedStoryIdsThisRun] };
}
function cloneStats(stats: PersistedStats): PersistedStats {
  return { global: copyCounters(stats.global), init: copyInitMap(stats.init),
    runs: Object.fromEntries(Object.entries(stats.runs).map(([id, run]) => [id, cloneRun(run)])) };
}
