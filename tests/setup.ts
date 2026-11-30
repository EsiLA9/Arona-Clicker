import { setImmediate } from 'node:timers/promises';
import { afterEach } from 'vitest';

if (typeof globalThis.localStorage === 'undefined') {
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, String(value)); },
      removeItem: (key: string) => { values.delete(key); },
      clear: () => { values.clear(); },
      key: (index: number) => [...values.keys()][index] ?? null,
      get length() { return values.size; },
    },
  });
}

afterEach(async () => {
  const collectGarbage = globalThis.gc;
  if (!collectGarbage || typeof window === 'undefined' || process.memoryUsage().heapUsed < 512 * 1024 ** 2) return;
  // Let Happy DOM's weak references to detached trees expire before collecting.
  await setImmediate();
  collectGarbage();
});
