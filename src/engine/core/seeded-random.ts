/** Shared deterministic math. Domains own seed addresses, cursor use and writes. */
export function isUint32(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
}

export function hashUtf8Uint32(text: string): number {
  let hash = 2166136261;
  for (const byte of new TextEncoder().encode(text)) hash = Math.imul(hash ^ byte, 16777619) >>> 0;
  return hash;
}

export function splitMix64Word(seed: number, index: number): bigint {
  const mask = (1n << 64n) - 1n;
  let x = (BigInt(seed) + 0x9e3779b97f4a7c15n * BigInt(index + 1)) & mask;
  x = ((x ^ (x >> 30n)) * 0xbf58476d1ce4e5b9n) & mask;
  x = ((x ^ (x >> 27n)) * 0x94d049bb133111ebn) & mask;
  return x ^ (x >> 31n);
}

export function splitMix64Unit(seed: number, index: number): number {
  return Number(splitMix64Word(seed, index) >> 11n) / 2 ** 53;
}
