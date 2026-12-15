/** 按生效贡献计数。同一读取方可同时直接依赖资源并通过 funclet 订阅通配输入。 */
export class ResourceReaders<T> {
  private readonly byInput = new Map<string, Map<T, number>>();

  clear(): void { this.byInput.clear(); }

  update(reader: T, inputs: ReadonlySet<string>, delta: 1 | -1): void {
    for (const input of inputs) {
      let readers = this.byInput.get(input);
      if (!readers) {
        if (delta < 0) continue;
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
    const wildcard = this.byInput.get('*');
    if (direct) for (const reader of direct.keys()) notify(reader);
    if (wildcard && wildcard !== direct) {
      for (const reader of wildcard.keys()) if (!direct?.has(reader)) notify(reader);
    }
  }
}
