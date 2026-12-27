import { prepareEffectRequest, prepareCompletionTailRequest } from './story-effect-request';
import { StoryInputReceipts } from './story-input-receipts';
import { handoffStoryEffectStart } from './story-effect-handoff';
import { advanceStoryNode } from './story-node-input';
import { StorySessionLifecycle } from './story-session-lifecycle';
import { availableInInit, availabilityDeliverySource, completedEntry, completedSettlementStory } from './story-entry-facts';
import { resolveStartDocument, checkStartEligibility } from './story-entry-eligibility';
import { StoryCursorRecovery, childWaitKey, childReturnId, ownerFromCursorKey, type PreparedStoryCursor } from './story-cursor-recovery';
import type { StoryEffectBinding, StoryEffectStart } from '../../types/story-state';
import type { StorySourceTable } from '../../../data-services/datapack/content-build';
import { storyEffectBinding } from './story-effect-binding';
import { StoryEffectQueue, type StoryEffectStartDiagnostic, type EffectHandoff } from './story-effect-queue';
import type { CommandPreparation } from '../../contracts/runtime/command-outcome';
import type { CommandDecision } from '../../runtime/command-commit';
import { storyNodeDisplay } from '../../../data-services/authoring/story-content-display';
import { storyEntryType } from '../../../data-services/contracts/story-entry';
import type { PlayerState } from '../../types/state';
import type { ActiveStoryEntry, StoryEntryDef, BranchGuard } from '../../../data-services/contracts/story-entry';
import type { StoryDef } from '../../../data-services/contracts/story';
import type { StoryEntryRequest, StoryTransfer } from '../../../data-services/contracts/story-node-actions';
import type { StoryClickInteraction } from '../../../data-services/contracts/story-node';
import type {
  AreaStoryDeliveryView, SendResult, SendState, StoryAdvanceResult, StoryStartResult, StoryView,
} from '../../contracts/runtime/results';
import type { EventBus } from '../../../engine/core/event-bus';
import type { StoryCursorCollection, StoryCursorSnapshot } from '../../../engine/contracts/story-cursor';
import type { Registry } from '../../../data-services/registry/registry';
import type { ConditionSystem } from '../../../engine/expression/condition-system';
import type { EffectEngine } from '../../../engine/effect/effect-engine';
import type { StoryMutationPort } from '../../contracts/runtime/mutation';
import type { StoryReplayStatus } from '../../contracts/story/story-query';
import type { StoryNodeCommandResult, StoryNodePlaybackHost, StoryNodePlaybackView, StoryNodeSource } from '../../contracts/runtime/story-node-playback';
import type { StoryNodePresentationData } from '../../../engine/contracts/story-node-snapshot';
import type { StoryPlaybackStep, StoryDeferredStart, PassiveOrigin } from '../../../engine/contracts/story-playback-state';
import type { StoryPresentationView } from '../../contracts/runtime/story-presentation';
import type { StoryAuthoringResult, StoryPreviewCheckItem } from '../../contracts/runtime/story-authoring';
import type { StoryRunFlags } from '../../../engine/contracts/story-run-flags';
import { isStoryRunFlags } from '../../../data-services/validation/story-run-flags';
import type { CompletionId } from '../../types/story-state';
import type { TravelOutcome, TravelReceipt, TravelDenial } from '../../contracts/runtime/results';
import type { StoryNodePresentationPort } from './story-node-presentation-host';
import { PassivePoolSystem } from '../economy/passive-pool-system';
import { createStoryNodeActionHost, executeStoryPresentationEffect, formatStoryEffectReceipt } from './story-node-action-host';
import type { StoryNodeActionHostOptions } from './story-node-action-host';
import { StoryPlaybackCoordinator, type StoryPlaybackClock } from './story-playback-coordinator';
import {
  createStoryNodeSession, markSessionClosed, markTalkletDelivered, projectStoryNodeView,
  trackStoryFlags, type StoryNodeRunEndReason, type StoryNodeSession,
} from './story-node-session';
import {
  affectionActivationReady, guardPrerequisiteMet, guardPrereqsMet, readyStepIds, selectPassiveDraw, triggerAffectionPush,
  triggerTailPush, selectTailPush, type StoryEntrySelectionContext,
} from './story-entry-selection';
import { commitStoryEnding, storyEnding, prepareFormalStoryCompletion, projectStoryCompletion, type CompletedAdvance } from './story-completion';
import { ready, detachReceipt, type CommandCommit } from '../../runtime/command-commit';
import { rejected } from '../../contracts/runtime/command-outcome';
import type { Effect } from '../../../engine/types/expression';
import { previewEntryCheck, type StoryPreviewConditions } from './story-preview-conditions';
import { buildPlayerStoryDirectory, storyDirectoryPath } from '../../read-model/story-directory-view';

export type StoryCursor = StoryCursorSnapshot;

let nextRunSequence = 0;
function newRunId(): string {
  const uuid = globalThis.crypto?.randomUUID?.();
  return uuid ? `story:${uuid}` : `story:${Date.now().toString(36)}:${++nextRunSequence}`;
}

function ownerKey(owner: string | null): string { return owner === null ? '\u0000global' : `variant:${owner}`; }
function normalizeOwner(owner?: string | null): string | null { return owner ?? null; }
export interface StoryServiceOptions {
  registry: Registry;
  conditionSystem: ConditionSystem;
  effectEngine: EffectEngine;
  mutations: StoryMutationPort;
  commandCommit: CommandCommit;
  eventBus: EventBus;
  passivePools: PassivePoolSystem;
  getState: () => PlayerState;
  storyOrigin: (table: StorySourceTable, id: string) => string | undefined;
  prepareStartArea: (context: CommandPreparation, areaId: string) => CommandDecision<TravelReceipt, TravelDenial>;
  captureStartPermit: () => () => void;
  assertWriteAuthorized: () => void;
  diagnostic: (message: string, detail: string) => void;
  travelToArea: (areaId: string, source?: StoryNodeSource, updateScene?: boolean) => TravelOutcome;
  /** Owns run-scoped overlay and entity presentation lifetime. UI selects its active owner explicitly. */
  presentation?: StoryNodePresentationPort;
  random?: () => number;
  clock?: StoryPlaybackClock;
}

type StoryAreaTransition = {
  retiring: Set<StoryNodeSession>;
  scenes: Map<StoryNodeSession, NonNullable<StoryNodeSession['scene']>>;
};

type StartOptions = {
  force?: boolean; skipConditions?: boolean; replaceAny?: boolean; initialFlags?: StoryRunFlags;
  passiveOrigin?: PassiveOrigin;
  areaDelivery?: StoryNodeSession['areaDelivery'];
};

/** One StoryNodePlayer session per global/chat owner; no legacy Talklet interpreter remains. */
export class StoryService {
  private readonly lifecycle = new StorySessionLifecycle(ownerKey, {
    endBarrier: (owner, replayId) => this.coordinator.end(owner, replayId),
    closePresentation: (source, reason) => this.closePresentation(source, reason),
    notifyFailed: source => this.withSource(source, () => this.opts.eventBus.emit({
      type: 'storyPlaybackChanged', owner: source.owner, ...(source.replayId ? { replayId: source.replayId } : {}),
    })),
    wakeCommittedStarts: () => this.scheduleCommittedStarts(),
    assertWriteAuthorized: () => this.opts.assertWriteAuthorized(),
    finishPresentation: session => { this.finishPresentation(session); },
    discardReplay: replayId => this.coordinator.discardReplay(replayId),
    activatePresentation: channel => this.opts.presentation?.activate(channel),
    resumeContinuation: session => { this.transact(() => this.resumeContinuation(session)); },
  });
  private get sessions(): ReadonlyMap<string, StoryNodeSession> { return this.lifecycle.sessions; }
  private get replaySessions(): ReadonlyMap<string, StoryNodeSession> { return this.lifecycle.replaySessions; }
  private get completedReplays(): ReadonlyMap<string, string | null> { return this.lifecycle.completedReplays; }
  private readonly actionHost: Pick<StoryNodePlaybackHost, 'preflight' | 'execute' | 'move'>;
  private readonly selection: StoryEntrySelectionContext;
  private readonly coordinator: StoryPlaybackCoordinator;
  private readonly actionOptions: StoryNodeActionHostOptions;
  private transactionDepth = 0;
  private readonly effectQueue: StoryEffectQueue;
  private readonly recent = new StoryInputReceipts(ownerKey);
  private readonly pendingStarts: StoryDeferredStart[] = [];
  private readonly reserved = new Map<string, { session: StoryNodeSession; initialFlags: StoryRunFlags }>();
  private activeSource?: StoryNodeSource;
  private readonly completions = new Map<string, CompletedAdvance>();
  private authoringPreview?: StoryPreviewConditions;

  /** Set only on the disposable GameInstance assembled for authoring. */
  useAuthoringPreview(preview: StoryPreviewConditions): void { this.authoringPreview = preview; }

  constructor(private readonly opts: StoryServiceOptions) {
    this.actionOptions = {
      registry: opts.registry,
      effectEngine: opts.effectEngine,
      conditionSystem: opts.conditionSystem,
      getState: opts.getState,
      currentEntryOf: owner => this.getCurrentStoryId(owner),
      travelToArea: opts.travelToArea,
      eventBus: opts.eventBus,
      presentation: opts.presentation,
      deferPresentation: true,
      getTitle: source => this.sessionForSource(source)?.entry.openingTitle
        ?? this.sessionForSource(source)?.documents.get(source.rootStoryId)?.name
        ?? opts.registry.storyEntries.get(source.entryId)?.openingTitle
        ?? opts.registry.stories.get(source.rootStoryId)?.name,
      requestEntry: (request, source) => this.requestEntry(request, source),
      clearNode: (target,source) => this.coordinator.clearNode(source.historyId!,target),
    };
    const core = createStoryNodeActionHost(this.actionOptions);
    this.coordinator = new StoryPlaybackCoordinator({
      outputOwner: source => this.outputOwner(this.sessionForSource(source), source.owner),
      clock: opts.clock,
      capturePermit: opts.captureStartPermit,
      transaction: work => this.transact(work),
      changed: (owner, replayId) => this.withSource(this.sessionForChannel(owner, replayId)?.source, () => opts.eventBus.emit({ type: 'storyPlaybackChanged', owner, ...(replayId ? { replayId } : {}) })),
      delivered: source => {
        const session = this.sessionForSource(source);
        if (!session || session.source.runId !== source.runId) return;
        const delivered = markTalkletDelivered(session, session.player.getView());
        if (delivered && !session.replay) this.withSource(source, () => opts.mutations.recordStoryRead(
          delivered.storyId, delivered.ordinal, undefined, source.entryId, this.captureDirectoryPath(source.entryId),
        ));
      },
      release: (source, token) => {
        const session = this.sessionForSource(source);
        if (!session || session.source.runId !== source.runId) return;
        this.withSource(source, () => {
          if (session.finishing) this.finishPresentation(session);
          else this.advanceNode(undefined, source.owner, token, false, undefined, source.replayId);
        });
      },
      effect: (effect, source) => {
        if(effect.op==='clearAllChatText') this.coordinator.clearPositioned(source.historyId!);
        const result = this.withSource(source, () => executeStoryPresentationEffect(this.actionOptions, effect, source));
        if (result.status === 'rejected') throw new Error(result.error);
      },
      canRetryEffect: (source, diagnostic) => {
        const session = this.sessionForSource(source);
        if (!session || session.source.runId !== source.runId || session.finishing) return false;
        if (!session.replay) this.opts.commandCommit.markProgressChanged();
        try { this.opts.diagnostic('剧情已开始，等待重试表现', diagnostic); } catch { /* retain the presentation barrier */ }
        return true;
      },
      failed: (source, error, nextIndex) => this.withSource(source, () => {
        const session = this.sessionForSource(source);
        if (!session || session.source.runId !== source.runId) return;
        if (session.finishing?.phase === 'committed') {
          this.markPresentationIssue(session, error, nextIndex);
          return;
        }
        const view = session.player.getView();
        const terminal = 'storyId' in view ? view.storyId : source.rootStoryId;
        session.finishing = { phase:'failed', terminalStoryId:terminal, settlementStoryId:terminal,
          error: error instanceof Error ? error.message : String(error) };
        session.player.cancel();
        this.closePresentation(source, 'failed');
        this.opts.eventBus.emit({ type: 'storyPlaybackChanged', owner: source.owner, ...(source.replayId ? { replayId: source.replayId } : {}) });
      }),
    });
    this.actionHost = {
      preflight: core.preflight,
      move: (node, source) => this.moveStorySpace(node, source),
      execute: (action, source) => {
        const previous = this.activeSource;
        this.activeSource = source;
        let outcome;
        try { outcome = core.execute(action, source); }
        finally { this.activeSource = previous; }
        const session = this.sessionForSource(source);
        if (session && session.source.runId === source.runId) trackStoryFlags(session, action, outcome);
        return outcome;
      },
    };
    this.selection = {
      entries: () => opts.registry.passiveStories.values(),
      conditionSystem: opts.conditionSystem,
      passivePools: opts.passivePools,
      getState: opts.getState,
      hasCompletedStory: storyId => this.hasCompletedStory(storyId),
      getCurrentStoryId: owner => this.getCurrentStoryId(owner),
      startStory: (storyId, expectedType, owner, startOpts) => this.startStory(storyId, expectedType, owner, startOpts),
    };
    this.effectQueue = new StoryEffectQueue({
      state: () => {
        const { worldProgressId, storyEffectStarts, storyLog } = opts.getState();
        return { worldProgressId, storyEffectStarts, storyLog };
      },
      commandCommit: {
        get isBusy() { return opts.commandCommit.isBusy; },
        get isQuarantined() { return opts.commandCommit.isQuarantined; },
        execute: opts.commandCommit.execute.bind(opts.commandCommit),
      },
      mutations: {
        enqueueStoryEffectStart: request => opts.mutations.enqueueStoryEffectStart(request),
        takeStoryEffectStart: request => opts.mutations.takeStoryEffectStart(request),
        requireExplicitStoryEffectRetry: request => opts.mutations.requireExplicitStoryEffectRetry(request),
      },
      publishQueued: request => opts.eventBus.emit({ type: 'storyEffectStartQueued', worldProgressId: request.worldProgressId,
        requestId: request.requestId, entryId: request.entryId }),
      captureStartPermit: opts.captureStartPermit,
      inTransaction: () => this.transactionDepth > 0,
      entry: id => opts.registry.storyEntries.get(id),
      binding: entry => this.currentStartBinding(entry),
      isOwnerBusy: owner => !!this.sessionFor(owner),
      hasNestedStory: () => this.allSessions().some(session => !session.replay && !!session.source.parentHistoryId),
      hasInstalled: request => this.allSessions().some(session => !session.replay && session.source.historyId === request.requestId
        && session.source.entryId === request.entryId && session.source.rootStoryId === request.binding.rootStoryId),
      handoff: (request, entry) => this.handoffEffectStart(request, entry),
      diagnostic: opts.diagnostic,
    });
    opts.eventBus.observe('storyEffectStartQueued', event => this.scheduleCommittedStarts(event.worldProgressId), 'story-start-wake');
    opts.eventBus.on('chatFlowCleared', event => {
      if (!event.runId) this.coordinator.clear(event.owner ?? null, event.replayId);
    });
  }

  private closePresentation(source: StoryNodeSource, reason: import('../../../engine/types/events').StoryRunEndReason): void {
    this.coordinator.clearPositioned(source.historyId!);
    this.opts.presentation?.close(source,reason);
  }

  private get state(): PlayerState { return this.opts.getState(); }
  private get documents(): ReadonlyMap<string, StoryDef> { return this.opts.registry.stories; }

  getActiveStoryChannel(): { replayId: string; entryId: string; owner: string | null; runId?: string; context: import('../../../data-services/contracts/story-node').StoryStartContext } | null {
    const candidates = this.allSessions().filter(x => !x.replay && x.source.replayId && !x.continuation);
    const session = candidates.find(x => x.source.parentHistoryId) ?? candidates[0];
    if (!session) return null;
    return { replayId: session.source.replayId!, entryId: session.source.entryId, owner: session.source.owner, runId: session.source.runId,
      context: structuredClone(session.scene ?? session.documents.get(session.source.rootStoryId)!.startContext) };
  }
  private allSessions(): StoryNodeSession[] { return this.lifecycle.allSessions(); }
  private outputOwner(session: StoryNodeSession | undefined, fallback: string | null): string | null {
    return session?.scene ? session.scene.type === 'chara' ? session.scene.characterId : null : fallback;
  }
  private isContinuationWait(session: StoryNodeSession): boolean {
    const view = session.player.getView();
    return view.status === 'input' && (view.node.interaction.kind === 'kizunaCard' || view.node.interaction.kind === 'areaContinue' || view.node.interaction.kind === 'entryCard' && !!view.node.interaction.card.continuation);
  }
  private continuationTarget(session: StoryNodeSession, interaction: StoryClickInteraction): { entryId: string; areaId?: string; returnFlags?: readonly string[] } | undefined {
    if (interaction.kind === 'entryCard' && interaction.card.continuation) return { entryId: interaction.card.request.entryId, ...interaction.card.continuation };
    if (interaction.kind === 'kizunaCard' && session.entry.kizuna) return { entryId: session.entry.kizuna.entryId, areaId: session.entry.kizuna.areaId, returnFlags: session.entry.kizuna.returnFlags };
    return undefined;
  }
  private continuationKey(session: StoryNodeSession): string {
    const view = session.player.getView();
    return `continuation:${session.source.historyId}:${'sequence' in view ? view.sequence : 0}`;
  }
  private resumeContinuation(session: StoryNodeSession): StoryAdvanceResult {
    const view = session.player.getView();
    if (view.status !== 'input') return { success: false, error: 'NoActiveStory' };
    if (session.continuation?.state === 'returned') {
      const binding = this.continuationTarget(session, view.node.interaction);
      const run = session.player.save().run;
      if (!run || !binding || session.continuation.waitKey !== childWaitKey(run, binding.entryId, binding.areaId,
        [...new Set(binding.returnFlags ?? [])])) return { success: false, error: 'StaleToken' };
    }
    session.continuation = undefined;
    const command = session.player.resumeInput(view.token);
    this.syncPresentation(session, command.view);
    return this.advanceResultFromCommand(session, session.source.owner, command);
  }
  private isolate(session: StoryNodeSession): void {
    if (session.source.replayId) return;
    const channel = newRunId();
    Object.assign(session.source, { replayId: channel, isReplay: false });
    session.player.setChannel(channel, false);
    this.lifecycle.publishIsolated(channel, session);
    const presentation = this.opts.presentation?.save(session.source);
    if (presentation) this.opts.presentation?.restore(session.source, presentation);
  }
  private announceChannel(session: StoryNodeSession): void {
    this.opts.eventBus.emit({ type: 'storyTriggered', storyId: session.source.entryId, owner: session.source.owner,
      runId: session.source.runId, replayId: session.source.replayId, isolated: true, isReplay: session.replay, context: session.scene });
  }
  private acceptContinuation(session: StoryNodeSession, atArea = false, authoringApproved = false): StoryAdvanceResult {
    const view = session.player.getView();
    if (view.status !== 'input') return { success: false, error: 'NoActiveStory' };
    const interaction = view.node.interaction;
    if (session.continuation?.state === 'returned') return this.resumeContinuation(session);
    if (session.continuation) return { success: false, error: 'AlreadyActive' };
    if (interaction.kind === 'areaContinue') {
      if (!session.replay && this.state.currentAreaId !== interaction.areaId) return { success: false, error: 'ConditionNotMet' };
      if (session.source.parentHistoryId) return { success: false, error: 'AlreadyActive' };
      session.continued = true;
      this.isolate(session);
      session.scene = { type: 'area', areaId: interaction.areaId };
      this.announceChannel(session);
      this.opts.eventBus.emit({ type: 'storyContextMoved', context: { type: 'area', areaId: interaction.areaId }, owner: null,
        runId: session.source.runId, replayId: session.source.replayId });
      return this.resumeContinuation(session);
    }
    const binding = this.continuationTarget(session, interaction);
    if (!binding || session.source.parentHistoryId || session.called) return { success: false, error: 'AlreadyActive' };
    if (binding.areaId && !session.replay && (!atArea || this.state.currentAreaId !== binding.areaId)) return { success: false, error: 'ConditionNotMet' };
    if (this.allSessions().some(x => x.source.parentHistoryId && !x.replay && !session.replay)) return { success: false, error: 'AlreadyActive' };
    const preview = session.replay ? this.authoringPreview : undefined;
    if (preview && !authoringApproved) {
      const checked = this.resolveStartDocument(binding.entryId, 'active', undefined);
      if ('error' in checked) return { success: false, error: checked.error.success ? 'PlaybackFailed' : checked.error.error };
      const item = previewEntryCheck(checked.entry, this.opts.conditionSystem, this.state, checked.entry.openingTitle || checked.root.name || checked.entry.id);
      if (item) {
        preview.pause({ kind: 'entry', entryId: checked.entry.id, storyId: checked.root.id, nodeId: view.node.id, items: [item] }, adopted => {
          const current = session.player.getView();
          if (!this.isCurrent(session) || current.status !== 'input' || current.token !== view.token) return { ok: false, message: '子 Entry 入口已失效。' };
          if (!adopted[item.id]) return { ok: true, message: `「${item.label}」入口被阻止，可以再次尝试。` };
          return this.authoringAdvanceResult(this.transact(() => this.acceptContinuation(session, atArea, true)));
        });
        return { success: true, finished: false, story: this.projectView(session, view)! };
      }
    }
    const channel = newRunId();
    const prepared = this.prepareEntry(binding.entryId, 'active', session.source.owner, authoringApproved ? { skipConditions: true } : undefined, true, channel);
    if ('error' in prepared) return prepared.error;
    const child = prepared.session;
    Object.assign(child, { replay: session.replay });
    Object.assign(child.source, { parentHistoryId: session.source.historyId, isReplay: session.replay });
    const error = this.travelToStartArea(child);
    if (error) return { success: false, error: 'PlaybackFailed', detail: error };
    const returnFlags = [...new Set(binding.returnFlags ?? [])];
    const parentWait = session.player.save().run!;
    session.continuation = { state: 'running', childHistoryId: child.source.historyId!, returnFlags,
      waitKey: childWaitKey(parentWait, binding.entryId, binding.areaId, returnFlags) };
    this.lifecycle.publishIsolated(channel, child);
    this.initializeSession(child, prepared.initialFlags);
    if (child.finishing?.error) return { success: false, error: 'PlaybackFailed', detail: child.finishing.error };
    return { success: true, finished: false, story: this.projectView(session, view)! };
  }


  private moveStorySpace(node: import('../../../data-services/contracts/story-node').StoryMoveToAreaNode | import('../../../data-services/contracts/story-node').StoryMoveToCharaspaceNode,
    source: StoryNodeSource): import('../../contracts/runtime/story-node-playback').StoryNodeActionOutcome {
    const session = this.sessionForSource(source);
    if (!session || session.source.runId !== source.runId) return { status: 'rejected', error: 'NoActiveStory' };
    if (node.type === 'moveToArea' ? !this.opts.registry.areas.has(node.areaId) : !this.opts.registry.characterVariants.has(node.characterId)) {
      return { status: 'rejected', error: node.type === 'moveToArea' ? 'AreaNotFound' : 'CharacterNotFound' };
    }
    const context = node.type === 'moveToArea' ? { type: 'area' as const, areaId: node.areaId }
      : { type: 'chara' as const, characterId: node.characterId };
    const owner = context.type === 'chara' ? context.characterId : null;
    if (!source.replayId && owner !== session.source.owner) {
      const existing = this.sessionFor(owner);
      if (existing && existing !== session) return { status: 'rejected', error: 'StorySpaceOccupied' };
    }
    if (context.type === 'area' && !session.replay && this.state.currentAreaId !== context.areaId) {
      const outcome = this.opts.travelToArea(context.areaId, source, false);
      if (outcome.status !== 'committed') return { status: 'rejected', error: `AreaTravelFailed:${outcome.reason}` };
      if (!this.isCurrent(session)) return { status: 'replaced' };
    }
    this.coordinator.clearPositioned(source.historyId!);
    if (!source.replayId && owner !== session.source.owner) {
      this.coordinator.end(session.source.owner);
      this.lifecycle.transferFormal(session, owner);
    }
    if (!source.replayId || session.replay || source.parentHistoryId) { session.source.owner = owner; session.player.setOwner(owner); }
    session.scene = context;
    this.withSource(session.source, () => this.opts.eventBus.emit({ type: 'storyContextMoved', context, owner,
      ...(source.runId ? { runId: source.runId } : {}), ...(source.replayId ? { replayId: source.replayId } : {}) }));
    return { status: 'applied' };
  }

  private travelToStartArea(session: StoryNodeSession): string | undefined {
    if (session.replay && this.authoringPreview) return undefined;
    const context = session.documents.get(session.source.rootStoryId)?.startContext;
    if (!session.entry.travelToStartContext || context?.type !== 'area' || this.state.currentAreaId === context.areaId) return undefined;
    const outcome = this.opts.travelToArea(context.areaId);
    return outcome.status === 'committed' ? undefined : `AreaTravelFailed:${outcome.reason}`;
  }

  private withSource<T>(source: StoryNodeSource | undefined, work: () => T): T {
    const previous = this.activeSource;
    this.activeSource = source ?? previous;
    try { return work(); }
    finally { this.activeSource = previous; }
  }

  private transact<T>(work: () => T): T {
    this.opts.assertWriteAuthorized();
    this.transactionDepth += 1;
    try { return work(); }
    finally {
      this.transactionDepth -= 1;
      if (this.transactionDepth === 0) {
        this.transactionDepth = 1;
        try {
          let remaining = 128;
          while (remaining-- > 0) {
            for (const [key, pending] of [...this.reserved]) {
              this.reserved.delete(key);
              if (this.isCurrent(pending.session)) this.initializeSession(pending.session, pending.initialFlags);
            }
            const canStart = (item: StoryDeferredStart) => {
              const finishing = this.sessionForChannel(item.owner, item.replayId)?.finishing;
              return !finishing || finishing.phase === 'failed';
            };
            const index = this.pendingStarts.findIndex(canStart);
            if (index >= 0) {
              const pending = this.pendingStarts.splice(index, 1)[0]!;
              const previous = this.activeSource;
              this.activeSource = { entryId: pending.entryId, rootStoryId: '', owner: pending.owner, ...(pending.replayId ? { replayId: pending.replayId } : {}),
                causalChainId: pending.causalChainId, handoffCount: pending.handoffCount };
              try { this.effectQueue.recordResult(pending.requestId, this.startEntry(pending.entryId, pending.expectedType, pending.owner, pending.options, !!pending.replayId, pending.replayId)); }
              finally { this.activeSource = previous; }
            }
            this.coordinator.pumpAll();
            if (!this.reserved.size && !this.pendingStarts.some(canStart)) break;
          }
          this.coordinator.pumpAll();
        } finally { this.transactionDepth = 0; }
      }
    }
  }

  getStartRequestResult(requestId: string): StoryStartResult | null { return this.effectQueue.getStartRequestResult(requestId); }

  private startCommand(storyId: string, expectedType: 'active' | 'passive', owner: string | null, options: StartOptions | undefined, replay: boolean): StoryStartResult {
    const entry = this.opts.registry.storyEntries.get(storyId);
    const storyDef = entry && this.documents.get(entry.storyId);
    const contextOwner = storyDef?.startContext.type === 'chara' ? storyDef.startContext.characterId : null;
    const target = replay || entry?.travelToStartContext ? contextOwner : normalizeOwner(owner);
    const before = this.completions.get(ownerKey(target));
    const result = this.transact(() => this.startEntry(storyId, expectedType, owner, options, replay));
    const failed = this.sessionFor(target);
    if (failed?.finishing?.error) return { success: false, storyId: failed.source.entryId, error: 'PlaybackFailed', detail: failed.finishing.error };
    if (!result.success && result.detail !== 'RunReplaced') return result;
    if (result.success) return result;
    const current = this.getCurrentStoryView(target);
    if (current) return { success: true, finished: false, story: current };
    const completion = this.completions.get(ownerKey(target));
    return completion && completion !== before ? completion : result;
  }
  suspendPlayback(): boolean { return this.coordinator.suspend(); }
  resumePlayback(): void { this.transact(() => this.coordinator.resume()); this.scheduleCommittedStarts(); }
  dispose(): void {
    this.effectQueue.dispose();
    this.retireAllStories();
    this.lifecycle.forgetCompletedReplay();
    this.coordinator.reset();
    this.pendingStarts.length = 0;
  }
  clearOutput(owner: string | null): void { this.transact(() => this.coordinator.clear(owner)); }
  resetPlayback(): void { this.clearAllCurrentStories(); this.lifecycle.forgetCompletedReplay(); this.coordinator.reset(); }

  getPlaybackView(owner?: string | null): StoryPresentationView {
    const target = normalizeOwner(owner);
    const session = this.sessionFor(target);
    if (!session) return this.coordinator.view(target, 'idle');
    const view = session.player.getView();
    if (session.finishing) return this.finishingView(session);
    return this.coordinator.view(target, view.status === 'input' ? 'input' : view.status === 'failed' ? 'failed' : 'continue',
      'token' in view ? view.token : undefined, session.source.runId, view.status === 'failed' ? view.error : undefined);
  }

  getReplayPlaybackView(replayId: string): StoryPresentationView | null {
    const session = this.replaySessions.get(replayId);
    if (!session && !this.completedReplays.has(replayId)) return null;
    const owner = session ? session.source.owner : this.completedReplays.get(replayId)!;
    if (!session) return this.coordinator.view(owner, 'idle', undefined, undefined, undefined, replayId);
    const view = session.player.getView();
    const presentation = session.finishing ? this.finishingView(session)
      : this.coordinator.view(owner, view.status === 'input' ? 'input' : view.status === 'failed' ? 'failed' : 'continue',
        view.status !== 'authoring' && 'token' in view ? view.token : undefined, session.source.runId, view.status === 'failed' ? view.error : undefined, replayId);
    return session.replay ? presentation : { ...presentation, ...this.coordinator.saveOutputs(this.outputOwner(session, owner)) };
  }

  private acceptInput(
    owner: string | null, token: string, phase: 'input' | 'continue', optionId?: string, replayId?: string,
  ): StoryAdvanceResult {
    return this.recent.accept(owner, token, phase, optionId, replayId, {
      isBusy: () => !!this.transactionDepth || this.opts.commandCommit.isBusy,
      view: () => replayId ? this.getReplayPlaybackView(replayId) : this.getPlaybackView(owner),
      worldProgressId: () => this.state.worldProgressId,
      session: () => this.sessionForChannel(owner, replayId),
      failedEffect: () => this.coordinator.failedEffect(owner, replayId),
      transact: work => this.transact(work),
      retryEffect: session => this.retryPresentationEffect(session),
      resumeFinishing: session => this.resumeFinishing(session),
      advance: (option, allowClick) => this.advanceNode(option, owner, undefined, allowClick, newRunId(), replayId),
      markProgressChanged: () => this.opts.commandCommit.markProgressChanged(),
    });
  }

  private retryPresentationEffect(session: StoryNodeSession): StoryAdvanceResult {
    const { owner, replayId, entryId, historyId } = session.source;
    const beforeCompletion = this.completions.get(ownerKey(owner));
    this.coordinator.retryEffect(owner, replayId);
    const issue = this.coordinator.failedEffect(owner, replayId);
    if (issue) return { success: false, storyId: entryId, error: 'PlaybackFailed', detail: issue };
    const view = replayId ? this.getReplayStoryView(replayId) : this.getCurrentStoryView(owner);
    if (view && view.historyId === historyId) return { success: true, finished: false, story: view };
    const completed = this.completions.get(ownerKey(owner));
    return completed && completed !== beforeCompletion ? completed : { success: false, storyId: entryId, error: 'NoActiveStory' };
  }

  continueStory(owner: string | null, token: string): StoryAdvanceResult {
    return this.acceptInput(owner, token, 'continue');
  }

  continueReplayStory(replayId: string, token: string): StoryAdvanceResult {
    return this.acceptInput(this.replaySessions.get(replayId)?.source.owner ?? null, token, 'continue', undefined, replayId);
  }

  submitStoryInput(owner: string | null, token: string, optionId?: string): StoryAdvanceResult {
    return this.acceptInput(owner, token, 'input', optionId);
  }

  submitReplayStoryInput(replayId: string, token: string, optionId?: string): StoryAdvanceResult {
    return this.acceptInput(this.replaySessions.get(replayId)?.source.owner ?? null, token, 'input', optionId, replayId);
  }

  accelerateReplayStoryPresentation(replayId: string, token: string): boolean {
    this.opts.assertWriteAuthorized();
    if (this.transactionDepth) return false;
    const session = this.replaySessions.get(replayId);
    const view = session?.player.getView();
    if (!session || !view || !('token' in view)) return false;
    return this.coordinator.accelerate(session.source.owner, token, view.token, replayId);
  }

  cancelReplayStory(replayId: string): void { this.lifecycle.cancelReplayStory(replayId); }

  getReplayStoryView(replayId: string): StoryView | null {
    const session = this.replaySessions.get(replayId);
    if (!session) return null;
    return this.projectView(session, session.player.getView());
  }

  accelerateStoryPresentation(owner: string | null, token: string): boolean {
    if (this.transactionDepth) return false;
    const session = this.sessionFor(owner);
    const view = session?.player.getView();
    if (!view || !('token' in view)) return false;
    return this.transact(() => this.coordinator.accelerate(owner, token, view.token));
  }

  /** UI calls this when the player selects a global or owner-specific conversation surface. */
  activateOwner(owner?: string | null, replayId?: string): void { this.lifecycle.activateOwner(owner, replayId); }

  getCurrentStoryId(owner?: string | null): string | null {
    const session = this.sessionFor(normalizeOwner(owner));
    return session?.finishing ? null : session?.source.entryId ?? null;
  }

  /** Actual Story.id at the current delivery/input wait point, or null while idle. */
  getCurrentStoryDefId(owner?: string | null): string | null {
    const session = this.sessionFor(normalizeOwner(owner));
    if (!session) return null;
    const view = session.player.getView();
    return view.status === 'delivery' || view.status === 'operation' || view.status === 'result' || view.status === 'input' ? view.storyId : null;
  }

  /** The compatibility condition target is scoped to the global owner's active chain. */
  isVisitedInChain(storyId: string): boolean {
    return this.sessionFor(null)?.visitedStoryIds.has(storyId) ?? false;
  }

  saveCursor(): StoryCursor {
    const session = this.sessionFor(null);
    if (this.transactionDepth) throw new Error('Busy');
    return session ? this.snapshot(session) : this.emptySnapshot();
  }

  saveChatCursors(): Record<string, StoryCursor> {
    if (this.transactionDepth) throw new Error('Busy');
    const result: Record<string, StoryCursor> = {};
    for (const session of this.sessions.values()) {
      if (session.source.owner !== null) result[ownerKey(session.source.owner)] = this.snapshot(session);
    }
    for (const owner of this.coordinator.outputOwners()) {
      if (owner !== null && !result[ownerKey(owner)]) result[ownerKey(owner)] = this.emptySnapshot(owner);
    }
    return result;
  }

  /** Validate against proposed checkpoint facts, not the empty candidate's live state. */
  validateCursors(collection: StoryCursorCollection | undefined, progress: Pick<PlayerState,'worldProgressId'|'storyLog'|'gachaSeed'> = this.state): void {
    this.cursorRecovery.validateCursors(collection, progress);
  }

  restoreCursor(snapshot: StoryCursor): void {
    const recovery=this.cursorRecovery;
    recovery.validateCursorSnapshot(snapshot,null,this.state);
    const prepared=recovery.prepareSession(snapshot,null);
    this.clearOwner(null);
    const session = this.publishRecoveredCursor(prepared);
    if (session) this.lifecycle.publishFormal(session);
  }

  restoreChatCursors(snapshots: Record<string, StoryCursor> | undefined): void {
    this.opts.assertWriteAuthorized();
    const recovery=this.cursorRecovery;
    if (snapshots !== undefined && (!snapshots || typeof snapshots !== 'object' || Array.isArray(snapshots))) throw new Error('InvalidStoryCursorChats');
    const rows=Object.entries(snapshots??{});
    for(const [key,snapshot] of rows) recovery.validateCursorSnapshot(snapshot,ownerFromCursorKey(key),this.state);
    const prepared=rows.map(([key,snapshot])=>({key,cursor:recovery.prepareSession(snapshot,ownerFromCursorKey(key))}));
    for (const session of [...this.sessions.values()]) if (session.source.owner !== null) this.endSession(session, 'cancelled');
    const installed:StoryNodeSession[]=[];
    try {
      for(const {key,cursor} of prepared){
        const session=this.publishRecoveredCursor(cursor);
        if(session){this.lifecycle.publishFormal(session,key);installed.push(session);}
      }
    } catch(error) {
      for(const session of installed)this.endSession(session,'failed');
      throw error;
    }
  }

  saveCursors(): StoryCursorCollection {
    if (this.transactionDepth) throw new Error('Busy');
    return { format: 'story-playback-v3', global: this.saveCursor(), chats: this.saveChatCursors(),
      pendingStarts: structuredClone(this.pendingStarts.filter(item => !item.replayId)),
      ...(() => { const child = this.allSessions().find(x => x.source.parentHistoryId && !x.replay); return child ? { child: this.snapshot(child) } : {}; })() };
  }

  restoreCursors(collection: StoryCursorCollection | undefined): void {
    this.opts.assertWriteAuthorized();
    const recovery=this.cursorRecovery;
    // The installed-world check must use the same validation boundary as proposed-state preflight.
    this.validateCursors(collection);
    const pending=structuredClone(collection?.pendingStarts??[]);
    const child=collection?.child;
    const childSource=child?.finishing?.source??child?.playback.run?.source;
    const preparedChild=child&&childSource?recovery.prepareSession(child,childSource.owner):undefined;
    const preparedGlobal=collection&&recovery.prepareSession(collection.global,null);
    const chats=Object.entries(collection?.chats??{}).map(([key,snapshot])=>({key,cursor:recovery.prepareSession(snapshot,ownerFromCursorKey(key))}));
    // Every run, token and clone is ready before any previous current story is retired.
    this.clearAllCurrentStories();
    this.coordinator.reset();
    this.lifecycle.forgetCompletedReplay();
    this.pendingStarts.length = 0;
    if (!collection) return;
    this.pendingStarts.push(...pending);
    try {
      if(preparedChild)this.publishRecoveredCursor(preparedChild);
      const global=preparedGlobal&&this.publishRecoveredCursor(preparedGlobal);
      if(global)this.lifecycle.publishFormal(global);
      for(const {key,cursor} of chats){
        const session=this.publishRecoveredCursor(cursor);
        if(session)this.lifecycle.publishFormal(session,key);
      }
    } catch(error) {
      // Runtime resource failure during installation is not a valid recovered session.
      this.clearAllCurrentStories();
      this.coordinator.reset();
      this.pendingStarts.length=0;
      throw error;
    }
  }

  clearAllCurrentStories(): void {
    this.opts.assertWriteAuthorized();
    this.retireAllStories();
  }

  private retireAllStories(): void {
    this.lifecycle.retireAll();
    this.recent.clear();
    this.reserved.clear();
    this.pendingStarts.length = 0;
  }

  clearCurrentStory(owner?: string | null): void {
    this.opts.assertWriteAuthorized();
    const session = this.sessionFor(normalizeOwner(owner));
    if (session) this.endSession(session, 'cancelled');
  }

  isBlockingMovement(owner?: string | null): boolean {
    return this.sessionsForInteractionGate(owner).filter(session => !this.isContinuationWait(session)).some(session => {
      const entry = session.entry;
      return storyEntryType(entry) !== 'passive' || entry.blocksInteraction === true || entry.leaveArea === false;
    });
  }

  isBlockingInteraction(owner?: string | null): boolean {
    return this.sessionsForInteractionGate(owner).filter(session => !this.isContinuationWait(session)).some(session =>
      storyEntryType(session.entry) !== 'passive' || session.entry.blocksInteraction === true);
  }

  private readonly areaTransitions = new WeakMap<CommandPreparation, StoryAreaTransition>();

  /** Session ownership changes at install; abandoning a prepared arrival does not touch players/timers. */
  prepareAreaTransition(preparation: CommandPreparation, areaId: string, source?: StoryNodeSource, updateScene = true): void {
    this.opts.commandCommit.assertPreparation(preparation);
    let transition = this.areaTransitions.get(preparation);
    if (!transition) {
      const draft: StoryAreaTransition = { retiring: new Set(), scenes: new Map() };
      transition = draft;
      this.areaTransitions.set(preparation, draft);
      preparation.stageOwner({
        preflight: () => [...draft.retiring, ...draft.scenes.keys()].every(session => this.isCurrent(session) && !session.closed),
        install: () => {
          for (const [session, scene] of draft.scenes) {
            if (!draft.retiring.has(session)) session.scene = scene;
          }
          for (const session of draft.retiring) {
            markSessionClosed(session);
            this.lifecycle.removeCurrent(session);
          }
        },
      });
    }

    const activeSession = source && this.sessionForSource(source);
    const retire = (session: StoryNodeSession) => {
      if (transition.retiring.has(session)) return;
      transition.retiring.add(session);
      for (const child of this.allSessions().filter(candidate => candidate.source.parentHistoryId === session.source.historyId)) retire(child);
      preparation.afterCommit('area-retire-passive-story', () => {
        try { this.coordinator.end(session.source.owner, session.source.replayId); }
        finally {
          try { session.player.cancel(); }
          finally {
            try { this.closePresentation(session.source, 'cancelled'); }
            finally { this.scheduleCommittedStarts(); }
          }
        }
      });
    };
    for (const session of this.sessions.values()) {
      const entry = session.entry;
      if (session !== activeSession && !session.source.replayId && !this.isContinuationWait(session) &&
        entry.activation.kind !== 'active' && entry.interruptible !== false && entry.blocksInteraction !== true) retire(session);
    }

    if (!source || !updateScene || source.isReplay) return;
    const scene = { type: 'area' as const, areaId };
    if (activeSession && activeSession.source.runId === source.runId && !transition.retiring.has(activeSession)) {
      transition.scenes.set(activeSession, scene);
      preparation.afterCommit('area-clear-story-layout', () => this.coordinator.clearPositioned(source.historyId!));
    }
    this.withSource(source, () => this.opts.eventBus.emit({ type: 'storyContextMoved', context: scene, owner: null,
      ...(source.runId ? { runId: source.runId } : {}), ...(source.replayId ? { replayId: source.replayId } : {}) }));
  }

  hasCompletedStory(storyId: string): boolean { return completedSettlementStory(this.state, storyId); }
  hasCompletedEntry(entryId: string): boolean { return completedEntry(this.state, entryId); }

  getStoryReplayStatus(entryId: string): StoryReplayStatus | undefined {
    const entry = this.opts.registry.storyEntries.get(entryId);
    if (!entry) return undefined;
    const recorded = this.state.storyEntryReads?.[entryId];
    const retained = this.state.retainedStoryDirectoryProgress?.[this.state.activeInit]?.reads?.[entryId];
    const completed = recorded === 'completed' || retained === 'completed'
      || this.state.areaStoryDeliveries?.some(delivery => delivery.entryId === entryId && delivery.status === 'completed');
    const progress = completed ? 'completed' : recorded === 'read' || retained === 'read' ? 'read' : undefined;
    return { allowed: entry.replayable ?? (progress !== undefined), progress };
  }

  getStoryDirectory() {
    return buildPlayerStoryDirectory(this.opts.registry, this.state, entryId => this.getStoryReplayStatus(entryId));
  }

  private captureDirectoryPath(entryId: string, completed = false) {
    const registry = this.opts.registry;
    const entry = registry.storyEntries.get(entryId);
    if (!entry || this.authoringPreview || (!completed && this.state.storyDirectoryPaths?.[entryId])) return;
    const folders = storyDirectoryPath(registry, this.state.activeInit, entryId);
    const title = completed || !entry.revealTriggers?.length ? entry.openingTitle ?? registry.stories.get(entry.storyId)?.name : undefined;
    return folders.length ? { folders, title } : undefined;
  }

  private deliverySpotId(entry: ActiveStoryEntry, sourceId: string): string | undefined {
    const fallback = entry.activation.fallback;
    return sourceId === availabilityDeliverySource(entry.id) && fallback?.kind === 'fixed-area' ? fallback.spotId : undefined;
  }

  private deliverySpotAvailable(spotId: string, areaId: string): boolean {
    const spot = this.opts.registry.spots.get(spotId);
    if (!spot || spot.areaId !== areaId || this.state.currentAreaId !== areaId) return false;
    if ((this.state.spotLevels[spotId] ?? 0) > 0) return true;
    // The three gates mirror the revealed service surfaces. Merely knowing the
    // Spot exists is not permission to discover its hidden narrative entry.
    return (['existence', 'name', 'utility'] as const).every(target => {
      const gates = spot.revealTriggers?.filter(rule => rule.reveal === target) ?? [];
      return !gates.length || gates.some(rule => !rule.condition || this.opts.conditionSystem.evaluateExpr(rule.condition, this.state));
    });
  }

  getAreaStoryDeliveries(areaId: string): readonly AreaStoryDeliveryView[] {
    const state = this.state;
    if (state.currentAreaId !== areaId) return [];
    const area = this.opts.registry.areas.get(areaId);
    if (!area || area.initId !== state.activeInit) return [];
    const continuations: AreaStoryDeliveryView[] = this.allSessions().filter(x => !x.replay && !x.source.parentHistoryId && !x.continuation).flatMap(session => {
      const view = session.player.getView();
      if (view.status !== 'input') return [];
      const interaction = view.node.interaction;
      const targetArea = interaction.kind === 'areaContinue' ? interaction.areaId : this.continuationTarget(session, interaction)?.areaId;
      if (targetArea !== areaId) return [];
      const entryId = interaction.kind === 'areaContinue' ? session.source.entryId : this.continuationTarget(session, interaction)!.entryId;
      const entry = this.opts.registry.storyEntries.get(entryId)!;
      return [{ id: this.continuationKey(session), entryId, areaId, title: entry.openingTitle ?? this.documents.get(entry.storyId)!.name, owner: null }];
    });
    return [...continuations, ...(state.areaStoryDeliveries ?? []).flatMap(delivery => {
      if (delivery.areaId !== areaId || delivery.status !== 'pending') return [];
      const entry = this.opts.registry.activeStories.get(delivery.entryId);
      const story = entry ? this.opts.registry.stories.get(entry.storyId) : undefined;
      if (!entry || !story || story.nodes.length === 0
        || (!availableInInit(entry, state.activeInit))) return [];
      const spotId = this.deliverySpotId(entry, delivery.sourceId);
      if (spotId !== undefined && !this.deliverySpotAvailable(spotId, areaId)) return [];
      return [{ entryId: entry.id, areaId, ...(spotId === undefined ? {} : { spotId }), title: entry.openingTitle ?? story.name, owner: entry.owner ?? null }];
    })];
  }

  acceptAreaStoryDelivery(storyEntryId: string, areaId: string): StoryStartResult {
    const unavailable = (): StoryStartResult => ({ success: false, storyId: storyEntryId, error: 'AreaDeliveryUnavailable' });
    const continuation = this.allSessions().find(x => this.continuationKey(x) === storyEntryId);
    if (continuation) {
      if (this.state.currentAreaId !== areaId || !this.getAreaStoryDeliveries(areaId).some(x => x.id === storyEntryId)) return unavailable();
      return this.transact(() => this.acceptContinuation(continuation, true));
    }
    const state = this.state;
    const area = this.opts.registry.areas.get(areaId);
    const entry = this.opts.registry.activeStories.get(storyEntryId);
    const delivery = (state.areaStoryDeliveries ?? []).find(candidate =>
      candidate.entryId === storyEntryId && candidate.areaId === areaId && candidate.status === 'pending');
    if (state.currentAreaId !== areaId || !area || area.initId !== state.activeInit || !delivery || !entry) return unavailable();
    if (!availableInInit(entry, state.activeInit)) return unavailable();
    const spotId = this.deliverySpotId(entry, delivery.sourceId);
    if (spotId !== undefined && !this.deliverySpotAvailable(spotId, areaId)) return unavailable();
    if (this.hasCompletedEntry(entry.id)) return { success: false, storyId: storyEntryId, error: 'AlreadyCompleted' };
    const owner = entry.owner ?? null;
    const matches = this.state.areaStoryDeliveries?.filter(item => item.entryId === storyEntryId && item.areaId === areaId && item.status === 'pending') ?? [];
    if (matches.length !== 1) return { success:false, storyId:storyEntryId, error:'ConditionNotMet' };
    const { entryId, sourceId } = matches[0]!;
    return this.startStory(storyEntryId, 'active', owner, { areaDelivery:{entryId,areaId,sourceId} });
  }

  startActiveStory(storyId: string, owner?: string | null, initialFlags?: StoryRunFlags): StoryStartResult {
    return this.startStory(storyId, 'active', owner, { initialFlags });
  }

  startCardStory(storyId: string, owner?: string | null, initialFlags?: StoryRunFlags): StoryStartResult {
    return this.startStory(storyId, 'active', owner, { skipConditions: true, force: true, replaceAny: true, initialFlags });
  }

  startStory(storyId: string, expectedType: 'active' | 'passive', owner?: string | null, options?: StartOptions): StoryStartResult {
    if (this.opts.commandCommit.isQuarantined || this.opts.eventBus.preparing || this.opts.eventBus.deliveringObservation) return {success:false,error:'Busy'};
    if (this.activeSource?.parentHistoryId || this.activeSource?.replayId && this.activeSource.isReplay === false) return { success: false, error: 'AlreadyActive' };
    if (this.transactionDepth) {
      const checked = this.resolveStartDocument(storyId, expectedType, options?.initialFlags);
      if ('error' in checked) return checked.error;
      const requestId = `${newRunId()}:request`;
      const cause = this.activeSource;
      if (this.pendingStarts.length >= 64) return { success: false, error: 'PlaybackFailed', detail: 'StoryRequestLimitExceeded' };
      this.pendingStarts.push({ requestId, entryId: storyId, expectedType, owner: normalizeOwner(owner), ...(cause?.replayId ? { replayId: cause.replayId } : {}), options: options && structuredClone(options),
        causalChainId: cause?.causalChainId ?? newRunId(), handoffCount: cause?.handoffCount ?? 0 });
      return { success: false, error: 'StartDeferred', detail: requestId };
    }
    return this.startCommand(storyId, expectedType, normalizeOwner(owner), options, false);
  }


  private meetsActivation(entry: StoryEntryDef, owner: string | null): boolean {
    if (entry.activation.kind !== 'affection') return true;
    if (!entry.owner) return false;
    return affectionActivationReady(entry, owner, this.opts.conditionSystem.affectionLevelReader(entry.owner, this.state),
      this.state, id => this.hasCompletedStory(id));
  }

  private currentStartBinding(entry: StoryEntryDef): StoryEffectBinding | undefined {
    return storyEffectBinding(entry, this.documents, this.opts.storyOrigin);
  }

  private effectStartOwner(entry: StoryEntryDef, requested: string | null): string | null {
    const start = this.documents.get(entry.storyId)?.startContext;
    return entry.travelToStartContext ? start?.type === 'chara' ? start.characterId : null : requested;
  }

  private stageEffectStart(request: StoryEffectStart): boolean {
    return this.effectQueue.stageRequest(request);
  }

  /**
   * Configured Init story: keep its ordinary eligibility no-op, but use the
   * same durable ownership as explicit required launch effects.
   */
  prepareInitStart(entryId: string): void {
    const entry = this.opts.registry.activeStories.get(entryId);
    if (!entry) throw new Error('InitStoryEntryMissing');
    const owner = this.effectStartOwner(entry, entry.owner ?? null);
    if (this.sessionFor(owner) || this.state.storyEffectStarts?.some(row => row.entryId === entryId && row.owner === owner)) return;
    const launch = this.prepareEffectStart({ op: 'triggerStory', target: entryId, ...(entry.owner === undefined ? {} : { owner: entry.owner }), value: 0 });
    if ('error' in launch && launch.error !== 'StoryEffectAlreadyCompleted' && launch.error !== 'StoryEffectConditionNotMet') {
      throw new Error(launch.error);
    }
  }

  /** Give a synchronous rule a durable request without creating a player. */
  prepareEffectStart(effect: Effect): { requestId: string } | { error: string } {
    return prepareEffectRequest(effect, {
      worldProgressId: () => this.state.worldProgressId,
      entry: id => this.opts.registry.storyEntries.get(id),
      source: () => this.activeSource,
      isQuarantined: () => this.opts.commandCommit.isQuarantined,
      activeInit: () => this.state.activeInit,
      meetsTrigger: entry => this.opts.conditionSystem.evaluateGroup(entry.triggerCondition, this.state),
      meetsActivation: (entry, owner) => this.meetsActivation(entry, owner),
      completedEntry: id => this.hasCompletedEntry(id),
      owner: (entry, requested) => this.effectStartOwner(entry, requested),
      binding: entry => this.currentStartBinding(entry),
      requestId: () => newRunId() + ':effect-request',
      stage: request => this.stageEffectStart(request),
    });
  }

  private scheduleCommittedStarts(world = this.state.worldProgressId, continuation = false): void {
    this.effectQueue.scheduleCommittedStarts(world, continuation);
  }
  get hasUnrecordedRetryGate(): boolean { return this.effectQueue.hasUnrecordedRetryGate; }
  private stageOutcome(request: StoryEffectStart, state: StoryEffectStartDiagnostic['state'], detail?: string): void {
    this.effectQueue.stageOutcome(request, state, detail);
  }
  getEffectStartDiagnostics(): readonly StoryEffectStartDiagnostic[] { return this.effectQueue.getEffectStartDiagnostics(); }
  processCommittedStarts(only?: { owner: string | null; explicit: true }): StoryStartResult | undefined {
    return this.effectQueue.processCommittedStarts(only);
  }

  private handoffEffectStart(request: StoryEffectStart, entry: StoryEntryDef): EffectHandoff {
    return handoffStoryEffectStart(request, entry, {
      state: () => ({ storyLog: this.state.storyLog, currentAreaId: this.state.currentAreaId }),
      execute: this.opts.commandCommit.execute.bind(this.opts.commandCommit),
      withSource: (source, work) => this.withSource(source, work),
      prepareEntry: (id, type, owner) => this.prepareEntry(id, type, owner, undefined, false),
      takeRequest: request => this.opts.mutations.takeStoryEffectStart(request),
      ownerBusy: owner => !!this.sessionFor(owner),
      prepareStartArea: this.opts.prepareStartArea,
      stageSlot: (context, session) => this.stageStorySlot(context, session, undefined),
      initialize: (session, flags) => this.transact(() => this.initializeSession(session, flags, false)),
      isCurrent: session => this.isCurrent(session),
      failSession: (session, detail) => this.failInstalledSession(session, detail),
      view: owner => this.getCurrentStoryView(owner),
      outcome: (request, state, detail) => this.stageOutcome(request, state, detail),
      recordResult: (id, result) => this.effectQueue.recordResult(id, result),
    });
  }

  /** Required start rules and the sole session installation share the author's source context. */
  private stageStorySlot(context: CommandPreparation, session: StoryNodeSession, previous: StoryNodeSession | undefined): void {
    this.withSource(session.source, () => this.emitStoryTriggered(session));
    const owner = session.source.owner;
    context.stageOwner({
      preflight: () => this.sessionFor(owner) === previous,
      install: () => { this.lifecycle.publishFormal(session); },
    });
    if (previous) context.afterCommit('story-retire-replaced-player', () => this.endSession(previous, 'replaced'));
  }

  private startWithPreparedFacts(kind: 'story.passive.draw' | 'story.follow-up.start',
    prepare: () => { entryId: string; owner: string | null; options: StartOptions; acceptFacts(): void }
      | { failure: Extract<StoryStartResult, { success: false }> }): StoryStartResult {
    if (this.transactionDepth || this.opts.commandCommit.isBusy || this.opts.commandCommit.isQuarantined) return {success:false,error:'Busy'};
    let installed: { session: StoryNodeSession; initialFlags: StoryRunFlags } | undefined;
    let denied: Extract<StoryStartResult, { success: false }> | undefined;
    const outcome = this.opts.commandCommit.execute<{ historyId: string }, TravelDenial>(kind, context => {
      const selection = prepare();
      if ('failure' in selection) {
        denied = selection.failure;
        return rejected('denied', denied.error);
      }
      const prepared = this.prepareEntry(selection.entryId, 'passive', selection.owner, selection.options, false);
      if ('error' in prepared) {
        if (!prepared.error.success) denied = prepared.error;
        return rejected('denied', denied?.error ?? 'StoryStartRejected');
      }
      const { session } = prepared;
      const previous = this.sessionFor(session.source.owner);
      const start = session.documents.get(session.source.rootStoryId)!.startContext;
      if (session.entry.travelToStartContext && start.type === 'area' && this.state.currentAreaId !== start.areaId) {
        const move = this.opts.prepareStartArea(context, start.areaId);
        if ('status' in move) return move;
      }
      selection.acceptFacts();
      this.stageStorySlot(context, session, previous);
      installed = prepared;
      return ready({ historyId: session.source.historyId! });
    });
    if (outcome.status !== 'committed') return denied ?? { success: false, error: 'PlaybackFailed',
      detail: outcome.status === 'rejected' ? outcome.diagnostic?.message ?? outcome.reason : outcome.reason };

    const { session, initialFlags } = installed!;
    try { this.transact(() => this.initializeSession(session, initialFlags, false)); }
    catch (error) {
      if (this.isCurrent(session)) this.failInstalledSession(session, error instanceof Error ? error.message : String(error));
    }
    const completed = this.state.storyLog.find(row => row.completionId[1] === session.source.historyId);
    if (completed) return { success: true, finished: true, storyId: session.source.entryId, completed };
    const view = this.getCurrentStoryView(session.source.owner);
    if (view && view.historyId === session.source.historyId && !session.finishing?.error) return { success: true, finished: false, story: view };
    return { success: false, storyId: session.source.entryId, error: 'PlaybackFailed',
      detail: session.finishing?.error ?? 'StoryAcceptedWithoutView' };
  }

  triggerPassiveStory(initId = this.state.activeInit, owner?: string | null): StoryStartResult {
    return this.startWithPreparedFacts('story.passive.draw', () => {
      const target = normalizeOwner(owner);
      const choice = selectPassiveDraw(this.selection, initId, target);
      if ('failure' in choice) return choice;
      return { entryId: choice.selected.entryId, owner: target, options: { passiveOrigin: choice.selected },
        acceptFacts: () => this.opts.mutations.commitPassiveDrawCursor(choice.world, choice.cursor) };
    });
  }

  /** Optional follow-up outcomes are attempted after arrival, never inside its required rules. */
  startArrivalFollowUp(entryId: string, acceptFacts: () => void): boolean {
    const result = this.startWithPreparedFacts('story.follow-up.start', () => {
      const entry = this.opts.registry.passiveStories.get(entryId);
      if (!entry) return { failure: { success: false, error: 'NotFound' } };
      const requested = entry.owner ?? null;
      const owner = this.effectStartOwner(entry, requested);
      if (this.state.storyEffectStarts?.some(request => request.owner === owner) || this.sessionFor(owner)) {
        return { failure: { success: false, error: 'AlreadyActive' } };
      }
      return { entryId, owner: requested, options: {}, acceptFacts };
    });
    // The caller checks its authority ledger separately: a committed start can have
    // an optional visual error without selecting another follow-up in this arrival.
    return result.success;
  }

  triggerAffectionPush(owner: string): StoryStartResult { return triggerAffectionPush(this.selection, owner); }

  triggerTailPush(owner: string, storyId: string): StoryStartResult { return triggerTailPush(this.selection, owner, storyId); }

  readyStepCount(owner: string): number { return readyStepIds(this.selection, owner).length; }

  replayStory(storyId: string, owner?: string | null): StoryStartResult {
    if (this.transactionDepth) return { success: false, error: 'Busy' };
    const entry = this.opts.registry.storyEntries.get(storyId);
    if (!entry) return { success: false, storyId, error: 'NotFound' };
    if (!this.getStoryReplayStatus(storyId)?.allowed) return { success: false, storyId, error: 'NotReplayable' };
    const replayId = newRunId();
    const target = normalizeOwner(owner);
    const prepared = this.prepareEntry(storyId, storyEntryType(entry), target, { skipConditions: true }, true, replayId);
    if ('error' in prepared) return prepared.error;
    const areaError = this.travelToStartArea(prepared.session);
    if (areaError) return { success: false, storyId, error: 'PlaybackFailed', detail: areaError };
    this.lifecycle.publishIsolated(replayId, prepared.session);
    this.lifecycle.forgetCompletedReplay(replayId);
    this.initializeSession(prepared.session, prepared.initialFlags);
    if (prepared.session.finishing?.error) {
      this.lifecycle.forgetReplay(replayId);
      this.coordinator.discardReplay(replayId);
      return { success: false, storyId, error: 'PlaybackFailed', detail: prepared.session.finishing.error };
    }
    const current = this.getReplayStoryView(replayId);
    if (current) return { success: true, finished: false, story: current, replayId };
    return { success: true, finished: true, storyId, completed: storyEnding(prepared.session, prepared.session.source.rootStoryId), replayId };
  }

  startReplayEntry(replayId: string, storyEntryId: string): StoryStartResult {
    if (this.transactionDepth) return { success: false, error: 'Busy' };
    const previous = this.replaySessions.get(replayId);
    if (!previous) return { success: false, storyId: storyEntryId, error: 'NoActiveStory' };
    if (previous.source.parentHistoryId) return { success: false, error: 'AlreadyActive' };
    const entry = this.opts.registry.storyEntries.get(storyEntryId);
    if (!entry) return { success: false, storyId: storyEntryId, error: 'NotFound' };
    const prepared = this.prepareEntry(storyEntryId, storyEntryType(entry), previous.source.owner,
      { force: true, replaceAny: true, skipConditions: true }, true, replayId);
    if ('error' in prepared) return prepared.error;
    const areaError = this.travelToStartArea(prepared.session);
    if (areaError) return { success: false, storyId: storyEntryId, error: 'PlaybackFailed', detail: areaError };
    const cleanupError = this.installSession(prepared.session);
    if (cleanupError) return { success: false, storyId: storyEntryId, error: 'PlaybackFailed', detail: cleanupError };
    this.initializeSession(prepared.session, prepared.initialFlags);
    if (prepared.session.finishing?.error) return { success: false, storyId: storyEntryId, error: 'PlaybackFailed', detail: prepared.session.finishing.error };
    const story = this.getReplayStoryView(replayId);
    return story
      ? { success: true, finished: false, story, replayId }
      : { success: true, finished: true, storyId: entry.storyId, completed: storyEnding(prepared.session, entry.storyId), replayId };
  }

  advanceStory(choiceIndex?: number | string, owner?: string | null, token?: string): StoryAdvanceResult {
    const target = normalizeOwner(owner);
    const current = this.getPlaybackView(target);
    const session = this.sessionFor(target);
    if (!session) return { success: false, error: 'NoActiveStory' };
    const input = session.player.getView();
    if (choiceIndex === undefined) return current.phase === 'input'
      ? { success: false, error: input.status === 'input' && input.node.interaction.kind === 'choice' ? 'ChoiceRequired' : 'ClickRequired' }
      : this.continueStory(target, token ?? '');
    if (input.status !== 'input' || input.node.interaction.kind !== 'choice') return { success: false, error: 'InvalidChoice' };
    const optionId = typeof choiceIndex === 'number' ? input.node.interaction.options[choiceIndex]?.id : choiceIndex;
    if (!optionId) return { success: false, error: 'InvalidChoice' };
    return this.submitStoryInput(target, token ?? '', optionId);
  }

  private advanceNode(
    choiceIndex: number | string | undefined,
    owner: string | null | undefined,
    token: string | undefined,
    allowClickInput: boolean,
    causalChainId?: string,
    replayId?: string,
  ): StoryAdvanceResult {
    const normalizedOwner = normalizeOwner(owner);
    const session = this.sessionForChannel(normalizedOwner, replayId);
    if (!session) return { success: false, error: 'NoActiveStory' };
    return advanceStoryNode(session, choiceIndex, token, allowClickInput, causalChainId, replayId, {
      isContinuationWait: target => this.isContinuationWait(target),
      acceptContinuation: target => this.acceptContinuation(target),
      outputOwner: target => this.outputOwner(target, normalizedOwner),
      appendChoice: (targetOwner, id, historyId, content, channel) => this.coordinator.append(targetOwner, id, historyId, content, channel),
      precedingTalkletOrdinal: (target, storyId, nodeId) => this.precedingTalkletOrdinal(target, storyId, nodeId),
      recordStoryRead: (storyId, ordinal, choice) => this.opts.mutations.recordStoryRead(storyId, ordinal, choice),
      syncPresentation: (target, view) => this.syncPresentation(target, view),
      advanceResult: (target, targetOwner, command) => this.advanceResultFromCommand(target, targetOwner, command),
    });
  }

  getSendState(owner?: string | null): SendState {
    const normalizedOwner = normalizeOwner(owner);
    const session = this.sessionFor(normalizedOwner);
    return session ? this.sendStateFor(session) : { mode: 'idle', reason: 'noStory',
      ...(this.state.storyEffectStarts?.some(request => request.owner === normalizedOwner) ? { pendingStart: true } : {}) };
  }

  getReplaySendState(replayId: string): SendState {
    const session = this.replaySessions.get(replayId);
    return session ? this.sendStateFor(session) : { mode: 'idle', reason: 'noStory' };
  }

  private sendStateFor(session: StoryNodeSession): SendState {
    if (session.finishing) {
      const phase = this.finishingView(session);
      if (phase.phase === 'continue' && phase.token) return {
        mode:'advance', storyId:session.source.entryId, pageIndex:0, token:phase.token,
        text: session.finishing.phase === 'terminal' ? '继续结算' : '补看结算',
      };
    }

    const view = session.player.getView();
    const storyView = this.projectView(session, view);
    if (storyView && this.coordinator.failedEffect(session.source.owner, session.source.replayId)) {
      const playback = session.source.replayId ? this.getReplayPlaybackView(session.source.replayId) : this.getPlaybackView(session.source.owner);
      return { mode: 'advance', storyId: session.source.entryId, pageIndex: storyView.pageIndex, token: playback?.token, text: '重试刚才的剧情表现' };
    }
    if (!storyView) return { mode: 'idle', reason: 'noStory' };
    if (view.status === 'operation' || view.status === 'result') {
      return {
        mode: 'advance', storyId: session.source.entryId, pageIndex: storyView.pageIndex,
        text: '正在逐项呈现效果', token: storyView.token, checkpoint: 'operation',
      };
    }
    if (view.status === 'delivery') {
      return {
        mode: 'advance', storyId: session.source.entryId, pageIndex: storyView.pageIndex,
        text: '', token: storyView.token,
      };
    }
    if (view.status !== 'input') return { mode: 'idle', reason: 'noStory' };
    if (session.continuation?.state === 'returned') return {
      mode: 'advance', storyId: session.source.entryId, pageIndex: storyView.pageIndex, text: '继续故事', token: storyView.token,
    };
    const interaction = view.node.interaction;
    if (interaction.kind === 'choice') return view.availableOptionIds.length > 0
      ? { mode: 'choice', confirmed: true, token: storyView.token }
      : { mode: 'advance', storyId: session.source.entryId, pageIndex: storyView.pageIndex, text: '继续故事', token: storyView.token };
    if (interaction.kind === 'entryCard' && interaction.card.continuation) {
      const target = this.opts.registry.storyEntries.get(interaction.card.request.entryId);
      const destination = interaction.card.continuation.areaId;
      return { mode: 'kizuna', storyId: session.source.entryId, pageIndex: storyView.pageIndex,
        targetStoryId: interaction.card.request.entryId, title: interaction.card.title ?? target?.openingTitle,
        buttonText: session.continuation?.state === 'running' ? '等待剧情结束' : interaction.card.buttonText?.trim() || (destination && !session.replay ? `前往${this.opts.registry.areas.get(destination)?.name ?? destination}接续故事` : target?.openingTitle ?? '进入剧情'),
        hint: storyView.continuationBlocked ? interaction.card.buttonText : undefined, align: interaction.card.align ?? 'left', token: storyView.token };
    }
    if (interaction.kind === 'entryCard') {
      const card = interaction.card;
      return {
        mode: 'kizuna', storyId: session.source.entryId, pageIndex: storyView.pageIndex,
        targetStoryId: card.request.entryId, title: card.title, buttonText: card.buttonText,
        align: card.align ?? 'left', token: storyView.token,
      };
    }
    if (interaction.kind === 'kizunaCard' || interaction.kind === 'areaContinue') {
      return { mode: 'kizuna', storyId: session.source.entryId, pageIndex: storyView.pageIndex,
        targetStoryId: storyView.page.kizuna!.storyId, title: storyView.page.kizuna!.title,
        buttonText: storyView.page.kizuna!.buttonText, hint: storyView.continuationBlocked ? storyView.page.kizuna!.buttonText : undefined,
        align: 'left', token: storyView.token };
    }
    return {
      mode: 'advance', storyId: session.source.entryId, pageIndex: storyView.pageIndex, text: interaction.text, token: storyView.token,
      ...(view.press ? { clickWork: { total: view.press.total, done: view.press.done } } : {}),
    };
  }

  clickSend(owner?: string | null, token?: string): SendResult {
    const target = normalizeOwner(owner);
    const session = this.sessionFor(target);
    if (!session) {
      // A stale DOM click belongs to its old barrier, not an idle/start command.
      if (token) {
        const previousToken = this.recent.previousToken(target);
        const advance = this.continueStory(target, token);
        if (advance.success && advance.finished) return {
          type:'completed', storyId:advance.completed.entryId, finished:true, advance, absorbed:[],
        };
        return {type:'idle',started:false,error:previousToken === token && !advance.success ? advance.error : 'StaleToken'};
      }
      if (this.state.storyEffectStarts?.some(request => request.owner === target)) {
        const pending = this.processCommittedStarts({ owner: target, explicit: true });
        return { type: 'idle', started: pending?.success === true, ...(pending?.success ? {} : {error: pending?.error ?? 'Busy'}) };
      }
      let started = target !== null ? this.triggerAffectionPush(target) : this.triggerPassiveStory(this.state.activeInit, target);
      if (target !== null && !started.success && started.error === 'NoAvailableStory') {
        started = this.triggerPassiveStory(this.state.activeInit, target);
      }
      return { type: 'idle', started: started.success, ...(!started.success ? { error: started.error } : {}) };
    }
    const playback = this.getPlaybackView(target);
    const current = session.player.getView();
    if (current.status === 'input' && current.node.interaction.kind === 'choice') return { type: 'choice' };
    if (current.status === 'input' && this.isContinuationWait(session)) {
      const advance = this.submitStoryInput(target,token ?? '');
      return { type:'completed',storyId:session.source.entryId,finished:advance.success && advance.finished,advance,absorbed:[] };
    }
    const previousDone = current.status === 'input' ? current.press?.done : undefined;
    const result = playback.phase === 'input'
      ? this.submitStoryInput(target, token ?? '')
      : this.continueStory(target, token ?? '');
    const next = session.player.getView();
    if (result.success && previousDone !== undefined && next.status === 'input' && next.press && next.press.done > previousDone) {
      return { type: 'working', storyId: session.source.entryId, pageIndex: this.getCurrentStoryView(target)?.pageIndex ?? 0,
        clicksDone: next.press.done, clicksTotal: next.press.total };
    }
    return { type: 'completed', storyId: session.source.entryId, finished: result.success && result.finished, advance: result, absorbed: [] };
  }

  getCurrentStoryView(owner?: string | null): StoryView | null {
    const session = this.sessionFor(normalizeOwner(owner));
    return session && !session.source.replayId ? this.projectView(session, session.player.getView()) : null;
  }

  private projectView(session: StoryNodeSession, view: StoryNodePlaybackView): StoryView | null {
    const projected = projectStoryNodeView(session, view);
    if (!projected) return null;
    if (view.status === 'input' && (view.node.interaction.kind === 'kizunaCard' || view.node.interaction.kind === 'areaContinue' || view.node.interaction.kind === 'entryCard' && !!view.node.interaction.card.continuation)) {
      const binding = this.continuationTarget(session, view.node.interaction);
      const destination = view.node.interaction.kind === 'areaContinue' ? view.node.interaction.areaId : binding?.areaId;
      const target = this.opts.registry.storyEntries.get(binding?.entryId ?? session.source.entryId);
      const title = target?.openingTitle ?? (target && session.documents.get(target.storyId)?.name);
      const returned = session.continuation?.state === 'returned';
      projected.continuationBlocked = session.continuation?.state === 'running' || !!destination && !session.replay && !returned;
      const authoredButtonText = view.node.interaction.kind === 'entryCard' ? view.node.interaction.card.buttonText?.trim() : view.node.interaction.buttonText?.trim();
      projected.page = { ...projected.page, kizuna: { ...projected.page.kizuna, storyId: target?.id ?? session.source.entryId, title,
        buttonText: returned ? '继续故事' : session.continuation?.state === 'running' ? '等待羁绊剧情结束'
          : authoredButtonText || (destination && !session.replay ? `前往${this.opts.registry.areas.get(destination)?.name ?? destination}接续故事` : '进入羁绊剧情') } };
    }
    return { ...projected, token: this.coordinator.intentToken(session.source.owner, projected.token, session.source.runId, session.source.replayId),
      ...(view.status === 'operation' || view.status === 'result' ? { operationCheckpoint: true as const } : {}) };
  }

  private resultSteps(data: StoryNodePresentationData): StoryPlaybackStep[] {
    const steps: StoryPlaybackStep[] = [];
    let noticeCount = 0;
    for (const item of data.order) {
      if (item.kind === 'presentation') {
        const effect = data.presentation[item.index]!;
        steps.push({ kind: 'effect', effect });
        if (effect.op === 'showOpeningTitle') steps.push({ kind: 'delay', phase: 'banner', durationMs: 3000, title: String(effect.value ?? '') });
      } else {
        const receipt = data.receipts[item.index]!;
        const text = formatStoryEffectReceipt(receipt, this.opts.registry);
        if (!text) continue;
        if (noticeCount++ > 0) steps.push({ kind: 'delay', phase: 'operation', durationMs: 360 });
        steps.push({ kind: 'output', content: { kind: receipt.op === 'travel' ? 'travel' : 'reward', text } });
      }
    }
    return steps;
  }

  private syncPresentation(session: StoryNodeSession, view: StoryNodePlaybackView): void {
    if (!this.isCurrent(session) || session.finishing) return;
    const owner = session.source.owner;
    if (view.status === 'input' || view.status === 'authoring') {
      if(view.status === 'input' && view.node.performance?.layout?.mode==='positioned') this.coordinator.clearNode(session.source.historyId!,{storyId:view.storyId,nodeId:view.node.id});
      this.coordinator.end(owner, session.source.replayId);
      this.opts.eventBus.emit({ type: 'storyPlaybackChanged', owner, ...(session.source.replayId ? { replayId: session.source.replayId } : {}) });
      return;
    }
    if (view.status !== 'delivery' && view.status !== 'operation' && view.status !== 'result') return;
    const key = `${session.source.historyId}:${view.sequence}`;
    let steps: StoryPlaybackStep[];
    let automatic = view.status !== 'delivery';
    if (view.status === 'delivery') {
      const page = projectStoryNodeView(session, view)!;
      automatic = page.nextIsInput === true;
      const { content } = view.node;
      const presentation = view.node.appearance?.presentation ?? view.node.presentation;
      const pacing = view.node.performance?.pacing ?? view.node.pacing;
      const performance = storyNodeDisplay(view.node);
      const { typing: _typing, thinking: _thinking, choices: _choices, kizuna: _card, ...display } = page.page;
      const body = { ...display, kind: content.kind, storyType: storyEntryType(session.entry), storyPageKey: key, node:{storyId:view.storyId,nodeId:view.node.id}, ...(performance ? {performance} : {}) };
      const rhythm = (value: number | undefined, fallback: number) => Math.min(10, Math.max(0, value ?? fallback)) * 1000;
      const paced = content.kind === 'talk' && presentation?.side !== 'right';
      const typing = paced ? rhythm(pacing?.typing, 0.9) : 0;
      const thinking = paced && (automatic || pacing?.thinking !== undefined) ? rhythm(pacing?.thinking, automatic ? 0.9 : 0) : 0;
      steps = [
        ...(typing ? [{ kind: 'delay' as const, phase: 'typing' as const, durationMs: typing, typing: body }] : []),
        { kind: 'output', content: body },
        ...(thinking ? [{ kind: 'delay' as const, phase: 'thinking' as const, durationMs: thinking }] : []),
      ];
    } else steps = this.resultSteps(view.data);
    this.coordinator.accept(session.source, view.token, key, steps, automatic);
    this.coordinator.pump(owner, session.source.replayId);
  }

  private resolveStartDocument(storyId: string, expectedType: 'active' | 'passive', initialFlags?: StoryRunFlags) {
    return resolveStartDocument({ entries: this.opts.registry.storyEntries, documents: this.documents, areas: this.opts.registry.areas.keys() },
      storyId, expectedType, initialFlags);
  }

  private prepareEntry(storyId: string, expectedType: 'active' | 'passive', owner: string | null,
    options: StartOptions | undefined, replay: boolean, replayId?: string): { session: StoryNodeSession; initialFlags: StoryRunFlags } | { error: StoryStartResult } {
    const checked = this.resolveStartDocument(storyId, expectedType, options?.initialFlags);
    if ('error' in checked) return checked;
    const { entry, root } = checked;
    const eligible = checkStartEligibility(checked, expectedType, owner, options, replay, {
      activeInit: () => this.state.activeInit,
      meetsTrigger: entry => this.opts.conditionSystem.evaluateGroup(entry.triggerCondition, this.state),
      meetsActivation: (entry, owner) => this.meetsActivation(entry, owner),
      completedEntry: id => this.hasCompletedEntry(id),
      blockedByNestedRun: () => !!this.activeSource?.parentHistoryId || this.allSessions().some(x => !!x.source.replayId && !x.replay),
      isKizunaEntry: id => [...this.opts.registry.storyEntries.values()].some(x => x.kizuna?.entryId === id),
      occupancy: owner => {
        const existing = this.sessionFor(owner);
        if (!existing) return;
        return { continuationWait: this.isContinuationWait(existing), type: storyEntryType(existing.entry),
          phase: existing.finishing ? existing.finishing.phase === 'failed' ? 'failed' : 'finishing' : undefined,
          blocksInteraction: storyEntryType(existing.entry) === 'passive' && existing.entry.blocksInteraction === true };
      },
      causeHandoffCount: () => this.activeSource ? (this.activeSource.handoffCount ?? 0) + 1 : 0,
    });
    if ('error' in eligible) return eligible;
    const { contextOwner, handoffCount } = eligible;
    const cause = this.activeSource;
    const runId = newRunId();
    const source: StoryNodeSource = { entryId: entry.id, rootStoryId: root.id, owner: contextOwner, runId, historyId: runId, ...(replayId ? { replayId } : {}),
      causalChainId: cause?.causalChainId ?? runId, handoffCount, ...(replay ? { isReplay: true } : {}) };
    const preview = replay ? this.authoringPreview : undefined;
    let session!: StoryNodeSession;
    session = createStoryNodeSession({
      source, entry: structuredClone(entry), replay, documents: this.documents,
      conditionSystem: this.opts.conditionSystem, getState: this.opts.getState,
      actionHost: this.actionHost, random: this.opts.random,
      preflightTransfer: transfer => this.preflightTransfer(session, transfer),
      ...(preview ? { authoring: {
        transfer: transfer => this.inspectAuthoringTransfer(session, transfer),
        visit: (kind, storyId) => preview.visit(kind, entry.id, storyId),
        pause: (check, token) => preview.pause({ ...check, entryId: entry.id }, adopted => this.transact(() => {
          if (!this.isCurrent(session)) return { ok: false, message: '试播位置已失效。' };
          if (check.kind === 'transfer' && adopted[check.items[0]!.id]) session.denialMessage = undefined;
          const command = this.withSource(session.source, () => session.player.resolveAuthoring(token, adopted));
          this.syncPresentation(session, command.view);
          return this.authoringAdvanceResult(this.advanceResultFromCommand(session, session.source.owner, command), session.denialMessage);
        })),
      } } : {}),
    });
    session.passiveOrigin = options?.passiveOrigin;
    session.areaDelivery = options?.areaDelivery;
    return { session, initialFlags: structuredClone(options?.initialFlags ?? {}) };
  }

  /** Installed but unstarted sessions must fail explicitly rather than remain idle without a ticket. */
  private failInstalledSession(session: StoryNodeSession, diagnostic: string): string { return this.lifecycle.failInstalledSession(session, diagnostic); }
  private installSession(session: StoryNodeSession): string | undefined { return this.lifecycle.installSession(session); }

  private requestEntry(request: StoryEntryRequest, source: StoryNodeSource): import('../../contracts/runtime/story-node-playback').StoryNodeActionOutcome {
    if (source.parentHistoryId || source.replayId && source.isReplay === false) return { status: 'rejected', error: 'NestedStoryCall' };
    const prepared = this.prepareEntry(request.entryId, request.entryType, request.owner,
      request.intent === 'card' ? { force: true, replaceAny: true, skipConditions: true }
        : request.intent === 'system' ? { force: true } : undefined, !!source.replayId, source.replayId);
    if ('error' in prepared) return { status: 'rejected', error: prepared.error.success ? 'EntryStartFailed' : `EntryStartFailed:${prepared.error.error}` };
    const areaError = this.travelToStartArea(prepared.session);
    if (areaError) return { status: 'rejected', error: areaError };
    const cleanupError = this.installSession(prepared.session);
    if (cleanupError) return { status: 'rejected', error: `EntryStartFailed:${cleanupError}` };
    this.reserved.set(source.replayId ? `replay:${source.replayId}` : ownerKey(request.owner), prepared);
    return { status: request.owner === source.owner ? 'replaced' : 'applied' };
  }

  private emitStoryTriggered(session: StoryNodeSession): void {
    this.opts.eventBus.emit({ type: 'storyTriggered', storyId: session.source.entryId, owner: session.source.owner, runId: session.source.runId, ...(session.source.replayId ? { replayId: session.source.replayId, isolated: true, isReplay: session.replay, context: session.scene } : {}) });
  }

  private initializeSession(session: StoryNodeSession, initialFlags: StoryRunFlags, publishStart = true): void {
    const previous = this.activeSource;
    this.activeSource = session.source;
    try {
      try {
        if (publishStart) this.emitStoryTriggered(session);
      } catch (error) {
        this.failInstalledSession(session, `StoryInitializationFailed:${error instanceof Error ? error.message : String(error)}`);
        return;
      }
      if (!this.isCurrent(session)) return;
      if (session.replay) this.authoringPreview?.visit(session.source.parentHistoryId ? 'child' : 'start', session.source.entryId, session.source.rootStoryId);
      const command = session.player.start(session.source.rootStoryId, session.source, initialFlags);
      this.captureVisited(session, command);
      this.handleTerminal(session, command.view);
      this.syncPresentation(session, command.view);
      this.coordinator.pump(session.source.owner, session.source.replayId);
    } finally { this.activeSource = previous; }
  }

  private startEntry(storyId: string, expectedType: 'active' | 'passive', owner: string | null,
    options: StartOptions | undefined, replay: boolean, replayId?: string): StoryStartResult {
    const prepared = this.prepareEntry(storyId, expectedType, owner, options, replay, replayId);
    if ('error' in prepared) return prepared.error;
    const areaError = this.travelToStartArea(prepared.session);
    if (areaError) return { success: false, storyId, error: 'PlaybackFailed', detail: areaError };
    const cleanupError = this.installSession(prepared.session);
    if (cleanupError) return { success: false, storyId, error: 'PlaybackFailed', detail: cleanupError };
    this.initializeSession(prepared.session, prepared.initialFlags);
    if (prepared.session.finishing?.error) return { success: false, error: 'PlaybackFailed', detail: prepared.session.finishing.error };
    if (replay && replayId) {
      const replayView = this.getReplayStoryView(replayId);
      if (replayView) return { success: true, finished: false, story: replayView, replayId };
      const terminal = prepared.session.player.getView();
      if (terminal.status === 'completed') return { success: true, finished: true, storyId: terminal.completion.terminalStoryId,
        completed: storyEnding(prepared.session, terminal.completion.terminalStoryId), replayId };
      return { success: false, storyId, error: 'PlaybackFailed', detail: terminal.status === 'failed' ? terminal.error : 'RunReplaced' };
    }
    const view = this.getCurrentStoryView(prepared.session.source.owner);
    if (view) return { success: true, finished: false, story: view };
    const terminal = prepared.session.player.getView();
    if (terminal.status === 'completed') return { success: true, finished: true, storyId: terminal.completion.terminalStoryId,
      completed: storyEnding(prepared.session, terminal.completion.terminalStoryId) };
    return { success: false, storyId, error: 'PlaybackFailed', detail: terminal.status === 'failed' ? terminal.error : 'RunReplaced' };
  }

  private advanceResultFromCommand(
    session: StoryNodeSession,
    owner: string | null,
    command: StoryNodeCommandResult,
  ): StoryAdvanceResult {
    const currentOwner = this.sessionForChannel(owner, session.source.replayId);
    if (currentOwner?.finishing?.error) return { success: false, storyId: currentOwner.source.entryId, error: 'PlaybackFailed', detail: currentOwner.finishing.error };
    this.captureVisited(session, command);
    if (session.finishing?.error) return { success: false, storyId: session.source.entryId, error: 'PlaybackFailed', detail: session.finishing.error };
    const completion = this.handleTerminal(session, command.view);
    if (completion) return completion;
    if (command.view.status === 'failed') return { success: false, storyId: session.source.entryId, error: 'PlaybackFailed', detail: command.view.error };
    if (session.finishing?.phase === 'committed') return projectStoryCompletion(session, this.state.storyLog);
    if (!this.isCurrent(session)) {
      const replacementSession = this.sessionForChannel(owner, session.source.replayId);
      const replacement = replacementSession ? this.projectView(replacementSession, replacementSession.player.getView()) : null;
      return replacement
        ? { success: true, finished: false, story: replacement }
        : { success: false, storyId: session.source.entryId, error: 'NoActiveStory' };
    }
    if (!command.ok) {
      const mapped = this.mapError(command.error);
      return { success: false, storyId: session.source.entryId, error: mapped.error,
        ...(session.denialMessage ? { denialMessage: session.denialMessage } : {}), ...(mapped.detail ? { detail: mapped.detail } : {}) };
    }
    const current = this.sessionForChannel(owner, session.source.replayId);
    const view = current ? this.projectView(current, current.player.getView()) : null;
    return view
      ? { success: true, finished: false, story: view }
      : { success: false, storyId: session.source.entryId, error: 'NoActiveStory' };
  }

  private handleTerminal(session: StoryNodeSession, view: StoryNodePlaybackView): StoryAdvanceResult | null {
    if (view.status === 'completed') return this.completeSession(session, view.completion);
    if (view.status === 'failed' && this.isCurrent(session)) {
      session.finishing = { phase:'failed', terminalStoryId:session.source.rootStoryId, settlementStoryId:session.source.rootStoryId, error:view.error };
      this.coordinator.end(session.source.owner, session.source.replayId);
      this.closePresentation(session.source, 'failed');
      this.opts.eventBus.emit({ type: 'storyPlaybackChanged', owner: session.source.owner, ...(session.source.replayId ? { replayId: session.source.replayId } : {}) });
    }
    else if (view.status === 'replaced' && this.isCurrent(session)) this.endSession(session, 'replaced');
    return null;
  }

  private captureVisited(session: StoryNodeSession, command: StoryNodeCommandResult): void {
    for (const event of command.events) {
      if (event.type === 'view' && (event.view.status === 'delivery' || event.view.status === 'operation' || event.view.status === 'input')) {
        session.visitedStoryIds.add(event.view.storyId);
      }
    }
    if (command.view.status === 'delivery' || command.view.status === 'operation' || command.view.status === 'input') session.visitedStoryIds.add(command.view.storyId);
  }

  /** Associates a Click choice with the latest Talklet in the same Story document. */
  private precedingTalkletOrdinal(session: StoryNodeSession, storyId: string, nodeId: string): number | null {
    const document = session.documents.get(storyId);
    if (!document) return null;
    const choiceIndex = document.nodes.findIndex(node => node.id === nodeId);
    if (choiceIndex < 0) return null;
    let ordinal = -1;
    let preceding = -1;
    for (let index = 0; index < choiceIndex; index += 1) {
      if (document.nodes[index]!.type === 'talklet') {
        ordinal += 1;
        preceding = ordinal;
      }
    }
    return preceding >= 0 ? preceding : null;
  }

  private finishingView(session: StoryNodeSession): StoryPresentationView {
    const f = session.finishing!;
    const { owner, runId, replayId, historyId } = session.source;
    const recover = f.phase === 'terminal' || (f.phase === 'committed' && f.pendingPresentation?.issue !== undefined);
    const failed = f.phase === 'failed' || f.phase === 'indeterminate';
    return this.coordinator.view(owner, recover ? 'continue' : failed ? 'failed' : 'finishing',
      recover ? historyId + ':recover:' + f.phase + ':' + (f.pendingPresentation?.retry ?? 0) : undefined, runId, f.error ?? f.pendingPresentation?.issue, replayId);
  }

  private resumeFinishing(session: StoryNodeSession): StoryAdvanceResult {
    const f = session.finishing!;
    if (f.phase === 'terminal') return this.completeSession(session, { terminalStoryId:f.terminalStoryId, localFlags:f.localFlags });
    if (f.phase === 'committed') {
      const result = projectStoryCompletion(session, this.state.storyLog);
      this.presentCompletion(session, true);
      return result;
    }
    return { success:false, error:'PlaybackFailed', detail:f.error };
  }

  private markPresentationIssue(session: StoryNodeSession, error: unknown, nextIndex = 0): void {
    const finish = session.finishing!;
    const issue = error instanceof Error ? error.message : String(error);
    session.finishing = { ...finish, pendingPresentation: {
      steps:finish.pendingPresentation?.steps ?? [], nextIndex, issue, retry:(finish.pendingPresentation?.retry ?? 0) + 1,
    } };
  }

  private presentCompletion(session: StoryNodeSession, recovering = false): void {
    const finish = session.finishing!;
    const key = `${session.source.historyId}:finishing`;
    const pending = finish.pendingPresentation;
    try {
      if (recovering && pending?.issue) {
        const { issue: _issue, ...resume } = pending;
        session.finishing = { ...finish, pendingPresentation:resume };
        this.coordinator.end(session.source.owner, session.source.replayId);
        this.coordinator.restoreQueue(session.source, key, {
          key, steps:pending.steps, index:pending.nextIndex, ready:false, remainingMs:0, suppressed:false, delivered:false, automatic:true,
        }, true);
      } else this.coordinator.accept(session.source, key, key, pending?.steps ?? [], true);
      this.coordinator.pump(session.source.owner, session.source.replayId);
    } catch (error) {
      this.markPresentationIssue(session, error, pending?.nextIndex ?? 0);
    }
  }

  private completeSession(session: StoryNodeSession, ending: { terminalStoryId: string; localFlags?: StoryRunFlags }): StoryAdvanceResult {
    if (session.finishing?.phase === 'committed' || session.finishing?.phase === 'replay') return projectStoryCompletion(session, this.state.storyLog);
    if (session.finishing?.phase === 'failed' || session.finishing?.phase === 'indeterminate') {
      return { success:false, error:'PlaybackFailed', detail:session.finishing.error };
    }
    const summary = storyEnding(session, ending.terminalStoryId);
    const worldProgressId = this.state.worldProgressId;
    if (session.replay) {
      session.finishing = { phase:'replay', terminalStoryId:summary.terminalStoryId, settlementStoryId:summary.settlementStoryId, localFlags:ending.localFlags };
      const result = projectStoryCompletion(session, this.state.storyLog);
      this.presentCompletion(session);
      return result;
    }
    const prepared = prepareFormalStoryCompletion(session, summary, ending.localFlags, worldProgressId, () => this.state.storyLog);
    if (prepared.kind === 'invalid') return { success:false, error:'PlaybackFailed', detail:prepared.detail };
    session.finishing = prepared.finishing;
    if (prepared.kind === 'existing') return projectStoryCompletion(session, this.state.storyLog);
    const terminal = prepared.finishing;
    const { completionId, ruleBinding } = terminal;
    const { registry, mutations, commandCommit, conditionSystem, effectEngine } = this.opts;
    const { outcome, steps } = this.withSource(session.source, () => commitStoryEnding({
      getState: () => this.state,
      command: { execute: commandCommit.execute.bind(commandCommit) },
      mutations: {
        commitStoryCompletion: (story, path, delivery) => mutations.commitStoryCompletion(story, path, delivery),
        writeCompletionFacts: (id, facts) => mutations.writeCompletionFacts(id, facts),
        setPassiveCooldowns: cooldowns => mutations.setPassiveCooldowns(cooldowns),
        setStudentBlock: (owner, entryId) => mutations.setStudentBlock(owner, entryId),
      },
      registry: {
        get storyEntries() { return registry.storyEntries; }, get spots() { return registry.spots; },
        get enhancements() { return registry.enhancements; }, get inits() { return registry.inits; },
        get items() { return registry.items; }, get characterVariants() { return registry.characterVariants; },
        get areaMaps() { return registry.areaMaps; }, get passivePools() { return registry.passivePools; },
      },
      conditions: {
        tagIndex: tag => conditionSystem.tagIndex(tag), statReader: key => conditionSystem.statReader(key),
        storyRunChecker: id => conditionSystem.storyRunChecker(id), extraReader: path => conditionSystem.extraReader(path),
        tagCountReader: key => conditionSystem.tagCountReader(key),
        affectionLevelReader: (id, state) => conditionSystem.affectionLevelReader(id, state),
      },
      effects: {
        prepareNumericEffect: effect => effectEngine.prepareNumericEffect(effect),
        applyEffectsWithReceipts: effects => effectEngine.applyEffectsWithReceipts(effects),
      },
      isCurrent: () => this.isCurrent(session),
      prepareEffectStart: effect => this.prepareEffectStart(effect),
      prepareTailStart: operationId => this.prepareCompletionTail(session.source, summary.settlementStoryId, completionId, operationId),
      captureDirectoryPath: () => this.captureDirectoryPath(session.entry.id, true),
      presentationSteps: data => this.resultSteps(data),
    }, { entry:session.entry, visitedStoryIds:session.visitedStoryIds,
      passiveOrigin:session.passiveOrigin, areaDelivery:session.areaDelivery, summary, completionId, ruleBinding }));

    if (outcome.status === 'committed') {
      session.finishing = { ...terminal, phase:'committed', operationId:outcome.operationId, pendingPresentation:{steps,nextIndex:0} };
      const result = projectStoryCompletion(session, this.state.storyLog, outcome);
      this.completions.set(ownerKey(session.source.owner),result);
      this.presentCompletion(session);
      return result;
    }
    const error = outcome.status === 'rejected' ? outcome.diagnostic?.message ?? outcome.reason : outcome.reason;
    session.finishing = { ...terminal, phase:outcome.status === 'indeterminate' ? 'indeterminate' : 'terminal', error };
    const refresh = { type:'storyPlaybackChanged' as const, owner:session.source.owner, ...(session.source.replayId ? { replayId:session.source.replayId } : {}) };
    if (!this.opts.eventBus.dispatching && !this.opts.eventBus.preparing) this.opts.eventBus.publishObservation(refresh);
    return projectStoryCompletion(session, this.state.storyLog, outcome);
  }

  private prepareCompletionTail(source: StoryNodeSource, settlementStoryId: string, completionId: CompletionId, operationId: string): void {
    prepareCompletionTailRequest(source, settlementStoryId, completionId, operationId, {
      selectTail: (owner, id) => selectTailPush(this.selection, owner, id),
      binding: entry => this.currentStartBinding(entry),
      owner: (entry, requested) => this.effectStartOwner(entry, requested),
      stage: request => this.stageEffectStart(request),
    });
  }

  private finishPresentation(session: StoryNodeSession): void {
    if (!this.isCurrent(session) || session.closed) return;
    if (session.source.parentHistoryId) {
      const parent = this.allSessions().find(x => x.source.historyId === session.source.parentHistoryId);
      if (!parent?.continuation || parent.continuation.state !== 'running' || parent.continuation.childHistoryId !== session.source.historyId) {
        throw new Error('OrphanStoryChildReturn');
      }
      const checkpoint = parent.player.save();
      if (!checkpoint.run || checkpoint.run.pending.kind !== 'input') throw new Error('MissingStoryParentAtReturn');
      const view = parent.player.getView();
      const binding = view.status === 'input' && this.continuationTarget(parent, view.node.interaction);
      if (!binding || binding.entryId !== session.source.entryId
        || parent.continuation.waitKey !== childWaitKey(checkpoint.run, binding.entryId, binding.areaId,
          [...new Set(binding.returnFlags ?? [])])) throw new Error('StoryChildWaitChanged');
      const operationId = session.replay ? 'presentation-replay' : session.finishing?.operationId;
      if (!operationId) throw new Error('StoryChildReturnReceiptMissing');
      const returnId = childReturnId(parent.continuation.waitKey, parent.continuation.childHistoryId, operationId);
      const flags = { ...checkpoint.run.localFlags };
      for (const key of parent.continuation.returnFlags) {
        delete flags[key];
        if (Object.prototype.hasOwnProperty.call(session.finishing?.localFlags ?? {}, key)) Object.defineProperty(flags, key, { value: session.finishing!.localFlags![key], enumerable: true, configurable: true, writable: true });
      }
      parent.player.restore({ ...checkpoint, run: { ...checkpoint.run, localFlags: flags } });
      parent.continuation = { ...parent.continuation, state: 'returned', returnId }; parent.called = true;
    }
    if (!this.lifecycle.complete(session)) return;
    const parent = session.source.parentHistoryId && this.allSessions().find(x => x.source.historyId === session.source.parentHistoryId);
    if (parent && parent.replay && parent.continuation?.state === 'returned') {
      const view = parent.player.getView();
      if (view.status === 'input') this.authoringPreview?.visit('return', parent.source.entryId, view.storyId);
      this.announceChannel(parent);
      this.resumeContinuation(parent);
    }
    const previous = this.activeSource;
    this.activeSource = session.source;
    try {
      this.closePresentation(session.source, 'completed');
      if (!session.replay) this.scheduleCommittedStarts();
      this.opts.eventBus.emit({ type: 'storyPlaybackChanged', owner: session.source.owner, ...(session.source.replayId ? { replayId: session.source.replayId } : {}) });
    } finally { this.activeSource = previous; }
  }

  private endSession(session: StoryNodeSession, reason: StoryNodeRunEndReason): void { this.lifecycle.endSession(session, reason); }
  private isCurrent(session: StoryNodeSession): boolean { return this.lifecycle.isCurrent(session); }
  private sessionForSource(source: StoryNodeSource): StoryNodeSession | undefined { return this.lifecycle.sessionForSource(source); }
  private sessionForChannel(owner: string | null, replayId?: string): StoryNodeSession | undefined { return this.lifecycle.sessionForChannel(owner, replayId); }
  private sessionFor(owner?: string | null): StoryNodeSession | undefined { return this.lifecycle.sessionFor(owner); }

  private sessionsForInteractionGate(owner?: string | null): StoryNodeSession[] {
    if (owner == null) return this.allSessions().filter(session => !session.replay && !session.finishing?.error);
    const result = new Set<StoryNodeSession>(this.allSessions().filter(x => !x.replay && x.source.replayId && !x.finishing?.error));
    const global = this.sessionFor(null);
    const owned = this.sessionFor(owner);
    if (global && !global.finishing?.error) result.add(global);
    if (owned && !owned.finishing?.error) result.add(owned);
    return [...result];
  }

  private get cursorRecovery(): StoryCursorRecovery {
    return new StoryCursorRecovery({
      registry:this.opts.registry, conditionSystem:this.opts.conditionSystem, getState:this.opts.getState,
      actionHost:this.actionHost, random:this.opts.random, coordinator:this.coordinator, presentation:this.opts.presentation,
      newRunId, preflightTransfer:(session,transfer)=>this.preflightTransfer(session,transfer),
    });
  }

  private snapshot(session:StoryNodeSession):StoryCursorSnapshot { return this.cursorRecovery.snapshot(session); }
  private emptySnapshot(owner:string|null=null):StoryCursorSnapshot { return this.cursorRecovery.emptySnapshot(owner); }

  private publishRecoveredCursor(prepared:PreparedStoryCursor):StoryNodeSession|null {
    try {
      return this.cursorRecovery.publishPrepared(prepared,(channel,session)=>{this.lifecycle.publishIsolated(channel,session);});
    } catch(error) {
      if(prepared.session) {
        this.coordinator.end(prepared.session.source.owner,prepared.session.source.replayId);
        this.endSession(prepared.session,'failed');
      }
      throw error;
    }
  }

  private clearOwner(owner: string | null): void {
    const session = this.sessionFor(owner);
    if (session) this.endSession(session, 'cancelled');
  }

  private preflightTransfer(session: StoryNodeSession, transfer: StoryTransfer): string | undefined {
    session.denialMessage = undefined;
    if (!session.replay) return undefined;
    const guard: BranchGuard | undefined = session.entry.branchGuards?.find(candidate => candidate.storyId === transfer.storyId);
    if (!guard || guardPrereqsMet(this.opts.registry, this.state, guard)) return undefined;
    session.denialMessage = guard.denialMessage;
    return 'BranchGuardDenied';
  }

  private inspectAuthoringTransfer(session: StoryNodeSession, transfer: StoryTransfer): StoryPreviewCheckItem | undefined {
    session.denialMessage = undefined;
    const guard = session.entry.branchGuards?.find(candidate => candidate.storyId === transfer.storyId);
    if (!guard?.prerequisites.length) return undefined;
    session.denialMessage = guard.denialMessage;
    const children = guard.prerequisites.map(prerequisite => {
      const title = this.documents.get(prerequisite.storyId)?.name ?? prerequisite.storyId;
      const read = prerequisite.talkletIndex === -1 ? '全篇已读' : `第 ${prerequisite.talkletIndex + 1} 条 Talklet 已读`;
      return { kind: 'requirement' as const, text: `「${title}」${read}`, met: guardPrerequisiteMet(this.opts.registry, this.state, prerequisite) };
    });
    return {
      id: transfer.storyId, label: this.documents.get(transfer.storyId)?.name ?? transfer.storyId,
      requirement: { kind: 'group', operator: 'AND', met: children.every(child => child.met), children },
    };
  }

  private authoringAdvanceResult(result: StoryAdvanceResult, denial?: string): StoryAuthoringResult {
    return result.success ? { ok: true, message: '' } : { ok: false, message: result.denialMessage || denial || result.detail || result.error };
  }

  private mapError(error?: string): { error: import('../../contracts/runtime/results').StoryError; detail?: string } {
    switch (error) {
      case 'StaleToken': case 'DeliveryNotPending': case 'InputNotReady': return { error: 'StaleToken' };
      case 'InvalidOption': return { error: 'InvalidChoice' };
      case 'OptionUnavailable': return { error: 'ChoiceConditionNotMet' };
      case 'BranchGuardDenied': return { error: 'BranchGuardDenied' };
      case 'TransferLimitExceeded': return { error: 'JumpLimitExceeded' };
      case 'DocumentNotFound': case 'DocumentIdentityMismatch': return { error: 'NotFound' };
      case 'Busy': return { error: 'AlreadyActive' };
      default: return { error: 'PlaybackFailed', ...(error ? { detail: error } : {}) };
    }
  }
}
