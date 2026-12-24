import { markSessionClosed, type StoryNodeRunEndReason, type StoryNodeSession } from './story-node-session';
import type { StoryNodeSource } from '../../contracts/runtime/story-node-playback';

interface LifecyclePorts {
  endBarrier(owner: string | null, replayId?: string): void;
  closePresentation(source: StoryNodeSource, reason: StoryNodeRunEndReason): void;
  notifyFailed(source: StoryNodeSource): void;
  wakeCommittedStarts(): void;
  assertWriteAuthorized(): void;
  finishPresentation(session: StoryNodeSession): void;
  discardReplay(replayId: string): void;
  activatePresentation(channel: string | null): void;
  resumeContinuation(session: StoryNodeSession): void;
}

/** Single owner of live formal slots, isolated channels and completed replay identities. */
export class StorySessionLifecycle {
  private readonly formalSlots = new Map<string, StoryNodeSession>();
  private readonly isolatedSlots = new Map<string, StoryNodeSession>();
  private readonly completedSlots = new Map<string, string | null>();

  get sessions(): ReadonlyMap<string, StoryNodeSession> { return this.formalSlots; }
  get replaySessions(): ReadonlyMap<string, StoryNodeSession> { return this.isolatedSlots; }
  get completedReplays(): ReadonlyMap<string, string | null> { return this.completedSlots; }

  constructor(private readonly keyOf: (owner: string | null) => string, private readonly ports: LifecyclePorts) {}

  allSessions(): StoryNodeSession[] { return [...new Set([...this.formalSlots.values(), ...this.isolatedSlots.values()])]; }
  failInstalledSession(session: StoryNodeSession, diagnostic: string): string {
    if (this.isCurrent(session)) this.ports.endBarrier(session.source.owner, session.source.replayId);
    session.player.cancel();
    session.finishing = { phase:'failed', terminalStoryId:session.source.rootStoryId, settlementStoryId:session.source.rootStoryId, error:diagnostic };
    try { this.ports.notifyFailed(session.source); }
    catch (notificationError) { session.finishing = { ...session.finishing, error: `${diagnostic};StoryFailureNotificationFailed:${notificationError instanceof Error ? notificationError.message : String(notificationError)}` }; }
    return session.finishing.error!;
  }

  installSession(session: StoryNodeSession): string | undefined {
    if (session.source.replayId) {
      const existing = this.isolatedSlots.get(session.source.replayId);
      this.isolatedSlots.set(session.source.replayId, session);
      this.ports.endBarrier(session.source.owner, session.source.replayId);
      if (existing) {
        markSessionClosed(existing);
        existing.player.cancel();
        this.ports.closePresentation(existing.source, 'replaced');
      }
      return undefined;
    }
    const owner = session.source.owner;
    const existing = this.sessionFor(owner);
    // Retire the old barrier before publishing a new slot, even if cleanup observers fail.
    this.ports.endBarrier(owner, session.source.replayId);
    this.formalSlots.set(this.keyOf(owner), session);
    try {
      if (existing) this.endSession(existing, 'replaced');
    } catch (error) {
      const diagnostic = `StoryReplacementCleanupFailed:${error instanceof Error ? error.message : String(error)}`;
      return this.failInstalledSession(session, diagnostic);
    }
  }

  endSession(session: StoryNodeSession, reason: StoryNodeRunEndReason): void {
    if (!markSessionClosed(session)) return;
    if (session.source.parentHistoryId) {
      const parent = this.allSessions().find(x => x.source.historyId === session.source.parentHistoryId);
      if (parent && parent.continuation?.childHistoryId === session.source.historyId) parent.continuation = undefined;
    } else {
      for (const child of this.allSessions().filter(x => x.source.parentHistoryId === session.source.historyId)) this.endSession(child, 'cancelled');
    }
    if (this.isCurrent(session)) this.ports.endBarrier(session.source.owner, session.source.replayId);
    if (this.isCurrent(session)) {
      if (session.source.replayId) this.isolatedSlots.delete(session.source.replayId);
      else this.formalSlots.delete(this.keyOf(session.source.owner));
      if (!session.replay && !session.source.parentHistoryId) this.formalSlots.delete(this.keyOf(session.source.owner));
    }
    session.player.cancel();
    this.ports.closePresentation(session.source, reason);
    if (!session.replay) this.ports.wakeCommittedStarts();
  }

  isCurrent(session: StoryNodeSession): boolean {
    return session.source.replayId
      ? this.isolatedSlots.get(session.source.replayId) === session
      : this.formalSlots.get(this.keyOf(session.source.owner)) === session;
  }

  sessionForSource(source: StoryNodeSource): StoryNodeSession | undefined {
    return source.replayId ? this.isolatedSlots.get(source.replayId) : this.sessionFor(source.owner);
  }

  sessionForChannel(owner: string | null, replayId?: string): StoryNodeSession | undefined {
    return replayId ? this.isolatedSlots.get(replayId) : this.sessionFor(owner);
  }

  sessionFor(owner?: string | null): StoryNodeSession | undefined {
    return this.formalSlots.get(this.keyOf(owner ?? null));
  }

  cancelReplayStory(replayId: string): void {
    this.ports.assertWriteAuthorized();
    const session = this.isolatedSlots.get(replayId);
    if (session?.finishing?.phase === 'committed' && !session.replay) this.ports.finishPresentation(session);
    else if (session) this.endSession(session, 'cancelled');
    this.isolatedSlots.delete(replayId);
    this.completedSlots.delete(replayId);
    this.ports.discardReplay(replayId);
  }

  activateOwner(owner?: string | null, replayId?: string): void {
    this.ports.assertWriteAuthorized();
    const target = owner ?? null;
    this.ports.activatePresentation(replayId ?? target);
    if (replayId) return;
    const session = this.sessionFor(target);
    if (session?.continuation?.state === 'returned' && !this.allSessions().some(x => x.source.parentHistoryId && !x.replay)) {
      this.ports.resumeContinuation(session);
    }
  }

  /** The command preparation has already acquired the owner; publication has no effects. */
  publishFormal(session: StoryNodeSession, key = this.keyOf(session.source.owner)): void { this.formalSlots.set(key, session); }
  publishIsolated(channel: string, session: StoryNodeSession): void { this.isolatedSlots.set(channel, session); }
  forgetCompletedReplay(channel?: string): void { if (channel !== undefined) this.completedSlots.delete(channel); else this.completedSlots.clear(); }
  removeCurrent(session: StoryNodeSession): void {
    if (session.source.replayId) this.isolatedSlots.delete(session.source.replayId);
    else this.formalSlots.delete(this.keyOf(session.source.owner));
  }
  forgetReplay(channel: string): void { this.isolatedSlots.delete(channel); }
  transferFormal(session: StoryNodeSession, owner: string | null): void {
    this.formalSlots.delete(this.keyOf(session.source.owner));
    this.formalSlots.set(this.keyOf(owner), session);
  }
  complete(session: StoryNodeSession): boolean {
    if (!markSessionClosed(session)) return false;
    this.ports.endBarrier(session.source.owner, session.source.replayId);
    if (session.source.replayId) {
      this.isolatedSlots.delete(session.source.replayId);
      this.completedSlots.set(session.source.replayId, session.source.owner);
    } else this.formalSlots.delete(this.keyOf(session.source.owner));
    if (!session.source.parentHistoryId && !session.replay) this.formalSlots.delete(this.keyOf(session.source.owner));
    return true;
  }
  retireAll(): void {
    for (const session of [...this.formalSlots.values(), ...this.isolatedSlots.values()]) this.endSession(session, 'cancelled');
    this.formalSlots.clear();
    this.isolatedSlots.clear();
    this.completedSlots.clear();
  }
}
