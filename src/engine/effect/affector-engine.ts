// Affector definitions are immutable. Active mounts and their indexes belong to one game instance.
// Players own source facts; the product derives exactly which of those facts to reconcile.
import {
  type AffectorInstance, type AffectorPackDef, type AffectorPackRef, type AffectorState,
  type AffectorBindRequest, type AffectorSourceKey, type AffectorScope, type AffectorWorldRef,
  type AffectorOwnerSelector, type AffectorProjectionReason, type AffectorHostRef, type MountId,
  type MountRemoval, type ActiveAreaConnection, type AreaTransitNetworkDef,
} from '../contracts/affector';
import type { Effect, GameEvent, SpotId } from '../types';
import type {
  EffectiveTimedAffector, QueuedTimedAffector, SavedTimedAffectorEffects,
  TimedAffectorRequest, TimedAffectorRestorePlan, TimedAffectorTransition,
} from '../contracts/timed-affector';
import {
  assertMatchingTimedTerms, assertTimedRuleTargets, checkedFrame, checkedFrameAdd, decodeTimedAffectorEffects,
  endOfGrant, isPreparedTimedAffectorRestore, timedAffectorStackKey, timedRuleSignature, validateTimedAffectorRequest,
} from './timed-affector';
import type { AffectorRuntimeState } from '../contracts/state-query';
import type { StateMutationPort } from '../contracts/mutation';
import { DECLARATIVE_EFFECT_OPS } from '../types/expression';
import { EventBus } from '../core/event-bus';
import { stableSerialize } from '../core/anonymous-id';
import { ConditionSystem } from '../expression/condition-system';
import { CONDITION_DEP_EVENT_TYPES, ConditionDepIndex } from '../expression/condition-deps';
import { EventDrivenReactor } from './event-driven-reactor';
import { EffectEngine } from './effect-engine';
import type { DevLog } from '../core/dev-log';

const NO_SELECTORS: readonly AffectorOwnerSelector[] = [];
const ALL_OWNED: readonly AffectorOwnerSelector[] = [{}];
let instanceSequence = 0;

export interface AffectorOwnedSourceProvider {
  readonly eventTypes: readonly GameEvent['type'][];
  select(event: GameEvent): readonly AffectorOwnerSelector[];
  expected(scope: AffectorScope, selectors: readonly AffectorOwnerSelector[]): readonly AffectorBindRequest[];
  flowResources?(): readonly string[];
  /** Check references against effective declarations before any working index changes. */
  validate?(pack: AffectorPackDef): void;
  validateTimedBinding?(request: TimedAffectorRequest, initId: string): void;
  hasTimedOwner?(source: AffectorSourceKey, host: AffectorHostRef): boolean;
}

interface Binding {
  readonly logicalKey: string;
  readonly orderKey: string;
  readonly sourceKey: string;
  readonly hostKey: string;
  readonly namedRule: boolean;
  readonly descriptor: string;
  readonly pack: AffectorPackDef;
  readonly snapshot: Omit<AffectorInstance, 'instanceId' | 'state' | 'activeEntryIds'>;
}

interface Mounted {
  readonly bind: Binding;
  readonly view: AffectorInstance;
  readonly active: ReadonlySet<string>;
  readonly owned: boolean;
  readonly ticks: readonly (readonly Effect[])[];
  readonly timed?: EffectiveTimedAffector;
}

interface Change {
  readonly before: Mounted | undefined;
  readonly after: Mounted | undefined;
  readonly enters: readonly Effect[];
  readonly reason: string;
}

export interface AffectorMountDraft {
  commit(): void;
  rollback(): void;
}

export function selectAffectorOwner(
  selectors: readonly AffectorOwnerSelector[],
  source: AffectorSourceKey,
  host: AffectorHostRef,
): boolean {
  return selectors.some(selector =>
    (!selector.family || selector.family === source.family)
    && (!selector.ownerPrefix || selector.ownerPrefix.every((part, index) => part === source.owner[index]))
    && (!selector.host || (selector.host.kind === host.kind && selector.host.id === host.id)));
}

function freezeCopy<T>(data: T): T {
  if (Array.isArray(data)) return Object.freeze(data.map(freezeCopy)) as T;
  if (data === null || typeof data !== 'object') return data;
  return Object.freeze(Object.fromEntries(
    Object.entries(data).map(([key, part]) => [key, freezeCopy(part)]),
  )) as T;
}

function worldKey(world: AffectorWorldRef | AffectorSourceKey['ownerScope']): readonly string[] {
  return world.kind === 'init' ? ['init', world.initId] : [world.kind];
}

function sourceKey(source: AffectorSourceKey): string {
  return JSON.stringify([worldKey(source.ownerScope), source.family, source.owner, source.grantKey]);
}

function hostKey(host: AffectorHostRef): string {
  return JSON.stringify([host.kind, host.id]);
}

function sameIds(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}

function compareKey(a: string, b: string): number { return a < b ? -1 : a > b ? 1 : 0; }

function addIndex(index: Map<string, Set<MountId>>, key: string, id: MountId): void {
  const bucket = index.get(key) ?? new Set<MountId>();
  bucket.add(id);
  index.set(key, bucket);
}
function removeIndex(index: Map<string, Set<MountId>>, key: string, id: MountId): void {
  const bucket = index.get(key);
  if (!bucket) return;
  bucket.delete(id);
  if (bucket.size === 0) index.delete(key);
}

export function validateAffectorPackDefinition(pack: AffectorPackDef): void {
  if (!pack.id?.trim() || !Array.isArray(pack.entries) || !pack.entries.length) throw new Error('InvalidAffectorDefinition');
  const ids = new Set<string>();
  for (const entry of pack.entries) {
    if (!entry.id?.trim() || ids.has(entry.id)) throw new Error(`DuplicateOrEmptyAffectorEntry:${pack.id}:${entry.id}`);
    ids.add(entry.id);
    for (const flow of entry.flows ?? []) {
      if (!flow.resource?.trim() || typeof flow.value === 'number' && !Number.isFinite(flow.value)) {
        throw new Error(`InvalidAffectorFlow:${pack.id}:${entry.id}`);
      }
      if (flow.lane !== undefined && flow.lane !== 'product' && flow.lane !== 'extra') throw new Error('InvalidAffectorFlowLane');
      if (flow.target) {
        if (!['root', 'spot', 'area', 'init'].includes(flow.target.kind)) throw new Error('InvalidAffectorFlowTarget');
        if (flow.target.kind !== 'root' && (!flow.target.id || flow.target.id === '*')) throw new Error('InvalidAffectorFlowTarget');
      }
      if (flow.lane === 'product' && flow.target?.kind !== 'spot') throw new Error('AffectorProductRequiresSpot');
    }
    for (const row of entry.zoneModifiers ?? []) {
      if (row.target.kind === 'entity' && (row.target.ref.kind === 'enhancement'
        || (row.target.ref.kind === 'global' && row.target.ref.id !== '*'))) {
        throw new Error(`InvalidAffectorZoneTarget:${pack.id}:${entry.id}`);
      }
      if (typeof row.value === 'number' && !Number.isFinite(row.value)) throw new Error('InvalidAffectorZoneValue');
      if (row.category === 'custom' && !row.multiplierId?.trim()) throw new Error('AffectorCustomZoneRequiresGroup');
      if (row.min !== undefined && !Number.isFinite(row.min) || row.max !== undefined && !Number.isFinite(row.max)
        || (row.min ?? -Infinity) > (row.max ?? Infinity)) throw new Error('InvalidAffectorZoneBound');
    }
  }
}

export function validateWearableAffectorRule(pack: AffectorPackDef): void {
  validateAffectorPackDefinition(pack);
  if (pack.entries.some(entry => entry.effects.some(effect => !DECLARATIVE_EFFECT_OPS.has(effect.op)))) {
    throw new Error(`AffectorWearableHasActivationReward:${pack.id}`);
  }
}

export class AffectorEngine extends EventDrivenReactor {
  private readonly packs = new Map<string, { pack: AffectorPackDef; descriptor: string }>();
  private packsSnapshot: readonly AffectorPackDef[] | undefined;
  private packsRevision = 0;
  private readonly instances = new Map<MountId, Mounted>();
  private readonly active = new Set<MountId>();
  private readonly perTick = new Set<MountId>();
  private readonly byLogical = new Map<string, MountId>();
  private readonly bySource = new Map<string, Set<MountId>>();
  private readonly byHost = new Map<string, Set<MountId>>();
  private readonly byFamily = new Map<string, Set<MountId>>();
  private readonly condDeps = new ConditionDepIndex<MountId>();
  private readonly polling = new Set<MountId>();
  private boundState: AffectorRuntimeState | undefined;
  private readState?: () => AffectorRuntimeState;
  private scope: AffectorScope = Object.freeze({ instanceId: ++instanceSequence, mountEpoch: 0, world: Object.freeze({ kind: 'lobby' }) });
  private nextMount = 1;
  private projection?: (changed: readonly MountId[]) => void;
  private draft?: Map<MountId, Mounted | undefined>;
  private frameOpened = false;
  private closed = false;
  private nextTimedSerial = 1;
  private pendingTimed: readonly QueuedTimedAffector[] = [];
  private readonly timedMounts = new Set<MountId>();
  private readonly timedByEnd = new Map<number, Set<MountId>>();
  private readonly timedByStack = new Map<string, Set<MountId>>();
  private maxLevelOverridesCache: { lifted: Set<SpotId>; maxLevels: Map<SpotId, number> } | undefined;
  devLog?: DevLog;

  constructor(
    private readonly conditions: ConditionSystem,
    private readonly mutations: StateMutationPort,
    eventBus: EventBus,
    private readonly effects?: EffectEngine,
    private readonly owned?: AffectorOwnedSourceProvider,
  ) {
    super(eventBus);
    this.subscribeTo([...CONDITION_DEP_EVENT_TYPES, 'initEntered', ...(owned?.eventTypes ?? [])]);
  }

  setState(state: AffectorRuntimeState): void {
    this.boundState = state;
  }

  setStateReader(read: () => AffectorRuntimeState): void { this.readState = read; }

  private get state(): AffectorRuntimeState | undefined { return this.readState?.() ?? this.boundState; }

  /** Required synchronous projection, independent of display observers. */
  setProjectionSink(project: (changed: readonly MountId[]) => void): () => void {
    if (this.projection) throw new Error('AffectorProjectionAlreadyBound');
    this.projection = project;
    return () => { if (this.projection === project) this.projection = undefined; };
  }

  getScope(): AffectorScope { return this.scope; }

  /** Undo just the mounted records touched by the command. IDs allocated by a rejected draft are never reused. */
  beginDraft(): AffectorMountDraft {
    if (this.draft || this.closed) throw new Error('AffectorDraftUnavailable');
    const touched = new Map<MountId, Mounted | undefined>();
    const pending = this.pendingTimed;
    const nextSerial = this.nextTimedSerial;
    this.draft = touched;
    this.frameOpened = false;
    return {
      commit: () => {
        if (this.draft !== touched) throw new Error('AffectorDraftClosed');
        this.draft = undefined;
      },
      rollback: () => {
        if (this.draft !== touched) throw new Error('AffectorDraftClosed');
        this.draft = undefined;
        this.pendingTimed = pending;
        this.nextTimedSerial = nextSerial;
        for (const id of touched.keys()) {
          const current = this.instances.get(id);
          if (current) this.unindex(current);
        }
        for (const previous of touched.values()) if (previous) this.index(previous);
        this.maxLevelOverridesCache = undefined;
        if (touched.size) this.projection?.([...touched.keys()]);
      },
    };
  }

  /** A bundle is validated as a unit. An installed named definition is not silently mutated in place. */
  load(packs: readonly AffectorPackDef[]): void {
    if (this.draft || this.closed) throw new Error('AffectorDefinitionsClosed');
    const next = new Map<string, { pack: AffectorPackDef; descriptor: string }>();
    for (const pack of packs) {
      validateAffectorPackDefinition(pack);
      this.owned?.validate?.(pack);
      next.set(pack.id, { pack: freezeCopy(pack), descriptor: stableSerialize(pack) });
    }
    for (const mount of this.instances.values()) {
      const replacing = next.get(mount.view.packId);
      if (mount.bind.namedRule && replacing && replacing.descriptor !== mount.bind.descriptor) {
        throw new Error(`AffectorDefinitionInUse:${mount.view.packId}`);
      }
    }
    if (next.size === 0) return;
    for (const [id, def] of next) this.packs.set(id, def);
    this.packsRevision += 1;
    this.packsSnapshot = undefined;
  }

  clear(): void {
    this.disposeRuntime();
    this.packs.clear();
    this.packsRevision += 1;
    this.packsSnapshot = undefined;
  }

  /** Discard an old world's projection while retaining the installation's listeners and prepared definitions. */
  disposeRuntime(): void {
    if (this.draft) throw new Error('AffectorCannotChangeWorldInDraft');
    const removed = [...this.instances.values()];
    this.advanceScope(this.scope.world);
    for (const record of removed) this.unindex(record);
    this.publish(removed.map(before => ({ before, after: undefined, enters: [], reason: 'runtime disposed' })));
  }

  override dispose(): void {
    if (this.closed) return;
    super.dispose();
    this.closed = true;
    this.disposeRuntime();
    this.projection = undefined;
    this.boundState = undefined;
    this.readState = undefined;
  }

  private advanceScope(world: AffectorWorldRef): void {
    if (!Number.isSafeInteger(this.scope.mountEpoch + 1)) throw new Error('AffectorEpochExhausted');
    this.scope = Object.freeze({ ...this.scope, mountEpoch: this.scope.mountEpoch + 1, world: freezeCopy(world) });
    this.nextTimedSerial = 1;
    this.pendingTimed = [];
  }

  private syncScope(): boolean {
    const initId = this.state?.activeInit;
    const world: AffectorWorldRef = initId ? { kind: 'init', initId } : { kind: 'lobby' };
    if (world.kind === this.scope.world.kind
       && (world.kind !== 'init' || world.initId === (this.scope.world as { initId: string }).initId)) return false;
    if (this.draft) throw new Error('AffectorCannotChangeWorldInDraft');
    const removed = [...this.instances.values()];
    this.advanceScope(world);
    for (const record of removed) this.unindex(record);
    this.publish(removed.map(before => ({ before, after: undefined, enters: [], reason: 'world changed' })));
    return true;
  }

  protected onEvent(type: GameEvent['type'], event: GameEvent): void {
    if (!this.state || this.closed) return;
    if (type === 'initEntered') {
      if (this.syncScope()) this.reconcileOwned(ALL_OWNED, 'restore');
    } else {
      const selected = this.owned?.select(event) ?? NO_SELECTORS;
      if (selected.length !== 0) this.reconcileOwned(selected, 'normal');
    }
    for (const id of this.condDeps.affected(event)) this.recheck(id);
  }

  /** Initial assembly/restore and event-driven narrow reconciliation all derive from the same holder facts. */
  reconcileMounts(restoring = true): void {
    if (this.closed || !this.state) return;
    this.syncScope();
    this.reconcileOwned(ALL_OWNED, restoring ? 'restore' : 'normal');
  }

  private reconcileOwned(selectors: readonly AffectorOwnerSelector[], reason: AffectorProjectionReason): void {
    if (!this.owned) return;
    const desired = new Map<string, Binding>();
    for (const request of this.owned.expected(this.scope, selectors)) {
      if (!selectAffectorOwner(selectors, request.source, request.host)) throw new Error('AffectorSourceOutsideSelector');
      const binding = this.compile(request);
      const existing = desired.get(binding.logicalKey);
      if (existing && existing.descriptor !== binding.descriptor) throw new Error('AffectorSourceRuleConflict');
      desired.set(binding.logicalKey, binding);
    }
    const changes: Change[] = this.withdrawLostTimedOwners(selectors);
    const replacing = new Set<string>();
    const candidates = new Set<MountId>();
    for (const selector of selectors) {
      const ids = selector.host ? this.byHost.get(hostKey(selector.host))
        : selector.family ? this.byFamily.get(selector.family) : this.instances.keys();
      for (const id of ids ?? []) candidates.add(id);
    }
    for (const id of this.sorted(candidates)) {
      const record = this.instances.get(id)!;
      if (!record.owned || !selectAffectorOwner(selectors, record.view.source, record.view.host)) continue;
      const replacement = desired.get(record.bind.logicalKey);
      if (!replacement || replacement.descriptor !== record.bind.descriptor) {
        this.remember(record.view.instanceId);
        this.unindex(record);
        changes.push({ before: record, after: undefined, enters: [], reason: 'owned source reconciled' });
        if (replacement) replacing.add(replacement.logicalKey);
      }
    }
    for (const binding of [...desired.values()].sort((a, b) => compareKey(a.orderKey, b.orderKey))) {
      const existing = this.byLogical.get(binding.logicalKey);
      const before = existing ? this.instances.get(existing) : undefined;
      const change = before ? this.refresh(before, reason)
        : this.addMount(binding, true, replacing.has(binding.logicalKey) ? 'replace' : reason);
      if (change) changes.push(change);
    }
    this.publish(changes);
  }

  private compile(request: AffectorBindRequest): Binding {
    const state = this.state;
    if (!state || this.closed) throw new Error('AffectorNoScope');
    const source = request.source;
    const host = request.host;
    if (!source.family?.trim() || !source.grantKey?.trim() || !source.owner.length || source.owner.some(part => !part?.trim())
        || !host.kind?.trim() || !host.id?.trim()
        || request.serial !== undefined && (!Number.isSafeInteger(request.serial) || request.serial < 1)) {
      throw new Error('InvalidAffectorBinding');
    }
    const sourceScope = source.ownerScope;
    if (sourceScope.kind !== 'account'
       && JSON.stringify(worldKey(sourceScope)) !== JSON.stringify(worldKey(this.scope.world))) throw new Error('AffectorSourceOutsideWorld');
    const namedRule = typeof request.rule === 'string';
    const entry = typeof request.rule === 'string' ? this.packs.get(request.rule) : undefined;
    if (namedRule && !entry) throw new Error(`UnboundAffectorRule:${request.rule}`);
    const raw = entry?.pack ?? request.rule as AffectorPackDef;
    if (!entry) {
      validateAffectorPackDefinition(raw);
      this.owned?.validate?.(raw);
    }
    const pack = entry?.pack ?? freezeCopy(raw);
    const sourceAddress = sourceKey(source);
    const hostAddress = hostKey(host);
    const identity = [sourceAddress, namedRule ? 'named' : 'inline', pack.id, hostAddress];
    const logicalKey = JSON.stringify([...identity, request.serial ?? null]);
    const orderKey = JSON.stringify([...identity, String(request.serial ?? 0).padStart(16, '0')]);
    return {
      logicalKey, orderKey, hostKey: hostAddress, sourceKey: sourceAddress, namedRule,
      pack, descriptor: entry?.descriptor ?? stableSerialize(pack),
      snapshot: {
        source: freezeCopy(source), host: freezeCopy(host), scope: this.scope,
        packId: pack.id, mountEntityId: host.id, serial: request.serial,
      },
    };
  }

  /** A direct grant has its own lifetime and is never swept by owned-source reconciliation. */
  mount(request: AffectorBindRequest, reason: AffectorProjectionReason = 'normal'): AffectorInstance {
    this.syncScope();
    const binding = this.compile(request);
    const id = this.byLogical.get(binding.logicalKey);
    const existing = id ? this.instances.get(id) : undefined;
    if (existing) {
      if (existing.bind.descriptor !== binding.descriptor) throw new Error('AffectorSourceRuleConflict');
      return existing.view;
    }
    const change = this.addMount(binding, false, reason);
    this.publish([change]);
    return change.after!.view;
  }

  /** Named or inline wearable validation also runs before runtime source reconciliation. */
  validateUnrewarded(rule: AffectorPackRef): void {
    const pack = typeof rule === 'string' ? this.packs.get(rule)?.pack : rule;
    if (!pack) throw new Error(`UnboundAffectorRule:${rule}`);
    validateWearableAffectorRule(pack);
    this.owned?.validate?.(pack);
  }

  unmount(id: MountId, reason = 'unmounted'): MountRemoval {
    const previous = this.instances.get(id);
    if (!previous) {
      try {
        const decoded: unknown = JSON.parse(id);
        if (Array.isArray(decoded) && decoded[0] === this.scope.instanceId && decoded[1] === this.scope.mountEpoch) {
          return 'already-removed';
        }
      } catch { /* foreign opaque mount */ }
      return 'stale-scope';
    }
    this.remember(id);
    this.unindex(previous);
    this.publish([{ before: previous, after: undefined, enters: [], reason }]);
    return 'removed';
  }

  revokeSource(source: AffectorSourceKey, reason = 'source revoked'): number {
    const key = sourceKey(source);
    const previousPending = this.pendingTimed;
    this.pendingTimed = this.pendingTimed.filter(row => sourceKey(row.source) !== key);
    const removed: Change[] = [];
    for (const id of this.sorted(this.bySource.get(sourceKey(source)) ?? [])) {
      const before = this.instances.get(id)!;
      this.remember(id);
      this.unindex(before);
      removed.push({ before, after: undefined, enters: [], reason });
    }
    this.publish(removed);
    return removed.length + previousPending.length - this.pendingTimed.length;
  }

  private indexTimed(mount: Mounted): void {
    if (!mount.timed) return;
    const id = mount.view.instanceId;
    this.timedMounts.add(id);
    addIndex(this.timedByStack, timedAffectorStackKey(mount.timed), id);
    const end = mount.timed.endExclusive;
    if (end !== null) {
      const bucket = this.timedByEnd.get(end) ?? new Set<MountId>();
      bucket.add(id);
      this.timedByEnd.set(end, bucket);
    }
  }

  private unindexTimed(mount: Mounted): void {
    if (!mount.timed) return;
    const id = mount.view.instanceId;
    this.timedMounts.delete(id);
    removeIndex(this.timedByStack, timedAffectorStackKey(mount.timed), id);
    const end = mount.timed.endExclusive;
    if (end !== null) {
      const bucket = this.timedByEnd.get(end);
      bucket?.delete(id);
      if (bucket?.size === 0) this.timedByEnd.delete(end);
    }
  }

  private refreshTimed(mount: Mounted, grant: EffectiveTimedAffector): void {
    const id = mount.view.instanceId;
    this.remember(id);
    const after = { ...mount, timed: freezeCopy(grant) };
    this.unindexTimed(mount);
    this.instances.set(id, after);
    this.indexTimed(after);
  }

  private grantOwnerPresent(request: TimedAffectorRequest): boolean {
    return request.terms.binding !== 'requiresOwner' || this.owned?.hasTimedOwner?.(request.source, request.host) === true;
  }

  private withdrawLostTimedOwners(selectors: readonly AffectorOwnerSelector[]): Change[] {
    const losesOwner = (request: TimedAffectorRequest) =>
      request.terms.binding === 'requiresOwner' && selectAffectorOwner(selectors, request.source, request.host)
      && !this.grantOwnerPresent(request);
    this.pendingTimed = this.pendingTimed.filter(request => !losesOwner(request));
    const changes: Change[] = [];
    for (const id of [...this.timedMounts]) {
      const record = this.instances.get(id)!;
      if (!losesOwner(record.timed!)) continue;
      this.remember(id);
      this.unindex(record);
      changes.push({ before: record, after: undefined, enters: [], reason: 'timed grant owner lost' });
    }
    return changes;
  }

  /** Checks a possible grant without consuming a serial, mounting or modifying a ledger. */
  prepareTimedGrant(input: TimedAffectorRequest): Readonly<{ request: TimedAffectorRequest; startsAt: number; ruleSignature: string }> {
    if (!this.draft || this.scope.world.kind !== 'init') throw new Error('TimedGrantRequiresActiveFrameContext');
    const initId = this.scope.world.initId;
    const request = validateTimedAffectorRequest(input, initId);
    const rule = this.packs.get(request.rule)?.pack;
    if (!rule) throw new Error(`UnboundAffectorRule:${request.rule}`);
    assertTimedRuleTargets(rule, request.target);
    this.owned?.validateTimedBinding?.(request, initId);
    if (!this.grantOwnerPresent(request)) throw new Error('TimedGrantOwnerUnavailable');
    const startsAt = checkedFrameAdd(checkedFrame(this.state?.totalFrames, 'totalFrames'), 1);
    endOfGrant(startsAt, request.terms.duration);
    return { request, startsAt, ruleSignature: timedRuleSignature(rule) };
  }

  /** Only a domain command may accept a request; it doesn't mount or increment the frame. */
  queueTimedGrant(input: TimedAffectorRequest): number {
    const { request, ruleSignature } = this.prepareTimedGrant(input);
    const nextSerial = checkedFrameAdd(this.nextTimedSerial, 1, 'nextTimedSerial');
    const grant: QueuedTimedAffector = { ...request, serial: this.nextTimedSerial, ruleSignature };
    const key = timedAffectorStackKey(grant);
    for (const id of this.timedByStack.get(key) ?? []) {
      assertMatchingTimedTerms(this.instances.get(id)!.timed!, grant);
    }
    for (const pending of this.pendingTimed) {
      if (timedAffectorStackKey(pending) === key) assertMatchingTimedTerms(pending, grant);
    }
    this.pendingTimed = [...this.pendingTimed, freezeCopy(grant)];
    this.nextTimedSerial = nextSerial;
    return grant.serial;
  }

  /** Frame phase 1: plan every transition, then update the only live mount set exactly once. */
  openTimedFrame(frame: number): TimedAffectorTransition {
    if (!this.draft || this.scope.world.kind !== 'init' || this.state?.totalFrames !== frame) {
      throw new Error('TimedGrantFrameOutOfScope');
    }
    checkedFrame(frame);
    if (this.frameOpened) throw new Error('TimedFrameAlreadyOpened');
    this.frameOpened = true;
    const initId = this.scope.world.initId;
    const expired = new Set(this.timedByEnd.get(frame) ?? []);
    const requests = this.pendingTimed;
    this.pendingTimed = [];
    type Planned = { mount?: Mounted; grant: EffectiveTimedAffector };
    const groups = new Map<string, Planned[]>();
    const results: Array<TimedAffectorTransition['requests'][number]> = [];
    const resultIndex = new Map<number, number>();
    const bought = new Map<number, Binding>();

    for (const request of requests) {
      const rule = this.packs.get(request.rule)?.pack;
      if (!rule || timedRuleSignature(rule) !== request.ruleSignature) throw new Error(`MissingOrChangedTimedRule:${request.rule}`);
      this.owned?.validateTimedBinding?.(request, initId);
      resultIndex.set(request.serial, results.length);
      if (!this.grantOwnerPresent(request)) {
        results.push({ serial: request.serial, status: 'owner-lost' });
        continue;
      }
      const key = timedAffectorStackKey(request);
      const prior = groups.get(key) ?? [...(this.timedByStack.get(key) ?? [])].flatMap((id): Planned[] => {
        const mount = this.instances.get(id);
        return !mount?.timed || expired.has(id) ? [] : [{ mount, grant: mount.timed }];
      });
      for (const entry of prior) assertMatchingTimedTerms(entry.grant, request);
      const endExclusive = endOfGrant(frame, request.terms.duration);
      const grant: EffectiveTimedAffector = { ...request, endExclusive };
      if (request.terms.policy === 'refresh' && prior.length) {
        const first = prior[0];
        const updated = { ...first.grant, endExclusive, terms: request.terms };
        groups.set(key, [{ mount: first.mount, grant: updated }]);
        results.push({
          serial: request.serial, status: first.grant.endExclusive === endExclusive ? 'unchanged' : 'refreshed',
          effectiveSerial: first.grant.serial,
        });
        continue;
      }
      bought.set(request.serial, this.compile({
        source: request.source, host: request.host, rule: request.rule, serial: request.serial,
      }));
      if (request.terms.policy === 'replace') {
        for (const previous of prior) if (!previous.mount) {
          const at = resultIndex.get(previous.grant.serial)!;
          results[at] = { serial: previous.grant.serial, status: 'superseded-before-open', effectiveSerial: request.serial };
        }
        groups.set(key, [{ grant }]);
      } else {
        groups.set(key, [...prior, { grant }]);
      }
      results.push({ serial: request.serial, status: 'attached', effectiveSerial: request.serial });
    }

    const changes: Change[] = [];
    const expiration = [...expired].map(id => this.instances.get(id)!).filter(record => record.timed?.endExclusive === frame)
      .sort((a, b) => a.timed!.serial - b.timed!.serial);
    const withdraw = (record: Mounted, reason: string) => {
      this.remember(record.view.instanceId);
      this.unindex(record);
      changes.push({ before: record, after: undefined, enters: [], reason });
    };
    for (const record of expiration) withdraw(record, 'timed grant expired');
    const additions: EffectiveTimedAffector[] = [];
    for (const [key, planned] of groups) {
      const keep = new Set(planned.flatMap(row => row.mount ? [row.mount.view.instanceId] : []));
      for (const id of [...(this.timedByStack.get(key) ?? [])]) {
        if (!keep.has(id)) withdraw(this.instances.get(id)!, 'timed grant replaced');
      }
      for (const row of planned) {
        if (!row.mount) additions.push(row.grant);
        else if (row.mount.timed !== row.grant) this.refreshTimed(row.mount, row.grant);
      }
    }
    for (const grant of additions.sort((a, b) => a.serial - b.serial)) {
      changes.push(this.addMount(bought.get(grant.serial)!, false, 'restore', freezeCopy(grant)));
    }
    // Redirect replacement chains to the actually attached request.
    const resolved = results.map(result => {
      if (result.status !== 'superseded-before-open') return result;
      let successor = results[resultIndex.get(result.effectiveSerial!)!];
      while (successor.status === 'superseded-before-open') successor = results[resultIndex.get(successor.effectiveSerial!)!];
      return { ...result, effectiveSerial: successor.effectiveSerial };
    });
    this.publish(changes);
    return { frame, expired: expiration.map(record => record.timed!.serial), requests: resolved };
  }

  captureTimedEffects(totalFrames: number): SavedTimedAffectorEffects {
    if (this.draft) throw new Error('CannotCaptureUncommittedTimedGrants');
    const first = checkedFrameAdd(totalFrames, 1, 'totalFrames');
    const rows = [...this.timedMounts].map(id => {
      const { endExclusive, ...grant } = this.instances.get(id)!.timed!;
      const remainingFrames = endExclusive === null ? null : checkedFrame(endExclusive - first, 'remainingFrames');
      return { ...grant, remainingFrames };
    }).sort((a, b) => a.serial - b.serial);
    return freezeCopy({ nextSerial: this.nextTimedSerial, rows, pending: this.pendingTimed });
  }

  restoreTimedEffects(input: TimedAffectorRestorePlan): void {
    if (!isPreparedTimedAffectorRestore(input) || this.draft || this.timedMounts.size || this.pendingTimed.length
      || this.scope.world.kind !== 'init' || input.initId !== this.scope.world.initId
      || input.totalFrames !== this.state?.totalFrames) throw new Error('TimedRestoreOutsideCandidate');
    const checked = input.rows.map(grant => {
      const rule = this.packs.get(grant.rule)?.pack;
      if (!rule || timedRuleSignature(rule) !== grant.ruleSignature) throw new Error(`MissingOrChangedTimedRule:${grant.rule}`);
      assertTimedRuleTargets(rule, grant.target);
      this.owned?.validateTimedBinding?.(grant, input.initId);
      if (!this.grantOwnerPresent(grant)) throw new Error('TimedRestoreOwnerUnavailable');
      return [grant, this.compile({ source: grant.source, host: grant.host, rule: grant.rule, serial: grant.serial })] as const;
    });
    this.nextTimedSerial = input.nextSerial;
    this.pendingTimed = freezeCopy(input.pending);
    this.publish(checked.map(([grant, binding]) => this.addMount(binding, false, 'restore', freezeCopy(grant))));
  }

  prepareTimedRestore(raw: unknown, initId: string, totalFrames: number,
    hasProposedOwner?: (source: AffectorSourceKey, host: AffectorHostRef) => boolean): TimedAffectorRestorePlan {
    return decodeTimedAffectorEffects(raw, {
      initId, totalFrames, resolveRule: id => this.packs.get(id)?.pack,
      validateBinding: request => {
        this.owned?.validateTimedBinding?.(request, initId);
        if (request.terms.binding === 'requiresOwner'
          && !(hasProposedOwner ? hasProposedOwner(request.source, request.host) : this.grantOwnerPresent(request))) {
          throw new Error('TimedRestoreOwnerUnavailable');
        }
      },
    });
  }

  private remember(id: MountId): void {
    if (this.draft && !this.draft.has(id)) this.draft.set(id, this.instances.get(id));
  }

  private evaluate(binding: Binding): readonly string[] {
    const state = this.state!;
    return binding.pack.entries
      .filter(entry => !entry.condition || this.conditions.evaluateGroup(entry.condition, state))
      .map(entry => entry.id);
  }

  private record(binding: Binding, id: MountId, activeEntryIds: readonly string[], owned: boolean, timed?: EffectiveTimedAffector): Mounted {
    const active = new Set(activeEntryIds);
    const ticks = binding.pack.entries.flatMap(entry => active.has(entry.id) && entry.perTickEffects?.length ? [entry.perTickEffects] : []);
    return {
      bind: binding, owned, active, ticks, timed,
      view: Object.freeze({
        ...binding.snapshot, instanceId: id, state: active.size ? 'Active' : 'Latent',
        activeEntryIds: Object.freeze(activeEntryIds),
      }),
    };
  }

  private addMount(binding: Binding, owned: boolean, reason: AffectorProjectionReason, timed?: EffectiveTimedAffector): Change {
    if (!Number.isSafeInteger(this.nextMount)) throw new Error('AffectorMountIdentityExhausted');
    const id = JSON.stringify([this.scope.instanceId, this.scope.mountEpoch, this.nextMount++]) as MountId;
    const after = this.record(binding, id, this.evaluate(binding), owned, timed);
    this.remember(id);
    this.index(after);
    return { before: undefined, after, enters: this.enterEffects(after, reason), reason };
  }

  private refresh(previous: Mounted, reason: AffectorProjectionReason): Change | undefined {
    const ids = this.evaluate(previous.bind);
    if (sameIds(previous.view.activeEntryIds, ids)) return;
    const after = this.record(previous.bind, previous.view.instanceId, ids, previous.owned, previous.timed);
    this.remember(previous.view.instanceId);
    this.instances.set(previous.view.instanceId, after);
    this.setActivity(after);
    return { before: previous, after, enters: previous.view.state === 'Latent' ? this.enterEffects(after, reason) : [], reason };
  }

  private enterEffects(after: Mounted, reason: AffectorProjectionReason): Effect[] {
    return reason === 'normal' && after.view.state === 'Active'
      ? after.bind.pack.entries.filter(entry => after.active.has(entry.id))
        .flatMap(entry => entry.effects.filter(effect => !DECLARATIVE_EFFECT_OPS.has(effect.op)))
      : [];
  }

  private setActivity(record: Mounted): void {
    const id = record.view.instanceId;
    if (record.view.state === 'Active') this.active.add(id);
    else this.active.delete(id);
    if (record.ticks.length) this.perTick.add(id);
    else this.perTick.delete(id);
    this.maxLevelOverridesCache = undefined;
  }

  private index(record: Mounted): void {
    const id = record.view.instanceId;
    this.instances.set(id, record);
    this.byLogical.set(record.bind.logicalKey, id);
    addIndex(this.bySource, record.bind.sourceKey, id);
    addIndex(this.byHost, record.bind.hostKey, id);
    addIndex(this.byFamily, record.view.source.family, id);
    for (const entry of record.bind.pack.entries) {
      if (this.condDeps.register(id, entry.condition)) this.polling.add(id);
    }
    this.indexTimed(record);
    this.setActivity(record);
  }

  private unindex(record: Mounted): void {
    const id = record.view.instanceId;
    this.instances.delete(id);
    this.byLogical.delete(record.bind.logicalKey);
    removeIndex(this.bySource, record.bind.sourceKey, id);
    removeIndex(this.byHost, record.bind.hostKey, id);
    removeIndex(this.byFamily, record.view.source.family, id);
    this.condDeps.unregister(id);
    this.polling.delete(id);
    this.active.delete(id);
    this.perTick.delete(id);
    this.unindexTimed(record);
    this.maxLevelOverridesCache = undefined;
  }

  private sorted(ids: Iterable<MountId>): MountId[] {
    return [...ids].sort((a, b) => compareKey(this.instances.get(a)!.bind.orderKey, this.instances.get(b)!.bind.orderKey));
  }

  private publish(changes: readonly Change[]): void {
    if (!changes.length) return;
    const ids = [...new Set(changes.map(change => (change.after ?? change.before)!.view.instanceId))];
    this.projection?.(ids);
    if (this.closed) return;
    this.eventBus.emit({ type: 'affectorRuntimeChanged', instanceIds: ids });
    for (const change of changes) {
      const before = change.before?.view;
      const after = change.after?.view;
      if (after && this.instances.get(after.instanceId) !== change.after) continue;
      if (change.enters.length) this.apply([...change.enters]);
      if (after && this.instances.get(after.instanceId) !== change.after) continue;
      if (before && !after) {
        this.eventBus.emit({ type: 'affectorStateChanged', instanceId: before.instanceId, oldState: before.state, newState: 'Removed' });
        this.eventBus.emit({ type: 'affectorUnmounted', instanceId: before.instanceId, reason: change.reason });
      } else if (after) {
        const oldState = before?.state ?? 'Latent';
        if (after.state !== oldState) this.eventBus.emit({ type: 'affectorStateChanged', instanceId: after.instanceId, oldState, newState: after.state });
        if (!sameIds(before?.activeEntryIds ?? [], after.activeEntryIds)) this.eventBus.emit({ type: 'affectorEntriesChanged', instanceId: after.instanceId });
        if (!before) this.eventBus.emit({ type: 'affectorMounted', instanceId: after.instanceId, packId: after.packId, mountEntityId: after.mountEntityId });
      }
    }
  }

  private apply(effects: Effect[]): void {
    if (this.effects) this.effects.applyEffects(effects);
    else this.mutations.applyEffects(effects);
  }

  recheck(id: MountId, reason: AffectorProjectionReason = 'normal'): AffectorState | null {
    const current = this.instances.get(id);
    if (!current || !this.state) return null;
    const change = this.refresh(current, reason);
    if (change) this.publish([change]);
    return this.instances.get(id)?.view.state ?? null;
  }

  recheckAll(reason: AffectorProjectionReason = 'normal'): void {
    for (const id of this.sorted(this.instances.keys())) this.recheck(id, reason);
  }

  recheckPollingConditions(): void {
    for (const id of this.sorted(this.polling)) this.recheck(id);
  }

  applyActiveEffects(): void {
    if (!this.state) return;
    this.recheckPollingConditions();
    const batches = this.sorted(this.perTick).map(id => this.instances.get(id)!);
    for (const record of batches) for (const batch of record.ticks) {
      if (!this.instances.get(record.view.instanceId)?.ticks.includes(batch)) continue;
      this.apply([...batch]);
    }
  }

  getInstance(instanceId: string): AffectorInstance | undefined {
    return this.instances.get(instanceId as MountId)?.view;
  }
  getSourceMounts(source: AffectorSourceKey): readonly AffectorInstance[] {
    return this.sorted(this.bySource.get(sourceKey(source)) ?? []).map(id => this.instances.get(id)!.view);
  }
  getPack(ref: AffectorPackRef): AffectorPackDef | undefined {
    return typeof ref === 'string' ? this.packs.get(ref)?.pack : ref;
  }
  getMountPack(instanceId: string): AffectorPackDef | undefined {
    return this.instances.get(instanceId as MountId)?.bind.pack;
  }
  getMountOrder(instanceId: string): string {
    return this.instances.get(instanceId as MountId)?.bind.orderKey ?? '';
  }
  getPacks(): readonly AffectorPackDef[] {
    return this.packsSnapshot ??= Object.freeze([...this.packs.values()].map(value => value.pack));
  }
  getPacksRevision(): number { return this.packsRevision; }
  getActiveInstances(): AffectorInstance[] { return this.sorted(this.active).map(id => this.instances.get(id)!.view); }

  getActiveServiceCapabilities(): ReadonlyMap<string, readonly string[]> {
    const sources = new Map<string, string[]>();
    for (const id of this.sorted(this.active)) {
      const mounted = this.instances.get(id)!;
      for (const grant of mounted.bind.pack.capabilities ?? []) {
        if (grant.kind !== 'service' || grant.mode !== 'enable' || !grant.id) continue;
        const list = sources.get(grant.id) ?? [];
        list.push(id);
        sources.set(grant.id, list);
      }
    }
    return sources;
  }

  getActiveGraphCapabilities(): ReadonlySet<string> {
    return new Set(this.getActiveGraphCapabilitySources().keys());
  }

  getActiveGraphCapabilitySources(): ReadonlyMap<string, readonly {
    nodeId: string; instanceId: string; packId: string; mountEntityId: string;
  }[]> {
    const sources = new Map<string, Array<{ nodeId: string; instanceId: string; packId: string; mountEntityId: string }>>();
    for (const id of this.sorted(this.active)) {
      const { bind, view } = this.instances.get(id)!;
      for (const grant of bind.pack.capabilities ?? []) {
        if (grant.kind !== 'graph' || grant.mode !== 'enable' || !grant.graphId || !grant.nodeId) continue;
        const list = sources.get(grant.graphId) ?? [];
        list.push({ nodeId: grant.nodeId, instanceId: id, packId: view.packId, mountEntityId: view.host.id });
        sources.set(grant.graphId, list);
      }
    }
    return sources;
  }

  getActiveAreaConnections(): ActiveAreaConnection[] {
    const result: ActiveAreaConnection[] = [];
    for (const id of this.sorted(this.active)) {
      const { bind, view, active } = this.instances.get(id)!;
      for (const entry of bind.pack.entries) if (active.has(entry.id)) {
        for (const edge of entry.areaConnections ?? []) result.push({
          ...edge, source: { instanceId: id, packId: view.packId, entryId: entry.id, mountEntityId: view.host.id },
        });
      }
    }
    return result;
  }

  getActiveAreaTransitNetworks(): readonly AreaTransitNetworkDef[] {
    const result: AreaTransitNetworkDef[] = [];
    for (const id of this.sorted(this.active)) {
      const { bind, active } = this.instances.get(id)!;
      for (const entry of bind.pack.entries) if (active.has(entry.id)) result.push(...entry.areaTransitNetworks ?? []);
    }
    return result;
  }

  getSpotMaxLevelOverrides(): { lifted: ReadonlySet<SpotId>; maxLevels: ReadonlyMap<SpotId, number> } {
    if (!this.maxLevelOverridesCache) {
      const lifted = new Set<SpotId>();
      const maxLevels = new Map<SpotId, number>();
      for (const id of this.active) {
        const { bind, active } = this.instances.get(id)!;
        for (const entry of bind.pack.entries) if (active.has(entry.id)) {
          for (const effect of entry.effects) {
            if (effect.op === 'removeSpotMaxLevel') lifted.add(effect.target);
            if (effect.op === 'setSpotMaxLevel') {
              const level = Number(effect.value);
              if (level > (maxLevels.get(effect.target) ?? 0)) maxLevels.set(effect.target, level);
            }
          }
        }
      }
      for (const id of lifted) maxLevels.delete(id);
      this.maxLevelOverridesCache = { lifted, maxLevels };
    }
    return { lifted: new Set(this.maxLevelOverridesCache.lifted), maxLevels: new Map(this.maxLevelOverridesCache.maxLevels) };
  }

  getFlowResources(): readonly string[] {
    const resourceIds = new Set(this.owned?.flowResources?.());
    const collect = (pack: AffectorPackDef): void => {
      for (const entry of pack.entries) for (const flow of entry.flows ?? []) resourceIds.add(flow.resource);
    };
    for (const definition of this.packs.values()) collect(definition.pack);
    for (const mounted of this.instances.values()) collect(mounted.bind.pack);
    return [...resourceIds];
  }
}
