import { isBundledBase } from '../../data-services/datapack/pack-record';
import type { PackCatalogEntry, PackCatalogReadModel } from '../../arona-clicker/contracts';
import { buildDatapackWorkspaceView, dependencyState, packCapabilities } from '../../arona-clicker/services/runtime/datapack-workspace-view';
import type { UIContext } from '../runtime/context';
import type { DatapackWorkspaceState } from './datapack-workspace-state';

export function datapackSourceLabel(pack: PackCatalogEntry): string {
  if (pack.sourcePath) return '开发目录';
  return pack.sourceKind === 'builtin' || pack.sourceKind === 'bundle' ? '应用发布包' : '包库记录';
}

/** The digest identifies a library record (or the source of a fork), not the live working files. */
export function renderDatapackIntegrity(ctx: UIContext, pack: PackCatalogEntry): string {
  const rows = [['包记录内容摘要', pack.contentDigest], ['副本来源摘要', pack.sourceDigest]];
  const fields = rows.flatMap(([label, value]) => value
    ? [`<div><dt>${label}</dt><dd><code>${ctx.escapeHtml(value)}</code></dd></div>`] : []).join('');
  return fields
    ? `<details data-pack-integrity><summary>校验信息</summary><dl class="pack-detail-list">${fields}</dl></details>`
    : '';
}

export function datapackRecordIcon(pack: PackCatalogEntry): string | undefined {
  return pack.iconUrl && /^(?:data:image\/(?:svg\+xml|png|webp|jpeg|gif|avif);|blob:)/i.test(pack.iconUrl)
    ? pack.iconUrl : undefined;
}

export function canDragDatapack(pack: PackCatalogEntry, draftEnabled: boolean): boolean {
  return pack.capabilities?.reorderable !== false || (!draftEnabled && pack.modName === 'base');
}

const dependencyLabels = {
  'enabled-in-sequence': '已在当前序列',
  'available-not-enabled': '包库已有，未加入序列',
  missing: '包库中缺失',
};

export function createDatapackManagementView(ctx: UIContext, workspace?: DatapackWorkspaceState) {
  const host = ctx.game as UIContext['game'] & Partial<PackCatalogReadModel & Pick<import('../../arona-clicker/contracts/runtime/ui-read-model').RuntimeUiReadModel, 'packEditing'>>;
  const catalog = host.getPackCatalog?.();
  const view = buildDatapackWorkspaceView({
    entries: catalog?.entries ?? [],
    section: workspace?.section ?? 'all',
    draftOrder: workspace?.draftOrder,
    draftEnabledIds: workspace?.draftEnabledIds,
    selectedPackId: workspace?.selectedPackId,
    validation: workspace?.validation,
  });
  const mode = workspace?.mode ?? 'classic';
  const development = view.orderedEntries.filter(entry => Boolean(entry.sourcePath));
  const visible = mode === 'development' ? development : view.orderedEntries;
  const selected = view.selection;
  const isEnabled = (id: string) => view.draftEnabledIds.has(id);
  const capabilities = selected && packCapabilities(selected);
  const editing = selected?.editingMode === 'editing';
  const recordId = selected && (selected.packRecordId ?? selected.id);
  const related = selected ? view.entries.filter(entry => entry.modName === selected.modName && entry.id !== selected.id) : [];
  const conflict = related.find(entry => isEnabled(entry.id));
  const metadataEdit = recordId ? workspace?.metadataEdits?.get(recordId) : undefined;
  const metadata = selected && recordId && editing && !selected.capabilities?.metadataReadOnlyReason && host.packEditing?.canReviseMetadata && !selected.sourcePath
    && selected.sourceKind !== 'bundle' && selected.sourceKind !== 'builtin'
    ? { recordId, displayName: metadataEdit?.displayName ?? selected.name, author: metadataEdit?.author ?? selected.author ?? '' }
    : null;
  const actions: { action: string; label: string; group: 'content' | 'configuration' }[] = [];
  if (selected && capabilities) {
    if (capabilities.enableable) actions.push({
      action: 'enabled-toggle', label: isEnabled(selected.id) ? '不使用此包' : '使用此包', group: 'configuration',
    });
    if (editing) {
      actions.push({ action: 'open-editing', label: '打开编辑器', group: 'content' },
        { action: 'convert-normal', label: '复制为普通态', group: 'content' });
      if (host.packEditing?.canCopyAuthorPack) actions.push({ action: 'create-editing', label: '复制为新编辑态', group: 'content' });
      if (host.packEditing?.canExportAuthorArchive) actions.push(
        { action: 'export-editing', label: '导出可编辑归档', group: 'content' },
        { action: 'export-runtime', label: '导出运行 ZIP', group: 'content' });
    } else {
      actions.push({ action: 'create-editing', label: '复制为新编辑态', group: 'content' });
      if (host.packEditing?.canExportAuthorArchive && isBundledBase(selected.modName, selected.sourceKind)) {
        actions.push({ action: 'export-runtime', label: '导出运行 ZIP', group: 'content' });
      }
    }
    if (capabilities.removable && !selected.enabled && !isEnabled(selected.id)) {
      actions.push({ action: 'remove', label: '从包库移除', group: 'configuration' });
    }
  }
  // Header/catalog refreshes need the shared configuration and validation,
  // but only the inspector needs individual dependency rows.
  const dependenciesOfSelection=()=>{
    if(!selected?.dependencies.length)return [];
    const dependencyStatus = new Map((catalog?.dependencies ?? []).map(hint => [`${hint.packId}:${hint.dependency}`, hint.status]));
    return selected.dependencies.map(name => {
      const status = dependencyStatus.get(`${selected.id}:${name}`);
      return {
        name,
        formal: !selected.enabled ? '未启用（不校验）' : status === 'enabled' ? '已在序列' : status === 'available' ? '包库已有，未启用' : '缺失',
        draft: dependencyLabels[dependencyState(name, view.entries, view.draftEnabledIds)],
      };
    });
  };
  const conflicts = (workspace?.conflicts ?? []).map(conflict => {
    if (conflict.kind === 'baseline-changed') return '正式启用配置已变化，请重新核对当前草案。';
    const label = catalog?.entries.find(entry => entry.id === conflict.recordId)?.name ?? conflict.recordId;
    return conflict.kind === 'record-removed' ? `草案引用的数据包已移除：${label}` : `草案引用的数据包已替换：${label}`;
  });
  const persistence = host.getPackConfigurationPersistence?.();
  const persistenceFeedback = persistence?.status === 'failed'
    ? { ok: false, message: `当前正式配置保存失败：${persistence.error}` }
    : persistence?.status === 'pending' ? { ok: true, message: '正在保存当前正式配置。' }
      : persistence?.status === 'session-only' && persistence.acceptedRevision > 0
        ? { ok: true, message: '当前正式配置仅在本次会话有效。' } : undefined;
  const canEditDraft = !workspace?.busy;
  return {
    view, mode, workspace, visible, development, selected, capabilities, related, conflict, get dependencies(){return dependenciesOfSelection();}, metadata, actions, editing, isEnabled,
    conflicts, persistenceFeedback,
    available: Boolean(catalog), canCreate: Boolean(host.packEditing?.canCreate),
    canReviewApplication: Boolean(catalog) && canEditDraft && conflicts.length === 0,
    canDiscard: canEditDraft && (view.changed || conflicts.length > 0),
    canAcknowledge: canEditDraft && conflicts.length > 0,
    enabled: visible.filter(entry => isEnabled(entry.id)),
    disabled: visible.filter(entry => !isEnabled(entry.id)),
    get sourceIssues(){return mode === 'development' ? ctx.game.getDevLogs()
      .filter(entry => entry.source === 'datapack' && entry.message.startsWith('[Development Datapack]'))
      .slice(0, 12).map(entry => entry.message) : [];},
  };
}

export type DatapackManagementView = ReturnType<typeof createDatapackManagementView>;
