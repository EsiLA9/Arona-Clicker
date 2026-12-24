import { runningPackSourceReader } from './runtime-ui-read-model';
import type { EventBus } from '../../engine/core/event-bus';
import type { DevLog } from '../../engine/core/dev-log';
import type { AronaClickerRuntime } from './runtime';
import type { RuntimeProgressPort } from '../contracts/runtime/progress-port';
import type { PackCatalogReadModel, PackCatalogCommands } from '../contracts';
import type { PackWorkingCopies } from '../../data-services/datapack/working-copy';

type MethodKeys<T> = { [K in keyof T]-?: NonNullable<T[K]> extends (...args: never[]) => unknown ? K : never }[keyof T];

const catalogKeys = ['readPackWorkStates', 'getPackOrganizationStatus', 'onPackOrganizationChange', 'getPackCatalog', 'getPackCombinations',
  'getPackRecord', 'getStoryPackSources', 'getRunningPackRevision', 'isPackInteractionBlocked', 'getRunningPackSources',
  'getRunningPackId', 'getRunningStoryPackId', 'getEditingPackDraft', 'getPackConfiguration', 'getPackConfigurationPersistence',
  'subscribePackLibrary', 'getRuntimeMod', 'getRuntimeContentState', 'getRuntimeWorldState'] as const satisfies readonly MethodKeys<PackCatalogReadModel>[];
const packKeys = ['setPackEnabled', 'reorderPacks', 'applyEnabledPacks', 'removePack', 'removePackFromDirectory',
  'createEditingPack', 'createAuthorEditingPack', 'convertEditingPackToNormal', 'savePackWorkForRelease', 'convertAuthorPackToNormal',
  'exportAuthorArchive', 'updateEditingPackMetadata', 'canOpenAuthorFilePack', 'openEditingPack', 'validatePackConfiguration',
  'applyPackConfiguration', 'setPackSelection', 'applyPackSelection', 'createEmptyEditingPack', 'createEmptyAuthorEditingPack',
  'clonePackAsEditing', 'exportPackRecord', 'applyRuntimeMod', 'applyRuntimeWorldDraft', 'setRuntimeModMetadata',
  'removeRuntimeSpotData', 'removeRuntimeMod'] as const satisfies readonly MethodKeys<PackCatalogCommands>[];
const authorKeys = ['listAuthorSwitchRecovery', 'restoreAuthorSwitchRecovery', 'discardAuthorSwitchRecovery', 'exportAuthorSwitchRecovery',
  'openWorkingContentQuery', 'openPackWorkingCopy', 'canOpenAuthorFilePack', 'hasStoredAuthorFilePack', 'openAuthoringWorkingView', 'restoreAuthorEditorFile',
  'hasAuthorEditorFileVersion', 'readAuthorEditorFileVersion', 'makeAuthorEditorFileVersionCurrent',
  'authorPathContinues', 'getAuthorContentSession', 'getAppliedWorkingRevision', 'createWorkingStoryAuthoringPreview'] as const satisfies readonly MethodKeys<AronaClickerRuntime>[];
const workingKeys = ['actionTicket', 'retryAction', 'saveAction', 'savedStamp', 'authorBaseline', 'authorHead', 'authorSaveState', 'authorSnapshot', 'commitAuthorOrganization', 'flush', 'freeze',
  'get', 'isAuthorView', 'isDirty', 'owns', 'reconcileAuthorView', 'redo', 'restoreBaselineFile', 'savedRevision', 'subscribe',
  'subscribePersistence', 'undo', 'write', 'writeFrom', 'capture', 'workingFileVector', 'workingStamp'] as const satisfies readonly MethodKeys<PackWorkingCopies>[];

type WorkbenchKeys = typeof authorKeys[number] | 'legacyAuthoringRetired'
  | 'getRunningPackSources' | 'readPackWorkStates' | 'getPackConfiguration' | 'getPackCatalog';
export type RuntimeWorkingCopyPort = Pick<PackWorkingCopies, typeof workingKeys[number] | 'available' | 'hasUnsavedWork'>;
export type RuntimeWorkbenchPort = Partial<Pick<AronaClickerRuntime, 'getRunningPackSources' | 'listAuthorSwitchRecovery' | 'restoreAuthorSwitchRecovery'
  | 'discardAuthorSwitchRecovery' | 'exportAuthorSwitchRecovery' | 'openWorkingContentQuery' | 'hasAuthorEditorFileVersion' | 'getAuthorContentSession'>>
 & Pick<AronaClickerRuntime, Exclude<WorkbenchKeys, 'getRunningPackSources' | 'listAuthorSwitchRecovery' | 'restoreAuthorSwitchRecovery'
  | 'discardAuthorSwitchRecovery' | 'exportAuthorSwitchRecovery' | 'openWorkingContentQuery' | 'hasAuthorEditorFileVersion' | 'getAuthorContentSession'>>
 & { readonly workingCopies: RuntimeWorkingCopyPort };

type IoKeys = 'registerParsedPack' | 'registerZipSource' | 'registerEditableArchive';
type AdoptionKeys = 'applySavedConfiguration' | 'applyWorkspaceConfiguration' | 'preflightSavedConfiguration';
type HostSource = {
  readonly eventBus: Pick<EventBus, 'observe' | 'observeAny'>;
  readonly devLog: Pick<DevLog, 'record' | 'export'>;
};
type OptionalHost = Partial<Pick<PackCatalogReadModel, typeof catalogKeys[number]> & Pick<PackCatalogCommands, typeof packKeys[number]>
  & Pick<AronaClickerRuntime, WorkbenchKeys | IoKeys | AdoptionKeys | 'workingCopies'> & RuntimeProgressPort>;
export type RuntimeUiHostSource = HostSource & OptionalHost;

function bindings<T extends object, K extends MethodKeys<T>>(source: T, keys: readonly K[],
  output: (result: unknown, key: K) => unknown = result => result): Partial<Pick<T, K>> {
  const port = {} as Partial<Pick<T, K>>;
  for (const key of keys) if (typeof source[key] === 'function') Object.defineProperty(port, key, {
    enumerable: true,
    value: (...args: unknown[]) => output(Reflect.apply(source[key] as (...values: unknown[]) => unknown, source, args), key),
  });
  return port;
}

/** Non-gameplay host abilities, separated from the state read model and GameCommands. */
export function createRuntimeUiHost(source: RuntimeUiHostSource) {
  const packs = Object.freeze({
    ...bindings(source, catalogKeys, (value, key) => {
      if (key === 'onPackOrganizationChange' || key === 'subscribePackLibrary') return value;
      if (key === 'readPackWorkStates' && value instanceof Promise) return value.then(rows => structuredClone(rows));
      return value && typeof value === 'object' ? structuredClone(value) : value;
    }),
    ...bindings(source, packKeys),
    ...(source.getRunningPackSources ? { getRunningPackSources: runningPackSourceReader(() => source.getRunningPackSources!()) } : {}),
  });
  const author = source.workingCopies && source.getPackCatalog
    ? Object.freeze({
      ...bindings(source, [...authorKeys, 'getRunningPackSources', 'readPackWorkStates', 'getPackConfiguration', 'getPackCatalog']),
      get legacyAuthoringRetired() { return Boolean(source.legacyAuthoringRetired); },
      workingCopies: Object.freeze({
        ...bindings(source.workingCopies, workingKeys),
        get available() { return Boolean(source.workingCopies?.available); },
        get hasUnsavedWork() { return Boolean(source.workingCopies?.hasUnsavedWork); },
      }),
    }) as RuntimeWorkbenchPort
    : undefined;
  const adoption = source.applySavedConfiguration && source.applyWorkspaceConfiguration
    && (source.hasPersistentSession || !source.legacyAuthoringRetired && source.workingCopies?.available)
    ? Object.freeze({
      mode: source.hasPersistentSession ? 'formal' as const : 'session-only' as const,
      applySaved: source.applySavedConfiguration.bind(source),
      preflight: source.preflightSavedConfiguration?.bind(source),
      saveAndApply: source.applyWorkspaceConfiguration.bind(source),
    }) : undefined;
  const progress = Object.freeze({
    ...bindings(source, ['persistProgress', 'restoreProgress', 'resetSavedProgress','inspectSavedProgress','onSavedProgressChange']),
    get hasPersistentSession() { return Boolean(source.hasPersistentSession); },
  });
  const files = Object.freeze({
    ...bindings(source, ['registerParsedPack', 'registerZipSource', 'registerEditableArchive']),
    exportLog: (...args: Parameters<HostSource['devLog']['export']>) => source.devLog.export(...args),
  });
  const events = Object.freeze<HostSource['eventBus']>({
    observe: (type, handler, options) => source.eventBus.observe(type, handler, options),
    observeAny: (handler, options) => source.eventBus.observeAny(handler, options),
  });
  return Object.freeze({ packs, author, adoption, progress, files, events, get legacyAuthoringRetired() { return Boolean(source.legacyAuthoringRetired); } });
}
