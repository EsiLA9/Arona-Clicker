import { DATAPACK_SINGLETON_FIELDS, isListField } from './fragment-parser';
const fragmentFields = ['name', 'version', 'extras', ...DATAPACK_SINGLETON_FIELDS];

export function projectRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

export function projectEntityKey(value: unknown): string | undefined {
  const record = projectRecord(value);
  const key = record?.id ?? record?.resourceId;
  return typeof key === 'string' && key ? key : undefined;
}

export function hasProjectFragmentFields(raw: Record<string, unknown>): boolean {
  return Object.keys(raw).some(field => isListField(field) || fragmentFields.includes(field));
}

export function orderKeyCounts(positions: Iterable<string | undefined>): Map<string, number> {
  const counts = new Map<string, number>();
  for (const key of positions) if (key !== undefined) counts.set(key, (counts.get(key) ?? 0) + 1);
  return counts;
}

/** Detect edits to ambiguous rows within a layout copy, without assigning them an identity. */
export function projectOrderFingerprint(value: unknown): string {
  const canonical = JSON.stringify(value, (_key, nested: unknown) => {
    const record = projectRecord(nested);
    return record ? Object.fromEntries(Object.keys(record).sort().map(key => [key, record[key]])) : nested;
  });
  let hash = 0xcbf29ce484222325n;
  for (let i = 0; i < canonical.length; i++) {
    hash = BigInt.asUintN(64, (hash ^ BigInt(canonical.charCodeAt(i))) * 0x100000001b3n);
  }
  return hash.toString(16).padStart(16, '0');
}
