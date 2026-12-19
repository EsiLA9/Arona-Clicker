import type { PackCatalogEntry } from '../../arona-clicker/contracts';
import { packEntryColorStyle } from '../components/shared/pack-entry-color';
import type { UIContext } from '../runtime/context';
import { canDragDatapack, createDatapackManagementView, datapackRecordIcon, datapackSourceLabel, renderDatapackIntegrity, type DatapackManagementView } from './datapack-management-view';
import type { DatapackWorkspaceState } from './datapack-workspace-state';
import { renderEditorReviewFields, renderEditorReviewSection } from './editor-review';
import { editorToolIcon } from './editor-workspace';
import { createEditorWorkspaceColumn } from './editor-workspace-frame';
import type { EditorWorkbenchBusinessProjection, WorkbenchToolProvider } from './editor-workbench';
import type { BrowseInstanceSeed } from './browse-instance-manager';
import type { WorkbenchToolState } from './editor-browse-instances';
import type { DatapackWorkspaceSelection } from './datapack-workspace-state';
import type { WorkspaceColumnSpec, WorkspaceSlot } from '../components/shared/workspace-frame';
import { workingDefinitionButton } from './pack-working-definitions';
import { packSelectionHelp, renderPackWorkStatus } from './pack-work-state';

export const packManagementWorkType = 'pack-management';

type PackToolState = { readonly tool: DatapackWorkspaceSelection; readonly recordId?: string };

export function packToolSelection(state: WorkbenchToolState): DatapackWorkspaceSelection {
  return (state as PackToolState).tool;
}

export function reconcilePackToolSelection(state: WorkbenchToolState, entries: readonly PackCatalogEntry[]): void {
  const { tool, recordId } = state as PackToolState;
  if (recordId) tool.selectedPackId = findPackManagementRecord(entries, recordId)?.id ?? null;
  else if (tool.selectedPackId && !entries.some(entry => entry.id === tool.selectedPackId)) tool.selectedPackId = null;
}

export function findPackManagementRecord(entries: readonly PackCatalogEntry[], id: string): PackCatalogEntry | undefined {
  return entries.find(entry => entry.id === id || entry.packRecordId === id);
}

export function packManagementRecordSeed(id: string, entry?: PackCatalogEntry): BrowseInstanceSeed<PackToolState> {
  const recordId = entry?.packRecordId ?? entry?.id ?? id;
  return {
    kind: 'tool', providerKey: packManagementWorkType, reuseKey: JSON.stringify(['record', recordId]),
    target: { view: 'record', kind: packManagementWorkType, id: recordId },
    state: { tool: { section: 'all', mode: 'classic', selectedPackId: entry?.id ?? null }, recordId },
    presentation: { title: entry?.name ?? recordId, typeLabel: '数据包', icon: editorToolIcon('pack') },
  };
}

export function createPackManagementTool(readDraft: () => DatapackWorkspaceState | undefined,
  bind?: (selection: DatapackWorkspaceSelection) => WorkspaceColumnSpec['bind']): WorkbenchToolProvider {
  return {
    id: packManagementWorkType,
    name: '数据包管理',
    icon: editorToolIcon('apply'),
    create: () => ({ tool: { section: 'all', mode: 'classic', selectedPackId: null } satisfies DatapackWorkspaceSelection }),
    project(ctx, state, slots) {
      const draft = readDraft();
      const selection = packToolSelection(state);
      const project = createWorkbenchDatapackManagement(ctx, draft && { ...draft, ...selection }, (state as PackToolState).recordId, slots);
      return bind ? { ...project, columns: project.columns.map(column => ({ ...column, bind: bind(selection) })) } : project;
    },
  };
}

const part = 'data-pack-workspace-part="workbench"';

function renderPackIcon(ctx: UIContext, entry: PackCatalogEntry): string {
  const url = datapackRecordIcon(entry);
  const icon = url ? `<img src="${ctx.escapeHtml(url)}" alt="">` : editorToolIcon('pack');
  return `<span class="editor-pack-icon" aria-hidden="true" style="${packEntryColorStyle(entry.modName, entry.color)}">${icon}</span>`;
}

function renderTools(ctx: UIContext, model: DatapackManagementView): string {
  const sources = model.sourceIssues.length
    ? `<details class="editor-pack-diagnostics"><summary>未能加载的数据源 · ${model.sourceIssues.length}</summary><ul>${model.sourceIssues.map(issue => `<li>${ctx.escapeHtml(issue)}</li>`).join('')}</ul></details>`
    : '';
  return `<div class="editor-pack-tools" ${part}>
    <div class="editor-actions" role="group" aria-label="包库范围">
      <button type="button" class="mini-action" data-datapack-mode="classic" aria-pressed="${model.mode === 'classic'}">全部数据包</button>
      <button type="button" class="mini-action" data-datapack-mode="development" aria-pressed="${model.mode === 'development'}">开发目录</button>
    </div>
    <div class="editor-actions">
      <button type="button" class="mini-action editor-pack-tool" data-pack-import>${editorToolIcon('apply')} 导入 ZIP</button>
      ${model.canCreate ? `<button type="button" class="mini-action editor-pack-tool" data-pack-create-empty>${editorToolIcon('new')} 新建编辑态</button>` : ''}
    </div>
    ${sources}
  </div>`;
}

function renderRecord(ctx: UIContext, entry: PackCatalogEntry, model: DatapackManagementView, index: number): string {
  const e = ctx.escapeHtml;
  const enabled = model.isEnabled(entry.id);
  const draggable = canDragDatapack(entry, enabled);
  const selected = model.selected?.id === entry.id;
  return `<li class="editor-pack-row${selected ? ' is-selected' : ''}" data-pack-id="${e(entry.id)}" draggable="${draggable}">
    <button type="button" data-pack-select="${e(entry.id)}" aria-pressed="${selected}">
      ${renderPackIcon(ctx, entry)}
      <span class="editor-pack-row__text"><strong title="${e(entry.name)}">${e(entry.name)}</strong>
        <small>v${e(entry.version)}${entry.editingMode === 'editing' ? ' · 可编辑' : ''}${enabled !== entry.enabled
          ? (enabled ? ' · 将启用' : ' · 将停用') : ''}</small>
      </span>
      ${enabled ? `<span class="editor-pack-order" aria-label="加载顺序 ${index}">${index}</span>` : ''}
    </button>
    ${draggable ? '<span class="editor-pack-grip" title="拖动以更改状态或顺序" aria-hidden="true">⠿</span>' : ''}
  </li>`;
}

function renderLanes(ctx: UIContext, model: DatapackManagementView): string {
  if (!model.available) return '<p class="editor-empty">包库服务不可用</p>';
  const order = new Map(model.view.orderedEntries.filter(entry => model.isEnabled(entry.id)).map((entry, index) => [entry.id, index + 1]));
  const lane = (enabled: boolean, records: readonly PackCatalogEntry[]) => {
    const key = enabled ? 'enabled' : 'disabled';
    const title = enabled ? '要使用' : '不使用';
    return `<section class="editor-pack-lane" data-pack-dropzone="${key}">
      <h3>${title} <small>${records.length}</small></h3>
      <div class="editor-pack-list" data-scroll-owner="content-region" data-scroll-key="pack-${key}" data-pack-list="${key}" aria-label="${title}">
        ${records.length ? `<ol>${records.map(entry => renderRecord(ctx, entry, model, order.get(entry.id) ?? 0)).join('')}</ol>`
          : '<p class="editor-empty">此列表暂无数据包</p>'}
      </div>
    </section>`;
  };
  return `<p class="pack-selection-help">${model.mode === 'development'
    ? '这里只显示开发目录中的包；应用时也会使用其他已选中的包。' : packSelectionHelp}</p><div class="editor-pack-lanes" ${part} data-pack-dragger>${lane(false, model.disabled)}${lane(true, model.enabled)}</div>`;
}

function renderFooter(ctx: UIContext, model: DatapackManagementView): string {
  const e = ctx.escapeHtml;
  const report = model.workspace?.validation;
  const results = [model.workspace?.lastResult, model.workspace?.lastApplyResult, model.persistenceFeedback];
  const messages = [...(report?.errors ?? []), ...(report?.warnings ?? [])].filter(message => !results.some(result => result?.message === message));
  return `<div class="editor-pack-footer" ${part}>
    <div class="editor-pack-feedback">
      ${results.map(result => result ? `<p role="status" data-error="${!result.ok && !('warning' in result && result.warning)}">${e(result.message)}</p>` : '').join('')}
      ${model.conflicts.map(message => `<p role="status" data-error="true">${e(message)}</p>`).join('')}
      ${messages.length ? `<details class="editor-pack-diagnostics"><summary>校验详情 · ${messages.length}</summary><ul>${messages.map(message => `<li>${e(message)}</li>`).join('')}</ul></details>` : ''}
    </div>
    <div class="editor-actions">
      ${model.canAcknowledge ? '<button type="button" class="mini-action" data-pack-acknowledge>已核对冲突</button>' : ''}
      <button type="button" class="mini-action" data-pack-discard ${model.canDiscard ? '' : 'disabled'}>撤回名单修改</button>
      <button type="button" class="mini-action editor-pack-apply" data-pack-apply ${model.canReviewApplication ? '' : 'disabled'}>应用到游戏…</button>
    </div>
  </div>`;
}

function renderInspector(ctx: UIContext, model: DatapackManagementView, fixedRecordId?: string): string {
  const { selected, metadata, dependencies, related, conflict } = model;
  if (!selected) return '<p class="editor-empty">选择一条数据包记录以查看详情</p>';
  const e = ctx.escapeHtml;
  const draftEnabled = model.isEnabled(selected.id);
  const properties = renderEditorReviewFields(ctx, '数据包属性', [
    { label: 'Mod ID', content: `<code>${e(selected.modName)}</code>` },
    { label: '版本', content: e(selected.version) },
    { label: '记录模式', content: model.editing ? '编辑态' : '普通态' },
    { label: '作者', content: e(selected.author || '未填写') },
    { label: '来源', content: e(datapackSourceLabel(selected)) },
    ...(selected.sourcePath ? [{ label: '来源路径', content: e(selected.sourcePath) }] : []),
    ...(selected.icon ? [{ label: '图标路径', content: e(selected.icon) }] : []),
    { label: '导入时间', content: ctx.formatTime(selected.importedAt) },
    ...(draftEnabled === selected.enabled ? [] : [{ label: '应用后', content: draftEnabled ? '游戏将使用此包' : '游戏将停用此包' }]),
  ]);
  const form = metadata ? `<form class="editor-pack-form" data-pack-metadata="${e(metadata.recordId)}"><fieldset>
    <label>显示名称<input name="displayName" value="${e(metadata.displayName)}" required></label>
    <label>作者<input name="author" value="${e(metadata.author)}"></label>
    <p data-pack-form-error role="alert" hidden></p>
    <div class="editor-actions"><button class="mini-action" type="submit">保存元信息</button></div>
  </fieldset></form>` : '';
  const issues = model.view.issues.get(selected.id) ?? [];
  const dependencyRows = dependencies.length ? `<ul>${dependencies.map(dependency =>
    `<li><strong>${e(dependency.name)}</strong><small>正式：${dependency.formal}<br>草案：${dependency.draft}</small></li>`).join('')}</ul>` : '';
  const issueRows = issues.length ? `<ul class="editor-pack-issues">${issues.map(issue => `<li>${e(issue.detail)}</li>`).join('')}</ul>` : '';
  const relatedRows = related.length ? `<ul>${related.map(entry =>
    `<li><strong>${e(entry.name)} · v${e(entry.version)}</strong><small>${entry.editingMode === 'editing' ? '编辑态' : '普通态'} · ${entry.id === conflict?.id ? '草案占用启用槽位' : model.isEnabled(entry.id) ? '启用中' : '未启用'}</small></li>`).join('')}</ul>` : '';
  const actionGroup = (group: 'content' | 'configuration', label: string) => {
    const actions = model.actions.filter(item => item.group === group);
    return actions.length ? `<div class="editor-actions" role="group" aria-label="${label}">${actions.map(({ action, label: text }) =>
      `<button type="button" class="mini-action${action === 'remove' ? ' mini-action--danger' : ''}" data-pack-${action}="${e(selected.id)}">${text}</button>`).join('')}</div>` : '';
  };
  return `<div class="editor-pack-inspector" ${part}>
    <h3 class="editor-pack-identity">${renderPackIcon(ctx, selected)}<span>${e(selected.name)}</span></h3>
    ${fixedRecordId ? '' : `<button type="button" class="mini-action" data-editor-pack-record="${e(selected.packRecordId ?? selected.id)}">固定为标签</button>`}
    ${properties}
    ${renderDatapackIntegrity(ctx, selected)}
    ${renderPackWorkStatus(selected.id, e)}
    ${model.editing ? `<button type="button" class="mini-action" data-pack-working-files="${e(selected.id)}">编辑文件</button><button type="button" class="mini-action" data-pack-diagnostic-review="${e(selected.id)}">整理与检查</button>${workingDefinitionButton(ctx, selected.id)}` : ''}
    ${form}
    ${renderEditorReviewSection(ctx, 'pack-dependencies', '依赖', dependencyRows, '无依赖')}
    ${issueRows}
    ${renderEditorReviewSection(ctx, 'pack-versions', '同名版本', relatedRows, '无其他同名记录')}
    ${actionGroup('content', '内容与副本')}
    ${actionGroup('configuration', '启用与包库')}
  </div>`;
}

export function createWorkbenchDatapackManagement(ctx: UIContext, workspace?: DatapackWorkspaceState,
  fixedRecordId?: string, slots: readonly WorkspaceSlot[] = ['center', 'right']): EditorWorkbenchBusinessProjection {
  const model = createDatapackManagementView(ctx, workspace);
  const fixed = fixedRecordId && findPackManagementRecord(model.view.entries, fixedRecordId);
  const home = '<button type="button" class="mini-action" data-editor-workspace-action="work-type" data-editor-work-type="pack-management">打开数据包首页</button>';
  const columns = ([
    ['center', fixedRecordId ? '数据包记录' : '启用集与加载顺序',
      () => fixedRecordId ? home + (fixed ? renderInspector(ctx, model, fixedRecordId)
        : '<p class="editor-empty" role="status">该数据包记录已从包库移除或暂不可用。</p>') : renderTools(ctx, model) + renderLanes(ctx, model)],
    ['right', '数据包详情', () => renderInspector(ctx, model)],
  ] as const).filter(([slot]) => slots.includes(slot) && (!fixedRecordId || slot !== 'right')).map(([slot, title, content]) => createEditorWorkspaceColumn(ctx, {
    key: `pack-management-${slot}`, hostId: `pack-management-${slot}`, slot, bindingKey: packManagementWorkType,
    workspaceOwner: 'editor-workbench', themeScope: `${slot}.editor`,
    className: `pack-management-column pack-management-column--${slot}`,
    scroll: slot === 'center' && !fixedRecordId ? 'content' : 'auto', title, content: content(),
    footer: slot === 'center' && (!fixedRecordId || fixed) ? renderFooter(ctx, model) : undefined,
  }));
  return { columns, canDuplicate: false, commands: '', status: '数据包管理' };
}
