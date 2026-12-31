import { runningPackSourceReader } from './runtime-ui-read-model';
import type { EventBus } from '../../engine/core/event-bus';
import type { DevLog } from '../../engine/core/dev-log';
import type { AronaClickerRuntime } from './runtime';
import type { RuntimeProgressPort } from '../contracts/runtime/progress-port';
import type { PackCatalogReadModel, PackCatalogCommands } from '../contracts';
import type { PackWorkingCopies } from '../../data-services/datapack/working-copy';

type MethodKeys<T> = { [K in keyof T]-?: NonNullable<T[K]> extends (...args: never[]) => unknown ? K : never }[keyof T];

const catalogKeys = ['readPackWorkStates', 'getPackOrganizationStatus', 'onPackOrganizationChange', 'getPackCatalog', 'getPackCombinations',
  'getPackRecord', 'getStoryPackSources', 'getRunningPackRevision', 'isPackInteractionBlocked', 'getRunningPackSources', 'getEditorPackSources',
  'getRunningPackId', 'getRunningStoryPackId', 'getEditingPackDraft', 'getPackConfiguration', 'getPackConfigurationPersistence',
  'subscribePackLibrary', 'getRuntimeMod', 'getRuntimeContentState', 'getRuntimeWorldState'] as const satisfies readonly MethodKeys<PackCatalogReadModel>[];
const packKeys = ['setPackEnabled', 'reorderPacks', 'applyEnabledPacks', 'removePack', 'removePackFromDirectory', 'reviewPackRemoval',
  'createEditingPack', 'createAuthorEditingPack', 'convertEditingPackToNormal', 'savePackWorkForRelease', 'convertAuthorPackToNormal',
  'exportAuthorArchive', 'updateEditingPackMetadata', 'canOpenAuthorFilePack', 'openEditingPack', 'validatePackConfiguration',
  'applyPackConfiguration', 'setPackSelection', 'applyPackSelection', 'createEmptyEditingPack', 'createEmptyAuthorEditingPack',
  'clonePackAsEditing', 'exportPackRecord', 'applyRuntimeMod', 'applyRuntimeWorldDraft', 'setRuntimeModMetadata',
  'removeRuntimeSpotData', 'removeRuntimeMod'] as const satisfies readonly MethodKeys<PackCatalogCommands>[];
const authorKeys = ['listAuthorSwitchRecovery', 'restoreAuthorSwitchRecovery', 'discardAuthorSwitchRecovery', 'exportAuthorSwitchRecovery',
  'openWorkingContentQuery', 'checkLegacyStoryRenameScope', 'openPackWorkingCopy', 'canOpenAuthorFilePack', 'hasStoredAuthorFilePack', 'openAuthoringWorkingView', 'restoreAuthorEditorFile',
  'hasAuthorEditorFileVersion', 'readAuthorEditorFileVersion', 'makeAuthorEditorFileVersionCurrent',
  'authorPathContinues', 'getAuthorContentSession', 'getAppliedWorkingRevision', 'createWorkingStoryAuthoringPreview'] as const satisfies readonly MethodKeys<AronaClickerRuntime>[];
const workingKeys = ['actionTicket', 'retryAction', 'saveAction', 'savedStamp', 'authorBaseline', 'authorHead', 'authorSaveState', 'authorSnapshot', 'commitAuthorOrganization', 'flush', 'freeze',
  'get', 'isAuthorView', 'isDirty', 'owns', 'reconcileAuthorView', 'redo', 'restoreBaselineFile', 'savedRevision', 'subscribe',
  'subscribePersistence', 'undo', 'write', 'writeFrom', 'capture', 'workingFileVector', 'workingStamp'] as const satisfies readonly MethodKeys<PackWorkingCopies>[];

type WorkbenchKeys = typeof authorKeys[number] | 'legacyAuthoringRetired'
  | 'getRunningPackSources' | 'getEditorPackSources' | 'getRunningPackRevision' | 'readPackWorkStates' | 'getPackConfiguration' | 'getPackCatalog';
export type RuntimeWorkingCopyPort = Pick<PackWorkingCopies, typeof workingKeys[number] | 'available' | 'hasUnsavedWork'>;
export type RuntimeWorkbenchPort = Partial<Pick<AronaClickerRuntime, 'getRunningPackSources' | 'getEditorPackSources' | 'getRunningPackRevision' | 'listAuthorSwitchRecovery' | 'restoreAuthorSwitchRecovery'
  | 'discardAuthorSwitchRecovery' | 'exportAuthorSwitchRecovery' | 'openWorkingContentQuery' | 'checkLegacyStoryRenameScope' | 'hasAuthorEditorFileVersion' | 'getAuthorContentSession'>>
 & Pick<AronaClickerRuntime, Exclude<WorkbenchKeys, 'getRunningPackSources' | 'getEditorPackSources' | 'getRunningPackRevision' | 'listAuthorSwitchRecovery' | 'restoreAuthorSwitchRecovery'
  | 'discardAuthorSwitchRecovery' | 'exportAuthorSwitchRecovery' | 'openWorkingContentQuery' | 'checkLegacyStoryRenameScope' | 'hasAuthorEditorFileVersion' | 'getAuthorContentSession'>>
 & { readonly workingCopies: RuntimeWorkingCopyPort };

type IoKeys = 'registerParsedPack' | 'registerZipSource' | 'registerEditableArchive';
type AdoptionKeys = 'applySavedConfiguration' | 'applyWorkspaceConfiguration' | 'preflightSavedConfiguration';
type HostSource = {
  readonly eventBus: Pick<EventBus, 'observe' | 'observeAny'> & Partial<Pick<EventBus,'getObservationFailures'>>;
  readonly devLog: Pick<DevLog, 'record' | 'export'> & Partial<Pick<DevLog,'readProblems'>>;
};
type OptionalHost = Partial<Pick<PackCatalogReadModel, typeof catalogKeys[number]> & Pick<PackCatalogCommands, typeof packKeys[number]>
  & Pick<AronaClickerRuntime, WorkbenchKeys | IoKeys | AdoptionKeys | 'workingCopies' | 'captureAuthorWriteAuthority'> & RuntimeProgressPort>;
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
    ...(source.getEditorPackSources ? { getEditorPackSources: runningPackSourceReader(() => source.getEditorPackSources!()) } : {}),
  });
  const requireEditorWrite = (recordId: string) => {
    if (source.isPackInteractionBlocked?.() || !source.getEditorPackSources?.().some(row => row.packRecordId === recordId && row.editingMode === 'editing'))
      throw new Error('数据包当前未正式采用或不可编辑。');
  };
  const captureEditorWrite = (recordId: string, isCurrent: () => boolean = () => true) => {
    requireEditorWrite(recordId);
    if (source.captureAuthorWriteAuthority) return source.captureAuthorWriteAuthority(recordId, isCurrent);
    const revision = source.getRunningPackRevision?.();
    return () => isCurrent() && source.getRunningPackRevision?.() === revision && !source.isPackInteractionBlocked?.()
      && Boolean(source.getEditorPackSources?.().some(row => row.packRecordId === recordId && row.editingMode === 'editing'));
  };
  const author = source.workingCopies && source.getPackCatalog
    ? Object.freeze({
      ...bindings(source, [...authorKeys, 'getRunningPackSources', 'getEditorPackSources', 'getRunningPackRevision', 'readPackWorkStates', 'getPackConfiguration', 'getPackCatalog']),
      get legacyAuthoringRetired() { return Boolean(source.legacyAuthoringRetired); },
      workingCopies: Object.freeze({
        ...bindings(source.workingCopies, workingKeys),
        // New editing commands require current authority; an already accepted
        // save ticket retains its original record and may still settle.
        write: (...args:Parameters<PackWorkingCopies['write']>) => { requireEditorWrite(args[0]); return source.workingCopies!.write(...args); },
        writeFrom: (...args:Parameters<PackWorkingCopies['writeFrom']>) => { requireEditorWrite(args[0].recordId); return source.workingCopies!.writeFrom(...args); },
        undo: (...args:Parameters<PackWorkingCopies['undo']>) => { requireEditorWrite(args[0]); return source.workingCopies!.undo(...args); },
        redo: (...args:Parameters<PackWorkingCopies['redo']>) => { requireEditorWrite(args[0]); return source.workingCopies!.redo(...args); },
        commitAuthorOrganization: async (id: string, expected: Parameters<PackWorkingCopies['commitAuthorOrganization']>[1],
          plan: Parameters<PackWorkingCopies['commitAuthorOrganization']>[2], isCurrent?: () => boolean) =>
          source.workingCopies!.commitAuthorOrganization(id, expected, plan, captureEditorWrite(id, isCurrent)),
        reconcileAuthorView: async (id: string, selection?: Parameters<PackWorkingCopies['reconcileAuthorView']>[1], isCurrent?: () => boolean) =>
          source.workingCopies!.reconcileAuthorView(id, selection, captureEditorWrite(id, isCurrent)),
        restoreBaselineFile: async (copy: Parameters<PackWorkingCopies['restoreBaselineFile']>[0], path: string, isCurrent?: () => boolean) =>
          source.workingCopies!.restoreBaselineFile(copy, path, captureEditorWrite(copy.recordId, isCurrent)),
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
  // Runtime changes its active GameInstance while this host remains mounted.
  // Read only new problem rows; preserve the underlying bounded log/observation history.
  let diagnosticOwner:HostSource['devLog']|undefined,through=0;
  let lastFailure:ReturnType<EventBus['getObservationFailures']>[number]|undefined;
  const diagnostics=()=>{
    const log=source.devLog,changed=diagnosticOwner!==log;
    if(changed){diagnosticOwner=log;through=0;}
    const problems=log.readProblems?.(through);
    through=problems?.through??through;
    const failures=source.eventBus.getObservationFailures?.()??[];
    const from=lastFailure?failures.indexOf(lastFailure)+1:0;
    if(failures.length)lastFailure=failures[failures.length-1];
    return {changed,entries:problems?.entries??[],failures:failures.slice(from)};
  };
  return Object.freeze({ packs, author, adoption, progress, files, events, diagnostics, get legacyAuthoringRetired() { return Boolean(source.legacyAuthoringRetired); } });
}
