import type { ActionTicket, AuthorSaveOutcome, SavedStamp } from '../../data-services/datapack/author-save-contract';
import type { PackWorkingCopies, PackWorkingCopy } from '../../data-services/datapack/working-copy';

export type AuthorViewSavePort = Pick<PackWorkingCopies,
  'actionTicket' | 'authorSaveState' | 'flush' | 'get' | 'isDirty' | 'retryAction' | 'saveAction' | 'savedRevision' | 'savedStamp'>;

/** Report background-write failure against its accepted source, never the currently open entity. */
export function flushAuthorEdit(writes: Pick<AuthorViewSavePort, 'get' | 'flush' | 'actionTicket'>,
  copy: PackWorkingCopy, subject: string, report: (message: string) => void): void {
  const ticket = writes.actionTicket(copy);
  void writes.flush(copy).catch(error => {
    if (writes.get(copy.recordId) !== copy || writes.actionTicket(copy) !== ticket) return;
    report(`工作文件保存失败（${copy.recordId} · ${subject} · r${copy.revision}）：${error instanceof Error ? error.message : String(error)}`);
  });
}

type UnsuccessfulOutcome = Exclude<AuthorSaveOutcome, { status: 'saved' }>;
export type AuthorViewSaveResult =
  | { readonly kind: 'saved'; readonly copy: PackWorkingCopy; readonly outcome?: Extract<AuthorSaveOutcome, { status: 'saved' }>; readonly stamp?: SavedStamp; readonly revision?: number }
  | { readonly kind: 'failed' | 'conflict' | 'superseded' | 'fenced'; readonly copy: PackWorkingCopy;
      readonly message: string; readonly retryable: boolean; readonly outcome?: UnsuccessfulOutcome };

export type AuthorViewSaveState =
  | { readonly kind: 'accepted' | 'saving' | 'checking'; readonly copy: PackWorkingCopy }
  | AuthorViewSaveResult;

export interface AuthorViewSaveObserver {
  /** Check the current view identity and input generation, not just the working revision. */
  current(): boolean;
  publish?(state: AuthorViewSaveState): void;
}

/**
 * Presentation lease over the one shared working-copy queue. An observer can
 * go away without cancelling any accepted author work or invalidating its receipt.
 */
export class AuthorViewSave {
  private publication?: { copy: PackWorkingCopy; observer: AuthorViewSaveObserver | undefined };
  private disposed = false;
  private readonly issued = new WeakMap<PackWorkingCopy, Promise<AuthorViewSaveResult>>();
  private readonly settled = new WeakMap<PackWorkingCopy, AuthorViewSaveResult>();

  constructor(private readonly writes: AuthorViewSavePort) {}

  dispose(): void { this.disposed = true; this.invalidate(); }

  /** Cancel an explicit dialog's wait/notice; the exact action still belongs to storage. */
  invalidate(): void {
    // A store may be checking an unknown response indefinitely. Do not retain
    // view callbacks/DOM through the exact storage promise after a close.
    if (this.publication) this.publication.observer = undefined;
    this.publication = undefined;
  }

  state(copy: PackWorkingCopy): AuthorViewSaveState {
    const persistence = this.writes.authorSaveState(copy.recordId);
    if (this.disposed || this.writes.get(copy.recordId) !== copy) return this.fenced(copy);
    if (persistence === 'checking') return { kind: 'checking', copy };
    if (this.issued.has(copy)) return { kind: 'saving', copy };
    const state = readAuthorViewSaveState(this.writes, copy);
    const result = this.settled.get(copy);
    return result?.kind === state.kind ? result : state;
  }

  save(copy: PackWorkingCopy, observer: AuthorViewSaveObserver): Promise<AuthorViewSaveResult> {
    return this.start(copy, observer, false);
  }

  retry(copy: PackWorkingCopy, observer: AuthorViewSaveObserver): Promise<AuthorViewSaveResult> {
    return this.start(copy, observer, true);
  }

  /** An already mounted view can recover observation, never a write or a modal's live wait. */
  watchPending(copy: PackWorkingCopy, observer: AuthorViewSaveObserver): (() => void) | undefined {
    if (!this.issued.has(copy) || !this.canPublish(copy, observer)
      || (this.publication?.copy === copy && this.canPublish(copy, this.publication.observer))) return;
    this.observe(copy, observer);
    return () => {
      if (this.publication?.copy === copy && this.publication.observer === observer) this.invalidate();
    };
  }

  private start(copy: PackWorkingCopy, observer: AuthorViewSaveObserver, retry: boolean): Promise<AuthorViewSaveResult> {
    if (this.disposed || !observer.current() || this.writes.get(copy.recordId) !== copy) {
      return Promise.resolve(this.fenced(copy));
    }
    const existing = this.issued.get(copy);
    if (existing) {
      const watching = this.publication?.copy === copy && this.canPublish(copy, this.publication.observer);
      if (!watching) this.observe(copy, observer);
      // Recheck an unknown response through the SAME action, never resubmit it.
      const checking = retry && this.writes.authorSaveState(copy.recordId) === 'checking';
      if (checking) {
        const ticket = this.writes.actionTicket(copy);
        if (ticket) void this.writes.saveAction(ticket).catch(() => {});
      }
      if (!watching || checking) {
        const current = this.canPublish(copy, this.publication?.observer);
        if (current) this.notify(current, this.state(copy));
      }
      return existing;
    }
    this.observe(copy, observer);
    const result = this.request(copy, retry).then(outcome => {
      this.issued.delete(copy);
      this.settled.set(copy, outcome);
      // The action outlives the observer that started it. It may now belong to
      // a new wait on the same view, but never to one watching a newer copy.
      const current = this.publication?.copy === copy && this.canPublish(copy, this.publication.observer);
      if (this.publication?.copy === copy) this.invalidate();
      if (current) this.notify(current, outcome);
      return outcome;
    });
    this.issued.set(copy, result);
    const current = this.canPublish(copy, this.publication?.observer);
    if (current) this.notify(current, this.state(copy));
    return result;
  }

  private observe(copy: PackWorkingCopy, observer: AuthorViewSaveObserver): void {
    this.invalidate();
    this.publication = { copy, observer };
  }

  private canPublish(copy: PackWorkingCopy, observer?: AuthorViewSaveObserver): AuthorViewSaveObserver | undefined {
    return !this.disposed && observer?.current() && this.writes.get(copy.recordId) === copy ? observer : undefined;
  }

  private notify(observer: AuthorViewSaveObserver, state: AuthorViewSaveState): void {
    try { observer.publish?.(state); }
    catch (error) { console.error('Author save view observer failed', error); }
  }

  private async request(copy: PackWorkingCopy, retry: boolean): Promise<AuthorViewSaveResult> {
    try {
      let ticket = this.writes.actionTicket(copy);
      if (ticket && retry && this.writes.authorSaveState(copy.recordId) === 'failed') {
        try { ticket = this.writes.retryAction(ticket); }
        catch { /* Not retryable or already advanced; await the exact existing ticket. */ }
      }
      if (ticket) return this.result(copy, ticket, await this.writes.saveAction(ticket));
      // A clean native copy has no new action; legacy-backed copies use their existing serialized flush.
      await this.writes.flush(copy);
      return { kind: 'saved', copy, stamp: this.writes.savedStamp(copy.recordId),
        revision: this.writes.savedRevision(copy.recordId) === undefined ? undefined : copy.revision };
    } catch (error) {
      if (this.writes.get(copy.recordId) !== copy) return this.fenced(copy);
      return { kind: 'failed', copy, retryable: true, message: error instanceof Error ? error.message : String(error) };
    }
  }

  private result(copy: PackWorkingCopy, ticket: ActionTicket, outcome: AuthorSaveOutcome): AuthorViewSaveResult {
    if (outcome.actionId !== ticket.actionId || outcome.sessionId !== ticket.sessionId || outcome.attempt !== ticket.attempt
      || outcome.requested.recordId !== ticket.requested.recordId || outcome.requested.recordEpoch !== ticket.requested.recordEpoch
      || outcome.requested.revision !== ticket.requested.revision) return this.fenced(copy);
    if (outcome.status === 'saved') return { kind: 'saved', copy, outcome, stamp: outcome.receipt.saved, revision: copy.revision };
    if (outcome.status === 'superseded') return { kind: 'superseded', copy, outcome, retryable: false, message: '此编辑已被后续输入替代。' };
    return { kind: outcome.status === 'failed' && outcome.reason === 'session-closed' ? 'fenced' : outcome.status,
      copy, outcome, message: outcome.message, retryable: outcome.status === 'failed' && outcome.retryable };
  }

  private fenced(copy: PackWorkingCopy): AuthorViewSaveResult {
    return { kind: 'fenced', copy, retryable: false, message: '此保存不再属于当前视图或工作会话。' };
  }
}

/** Record-level projection without any view-owned attempt or local input. */
export function readAuthorViewSaveState(writes: AuthorViewSavePort, copy: PackWorkingCopy): AuthorViewSaveState {
  if (writes.get(copy.recordId) !== copy) return { kind: 'fenced', copy, retryable: false, message: '此保存不再属于当前视图或工作会话。' };
  const persistence = writes.authorSaveState(copy.recordId);
  if (persistence === 'checking') return { kind: 'checking', copy };
  if (persistence === 'conflict') return { kind: 'conflict', copy, retryable: false, message: '请核对后再继续。' };
  if (persistence === 'failed') return { kind: 'failed', copy, retryable: true, message: '可重试本次保存。' };
  if (writes.isDirty(copy.recordId)) return { kind: 'accepted', copy };
  return { kind: 'saved', copy, stamp: writes.savedStamp(copy.recordId), revision: writes.savedRevision(copy.recordId) };
}

export function authorViewSaveLabel(state: AuthorViewSaveState): string {
  switch (state.kind) {
    case 'accepted': return '工作副本已受理，尚未保存';
    case 'saving': return '正在保存';
    case 'checking': return '正在核查保存结果';
    case 'saved': return state.stamp ? '已保存 r' + state.stamp.head
      : state.revision === undefined ? '尚未建立本机文件' : '已保存工作修订 r' + state.revision;
    case 'failed': return '保存失败，工作稿仍保留：' + state.message;
    case 'conflict': return '保存冲突：' + state.message;
    case 'superseded':
    case 'fenced': return state.message;
  }
}
