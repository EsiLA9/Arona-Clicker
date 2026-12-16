import type { StoryEffectBinding, StoryEffectStart } from '../../types/story-state';
import type { StorySourceTable } from '../../../data-services/datapack/content-build';
import { sameStoryBinding, storyEffectBinding, STORY_START_CHAIN_LIMIT, STORY_START_TURN_LIMIT, STORY_START_SCAN_LIMIT, STORY_START_DIAGNOSTIC_LIMIT } from './story-effect-binding';
import type { CommandPreparation } from '../../contracts/runtime/command-outcome';
import type { CommandDecision } from '../../runtime/command-commit';
import { storyNodeDisplay } from '../../../data-services/authoring/story-content-display';
import { storyEntryType } from '../../../data-services/contracts/story-entry';
import { validateStoryContinuations } from '../../../data-services/validation/story-continuations';
import type { PlayerState } from '../../types/state';
import type { StoryEntryDef, BranchGuard } from '../../../data-services/contracts/story-entry';
import type { StoryDef } from '../../../data-services/contracts/story';
import type { StoryEntryRequest, StoryTransfer } from '../../../data-services/contracts/story-node-actions';
import type { StoryClickInteraction } from '../../../data-services/contracts/story-node';
import type {
  AreaStoryDeliveryView, SendResult, SendState, StoryAdvanceResult, StoryStartResult, StoryView,
} from '../../contracts/runtime/results';
import type { EventBus } from '../../../engine/core/event-bus';
import type { StoryCursorCollection, StoryCursorSnapshot } from '../../../engine/contracts/story-cursor';
import type { Registry } from '../../../data-services/registry/registry';
import { ConditionSystem } from '../../../engine/expression/condition-system';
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
import type { CompletedStory, StoryEnding, CompletionId, StoryAward } from '../../types/story-state';
import type { TravelOutcome, TravelReceipt, TravelDenial } from '../../contracts/runtime/results';
import type { StoryNodePresentationPort } from './story-node-presentation-host';
import { PassivePoolSystem } from '../economy/passive-pool-system';
import { validateStoryNodeStructure } from '../../../data-services/validation/story-node-structure';
import { createStoryNodeActionHost, executeStoryPresentationEffect, formatStoryEffectReceipt } from './story-node-action-host';
import type { StoryNodeActionHostOptions } from './story-node-action-host';
import { StoryPlaybackCoordinator, type StoryPlaybackClock } from './story-playback-coordinator';
import { documentFingerprints, validateStoryPresentationSnapshot, validateStoryDeferredStarts } from './story-playback-snapshot';
import {
  createStoryNodeSession, markSessionClosed, markTalkletDelivered, projectStoryNodeView,
  trackStoryFlags, type StoryNodeRunEndReason, type StoryNodeSession,
} from './story-node-session';
import {
  guardPrerequisiteMet, guardPrereqsMet, isStoryCursorSnapshot, readyStepIds, selectPassiveDraw, triggerAffectionPush,
  triggerTailPush, selectTailPush, type StoryEntrySelectionContext,
} from './story-entry-selection';
import { planCompletionReward, recordPassiveFacts } from './story-rewards';
import { completionEffectKind } from './completion-effect-plan';
import { ready, detachReceipt, type CommandCommit } from '../../runtime/command-commit';
import { rejected, type CommandOutcome } from '../../contracts/runtime/command-outcome';
import type { Effect } from '../../../engine/types/expression';
import { previewEntryCheck, type StoryPreviewConditions } from './story-preview-conditions';
import { buildPlayerStoryDirectory, storyDirectoryPath } from '../../read-model/story-directory-view';

export type StoryCursor = StoryCursorSnapshot;

let nextRunSequence = 0;
const childWaitKey = (run: NonNullable<import('../../../engine/contracts/story-node-snapshot').StoryNodeSnapshot['run']>,
  entryId: string, areaId: string | undefined, flags: readonly string[]) =>
  JSON.stringify([run.source.historyId, run.source.entryId, run.storyId, run.nodeId, run.waitSequence, entryId, areaId ?? null, flags]);

const childReturnId = (waitKey: string, childHistoryId: string, operationId: string) =>
  JSON.stringify([waitKey, childHistoryId, operationId]);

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

interface StoryEffectStartDiagnostic {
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

type StoryAreaTransition = {
  retiring: Set<StoryNodeSession>;
  scenes: Map<StoryNodeSession, NonNullable<StoryNodeSession['scene']>>;
};

type StartOptions = {
  force?: boolean; skipConditions?: boolean; replaceAny?: boolean; initialFlags?: StoryRunFlags;
  passiveOrigin?: PassiveOrigin;
  areaDelivery?: StoryNodeSession['areaDelivery'];
};
type CompletedAdvance = Extract<StoryAdvanceResult, { success: true; finished: true }>;

/** One StoryNodePlayer session per global/chat owner; no legacy Talklet interpreter remains. */
export class StoryService {
  private readonly sessions = new Map<string, StoryNodeSession>();
  private readonly replaySessions = new Map<string, StoryNodeSession>();
  private readonly completedReplays = new Map<string, string | null>();
  private readonly actionHost: Pick<StoryNodePlaybackHost, 'preflight' | 'execute' | 'move'>;
  private readonly selection: StoryEntrySelectionContext;
  private readonly coordinator: StoryPlaybackCoordinator;
  private readonly actionOptions: StoryNodeActionHostOptions;
  private transactionDepth = 0;
  private effectWake?: StoryEffectWake;
  private effectSweep?: StoryEffectSweep;
  // A rejection while persisting a retry gate is not permission to rerun or to publish an ambiguous checkpoint.
  private unrecordedRetryGate?: StoryEffectStart;
  private drainingEffectStarts = false;
  private readonly effectStartDiagnostics = new Map<string, StoryEffectStartDiagnostic>();
  private readonly recent = new Map<string, {
    token:string; input:string|undefined; runId:string|undefined; worldProgressId:string|undefined; result:StoryAdvanceResult;
  }>();
  private disposed = false;
  private readonly pendingStarts: StoryDeferredStart[] = [];
  private readonly reserved = new Map<string, { session: StoryNodeSession; initialFlags: StoryRunFlags }>();
  private activeSource?: StoryNodeSource;
  private readonly requestResults = new Map<string, StoryStartResult>();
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
      storyService: this,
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
      registry: opts.registry,
      conditionSystem: opts.conditionSystem,
      passivePools: opts.passivePools,
      getState: opts.getState,
      hasCompletedStory: storyId => this.hasCompletedStory(storyId),
      getCurrentStoryId: owner => this.getCurrentStoryId(owner),
      startStory: (storyId, expectedType, owner, startOpts) => this.startStory(storyId, expectedType, owner, startOpts),
    };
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
  private allSessions(): StoryNodeSession[] { return [...new Set([...this.sessions.values(), ...this.replaySessions.values()])]; }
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
    this.replaySessions.set(channel, session);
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
    this.replaySessions.set(channel, child);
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
      this.sessions.delete(ownerKey(session.source.owner));
      this.sessions.set(ownerKey(owner), session);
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
              try { this.requestResults.set(pending.requestId, this.startEntry(pending.entryId, pending.expectedType, pending.owner, pending.options, !!pending.replayId, pending.replayId)); }
              finally { this.activeSource = previous; }
              while (this.requestResults.size > 64) this.requestResults.delete(this.requestResults.keys().next().value!);
            }
            this.coordinator.pumpAll();
            if (!this.reserved.size && !this.pendingStarts.some(canStart)) break;
          }
          this.coordinator.pumpAll();
        } finally { this.transactionDepth = 0; }
      }
    }
  }

  getStartRequestResult(requestId: string): StoryStartResult | null { return structuredClone(this.requestResults.get(requestId) ?? null); }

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
    this.disposed = true;
    this.cancelEffectWake();
    this.effectSweep = undefined;
    this.retireAllStories();
    this.completedReplays.clear();
    this.coordinator.reset();
    this.pendingStarts.length = 0;
  }
  clearOutput(owner: string | null): void { this.transact(() => this.coordinator.clear(owner)); }
  resetPlayback(): void { this.clearAllCurrentStories(); this.completedReplays.clear(); this.coordinator.reset(); }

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
    if (this.transactionDepth || this.opts.commandCommit.isBusy) return { success:false,error:'Busy' };
    const channel = replayId ? JSON.stringify(['isolated',replayId]) : ownerKey(owner);
    const view = replayId ? this.getReplayPlaybackView(replayId) : this.getPlaybackView(owner);
    const input = phase === 'continue' ? undefined : JSON.stringify(['input',optionId ?? null]);
    const last = this.recent.get(channel);
    if (token && last?.token === token && last.worldProgressId === this.state.worldProgressId && (!view?.runId || last.runId === view.runId)) {
      if (input !== last.input) return {success:false,error:'StepConflict'};
      const prior = last.result;
      return prior.success && prior.finished && prior.settlement?.status === 'committed'
        ? detachReceipt({ ...prior, settlement: { ...prior.settlement, replayed:true } }) : prior;
    }
    if (!token || view?.token !== token) return { success:false,error:'StaleToken' };
    if (view.phase !== phase) return { success:false,error:'PresentationPending' };
    const session = this.sessionForChannel(owner,replayId);
    if (!session) return { success:false,error:'NoActiveStory' };
    const retryTerminal = phase === 'continue' && session.finishing?.phase === 'terminal';
    const retryEffect = phase === 'continue' && this.coordinator.failedEffect(owner, replayId);
    const result = this.transact(() => retryEffect ? this.retryPresentationEffect(session)
      : phase === 'continue' && session.finishing
        ? this.resumeFinishing(session)
        : this.advanceNode(optionId,owner,undefined,phase === 'input',newRunId(),replayId));
    if (result.success && !(retryTerminal && result.finished && result.settlement?.status === 'rejected')) {
      this.recent.delete(channel);
      this.recent.set(channel,{token,input,runId:view.runId,worldProgressId:this.state.worldProgressId,result:detachReceipt(result)});
      if (this.recent.size > 128) this.recent.delete(this.recent.keys().next().value!);
      this.opts.commandCommit.markProgressChanged();
    }
    return result;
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

  cancelReplayStory(replayId: string): void {
    this.opts.assertWriteAuthorized();
    const session = this.replaySessions.get(replayId);
    if (session?.finishing?.phase === 'committed' && !session.replay) this.finishPresentation(session);
    else if (session) this.endSession(session, 'cancelled');
    this.replaySessions.delete(replayId);
    this.completedReplays.delete(replayId);
    this.coordinator.discardReplay(replayId);
  }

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
  activateOwner(owner?: string | null, replayId?: string): void {
    this.opts.assertWriteAuthorized();
    const target = normalizeOwner(owner);
    this.opts.presentation?.activate(replayId ?? target);
    if (replayId) return;
    const session = this.sessionFor(target);
    if (session?.continuation?.state === 'returned' && !this.allSessions().some(x => x.source.parentHistoryId && !x.replay)) {
      this.transact(() => this.resumeContinuation(session));
    }
  }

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

  /** Purely validates every owner checkpoint before callers replace PlayerState or live cursors. */
  validateCursors(collection: StoryCursorCollection | undefined, progress: Pick<PlayerState,'worldProgressId'|'storyLog'|'gachaSeed'> = this.state): void {
    if (collection === undefined) return;
    if (!collection || collection.format !== 'story-playback-v3' || !Array.isArray(collection.pendingStarts) || collection.pendingStarts.length > 64 || typeof collection !== 'object'
      || !collection.global || !collection.chats || typeof collection.chats !== 'object'
      || Array.isArray(collection.chats)) throw new Error('InvalidStoryCursorCollection');
    this.validateCursorSnapshot(collection.global, null, progress);
    for (const [key, snapshot] of Object.entries(collection.chats)) {
      const owner = this.ownerFromCursorKey(key);
      this.validateCursorSnapshot(snapshot, owner, progress);
    }
    if (collection.child) {
      const source = collection.child.finishing?.source ?? collection.child.playback.run?.source;
      if (!source?.parentHistoryId || !source.replayId || source.isReplay !== false || collection.child.isReplay || collection.child.continuation || collection.child.called || collection.child.continued) throw new Error('InvalidStoryChild');
      this.validateCursorSnapshot(collection.child, source.owner, progress);
      const parent = [collection.global, ...Object.values(collection.chats)].find(x => x.playback.run?.source.historyId === source.parentHistoryId);
      const parentRun = parent?.playback.run;
      const parentNode = parentRun && this.documents.get(parentRun.storyId)?.nodes.find(node => node.id === parentRun.nodeId);
      const parentEntry = parentRun && this.opts.registry.storyEntries.get(parentRun.source.entryId);
      const targetId = parentNode?.type === 'click' && parentNode.interaction.kind === 'entryCard' && parentNode.interaction.card.continuation
        ? parentNode.interaction.card.request.entryId : parentEntry?.kizuna?.entryId;
      if (!parent?.continuation || parent.continuation.state !== 'running' || parent.continuation.childHistoryId !== source.historyId || targetId !== source.entryId) throw new Error('OrphanStoryChild');
    }
    for (const cursor of [collection.global, ...Object.values(collection.chats)]) {
      const source = cursor.finishing?.source ?? cursor.playback.run?.source;
      if (source?.parentHistoryId || cursor.isReplay || cursor.called !== undefined && typeof cursor.called !== 'boolean') throw new Error('InvalidStoryRoot');
      if (cursor.continuation?.state === 'running') {
        const childSource = collection.child?.finishing?.source ?? collection.child?.playback.run?.source;
        if (!childSource || childSource.parentHistoryId !== source?.historyId || childSource.historyId !== cursor.continuation.childHistoryId) throw new Error('MissingStoryChild');
      }
      if (cursor.continuation) {
        const run = cursor.playback.run;
        const node = run && this.documents.get(run.storyId)?.nodes.find(x => x.id === run.nodeId);
        if (node?.type !== 'click' || !(node.interaction.kind === 'kizunaCard' || node.interaction.kind === 'entryCard' && !!node.interaction.card.continuation) || cursor.continuation.state === 'returned' && cursor.called !== true) throw new Error('InvalidStoryContinuation');
        if (!run || node?.type !== 'click') throw new Error('InvalidStoryContinuation');
        const entry = this.opts.registry.storyEntries.get(run.source.entryId);
        const binding = node.interaction.kind === 'entryCard' ? {
          entryId: node.interaction.card.request.entryId, ...node.interaction.card.continuation,
        } : entry?.kizuna;
        const expectedFlags = [...new Set(binding?.returnFlags ?? [])];
        if (!binding || JSON.stringify(cursor.continuation.returnFlags) !== JSON.stringify(expectedFlags)
            || cursor.continuation.waitKey !== childWaitKey(run, binding.entryId, binding.areaId, expectedFlags)) {
          throw new Error('StoryChildWaitChanged');
        }
        if (cursor.continuation.state === 'returned') {
          const history = progress.storyLog.find(row => row.completionId[0] === progress.worldProgressId
            && row.completionId[1] === cursor.continuation!.childHistoryId && row.entryId === binding.entryId);
          if (!history || cursor.continuation.returnId !== childReturnId(cursor.continuation.waitKey,
            cursor.continuation.childHistoryId, history.operationId)) throw new Error('StoryChildReturnReceiptMissing');
        }
      }
      if (cursor.continuation && (!['running', 'returned'].includes(cursor.continuation.state) || typeof cursor.continuation.childHistoryId !== 'string' || !cursor.continuation.childHistoryId.trim() || cursor.playback.run?.pending.kind !== 'input'
        || !Array.isArray(cursor.continuation.returnFlags)
        || new Set(cursor.continuation.returnFlags).size !== cursor.continuation.returnFlags.length
        || cursor.continuation.returnFlags.some(key => typeof key !== 'string' || !isStoryRunFlags({[key]:true})))) throw new Error('InvalidStoryContinuation');
      if (cursor.continuation || cursor.called || source?.replayId) this.validateCursorSnapshot(cursor, source!.owner, progress);
    }
    const sources = [collection.global, ...Object.values(collection.chats), ...(collection.child ? [collection.child] : [])].map(x => x.finishing?.source ?? x.playback.run?.source).filter(x => x);
    if (new Set(sources.map(x => x!.historyId)).size !== sources.length) throw new Error('DuplicateStoryHistory');
    const channels = sources.filter(x => x?.replayId);
    if (new Set(channels.map(x => x!.replayId)).size !== channels.length || channels.some(x => x!.isReplay !== false)) throw new Error('InvalidStoryChannels');
    validateStoryDeferredStarts(collection, this.opts.registry);
  }

  restoreCursor(snapshot: StoryCursor): void {
    this.validateCursorSnapshot(snapshot, null);
    this.clearOwner(null);
    const session = this.restoreSession(snapshot, null);
    if (session) this.sessions.set(ownerKey(null), session);
  }

  restoreChatCursors(snapshots: Record<string, StoryCursor> | undefined): void {
    this.opts.assertWriteAuthorized();
    if (snapshots !== undefined) {
      if (!snapshots || typeof snapshots !== 'object' || Array.isArray(snapshots)) throw new Error('InvalidStoryCursorChats');
      for (const [key, snapshot] of Object.entries(snapshots)) {
        this.validateCursorSnapshot(snapshot, this.ownerFromCursorKey(key));
      }
    }
    for (const session of [...this.sessions.values()]) if (session.source.owner !== null) this.endSession(session, 'cancelled');
    if (!snapshots) return;
    for (const [key, snapshot] of Object.entries(snapshots)) {
      const owner = this.ownerFromCursorKey(key);
      const session = this.restoreSession(snapshot, owner);
      if (session) this.sessions.set(key, session);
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
    this.validateCursors(collection);
    this.clearAllCurrentStories();
    this.coordinator.reset();
    this.completedReplays.clear();
    this.pendingStarts.length = 0;
    if (!collection) return;
    this.pendingStarts.push(...structuredClone(collection.pendingStarts));
    if (collection.child) {
      const source = collection.child.finishing?.source ?? collection.child.playback.run!.source;
      this.restoreSession(collection.child, source.owner);
    }
    const global = this.restoreSession(collection.global, null);
    if (global) this.sessions.set(ownerKey(null), global);
    for (const [key, snapshot] of Object.entries(collection.chats)) {
      const owner = this.ownerFromCursorKey(key);
      const session = this.restoreSession(snapshot, owner);
      if (session) this.sessions.set(key, session);
    }
  }

  clearAllCurrentStories(): void {
    this.opts.assertWriteAuthorized();
    this.retireAllStories();
  }

  private retireAllStories(): void {
    for (const session of [...this.sessions.values(), ...this.replaySessions.values()]) this.endSession(session, 'cancelled');
    this.sessions.clear();
    this.recent.clear();
    this.replaySessions.clear();
    this.completedReplays.clear();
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
            if (session.source.replayId) this.replaySessions.delete(session.source.replayId);
            else this.sessions.delete(ownerKey(session.source.owner));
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

  hasCompletedStory(storyId: string): boolean { return this.state.storyLog.some(story => story.settlementStoryId === storyId); }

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
        || (entry.availableInits.length > 0 && !entry.availableInits.includes(state.activeInit))) return [];
      return [{ entryId: entry.id, areaId, title: entry.openingTitle ?? story.name, owner: entry.owner ?? null }];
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
    if (entry.availableInits.length > 0 && !entry.availableInits.includes(state.activeInit)) return unavailable();
    if (this.hasCompletedStory(entry.storyId)) return { success: false, storyId: storyEntryId, error: 'AlreadyCompleted' };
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


  private currentStartBinding(entry: StoryEntryDef): StoryEffectBinding | undefined {
    return storyEffectBinding(entry, this.documents, this.opts.storyOrigin);
  }

  private effectStartOwner(entry: StoryEntryDef, requested: string | null): string | null {
    const start = this.documents.get(entry.storyId)?.startContext;
    return entry.travelToStartContext ? start?.type === 'chara' ? start.characterId : null : requested;
  }

  private stageEffectStart(request: StoryEffectStart): boolean {
    if (!this.opts.mutations.enqueueStoryEffectStart(request)) return false;
    // Discarded attempts do not wake or consume previously-committed requests.
    this.opts.eventBus.emit({ type: 'storyEffectStartQueued', worldProgressId: request.worldProgressId,
      requestId: request.requestId, entryId: request.entryId });
    return true;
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
    const worldProgressId = this.state.worldProgressId;
    const entry = this.opts.registry.storyEntries.get(effect.target);
    const source = this.activeSource;
    if (!worldProgressId || !entry || this.opts.commandCommit.isQuarantined) return {error:'StoryEffectTargetUnavailable'};
    if (source?.isReplay || source?.parentHistoryId) return {error:'NestedStoryCall'};
    const owner = this.effectStartOwner(entry, effect.owner ?? null);
    if (entry.owner && entry.owner !== (effect.owner ?? null)) return {error:'StoryEffectOwnerMismatch'};
    if (entry.availableInits.length && !entry.availableInits.includes(this.state.activeInit)) return {error:'StoryEffectWorldMismatch'};
    if (!this.opts.conditionSystem.evaluateGroup(entry.triggerCondition, this.state)) return {error:'StoryEffectConditionNotMet'};
    if (this.hasCompletedStory(entry.storyId) && (entry.activation.kind !== 'random' || !entry.activation.repeatable)) {
      return {error:'StoryEffectAlreadyCompleted'};
    }
    const handoffCount = (source?.handoffCount ?? 0) + 1;
    if (handoffCount > STORY_START_CHAIN_LIMIT) return {error:'StoryHandoffLimitExceeded'};
    const binding = this.currentStartBinding(entry);
    if (!binding) return {error:'StoryEffectSourceUnavailable'};
    const requestId = newRunId() + ':effect-request';
    if (!this.stageEffectStart({
      requestId, entryId:entry.id, owner, worldProgressId, binding,
      causalChainId:source?.causalChainId ?? requestId, handoffCount,
    })) return {error:'StoryEffectRequestConflict'};
    return {requestId};
  }

  private cancelEffectWake(): void {
    if (this.effectWake?.timer !== undefined) clearTimeout(this.effectWake.timer);
    this.effectWake = undefined;
  }

  private permitIsValid(permit: () => void): boolean {
    try { permit(); return true; } catch { return false; }
  }

  private scheduleCommittedStarts(world = this.state.worldProgressId, continuation = false): void {
    if (this.disposed || !world || this.state.worldProgressId !== world || !this.state.storyEffectStarts?.length
      || this.opts.commandCommit.isQuarantined || this.hasUnrecordedRetryGate) return;
    let permit: () => void;
    try { permit = this.opts.captureStartPermit(); } catch { return; }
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
    const result = this.opts.commandCommit.execute('story.effect.retry-gate', () => {
      if (!this.opts.mutations.requireExplicitStoryEffectRetry(request)) throw new Error('StoryEffectRequestChanged');
      return ready({ requestId: request.requestId });
    });
    if (result.status === 'committed') return true;
    this.unrecordedRetryGate = request;
    return false;
  }

  private stageOutcome(request: StoryEffectStart, state: StoryEffectStartDiagnostic['state'], detail?: string): void {
    const prior = this.effectStartDiagnostics.get(request.requestId);
    if (prior?.state === state && prior.detail === detail) return;
    this.effectStartDiagnostics.delete(request.requestId);
    this.effectStartDiagnostics.set(request.requestId, { requestId: request.requestId, entryId: request.entryId, state, ...(detail ? { detail } : {}) });
    while (this.effectStartDiagnostics.size > STORY_START_DIAGNOSTIC_LIMIT) {
      this.effectStartDiagnostics.delete(this.effectStartDiagnostics.keys().next().value!);
    }
    if (detail && state !== 'busy') {
      try { this.opts.diagnostic('剧情启动请求', request.requestId + ' · ' + detail); } catch { /* diagnostics are not business */ }
    }
  }

  /** Detached, bounded diagnostic history; the pending world queue remains the authority. */
  getEffectStartDiagnostics(): readonly StoryEffectStartDiagnostic[] {
    return structuredClone([...this.effectStartDiagnostics.values()]);
  }

  private consumePriorStoryStart(request: StoryEffectStart): 'not-settled' | 'reconciled' | 'blocked' {
    const completion = this.state.storyLog.find(row => row.completionId[0] === request.worldProgressId
      && row.completionId[1] === request.requestId && row.entryId === request.entryId && row.rootStoryId === request.binding.rootStoryId);
    const owner = this.allSessions().find(session => !session.replay && session.source.historyId === request.requestId
      && session.source.entryId === request.entryId && session.source.rootStoryId === request.binding.rootStoryId);
    if (!completion && !owner) return 'not-settled';
    const outcome = this.opts.commandCommit.execute('story.effect.reconcile', () => {
      if (!this.opts.mutations.takeStoryEffectStart(request)) throw new Error('StoryEffectRequestChanged');
      return ready({ requestId: request.requestId });
    });
    this.stageOutcome(request, outcome.status === 'committed' ? completion ? 'completed' : 'accepted' : 'retry',
      outcome.status === 'committed' ? undefined : outcome.reason);
    return outcome.status === 'committed' ? 'reconciled' : 'blocked';
  }

  processCommittedStarts(only?: { owner: string | null; explicit: true }): StoryStartResult | undefined {
    if (this.disposed || this.transactionDepth || this.drainingEffectStarts || this.hasUnrecordedRetryGate
      || this.opts.commandCommit.isBusy || this.opts.commandCommit.isQuarantined) return;
    const world = this.state.worldProgressId;
    if (!world) return;
    let permit: () => void;
    try { permit = this.opts.captureStartPermit(); } catch { return; }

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
        if (this.opts.commandCommit.isQuarantined || this.hasUnrecordedRetryGate || !this.permitIsValid(permit)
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
          if (recovery === 'blocked' && !this.opts.commandCommit.isQuarantined) this.recordExplicitRetryGate(request);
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
        if (this.sessionFor(request.owner) || this.allSessions().some(session => !session.replay && !!session.source.parentHistoryId)) {
          wait('busy', 'StoryEffectOwnerBusy', 'Busy');
          continue;
        }
        const entry = this.opts.registry.storyEntries.get(request.entryId);
        let binding: StoryEffectBinding | undefined;
        try { binding = entry && this.currentStartBinding(entry); }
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
        const launch = this.handoffEffectStart(request, entry!);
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
        if (this.opts.commandCommit.isQuarantined || this.hasUnrecordedRetryGate || !this.permitIsValid(sweep.permit)
          || this.state.worldProgressId !== world) this.effectSweep = undefined;
        else if (next < ids.length) this.scheduleCommittedStarts(world, true);
        else {
          this.effectSweep = undefined;
          // An actual intervening wake may have inserted work or released a blocker.
          if (sweep.wakeAgain) this.scheduleCommittedStarts(world, true);
        }
      } else if (consumed && !this.sessionFor(only!.owner)) {
        // A completed head may have made its successor newly eligible.
        this.scheduleCommittedStarts(world, true);
      }
      return finalResult;
    } finally { this.drainingEffectStarts = false; }
  }

  private handoffEffectStart(request: StoryEffectStart, entry: StoryEntryDef):
    | { kind: 'handled'; result: StoryStartResult }
    | { kind: 'waiting'; state: StoryEffectStartDiagnostic['state']; detail: string; error: import('../../contracts/runtime/results').StoryError } {
    const synthetic: StoryNodeSource = {
      entryId:entry.id, rootStoryId:entry.storyId, owner:request.owner,
      causalChainId:request.causalChainId, handoffCount:request.handoffCount - 1,
    };
    let installed: { session: StoryNodeSession; initialFlags: StoryRunFlags } | undefined;
    let domainError: import('../../contracts/runtime/results').StoryError | undefined;
    const outcome = this.opts.commandCommit.execute<{ kind: 'accepted' | 'terminal' | 'completed'; requestId: string }, TravelDenial>('story.effect.start', context => this.withSource(synthetic, () => {
      const prepared = this.prepareEntry(entry.id, storyEntryType(entry), request.owner, undefined, false);
      if ('error' in prepared) {
        if (!prepared.error.success) domainError = prepared.error.error;
        // A prior real completion of this Entry also fulfills the nonrepeat rule.
        if (domainError === 'AlreadyCompleted' && this.state.storyLog.some(row => row.entryId === request.entryId
          && row.rootStoryId === request.binding.rootStoryId)) {
          if (!this.opts.mutations.takeStoryEffectStart(request)) throw new Error('StoryEffectRequestChanged');
          return ready({ kind: 'completed' as const, requestId: request.requestId });
        }
        if (domainError === 'WrongStoryType' || domainError === 'PlaybackFailed' || domainError === 'AlreadyCompleted') {
          if (!this.opts.mutations.takeStoryEffectStart(request)) throw new Error('StoryEffectRequestChanged');
          return ready({ kind: 'terminal' as const, requestId: request.requestId });
        }
        return rejected('denied', domainError ?? 'StoryEffectNotReady');
      }
      const { session } = prepared;
      const start = session.documents.get(session.source.rootStoryId)!.startContext;
      if (session.source.owner !== request.owner || this.sessionFor(request.owner)) return rejected('conflict', 'StoryEffectOwnerChanged');
      if (entry.travelToStartContext && start.type === 'area' && this.state.currentAreaId !== start.areaId) {
        const move = this.opts.prepareStartArea(context, start.areaId);
        if ('status' in move) return move;
      }
      if (!this.opts.mutations.takeStoryEffectStart(request)) throw new Error('StoryEffectRequestChanged');
      Object.assign(session.source, { historyId: request.requestId });
      // The necessary start rules share this working state. UI sees the fact only after
      // the request's sole execution slot replaces it, and no playback begins inside preparation.
      this.stageStorySlot(context, session, undefined);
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
      this.stageOutcome(request, 'terminal', domainError ?? 'StoryEffectRejected');
      return { kind: 'handled', result: { success: false, storyId: request.entryId, error: domainError ?? 'PlaybackFailed' } };
    }
    if (outcome.result.kind === 'completed') {
      this.stageOutcome(request, 'completed');
      const completed = this.state.storyLog.find(row => row.entryId === request.entryId && row.rootStoryId === request.binding.rootStoryId)!;
      return { kind: 'handled', result: { success: true, finished: true, storyId: request.entryId, completed } };
    }

    const { session, initialFlags } = installed!;
    this.stageOutcome(request, 'accepted', outcome.notificationWarnings[0]?.message);
    // execute() has installed both halves and released the write preparation. This call is
    // synchronous and the session's own transaction prevents a half-initialized checkpoint.
    try { this.transact(() => this.initializeSession(session, initialFlags, false)); }
    catch (error) {
      if (this.isCurrent(session)) this.failInstalledSession(session, error instanceof Error ? error.message : String(error));
    }
    const view = this.getCurrentStoryView(request.owner);
    const completed = this.state.storyLog.find(row => row.completionId[0] === request.worldProgressId &&
      row.completionId[1] === request.requestId && row.entryId === request.entryId);
    const result: StoryStartResult = completed ? { success: true, finished: true, storyId: request.entryId, completed }
      : view && !session.finishing?.error ? { success: true, finished: false, story: view }
      : { success: false, storyId: request.entryId, error: 'PlaybackFailed', detail: session.finishing?.error ?? 'StoryEffectAcceptedWithoutView' };
    if (completed) this.stageOutcome(request, 'completed');
    else if (!result.success) this.stageOutcome(request, 'accepted', result.detail);
    this.requestResults.set(request.requestId, result);
    while (this.requestResults.size > STORY_START_DIAGNOSTIC_LIMIT) this.requestResults.delete(this.requestResults.keys().next().value!);
    return { kind: 'handled', result };
  }

  /** Required start rules and the sole session installation share the author's source context. */
  private stageStorySlot(context: CommandPreparation, session: StoryNodeSession, previous: StoryNodeSession | undefined): void {
    this.withSource(session.source, () => this.emitStoryTriggered(session));
    const owner = session.source.owner;
    context.stageOwner({
      preflight: () => this.sessionFor(owner) === previous,
      install: () => { this.sessions.set(ownerKey(owner), session); },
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
    this.replaySessions.set(replayId, prepared.session);
    this.completedReplays.delete(replayId);
    this.initializeSession(prepared.session, prepared.initialFlags);
    if (prepared.session.finishing?.error) {
      this.replaySessions.delete(replayId);
      this.coordinator.discardReplay(replayId);
      return { success: false, storyId, error: 'PlaybackFailed', detail: prepared.session.finishing.error };
    }
    const current = this.getReplayStoryView(replayId);
    if (current) return { success: true, finished: false, story: current, replayId };
    return { success: true, finished: true, storyId, completed: this.completedRecord(prepared.session, prepared.session.source.rootStoryId), replayId };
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
      : { success: true, finished: true, storyId: entry.storyId, completed: this.completedRecord(prepared.session, entry.storyId), replayId };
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
    if (session.source.replayId && !replayId) return { success: false, error: 'PresentationPending' };
    const current = session.player.getView();
    if (current.status === 'input' && this.isContinuationWait(session)) return this.acceptContinuation(session);
    const commandToken = token ?? ('token' in current ? current.token : undefined);
    if (!commandToken || current.status !== 'delivery' && current.status !== 'operation' && current.status !== 'result' && current.status !== 'input') return { success: false, error: 'NoActiveStory' };
    if (current.status === 'input' && current.node.interaction.kind !== 'choice' && !allowClickInput) {
      return { success: false, storyId: session.source.entryId, error: 'ClickRequired' };
    }

    session.denialMessage = undefined;
    let command;
    let selectedOptionIndex: number | undefined;
    if (current.status === 'delivery' || current.status === 'operation' || current.status === 'result') {
      if (choiceIndex !== undefined) return { success: false, storyId: session.source.entryId, error: 'InvalidChoice' };
      command = session.player.ackDelivery(commandToken, causalChainId);
    } else {
      let optionId: string | undefined;
      if (current.node.interaction.kind === 'choice') {
        if (choiceIndex === undefined) {
          if (current.availableOptionIds.length > 0) return { success: false, storyId: session.source.entryId, error: 'ChoiceRequired' };
        } else {
          const options = current.node.interaction.options;
          selectedOptionIndex = typeof choiceIndex === 'number'
            ? choiceIndex
            : options.findIndex(option => option.id === choiceIndex);
          if (!Number.isSafeInteger(selectedOptionIndex) || selectedOptionIndex! < 0 || selectedOptionIndex! >= options.length) {
            return { success: false, storyId: session.source.entryId, error: 'InvalidChoice' };
          }
          optionId = options[selectedOptionIndex!]!.id;
          if (!current.availableOptionIds.includes(optionId)) {
            return { success: false, storyId: session.source.entryId, error: 'ChoiceConditionNotMet' };
          }
        }
      } else if (choiceIndex !== undefined) {
        return { success: false, storyId: session.source.entryId, error: 'InvalidChoice' };
      }
      command = session.player.submit(commandToken, optionId, causalChainId);
      if (command.ok && selectedOptionIndex !== undefined) {
        if (current.node.interaction.kind === 'choice') {
          const performance = storyNodeDisplay(current.node);
          this.coordinator.append(this.outputOwner(session, normalizedOwner), `${session.source.historyId}:${current.sequence}:choice`, session.source.historyId!, {
            kind: 'narration', text: '', align: 'right',
            node:{storyId:current.storyId,nodeId:current.node.id},
            ...(performance ? { performance } : {}),
            choice: {
              options: current.node.interaction.options.filter(option => current.availableOptionIds.includes(option.id)).map(option => ({ id: option.id, text: option.text })),
              selectedOptionId: current.node.interaction.options[selectedOptionIndex]!.id,
            },
          }, session.replay ? replayId : undefined);
        }
        session.lastChoiceIndex = selectedOptionIndex;
        session.lastChoiceStoryId = current.storyId;
        const talkletOrdinal = this.precedingTalkletOrdinal(session, current.storyId, current.node.id);
        if (talkletOrdinal !== null && !session.replay) {
          this.opts.mutations.recordStoryRead(current.storyId, talkletOrdinal, selectedOptionIndex);
        }
      }
    }

    if (command.ok && causalChainId) Object.assign(session.source, { causalChainId, handoffCount: 0 });
    this.syncPresentation(session, command.view);
    return this.advanceResultFromCommand(session, session.source.owner, command);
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
        const previous = this.recent.get(ownerKey(target));
        const advance = this.continueStory(target, token);
        if (advance.success && advance.finished) return {
          type:'completed', storyId:advance.completed.entryId, finished:true, advance, absorbed:[],
        };
        return {type:'idle',started:false,error:previous?.token === token && !advance.success ? advance.error : 'StaleToken'};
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

  private resolveStartDocument(storyId: string, expectedType: 'active' | 'passive', initialFlags?: StoryRunFlags):
    { entry: StoryEntryDef; root: StoryDef } | { error: StoryStartResult } {
    const fail = (error: import('../../contracts/runtime/results').StoryError, detail?: string) =>
      ({ error: { success: false as const, storyId, error, ...(detail ? { detail } : {}) } });
    const suppliedFlags = initialFlags === undefined ? {} : initialFlags;
    if (!isStoryRunFlags(suppliedFlags)) return fail('PlaybackFailed', 'InvalidLocalFlags');
    const entry = this.opts.registry.storyEntries.get(storyId);
    if (!entry) return fail('NotFound');
    if (storyEntryType(entry) !== expectedType) return fail('WrongStoryType');
    const root = this.documents.get(entry.storyId);
    if (!root) return fail('NotFound');
    const validation = validateStoryNodeStructure(root);
    if (!validation.ok) return fail('PlaybackFailed', `InvalidDocument:${validation.issues[0]?.path}`);
    try {
      documentFingerprints(this.documents, root.id);
      validateStoryContinuations([...this.opts.registry.storyEntries.values()], [...this.documents.values()], new Set(this.opts.registry.areas.keys()));
    }
    catch (error) { return fail('PlaybackFailed', error instanceof Error ? error.message : String(error)); }
    return { entry, root };
  }

  private prepareEntry(storyId: string, expectedType: 'active' | 'passive', owner: string | null,
    options: StartOptions | undefined, replay: boolean, replayId?: string): { session: StoryNodeSession; initialFlags: StoryRunFlags } | { error: StoryStartResult } {
    const checked = this.resolveStartDocument(storyId, expectedType, options?.initialFlags);
    if ('error' in checked) return checked;
    const { entry, root } = checked;
    const contextOwner = replay || entry.travelToStartContext
      ? root.startContext.type === 'chara' ? root.startContext.characterId : null
      : normalizeOwner(owner);
    const fail = (error: import('../../contracts/runtime/results').StoryError, detail?: string) =>
      ({ error: { success: false as const, storyId, error, ...(detail ? { detail } : {}) } });
    if (!options?.skipConditions && (entry.availableInits.length > 0 && !entry.availableInits.includes(this.state.activeInit)
      || !this.opts.conditionSystem.evaluateGroup(entry.triggerCondition, this.state))) return fail('ConditionNotMet');
    if (!replay && !options?.force && !(storyEntryType(entry) === 'passive' && (entry.activation.kind === 'random' && entry.activation.repeatable)) && this.hasCompletedStory(root.id)) return fail('AlreadyCompleted');
    if (!replay && (this.activeSource?.parentHistoryId || this.allSessions().some(x => x.source.replayId && !x.replay))) return fail('AlreadyActive');
    if (!replay && [...this.opts.registry.storyEntries.values()].some(x => x.kizuna?.entryId === storyId)) return fail('AlreadyActive');
    const existing = replay ? undefined : this.sessionFor(contextOwner);
    if (existing && this.isContinuationWait(existing)) return fail('AlreadyActive');
    if (existing && existing.finishing?.phase !== 'failed' && (existing.finishing || storyEntryType(existing.entry) === 'passive' && existing.entry.blocksInteraction)) return fail('AlreadyActive');
    if (existing && existing.finishing?.phase !== 'failed' && !options?.replaceAny && !(storyEntryType(existing.entry) === 'passive' && (expectedType === 'active' || options?.force))) return fail('AlreadyActive');
    const cause = this.activeSource;
    const handoffCount = cause ? (cause.handoffCount ?? 0) + 1 : 0;
    if (handoffCount > 64) return fail('PlaybackFailed', 'StoryHandoffLimitExceeded');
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
  private failInstalledSession(session: StoryNodeSession, diagnostic: string): string {
    const owner = session.source.owner;
    if (this.isCurrent(session)) this.coordinator.end(owner, session.source.replayId);
    session.player.cancel();
    session.finishing = { phase:'failed', terminalStoryId:session.source.rootStoryId, settlementStoryId:session.source.rootStoryId, error:diagnostic };
    try { this.withSource(session.source, () => this.opts.eventBus.emit({ type: 'storyPlaybackChanged', owner, ...(session.source.replayId ? { replayId: session.source.replayId } : {}) })); }
    catch (notificationError) { session.finishing = { ...session.finishing, error: `${diagnostic};StoryFailureNotificationFailed:${notificationError instanceof Error ? notificationError.message : String(notificationError)}` }; }
    return session.finishing.error!;
  }

  private installSession(session: StoryNodeSession): string | undefined {
    if (session.source.replayId) {
      const existing = this.replaySessions.get(session.source.replayId);
      this.replaySessions.set(session.source.replayId, session);
      this.coordinator.end(session.source.owner, session.source.replayId);
      if (existing) {
        markSessionClosed(existing);
        existing.player.cancel();
        this.closePresentation(existing.source, 'replaced');
      }
      return undefined;
    }
    const owner = session.source.owner;
    const existing = this.sessionFor(owner);
    // Retire the old barrier before publishing a new slot, even if cleanup observers fail.
    this.coordinator.end(owner, session.source.replayId);
    this.sessions.set(ownerKey(owner), session);
    try {
      if (existing) this.endSession(existing, 'replaced');
    } catch (error) {
      const diagnostic = `StoryReplacementCleanupFailed:${error instanceof Error ? error.message : String(error)}`;
      return this.failInstalledSession(session, diagnostic);
    }
  }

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
        completed: this.completedRecord(prepared.session, terminal.completion.terminalStoryId), replayId };
      return { success: false, storyId, error: 'PlaybackFailed', detail: terminal.status === 'failed' ? terminal.error : 'RunReplaced' };
    }
    const view = this.getCurrentStoryView(prepared.session.source.owner);
    if (view) return { success: true, finished: false, story: view };
    const terminal = prepared.session.player.getView();
    if (terminal.status === 'completed') return { success: true, finished: true, storyId: terminal.completion.terminalStoryId,
      completed: this.completedRecord(prepared.session, terminal.completion.terminalStoryId) };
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
    if (session.finishing?.phase === 'committed') return this.completedResult(session);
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

  private completedRecord(session: StoryNodeSession, terminalStoryId: string): StoryEnding {
    const { source } = session;
    const settlementStoryId = session.entry.kizuna || session.continued || source.parentHistoryId ? source.rootStoryId : terminalStoryId;
    const facts = { entryId:source.entryId, rootStoryId:source.rootStoryId, terminalStoryId, settlementStoryId };
    return storyEntryType(session.entry) === 'active'
      ? { ...facts, type:'active', choiceIndex:session.lastChoiceStoryId === settlementStoryId ? session.lastChoiceIndex : -1 }
      : { ...facts, type:'passive' };
  }

  private completedFor(id: CompletionId): CompletedStory | undefined {
    return this.state.storyLog.find(row => row.completionId[0] === id[0] && row.completionId[1] === id[1]);
  }

  private completedResult(session: StoryNodeSession, outcome?: CommandOutcome<CompletedStory>): CompletedAdvance {
    const finish = session.finishing!;
    const saved = finish.completionId && this.completedFor(finish.completionId);
    const settlement = outcome ?? (saved ? Object.freeze({
      status:'committed', operationId:saved.operationId, result:detachReceipt(saved), replayed:true, notificationWarnings:[],
    } as const) : undefined);
    return {
      success:true, finished:true, storyId:finish.settlementStoryId,
      completed: this.completedRecord(session, finish.terminalStoryId),
      ...(settlement ? {settlement} : {}),
    };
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
      const result = this.completedResult(session);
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
    if (session.finishing?.phase === 'committed' || session.finishing?.phase === 'replay') return this.completedResult(session);
    if (session.finishing?.phase === 'failed' || session.finishing?.phase === 'indeterminate') {
      return { success:false, error:'PlaybackFailed', detail:session.finishing.error };
    }
    const summary = this.completedRecord(session, ending.terminalStoryId);
    const worldProgressId = this.state.worldProgressId;
    const historyId = session.source.historyId;
    if (session.replay) {
      session.finishing = { phase:'replay', terminalStoryId:summary.terminalStoryId, settlementStoryId:summary.settlementStoryId, localFlags:ending.localFlags };
      const result = this.completedResult(session);
      this.presentCompletion(session);
      return result;
    }
    if (!worldProgressId || !historyId) return { success:false, error:'PlaybackFailed', detail:'MissingStoryProgressIdentity' };
    const completionId: CompletionId = [worldProgressId, historyId];
    const ruleBinding = JSON.stringify([session.entry, documentFingerprints(session.documents, session.source.rootStoryId)]);
    const existing = this.completedFor(completionId);
    if (existing && (existing.entryId !== summary.entryId || existing.settlementStoryId !== summary.settlementStoryId
      || existing.terminalStoryId !== summary.terminalStoryId)) {
      return { success:false, error:'PlaybackFailed', detail:'CompletionIdentityConflict' };
    }
    if (existing) {
      session.finishing = { phase:'committed', ...summary, completionId, operationId:existing.operationId, localFlags:ending.localFlags,
        pendingPresentation:{steps:[],nextIndex:0} };
      return this.completedResult(session);
    }
    const terminal = {
      phase:'terminal' as const, terminalStoryId:summary.terminalStoryId, settlementStoryId:summary.settlementStoryId,
      completionId, localFlags:ending.localFlags, ruleBinding,
    };
    session.finishing = terminal;
    let steps: StoryPlaybackStep[] = [];
    const outcome = this.withSource(session.source, () => this.opts.commandCommit.execute<CompletedStory>('story.finish', ctx => {
      if (this.state.worldProgressId !== completionId[0] || this.completedFor(completionId) || !this.isCurrent(session)) {
        return rejected('conflict', 'StoryCompletionMoved');
      }
      const plan = planCompletionReward(session.entry, summary.settlementStoryId, this.state, this.rewardConditionSystem(session));
      const values = plan.items.map(({ origin, effect }) => {
        const readyEffect = ['setResource','addResource','setSpotLevel','addSpotLevel','addItem','addAffectionExp','addExtra'].includes(effect.op)
          ? this.opts.effectEngine.prepareNumericEffect(effect) : effect;
        return { origin, effect:readyEffect, kind:completionEffectKind(readyEffect, this.opts.registry) };
      });
      const awards: StoryAward[] = [];
      const receipts: StoryNodePresentationData['receipts'][number][] = [];
      const presentation: StoryNodePresentationData['presentation'][number][] = [];
      const order: StoryNodePresentationData['order'][number][] = [];
      for (const [ordinal,row] of values.entries()) {
        const { origin, effect } = row;
        if (row.kind === 'presentation') {
          order.push({kind:'presentation',index:presentation.length});
          presentation.push(effect);
          awards.push({ordinal,origin,op:effect.op,target:effect.target,result:{kind:'presentation',displayId:historyId + ':reward:' + ordinal}});
        } else if (row.kind === 'start') {
          const queued = this.prepareEffectStart(effect);
          if ('error' in queued) throw new Error(queued.error);
          awards.push({ordinal,origin,op:effect.op,target:effect.target,result:{kind:'requested',requestId:queued.requestId}});
        } else {
          const [executed] = this.opts.effectEngine.applyEffectsWithReceipts([effect]);
          if (!executed) throw new Error('MissingStoryRewardEffectReceipt');
          const receipt = { ...executed, effectIndex:ordinal };
          order.push({kind:'receipt',index:receipts.length});
          receipts.push(receipt);
          awards.push({ordinal,origin,op:effect.op,target:effect.target,result:{kind:'effect',receipt}});
        }
      }
      steps = this.resultSteps({ receipts, presentation, order });
      recordPassiveFacts(this.opts.mutations, this.opts.registry, this.state, session.entry, session.passiveOrigin);
      this.opts.mutations.commitStoryCompletion({
        ...summary, completionId, operationId:ctx.operationId, ruleBinding, wasFirst:plan.wasFirst,
        committedAtFrame:this.state.totalFrames, matchedConditions:plan.matched, awards, facts:[],
      }, this.captureDirectoryPath(session.entry.id, true), session.areaDelivery);
      const source = session.source;
      const handoffCount = (source.handoffCount ?? 0) + 1;
      if (source.owner !== null && !source.parentHistoryId && handoffCount <= 64) {
        const tail = selectTailPush(this.selection,source.owner,summary.settlementStoryId);
        if (tail) {
          const requestId = ctx.operationId + ':tail';
          const binding = this.currentStartBinding(tail);
          if (!binding || !this.stageEffectStart({
            requestId,entryId:tail.id,owner:this.effectStartOwner(tail, source.owner),worldProgressId,binding,
            causalChainId:source.causalChainId ?? historyId,handoffCount,
          })) throw new Error('StoryTailRequestConflict');
        }
      }
      return ready(this.opts.mutations.writeCompletionFacts(completionId, ctx.facts()));
    }));

    if (outcome.status === 'committed') {
      session.finishing = { ...terminal, phase:'committed', operationId:outcome.operationId, pendingPresentation:{steps,nextIndex:0} };
      const result = this.completedResult(session, outcome);
      this.completions.set(ownerKey(session.source.owner),result);
      this.presentCompletion(session);
      return result;
    }
    const error = outcome.status === 'rejected' ? outcome.diagnostic?.message ?? outcome.reason : outcome.reason;
    session.finishing = { ...terminal, phase:outcome.status === 'indeterminate' ? 'indeterminate' : 'terminal', error };
    const refresh = { type:'storyPlaybackChanged' as const, owner:session.source.owner, ...(session.source.replayId ? { replayId:session.source.replayId } : {}) };
    if (!this.opts.eventBus.dispatching && !this.opts.eventBus.preparing) this.opts.eventBus.publishObservation(refresh);
    return this.completedResult(session, outcome);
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
    if (!markSessionClosed(session)) return;
    this.coordinator.end(session.source.owner, session.source.replayId);
    if (session.source.replayId) {
      this.replaySessions.delete(session.source.replayId);
      this.completedReplays.set(session.source.replayId, session.source.owner);
    } else this.sessions.delete(ownerKey(session.source.owner));
    if (!session.source.parentHistoryId && !session.replay) this.sessions.delete(ownerKey(session.source.owner));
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

  private endSession(session: StoryNodeSession, reason: StoryNodeRunEndReason): void {
    if (!markSessionClosed(session)) return;
    if (session.source.parentHistoryId) {
      const parent = this.allSessions().find(x => x.source.historyId === session.source.parentHistoryId);
      if (parent && parent.continuation?.childHistoryId === session.source.historyId) parent.continuation = undefined;
    } else {
      for (const child of this.allSessions().filter(x => x.source.parentHistoryId === session.source.historyId)) this.endSession(child, 'cancelled');
    }
    if (this.isCurrent(session)) this.coordinator.end(session.source.owner, session.source.replayId);
    if (this.isCurrent(session)) {
      if (session.source.replayId) this.replaySessions.delete(session.source.replayId);
      else this.sessions.delete(ownerKey(session.source.owner));
      if (!session.replay && !session.source.parentHistoryId) this.sessions.delete(ownerKey(session.source.owner));
    }
    session.player.cancel();
    this.closePresentation(session.source, reason);
    if (!session.replay) this.scheduleCommittedStarts();
  }

  /** Reward predicates still see this completed run's chain after its live cursor is removed. */
  private rewardConditionSystem(session: StoryNodeSession): ConditionSystem {
    const base = this.opts.conditionSystem;
    const scoped = new ConditionSystem();
    scoped.setTagIndex(tag => base.tagIndex(tag));
    scoped.setStatReader(dsl => base.statReader(dsl));
    scoped.setStoryRunChecker(id => base.storyRunChecker(id));
    scoped.setStoryChainChecker(id => session.visitedStoryIds.has(id));
    scoped.setExtraReader(path => base.extraReader(path));
    scoped.setTagCountReader(key => base.tagCountReader(key));
    scoped.setAffectionLevelReader((id, state) => base.affectionLevelReader(id, state));
    return scoped;
  }

  private isCurrent(session: StoryNodeSession): boolean {
    return session.source.replayId
      ? this.replaySessions.get(session.source.replayId) === session
      : this.sessions.get(ownerKey(session.source.owner)) === session;
  }

  private sessionForSource(source: StoryNodeSource): StoryNodeSession | undefined {
    return source.replayId ? this.replaySessions.get(source.replayId) : this.sessionFor(source.owner);
  }

  private sessionForChannel(owner: string | null, replayId?: string): StoryNodeSession | undefined {
    return replayId ? this.replaySessions.get(replayId) : this.sessionFor(owner);
  }

  private sessionFor(owner?: string | null): StoryNodeSession | undefined {
    return this.sessions.get(ownerKey(normalizeOwner(owner)));
  }

  private sessionsForInteractionGate(owner?: string | null): StoryNodeSession[] {
    if (owner == null) return this.allSessions().filter(session => !session.replay && !session.finishing?.error);
    const result = new Set<StoryNodeSession>(this.allSessions().filter(x => !x.replay && x.source.replayId && !x.finishing?.error));
    const global = this.sessionFor(null);
    const owned = this.sessionFor(owner);
    if (global && !global.finishing?.error) result.add(global);
    if (owned && !owned.finishing?.error) result.add(owned);
    return [...result];
  }

  private snapshot(session: StoryNodeSession): StoryCursorSnapshot {
    const presentation = this.opts.presentation?.save(session.source);
    const queue = this.coordinator.saveQueue(session.source.owner, session.source.replayId);
    return {
      playback: session.player.save(), isReplay: session.replay, continuation: session.continuation, called: session.called, continued: session.continued, scene: session.scene,
      lastChoiceIndex: session.lastChoiceIndex, lastChoiceStoryId: session.lastChoiceStoryId, flags: [...session.flags],
      output: this.coordinator.saveOutputs(session.source.owner),
      ...(session.source.replayId ? { channelOutput: this.coordinator.saveOutputs(session.source.owner, session.source.replayId) } : {}),
      documents: documentFingerprints(session.documents, session.source.rootStoryId),
      ...(queue ? { queue } : {}),
      ...(session.passiveOrigin ? { passiveOrigin: session.passiveOrigin } : {}),
      ...(session.areaDelivery ? { areaDelivery: session.areaDelivery } : {}),
      ...(session.finishing ? { finishing: { ...session.finishing, source: session.source } } : {}),
      ...(presentation === undefined ? {} : { presentation }),
    };
  }

  private emptySnapshot(owner: string | null = null): StoryCursorSnapshot {
    return { playback: { format: 'story-nodes-v2', run: null }, isReplay: false,
      lastChoiceIndex: -1, lastChoiceStoryId: null, flags: [], output: this.coordinator.saveOutputs(owner) };
  }

  private restoreSession(snapshot: StoryCursorSnapshot, expectedOwner: string | null): StoryNodeSession | null {
    this.coordinator.restoreOutputs(expectedOwner, snapshot.output);
    const run = snapshot.playback.run;
    const source = snapshot.finishing?.source ?? run?.source;
    if (!source) return null;
    const entry = this.opts.registry.storyEntries.get(source.entryId)!;
    const restoredSource: StoryNodeSource = { ...source, runId: newRunId(), historyId: source.historyId ?? source.runId };
    let session!: StoryNodeSession;
    session = createStoryNodeSession({ source: restoredSource, entry: structuredClone(entry), replay: snapshot.isReplay,
      documents: this.documents, conditionSystem: this.opts.conditionSystem, getState: this.opts.getState,
      actionHost: this.actionHost, random: this.opts.random, preflightTransfer: transfer => this.preflightTransfer(session, transfer) });
    if (run) session.player.restore({ ...snapshot.playback, run: { ...run, source: restoredSource } });
    session.continuation = snapshot.continuation && structuredClone(snapshot.continuation);
    session.called = snapshot.called;
    session.continued = snapshot.continued;
    session.passiveOrigin = snapshot.passiveOrigin;
    session.areaDelivery = snapshot.areaDelivery;
    session.scene = snapshot.scene && structuredClone(snapshot.scene);
    if (restoredSource.replayId) {
      this.replaySessions.set(restoredSource.replayId, session);
      this.coordinator.restoreOutputs(expectedOwner, snapshot.channelOutput ?? snapshot.output, restoredSource.replayId);
    }
    session.lastChoiceIndex = snapshot.lastChoiceIndex;
    session.lastChoiceStoryId = snapshot.lastChoiceStoryId;
    for (const flag of snapshot.flags) session.flags.add(flag);
    for (const visited of run?.visited ?? []) session.visitedStoryIds.add(visited);
    if (snapshot.finishing) session.finishing = structuredClone(snapshot.finishing);
    if (snapshot.presentation !== undefined) this.opts.presentation?.restore?.(restoredSource, snapshot.presentation);
    if (snapshot.queue) {
      const view = session.player.getView();
      const automatic = snapshot.queue.automatic;
      this.coordinator.restoreQueue(restoredSource, 'token' in view ? view.token : `${restoredSource.historyId}:finishing`, snapshot.queue, automatic);
    } else if (session.finishing?.phase === 'committed' && session.finishing.pendingPresentation && !session.finishing.pendingPresentation.issue) {
      const pending = session.finishing.pendingPresentation;
      const key = restoredSource.historyId + ':finishing';
      this.coordinator.restoreQueue(restoredSource, key, {
        key, steps:pending.steps, index:pending.nextIndex, ready:false, remainingMs:0, suppressed:false, delivered:false, automatic:true,
      }, true);
    }
    return session;
  }

  private validateCursorSnapshot(
    snapshot: StoryCursorSnapshot, expectedOwner: string | null,
    progress: Pick<PlayerState,'worldProgressId'|'storyLog'|'gachaSeed'> = this.state,
  ): void {
    if (!isStoryCursorSnapshot(snapshot)) throw new Error('InvalidStoryCursorSnapshot');
    if (!Number.isSafeInteger(snapshot.lastChoiceIndex) || snapshot.lastChoiceIndex < -1 || new Set(snapshot.flags).size !== snapshot.flags.length) throw new Error('InvalidStoryCursorMetadata');
    const run = snapshot.playback.run;
    const source = snapshot.finishing?.source ?? run?.source;
    validateStoryPresentationSnapshot(snapshot, this.documents, source?.rootStoryId);
    if (snapshot.continued !== undefined && typeof snapshot.continued !== 'boolean') throw new Error('InvalidStoryContinuation');
    if (snapshot.finishing?.localFlags !== undefined && !isStoryRunFlags(snapshot.finishing.localFlags)) throw new Error('InvalidStoryResultFlags');
    if (snapshot.scene && (snapshot.scene.type === 'area' ? !this.opts.registry.areas.has(snapshot.scene.areaId) : snapshot.scene.type !== 'chara' || !this.opts.registry.characterVariants.has(snapshot.scene.characterId))) throw new Error('InvalidStoryScene');
    if (snapshot.channelOutput) validateStoryPresentationSnapshot({ ...snapshot, output: snapshot.channelOutput }, this.documents, source?.rootStoryId);
    // Old formal channels have no per-space provenance; reject rather than silently lose or misfile their history.
    if (source?.isReplay === false && snapshot.channelOutput?.entries.length) throw new Error('StoryOutputFormatChanged');
    if (!source) {
      if (snapshot.isReplay || snapshot.lastChoiceIndex !== -1 || snapshot.lastChoiceStoryId !== null || snapshot.flags.length || snapshot.presentation) throw new Error('InvalidEmptyStoryCursor');
      return;
    }
    if (snapshot.finishing?.phase === 'committed') {
      const id = snapshot.finishing.completionId;
      const saved = id && progress.storyLog.find(row => row.completionId[0] === id[0] && row.completionId[1] === id[1]);
      if (!id || id[0] !== progress.worldProgressId || !saved || saved.entryId !== source.entryId
        || saved.rootStoryId !== source.rootStoryId || saved.settlementStoryId !== snapshot.finishing.settlementStoryId
        || saved.terminalStoryId !== snapshot.finishing.terminalStoryId || saved.operationId !== snapshot.finishing.operationId) {
        throw new Error('StoryCompletionReceiptMissing');
      }
    }
    if (source.owner !== expectedOwner || typeof source.runId !== 'string' || !source.runId.trim() || !source.historyId
      || typeof source.causalChainId !== 'string' || !source.causalChainId.trim()
      || !Number.isSafeInteger(source.handoffCount) || source.handoffCount! < 0 || source.handoffCount! > 64) throw new Error('InvalidStoryCursorSource');
    const entry = this.opts.registry.storyEntries.get(source.entryId);
    if (!entry || entry.storyId !== source.rootStoryId) throw new Error('StoryCursorSourceNotFound');
    const session = createStoryNodeSession({ source, entry, replay: snapshot.isReplay, documents: this.documents,
      conditionSystem: this.opts.conditionSystem, getState: this.opts.getState, actionHost: this.actionHost, random: this.opts.random, checkpointEntropy: progress });
    if (run) {
      session.player.restore(snapshot.playback);
      this.validateLastChoiceMetadata(snapshot, run.visited);
    }
    if (snapshot.presentation !== undefined) this.opts.presentation?.validateSnapshot?.(source, snapshot.presentation);
  }

  private validateLastChoiceMetadata(snapshot: StoryCursorSnapshot, visited: readonly string[]): void {
    const storyId = snapshot.lastChoiceStoryId;
    const hasChoice = snapshot.lastChoiceIndex >= 0;
    if (hasChoice !== (storyId !== null)) throw new Error('InvalidStoryCursorMetadata');
    if (!hasChoice) return;
    if (!storyId || !visited.includes(storyId)) throw new Error('InvalidStoryCursorMetadata');
    const document = this.opts.registry.stories.get(storyId);
    if (!document || !document.nodes.some(node => node.type === 'click'
      && node.interaction.kind === 'choice'
      && snapshot.lastChoiceIndex < node.interaction.options.length)) {
      throw new Error('InvalidStoryCursorMetadata');
    }
  }

  private ownerFromCursorKey(key: string): string {
    if (!key.startsWith('variant:') || key.length <= 'variant:'.length) throw new Error('InvalidStoryCursorOwnerKey');
    return key.slice('variant:'.length);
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
