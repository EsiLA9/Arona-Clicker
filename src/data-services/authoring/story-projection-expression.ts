import { parseExtraPath } from '../../engine/extra/extra-path';
import { plain, enums, setOwn, type StoryProjectionReader } from './story-projection-reader';
import type { StoryDefinitionReferences } from './story-projection-contract';

/** Expression and condition cycle guards belong to the one source projection. */
export function createStoryExpressionProjection(reader: Pick<StoryProjectionReader,'fail'|'object'|'dictionary'|'number'|'string'|'ref'|'arr'>) {
  const { fail, object, dictionary, number, string, ref, arr } = reader;
  const expressionActive = new WeakSet<object>();
  const expression = (v: unknown, path: string, depth = 0): unknown => {
    if (!plain(v)) { fail(path, '表达式必须是对象'); return null; }
    if (expressionActive.has(v)) { fail(path, '表达式不能循环引用'); return null; }
    expressionActive.add(v);
    const done = (result: unknown): unknown => { expressionActive.delete(v); return result; };
    const type = v.type;
    if (type === 'const') { object(v, path, ['type', 'value']); return done({ type, value: number(v.value, `${path}.value`) }); }
    if (type === 'value') {
      object(v, path, ['type', 'value']);
      const x = object(v.value, `${path}.value`, ['type', 'source', 'params']);
      if (!x) return done({ type, value: { type: 'value', source: '', params: {} } });
      if (x.type !== 'value' || !enums(x.source, ['const', 'res', 'spotLevel', 'areaSpotCount', 'funclet', 'data'])) fail(`${path}.value.source`, '未知数值来源');
      const rawParams = dictionary(x.params, `${path}.value.params`);
      if (!rawParams) return done({ type, value: { type: 'value', source: x.source, params: {} } });
      const params: Record<string, string | number> = {};
      for (const [k, p] of Object.entries(rawParams)) {
        if (typeof p !== 'string' && (typeof p !== 'number' || !Number.isFinite(p))) fail(`${path}.value.params.${k}`, '参数必须是字符串或有限数值');
        else setOwn(params, k, p);
      }
      const paramString = (name: string, table?: keyof StoryDefinitionReferences): string | undefined => {
        const p = params[name];
        if (typeof p !== 'string' || !p) { fail(`${path}.value.params.${name}`, '来源参数必须是非空字符串'); return undefined; }
        if (table) ref(table, p, `${path}.value.params.${name}`);
        return p;
      };
      switch (x.source) {
        case 'res': paramString('resource', 'resources'); break;
        case 'spotLevel': paramString('spot', 'spots'); break;
        case 'areaSpotCount': paramString('area', 'areas'); break;
        case 'funclet': paramString('funclet', 'funclets'); break;
        case 'data': {
          const p = paramString('path');
          if (p) try { parseExtraPath(p); } catch (e) { fail(`${path}.value.params.path`, (e as Error).message); }
          break;
        }
      }
      return done({ type, value: { type: 'value', source: x.source, params } });
    }
    if (['add', 'sub', 'mul', 'div', 'min', 'max', 'pow'].includes(String(type))) {
      object(v, path, ['type', 'left', 'right']);
      return done({ type, left: expression(v.left, `${path}.left`, depth + 1), right: expression(v.right, `${path}.right`, depth + 1) });
    }
    if (['floor', 'ceil', 'round'].includes(String(type))) {
      object(v, path, ['type', 'expr']); return done({ type, expr: expression(v.expr, `${path}.expr`, depth + 1) });
    }
    if (type === 'clamp') {
      object(v, path, ['type', 'expr', 'min', 'max']);
      return done({ type, expr: expression(v.expr, `${path}.expr`, depth + 1), min: expression(v.min, `${path}.min`, depth + 1), max: expression(v.max, `${path}.max`, depth + 1) });
    }
    fail(`${path}.type`, '未知表达式类型'); return done(null);
  };
  const numeric = (v: unknown, path: string): unknown => typeof v === 'number' ? number(v, path) : expression(v, path);
  const conditionActive = new WeakSet<object>();
  const condition = (v: unknown, path: string, depth = 0): unknown => {
    if (!plain(v)) { fail(path, '条件必须是对象'); return null; }
    if (conditionActive.has(v)) { fail(path, '条件不能循环引用'); return null; }
    conditionActive.add(v);
    const done = (result: unknown): unknown => { conditionActive.delete(v); return result; };
    if (v.type === 'AND' || v.type === 'OR') {
      object(v, path, ['type', 'conditions']);
      return done({ type: v.type, conditions: arr(v.conditions, `${path}.conditions`).map((c, i) => condition(c, `${path}.conditions[${i}]`, depth + 1)) });
    }
    object(v, path, ['target', 'key', 'comparator', 'value']);
    if (!enums(v.target, ['alwaysTrue', 'resource', 'spotLevel', 'flag', 'hasEnh', 'hasTag', 'countTags', 'tagCount', 'stat', 'hasReadStory', 'hasReadStoryInRun', 'visitedStoryInChain', 'extra', 'affectionLevel', 'area'])) fail(`${path}.target`, '未知条件目标');
    if (!enums(v.comparator, ['==', '!=', '>=', '<=', '>', '<'])) fail(`${path}.comparator`, '未知比较符');
    const key = string(v.key, `${path}.key`);
    if (typeof v.target === 'string') {
      const targets: Partial<Record<string, keyof StoryDefinitionReferences>> = {
        resource: 'resources', spotLevel: 'spots', hasEnh: 'enhancements',
        hasReadStory: 'stories', hasReadStoryInRun: 'stories', visitedStoryInChain: 'stories',
        affectionLevel: 'characterVariants', area: 'areas',
      };
      const table = targets[v.target];
      if (table) ref(table, key, `${path}.key`, ['hasReadStory', 'hasReadStoryInRun', 'visitedStoryInChain'].includes(v.target));
      if (v.target === 'extra') try { parseExtraPath(key); } catch (e) { fail(`${path}.key`, (e as Error).message); }
    }
    return done({ target: v.target, key, comparator: v.comparator, value: number(v.value, `${path}.value`) });
  };
  const conditionGroup = (v: unknown, path: string): unknown => {
    if (!plain(v) || v.type !== 'AND' && v.type !== 'OR') { fail(path, 'Choice 出现条件 showWhen 必须是 ConditionGroup'); return null; }
    return condition(v, path);
  };
  return { expression, numeric, conditionGroup };
}
export type StoryExpressionProjection = ReturnType<typeof createStoryExpressionProjection>;
