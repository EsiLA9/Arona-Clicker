import type { GachaPoolState } from '../../types/character';
import { hashUtf8Uint32, isUint32, splitMix64Unit, splitMix64Word } from '../../../engine/core/seeded-random';
export { isUint32 };

export type GachaRandomUnit = (seed: number, cursor: number) => number;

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
  return hashUtf8Uint32(JSON.stringify(['gacha-v1', rootSeed, scope, ownerId, poolId]));
}

export const gachaRandomWord = splitMix64Word;
export const readGachaUnit: GachaRandomUnit = splitMix64Unit;
