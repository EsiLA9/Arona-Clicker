import { validateExtraValue } from '../../engine/extra/extra-validate';
import { EXTRA_MAX_DEPTH } from '../../engine/extra/extra-core';
import type { StoryDefinitionReferences } from './story-projection-contract';

export type Obj = Record<string, unknown>;
export const hasOwn = (o: object, k: PropertyKey) => Object.prototype.hasOwnProperty.call(o, k);
export const setOwn = (o: object, k: string, v: unknown): void => { Object.defineProperty(o, k, { value: v, enumerable: true, configurable: true, writable: true }); };
export const plain = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
  && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);
export const enums = (v: unknown, values: readonly string[]): v is string => typeof v === 'string' && values.includes(v);

type ReportIssue = (path: string, message: string) => void;
/** One projection invocation shares a single ordered sink; no source object is modified. */
export function createStoryProjectionReader(value: unknown, refs: StoryDefinitionReferences | undefined, fail: ReportIssue) {
  const object = (v: unknown, path: string, keys: readonly string[]): Obj | undefined => {
    if (!plain(v)) { fail(path, '必须是普通对象'); return undefined; }
    const own = Reflect.ownKeys(v);
    if (own.some(k => typeof k !== 'string' || !Object.prototype.propertyIsEnumerable.call(v, k))) fail(path, '不支持符号键或不可枚举属性');
    for (const k of own) if (typeof k === 'string' && !keys.includes(k)) fail(`${path}.${k}`, '未知字段');
    return v;
  };
  const dictionary = (v: unknown, path: string): Obj | undefined => {
    if (!plain(v)) { fail(path, '必须是普通字典'); return undefined; }
    const own = Reflect.ownKeys(v);
    if (own.some(k => typeof k !== 'string' || !Object.prototype.propertyIsEnumerable.call(v, k))) fail(path, '字典不支持符号键或不可枚举属性');
    return v;
  };
  const string = (v: unknown, path: string, nonEmpty = false): string => {
    if (typeof v !== 'string' || nonEmpty && !v.trim()) { fail(path, nonEmpty ? '必须是非空字符串' : '必须是字符串'); return ''; }
    return v;
  };
  const number = (v: unknown, path: string): number => {
    if (typeof v !== 'number' || !Number.isFinite(v)) { fail(path, '必须是有限数值'); return 0; }
    return v;
  };
  const bool = (v: unknown, path: string): boolean => {
    if (typeof v !== 'boolean') { fail(path, '必须是布尔值'); return false; }
    return v;
  };
  const arr = (v: unknown, path: string): unknown[] => {
    if (!Array.isArray(v)) { fail(path, '必须是数组'); return []; }
    const keys = Reflect.ownKeys(v);
    if (keys.some(k => k !== 'length' && (typeof k !== 'string' || !/^(0|[1-9]\d*)$/.test(k) || Number(k) >= v.length || !Object.prototype.propertyIsEnumerable.call(v, k)))) fail(path, '数组包含非元素自有属性');
    for (let i = 0; i < v.length; i += 1) if (!hasOwn(v, i)) fail(`${path}[${i}]`, '数组元素不能缺失');
    return v;
  };
  const ref = (table: keyof StoryDefinitionReferences, id: string, path: string, selfStory = false): void => {
    if (!refs) return;
    const map = refs[table];
    if (!map) return;
    if (!map.has(id) && !(selfStory && id === (value as Obj)?.id)) fail(path, `引用不存在：${id}`);
  };
  const copyJson = (v: unknown, path: string, active = new WeakSet<object>()): unknown => {
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
    if (typeof v === 'number') return number(v, path);
    if (typeof v !== 'object') { fail(path, '必须是 JSON 值'); return null; }
    if (active.has(v)) { fail(path, 'JSON 值不能循环引用'); return null; }
    active.add(v);
    if (Array.isArray(v)) {
      const copied = arr(v, path).map((item, i) => copyJson(item, `${path}[${i}]`, active));
      active.delete(v);
      return copied;
    }
    if (!plain(v)) { fail(path, '必须是 JSON 值'); return null; }
    const out: Obj = {};
    for (const key of Reflect.ownKeys(v)) {
      if (typeof key !== 'string' || !Object.prototype.propertyIsEnumerable.call(v, key)) { fail(path, '不支持符号键或不可枚举属性'); continue; }
      setOwn(out, key, copyJson(v[key], `${path}.${key}`, active));
    }
    active.delete(v);
    return out;
  };
  const extraValue = (v: unknown, path: string, depth = 0, active = new WeakSet<object>()): unknown => {
    if (depth > EXTRA_MAX_DEPTH) { fail(path, `Extra 嵌套超过上限 ${EXTRA_MAX_DEPTH}`); return null; }
    if (!plain(v)) { fail(path, 'Extra 值必须是标记对象'); return null; }
    if (active.has(v)) { fail(path, 'Extra 值不能循环引用'); return null; }
    active.add(v);
    const tag = v.t;
    const keys: Record<string, string[]> = { int: ['t', 'v'], float: ['t', 'v'], str: ['t', 'v'], bool: ['t', 'v'], list: ['t', 'v'], dict: ['t', 'v'] };
    if (typeof tag !== 'string' || !keys[tag]) { fail(`${path}.t`, '未知 Extra 类型'); return null; }
    object(v, path, keys[tag]);
    let out: Obj;
    if (tag === 'int' || tag === 'float') out = { t: tag, v: number(v.v, `${path}.v`) };
    else if (tag === 'str') out = { t: tag, v: string(v.v, `${path}.v`) };
    else if (tag === 'bool') out = { t: tag, v: bool(v.v, `${path}.v`) };
    else if (tag === 'list') out = { t: tag, v: arr(v.v, `${path}.v`).map((x, i) => extraValue(x, `${path}.v[${i}]`, depth + 1, active)) };
    else {
      if (!dictionary(v.v, `${path}.v`)) out = { t: tag, v: {} };
      else {
        const dict: Obj = {};
        for (const [key, child] of Object.entries(v.v as Obj)) setOwn(dict, key, extraValue(child, `${path}.v.${key}`, depth + 1, active));
        out = { t: tag, v: dict };
      }
    }
    try { for (const e of validateExtraValue(out as never)) fail(path, e); }
    catch { fail(path, 'Extra 值结构无效'); }
    active.delete(v);
    return out;
  };
  return { fail, object, dictionary, string, number, bool, arr, ref, copyJson, extraValue };
}
export type StoryProjectionReader = ReturnType<typeof createStoryProjectionReader>;
