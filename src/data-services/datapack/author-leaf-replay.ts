import { parseAuthorJsonForRewrite } from '../authoring/json-source';
import { normalizeArchivePath, serializeArchiveJson } from '../archive/archive-writer';
import { declarationKey } from './declarations';
import { isListField } from './fragment-parser';
import { projectRecord } from './project-source';

export type LeafAddress = readonly [path: string, table: string, key: string, field: string];

export function decodeLeafAddress(token: string): LeafAddress {
  const value: unknown = JSON.parse(token);
  if (!Array.isArray(value) || value.length !== 4 || JSON.stringify(value) !== token
    || value.some(part => typeof part !== 'string' || !part.trim())
    || !isListField(value[1]) || value[3] === 'id' || (value[1] === 'resourceDefinitions' && value[3] === 'resourceId')) {
    throw new Error('作者字段证据不合法。');
  }
  normalizeArchivePath(value[0]);
  if (value[0] === 'datapack.json') throw new Error('包清单变更不是字段重放。');
  return value as unknown as LeafAddress;
}

function recordFromText(text: string, path?: string) {
  const value = projectRecord(parseAuthorJsonForRewrite(text, path ?? '作者文件'));
  if (!value) throw new Error('作者字段不在 JSON 对象文件上。');
  return value;
}

function rowFor(document: Record<string, unknown>, [, table, key]: LeafAddress) {
  const values = document[table];
  const rows = Array.isArray(values) ? values.filter(value => declarationKey(table, value) === key) : [];
  const row = rows.length === 1 ? projectRecord(rows[0]) : undefined;
  if (!row) throw new Error('作者字段所属声明已移动、删除或不唯一。');
  return row;
}

function valueAt(document: Record<string, unknown>, address: LeafAddress) {
  const row = rowFor(document, address);
  const field = address[3];
  return Object.prototype.hasOwnProperty.call(row, field) ? JSON.stringify(row[field]) : undefined;
}

function setFrom(document: Record<string, unknown>, source: Record<string, unknown>, address: LeafAddress) {
  const field = address[3];
  const row = rowFor(document, address);
  const value = valueAt(source, address);
  if (value === undefined) delete row[field];
  else Object.defineProperty(row, field, { enumerable: true, writable: true, configurable: true, value: JSON.parse(value) });
}

function sameJson(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((item, i) => sameJson(item, b[i]));
  }
  const left = projectRecord(a);
  const right = projectRecord(b);
  if (!left || !right) return false;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length && keys.every(key =>
    Object.prototype.hasOwnProperty.call(right, key) && sameJson(left[key], right[key]));
}

/** Prove that these source positions completely explain the declared byte change semantically. */
export function verifyAuthorLeafDelta(before: string, after: string, addresses: readonly LeafAddress[]): void {
  const old = recordFromText(before, addresses[0]?.[0]);
  const next = recordFromText(after, addresses[0]?.[0]);
  for (const address of addresses) setFrom(old, next, address);
  if (!sameJson(old, next)) throw new Error('作者字段证据没有覆盖本次全部修改。');
}

/** Called only after the stored revision chain proves that none of the old-value guards were touched. */
export function replayAuthorLeaves(before: string, after: string, fresh: string, addresses: readonly LeafAddress[]): string {
  const old = recordFromText(before, addresses[0]?.[0]);
  const next = recordFromText(after, addresses[0]?.[0]);
  const onto = recordFromText(fresh, addresses[0]?.[0]);
  for (const address of addresses) {
    if (valueAt(onto, address) !== valueAt(old, address)) throw new Error('作者字段的原值已变化。');
  }
  for (const address of addresses) setFrom(onto, next, address);
  return serializeArchiveJson(onto);
}
