import type { GameEvent } from '../types';
import type { EngineEventShape, EventOf } from '../contracts/event';

export type EventBusHandler<TEvent extends EngineEventShape = GameEvent> = (event: TEvent) => void;

export type ObservationFailure = Readonly<{
  eventIndex: number;
  eventType: string;
  observer: string;
  code: 'ObserverThrown' | 'UnsupportedAsyncObserver' | 'DeliveryFailed';
  message: string;
}>;

export interface ObservationBatch<TEvent extends EngineEventShape> {
  readonly events: readonly TEvent[];
  /** Release the capture. Publish only after the owning write commits. */
  close(): void;
  publish(): readonly ObservationFailure[];
}

type Observer<E> = { handler: (event: E) => void; name: string; active: boolean };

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
    Object.freeze(object);
    for (const child of Object.values(object)) freeze(child);
  }
  freeze(copy);
  return copy;
}

export class EventBus<TEvent extends EngineEventShape = GameEvent> {
  private handlers = new Map<string, EventBusHandler<TEvent>[]>();
  private wildcardHandlers: EventBusHandler<TEvent>[] = [];
  private observers = new Map<string, Observer<TEvent>[]>();
  private wildcardObservers: Observer<TEvent>[] = [];
  private queue: TEvent[] = [];
  private capture?: TEvent[];
  private observeFailures: ObservationFailure[] = [];
  private flushing = false;
  private depth = 0;
  private observing = 0;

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

  private registerObserver(list: Observer<TEvent>[], handler: EventBusHandler<TEvent>, name?: string): () => void {
    const slot = { handler, name: name || handler.name || 'observer', active: true };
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

  get dispatching(): boolean { return this.depth > 0 || this.flushing || this.observing > 0; }
  get preparing(): boolean { return this.capture !== undefined; }

  /**
   * Capture detached facts in occurrence order, while synchronous rules still
   * run depth-first. A failed preparation closes without publishing.
   */
  beginObservationBatch(): ObservationBatch<TEvent> {
    if (this.capture || this.dispatching) throw new Error('EventBusBusy');
    const events: TEvent[] = [];
    this.capture = events;
    let closed = false;
    let published = false;
    return {
      get events() { return events.slice(); },
      close: () => {
        if (closed) return;
        closed = true;
        if (this.capture === events) this.capture = undefined;
      },
      publish: () => {
        if (!closed || published) throw new Error('InvalidObservationPublication');
        published = true;
        const warnings = events.flatMap((event, index) => this.dispatchObservers(event, index));
        for (const warning of warnings) this.recordObserverFailure(warning);
        return warnings;
      },
    };
  }

  /** Bounded diagnostics, including callbacks rejecting after their invocation returned. */
  getObservationFailures(): readonly ObservationFailure[] { return this.observeFailures.slice(); }

  emit(event: TEvent): void {
    if (this.flushing) this.queue.push(event);
    else this.dispatch(event);
  }

  flush(): void {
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
    // Take the event-time values, not references to a later frame or transaction.
    if (capture) capture.push(freezeCopy(event));
    this.depth++;
    try {
      const list = this.handlers.get(event.type);
      if (list) for (const handler of list) handler(event);
      for (const handler of this.wildcardHandlers) handler(event);
    } finally {
      this.depth--;
    }
    if (!capture) {
      for (const warning of this.dispatchObservers(event, 0)) this.recordObserverFailure(warning);
    }
  }

  private dispatchObservers(event: TEvent, eventIndex: number): ObservationFailure[] {
    const warnings: ObservationFailure[] = [];
    const slots = [...(this.observers.get(event.type) ?? []), ...this.wildcardObservers];
    this.observing++;
    try {
      for (const slot of slots) {
        if (!slot.active) continue;
        const failure = (code: ObservationFailure['code'], error: unknown) =>
          Object.freeze({ eventIndex, eventType: event.type, observer: slot.name, code, message: describe(error) });
        try {
          const result: unknown = slot.handler(event);
          if (result && typeof (result as PromiseLike<unknown>).then === 'function') {
            warnings.push(failure('UnsupportedAsyncObserver', 'Observers must register asynchronous presentation work synchronously'));
            void Promise.resolve(result).catch(error => this.recordObserverFailure(failure('ObserverThrown', error)));
          }
        } catch (error) {
          warnings.push(failure('ObserverThrown', error));
        }
      }
    } finally {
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
    for (const slots of this.observers.values()) for (const slot of slots) slot.active = false;
    for (const slot of this.wildcardObservers) slot.active = false;
    this.observers.clear();
    this.wildcardObservers = [];
    this.clearQueue();
  }
}
