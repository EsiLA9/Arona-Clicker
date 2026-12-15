import type { CommitDraft } from '../../runtime/command-commit';

/**
 * The Trigger draft already journals its exact tickets. The domain counterpart
 * must roll back its authorization handles too, not register replacement tickets.
 */
export class WatchRegistrations<T extends { readonly handle: string }> {
  readonly records = new Map<string, T>();
  readonly handles = new Map<string, T>();
  private draft?: { before?: ReadonlyMap<string, T> };

  set(id: string, record: T): void {
    this.remember();
    this.records.set(id, record);
    this.handles.set(record.handle, record);
  }

  delete(id: string, record: T): void {
    if (this.records.get(id) !== record) return;
    this.remember();
    this.records.delete(id);
    this.handles.delete(record.handle);
  }

  begin(): CommitDraft {
    if (this.draft) throw new Error('NestedWatchDraft');
    const local: { before?: ReadonlyMap<string, T> } = {};
    this.draft = local;
    return {
      install: () => { this.draft = undefined; },
      discard: () => {
        this.draft = undefined;
        if (!local.before) return;
        this.records.clear();
        this.handles.clear();
        for (const [id, record] of local.before) this.set(id, record);
      },
    };
  }

  private remember(): void {
    if (this.draft && !this.draft.before) this.draft.before = new Map(this.records);
  }
}
