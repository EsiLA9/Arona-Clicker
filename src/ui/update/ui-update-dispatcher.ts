import type {
  UIUpdate,
  UIUpdateApplyResult,
  UIUpdateDestination,
  UIUpdateDropReason,
  UIUpdateMergeReason,
  UIUpdateRequest,
} from './ui-update-types';
import { sameSurfaceToken, type UISurfaceToken } from './ui-surface';
import type { ColumnToken } from '../workspace/workspace-columns';

export interface UIUpdateSink {
  getCurrentSurfaceToken(): UISurfaceToken;
  isSurfaceCurrent(token: UISurfaceToken, requireMounted?: boolean): boolean;
  isColumnCurrent?(token: ColumnToken): boolean;
  apply(update: UIUpdate): UIUpdateApplyResult;
  onDrop?(update: UIUpdate, reason: UIUpdateDropReason): void;
  onMerge?(update: UIUpdate, reason: UIUpdateMergeReason): void;
}

type Region = Extract<UIUpdate, { type: 'region' }>;
type Structure = Extract<UIUpdate, { type: 'structure' }>;

function sameDestination(a: UIUpdateDestination, b: UIUpdateDestination): boolean {
  if (a.kind === 'host') return b.kind === 'host';
  return b.kind === 'column'
    && a.instanceId === b.instanceId
    && a.columnToken?.owner === b.columnToken?.owner
    && a.columnToken?.generation === b.columnToken?.generation;
}

function updateIdentity(update: UIUpdate): string {
  const prefix = [update.token.key, update.token.generation, update.type];
  if (update.type === 'structure') return JSON.stringify([...prefix, update.scope]);
  if (update.type === 'behavior') return JSON.stringify([...prefix, update.behavior, update.key, update.hostId]);
  const target = update.destination;
  const destination = target.kind === 'host' ? [target.kind] : [target.kind, target.instanceId, target.columnToken?.generation];
  if (update.type === 'region') return JSON.stringify([...prefix, destination, update.hostId]);
  return JSON.stringify([...prefix, destination, update.target, update.key, update.hostId]);
}

function priority(update: UIUpdate): number {
  if (update.type === 'structure') return update.scope === 'app' ? 0 : 1;
  if (update.type === 'region') return 2;
  if (update.type === 'element') return 3;
  return 4;
}

function within(host: string, scope: string): boolean {
  return host === scope || host.startsWith(scope + '.');
}

function coverage(higher: Structure | Region, lower: UIUpdate): UIUpdateMergeReason | undefined {
  if (!sameSurfaceToken(higher.token, lower.token)) return;
  // Behavior updates can represent one-shot presentation (e.g. gain animation).
  if (lower.type === 'behavior') return;
  if (higher.type === 'structure') {
    if (lower.type === 'structure') {
      return higher.scope === 'app' && lower.scope === 'workspace' ? 'covered-by-structure' : undefined;
    }
    const host = lower.hostId;
    if ((host && (higher.scope === 'app' || within(host, 'workspace')))
      || (higher.scope === 'app' && lower.destination.kind === 'column')) return 'covered-by-structure';
    return;
  }
  if (lower.type === 'element' && lower.hostId && within(lower.hostId, higher.hostId)
    && sameDestination(higher.destination, lower.destination)) return 'covered-by-region';
}

export class UIUpdateDispatcher {
  // Intern opaque owners only for this pending wave; JSON keys preserve ordering and boundaries.
  private readonly pending = new Map<string | symbol, UIUpdate>();
  private readonly owners = new Map<symbol, number>();
  private scheduled: symbol | undefined;
  private flushing = false;
  private disposed = false;

  constructor(private readonly sink: UIUpdateSink) {}

  dispose(): void {
    this.disposed = true;
    this.pending.clear();
    this.owners.clear();
    this.scheduled = undefined;
  }

  request(request: UIUpdateRequest): void {
    if (this.disposed) return;
    const update = this.normalize(request);
    if (!this.validate(update)) return;
    const destination = update.type === 'region' || update.type === 'element' ? update.destination : undefined;
    const columnOwner = destination?.kind === 'column' ? destination.columnToken?.owner : undefined;
    // Gain pulses describe one-shot presentation, not a latest-value invalidation.
    const id = update.type === 'behavior' && update.behavior === 'resource.gain'
      ? Symbol('gain-pulse') : JSON.stringify([this.ownerKey(update.token.host), this.ownerKey(columnOwner), updateIdentity(update)]);
    const previous = this.pending.get(id);
    this.pending.set(id, update);
    if (previous) this.sink.onMerge?.(previous, 'duplicate');
    this.schedule();
  }

  applyNow(request: UIUpdateRequest): UIUpdateApplyResult {
    if (this.disposed) return 'not-found';
    const update = this.normalize(request);
    return this.validate(update) ? this.sink.apply(update) : 'not-found';
  }

  flushNow(): void {
    if (this.disposed || this.flushing) return;
    this.scheduled = undefined;
    if (!this.pending.size) return;
    const wave = [...this.pending.values()];
    this.pending.clear();
    this.owners.clear();
    this.flushing = true;
    try {
      const queued = wave.filter(update => this.validate(update)).sort((a, b) => priority(a) - priority(b));
      const merged = new Set<UIUpdate>();
      for (let i = 0; i < queued.length && !this.disposed; i += 1) {
        const update = queued[i];
        if (merged.has(update) || !this.validate(update)) continue;
        // Determine which still-live requests this write would replace. Rendering can
        // retire their old generation, so decide coverage before the write.
        const covered: { update: UIUpdate; reason: UIUpdateMergeReason }[] = [];
        if (update.type === 'structure' || update.type === 'region') {
          for (let j = i + 1; j < queued.length; j += 1) {
            const local = queued[j];
            const reason = !merged.has(local) && coverage(update, local);
            if (reason && !this.invalidReason(local)) covered.push({ update: local, reason });
          }
        }
        if (!this.validate(update)) continue;
        if (this.sink.apply(update) !== 'applied') continue;
        for (const local of covered) {
          merged.add(local.update);
          this.sink.onMerge?.(local.update, local.reason);
        }
      }
    } finally {
      this.flushing = false;
      this.schedule();
    }
  }

  private ownerKey(owner: symbol | undefined): number | null {
    if (owner === undefined) return null;
    const id = this.owners.get(owner) ?? this.owners.size;
    this.owners.set(owner, id);
    return id;
  }

  private schedule(): void {
    if (this.disposed || this.scheduled || !this.pending.size) return;
    const ticket = this.scheduled = Symbol('ui-update-wave');
    queueMicrotask(() => {
      if (this.scheduled === ticket) this.flushNow();
    });
  }

  private normalize(request: UIUpdateRequest): UIUpdate {
    const token = { ...(request.token ?? this.sink.getCurrentSurfaceToken()) };
    const reason = request.reason ?? request.type;
    if (request.type === 'element' || request.type === 'region') {
      const destination = request.destination;
      const snapshot: UIUpdateDestination = destination.kind === 'host'
        ? { kind: 'host' }
        : { ...destination, columnToken: destination.columnToken && { ...destination.columnToken } };
      return { ...request, destination: snapshot, token, reason };
    }
    return { ...request, token, reason };
  }

  private invalidReason(update: UIUpdate): UIUpdateDropReason | undefined {
    if (!sameSurfaceToken(update.token, this.sink.getCurrentSurfaceToken())
      || !this.sink.isSurfaceCurrent(update.token, update.type !== 'structure')) return 'stale-surface';
    if ((update.type === 'region' || update.type === 'element') && update.destination.kind === 'column') {
      const { instanceId, columnToken } = update.destination;
      if (!columnToken) return 'missing-column-token';
      if (columnToken.instanceId !== instanceId) return 'stale-column';
      if (!this.sink.isColumnCurrent) return 'missing-column-validator';
      if (!this.sink.isColumnCurrent(columnToken)) return 'stale-column';
    }
  }

  private validate(update: UIUpdate): boolean {
    if (this.disposed) return false;
    const reason = this.invalidReason(update);
    if (!reason) return true;
    this.sink.onDrop?.(update, reason);
    return false;
  }
}
