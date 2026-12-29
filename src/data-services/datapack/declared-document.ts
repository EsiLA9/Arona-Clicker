import {migrateMapNodeArt} from '../contracts/map-node-art-migration';
import { checkCurrentFragment } from '../authoring/schema/read';
import { declarationThemeScopeIssues } from '../validation/theme-scopes';
import { declarationKey, localIssue, pointerToken } from './declarations';
import { isListField, isSingletonField } from './fragment-parser';
import { isFrozenDocument } from './source-snapshot';

type LocalIssue = Readonly<{
  pointer: string;
  code: string;
  message: string;
  stage: 'collect' | 'analyze';
  field?: string;
}>;

type RelativeRow = Readonly<{ key: string | undefined; value: unknown; pointer: string }>;

interface DocumentFacts {
  readonly tables: readonly { readonly name: string; readonly rows: readonly RelativeRow[] }[];
  readonly diagnostics: readonly LocalIssue[];
  readonly partial: boolean;
}

const factsByDocument = new WeakMap<object, DocumentFacts>();
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Local, path-free facts. Binding, scope, order and cross-file conflicts are never cached here. */
export function declaredDocumentFacts(raw: Record<string, unknown>, locationsOnly = false): DocumentFacts {
  const immutable = !locationsOnly && isFrozenDocument(raw);
  const cached = immutable ? factsByDocument.get(raw) : undefined;
  if (cached) return cached;

  const tables: Array<DocumentFacts['tables'][number]> = [];
  const diagnostics: LocalIssue[] = [];
  let partial = false;
  for (const [table, values] of Object.entries(raw)) {
    if (!isListField(table) && !isSingletonField(table) && table !== 'extras') continue;
    const base = '/' + table;
    const rows: RelativeRow[] = [];
    function add(value: unknown, pointer: string, key = declarationKey(table, value)) {
      rows.push(Object.freeze({ key, value, pointer }));
      if (locationsOnly) return;
      for(const issue of declarationThemeScopeIssues(table,value)){
        diagnostics.push(Object.freeze({pointer:pointer+'/'+issue.path,code:'theme.'+issue.code,
          message:issue.code+(issue.refs.length?'：'+issue.refs.join(' → '):''),stage:'analyze'}));
        partial=true;
      }
      const issue = localIssue({ table, value, key });
      if (!issue) return;
      const suffix = issue.field.split('.').map(pointerToken).join('/');
      diagnostics.push(Object.freeze({
        pointer: pointer + '/' + suffix, code: issue.code, message: issue.message,
        stage: 'analyze', field: issue.field,
      }));
    }
    if (isListField(table) && Array.isArray(values)) values.forEach((value, i) => add(value, base + '/' + i));
    else if (table === 'extras' && object(values)) {
      for (const [key, value] of Object.entries(values)) add(value, base + '/' + pointerToken(key), key);
    } else if (isSingletonField(table) && object(values)) add(values, base);
    else {
      diagnostics.push(Object.freeze({ pointer: base, code: 'table.shape', message: table + ' 字段形状错误。', stage: 'collect' }));
      partial = true;
    }
    tables.push(Object.freeze({ name: table, rows: Object.freeze(rows) }));
  }
  // One structural pass over the already-decoded bytes, stored with path-free local facts.
  // Existing key/Entry diagnostics own the same pointer when they can give a better domain explanation.
  const diagnosed = new Set(diagnostics.map(issue=>issue.pointer));
  const normalized=Array.isArray(raw.areaMaps)?{...raw,areaMaps:raw.areaMaps.map(migrateMapNodeArt)}:raw;
  for (const issue of locationsOnly ? [] : checkCurrentFragment(normalized)) {
    if (diagnosed.has(issue.pointer)) continue;
    diagnostics.push(Object.freeze({ ...issue,stage:'analyze' }));
    partial = true;
  }
  const facts = Object.freeze({ tables: Object.freeze(tables), diagnostics: Object.freeze(diagnostics), partial });
  if (immutable) factsByDocument.set(raw, facts);
  return facts;
}
