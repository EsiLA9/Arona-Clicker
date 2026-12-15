/**
 * Commit material is detached JSON. Sorting object keys must not reorder any array;
 * declaration order, source order, or any arrays inside domain definitions are meaningful.
 */
export function canonicalAdoptionJson(value: unknown): string {
  const normalized = JSON.parse(JSON.stringify(value)) as unknown;
  const encode = (row: unknown): string => {
    if (!row || typeof row !== 'object') return JSON.stringify(row);
    if (Array.isArray(row)) return '[' + row.map(encode).join(',') + ']';
    const record = row as Record<string, unknown>;
    return '{' + Object.keys(record).sort().map(key => JSON.stringify(key) + ':' + encode(record[key])).join(',') + '}';
  };
  return encode(normalized);
}

export async function adoptionDigest(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalAdoptionJson(value));
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}
