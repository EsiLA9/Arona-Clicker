/** The wildcard is not a valid resource ID (even in standalone fixtures). */
export const ANY_RESOURCE_INPUT = Symbol('any resource input');
export type ResourceInput = string | typeof ANY_RESOURCE_INPUT;

/** 按生效贡献计数。同一读取方可同时直接依赖资源并通过 funclet 订阅通配输入。 */
export class ResourceReaders<T> {
  private readonly byInput = new Map<ResourceInput, Map<T, number>>();

  clear(): void { this.byInput.clear(); }

  update(reader: T, inputs: ReadonlySet<ResourceInput>, delta: 1 | -1): void {
    // Callers make duplicate detach idempotent at the owned contribution, not
    // by hiding a refcount mismatch here. Validate the whole removal first.
    if (delta === -1) {
      for (const input of inputs) if (!this.byInput.get(input)?.has(reader)) {
        throw new Error('Unbalanced resource reader removal');
      }
    }
    for (const input of inputs) {
      let readers = this.byInput.get(input);
      if (!readers) {
        readers = new Map();
        this.byInput.set(input, readers);
      }
      const count = (readers.get(reader) ?? 0) + delta;
      if (count > 0) readers.set(reader, count);
      else readers.delete(reader);
      if (!readers.size) this.byInput.delete(input);
    }
  }

  visit(input: string, notify: (reader: T) => void): void {
    const direct = this.byInput.get(input);
    const wildcard = this.byInput.get(ANY_RESOURCE_INPUT);
    if (direct) for (const reader of direct.keys()) notify(reader);
    if (wildcard) {
      for (const reader of wildcard.keys()) if (!direct?.has(reader)) notify(reader);
    }
  }
}
