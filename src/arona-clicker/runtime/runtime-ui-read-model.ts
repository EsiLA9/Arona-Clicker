import type { GameReadModel, PackCatalogReadModel, PackCatalogCommands } from '../contracts';
import type { ContentCatalogQueryPort } from '../contracts/runtime/content-catalog';
import type { GameInstance } from './runtime-game-instance';

export interface RuntimeUiReadModel extends GameReadModel, Partial<PackCatalogReadModel> {
  readonly hasSavedCheckpoint: boolean;
  readonly packEditing: { readonly canCreate: boolean; readonly canReviseMetadata: boolean;
    readonly canCopyAuthorPack: boolean; readonly canExportAuthorArchive: boolean };
  readonly running: boolean;
  readonly registry: ContentCatalogQueryPort & Pick<GameInstance['registry'], 'loadedModNames' | 'spotsOfArea'>;
  readonly conditionSystem: GameReadModel['conditionSystem'] & Pick<GameInstance['conditionSystem'], 'evaluate'>;
  getWorldGeneration(): string;
  hasRuntimeDefinition(table: string, key: string): boolean;
}

export type RuntimeUiReadSource = Pick<GameInstance, Exclude<keyof RuntimeUiReadModel, keyof PackCatalogReadModel | 'getWorldGeneration' | 'hasSavedCheckpoint' | 'packEditing' | 'hasRuntimeDefinition' | 'getCurrentOfflineActivation'> | 'inits'>
  & Partial<PackCatalogReadModel & Pick<PackCatalogCommands, 'createEmptyEditingPack' | 'updateEditingPackMetadata' | 'createAuthorEditingPack' | 'exportAuthorArchive'>>
  & Pick<GameReadModel, 'getCurrentOfflineActivation'>
  & { readonly hasSavedCheckpoint?: boolean; readonly instanceId?: number };

const definitionTables = [
  'inits', 'areas', 'spots', 'maps', 'areaMaps', 'operationEvents', 'operationLocations', 'operationActions',
  'studentOperationProfiles', 'operationStrategyProfiles', 'operationCardPools', 'enhancements', 'activeStories',
  'passiveStories', 'stories', 'storyDirectories', 'items', 'dropTables', 'milestones', 'milestoneListeners',
  'achievements', 'funcletDefs', 'characters', 'resourceDefinitions', 'pics', 'charaProfiles', 'passivePools',
  'characterVariants', 'cultivateCurves', 'colorGroups', 'colorEquipments', 'themeDesigns', 'favoriteItems',
  'uniqueWeapons', 'traits', 'gears', 'gachaPools', 'shops', 'storyEntries',
] as const satisfies readonly (keyof GameInstance['registry'])[];
const catalogTableKeys = new Set<string>(definitionTables);

/** Active source lists are owning-runtime revision snapshots. Detach once without defeating editor cache identity. */
export function runningPackSourceReader(select: NonNullable<PackCatalogReadModel['getRunningPackSources']>) {
  let source: ReturnType<typeof select> | undefined;
  let projected: ReturnType<typeof select> | undefined;
  return () => {
    const next = select();
    if (source !== next) {
      projected = Object.freeze(next.map(row => Object.freeze({
        ...row, dependencies: Object.freeze([...row.dependencies]),
        stories: Object.freeze(row.stories.map(story => Object.freeze({ ...story }))),
        entries: Object.freeze(row.entries.map(entry => Object.freeze({ ...entry }))),
      })));
      source = next;
    }
    return projected!;
  };
}

function copy<T>(value: T): T { return value && typeof value === 'object' ? structuredClone(value) : value; }

/** Select named query operations as functions (capture no public service object or mutable result). */
function methods<T extends object, K extends keyof T>(select: () => T, ...keys: readonly K[]): Pick<T, K> {
  const port = {} as Pick<T, K>;
  for (const key of keys) Object.defineProperty(port, key, {
    enumerable: true,
    value: (...args: unknown[]) => {
      const source = select();
      const query = source[key];
      return typeof query === 'function' ? copy(Reflect.apply(query, source, args)) : undefined;
    },
  });
  return Object.freeze(port);
}

/** A caller can retain the table projection, but never the runtime Map or its definitions. */
function table<V>(source: ReadonlyMap<string, V>): ReadonlyMap<string, V> {
  const entries = function* (): Generator<[string, V], undefined, unknown> {
    for (const [key, value] of source) yield [key, copy(value)];
    return undefined;
  };
  const result: ReadonlyMap<string, V> = {
    get size() { return source.size; },
    get: key => copy(source.get(key)), has: key => source.has(key),
    entries, keys: () => source.keys(),
    values: function* (): Generator<V, undefined, unknown> {
      for (const value of source.values()) yield copy(value);
      return undefined;
    },
    forEach: (callback, self) => { for (const [key, value] of entries()) callback.call(self, value, key, result); },
    [Symbol.iterator]: entries,
  };
  return Object.freeze(result);
}

const tables = new WeakMap<object, ReadonlyMap<string, unknown>>();

function tableProperties<T extends object, K extends keyof T>(source: T, ...keys: readonly K[]): Pick<T, K> {
  const rows = {} as Pick<T, K>;
  for (const key of keys) Object.defineProperty(rows, key, {
    enumerable: true,
    get: () => {
      const current = source[key] as ReadonlyMap<string, unknown>;
      const previous = tables.get(current);
      if (previous) return previous;
      const readonly = table(current);
      tables.set(current, readonly);
      return readonly;
    },
  });
  return rows;
}

/** Project by field at access time. Rendering a clock or amount never clones the whole save. */
function observeState(source: GameInstance['state']): GameInstance['state'] {
  return new Proxy(Object.create(null) as GameInstance['state'], {
    get: (_target, key) => copy(Reflect.get(source, key)),
    has: (_target, key) => Reflect.has(source, key),
    ownKeys: () => Reflect.ownKeys(source),
    getOwnPropertyDescriptor: (_target, key) => Reflect.has(source, key) ? {
      configurable: true, enumerable: true, writable: false, value: copy(Reflect.get(source, key)),
    } : undefined,
    set: () => false, defineProperty: () => false, deleteProperty: () => false,
    setPrototypeOf: () => false, preventExtensions: () => false,
  });
}

/** The real UI projection. Adding a read-model capability requires an explicit binding here. */
export function createRuntimeUiReadModel(source: RuntimeUiReadSource): RuntimeUiReadModel {
  let state: GameInstance['state'] | undefined;
  let observed: GameInstance['state'] | undefined;
  let catalogSource: GameInstance['registry'] | undefined;
  let catalog: RuntimeUiReadModel['registry'] | undefined;
  let worldSource: GameInstance['world'] | undefined;
  let world: RuntimeUiReadModel['world'] | undefined;
  return Object.freeze<RuntimeUiReadModel>({
    get state() {
      const live = source.state;
      if (live !== state) { state = live; observed = observeState(live); }
      return observed!;
    },
    get running() { return source.running; },
    get hasSavedCheckpoint() { return Boolean(source.hasSavedCheckpoint); },
    packEditing: Object.freeze({
      canCreate: typeof source.createEmptyEditingPack === 'function',
      canReviseMetadata: typeof source.updateEditingPackMetadata === 'function',
      canCopyAuthorPack: typeof source.createAuthorEditingPack === 'function',
      canExportAuthorArchive: typeof source.exportAuthorArchive === 'function',
    }),
    ...(source.getCurrentOfflineActivation ? methods(() => source, 'getCurrentOfflineActivation') : {}),
    ...(source.getPackCatalog ? methods(() => source, 'getPackCatalog') : {}),
    ...(source.getPackCombinations ? methods(() => source, 'getPackCombinations') : {}),
    ...(source.getPackRecord ? methods(() => source, 'getPackRecord') : {}),
    ...(source.getPackOrganizationStatus ? methods(() => source, 'getPackOrganizationStatus') : {}),
    ...(source.getStoryPackSources ? methods(() => source, 'getStoryPackSources') : {}),
    ...(source.getRunningPackRevision ? methods(() => source, 'getRunningPackRevision') : {}),
    ...(source.getRunningPackSources ? { getRunningPackSources: runningPackSourceReader(() => source.getRunningPackSources!()) } : {}),
    ...(source.getRunningPackId ? methods(() => source, 'getRunningPackId') : {}),
    ...(source.getRunningStoryPackId ? methods(() => source, 'getRunningStoryPackId') : {}),
    ...(source.getRuntimeMod ? methods(() => source, 'getRuntimeMod') : {}),
    ...(source.getPackConfiguration ? methods(() => source, 'getPackConfiguration') : {}),
    ...(source.getPackConfigurationPersistence ? methods(() => source, 'getPackConfigurationPersistence') : {}),
    ...(source.isPackInteractionBlocked ? methods(() => source, 'isPackInteractionBlocked') : {}),
    get registry() {
      const live = source.registry;
      if (live !== catalogSource) {
        catalogSource = live;
        const entries = tableProperties(live, 'inits', 'areas', 'areaMaps', 'spots', 'enhancements', 'funcletDefs', 'stories',
            'activeStories', 'passiveStories', 'passivePools', 'items', 'characters', 'characterVariants', 'pics', 'gachaPools',
            'shops', 'operationEvents', 'studentOperationProfiles', 'colorGroups', 'themeDesigns', 'colorEquipments',
            'storyEntries', 'resourceDefinitions', 'storyDirectories');
        const withMethods = Object.assign(entries, methods(() => live, 'initOwnerOf', 'areaOwnerOf', 'spotOwnerOf', 'characterVariantOwnerOf',
          'spotsOfArea', 'storyDirectoryCharacterOwner', 'storyDirectoryContentOwner'));
        Object.defineProperty(withMethods, 'loadedModNames', { enumerable: true, get: () => new Set(live.loadedModNames) });
        catalog = Object.freeze(withMethods) as unknown as RuntimeUiReadModel['registry'];
      }
      return catalog!;
    },
    get world() {
      const live = source.world;
      if (live !== worldSource) {
        worldSource = live;
        world = Object.freeze(Object.assign(tableProperties(live, 'inits', 'areas', 'spots'),
          methods(() => live, 'areasOfInit', 'spotsOfArea', 'effectiveSpotTags', 'tagName', 'tagDescription',
            'tagNameForSpotTag', 'tagDescriptionForSpotTag')));
      }
      return world!;
    },
    // Adopting content can preserve the world's progress ID and reopen the same Area under a new instance.
    getWorldGeneration: () => JSON.stringify([source.instanceId ?? null, source.inits.getRuntimeGeneration()]),
    hasRuntimeDefinition: (kind, key) => {
      const table = kind === 'resources' ? 'resourceDefinitions' : kind;
      return catalogTableKeys.has(table) && source.registry[table as typeof definitionTables[number]].has(key);
    },
    ...methods(() => source, 'getView', 'getAchievementView', 'availableAreaIds', 'reachableAreaIds', 'getAreaTravelStatus',
      'getStoryView', 'getDevLogs', 'getOperationObservations', 'getOperationObservation', 'getRecentCommerce', 'getEnhancementPurchaseQuote'),
    areaMap: methods(() => source.areaMap, 'getCollectedMapEntries', 'getAreaInfo', 'getEntryView', 'getView', 'getNodeView'),
    runtimeContentBrowser: methods(() => source.runtimeContentBrowser, 'getView', 'listDefinitions', 'getDefinition',
      'getReferences', 'getEntityRelations', 'getResourceRelations'),
    valueSystem: methods(() => source.valueSystem, 'evaluate'),
    conditionSystem: methods(() => source.conditionSystem, 'evaluate', 'evaluateExpr', 'evaluateGroup'),
    gameNumSystem: methods(() => source.gameNumSystem, 'evaluate', 'buildZoneNode', 'evaluateResourceGain', 'evaluateSpotYield', 'evaluateSpotYields'),
    affectorEngine: methods(() => source.affectorEngine, 'getPack', 'getMountPack', 'getActiveGraphCapabilitySources', 'getActiveGraphCapabilities'),
    rosterSystem: methods(() => source.rosterSystem, 'cultivationOf', 'affectionLevelOf', 'affectionExpOf', 'affectionLevelCapOf',
      'getVariant', 'getAllVariants', 'getOwned', 'isOwned', 'shardsOf', 'contactGroups', 'codex'),
    availabilityService: methods(() => source.availabilityService, 'isPoolClosed', 'worldPool', 'drawableOf', 'availableVariantIds'),
    colorSystem: methods(() => source.colorSystem, 'selectThemeInput', 'runtimeTheme', 'selectorBaseTheme', 'runtimeThemeDiagnostics', 'getGroup', 'getAllGroups',
      'isGroupOwned', 'ownedGroups', 'describeGroup', 'themeSwatchColor', 'scopeThemeTokens', 'entityThemeOptions', 'ownedDesigns',
      'isDesignOwned', 'entityThemeOverride', 'themeFromThemeDef'),
    entityPresentation: methods(() => source.entityPresentation, 'resolve', 'options'),
    colorEquipmentSystem: methods(() => source.colorEquipmentSystem, 'getDef', 'getAll', 'isOwned', 'ownedEquipments', 'groupOf',
      'avatarColorsForGroup', 'avatarColors', 'passivesOf'),
    gearSystem: methods(() => source.gearSystem, 'getDef', 'tierDefOf', 'slotsOf', 'viewOf', 'effectsOf'),
    gachaService: methods(() => source.gachaService, 'getPool', 'countersOf', 'quotePull'),
    spotFunctionalitySystem: methods(() => source.spotFunctionalitySystem, 'definitionsOf', 'functionalitiesOf', 'hasFunctionality'),
    shopService: methods(() => source.shopService, 'getShop', 'listResourceDefinitions', 'availability', 'quote', 'unitPrice'),
    statsService: methods(() => source.statsService, 'getSnapshot', 'getContext', 'characterStatistics', 'evaluate', 'hasCompletedStoryThisRun'),
    pics: methods(() => source.pics, 'urlOf', 'defOf', 'list','onChanged'),
    userThemeService: methods(() => source.userThemeService, 'get', 'capability'),
    story: methods(() => source.story, 'getActiveStoryChannel', 'getPlaybackView', 'getReplayPlaybackView', 'getReplayStoryView',
      'getReplaySendState', 'getAreaStoryDeliveries', 'hasCompletedStory', 'getStoryReplayStatus', 'getStoryDirectory', 'readyStepCount',
      'getSendState', 'getCurrentStoryView', 'isBlockingInteraction', 'isBlockingMovement'),
    spot: methods(() => source.spot, 'getEffectiveMaxLevel', 'getPaymentOptions', 'getGrowthPreview'),
    operationEntry: methods(() => source.operationEntry, 'getView', 'getAdmissionSummary', 'getLaunchEntries', 'previewSceneActionBatch'),
    mapRun: methods(() => source.mapRun, 'getEntryView', 'getCards', 'resolveCardReference', 'previewReplacement', 'getSnapshot',
      'getResult', 'getFailureResult', 'getCurrentEncounter', 'getWorkspaceView', 'getFailureWorkspaceView', 'previewSources'),
  });
}
