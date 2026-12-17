import type { Registry } from '../../data-services/registry/registry';
import type { CharacterStatSubject, CharacterStatistics } from '../../engine/contracts/stats';
import type { AronaClickerState } from '../types/state';
import { progressOwner } from './progress-owner';

export interface CharacterHistoryIdentity {
  readonly protoId: string;
  readonly variantId: string;
  readonly characterOrigin: string;
  readonly variantOrigin: string;
}
export interface CharacterHistoryRow extends CharacterHistoryIdentity {
  acquisitions: number;
  peakLevel: number;
  peakStars: number;
  peakAffection: number;
  appliedExp: number;
  appliedAffectionExp: number;
  spentFragments: number;
  spentMaterials: Record<string, number>;
}
export type CharacterHistory = Record<string, CharacterHistoryRow>;
export type CharacterHistoryReader = (id: string) => CharacterHistoryIdentity | undefined;

export const characterHistoryKey = (identity: CharacterHistoryIdentity): string =>
  JSON.stringify([identity.protoId, identity.characterOrigin, identity.variantId, identity.variantOrigin]);

const empty = () => ({
  acquisitions: 0, peakLevel: 0, peakStars: 0, peakAffection: 0,
  appliedExp: 0, appliedAffectionExp: 0, spentFragments: 0, spentMaterials: Object.create(null) as Record<string, number>,
});

function addMaterial(materials: Record<string, number>, id: string, count: number): void {
  const old = Object.prototype.hasOwnProperty.call(materials,id) ? materials[id] : 0;
  Object.defineProperty(materials,id,{ value:old+count, enumerable:true, configurable:true, writable:true });
}

export function readVariantHistory(state: Readonly<AronaClickerState>, identity: CharacterHistoryIdentity) {
  return state.characterHistory?.[characterHistoryKey(identity)];
}

/** The caller must already own a successful write in this same PlayerState draft. */
export function recordCharacterHistory(
  state: AronaClickerState, identity: CharacterHistoryIdentity,
  change: Partial<Omit<CharacterHistoryRow,keyof CharacterHistoryIdentity>>,
): void {
  if (!progressOwner(state, 'Global')) throw new Error('CharacterHistoryOwnerUnavailable');
  const key = characterHistoryKey(identity);
  // Cultivation cannot establish an acquisition for an unproven selection.
  if (!change.acquisitions && !state.characterHistory?.[key]) return;
  const history = state.characterHistory ??= {};
  const row = history[key] ??= { ...identity, ...empty() };
  row.acquisitions += change.acquisitions ?? 0;
  row.peakLevel = Math.max(row.peakLevel, change.peakLevel ?? 0);
  row.peakStars = Math.max(row.peakStars, change.peakStars ?? 0);
  row.peakAffection = Math.max(row.peakAffection, change.peakAffection ?? 0);
  row.appliedExp += change.appliedExp ?? 0;
  row.appliedAffectionExp += change.appliedAffectionExp ?? 0;
  row.spentFragments += change.spentFragments ?? 0;
  for (const [id, count] of Object.entries(change.spentMaterials ?? {})) {
    addMaterial(row.spentMaterials, id, count);
  }
}

/** The logical winning source disambiguates equal IDs; dormant rows can return after readoption. */
export function queryCharacterStatistics(
  state: Readonly<AronaClickerState>, registry: Pick<Registry, 'characters' | 'characterVariants'>,
  identityOf: CharacterHistoryReader, subject: CharacterStatSubject,
): CharacterStatistics | null {
  if (!progressOwner(state, 'Global')) return null;
  if (!(subject.kind === 'character' ? registry.characters : registry.characterVariants).has(subject.id)) return null;
  const totals = empty();
  let variantsAcquired = 0;
  const add = (variantId: string) => {
    const identity = identityOf(variantId);
    const row = identity && readVariantHistory(state, identity);
    if (!row) return;
    variantsAcquired += Number(row.acquisitions > 0);
    totals.acquisitions += row.acquisitions;
    totals.peakLevel = Math.max(totals.peakLevel, row.peakLevel);
    totals.peakStars = Math.max(totals.peakStars, row.peakStars);
    totals.peakAffection = Math.max(totals.peakAffection, row.peakAffection);
    totals.appliedExp += row.appliedExp;
    totals.appliedAffectionExp += row.appliedAffectionExp;
    totals.spentFragments += row.spentFragments;
    for (const [id, count] of Object.entries(row.spentMaterials)) {
      addMaterial(totals.spentMaterials, id, count);
    }
  };
  if (subject.kind === 'variant') add(subject.id);
  else for (const [id, variant] of registry.characterVariants) if (variant.proto === subject.id) add(id);
  return Object.freeze({ scope: 'global', ...totals, spentMaterials: Object.freeze(totals.spentMaterials), variantsAcquired });
}
