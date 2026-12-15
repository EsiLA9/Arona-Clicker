/**
 * Commit material is detached JSON. Sorting object keys must not reorder any array;
 * declaration order, source order, or any arrays inside domain definitions are meaningful.
 */
export function canonicalAdoptionJson(value: unknown): string {
  const ancestors = new Set<object>();
  const encode = (row: unknown): string => {
    if (row === null || typeof row === 'boolean' || typeof row === 'string') return JSON.stringify(row);
    if (typeof row === 'number') {
      if (!Number.isFinite(row)) throw new Error('采用材料含非有限数。');
      return JSON.stringify(row);
    }
    if (typeof row !== 'object' || ancestors.has(row)) throw new Error('采用材料不是可固定的 JSON 数据。');
    ancestors.add(row);
    try {
      if (Array.isArray(row)) return '[' + Array.from(row, encode).join(',') + ']';
      const proto = Object.getPrototypeOf(row);
      if (proto !== null && proto !== Object.prototype) throw new Error('采用材料含不可序列化对象。');
      const record = row as Record<string, unknown>;
      return '{' + Object.keys(record).filter(key => record[key] !== undefined).sort()
        .map(key => JSON.stringify(key) + ':' + encode(record[key])).join(',') + '}';
    } finally { ancestors.delete(row); }
  };
  return encode(value);
}

export async function adoptionDigest(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalAdoptionJson(value));
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}
