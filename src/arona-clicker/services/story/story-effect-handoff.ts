import { storyEntryType, type StoryEntryDef } from '../../../data-services/contracts/story-entry';
import type { StoryEffectStart } from '../../types/story-state';
import type { PlayerState } from '../../types/state';
import type { StoryStartResult, StoryView, TravelDenial, TravelReceipt, StoryError } from '../../contracts/runtime/results';
import type { StoryNodeSource } from '../../contracts/runtime/story-node-playback';
import type { StoryRunFlags } from '../../../engine/contracts/story-run-flags';
import type { CommandPreparation } from '../../contracts/runtime/command-outcome';
import { rejected } from '../../contracts/runtime/command-outcome';
import { ready, type CommandCommit, type CommandDecision } from '../../runtime/command-commit';
import type { StoryNodeSession } from './story-node-session';
import type { EffectHandoff, StoryEffectStartDiagnostic } from './story-effect-queue';

type Prepared = { session: StoryNodeSession; initialFlags: StoryRunFlags };
export interface StoryEffectHandoffPorts {
  state(): Pick<PlayerState, 'storyLog' | 'currentAreaId'>;
  execute: CommandCommit['execute'];
  withSource<T>(source: StoryNodeSource, work: () => T): T;
  prepareEntry(entryId: string, type: 'active' | 'passive', owner: string | null): Prepared | { error: StoryStartResult };
  takeRequest(request: StoryEffectStart): boolean;
  ownerBusy(owner: string | null): boolean;
  prepareStartArea(context: CommandPreparation, areaId: string): CommandDecision<TravelReceipt, TravelDenial>;
  stageSlot(context: CommandPreparation, session: StoryNodeSession): void;
  initialize(session: StoryNodeSession, flags: StoryRunFlags): void;
  isCurrent(session: StoryNodeSession): boolean;
  failSession(session: StoryNodeSession, diagnostic: string): string;
  view(owner: string | null): StoryView | null;
  outcome(request: StoryEffectStart, state: StoryEffectStartDiagnostic['state'], detail?: string): void;
  recordResult(requestId: string, result: StoryStartResult): void;
}

/** The formal request is consumed only with the accepted session slot (or settled terminal fact). */
export function handoffStoryEffectStart(request: StoryEffectStart, entry: StoryEntryDef, ports: StoryEffectHandoffPorts): EffectHandoff {
    const synthetic: StoryNodeSource = {
      entryId:entry.id, rootStoryId:entry.storyId, owner:request.owner,
      causalChainId:request.causalChainId, handoffCount:request.handoffCount - 1,
    };
    let installed: { session: StoryNodeSession; initialFlags: StoryRunFlags } | undefined;
    let domainError: StoryError | undefined;
    const outcome = ports.execute<{ kind: 'accepted' | 'terminal' | 'completed'; requestId: string }, TravelDenial>('story.effect.start', context => ports.withSource(synthetic, () => {
      const prepared = ports.prepareEntry(entry.id, storyEntryType(entry), request.owner);
      if ('error' in prepared) {
        if (!prepared.error.success) domainError = prepared.error.error;
        // A prior real completion of this Entry also fulfills the nonrepeat rule.
        if (domainError === 'AlreadyCompleted' && ports.state().storyLog.some(row => row.entryId === request.entryId
          && row.rootStoryId === request.binding.rootStoryId)) {
          if (!ports.takeRequest(request)) throw new Error('StoryEffectRequestChanged');
          return ready({ kind: 'completed' as const, requestId: request.requestId });
        }
        if (domainError === 'WrongStoryType' || domainError === 'PlaybackFailed' || domainError === 'AlreadyCompleted') {
          if (!ports.takeRequest(request)) throw new Error('StoryEffectRequestChanged');
          return ready({ kind: 'terminal' as const, requestId: request.requestId });
        }
        return rejected('denied', domainError ?? 'StoryEffectNotReady');
      }
      const { session } = prepared;
      const start = session.documents.get(session.source.rootStoryId)!.startContext;
      if (session.source.owner !== request.owner || ports.ownerBusy(request.owner)) return rejected('conflict', 'StoryEffectOwnerChanged');
      if (entry.travelToStartContext && start.type === 'area' && ports.state().currentAreaId !== start.areaId) {
        const move = ports.prepareStartArea(context, start.areaId);
        if ('status' in move) return move;
      }
      if (!ports.takeRequest(request)) throw new Error('StoryEffectRequestChanged');
      Object.assign(session.source, { historyId: request.requestId });
      // The necessary start rules share this working state. UI sees the fact only after
      // the request's sole execution slot replaces it, and no playback begins inside preparation.
      ports.stageSlot(context, session);
      installed = prepared;
      return ready({ kind: 'accepted' as const, requestId: request.requestId });
    }));

    if (outcome.status === 'indeterminate') {
      return { kind: 'waiting', state: 'indeterminate', detail: outcome.reason, error: 'PlaybackFailed' };
    }
    if (outcome.status === 'rejected') {
      const state = domainError === 'ConditionNotMet' ? 'held-condition'
        : domainError === 'AlreadyActive' || outcome.category === 'conflict' ? 'busy' : 'retry';
      return { kind: 'waiting', state, detail: outcome.diagnostic?.message ?? outcome.reason,
        error: domainError ?? 'PlaybackFailed' };
    }
    if (outcome.result.kind === 'terminal') {
      ports.outcome(request, 'terminal', domainError ?? 'StoryEffectRejected');
      return { kind: 'handled', result: { success: false, storyId: request.entryId, error: domainError ?? 'PlaybackFailed' } };
    }
    if (outcome.result.kind === 'completed') {
      ports.outcome(request, 'completed');
      const completed = ports.state().storyLog.find(row => row.entryId === request.entryId && row.rootStoryId === request.binding.rootStoryId)!;
      return { kind: 'handled', result: { success: true, finished: true, storyId: request.entryId, completed } };
    }

    const { session, initialFlags } = installed!;
    ports.outcome(request, 'accepted', outcome.notificationWarnings[0]?.message);
    // execute() has installed both halves and released the write preparation. This call is
    // synchronous and the session's own transaction prevents a half-initialized checkpoint.
    try { ports.initialize(session, initialFlags); }
    catch (error) {
      if (ports.isCurrent(session)) ports.failSession(session, error instanceof Error ? error.message : String(error));
    }
    const view = ports.view(request.owner);
    const completed = ports.state().storyLog.find(row => row.completionId[0] === request.worldProgressId &&
      row.completionId[1] === request.requestId && row.entryId === request.entryId);
    const result: StoryStartResult = completed ? { success: true, finished: true, storyId: request.entryId, completed }
      : view && !session.finishing?.error ? { success: true, finished: false, story: view }
      : { success: false, storyId: request.entryId, error: 'PlaybackFailed', detail: session.finishing?.error ?? 'StoryEffectAcceptedWithoutView' };
    if (completed) ports.outcome(request, 'completed');
    else if (!result.success) ports.outcome(request, 'accepted', result.detail);
    ports.recordResult(request.requestId, result);
    return { kind: 'handled', result };
}
