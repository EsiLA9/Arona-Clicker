import type { WitnessWriter } from '../../../engine/contracts/witness';
import { WatchRegistrations } from './watch-registrations';
import type { Registry } from '../../../data-services/registry/registry';
import type { DevLog } from '../../../engine/core/dev-log';
import type { ConditionState } from '../../../engine/contracts/state-query';
import type { EffectEngine } from '../../../engine/effect/effect-engine';
import type { ConditionSystem } from '../../../engine/expression/condition-system';
import type { RegistrationTicket, TriggerRegistrationRequest, TriggerRuntimeAction, TriggerRuntimeActionResult, TriggerSystem } from '../../../engine/effect/trigger-system';
import type { TriggerEventDef } from '../../../engine/types/trigger';
import type { PlayerState } from '../../types/state';
import { ready } from '../../runtime/command-commit';
import { rejected } from '../../contracts/runtime/command-outcome';
import type { StateMutationService } from '../../state/state-mutation-service';
import {
  deriveDesiredMilestoneWatches,
  firstUnsupportedMilestoneLeaf,
  type DesiredMilestoneWatch,
  type MilestoneWakeSource,
} from './milestone-domain';

type WatchRecord = { watch: DesiredMilestoneWatch; handle: string; tickets: RegistrationTicket[]; descriptor: string };

function eventOf(source: MilestoneWakeSource): TriggerEventDef {
  switch (source.kind) {
    case 'resource': return { kind: 'resource', resource: source.resourceId };
    case 'item': return { kind: 'item', itemId: source.itemId };
    case 'spotLevel': return { kind: 'spotLevel', spotId: source.spotId };
    case 'story': return { kind: 'story', storyId: source.storyId };
  }
}

export class MilestoneAdapter {
  private readonly registrations = new WatchRegistrations<WatchRecord>();
  private readonly records = this.registrations.records;
  private readonly handles = this.registrations.handles;

  beginWatchDraft() { return this.registrations.begin(); }
  private readonly inFlight = new Set<string>();
  private readonly allowedCommits = new Map<string, { state: PlayerState; record: WatchRecord }>();
  private readonly reportedUnsupported = new Map<string, string>();
  private reconciling = false;
  private refreshPending = false;

  constructor(
    private readonly triggers: TriggerSystem,
    private readonly conditions: ConditionSystem,
    private readonly mutations: StateMutationService,
    private readonly getState: () => PlayerState,
    private readonly registry: Registry,
    private readonly registrationNamespace = 'milestone',
    private readonly effectEngine?: EffectEngine,
    private readonly devLog?: DevLog,
  ) {
    this.mutations.setMilestoneCompletionValidator((state, id) => this.validateCommit(state, id));
  }

  reconcileCurrent(settle = true): void {
    if (this.reconciling) { this.refreshPending = true; return; }
    this.reconciling = true;
    try {
      do {
        this.refreshPending = false;
        this.applyDesired(settle);
      } while (this.refreshPending);
    } finally {
      this.reconciling = false;
    }
  }

  withdrawAll(): void {
    for (const [id, record] of [...this.records]) this.withdrawRecord(id, record);
  }

  handleRuntimeAction(action: TriggerRuntimeAction, witness?: WitnessWriter): TriggerRuntimeActionResult {
    if (action.kind !== 'milestone') return { kind: 'not-committed' };
    const record = this.handles.get(action.handle);
    if (!record) return { kind: 'not-committed' };
    return this.attemptCompletion(record, witness) ? { kind: 'success' } : { kind: 'not-committed' };
  }

  private applyDesired(settle: boolean): void {
    const state = this.getState();
    const desired = new Map(deriveDesiredMilestoneWatches(this.registry, state).map(watch => [watch.milestoneId, watch]));
    this.reportUnsupportedWatches(state, new Set(desired.keys()));
    for (const [id, record] of [...this.records]) {
      const next = desired.get(id);
      if (!next || JSON.stringify(next) !== record.descriptor) this.withdrawRecord(id, record);
    }
    for (const [id, watch] of desired) {
      if (this.records.has(id)) continue;
      const handle = `${this.registrationNamespace}:action:${id}`;
      const record: WatchRecord = { watch, handle, tickets: [], descriptor: JSON.stringify(watch) };
      this.registrations.set(id, record);
      try {
        this.registerSources(record);
      } catch (error) {
        this.withdrawRecord(id, record);
        throw error;
      }
    }
    if (settle) for (const record of [...this.records.values()]) this.attemptCompletion(record);
  }

  private reportUnsupportedWatches(state: PlayerState, desiredIds: ReadonlySet<string>): void {
    if (!this.devLog) return;
    const completed = new Set(state.milestoneProgress?.completed ?? []);
    const listeners = new Map(
      [...this.registry.milestoneListeners.values()].map(listener => [listener.milestoneId, listener]),
    );
    for (const definition of this.registry.milestones.values()) {
      const listener = listeners.get(definition.id);
      if (completed.has(definition.id) || !listener) continue;
      const area = this.registry.areas.get(listener.areaId);
      if (!area || area.initId !== state.activeInit || !state.visitedAreas?.includes(area.id)) continue;
      if (desiredIds.has(definition.id)) {
        this.reportedUnsupported.delete(definition.id);
        continue;
      }
      const leaf = firstUnsupportedMilestoneLeaf(this.registry, definition.condition, area.initId);
      if (!leaf) continue;
      const descriptor = JSON.stringify({
        listenerId: listener.id,
        areaId: area.id,
        condition: definition.condition,
      });
      if (this.reportedUnsupported.get(definition.id) === descriptor) continue;
      this.reportedUnsupported.set(definition.id, descriptor);
      this.devLog.record(`Milestone ${definition.id} Listener ${listener.id} Area ${area.id} cannot establish a reliable Watch`, {
        source: 'milestone',
        level: 'error',
        details: `unsupported leaf: target=${leaf.target}; key=${leaf.key}; comparator=${leaf.comparator}`,
      });
    }
  }

  private registerSources(record: WatchRecord): void {
    for (const [index, source] of record.watch.sources.entries()) {
      const key = `${this.registrationNamespace}:${record.watch.milestoneId}:${index}`;
      const request: TriggerRegistrationRequest = {
        key,
        triggerId: key,
        tags: new Set(),
        group: `${this.registrationNamespace}:runtime`,
        def: { id: key, on: eventOf(source), effects: [], once: false },
        origin: { kind: 'watch', domain: 'milestone', subject: record.watch.milestoneId, wake: index },
        action: { kind: 'milestone', handle: record.handle },
      };
      this.triggers.register(request);
      const ticket = this.triggers.ticketOf(key)!;
      if (this.records.get(record.watch.milestoneId) !== record) {
        this.triggers.withdrawOwnedWatch(ticket);
        continue;
      }
      record.tickets.push(ticket);
    }
  }

  private attemptCompletion(record: WatchRecord, witness?: WitnessWriter): boolean {
    if (this.mutations.hasRuleDraft) return this.completeInDraft(record, witness);
    // A direct event isn't a domain commit. Preserve its watch and allow the
    // next real domain boundary to settle it; never claim a reward prefix.
    if (this.mutations.commandCommit.isBusy) return false;
    const current = this.currentWatch(record.watch.milestoneId);
    if (!current || JSON.stringify(current) !== record.descriptor) return false;
    const outcome = this.mutations.commandCommit.execute('milestone.complete', () =>
      this.completeInDraft(record, witness) ? ready(true) : rejected('denied', 'MilestoneNotEligible'));
    if (outcome.status === 'committed') return true;
    if (outcome.status === 'indeterminate' || outcome.category !== 'denied') {
      throw new Error(outcome.status === 'rejected' ? outcome.diagnostic?.message ?? outcome.reason : outcome.reason);
    }
    return false;
  }

  private completeInDraft(record: WatchRecord, witness?: WitnessWriter): boolean {
    const id = record.watch.milestoneId;
    if (this.inFlight.has(id)) return false;
    this.inFlight.add(id);
    try {
      const current = this.currentWatch(id);
      const state = this.getState();
      if (!current || JSON.stringify(current) !== record.descriptor
        || !this.conditions.evaluateExpr(current.condition, state as ConditionState, witness)) return false;
      this.allowedCommits.set(id, { state, record });
      let committed = false;
      try { committed = this.mutations.completeMilestone(id); }
      finally { this.allowedCommits.delete(id); }
      if (committed || this.getState().milestoneProgress?.completed.includes(id)) this.withdrawRecord(id, record);
      if (committed) this.executeListenerThen(id, witness);
      return committed;
    } finally {
      this.inFlight.delete(id);
    }
  }

  private validateCommit(state: PlayerState, id: string): boolean {
    const grant = this.allowedCommits.get(id);
    return !!grant && grant.state === state && this.records.get(id) === grant.record;
  }

  private currentWatch(id: string): DesiredMilestoneWatch | undefined {
    return deriveDesiredMilestoneWatches(this.registry, this.getState()).find(watch => watch.milestoneId === id);
  }

  private executeListenerThen(milestoneId: string, witness?: WitnessWriter): void {
    const listener = [...this.registry.milestoneListeners.values()].find(item => item.milestoneId === milestoneId);
    if (!listener?.then.length) return;
    if (!this.effectEngine) throw new Error('MilestoneEffectEngineUnavailable');
    this.effectEngine.applyEffects(listener.then, { origin: ['watch', 'milestone', milestoneId, listener.id] }, witness);
  }

  private withdrawRecord(id: string, record: WatchRecord): void {
    for (const ticket of record.tickets) this.triggers.withdrawOwnedWatch(ticket);
    this.registrations.delete(id, record);
    this.refreshPending = this.reconciling;
  }
}
