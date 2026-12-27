import type { PackCatalogEntry } from '../../contracts';
import { isReorderable, packCapabilities } from './datapack-workspace-view';
import type { DatapackWorkspaceSection } from './datapack-workspace-view';
import type { PackConfigurationDraft } from '../../../data-services/datapack/pack-manager';

export type { DatapackWorkspaceSection } from './datapack-workspace-view';
export type DatapackWorkspaceMode = 'classic' | 'development';

export interface DatapackWorkspaceSelection {
  section: DatapackWorkspaceSection;
  mode?: DatapackWorkspaceMode;
  selectedPackId: string | null;
  nextSearch?: string;
  metadataEdits?: Map<string, { displayName: string; author: string }>;
}

export interface DatapackEnablementDraft {
  busy?: boolean;
  draftEnabledIds: string[];
  draftOrder: string[];
  validation: { ok: boolean; errors: string[]; warnings: string[] } | null;
  lastResult: { ok: boolean; message: string } | null;
  lastApplyResult?: { ok: boolean; message: string; warning?: boolean } | null;
  conflicts?: readonly ConfigurationConflict[];
}

export type ConfigurationConflict =
  | { readonly kind: 'record-removed' | 'record-replaced'; readonly recordId: string }
  | { readonly kind: 'baseline-changed' };

export interface DatapackWorkspaceState extends DatapackEnablementDraft, DatapackWorkspaceSelection {}

function defaultPackSelection(entries: readonly PackCatalogEntry[]): string | null {
  const preferred = entries.find(entry => !(entry.capabilities?.required ?? entry.modName === 'base'));
  return (preferred ?? entries[0])?.id ?? null;
}

function currentConfiguration(entries: readonly PackCatalogEntry[], configuration?: PackConfigurationDraft): PackConfigurationDraft {
  return configuration ?? {
    enabledIds: entries.filter(entry => entry.enabled).map(entry => entry.id),
    order: entries.map(entry => entry.id),
  };
}

export function createDatapackWorkspaceState(
  entries: readonly PackCatalogEntry[],
  configuration?: PackConfigurationDraft,
  options: { section?: DatapackWorkspaceSection; mode?: DatapackWorkspaceMode; selectedPackId?: string | null } = {},
): DatapackWorkspaceState {
  const current = currentConfiguration(entries, configuration);
  return {
    section: options.section ?? 'all',
    mode: options.mode ?? 'classic',
    selectedPackId: options.selectedPackId === undefined ? defaultPackSelection(entries) : options.selectedPackId,
    draftEnabledIds: [...current.enabledIds],
    draftOrder: [...current.order],
    validation: null,
    lastResult: null,
  };
}

export function synchronizeDatapackWorkspaceState(workspace: DatapackWorkspaceState, entries: readonly PackCatalogEntry[]): void {
  synchronizeEnablementDraft(workspace, entries);
  if (workspace.selectedPackId && !entries.some(entry => entry.id === workspace.selectedPackId)) workspace.selectedPackId = defaultPackSelection(entries);
}

function synchronizeEnablementDraft(workspace: DatapackEnablementDraft, entries: readonly PackCatalogEntry[]): void {
  const known = new Set(entries.map(entry => entry.id));
  const order = workspace.draftOrder.filter(id => known.has(id));
  for (const entry of entries) if (!order.includes(entry.id)) order.push(entry.id);
  workspace.draftOrder = order;
  workspace.draftEnabledIds = workspace.draftEnabledIds.filter(id => known.has(id));
}

export function resetDatapackWorkspaceState(
  entries: readonly PackCatalogEntry[],
  configuration?: PackConfigurationDraft,
  current?: Pick<DatapackWorkspaceState, 'section' | 'mode' | 'selectedPackId'>,
): DatapackWorkspaceState {
  return createDatapackWorkspaceState(entries, configuration, {
    section: current?.section ?? 'all',
    mode: current?.mode ?? 'classic',
    selectedPackId: current?.selectedPackId ?? entries[0]?.id ?? null,
  });
}

export function selectDatapackPack(workspace: DatapackWorkspaceSelection, packId: string): void {
  workspace.section = 'all';
  workspace.selectedPackId = packId;
}

export function setDatapackSection(workspace: DatapackWorkspaceSelection, section: DatapackWorkspaceSection): void {
  workspace.section = section;
}

export function setDatapackWorkspaceMode(workspace: DatapackWorkspaceSelection, mode: DatapackWorkspaceMode): void {
  workspace.mode = mode;
}

export function setDatapackSelection(workspace: DatapackWorkspaceSelection, packId: string | null): void {
  workspace.selectedPackId = packId;
}

export function clearDatapackFeedback(workspace: DatapackEnablementDraft): void {
  workspace.validation = null;
  workspace.lastResult = null;
}

export function setDatapackValidation(
  workspace: DatapackEnablementDraft,
  validation: { ok: boolean; errors: readonly string[]; warnings: readonly string[] } | null,
): void {
  workspace.validation = validation
    ? { ok: validation.ok, errors: [...validation.errors], warnings: [...validation.warnings] }
    : null;
}

export function setDatapackResult(workspace: DatapackEnablementDraft, result: { ok: boolean; message: string } | null): void {
  workspace.lastResult = result;
}

export function hasDatapackWorkspaceChanges(
  workspace: DatapackEnablementDraft,
  configuration: PackConfigurationDraft | undefined,
): boolean {
  if (!configuration) return false;
  return JSON.stringify(workspace.draftEnabledIds) !== JSON.stringify(configuration.enabledIds)
    || JSON.stringify(workspace.draftOrder) !== JSON.stringify(configuration.order);
}

export function toggleDatapackDraftEnabled(workspace: DatapackEnablementDraft, packId: string): void {
  workspace.draftEnabledIds = workspace.draftEnabledIds.includes(packId)
    ? workspace.draftEnabledIds.filter(id => id !== packId)
    : [...workspace.draftEnabledIds, packId];
  clearDatapackFeedback(workspace);
}

export type DatapackDropResult = 'moved' | 'blocked' | 'ignored';
export type DatapackSwapResult = 'swapped' | 'blocked' | 'ignored';

/** 将未启用记录与同 ModName 的启用记录交换，并保留两侧原有位置。 */
export function swapDatapackDraftIntoEnabledSequence(
  workspace: DatapackEnablementDraft,
  entries: readonly PackCatalogEntry[],
  movingPackId: string,
  activeConflictId: string,
): DatapackSwapResult {
  const byId = new Map(entries.map(item => [item.id, item] as const));
  const moving = byId.get(movingPackId);
  const conflict = byId.get(activeConflictId);
  const baseConflictCanSwap = conflict?.modName === 'base' && moving?.modName === 'base';
  if (!moving || !conflict || movingPackId === activeConflictId
    || ((!isReorderable(moving) || !isReorderable(conflict)) && !baseConflictCanSwap)) return 'ignored';
  if (workspace.draftEnabledIds.includes(movingPackId)
    || !workspace.draftEnabledIds.includes(activeConflictId)
    || moving.modName !== conflict.modName) return 'blocked';

  const knownOrder = workspace.draftOrder.filter(id => byId.has(id));
  for (const entry of entries) if (!knownOrder.includes(entry.id)) knownOrder.push(entry.id);
  const enabledOrder = knownOrder.filter(id => workspace.draftEnabledIds.includes(id));
  const disabledOrder = knownOrder.filter(id => !workspace.draftEnabledIds.includes(id));
  const enabledIndex = enabledOrder.indexOf(activeConflictId);
  const disabledIndex = disabledOrder.indexOf(movingPackId);
  if (enabledIndex < 0 || disabledIndex < 0) return 'blocked';

  const nextEnabledOrder = [...enabledOrder];
  const nextDisabledOrder = [...disabledOrder];
  nextEnabledOrder[enabledIndex] = movingPackId;
  nextDisabledOrder[disabledIndex] = activeConflictId;
  const nextEnabledIds = nextEnabledOrder;
  const nextOrder = [...nextEnabledOrder, ...nextDisabledOrder];
  if (JSON.stringify(nextOrder) === JSON.stringify(knownOrder)) return 'ignored';
  workspace.draftEnabledIds = nextEnabledIds;
  workspace.draftOrder = nextOrder;
  clearDatapackFeedback(workspace);
  return 'swapped';
}

/** 在未启用/启用中列表之间移动单条记录；启用集顺序固定排在包库顺序前段。 */
export function moveDatapackDraftToColumn(
  workspace: DatapackEnablementDraft,
  entries: readonly PackCatalogEntry[],
  packId: string,
  targetEnabled: boolean,
  targetIndex: number,
): DatapackDropResult {
  const entry = entries.find(item => item.id === packId);
  if (!entry) return 'ignored';
  const capabilities = packCapabilities(entry);
  const currentlyEnabled = workspace.draftEnabledIds.includes(packId);
  if (currentlyEnabled === targetEnabled && !capabilities.reorderable) return 'ignored';
  if (currentlyEnabled !== targetEnabled && !capabilities.enableable) return 'blocked';

  const byId = new Map(entries.map(item => [item.id, item] as const));
  const knownOrder = workspace.draftOrder.filter(id => byId.has(id));
  for (const item of entries) if (!knownOrder.includes(item.id)) knownOrder.push(item.id);
  const enabled = new Set(workspace.draftEnabledIds);
  const enabledOrder = knownOrder.filter(id => enabled.has(id) && id !== packId);
  const disabledOrder = knownOrder.filter(id => !enabled.has(id) && id !== packId);
  const targetLength = targetEnabled ? enabledOrder.length : disabledOrder.length;
  const requiredIndex = targetEnabled ? enabledOrder.findIndex(id => byId.get(id)?.capabilities?.required) : -1;
  const minimumIndex = requiredIndex === 0 ? 1 : 0;
  const boundedIndex = Math.max(minimumIndex, Math.min(targetIndex, targetLength));

  if (targetEnabled && !currentlyEnabled) {
    if (enabledOrder.some(id => byId.get(id)?.modName === entry.modName)) return 'blocked';
    enabled.add(packId);
  } else if (!targetEnabled) {
    if (capabilities.required) return 'blocked';
    enabled.delete(packId);
  }
  // A bundled optional pack may be switched on/off, but keeps its place in the load order.
  if (!capabilities.reorderable) {
    workspace.draftEnabledIds = knownOrder.filter(id => enabled.has(id));
    clearDatapackFeedback(workspace);
    return 'moved';
  }

  const nextEnabledOrder = targetEnabled
    ? [...enabledOrder.slice(0, boundedIndex), packId, ...enabledOrder.slice(boundedIndex)]
    : enabledOrder;
  const nextDisabledOrder = targetEnabled
    ? disabledOrder
    : [...disabledOrder.slice(0, boundedIndex), packId, ...disabledOrder.slice(boundedIndex)];
  const nextOrder = [...nextEnabledOrder, ...nextDisabledOrder];
  if (JSON.stringify(nextOrder) === JSON.stringify(knownOrder)
    && currentlyEnabled === targetEnabled) return 'ignored';
  workspace.draftEnabledIds = knownOrder.filter(id => enabled.has(id));
  workspace.draftOrder = nextOrder;
  clearDatapackFeedback(workspace);
  return 'moved';
}

export type DatapackMoveResult = 'moved' | 'ignored' | 'blocked';

function paneKeyForEntry(entry: Pick<PackCatalogEntry, 'modName' | 'version'>): string {
  return `${entry.modName}@${entry.version}`;
}

export function moveDatapackDraft(
  workspace: DatapackEnablementDraft,
  entries: readonly PackCatalogEntry[],
  packId: string,
  delta: number,
): DatapackMoveResult {
  if (!isReorderable(entries.find(entry => entry.id === packId))) return 'ignored';
  const index = workspace.draftOrder.indexOf(packId);
  const target = index + delta;
  if (index < 0 || target < 0 || target >= workspace.draftOrder.length) return 'ignored';
  if (!isReorderable(entries.find(entry => entry.id === workspace.draftOrder[target]))) return 'blocked';
  const next = [...workspace.draftOrder];
  [next[index], next[target]] = [next[target], next[index]];
  workspace.draftOrder = next;
  clearDatapackFeedback(workspace);
  return 'moved';
}

/** 将同一 ModId + VersionId 的全部记录作为一个连续块移动。 */
export function moveDatapackPaneDraft(
  workspace: DatapackEnablementDraft,
  entries: readonly PackCatalogEntry[],
  paneKey: string,
  delta: number,
): DatapackMoveResult {
  const entryById = new Map(entries.map(entry => [entry.id, entry] as const));
  const order = workspace.draftOrder.filter(id => entryById.has(id));
  const knownIds = new Set(order);
  for (const entry of entries) if (!knownIds.has(entry.id)) order.push(entry.id);

  const idsByPane = new Map<string, string[]>();
  const paneOrder: string[] = [];
  for (const id of order) {
    const entry = entryById.get(id);
    if (!entry) continue;
    const key = paneKeyForEntry(entry);
    if (!idsByPane.has(key)) {
      idsByPane.set(key, []);
      paneOrder.push(key);
    }
    idsByPane.get(key)!.push(id);
  }

  const currentIndex = paneOrder.indexOf(paneKey);
  const currentIds = idsByPane.get(paneKey);
  if (currentIndex < 0 || !currentIds || !currentIds.every(id => isReorderable(entryById.get(id)))) return 'ignored';
  const targetIndex = currentIndex + delta;
  if (targetIndex < 0 || targetIndex >= paneOrder.length) return 'ignored';
  const targetIds = idsByPane.get(paneOrder[targetIndex]) ?? [];
  if (!targetIds.every(id => isReorderable(entryById.get(id)))) return 'blocked';

  const nextPaneOrder = [...paneOrder];
  [nextPaneOrder[currentIndex], nextPaneOrder[targetIndex]] = [nextPaneOrder[targetIndex], nextPaneOrder[currentIndex]];
  workspace.draftOrder = nextPaneOrder.flatMap(key => idsByPane.get(key) ?? []);
  clearDatapackFeedback(workspace);
  return 'moved';
}


type ApplyTicket = { readonly revision: number; readonly basis: string; readonly draft: PackConfigurationDraft };

export class PackConfigurationSession {
  private state?: DatapackEnablementDraft;
  private revision = 0;
  private baseline?: PackConfigurationDraft;
  private catalogRevisions?: ReadonlyMap<string, string | undefined>;
  private active?: ApplyTicket;
  private accepting = false;
  private readonly conflicts = new Map<string, ConfigurationConflict>();

  synchronize(entries: readonly PackCatalogEntry[], baseline?: PackConfigurationDraft): void {
    const formal = currentConfiguration(entries, baseline);
    const catalogRevisions = new Map(entries.map(entry => [entry.id, entry.contentDigest]));
    const previous = this.catalogRevisions;
    const catalogChanged = !previous || previous.size !== catalogRevisions.size
      || entries.some(entry => !previous.has(entry.id) || previous.get(entry.id) !== entry.contentDigest);
    const formalChanged = JSON.stringify(formal) !== JSON.stringify(this.baseline);
    const commonIds = (ids: readonly string[]) => ids.filter(id => previous?.has(id) && catalogRevisions.has(id));
    const hasBaselineConflict = this.baseline && (
      JSON.stringify(formal.enabledIds) !== JSON.stringify(this.baseline.enabledIds)
      || JSON.stringify(commonIds(formal.order)) !== JSON.stringify(commonIds(this.baseline.order))
    );
    if (!this.state) {
      this.reset(entries, formal);
    } else if (catalogChanged || (formalChanged && !this.accepting)) {
      const dirty = hasDatapackWorkspaceChanges(this.state, this.baseline);
      if (!this.active && !dirty && this.conflicts.size === 0) this.reset(entries, formal);
      else {
        for (const id of this.state.draftEnabledIds) {
          if (!catalogRevisions.has(id)) this.conflicts.set(`record:${id}`, { kind: 'record-removed', recordId: id });
          else if (previous?.has(id) && previous.get(id) !== catalogRevisions.get(id)) {
            this.conflicts.set(`record:${id}`, { kind: 'record-replaced', recordId: id });
          }
        }
        if (dirty && hasBaselineConflict && !this.accepting) this.conflicts.set('baseline', { kind: 'baseline-changed' });
        synchronizeEnablementDraft(this.state, entries);
        this.revision++;
        clearDatapackFeedback(this.state);
      }
    }
    this.baseline = { enabledIds: [...formal.enabledIds], order: [...formal.order] };
    this.catalogRevisions = catalogRevisions;
  }

  read(): (DatapackEnablementDraft & { revision: number }) | undefined {
    if (!this.state) return undefined;
    const { draftEnabledIds, draftOrder, validation, lastResult, lastApplyResult } = this.state;
    return {
      revision: this.revision, busy: Boolean(this.active), draftEnabledIds: [...draftEnabledIds], draftOrder: [...draftOrder],
      validation: validation && { ...validation, errors: [...validation.errors], warnings: [...validation.warnings] },
      lastResult: lastResult && { ...lastResult },
      lastApplyResult: lastApplyResult && { ...lastApplyResult },
      conflicts: Array.from(this.conflicts.values(), conflict => ({ ...conflict })),
    };
  }

  reset(entries: readonly PackCatalogEntry[], baseline?: PackConfigurationDraft): void {
    const formal = currentConfiguration(entries, baseline);
    this.baseline = { enabledIds: [...formal.enabledIds], order: [...formal.order] };
    this.catalogRevisions = new Map(entries.map(entry => [entry.id, entry.contentDigest]));
    this.conflicts.clear();
    this.state = {
      draftEnabledIds: [...this.baseline.enabledIds], draftOrder: [...this.baseline.order],
      validation: null, lastResult: null, lastApplyResult: this.state?.lastApplyResult,
    };
    this.revision++;
  }

  move(revision: number, entries: readonly PackCatalogEntry[], id: string, enabled: boolean, index: number) {
    if (!this.state || revision !== this.revision) return 'blocked';
    const result = moveDatapackDraftToColumn(this.state, entries, id, enabled, index);
    if (result === 'moved') this.revision++;
    return result;
  }

  swap(revision: number, entries: readonly PackCatalogEntry[], id: string, conflict: string) {
    if (!this.state || revision !== this.revision) return 'blocked';
    const result = swapDatapackDraftIntoEnabledSequence(this.state, entries, id, conflict);
    if (result === 'swapped') this.revision++;
    return result;
  }

  /** Replace only the open configuration draft with an explicitly chosen ordered combination. */
  refillCombination(revision:number,entries:readonly PackCatalogEntry[],ids:readonly string[]):boolean {
    if(!this.state||this.active||revision!==this.revision)return false;
    const byId=new Map(entries.map(entry=>[entry.id,entry])),unique=new Set(ids);
    if(!ids.length||unique.size!==ids.length||ids.some(id=>!byId.has(id))
      ||new Set(ids.map(id=>byId.get(id)!.modName)).size!==ids.length
      ||(entries.some(row=>row.modName==='base')&&!ids.some(id=>byId.get(id)?.modName==='base')))return false;
    const remainder=this.state.draftOrder.filter(id=>byId.has(id)&&!unique.has(id));
    const known=new Set([...ids,...remainder]);
    this.state.draftEnabledIds=[...ids];
    this.state.draftOrder=[...ids,...remainder,...entries.filter(row=>!known.has(row.id)).map(row=>row.id)];
    this.conflicts.clear();clearDatapackFeedback(this.state);this.revision++;
    return true;
  }

  report(result: DatapackEnablementDraft['lastResult']): void {
    if (this.state) setDatapackResult(this.state, result);
  }

  validate(validation: Parameters<typeof setDatapackValidation>[1]): void {
    if (this.state) setDatapackValidation(this.state, validation);
  }

  begin(revision: number, basis: string): ApplyTicket | undefined {
    if (!this.state || this.active || this.conflicts.size || revision !== this.revision) return undefined;
    this.active = { revision, basis, draft: {
      enabledIds: [...this.state.draftEnabledIds], order: [...this.state.draftOrder],
    } };
    return this.active;
  }

  isCurrent(ticket: ApplyTicket, basis: string): boolean {
    return this.active === ticket && ticket.revision === this.revision && ticket.basis === basis;
  }

  acknowledgeConflicts(revision: number): void {
    if (this.active || revision !== this.revision || !this.conflicts.size) return;
    this.conflicts.clear();
    this.revision++;
  }

  async apply<T>(ticket: ApplyTicket, execute: () => T | Promise<T>): Promise<T> {
    if (this.active !== ticket || ticket.revision !== this.revision) throw new Error('数据包草案已变化，请重新核对。');
    this.accepting = true;
    try { return await execute(); }
    finally { this.accepting = false; }
  }

  finish(ticket: ApplyTicket, outcome: {
    ok: boolean; message: string; validation: Parameters<typeof setDatapackValidation>[1];
    committed?: boolean; pendingOperationId?: string; observationWarning?: boolean;
  }, entries: readonly PackCatalogEntry[], formal?: PackConfigurationDraft): void {
    if (this.active !== ticket) return;
    this.active = undefined;
    const current = this.revision === ticket.revision;
    if (outcome.ok) {
      this.baseline = currentConfiguration(entries, formal ?? ticket.draft);
      if (current) this.reset(entries, this.baseline);
      this.synchronize(entries, this.baseline);
    }
    if (current) {
      if (this.state) this.state.lastApplyResult = { ok: outcome.ok || outcome.committed === true, message: outcome.message,
        warning: Boolean(outcome.committed && !outcome.ok || outcome.pendingOperationId || outcome.observationWarning) };
      this.validate(outcome.validation);
      this.report(null);
    }
  }
}
