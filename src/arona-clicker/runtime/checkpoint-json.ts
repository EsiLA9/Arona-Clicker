import type { Json, JsonObject } from '../contracts/runtime/save-checkpoint';

export class CheckpointInputError extends Error {
  constructor(readonly code: string, readonly path: string, detail: string) {
    super(detail);
  }
}

export const rejectInput = (code: string, path: string, message: string): never => {
  throw new CheckpointInputError(code, path, message);
};

export function isJsonObject(value: Json | undefined): value is JsonObject {
  return value !== undefined && value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Stable readable path; property syntax remains unambiguous for IDs containing a dot. */
export const at = (path: string, key: string | number): string =>
  typeof key === 'number' ? path + '[' + key + ']' : path + '[' + JSON.stringify(key) + ']';

/**
 * No invocation of getters, toJSON or host methods; non-wire values fail.
 * An external file is passed as JSON text. The object path is for the detached
 * capture/storage adapter; it is not a sandbox for hostile live JS Proxies.
 */
export function readCheckpointJson(raw: unknown, inputKind: 'wire' | 'capture' = 'wire'): Json {
  const MAX_TEXT = 64 * 1024 * 1024;
  const MAX_DEPTH = 64;
  const MAX_ENTRIES = 1_000_000;
  const path = '$';
  let input = raw;
  if (inputKind === 'wire' && typeof raw === 'string') {
    if (raw.length > MAX_TEXT) return rejectInput('size', path, 'Save text exceeds the allowed size.');
    try { input = JSON.parse(raw) as unknown; }
    catch { return rejectInput('json', path, 'Save is not valid JSON.'); }
  }
  let remainingNodes = MAX_ENTRIES;
  let remainingText = MAX_TEXT;
  const stack = new Set<object>();
  const visit = (value: unknown, p: string, depth: number): Json => {
    if (depth > MAX_DEPTH || --remainingNodes < 0) return rejectInput('size', p, 'Save is too deeply nested or too large.');
    if (value === null || typeof value === 'boolean') return value;
    if (typeof value === 'string') {
      remainingText -= value.length;
      return remainingText < 0 ? rejectInput('size', p, 'Save text exceeds the allowed size.') : value;
    }
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) return rejectInput('number', p, 'Save numbers must be finite.');
      return Object.is(value, -0) ? 0 : value;
    }
    if (typeof value !== 'object' || stack.has(value)) return rejectInput('json', p, 'Save fields must be acyclic plain JSON.');
    const list = Array.isArray(value);
    const proto = Object.getPrototypeOf(value);
    if (list ? proto !== Array.prototype : proto !== Object.prototype && proto !== null) {
      return rejectInput('json', p, 'Save fields must be acyclic plain JSON.');
    }
    stack.add(value);
    try {
      if (list) {
        if (value.length > remainingNodes || Reflect.ownKeys(value).length !== value.length + 1) {
          return rejectInput('json', p, 'Arrays must be dense without extra fields.');
        }
        return Object.freeze(Array.from({ length: value.length }, (_, index) => {
          const here = at(p, index);
          const field = Object.getOwnPropertyDescriptor(value, index);
          if (!field?.enumerable || !('value' in field)) return rejectInput('json', here, 'Save fields must be own JSON values.');
          return visit(field.value, here, depth + 1);
        }));
      }
      const output: Record<string, Json> = Object.create(null);
      for (const key of Reflect.ownKeys(value)) {
        if (typeof key !== 'string') return rejectInput('json', p, 'Save keys must be strings.');
        remainingText -= key.length;
        if (remainingText < 0) return rejectInput('size', p, 'Save text exceeds the allowed size.');
        const here = at(p, key);
        const field = Object.getOwnPropertyDescriptor(value, key);
        if (!field?.enumerable || !('value' in field)) return rejectInput('json', here, 'Save fields must be own JSON values.');
        // Product fields use optional properties; only internal capture may omit them.
        if (inputKind === 'capture' && field.value === undefined) continue;
        output[key] = visit(field.value, here, depth + 1);
      }
      return Object.freeze(output);
    } finally {
      stack.delete(value);
    }
  };
  return visit(input, path, 0);
}
