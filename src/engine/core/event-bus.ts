import type { WitnessFact } from '../contracts/witness';
import type { GameEvent } from '../types/events';
import type { EngineEventShape, EventOf } from '../contracts/event';

export type EventBusHandler<TEvent extends EngineEventShape = GameEvent> = (event: TEvent) => void;

export type ObservationFailure = Readonly<{
  eventIndex: number;
  eventType: string;
  observer: string;
  code: 'ObserverThrown' | 'UnsupportedAsyncObserver' | 'DeliveryFailed';
  message: string;
}>;

export type ObservedFact<E> = Readonly<{
  eventType: string; index: number; cause: number | null;
} & ({ event: E; snapshotFault?: never } | { event?: never; snapshotFault: ObservationFailure })>;

export interface ObservationBatch<TEvent extends EngineEventShape> {
  readonly facts: readonly ObservedFact<TEvent>[];
  /** Release the capture. Publish only after the owning write commits. */
  close(): void;
  publish(): readonly ObservationFailure[];
}

type Observer<E> = {
  handler: (event: E) => void | readonly ObservationFailure[];
  name: string;
  active: boolean;
  relay: boolean;
};

function describe(error: unknown): string {
  try {
    return (error instanceof Error ? error.message : String(error)).slice(0, 320);
  } catch {
    return 'Observer failed';
  }
}

function freezeCopy<T>(value: T): T {
  const copy = structuredClone(value);
  function freeze(object: unknown): void {
    if (!object || typeof object !== 'object' || Object.isFrozen(object)) return;
    if (Object.getPrototypeOf(object) !== Object.prototype && !Array.isArray(object)) throw new Error('NonPlainEventPayload');
    Object.freeze(object);
    for (const child of Object.values(object)) freeze(child);
  }
  freeze(copy);
  return copy;
}

export class EventBus<TEvent extends EngineEventShape = GameEvent> {
  private handlers = new Map<string, EventBusHandler<TEvent>[]>();
  private wildcardHandlers: EventBusHandler<TEvent>[] = [];
  private ruleSnapshots = new Map<string, Array<(event: TEvent) => (() => void) | undefined>>();
  private observers = new Map<string, Observer<TEvent>[]>();
  private wildcardObservers: Observer<TEvent>[] = [];
  private queue: TEvent[] = [];
  private capture?: ObservedFact<TEvent>[];
  private activeFact: number | null = null;
  private observeFailures: ObservationFailure[] = [];
  private flushing = false;
  private depth = 0;
  private observing = 0;
  private nestedObservation?: { index: number; warnings: ObservationFailure[] };
  private ruleBudget?: { candidates: number; actions: number };
  private readonly budgetLimits = { candidates: 32768, actions: 8192 } as const;

  chargeRuleBudget(kind: 'candidates' | 'actions', amount: number, source: string): void {
    const budget = this.ruleBudget;
    if (!budget || amount === 0) return;
    const total = budget[kind] + amount;
    if (total > this.budgetLimits[kind]) {
      throw new Error(`RuleBudgetExceeded:${kind}:${total}:${this.budgetLimits[kind]}:${source}`);
    }
    budget[kind] = total;
  }

  /** Synchronous rule or required state maintenance; faults still propagate. */
  on<T extends TEvent['type']>(
    eventType: T,
    handler: (event: EventOf<TEvent, T>) => void,
  ): () => void {
    let list = this.handlers.get(eventType);
    if (!list) this.handlers.set(eventType, list = []);
    list.push(handler as EventBusHandler<TEvent>);
    return () => this.off(eventType, handler as EventBusHandler<TEvent>);
  }

  /**
   * Capture declarative rule tickets at fact entry. Required typed maintenance may
   * later replace or withdraw a ticket, but cannot add candidates to this occurrence.
   */
  onRuleSnapshot<T extends TEvent['type']>(
    type: T, prepare: (event: EventOf<TEvent, T>) => (() => void) | undefined,
  ): () => void {
    const slot = prepare as (event: TEvent) => (() => void) | undefined;
    const list = this.ruleSnapshots.get(type) ?? [];
    list.push(slot);
    this.ruleSnapshots.set(type, list);
    return () => {
      const current = this.ruleSnapshots.get(type);
      const at = current?.indexOf(slot) ?? -1;
      if (at < 0 || !current) return;
      current.splice(at, 1);
      if (current.length === 0) this.ruleSnapshots.delete(type);
    };
  }

  /** Synchronous wildcard rule, not a UI observation. */
  onAny(handler: EventBusHandler<TEvent>): () => void {
    this.wildcardHandlers.push(handler);
    return () => {
      const idx = this.wildcardHandlers.indexOf(handler);
      if (idx >= 0) this.wildcardHandlers.splice(idx, 1);
    };
  }

  observe<T extends TEvent['type']>(
    eventType: T,
    handler: (event: EventOf<TEvent, T>) => void,
    name?: string,
  ): () => void {
    let list = this.observers.get(eventType);
    if (!list) this.observers.set(eventType, list = []);
    return this.registerObserver(list, handler as EventBusHandler<TEvent>, name);
  }

  observeAny(handler: EventBusHandler<TEvent>, name?: string): () => void {
    return this.registerObserver(this.wildcardObservers, handler, name);
  }

  /** Host transport: relay a committed fact and retain the recipient's delivery warnings. */
  relayObservations(deliver: (event: TEvent) => readonly ObservationFailure[], name?: string): () => void {
    return this.registerObserver(this.wildcardObservers, deliver, name, true);
  }

  /** A presentation renderer may publish a derived visual notification, never rerun game rules. */
  emitPresentation(event: TEvent): void {
    const parent = this.nestedObservation;
    if (!parent) { this.emit(event); return; }
    if (this.observing > 16) throw new Error('PresentationObservationDepthExceeded');
    const fact = this.takeFact(event, parent.index, null);
    parent.warnings.push(...(fact.snapshotFault ? [fact.snapshotFault] : this.dispatchObservers(fact.event, parent.index)));
  }

  /** Delivery-only entry; never evaluates the source bus's mandatory rules again. */
  publishObservation(event: TEvent): readonly ObservationFailure[] {
    if (this.dispatching || this.capture) throw new Error('EventBusBusy');
    if (!(this.observers.get(event.type)?.length || this.wildcardObservers.length)) return [];
    const copy = this.takeFact(event, 0, null);
    const warnings = copy.snapshotFault ? [copy.snapshotFault] : this.dispatchObservers(copy.event, 0);
    for (const warning of warnings) this.recordObserverFailure(warning);
    return warnings;
  }

  private registerObserver(
    list: Observer<TEvent>[], handler: Observer<TEvent>['handler'], name?: string, relay = false,
  ): () => void {
    const slot = { handler, name: name || handler.name || 'observer', active: true, relay };
    list.push(slot);
    return () => {
      if (!slot.active) return;
      slot.active = false;
      const index = list.indexOf(slot);
      if (index >= 0) list.splice(index, 1);
    };
  }

  off(eventType: TEvent['type'], handler: EventBusHandler<TEvent>): void {
    const list = this.handlers.get(eventType);
    if (list) {
      const idx = list.indexOf(handler);
      if (idx >= 0) list.splice(idx, 1);
    }
  }

  /** Current/next sequence only. Diagnostics never read or retain the original event payload. */
  readWitnessFact(): WitnessFact | undefined {
    if (this.activeFact === null) return;
    const row = this.capture?.[this.activeFact];
    return row ? { sequence: row.index, cause: row.cause, type: row.eventType } : undefined;
  }

  nextWitnessFact(type: string): WitnessFact | undefined {
    return this.capture ? { sequence: this.capture.length, cause: this.activeFact, type } : undefined;
  }

  get dispatching(): boolean { return this.depth > 0 || this.flushing || this.observing > 0; }
  get preparing(): boolean { return this.capture !== undefined; }
  get deliveringObservation(): boolean { return this.observing > 0; }

  /**
   * Capture detached facts in occurrence order, while synchronous rules still
   * run depth-first. A failed preparation closes without publishing.
   */
  beginObservationBatch(): ObservationBatch<TEvent> {
    if (this.capture || this.dispatching) throw new Error('EventBusBusy');
    const facts: ObservedFact<TEvent>[] = [];
    this.capture = facts;
    this.ruleBudget = { candidates: 0, actions: 0 };
    let closed = false;
    let published = false;
    return {
      get facts() { return facts.slice(); },
      close: () => {
        if (closed) return;
        closed = true;
        if (this.capture === facts) {
          this.capture = undefined;
          this.ruleBudget = undefined;
        }
      },
      publish: () => {
        if (!closed || published) throw new Error('InvalidObservationPublication');
        published = true;
        if (this.dispatching || this.capture) throw new Error('EventBusBusy');
        const warnings = facts.flatMap(fact => fact.snapshotFault ? [fact.snapshotFault] : this.dispatchObservers(fact.event, fact.index));
        for (const warning of warnings) this.recordObserverFailure(warning);
        return warnings;
      },
    };
  }

  /** Bounded diagnostics, including callbacks rejecting after their invocation returned. */
  getObservationFailures(): readonly ObservationFailure[] { return this.observeFailures.slice(); }

  emit(event: TEvent): void {
    if (this.observing) throw new Error('ObserversCannotEmit');
    if (this.depth >= 32 || (this.capture?.length ?? 0) >= 4096) throw new Error('EventRuleBudgetExceeded');
    if (this.flushing) this.queue.push(event);
    else this.dispatch(event);
  }

  flush(): void {
    if (this.observing) throw new Error('ObserversCannotFlush');
    if (this.flushing) return;
    this.flushing = true;
    try {
      while (this.queue.length > 0) {
        const batch = this.queue.splice(0);
        for (const event of batch) this.dispatch(event);
      }
    } catch (error) {
      this.clearQueue();
      throw error;
    } finally {
      this.flushing = false;
    }
  }

  clearQueue(): void { this.queue = []; }

  private dispatch(event: TEvent): void {
    const capture = this.capture;
    const startsDirectBudget = this.depth === 0 && !capture && !this.ruleBudget;
    if (startsDirectBudget) this.ruleBudget = { candidates: 0, actions: 0 };
    // Take the event-time values, not references to a later frame or transaction.
    const previousFact = this.activeFact;
    if (capture) {
      const index = capture.length;
      capture.push(this.takeFact(event, index, previousFact));
      this.activeFact = index;
    }
    this.depth++;
    try {
      const preparedRules = this.ruleSnapshots.get(event.type)?.map(prepare => prepare(event));
      const list = this.handlers.get(event.type);
      if (list) for (const handler of [...list]) handler(event);
      for (const run of preparedRules ?? []) run?.();
      for (const handler of [...this.wildcardHandlers]) handler(event);
    } finally {
      this.depth--;
      this.activeFact = previousFact;
      if (startsDirectBudget) this.ruleBudget = undefined;
    }
    if (!capture && ((this.observers.get(event.type)?.length ?? 0) || this.wildcardObservers.length)) {
      const fact = this.takeFact(event, 0, null);
      const warnings = fact.snapshotFault ? [fact.snapshotFault] : this.dispatchObservers(fact.event, fact.index);
      for (const warning of warnings) this.recordObserverFailure(warning);
    }
  }

  private takeFact(event: TEvent, index: number, cause: number | null): ObservedFact<TEvent> {
    const base = { eventType: event.type, index, cause };
    try { return Object.freeze({ ...base, event: freezeCopy(event) }); }
    catch (error) {
      // An optional copy failure is not a gameplay rule failure.
      return Object.freeze({
        ...base,
        snapshotFault: Object.freeze({
          eventIndex: index, eventType: event.type, observer: 'event-snapshot', code: 'DeliveryFailed', message: describe(error),
        }),
      });
    }
  }

  private dispatchObservers(event: TEvent, eventIndex: number): ObservationFailure[] {
    const warnings: ObservationFailure[] = [];
    const slots = [...(this.observers.get(event.type) ?? []), ...this.wildcardObservers];
    this.observing++;
    const earlier = this.nestedObservation;
    this.nestedObservation = { index: eventIndex, warnings };
    try {
      for (const slot of slots) {
        if (!slot.active) continue;
        const failure = (code: ObservationFailure['code'], error: unknown) =>
          Object.freeze({ eventIndex, eventType: event.type, observer: slot.name, code, message: describe(error) });
        try {
          const result: unknown = slot.handler(event);
          if (slot.relay && Array.isArray(result)) {
            for (const child of result as readonly ObservationFailure[]) warnings.push(Object.freeze({
              ...child, eventIndex, eventType: event.type, observer: slot.name + '/' + child.observer,
            }));
          }
          if (result && typeof (result as PromiseLike<unknown>).then === 'function') {
            warnings.push(failure('UnsupportedAsyncObserver', 'Observers must register asynchronous presentation work synchronously'));
            void Promise.resolve(result).catch(error => this.recordObserverFailure(failure('ObserverThrown', error)));
          }
        } catch (error) {
          warnings.push(failure('ObserverThrown', error));
        }
      }
    } finally {
      this.nestedObservation = earlier;
      this.observing--;
    }
    return warnings;
  }

  private recordObserverFailure(warning: ObservationFailure): void {
    this.observeFailures.push(warning);
    if (this.observeFailures.length > 128) this.observeFailures.shift();
  }

  clear(): void {
    this.handlers.clear();
    this.wildcardHandlers = [];
    this.ruleSnapshots.clear();
    for (const slots of this.observers.values()) for (const slot of slots) slot.active = false;
    for (const slot of this.wildcardObservers) slot.active = false;
    this.observers.clear();
    this.wildcardObservers = [];
    this.clearQueue();
  }
}
