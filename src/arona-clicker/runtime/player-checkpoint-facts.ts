import type { Registry } from '../../data-services/registry/registry';
import { extra } from '../../engine/extra/index';
import type {
  CharacterFacts, CharacterSaveScope, GlobalFacts, HoldingFacts, JsonObject, SaveScope, WorldFacts,
} from '../contracts/runtime/save-checkpoint';
import type { InitSnapshot, PlayerState } from '../types/state';
import type { VariantProgress } from '../types/character';
import { isJsonObject, readCheckpointJson, rejectInput } from './checkpoint-json';

function capturedObject(value: unknown, label: string): JsonObject {
  const wire = readCheckpointJson(value, 'capture');
  if (!isJsonObject(wire)) return rejectInput('internal-shape', label, 'The captured domain facts must be an object.');
  return wire;
}

function capturedRoster(value: PlayerState['roster']): JsonObject {
  const records: Record<string, unknown> = Object.create(null);
  for (const [id, variant] of Object.entries(value ?? {})) {
    // Gear is physically indexed. An unused earlier slot is an explicit null
    // in JSON, never a slice that moves the gear to another position.
    records[id] = variant.gear
      ? { ...variant, gear: Array.from(variant.gear, entry => entry ?? null) }
      : variant;
  }
  return capturedObject(records, 'roster');
}

const characterKeys = {
  roster: 'roster', fragments: 'roster', gachaState: 'gacha', chatRead: 'chatRead', equipmentsOwned: 'equips',
} as const satisfies Record<keyof CharacterFacts, CharacterSaveScope>;

type ScopeRegistry = Pick<Registry, 'characterScopeOf' | 'spots' | 'enhancements'>;

type CharacterProjection = Pick<PlayerState, 'roster' | 'fragments' | 'gachaState' | 'chatRead' | 'equipmentsOwned'>;

function splitCharacters(
  state: Readonly<CharacterProjection>, definitions: ScopeRegistry, scope: SaveScope, alreadyPartitioned: boolean,
): CharacterFacts {
  const owns = (key: keyof CharacterFacts) => alreadyPartitioned
    ? state[key] !== undefined : definitions.characterScopeOf(characterKeys[key]) === scope;
  return Object.freeze({
    ...(owns('roster') ? { roster: capturedRoster(state.roster) } : {}),
    ...(owns('fragments') ? { fragments: Object.freeze({ ...state.fragments }) } : {}),
    ...(owns('gachaState') ? { gachaState: capturedObject(state.gachaState ?? {}, 'gachaState') } : {}),
    ...(owns('chatRead') ? { chatRead: Object.freeze({ ...state.chatRead }) } : {}),
    ...(owns('equipmentsOwned') ? { equipmentsOwned: Object.freeze([...(state.equipmentsOwned ?? [])]) } : {}),
  });
}

function spotPartition<T>(definitions: ScopeRegistry, values: Record<string, T>, scope: SaveScope): Readonly<Record<string, T>> {
  return Object.freeze(Object.fromEntries(Object.entries(values).filter(([key]) =>
    Boolean(definitions.spots.get(key)?.global) === (scope === 'global'))));
}

function enhancementPartition(definitions: ScopeRegistry, values: readonly string[], scope: SaveScope): readonly string[] {
  return Object.freeze(values.filter(key =>
    (definitions.enhancements.get(key)?.attachment?.kind === 'global') === (scope === 'global')));
}

type ScopedRuntimeFacts = Pick<PlayerState, 'spotLevels' | 'spotManagers' | 'unlockedEnhancements'> & CharacterProjection;
function holdings(
  state: Readonly<ScopedRuntimeFacts>, definitions: ScopeRegistry, scope: SaveScope,
  additional: Pick<HoldingFacts, 'resources' | 'shopPurchaseRecords' | 'extras'>, alreadyPartitioned = false,
): HoldingFacts {
  return {
    resources: Object.freeze({ ...additional.resources }),
    spotLevels: alreadyPartitioned ? Object.freeze({ ...state.spotLevels }) : spotPartition(definitions, state.spotLevels, scope),
    spotManagers: alreadyPartitioned ? Object.freeze({ ...state.spotManagers }) : spotPartition(definitions, state.spotManagers, scope),
    unlockedEnhancements: alreadyPartitioned ? Object.freeze([...state.unlockedEnhancements]) : enhancementPartition(definitions, state.unlockedEnhancements, scope),
    characters: splitCharacters(state, definitions, scope, alreadyPartitioned),
    shopPurchaseRecords: Object.freeze(Object.fromEntries(Object.entries(additional.shopPurchaseRecords)
      .map(([key, value]) => [key, Object.freeze({ ...value })]))),
    extras: additional.extras,
  };
}

/**
 * Global/active world projections start from ownership, not {...PlayerState}.
 * No registry state, visibility result, or live runtime table is persisted here.
 */
export function captureGlobalFacts(state: Readonly<PlayerState>, definitions: ScopeRegistry, gachaSeed: number): GlobalFacts {
  return Object.freeze({
    ...holdings(state, definitions, 'global', {
      resources: state.globalResources ?? {},
      shopPurchaseRecords: state.globalShopPurchaseRecords ?? {},
      extras: capturedObject(state.extras ?? extra.dict({}), 'global extras'),
    }),
    gachaSeed, recentCommerce: Object.freeze(structuredClone(state.recentCommerce ?? [])),
    unlockedInits: Object.freeze([...state.unlockedInits]), visitedInits: Object.freeze([...(state.visitedInits ?? [])]),
    informationRevealProgress: capturedObject(state.informationRevealProgress ?? { revealed: [] }, 'informationRevealProgress'),
    milestoneProgress: capturedObject(state.milestoneProgress ?? { completed: [] }, 'milestoneProgress'),
    customizations: capturedObject({
      activeTheme: state.activeTheme, themeLayerOrder: state.themeLayerOrder, entityThemeSlots: state.entityThemeSlots,
      charaCustom: state.charaCustom, userTheme: state.userTheme, customThemes: state.customThemes,
      themeAttachments: state.themeAttachments, entityPresentationSelections: state.entityPresentationSelections,
    }, 'customizations'),
    accountFacts: capturedObject({
      worldPool: state.worldPool, protoStats: state.protoStats, characterMemory: state.characterMemory,
      accountLevelCap: state.accountLevelCap, groupsOwned: state.groupsOwned,
      entityThemeDesignsOwned: state.entityThemeDesignsOwned,
      spotTagOverrides: state.spotTagOverrides,
    }, 'accountFacts'),
  });
}

export type SavedWorldTiming = Pick<WorldFacts, 'passiveCooldowns' | 'studentBlocks'>;

function worldRecordFacts(
  state: Readonly<Pick<PlayerState, 'resources' | 'currentAreaId' | 'visitedAreas' | 'collectedAreaMapIds'
    | 'inventory' | 'flags' | 'triggersCompleted' | 'shopPurchaseRecords'> & ScopedRuntimeFacts>,
  definitions: ScopeRegistry, extrasInput: InitSnapshot['extras'], timing: SavedWorldTiming, parked = false,
): WorldFacts {
  return Object.freeze({
    ...holdings(state, definitions, 'init', {
      resources: state.resources,
      shopPurchaseRecords: state.shopPurchaseRecords ?? {},
      extras: capturedObject(extrasInput ?? extra.dict({}), 'world extras'),
    }, parked),
    currentAreaId: state.currentAreaId ?? null,
    visitedAreas: Object.freeze([...(state.visitedAreas ?? [])]),
    collectedAreaMapIds: Object.freeze([...(state.collectedAreaMapIds ?? [])]),
    inventory: Object.freeze({ ...state.inventory }),
    flags: Object.freeze({ ...state.flags }),
    triggersCompleted: Object.freeze([...(state.triggersCompleted ?? [])]),
    passiveCooldowns: Object.freeze({
      entries: Object.freeze({ ...timing.passiveCooldowns.entries }),
      pools: Object.freeze({ ...timing.passiveCooldowns.pools }),
      edges: Object.freeze(timing.passiveCooldowns.edges.map(edge => Object.freeze({ ...edge }))),
    }),
    studentBlocks: Object.freeze(Object.fromEntries(Object.entries(timing.studentBlocks)
      .map(([key, value]) => [key, Object.freeze({ ...value })]))),
  });
}

/** The owner supplies already partitioned cooldown keys, not a potentially colliding flat legacy map. */
export function captureCurrentWorldFacts(
  state: Readonly<PlayerState>, definitions: ScopeRegistry, timing: SavedWorldTiming,
): WorldFacts {
  return worldRecordFacts(state, definitions, state.initExtras, timing);
}
export function captureParkedWorldFacts(
  snapshot: Readonly<InitSnapshot>, definitions: ScopeRegistry, timing: SavedWorldTiming,
): WorldFacts {
  return worldRecordFacts(snapshot, definitions, snapshot.extras, timing, true);
}

const customizationKeys = [
  'activeTheme', 'themeLayerOrder', 'entityThemeSlots', 'charaCustom', 'userTheme', 'customThemes',
  'themeAttachments', 'entityPresentationSelections',
] as const satisfies readonly (keyof PlayerState)[];
const accountKeys = [
  'worldPool', 'protoStats', 'characterMemory', 'accountLevelCap', 'groupsOwned', 'entityThemeDesignsOwned', 'spotTagOverrides',
] as const satisfies readonly (keyof PlayerState)[];

function cloneFields<K extends keyof PlayerState>(input: JsonObject, keys: readonly K[]): Partial<Pick<PlayerState, K>> {
  const result = {} as Partial<Pick<PlayerState, K>>;
  for (const key of keys) if (Object.prototype.hasOwnProperty.call(input, key)) {
    // The provider-specific preflight certifies fields outside the core facts.
    Object.defineProperty(result, key, {
      value: structuredClone(input[key]), enumerable: true, writable: true, configurable: true,
    });
  }
  return result;
}

function materializeCharacters(facts: CharacterFacts): CharacterProjection {
  const value = structuredClone(facts) as CharacterProjection;
  // Restore the live optional tuple after verifying the saved per-slot facts.
  for (const variant of Object.values(value.roster ?? {})) {
    if (variant.gear) variant.gear = variant.gear.map(entry => entry === null ? undefined : entry) as VariantProgress['gear'];
  }
  return value;
}

export type WorldPlayerFacts = Pick<InitSnapshot, 'resources' | 'spotLevels' | 'spotManagers' | 'visitedAreas'
  | 'inventory' | 'unlockedEnhancements' | 'flags' | 'triggersCompleted'
  | 'currentAreaId' | 'collectedAreaMapIds' | 'extras' | 'shopPurchaseRecords'> & CharacterProjection;

/** Applies only owned data; a validated domain owner still installs Story, RNG and effects. */
export function worldPlayerFacts(facts: WorldFacts): WorldPlayerFacts {
  return {
    resources: { ...facts.resources }, spotLevels: { ...facts.spotLevels }, spotManagers: { ...facts.spotManagers },
    visitedAreas: [...facts.visitedAreas], currentAreaId: facts.currentAreaId ?? undefined,
    collectedAreaMapIds: [...facts.collectedAreaMapIds], inventory: { ...facts.inventory },
    unlockedEnhancements: [...facts.unlockedEnhancements], flags: { ...facts.flags },
    triggersCompleted: [...facts.triggersCompleted],
    shopPurchaseRecords: structuredClone(facts.shopPurchaseRecords) as InitSnapshot['shopPurchaseRecords'],
    extras: structuredClone(facts.extras) as unknown as InitSnapshot['extras'],
    ...materializeCharacters(facts.characters),
  };
}
export type GlobalPlayerFacts = Pick<PlayerState, 'globalResources' | 'spotLevels' | 'spotManagers' | 'unlockedEnhancements'
  | 'globalShopPurchaseRecords' | 'extras' | 'unlockedInits' | 'visitedInits' | 'informationRevealProgress' | 'milestoneProgress'>
  & Partial<Pick<PlayerState, (typeof customizationKeys)[number] | (typeof accountKeys)[number]>>
  & CharacterProjection & Pick<PlayerState, 'gachaSeed' | 'recentCommerce'>;

export function globalPlayerFacts(facts: GlobalFacts): GlobalPlayerFacts {
  return {
    ...cloneFields(facts.customizations, customizationKeys),
    ...cloneFields(facts.accountFacts, accountKeys),
    ...materializeCharacters(facts.characters),
    gachaSeed: facts.gachaSeed, recentCommerce: structuredClone(facts.recentCommerce), globalResources: { ...facts.resources }, spotLevels: { ...facts.spotLevels },
    spotManagers: { ...facts.spotManagers }, unlockedEnhancements: [...facts.unlockedEnhancements],
    globalShopPurchaseRecords: structuredClone(facts.shopPurchaseRecords) as PlayerState['globalShopPurchaseRecords'],
    extras: structuredClone(facts.extras) as unknown as PlayerState['extras'],
    unlockedInits: [...facts.unlockedInits], visitedInits: [...facts.visitedInits],
    informationRevealProgress: structuredClone(facts.informationRevealProgress) as unknown as PlayerState['informationRevealProgress'],
    milestoneProgress: structuredClone(facts.milestoneProgress) as unknown as PlayerState['milestoneProgress'],
  };
}
