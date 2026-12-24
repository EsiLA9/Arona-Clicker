import type { WitnessWriter } from '../contracts/witness';
import { type EngineWitness, witnessNumber } from '../core/engine-witness';
import type { TriggerDef, TriggerEventDef, TriggerEventKind } from '../types/trigger';
import type { GameEvent } from '../types/events';
import type { Condition, ConditionGroup } from '../contracts/expression';
import type { Effect } from '../contracts/effect';
import type { EffectExecutionContext } from '../contracts/effect-runtime';
import type { TriggerState } from '../contracts/state-query';
import { EventBus } from '../core/event-bus';
import { stableSerialize } from '../core/anonymous-id';

export const GLOBAL_TRIGGER_GROUP = 'global';

export const ON_KIND_TO_EVENT: Record<TriggerEventKind, GameEvent['type']> = {
  tick: 'tick', resource: 'resourceChanged', spotLevel: 'spotLevelChanged', item: 'itemCollected',
  story: 'storyCompleted', init: 'initEntered', area: 'areaEntered', shop: 'shopPurchased',
  character: 'characterAcquired', cultivated: 'characterProgressChanged',
};

export type RegistrationKey = string;
export type RegistrationToken = number;
export type RegistrationGroup = string;
export type TriggerRuntimeTag = string;
export type TriggerRuntimeAction = { kind: 'reveal' | 'milestone'; handle: string };
export type TriggerRuntimeActionResult = { kind: 'success' } | { kind: 'not-committed' };
export type TriggerRuntimeActionHandler = (action: TriggerRuntimeAction, witness?: WitnessWriter) => TriggerRuntimeActionResult;
export type TriggerOrigin =
  | Readonly<{ kind: 'global'; id: string; order: number }>
  | Readonly<{ kind: 'init'; initId: string; id: string; order: number }>
  | Readonly<{ kind: 'reaction'; entryId: string; id: string; order: number }>
  | Readonly<{ kind: 'watch'; domain: 'reveal' | 'milestone'; subject: string; wake: number }>;

export interface RegistrationTicket {
  readonly instance: number;
  readonly world: string | undefined;
  readonly epoch: number;
  readonly key: RegistrationKey;
  readonly token: RegistrationToken;
}

export interface TriggerRegistrationRequest {
  readonly key: RegistrationKey;
  readonly triggerId: string;
  readonly def: TriggerDef;
  readonly tags: ReadonlySet<TriggerRuntimeTag>;
  readonly group?: RegistrationGroup;
  readonly origin?: TriggerOrigin;
  /** Product-injected behavior, never part of TriggerDef author input. */
  readonly action?: TriggerRuntimeAction;
}

type Registration = TriggerRegistrationRequest & {
  readonly token: RegistrationToken;
  readonly eventType: GameEvent['type'];
  readonly definition: TriggerDef & { once: boolean };
  readonly origin: TriggerOrigin;
  readonly descriptor: string;
  readonly onceKey?: string;
};

function detached<T>(value: T): T {
  if (!value || typeof value !== 'object') return value;
  return Object.freeze(Array.isArray(value) ? value.map(detached)
    : Object.fromEntries(Object.entries(value).map(([key, item]) => [key, detached(item)]))) as T;
}

function indexAdd<K>(map: Map<K, Set<string>>, key: K, value: string): void {
  const subset = map.get(key) ?? new Set();
  subset.add(value);
  map.set(key, subset);
}
function indexRemove<K>(map: Map<K, Set<string>>, key: K, value: string): void {
  const subset = map.get(key);
  subset?.delete(value);
  if (subset?.size === 0) map.delete(key);
}
function cmp(a: string, b: string): number { return a < b ? -1 : a > b ? 1 : 0; }
function rank(origin: TriggerOrigin): number {
  return origin.kind === 'global' ? 0 : origin.kind === 'init' ? 1 : origin.kind === 'reaction' ? 2 : origin.domain === 'reveal' ? 3 : 4;
}
function compareOrigins(a: Registration, b: Registration): number {
  const x = a.origin; const y = b.origin;
  const byRank = rank(x) - rank(y);
  if (byRank) return byRank;
  if (x.kind === 'watch' && y.kind === 'watch') return cmp(x.subject, y.subject) || x.wake - y.wake;
  if (x.kind !== 'watch' && y.kind !== 'watch') return x.order - y.order || cmp(a.key, b.key);
  return cmp(a.key, b.key);
}
function originKey(origin: TriggerOrigin): readonly (string | number)[] {
  switch (origin.kind) {
    case 'global': return ['global', origin.id];
    case 'init': return ['init', origin.initId, origin.id];
    case 'reaction': return ['reaction', origin.entryId, origin.id];
    case 'watch': return ['watch', origin.domain, origin.subject, origin.wake];
  }
}

export function validateTriggerDefinition(def: TriggerDef): void {
  if (!def.id?.trim()) throw new Error('TriggerMissingId');
  if (def.once !== undefined && typeof def.once !== 'boolean') throw new Error(`TriggerInvalidOnce:${def.id}`);
  if (!def.on || !Object.prototype.hasOwnProperty.call(ON_KIND_TO_EVENT, def.on.kind)) throw new Error(`TriggerUnknownEvent:${def.id}`);
  if (def.on.kind === 'tick' && def.on.every !== undefined && (!Number.isSafeInteger(def.on.every) || def.on.every < 1)) {
    throw new Error(`TriggerInvalidEvery:${def.id}`);
  }
  if (def.on.kind === 'cultivated' && def.on.cultivation !== undefined
   && def.on.cultivation !== 'exp' && def.on.cultivation !== 'star') throw new Error(`TriggerInvalidCultivation:${def.id}`);
  for (const [key, value] of Object.entries(def.on)) {
    if (key !== 'kind' && key !== 'every' && value !== undefined && (typeof value !== 'string' || !value.trim())) {
      throw new Error(`TriggerInvalidSelector:${def.id}:${key}`);
    }
  }
  if (!Array.isArray(def.effects)) throw new Error(`TriggerInvalidEffects:${def.id}`);
}

let instanceCounter = 0;

export class TriggerSystem {
  private readonly instance = ++instanceCounter;
  private readonly registrations = new Map<RegistrationKey, Registration>();
  private readonly groups = new Map<RegistrationGroup, Set<RegistrationKey>>();
  private readonly byType = new Map<GameEvent['type'], Set<RegistrationKey>>();
  private readonly byTag = new Map<TriggerRuntimeTag, Set<RegistrationKey>>();
  private readonly unsubscribe: Array<() => void>;
  private readonly orderedByType = new Map<GameEvent['type'], readonly Registration[]>();
  private nextRegistrationToken = 1;
  private snapshot: readonly TriggerDef[] | undefined;
  private revision = 0;
  private boundState: TriggerState | undefined;
  private readState?: () => TriggerState;
  private readEpoch?: () => number;
  private runtimeActionHandler: TriggerRuntimeActionHandler | null = null;
  private readonly onceReservations = new Set<string>();
  private draft?: Map<string, Registration | undefined>;
  private closed = false;

  constructor(
    private readonly bus: EventBus,
    private readonly conditions: { evaluateExpr(condition: Condition | ConditionGroup, state: TriggerState, witness?: WitnessWriter): boolean },
    private readonly effects: { applyEffects(effects: readonly Effect[], context: EffectExecutionContext, witness?: WitnessWriter): void },
    private readonly witness?: EngineWitness,
  ) {
    this.unsubscribe = [...new Set(Object.values(ON_KIND_TO_EVENT))].map(type =>
      bus.onRuleSnapshot(type, event => this.capture(event)));
  }

  setState(state: TriggerState): void { this.boundState = state; }
  private writeOnce?: (key: string) => boolean;

  setStateReader(read: () => TriggerState): void { this.readState = read; }
  setOnceWriter(write: (key: string) => boolean): void { this.writeOnce = write; }
  setScopeEpoch(read: () => number): void { this.readEpoch = read; }
  private get state(): TriggerState | undefined { return this.readState?.() ?? this.boundState; }

  setRuntimeActionHandler(handler: TriggerRuntimeActionHandler | null): void { this.runtimeActionHandler = handler; }

  /** Before assignment, remember just the original ticket for every touched key. */
  beginRegistrationDraft(): { commit(): void; rollback(): void } {
    if (this.draft || this.closed) throw new Error('TriggerDraftUnavailable');
    const changes = new Map<string, Registration | undefined>();
    const revision = this.revision;
    const snapshot = this.snapshot;
    this.draft = changes;
    const close = () => {
      if (this.draft !== changes) throw new Error('TriggerDraftClosed');
      this.draft = undefined;
    };
    return {
      commit: close,
      rollback: () => {
        close();
        for (const key of changes.keys()) {
          const current = this.registrations.get(key);
          if (current) this.unindex(current);
        }
        for (const before of changes.values()) if (before) this.index(before);
        this.revision = revision;
        this.snapshot = snapshot;
      },
    };
  }

  private remember(key: string): void {
    if (this.draft && !this.draft.has(key)) this.draft.set(key, this.registrations.get(key));
  }

  /** Only the effective, already ordered top-level records reach this method. */
  load(definitions: readonly TriggerDef[]): void {
    const seen = new Set<string>();
    for (const definition of definitions) {
      validateTriggerDefinition(definition);
      if (seen.has(definition.id)) throw new Error(`TriggerRepeatedEffectiveKey:${definition.id}`);
      seen.add(definition.id);
    }
    for (const [order, definition] of definitions.entries()) {
      this.mountForOrigin(definition, { kind: 'global', id: definition.id, order }, GLOBAL_TRIGGER_GROUP);
    }
  }

  mountForOrigin(def: TriggerDef, origin: Exclude<TriggerOrigin, { kind: 'watch' }>, group?: string): RegistrationTicket {
    const key = JSON.stringify(originKey(origin));
    const token = this.register({ key, triggerId: def.id, def, tags: new Set(), origin, group });
    return this.ticket(key, token);
  }

  mount(def: TriggerDef, group: string): void {
    // Product local owners are being migrated to mountForOrigin; preserve typed parent here during the cut.
    this.mountForOrigin(def, { kind: 'reaction', entryId: group, id: def.id, order: 0 }, group);
  }

  register(request: TriggerRegistrationRequest): RegistrationToken {
    if (this.closed) throw new Error('TriggerDisposed');
    if (!request.key?.trim() || !request.triggerId?.trim() || request.def.id !== request.triggerId) throw new Error('TriggerInvalidRegistration');
    validateTriggerDefinition(request.def);
    const origin = detached(request.origin ?? (request.action
      ? { kind: 'watch', domain: request.action.kind, subject: request.triggerId, wake: 0 } as const
      : { kind: 'global', id: request.triggerId, order: this.nextRegistrationToken } as const));
    if (request.action && (origin.kind !== 'watch' || origin.domain !== request.action.kind || request.def.once !== false || request.def.effects.length)) {
      throw new Error('TriggerInternalActionMustRemainDomainOwned');
    }
    const tags = new Set([...request.tags].sort());
    const definition = detached({ ...request.def, once: request.def.once ?? true });
    const descriptor = stableSerialize({ key: request.key, triggerId: request.triggerId,
      definition, tags: [...tags], origin, group: request.group, action: request.action });
    const existing = this.registrations.get(request.key);
    if (existing) {
      if (existing.descriptor !== descriptor) throw new Error(`TriggerRegistrationKeyConflict:${request.key}`);
      return existing.token;
    }
    if (!Number.isSafeInteger(this.nextRegistrationToken)) throw new Error('TriggerRegistrationTokensExhausted');
    const record: Registration = {
      ...request, def: definition, definition, tags, origin, token: this.nextRegistrationToken++,
      eventType: ON_KIND_TO_EVENT[definition.on.kind], action: request.action ? detached(request.action) : undefined,
      descriptor, onceKey: definition.once ? JSON.stringify(['trigger', ...originKey(origin)]) : undefined,
    };
    this.remember(request.key);
    this.index(record);
    this.invalidate();
    return record.token;
  }

  private index(record: Registration): void {
    this.orderedByType.delete(record.eventType);
    this.registrations.set(record.key, record);
    indexAdd(this.byType, record.eventType, record.key);
    if (record.group) indexAdd(this.groups, record.group, record.key);
    for (const tag of record.tags) indexAdd(this.byTag, tag, record.key);
  }

  private unindex(record: Registration): void {
    this.orderedByType.delete(record.eventType);
    this.registrations.delete(record.key);
    indexRemove(this.byType, record.eventType, record.key);
    if (record.group) indexRemove(this.groups, record.group, record.key);
    for (const tag of record.tags) indexRemove(this.byTag, tag, record.key);
  }

  private invalidate(): void { this.revision += 1; this.snapshot = undefined; }

  private ticket(key: string, token: number): RegistrationTicket {
    return Object.freeze({ key, token, instance: this.instance, world: this.state?.activeInit, epoch: this.readEpoch?.() ?? 0 });
  }

  ticketOf(key: RegistrationKey): RegistrationTicket | undefined {
    const record = this.registrations.get(key);
    return record ? this.ticket(key, record.token) : undefined;
  }

  withdrawTicket(ticket: RegistrationTicket): boolean {
    return this.isCurrent(ticket) ? this.withdraw(ticket.key) : false;
  }

  /** Synchronous owner teardown (including world switch); always require the exact installed token. */
  withdrawOwnedWatch(ticket: RegistrationTicket): boolean {
    const current = this.registrations.get(ticket.key);
    return ticket.instance === this.instance && current?.token === ticket.token && current.origin.kind === 'watch'
      ? this.withdraw(ticket.key) : false;
  }

  private isCurrent(ticket: RegistrationTicket): boolean {
    return ticket.instance === this.instance && ticket.world === this.state?.activeInit
      && ticket.epoch === (this.readEpoch?.() ?? 0) && this.registrations.get(ticket.key)?.token === ticket.token;
  }

  /** Source-owned reconciliation, not for late callbacks; callback callers use an exact ticket. */
  withdraw(key: RegistrationKey): boolean {
    const record = this.registrations.get(key);
    if (!record) return false;
    this.remember(key);
    this.unindex(record);
    this.invalidate();
    return true;
  }

  private withdrawKeys(keys: Iterable<RegistrationKey>): number {
    let count = 0;
    for (const key of [...keys]) if (this.withdraw(key)) count++;
    return count;
  }
  unmountGroup(group: string): void { this.withdrawKeys(this.groups.get(group) ?? []); }
  withdrawByTag(tag: TriggerRuntimeTag): number { return this.withdrawKeys(this.byTag.get(tag) ?? []); }
  withdrawByTags(tags: Iterable<TriggerRuntimeTag>): number {
    return this.withdrawKeys(new Set([...tags].flatMap(tag => [...(this.byTag.get(tag) ?? [])])));
  }
  has(id: string): boolean { return [...this.registrations.values()].some(record => record.triggerId === id); }

  commitOnce(key: string): boolean {
    if (this.writeOnce) return this.writeOnce(key);
    const state = this.state;
    if (!state || state.triggersCompleted?.includes(key)) return false;
    state.triggersCompleted = [...(state.triggersCompleted ?? []), key];
    return true;
  }

  clear(): void { this.withdrawKeys(this.registrations.keys()); }
  dispose(): void {
    if (this.closed) return;
    this.closed = true;
    this.clear();
    for (const off of this.unsubscribe) off();
    this.runtimeActionHandler = null;
    this.readState = undefined;
    this.writeOnce = undefined;
    this.boundState = undefined;
  }

  getDefinitions(): readonly TriggerDef[] {
    return this.snapshot ??= Object.freeze([...this.registrations.values()].sort(compareOrigins).map(record => record.definition));
  }
  getDefinitionsRevision(): number { return this.revision; }

  /** Event selection is performed on the original domain payload before maintenance changes anything. */
  private capture(event: GameEvent): (() => void) | undefined {
    const state = this.state;
    const keys = this.byType.get(event.type);
    if (!state || this.closed || !keys?.size) return;
    this.bus.chargeRuleBudget('candidates', keys.size, event.type);
    let ordered = this.orderedByType.get(event.type);
    if (!ordered) this.orderedByType.set(event.type, ordered = [...keys].map(key => this.registrations.get(key)!).sort(compareOrigins));
    const tickets: RegistrationTicket[] = [];
    const names = this.witness?.enabled ? new Map<RegistrationKey, Registration>() : undefined;
    for (const record of ordered) {
      if ((state.activeInit !== '' || record.action) && this.matchesEvent(record.definition.on, event)) {
        tickets.push(this.ticket(record.key, record.token));
        names?.set(record.key, record);
      } else if (this.witness?.enabled) {
        const writer = this.witness.rule(record.triggerId, event.type, this.bus.readWitnessFact());
        if (writer) {
          writer.step({ kind: 'decision', rule: record.triggerId, origin: originKey(record.origin), result: 'selector-missed' });
          writer.step({ kind: 'not-run', reason: 'selector-missed' });
          writer.finish(false);
        }
      }
    }
    if (!tickets.length) return;
    return () => {
      for (const ticket of tickets) {
        const current = this.isCurrent(ticket);
        const record = current ? this.registrations.get(ticket.key) : names?.get(ticket.key);
        if (!record) continue;
        const writer = this.witness?.enabled ? this.witness.rule(record.triggerId, event.type, this.bus.readWitnessFact()) : undefined;
        if (writer && event.type === 'resourceChanged') writer.step({ kind: 'event-value', event: event.type, key: event.resource,
          before: witnessNumber(event.oldValue), after: witnessNumber(event.newValue) });
        const key = record.onceKey;
        const live = this.state!;
        if (!current || key && (this.onceReservations.has(key) || live.triggersCompleted?.includes(key))) {
          if (writer) {
            const reason = !current ? 'stale-ticket' : this.onceReservations.has(key!) ? 'once-reserved' : 'once-completed';
            writer.step({ kind: 'decision', rule: record.triggerId, origin: originKey(record.origin), result: reason });
            writer.step({ kind: 'not-run', reason });
            writer.finish(false);
          }
          continue;
        }
        if (record.definition.condition && !this.conditions.evaluateExpr(record.definition.condition, live, writer)) {
          if (writer) {
            writer.step({ kind: 'decision', rule: record.triggerId, origin: originKey(record.origin), result: 'condition-failed' });
            writer.finish(false);
          }
          continue;
        }
        this.bus.chargeRuleBudget('actions', record.action ? 1 : record.definition.effects.length, record.key);
        if (key) this.onceReservations.add(key);
        try {
          if (writer) writer.step({ kind: 'decision', rule: record.triggerId, origin: originKey(record.origin), result: key ? 'matched-once-reserved' : 'matched' });
          if (record.action) {
            if (!this.runtimeActionHandler) throw new Error(`TriggerActionUnavailable:${record.action.kind}`);
            const response = this.runtimeActionHandler(record.action, writer);
            if (writer) {
              writer.step({ kind: 'decision', rule: record.triggerId, origin: originKey(record.origin), result: response.kind === 'success' ? 'watch-committed' : 'watch-not-committed' });
              writer.finish(response.kind === 'success');
            }
            continue;
          } else {
            this.effects.applyEffects(record.definition.effects, { origin: originKey(record.origin) }, writer);
            if (key && !this.commitOnce(key)) throw new Error(`TriggerOnceAlreadyCommittedInReservation:${record.triggerId}`);
          }
          if (writer) {
            if (key) writer.step({ kind: 'decision', rule: record.triggerId, origin: originKey(record.origin), result: 'once-in-working-state' });
            writer.finish(true);
          }
        } catch (error) {
          if (writer) { writer.step({ kind: 'fault', code: 'rule-effect-failed' }); writer.finish(false); }
          throw error;
        } finally {
          if (key) this.onceReservations.delete(key);
        }
      }
    };
  }

  private matchesEvent(on: TriggerEventDef, event: GameEvent): boolean {
    switch (on.kind) {
      case 'tick': return event.type === 'tick' && event.frame % (on.every ?? 1) === 0;
      case 'resource': return event.type === 'resourceChanged' && (!on.resource || event.resource === on.resource);
      case 'spotLevel': return event.type === 'spotLevelChanged' && (!on.spotId || event.spotId === on.spotId);
      case 'item': return event.type === 'itemCollected' && (!on.itemId || event.itemId === on.itemId);
      case 'story': return event.type === 'storyCompleted' && (!on.storyId || event.storyId === on.storyId);
      case 'init': return event.type === 'initEntered' && (!on.initId || event.initId === on.initId);
      case 'area': return event.type === 'areaEntered' && (!on.areaId || event.areaId === on.areaId);
      case 'shop': return event.type === 'shopPurchased' && (!on.shopId || event.shopId === on.shopId) && (!on.entryId || event.entryId === on.entryId);
      case 'character': return event.type === 'characterAcquired' && (!on.variantId || event.variantId === on.variantId);
      case 'cultivated':
        return event.type === 'characterProgressChanged' && (event.domain === 'level' || event.domain === 'star')
          && (!on.variantId || event.variantId === on.variantId)
          && (!on.cultivation || event.domain === (on.cultivation === 'star' ? 'star' : 'level'));
    }
  }
}
