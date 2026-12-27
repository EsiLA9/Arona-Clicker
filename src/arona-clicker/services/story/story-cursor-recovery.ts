import type { PlayerState } from '../../types/state';
import type { StoryTransfer } from '../../../data-services/contracts/story-node-actions';
import type { Registry } from '../../../data-services/registry/registry';
import type { StoryCursorCollection, StoryCursorSnapshot } from '../../../engine/contracts/story-cursor';
import { isStoryRunFlags } from '../../../data-services/validation/story-run-flags';
import { ChangedStoryDocument, documentFingerprints, validateStoryDeferredStarts, validateStoryPresentationSnapshot } from './story-playback-snapshot';
import { createStoryNodeSession, type CreateStoryNodeSessionOptions, type StoryNodeSession } from './story-node-session';
import type { StoryNodeSource } from '../../contracts/runtime/story-node-playback';
import type { StoryPlaybackCoordinator } from './story-playback-coordinator';
import type { StoryNodePresentationPort } from './story-node-presentation-host';

export const childWaitKey = (run: NonNullable<import('../../../engine/contracts/story-node-snapshot').StoryNodeSnapshot['run']>,
  entryId: string, areaId: string | undefined, flags: readonly string[]) =>
  JSON.stringify([run.source.historyId, run.source.entryId, run.storyId, run.nodeId, run.waitSequence, entryId, areaId ?? null, flags]);

export const childReturnId = (waitKey: string, childHistoryId: string, operationId: string) =>
  JSON.stringify([waitKey, childHistoryId, operationId]);

export function ownerFromCursorKey(key: string): string {
    if (!key.startsWith('variant:') || key.length <= 'variant:'.length) throw new Error('InvalidStoryCursorOwnerKey');
    return key.slice('variant:'.length);
  }

/** Determines whether a source owner has a valid checkpoint shape before replay restore. */
export function isStoryCursorSnapshot(value: unknown): value is StoryCursorSnapshot {
  if (!value || typeof value !== 'object') return false;
  const snapshot = value as Partial<StoryCursorSnapshot>;
  return !!snapshot.playback && snapshot.playback.format === 'story-nodes-v2' && !!snapshot.output
    && typeof snapshot.isReplay === 'boolean'
    && Number.isSafeInteger(snapshot.lastChoiceIndex)
    && (snapshot.lastChoiceStoryId === null
      || typeof snapshot.lastChoiceStoryId === 'string' && snapshot.lastChoiceStoryId.trim().length > 0)
    && Array.isArray(snapshot.flags) && snapshot.flags.every(flag => typeof flag === 'string');
}

export interface PreparedStoryCursor {
  readonly snapshot:StoryCursorSnapshot;
  readonly owner:string|null;
  readonly session:StoryNodeSession|null;
}

interface RecoveryPorts extends Pick<CreateStoryNodeSessionOptions,'conditionSystem'|'getState'|'actionHost'|'random'> {
  readonly registry:Registry;
  readonly coordinator:Pick<StoryPlaybackCoordinator,'saveQueue'|'saveOutputs'|'restoreOutputs'|'restoreQueue'>;
  readonly presentation?:Pick<StoryNodePresentationPort,'save'|'validateSnapshot'|'restore'>;
  readonly newRunId:()=>string;
  readonly preflightTransfer:(session:StoryNodeSession,transfer:StoryTransfer)=>string|undefined;
}

/** No authority map: this codec validates, builds detached sessions, and rebinds presentation. */
export class StoryCursorRecovery {
  constructor(private readonly opts:RecoveryPorts){}
  /** Purely validates every owner checkpoint before callers replace PlayerState or live cursors. */
  validateCursors(collection: StoryCursorCollection | undefined, progress: Pick<PlayerState,'worldProgressId'|'storyLog'|'gachaSeed'>): void {
    if (collection === undefined) return;
    if (!collection || collection.format !== 'story-playback-v3' || !Array.isArray(collection.pendingStarts) || collection.pendingStarts.length > 64 || typeof collection !== 'object'
      || !collection.global || !collection.chats || typeof collection.chats !== 'object'
      || Array.isArray(collection.chats)) throw new Error('InvalidStoryCursorCollection');
    this.validateCursorSnapshot(collection.global, null, progress);
    for (const [key, snapshot] of Object.entries(collection.chats)) {
      const owner = ownerFromCursorKey(key);
      this.validateCursorSnapshot(snapshot, owner, progress);
    }
    if (collection.child) {
      const source = collection.child.finishing?.source ?? collection.child.playback.run?.source;
      if (!source?.parentHistoryId || !source.replayId || source.isReplay !== false || collection.child.isReplay || collection.child.continuation || collection.child.called || collection.child.continued) throw new Error('InvalidStoryChild');
      this.validateCursorSnapshot(collection.child, source.owner, progress);
      const parent = [collection.global, ...Object.values(collection.chats)].find(x => x.playback.run?.source.historyId === source.parentHistoryId);
      const parentRun = parent?.playback.run;
      const parentNode = parentRun && this.opts.registry.stories.get(parentRun.storyId)?.nodes.find(node => node.id === parentRun.nodeId);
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
        const node = run && this.opts.registry.stories.get(run.storyId)?.nodes.find(x => x.id === run.nodeId);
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

  snapshot(session: StoryNodeSession): StoryCursorSnapshot {
    const presentation = this.opts.presentation?.save(session.source);
    const queue = this.opts.coordinator.saveQueue(session.source.owner, session.source.replayId);
    return {
      playback: session.player.save(), isReplay: session.replay, continuation: session.continuation, called: session.called, continued: session.continued, scene: session.scene,
      lastChoiceIndex: session.lastChoiceIndex, lastChoiceStoryId: session.lastChoiceStoryId, flags: [...session.flags],
      ...(session.pendingReads.length ? {pendingReads: structuredClone(session.pendingReads)} : {}),
      output: this.opts.coordinator.saveOutputs(session.source.owner),
      ...(session.source.replayId ? { channelOutput: this.opts.coordinator.saveOutputs(session.source.owner, session.source.replayId) } : {}),
      documents: documentFingerprints(session.documents, session.source.rootStoryId),
      ...(queue ? { queue } : {}),
      ...(session.passiveOrigin ? { passiveOrigin: session.passiveOrigin } : {}),
      ...(session.areaDelivery ? { areaDelivery: session.areaDelivery } : {}),
      ...(session.finishing ? { finishing: { ...session.finishing, source: session.source } } : {}),
      ...(presentation === undefined ? {} : { presentation }),
    };
  }

  emptySnapshot(owner: string | null = null): StoryCursorSnapshot {
    return { playback: { format: 'story-nodes-v2', run: null }, isReplay: false,
      lastChoiceIndex: -1, lastChoiceStoryId: null, flags: [], output: this.opts.coordinator.saveOutputs(owner) };
  }

  prepareSession(input: StoryCursorSnapshot, expectedOwner: string | null): PreparedStoryCursor {
    const snapshot=structuredClone(input);
    const run = snapshot.playback.run;
    const source = snapshot.finishing?.source ?? run?.source;
    if (!source) return {snapshot,owner:expectedOwner,session:null};
    const entry = this.opts.registry.storyEntries.get(source.entryId)!;
    const restoredSource: StoryNodeSource = { ...source, runId: this.opts.newRunId(), historyId: source.historyId ?? source.runId };
    let session!: StoryNodeSession;
    session = createStoryNodeSession({ source: restoredSource, entry: structuredClone(entry), replay: snapshot.isReplay,
      documents: this.opts.registry.stories, conditionSystem: this.opts.conditionSystem, getState: this.opts.getState,
      actionHost: this.opts.actionHost, random: this.opts.random, preflightTransfer: transfer => this.opts.preflightTransfer(session, transfer) });
    if (run) session.player.restore({ ...snapshot.playback, run: { ...run, source: restoredSource } });
    session.continuation = snapshot.continuation && structuredClone(snapshot.continuation);
    session.called = snapshot.called;
    session.continued = snapshot.continued;
    session.passiveOrigin = snapshot.passiveOrigin;
    session.areaDelivery = snapshot.areaDelivery;
    session.scene = snapshot.scene && structuredClone(snapshot.scene);
    for (const read of snapshot.pendingReads ?? []) session.pendingReads.push({...read});
    session.lastChoiceIndex = snapshot.lastChoiceIndex;
    session.lastChoiceStoryId = snapshot.lastChoiceStoryId;
    for (const flag of snapshot.flags) session.flags.add(flag);
    if (snapshot.finishing) session.finishing = structuredClone(snapshot.finishing);
    return { snapshot, owner: expectedOwner, session };
  }

  /** Only after the entire checkpoint is detached and prepared may existing channels be replaced. */
  publishPrepared(prepared:PreparedStoryCursor, publishChannel:(id:string,session:StoryNodeSession)=>void):StoryNodeSession|null {
    const {snapshot,owner:expectedOwner,session}=prepared;
    this.opts.coordinator.restoreOutputs(expectedOwner,snapshot.output);
    if(!session)return null;
    const restoredSource=session.source;
    if (restoredSource.replayId) {
      publishChannel(restoredSource.replayId, session);
      this.opts.coordinator.restoreOutputs(expectedOwner, snapshot.channelOutput ?? snapshot.output, restoredSource.replayId);
    }
    if (snapshot.presentation !== undefined) this.opts.presentation?.restore?.(restoredSource, snapshot.presentation);
    if (snapshot.queue) {
      const view = session.player.getView();
      const automatic = snapshot.queue.automatic;
      this.opts.coordinator.restoreQueue(restoredSource, 'token' in view ? view.token : `${restoredSource.historyId}:finishing`, snapshot.queue, automatic);
    } else if (session.finishing?.phase === 'committed' && session.finishing.pendingPresentation && !session.finishing.pendingPresentation.issue) {
      const pending = session.finishing.pendingPresentation;
      const key = restoredSource.historyId + ':finishing';
      this.opts.coordinator.restoreQueue(restoredSource, key, {
        key, steps:pending.steps, index:pending.nextIndex, ready:false, remainingMs:0, suppressed:false, delivered:false, automatic:true,
      }, true);
    }
    return session;
  }

  validateCursorSnapshot(
    snapshot: StoryCursorSnapshot, expectedOwner: string | null,
    progress: Pick<PlayerState,'worldProgressId'|'storyLog'|'gachaSeed'>,
  ): void {
    if (!isStoryCursorSnapshot(snapshot)) throw new Error('InvalidStoryCursorSnapshot');
    if (!Number.isSafeInteger(snapshot.lastChoiceIndex) || snapshot.lastChoiceIndex < -1 || new Set(snapshot.flags).size !== snapshot.flags.length) throw new Error('InvalidStoryCursorMetadata');
    const run = snapshot.playback.run;
    const source = snapshot.finishing?.source ?? run?.source;
    validateStoryPresentationSnapshot(snapshot, this.opts.registry.stories, source?.rootStoryId);
    if (snapshot.pendingReads !== undefined) {
      if (!source || snapshot.isReplay || !Array.isArray(snapshot.pendingReads)) throw new Error('InvalidPendingStoryReads');
      const bounds = new Map<string, {count:number; choices:number[]}>();
      for (const read of snapshot.pendingReads) {
        if (!read || !Object.prototype.hasOwnProperty.call(snapshot.documents ?? {}, read.storyId) || typeof read.storyId !== 'string')
          throw new Error('InvalidPendingStoryReads');
        let limit = bounds.get(read.storyId);
        if (!limit) {
          limit = {count:0, choices:[]};
          for (const node of this.opts.registry.stories.get(read.storyId)!.nodes) {
            if (node.type === 'talklet') limit.count++;
            if (node.type === 'click' && node.interaction.kind === 'choice') {
              const index = limit.count - 1;
              limit.choices[index] = Math.max(limit.choices[index] ?? 0, node.interaction.options.length);
            }
          }
          bounds.set(read.storyId,limit);
        }
        if (!Number.isSafeInteger(read.ordinal) || read.ordinal < 0 || read.ordinal >= limit.count ||
          read.choice !== undefined && (!Number.isSafeInteger(read.choice) || read.choice < 0 ||
          read.choice >= (limit.choices[read.ordinal] ?? 0))) throw new Error('InvalidPendingStoryReads');
      }
    }
    if (snapshot.continued !== undefined && typeof snapshot.continued !== 'boolean') throw new Error('InvalidStoryContinuation');
    if (snapshot.finishing?.localFlags !== undefined && !isStoryRunFlags(snapshot.finishing.localFlags)) throw new Error('InvalidStoryResultFlags');
    if (snapshot.scene && (snapshot.scene.type === 'area' ? !this.opts.registry.areas.has(snapshot.scene.areaId) : snapshot.scene.type !== 'chara' || !this.opts.registry.characterVariants.has(snapshot.scene.characterId))) throw new Error('InvalidStoryScene');
    if (snapshot.channelOutput) validateStoryPresentationSnapshot({ ...snapshot, output: snapshot.channelOutput }, this.opts.registry.stories, source?.rootStoryId);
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
    if (!entry || entry.storyId !== source.rootStoryId) throw new ChangedStoryDocument('StoryCursorSourceNotFound');
    const session = createStoryNodeSession({ source, entry, replay: snapshot.isReplay, documents: this.opts.registry.stories,
      conditionSystem: this.opts.conditionSystem, getState: this.opts.getState, actionHost: this.opts.actionHost, random: this.opts.random, checkpointEntropy: progress });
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

}
