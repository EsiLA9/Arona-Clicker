import { parseAuthorJsonForRewrite } from '../authoring/json-source';
import { serializeArchiveJson } from '../archive/archive-writer';

export const authorConflict = Symbol('author-file-conflict');

export function mergeAuthorText<T>(base: T, local: T, saved: T, keepLocal?: boolean) {
  if (local === base || local === saved) return saved;
  if (saved === base) return local;
  return keepLocal === undefined ? authorConflict : keepLocal ? local : saved;
}

export function mergeAuthorFile(base: string | undefined, local: string | undefined, saved: string | undefined, keepLocal?: boolean, path = '作者文件') {
  const merged = mergeAuthorText(base, local, saved);
  if (merged !== authorConflict) return merged;
  const conflict = () => keepLocal === undefined ? authorConflict : keepLocal ? local : saved;
  if (base === undefined || local === undefined || saved === undefined) return conflict();
  try {
    const value = mergeValue(parseAuthorJsonForRewrite(base, path), parseAuthorJsonForRewrite(local, path), parseAuthorJsonForRewrite(saved, path), keepLocal);
    return value === authorConflict ? authorConflict : serializeArchiveJson(value);
  } catch { return conflict(); }
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function mergeValue(base: unknown, local: unknown, saved: unknown, keepLocal?: boolean): unknown {
  const previous = JSON.stringify(base);
  const edited = JSON.stringify(local);
  const current = JSON.stringify(saved);
  if (edited === previous || edited === current) return saved;
  if (current === previous) return local;
  if (Array.isArray(base) && Array.isArray(local) && Array.isArray(saved)
    && base.length === 1 && local.length === 1 && saved.length === 1
    && record(base[0]) && record(local[0]) && record(saved[0])
    && typeof base[0].id === 'string' && local[0].id === base[0].id && saved[0].id === base[0].id) {
    const item = mergeValue(base[0], local[0], saved[0], keepLocal);
    return item === authorConflict ? item : [item];
  }
  if (!record(base) || !record(local) || !record(saved)) return keepLocal === undefined ? authorConflict : keepLocal ? local : saved;
  const keys = new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(saved)]);
  const merged: Record<string, unknown> = Object.create(null);
  const own = (value: Record<string, unknown>, key: string) => Object.prototype.hasOwnProperty.call(value, key) ? value[key] : undefined;
  for (const key of keys) {
    const value = mergeValue(own(base, key), own(local, key), own(saved, key), keepLocal);
    if (value === authorConflict) return value;
    if (value !== undefined) merged[key] = value;
  }
  return merged;
}
