import type { StoryEffectBinding, StoryEffectStart } from '../../types/story-state';
import type { StoryEntryDef } from '../../../data-services/contracts/story-entry';
import type { PlayerState } from '../../types/state';
import type { StoryError, StoryStartResult } from '../../contracts/runtime/results';
import type { StoryMutationPort } from '../../contracts/runtime/mutation';
import { ready, type CommandCommit } from '../../runtime/command-commit';
import { sameStoryBinding, STORY_START_SCAN_LIMIT, STORY_START_TURN_LIMIT, STORY_START_DIAGNOSTIC_LIMIT } from './story-effect-binding';

export interface StoryEffectStartDiagnostic {
  readonly requestId: string;
  readonly entryId: string;
  readonly state: 'busy' | 'held-source' | 'held-condition' | 'retry' | 'accepted' | 'completed' | 'terminal' | 'indeterminate';
  readonly detail?: string;
}

type StoryEffectSweep = {
  world: string;
  permit: () => void;
  ids: readonly string[];
  next: number;
  wakeAgain: boolean;
};
type StoryEffectWake = { world: string; permit: () => void; timer?: ReturnType<typeof setTimeout> };

export type EffectHandoff =
  | { kind: 'handled'; result: StoryStartResult }
  | { kind: 'waiting'; state: StoryEffectStartDiagnostic['state']; detail: string; error: StoryError };

export interface StoryEffectQueuePorts {
  state(): Pick<PlayerState, 'worldProgressId' | 'storyEffectStarts' | 'storyLog'>;
  readonly commandCommit: Pick<CommandCommit, 'isBusy' | 'isQuarantined' | 'execute'>;
  readonly mutations: Pick<StoryMutationPort, 'enqueueStoryEffectStart' | 'takeStoryEffectStart' | 'requireExplicitStoryEffectRetry'>;
  publishQueued(request: StoryEffectStart): void;
  captureStartPermit(): () => void;
  inTransaction(): boolean;
  entry(id: string): StoryEntryDef | undefined;
  binding(entry: StoryEntryDef): StoryEffectBinding | undefined;
  isOwnerBusy(owner: string | null): boolean;
  hasNestedStory(): boolean;
  hasInstalled(request: StoryEffectStart): boolean;
  handoff(request: StoryEffectStart, entry: StoryEntryDef): EffectHandoff;
  diagnostic(message: string, detail: string): void;
}

/** Owns the bounded pump and retry barrier, never a second copy of PlayerState's durable queue. */
export class StoryEffectQueue {
  private effectWake?: StoryEffectWake;
  private effectSweep?: StoryEffectSweep;
  private unrecordedRetryGate?: StoryEffectStart;
  private drainingEffectStarts = false;
  private disposed = false;
  private readonly effectStartDiagnostics = new Map<string, StoryEffectStartDiagnostic>();
  private readonly requestResults = new Map<string, StoryStartResult>();

  constructor(private readonly ports: StoryEffectQueuePorts) {}
  private get state() { return this.ports.state(); }

  /** Discarded command attempts never wake the pump or consume previously committed work. */
  stageRequest(request: StoryEffectStart): boolean {
    if (!this.ports.mutations.enqueueStoryEffectStart(request)) return false;
    this.ports.publishQueued(request);
    return true;
  }

  recordResult(requestId: string, result: StoryStartResult): void {
    this.requestResults.set(requestId, result);
    while (this.requestResults.size > STORY_START_DIAGNOSTIC_LIMIT) this.requestResults.delete(this.requestResults.keys().next().value!);
  }

  getStartRequestResult(requestId: string): StoryStartResult | null {
    return structuredClone(this.requestResults.get(requestId) ?? null);
  }

  dispose(): void {
    this.disposed = true;
    this.cancelEffectWake();
    this.effectSweep = undefined;
  }

  private cancelEffectWake(): void {
    if (this.effectWake?.timer !== undefined) clearTimeout(this.effectWake.timer);
    this.effectWake = undefined;
  }

  private permitIsValid(permit: () => void): boolean {
    try { permit(); return true; } catch { return false; }
  }

  scheduleCommittedStarts(world = this.state.worldProgressId, continuation = false): void {
    if (this.disposed || !world || this.state.worldProgressId !== world || !this.state.storyEffectStarts?.length
      || this.ports.commandCommit.isQuarantined || this.hasUnrecordedRetryGate) return;
    let permit: () => void;
    try { permit = this.ports.captureStartPermit(); } catch { return; }
    if (this.effectSweep && (this.effectSweep.world !== world || !this.permitIsValid(this.effectSweep.permit))) {
      this.effectSweep = undefined;
    }
    if (this.effectSweep && !continuation) this.effectSweep.wakeAgain = true;
    if (this.effectWake) {
      if (this.effectWake.world === world && this.permitIsValid(this.effectWake.permit)) return;
      this.cancelEffectWake();
    }
    const wake: StoryEffectWake = { world, permit };
    this.effectWake = wake;
    const run = () => {
      if (this.effectWake !== wake) return;
      this.effectWake = undefined;
      // An old world, instance or revoked lease does not gain authority from a scheduled callback.
      if (!this.permitIsValid(wake.permit) || this.state.worldProgressId !== wake.world) return;
      this.processCommittedStarts();
    };
    if (continuation || this.drainingEffectStarts) wake.timer = setTimeout(run, 0);
    else queueMicrotask(run);
  }

  get hasUnrecordedRetryGate(): boolean {
    // A parked unresolved world must not be silently snapshotted under another active world.
    return this.unrecordedRetryGate !== undefined;
  }

  private recordExplicitRetryGate(request: StoryEffectStart): boolean {
    if (request.retryPolicy === 'explicit-only') return true;
    const result = this.ports.commandCommit.execute('story.effect.retry-gate', () => {
      if (!this.ports.mutations.requireExplicitStoryEffectRetry(request)) throw new Error('StoryEffectRequestChanged');
      return ready({ requestId: request.requestId });
    });
    if (result.status === 'committed') return true;
    this.unrecordedRetryGate = request;
    return false;
  }

  stageOutcome(request: StoryEffectStart, state: StoryEffectStartDiagnostic['state'], detail?: string): void {
    const prior = this.effectStartDiagnostics.get(request.requestId);
    if (prior?.state === state && prior.detail === detail) return;
    this.effectStartDiagnostics.delete(request.requestId);
    this.effectStartDiagnostics.set(request.requestId, { requestId: request.requestId, entryId: request.entryId, state, ...(detail ? { detail } : {}) });
    while (this.effectStartDiagnostics.size > STORY_START_DIAGNOSTIC_LIMIT) {
      this.effectStartDiagnostics.delete(this.effectStartDiagnostics.keys().next().value!);
    }
    if (detail && state !== 'busy') {
      try { this.ports.diagnostic('剧情启动请求', request.requestId + ' · ' + detail); } catch { /* diagnostics are not business */ }
    }
  }

  /** Detached, bounded diagnostic history; the pending world queue remains the authority. */
  getEffectStartDiagnostics(): readonly StoryEffectStartDiagnostic[] {
    return structuredClone([...this.effectStartDiagnostics.values()]);
  }

  private consumePriorStoryStart(request: StoryEffectStart): 'not-settled' | 'reconciled' | 'blocked' {
    const completion = this.state.storyLog.find(row => row.completionId[0] === request.worldProgressId
      && row.completionId[1] === request.requestId && row.entryId === request.entryId && row.rootStoryId === request.binding.rootStoryId);
    const owner = this.ports.hasInstalled(request);
    if (!completion && !owner) return 'not-settled';
    const outcome = this.ports.commandCommit.execute('story.effect.reconcile', () => {
      if (!this.ports.mutations.takeStoryEffectStart(request)) throw new Error('StoryEffectRequestChanged');
      return ready({ requestId: request.requestId });
    });
    this.stageOutcome(request, outcome.status === 'committed' ? completion ? 'completed' : 'accepted' : 'retry',
      outcome.status === 'committed' ? undefined : outcome.reason);
    return outcome.status === 'committed' ? 'reconciled' : 'blocked';
  }

  processCommittedStarts(only?: { owner: string | null; explicit: true }): StoryStartResult | undefined {
    if (this.disposed || this.ports.inTransaction() || this.drainingEffectStarts || this.hasUnrecordedRetryGate
      || this.ports.commandCommit.isBusy || this.ports.commandCommit.isQuarantined) return;
    const world = this.state.worldProgressId;
    if (!world) return;
    let permit: () => void;
    try { permit = this.ports.captureStartPermit(); } catch { return; }

    const existing = this.effectSweep;
    const sweep = only ? undefined : existing?.world === world && this.permitIsValid(existing.permit)
      ? existing : { world, permit, ids: (this.state.storyEffectStarts ?? []).map(row => row.requestId), next: 0, wakeAgain: false };
    if (sweep) this.effectSweep = sweep;
    const ids = sweep?.ids ?? (this.state.storyEffectStarts ?? []).filter(row => row.owner === only?.owner).map(row => row.requestId);
    let next = sweep?.next ?? 0;

    this.drainingEffectStarts = true;
    try {
      let inspected = 0, attempts = 0, consumed = false;
      let finalResult: StoryStartResult | undefined;
      // Explicit input is one user authorization, not a sweep across every rejected request.
      while (next < ids.length && (only || inspected < STORY_START_SCAN_LIMIT && attempts < STORY_START_TURN_LIMIT)) {
        if (this.ports.commandCommit.isQuarantined || this.hasUnrecordedRetryGate || !this.permitIsValid(permit)
          || this.state.worldProgressId !== world) break;
        inspected++;
        const id = ids[next++];
        const queue = this.state.storyEffectStarts ?? [];
        const request = queue.find(row => row.requestId === id);
        if (!request || request.worldProgressId !== world || only && request.owner !== only.owner) continue;
        const recovery = this.consumePriorStoryStart(request);
        if (recovery !== 'not-settled') {
          attempts++;
          consumed ||= recovery === 'reconciled';
          if (recovery === 'blocked' && !this.ports.commandCommit.isQuarantined) this.recordExplicitRetryGate(request);
          if (only) break;
          continue;
        }
        // Compare against current facts, not an earlier slice's snapshot of blocked owners.
        const first = queue.find(row => row.owner === request.owner && row.causalChainId === request.causalChainId);
        if (first?.requestId !== id) continue;
        const wait = (state: StoryEffectStartDiagnostic['state'], detail: string, error: import('../../contracts/runtime/results').StoryError) => {
          this.stageOutcome(request, state, detail);
          finalResult ??= { success: false, storyId: request.entryId, error, detail };
        };
        if (this.ports.isOwnerBusy(request.owner) || this.ports.hasNestedStory()) {
          wait('busy', 'StoryEffectOwnerBusy', 'Busy');
          continue;
        }
        const entry = this.ports.entry(request.entryId);
        let binding: StoryEffectBinding | undefined;
        try { binding = entry && this.ports.binding(entry); }
        catch (error) {
          wait('held-source', error instanceof Error ? error.message : 'StoryEffectSourceUnverifiable', 'StoryStartWaitingForSource');
          continue;
        }
        if (!binding || !sameStoryBinding(request.binding, binding)) {
          wait('held-source', binding ? 'StoryEffectDefinitionOrWinnerChanged' : 'StoryEffectSourceMissing', 'StoryStartWaitingForSource');
          continue;
        }
        if (!only && request.retryPolicy === 'explicit-only') {
          const previous = this.effectStartDiagnostics.get(id);
          // The prior description is illustrative only. No diagnostic state grants permission.
          wait('retry', previous?.state === 'retry' && previous.detail || 'StoryEffectRetryRequired', 'PlaybackFailed');
          continue;
        }
        attempts++;
        const launch = this.ports.handoff(request, entry!);
        if (launch.kind === 'handled') {
          consumed = true;
          finalResult = launch.result;
        } else {
          const known = launch.state !== 'retry' || this.recordExplicitRetryGate(request);
          wait(known ? launch.state : 'indeterminate', known ? launch.detail : 'StoryEffectRetryGateUnconfirmed', launch.error);
          if (only) finalResult = { success: false, storyId: request.entryId, error: launch.error,
            detail: known ? launch.detail : 'StoryEffectRetryGateUnconfirmed' };
        }
        if (only) break;
      }
      if (sweep) {
        sweep.next = next;
        if (this.ports.commandCommit.isQuarantined || this.hasUnrecordedRetryGate || !this.permitIsValid(sweep.permit)
          || this.state.worldProgressId !== world) this.effectSweep = undefined;
        else if (next < ids.length) this.scheduleCommittedStarts(world, true);
        else {
          this.effectSweep = undefined;
          // An actual intervening wake may have inserted work or released a blocker.
          if (sweep.wakeAgain) this.scheduleCommittedStarts(world, true);
        }
      } else if (consumed && !this.ports.isOwnerBusy(only!.owner)) {
        // A completed head may have made its successor newly eligible.
        this.scheduleCommittedStarts(world, true);
      }
      return finalResult;
    } finally { this.drainingEffectStarts = false; }
  }

}
