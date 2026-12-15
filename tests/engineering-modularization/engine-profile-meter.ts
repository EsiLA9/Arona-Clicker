import { hrtime } from 'node:process';

type Fn = (this: unknown, ...args: unknown[]) => unknown;
type Observation = {
  name: string; receiver: number; count: number; failed: number;
  inclusiveNs: bigint; selfNs: bigint;
};
type Phase = {
  name: string; inclusiveNs: string; status: 'ok' | 'failed';
  observations: ReadonlyArray<Omit<Observation, 'inclusiveNs' | 'selfNs'> & { inclusiveNs: string; selfNs: string }>;
};
const clock = () => hrtime.bigint();

/** Synchronous method spans only. A phase covers async wall time; async waits are not CPU time. */
export class ProfileMeter {
  private readonly scopes: (() => void)[] = [];
  private readonly attached = new Map<object, Set<PropertyKey>>();
  private readonly receivers = new WeakMap<object, number>();
  private readonly spans: { childNs: bigint }[] = [];
  private nextReceiver = 0;
  private current?: Map<string, Observation>;
  readonly phases: Phase[] = [];

  constructor(private readonly counts: boolean) {}

  identity(value: object): number {
    let id = this.receivers.get(value);
    if (id === undefined) this.receivers.set(value, id = ++this.nextReceiver);
    return id;
  }

  wrap(owner: object, key: PropertyKey, name: string | ((args: readonly unknown[]) => string | undefined)): void {
    if (!this.counts) return;
    const descriptor = Object.getOwnPropertyDescriptor(owner, key);
    if (!descriptor || typeof descriptor.value !== 'function' || !descriptor.configurable) {
      throw new Error('Profiling hook is not a configurable method: ' + String(key));
    }
    const keys = this.attached.get(owner) ?? new Set<PropertyKey>();
    if (keys.has(key)) throw new Error('Profiling hook already installed for ' + String(key));
    keys.add(key);
    this.attached.set(owner, keys);
    const fn = descriptor.value as Fn;
    const meter = this;
    function wrapped(this: unknown, ...args: unknown[]) {
      const label = typeof name === 'string' ? name : name(args);
      return label === undefined ? fn.apply(this, args) : meter.span(label, this, () => fn.apply(this, args));
    }
    Object.defineProperty(owner, key, { ...descriptor, value: wrapped });
    this.scopes.push(() => Object.defineProperty(owner, key, descriptor));
  }

  private span<T>(name: string, receiver: unknown, invoke: () => T): T {
    if (!this.current) return invoke();
    const receiverId = receiver !== null && typeof receiver === 'object' ? this.identity(receiver) : 0;
    const key = name + '/' + receiverId;
    let row = this.current.get(key);
    if (!row) {
      row = { name, receiver: receiverId, count: 0, failed: 0, inclusiveNs: 0n, selfNs: 0n };
      this.current.set(key, row);
    }
    row.count++;
    const span = { childNs: 0n };
    const parent = this.spans[this.spans.length - 1];
    this.spans.push(span);
    const start = clock();
    try {
      return invoke();
    } catch (error) {
      row.failed++;
      throw error;
    } finally {
      const total = clock() - start;
      this.spans.pop();
      if (parent) parent.childNs += total;
      row.inclusiveNs += total;
      row.selfNs += total - span.childNs;
    }
  }

  async phase<T>(name: string, invoke: () => T | Promise<T>): Promise<T> {
    if (this.current || this.spans.length) throw new Error('Profile phases must be serialized');
    const rows = this.current = new Map();
    let status: Phase['status'] = 'failed';
    const t = clock();
    try {
      const result = await invoke();
      status = 'ok';
      return result;
    } finally {
      const inclusiveNs = (clock() - t).toString();
      this.current = undefined;
      this.phases.push({
        name, inclusiveNs, status,
        observations: [...rows.values()].map(row => ({
          ...row, inclusiveNs: row.inclusiveNs.toString(), selfNs: row.selfNs.toString(),
        })),
      });
    }
  }

  calls(phase: string, name: string): number {
    const row = this.phases.find(p => p.name === phase);
    if (!row) throw new Error('Unknown profile phase: ' + phase);
    return row.observations.filter(call => call.name === name).reduce((sum, call) => sum + call.count, 0);
  }

  restore(): void {
    if (this.current || this.spans.length) throw new Error('Cannot restore active profile hooks');
    while (this.scopes.length) this.scopes.pop()!();
    this.attached.clear();
  }
}
