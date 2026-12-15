import type { GachaPoolState } from '../../types/character';

export type GachaRandomUnit = (seed: number, cursor: number) => number;

export function isUint32(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
}

export function isGachaPoolProgress(value: unknown): value is GachaPoolState {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<GachaPoolState>;
  return Number.isSafeInteger(row.pulls) && row.pulls! >= 0 && Number.isSafeInteger(row.pity)
    && row.pity! >= 0 && row.pity! <= row.pulls!
    && typeof row.ruleBinding === 'string' && row.ruleBinding.length > 0
    && !!row.random && row.random.algorithm === 'gacha-splitmix64-v1' && isUint32(row.random.seed)
    && Number.isSafeInteger(row.random.cursor) && row.random.cursor >= 0;
}

export function gachaPoolSeed(rootSeed: number, scope: 'init'|'global', ownerId: string, poolId: string): number {
  if (!isUint32(rootSeed) || !ownerId) throw new Error('InvalidGachaSeed');
  const bytes = new TextEncoder().encode(JSON.stringify(['gacha-v1', rootSeed, scope, ownerId, poolId]));
  let seed = 2166136261;
  for (const byte of bytes) seed = Math.imul(seed ^ byte, 16777619) >>> 0;
  return seed;
}

export function gachaRandomWord(seed: number, index: number): bigint {
  const mask = (1n << 64n) - 1n;
  let x = (BigInt(seed) + 0x9e3779b97f4a7c15n * BigInt(index + 1)) & mask;
  x = ((x ^ (x >> 30n)) * 0xbf58476d1ce4e5b9n) & mask;
  x = ((x ^ (x >> 27n)) * 0x94d049bb133111ebn) & mask;
  return x ^ (x >> 31n);
}

export const readGachaUnit: GachaRandomUnit = (seed, cursor) =>
  Number(gachaRandomWord(seed, cursor) >> 11n) / 2 ** 53;
