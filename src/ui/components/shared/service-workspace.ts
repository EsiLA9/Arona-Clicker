import { patchEditorDOM } from '../../workspace/editor-dom';
import { packSelectionHelp, renderPackWorkStatus } from '../../workspace/pack-work-state';
import { collectedCharacterCount } from '../character/character-history';
import { displayName } from '../../../engine/core/display-name';
import type { UIContext } from '../../runtime/context';
import type { PackCatalogEntry } from '../../../arona-clicker/contracts/index';
import type { AchievementViewItem } from '../../../arona-clicker/read-model/achievement-view';
import type { PanelState } from '../../workspace/panel-state';
type ServicePageState = Pick<PanelState, 'datapackWorkspace'>;

import { packEntryColorStyle } from './pack-entry-color';
import type { DatapackWorkspaceView } from '../../../arona-clicker/services/runtime/datapack-workspace-view';
import { canDragDatapack, createDatapackManagementView, datapackRecordIcon, renderDatapackIntegrity, type DatapackManagementView } from '../../workspace/datapack-management-view';
import { renderWorkspaceFrame } from './workspace-frame';
import type { WorkspaceFrameSpec, WorkspaceColumnSpec } from '../../workspace/workspace-frame-contracts';

export type ServiceWorkspaceId = 'datapack' | 'saves' | 'records';

type ServiceColumn = 'navigation' | 'main' | 'inspector';

function hostId(service: ServiceWorkspaceId, column: ServiceColumn): string {
  if (service === 'datapack' && column === 'navigation') return 'leftPanel.service.datapack.workspace';
  const root = column === 'navigation' ? 'leftPanel' : column === 'main' ? 'centerPanel' : 'rightPanel';
  return `${root}.service.${service}.${column}`;
}

function escape(value: string): string {
  return value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character] ?? character));
}

function serviceTitle(service: ServiceWorkspaceId): string {
  return service === 'datapack' ? '数据包管理' : service === 'saves' ? '存读档' : '图鉴与统计';
}

function renderNavigation(service: ServiceWorkspaceId, model?: DatapackManagementView): string {
  const items = service === 'datapack'
    ? [
        { id: 'classic', label: '经典数据包', count: model ? model.view.entries.length - model.development.length : 0 },
        { id: 'development', label: '开发目录', count: model?.development.length ?? 0 },
      ]
    : service === 'saves'
      ? ['当前进度', '本地存档', '自动保存', '导入 / 导出', '存档检查'].map((label, index) => ({ id: String(index), label, count: null }))
      : ['图鉴总览', '故事', '学生', '设施与物品', '统计总览', '标签', '数据包贡献'].map((label, index) => ({ id: String(index), label, count: null }));
  return items.map((item, index) => {
    const active = service === 'datapack' ? (model?.mode ?? 'classic') === item.id : index === 0;
    const action = service === 'datapack' ? `data-datapack-mode="${item.id}"` : '';
    const count = item.count === null ? '' : `<small class="service-nav-count">${item.count}</small>`;
    return `<button class="nav-item service-nav-item ${active ? 'active' : ''}" type="button" ${action} aria-current="${active ? 'page' : 'false'}"><span class="nav-marker"></span><span>${escape(item.label)}</span>${count}<small>${active ? '当前' : '查看'}</small></button>`;
  }).join('');
}

function renderDatapackListEntry(
  pack: PackCatalogEntry,
  state: Pick<PanelState, 'datapackWorkspace'>,
  view: DatapackWorkspaceView,
  allowDrag = true,
): string {
  const selected = state.datapackWorkspace?.selectedPackId === pack.id;
  const draftEnabled = view.draftEnabledIds.has(pack.id);
  const editing = pack.editingMode === 'editing';
  const changed = draftEnabled !== pack.enabled;
  const source = pack.sourcePath ? `开发目录 · ${pack.sourcePath}` : pack.sourceKind === 'builtin' || pack.sourceKind === 'bundle' ? '应用发布包' : '包库记录';
  const sourceTone = pack.sourcePath ? 'development' : pack.sourceKind === 'builtin' || pack.sourceKind === 'bundle' ? 'release' : 'record';
  const baseSwapSource = !draftEnabled && pack.modName === 'base';
  const draggable = allowDrag && canDragDatapack(pack, draftEnabled);
  const dragTitle = baseSwapSource && pack.capabilities?.reorderable === false
    ? '拖动到启用中的 base 记录以交换'
    : '拖动以更改状态或顺序';
  return `<article class="pack-entry pack-entry--draggable ${selected ? 'is-selected' : ''} ${changed ? 'is-draft-changed' : ''}" data-pack-id="${escape(pack.id)}" draggable="${draggable ? 'true' : 'false'}" style="${packEntryColorStyle(pack.modName, pack.color)}">
    <button type="button" class="pack-entry-select" data-pack-select="${escape(pack.id)}" aria-pressed="${selected ? 'true' : 'false'}">
      <span class="pack-entry-main"><strong>${escape(pack.name)}</strong><span>${escape(pack.modName)} · v${escape(pack.version)}</span></span>
      <span class="pack-entry-meta"><span class="pack-entry-meta__pills"><span class="pack-entry-pill pack-entry-pill--source pack-entry-pill--${sourceTone}">${escape(source)}</span><span class="pack-entry-pill pack-entry-pill--mode pack-entry-pill--${editing ? 'editing' : 'normal'}">${editing ? '编辑态' : '普通态'}</span></span>${pack.author ? `<span class="pack-entry-author">${escape(pack.author)}</span>` : ''}</span>
    </button>
    ${allowDrag ? `<span class="pack-drag-handle" aria-hidden="true" title="${dragTitle}">⠿</span>` : ''}
  </article>`;
}

function renderPackColumn(
  title: string,
  enabled: boolean,
  entries: readonly PackCatalogEntry[],
  state: Pick<PanelState, 'datapackWorkspace'>,
  view: DatapackWorkspaceView,
): string {
  const rows = entries.map(entry => renderDatapackListEntry(entry, state, view)).join('');
  return `<section class="pack-drag-column ${enabled ? 'is-enabled' : 'is-disabled'}" data-pack-dropzone="${enabled ? 'enabled' : 'disabled'}"><div class="pack-drag-column__heading"><strong>${title}</strong><span class="index">${entries.length}</span></div><div class="pack-drag-list" data-scroll-owner="content-region" data-pack-list="${enabled ? 'enabled' : 'disabled'}" aria-label="${title}">${rows || `<div class="service-empty"><strong>${enabled ? '当前没有启用的数据包' : '未启用列表为空'}</strong></div>`}</div></section>`;
}

function renderDatapackInspector(ctx: UIContext, model: DatapackManagementView): string {
  const { selected, view, editing, metadata, conflict } = model;
  if (!selected) return '<section class="service-card service-empty"><strong>选择一条数据包记录</strong><p>从普通态记录创建编辑态副本时，需要填写不同的 Version。</p></section>';
  const formalEnabled = selected.enabled;
  const draftEnabled = model.isEnabled(selected.id);
  const dependencyRows = model.dependencies.map(dependency =>
    `<li><strong>${escape(dependency.name)}</strong><span>正式：${dependency.formal}</span><span>草案：${dependency.draft}</span></li>`);
  const issues = view.issues.get(selected.id) ?? [];
  const issueList = issues.length
    ? `<ul class="service-issue-list pack-validation-errors">${issues.map(issue => `<li>${escape(issue.detail)}</li>`).join('')}</ul>`
    : '';
  const stateLabel = editing ? formalEnabled ? '启用中 · 编辑态' : '编辑态' : formalEnabled ? '启用中' : '未启用';
  const sourceLabel = selected.sourceKind === 'bundle'
    ? '应用发布包'
    : selected.sourcePath
      ? `${selected.sourceKind} · 固定开发目录`
      : selected.sourceKind === 'builtin' ? '旧版内置来源' : `${selected.sourceKind} · 包库记录`;
  const enablementText = editing
    ? '可从包管理打开此编辑态记录。'
      : model.capabilities?.required ? formalEnabled ? '当前占用必需的 base 槽位；可通过同名交换替换。' : '这是可供回退或交换的 base 候选。'
      : '';
  const relatedRows = model.related.length
    ? `<ul class="pack-related-records">${model.related.map(entry => `<li><span>${escape(entry.name)} · v${escape(entry.version)} · ${entry.editingMode === 'editing' ? '编辑态' : '普通态'}</span><small>${view.draftEnabledIds.has(entry.id) ? '启用中' : '未启用'}${entry.id === conflict?.id ? ' · 冲突项' : ''}</small></li>`).join('')}</ul>`
    : '<p class="service-ok">包库中没有其他同 ModName 记录。</p>';
  const actions = model.actions.map(({ action, label }) =>
    `<button class="toolbar-button" data-pack-${action}="${escape(selected.id)}">${label}</button>`).join('');
  const sourceNote = selected.sourcePath
    ? '<p class="pack-source-note">来源文件由开发目录管理。移除包库记录不会删除文件；下次启动会重新发现。</p>'
    : '';
  const iconUrl = datapackRecordIcon(selected);
  const icon = iconUrl ? `<img src="${escape(iconUrl)}" alt="">` : '▦';
  const metadataForm = metadata
    ? `<form class="pack-metadata-form" data-pack-metadata="${escape(metadata.recordId)}"><fieldset class="pack-create-empty-form"><label>显示名称<input name="displayName" value="${escape(metadata.displayName)}" required></label><label>作者<input name="author" value="${escape(metadata.author)}"></label><p class="pack-form-error" data-pack-form-error role="alert" hidden></p><button class="primary-button" type="submit">保存元信息</button></fieldset></form>`
    : '';
  return `<section class="service-card pack-inspector-card"><div class="panel-heading"><h3><span class="pack-inspector-swatch" aria-hidden="true" style="${packEntryColorStyle(selected.modName, selected.color)}">${icon}</span> ${escape(selected.name)}</h3><span class="index">${stateLabel}</span></div><dl class="pack-detail-list"><div><dt>作者</dt><dd>${escape(selected.author || '未填写')}</dd></div>${selected.icon ? `<div><dt>包图标</dt><dd>${escape(selected.icon)}</dd></div>` : ''}<div><dt>Mod ID</dt><dd>${escape(selected.modName)}</dd></div><div><dt>版本</dt><dd>${escape(selected.version)}</dd></div><div><dt>状态</dt><dd>${editing ? '编辑态记录' : '普通态记录'}</dd></div><div><dt>来源</dt><dd>${escape(sourceLabel)}</dd></div>${selected.sourcePath ? `<div><dt>来源路径</dt><dd>${escape(selected.sourcePath)}</dd></div>` : ''}<div><dt>导入时间</dt><dd>${ctx.formatTime(selected.importedAt)}</dd></div></dl>${renderDatapackIntegrity(ctx, selected)}${renderPackWorkStatus(selected.id, escape)}${metadataForm}<h4>ModName 记录</h4>${relatedRows}${conflict ? `<p class="pack-conflict-note">ModName ${escape(selected.modName)} 已由其他启用记录占用；应用前需要解决冲突。</p>` : ''}<h4>依赖</h4>${dependencyRows.length ? `<ul class="service-dependency-list">${dependencyRows.join('')}</ul>` : '<p class="service-ok">无依赖</p>'}${issueList}${formalEnabled === draftEnabled ? '' : '<p>' + (draftEnabled ? '应用后，游戏会使用此包。' : '应用后，游戏会停用此包。') + '</p>'}${enablementText ? `<p>${enablementText}</p>` : ''}${sourceNote}${actions ? `<div class="service-actions pack-inspector-actions">${actions}</div>` : ''}</section>`;
}

function renderDatapackMain(state: Pick<PanelState, 'datapackWorkspace'>, model: DatapackManagementView): string {
  const { workspace, mode, view, visible: modeEntries, enabled: enabledEntries, disabled: disabledEntries } = model;
  const body = model.available
    ? mode === 'classic'
      ? `<p class="pack-selection-help">${packSelectionHelp}</p><div class="pack-dragger" data-pack-dragger>${renderPackColumn('不使用', false, disabledEntries, state, view)}${renderPackColumn('要使用', true, enabledEntries, state, view)}</div>`
      : `${renderDevelopmentSourceIssues(model.sourceIssues)}<div class="pack-source-list">${modeEntries.map(entry => renderDatapackListEntry(entry, state, view, false)).join('') || '<div class="service-empty"><strong>开发目录中没有可加载的数据包</strong><p>在 datapack-dev/ 中放置 ZIP 或符合命名规则的展开目录。</p></div>'}</div>`
    : '<div class="service-empty"><strong>包库服务不可用</strong></div>';
  const result = [workspace?.lastResult, workspace?.lastApplyResult, model.persistenceFeedback]
    .map(entry => entry ? `<div role="status" class="service-result ${'warning' in entry && entry.warning ? 'warning' : entry.ok ? 'success' : 'error'}">${escape(entry.message)}</div>` : '').join('');
  const conflicts = model.conflicts.map(message => `<div role="status" class="service-result error">${escape(message)}</div>`).join('');
  const validation = workspace?.validation && !workspace.validation.ok
    ? `<details><summary>检查详情</summary><ul class="service-issue-list pack-validation-errors">${workspace.validation.errors.map(error => `<li>${escape(error)}</li>`).join('')}</ul></details>`
    : workspace?.validation?.warnings.length
      ? `<ul class="service-warning-list">${workspace.validation.warnings.map(warning => `<li>${escape(warning)}</li>`).join('')}</ul>`
      : '';
  return `
    <div class="service-heading"><h2>${mode === 'classic' ? '经典数据包' : '固定开发目录'}</h2><span class="service-status">${enabledEntries.length} 启用 · ${modeEntries.length} 条记录</span></div>
    ${result}<section class="service-card service-pack-list"><div class="panel-heading"><h3>${mode === 'classic' ? '拖动记录以调整状态或顺序' : '固定目录来源 · 可在经典列表管理状态'}</h3><span class="index">${disabledEntries.length} 未启用 · ${enabledEntries.length} 启用中</span></div>${body}</section>
    <section class="service-card pack-draft-actions">${conflicts}${validation}<div class="service-actions">${mode === 'classic' ? '<button class="primary-button" id="import-datapack" data-pack-import>导入 ZIP</button>' : ''}${model.canAcknowledge ? '<button class="toolbar-button" data-pack-acknowledge>已核对冲突</button>' : ''}<button class="toolbar-button" data-pack-discard ${model.canDiscard ? '' : 'disabled'}>撤回名单修改</button><button class="primary-button" data-pack-apply ${model.canReviewApplication ? '' : 'disabled'}>应用到游戏…</button></div></section>`;
}

function renderDevelopmentSourceIssues(issues: readonly string[]): string {
  if (issues.length === 0) return '';
  return `<section class="service-card pack-source-issues"><div class="panel-heading"><h3>未能加载的数据源</h3><span class="index">${issues.length}</span></div><ul class="service-issue-list">${issues.map(issue => `<li>${escape(issue)}</li>`).join('')}</ul></section>`;
}

function renderSavesHeader(ctx: UIContext): string {
  return `<div class="service-heading"><div><span class="eyebrow">SAVE WORKSPACE</span><h2>${serviceTitle('saves')}</h2><p>保存和读取都在这里完成，顶部入口只负责进入服务。</p></div><span class="service-status">${ctx.saveExists ? '已有本地存档' : '尚无本地存档'}</span></div>`;
}

function renderSavesMain(ctx: UIContext): string {
  const view = ctx.view;
  return `
    <div class="service-card"><div class="panel-heading"><h3>当前进度</h3><span class="index">${view.activeInit ? escape(ctx.nameOf('init', view.activeInit)) : '未进入世界线'}</span></div><p class="service-summary">帧数 ${ctx.formatNumber(view.totalFrames)} · 当前区域 ${view.currentAreaId ? escape(ctx.nameOf('area', view.currentAreaId)) : '未进入'}</p><div class="service-actions"><button class="primary-button" id="save-game">保存当前进度</button><button class="toolbar-button" id="load-game" ${ctx.saveExists ? '' : 'disabled'}>读取并替换当前进度</button><button class="toolbar-button" id="new-game">开始新游戏</button></div></div>
    <section class="service-card"><h3>读取前检查</h3><p>读取会替换当前运行状态。实际覆盖范围与数据包环境差异将在后续存档检查面板中展开。</p></section>`;
}

/** Shape only: changing progress or completion does not require rebuilding HTML. */
export function achievementShape(registry: UIContext['game']['registry'], items: readonly AchievementViewItem[]): string {
  const labels = new Map<string, string>();
  for (const item of items) {
    const group = JSON.stringify([item.initId, item.areaId]);
    if (!labels.has(group)) labels.set(group, displayName(registry, 'init', item.initId) + ' · ' + displayName(registry, 'area', item.areaId));
  }
  return JSON.stringify([[...labels], items.map(item => [item.id, item.initId, item.areaId, item.title, item.clue, item.rewardDescription, !!item.progress])]);
}

export function renderAchievementGroups(ctx: UIContext, items = ctx.game.getAchievementView()): string {
  return `<div data-achievement-groups data-achievement-shape="${escape(achievementShape(ctx.game.registry, items))}">${achievementGroupsContent(ctx, items)}</div>`;
}

export function groupRecordAchievements(items: readonly AchievementViewItem[]) {
  const groups = new Map<string, { initId: string; areaId: string; items: AchievementViewItem[] }>();
  for (const item of items) {
    const key = JSON.stringify([item.initId, item.areaId]);
    let group = groups.get(key);
    if (!group) {
      group = { initId: item.initId, areaId: item.areaId, items: [] };
      groups.set(key, group);
    }
    group.items.push(item);
  }
  return groups;
}

function achievementGroupsContent(ctx: UIContext, items: readonly AchievementViewItem[]): string {
  const groups = groupRecordAchievements(items);
  if (groups.size === 0) {
    return `<section class="service-card" data-ui-key="achievements-empty" data-achievement-empty-state><div class="panel-heading"><h3>区域成就</h3></div><p data-achievement-empty>目前没有已发现的区域成就。到访相关区域后，成就会出现在这里。</p></section>`;
  }

  return [...groups.values()].map(group => `<section class="service-card" data-ui-key="${escape(JSON.stringify([group.initId, group.areaId]))}" data-achievement-group data-achievement-init="${escape(group.initId)}" data-achievement-area="${escape(group.areaId)}"><div class="panel-heading"><h3>${escape(ctx.nameOf('init', group.initId))} · ${escape(ctx.nameOf('area', group.areaId))}</h3><span class="index">${group.items.length} 项</span></div>${group.items.map(item => {
        const progress = item.progress
          ? `<p data-achievement-progress>进度 <span data-achievement-progress-current>${escape(ctx.formatNumber(item.progress.current))}</span> / <span data-achievement-progress-comparison>${item.progress.comparator === '>=' ? '≥' : '>'}</span> <span data-achievement-progress-target>${escape(ctx.formatNumber(item.progress.target))}</span></p>`
          : '';
        return `<article data-ui-key="${escape(item.id)}" data-achievement-id="${escape(item.id)}">
          <div class="panel-heading"><h4>${escape(item.title)}</h4><span class="service-status" data-achievement-status>${item.completed ? '已完成' : '未完成'}</span></div>
          <p>${escape(item.clue)}</p>
          <p>奖励说明：${escape(item.rewardDescription)}</p>
          ${progress}
        </article>`;
      }).join('')}</section>`).join('');
}

function renderRecordsHeader(ctx: UIContext): string {
  return `<div class="service-heading"><div><span class="eyebrow">RECORDS WORKSPACE</span><h2>${serviceTitle('records')}</h2><p>统一查看已发现内容与统计口径；条目本身保持只读。</p></div><span class="service-status">当前世界线</span></div>`;
}

/** Shared, real read-model numbers for both page renderers; no page-owned game state. */
export function recordCounts(ctx: UIContext): readonly { id:string; label:string; value:number }[] {
  const registry = ctx.game.registry;
  return [
    {id:'students',label:'已收录学生',value:collectedCharacterCount(ctx.game)},
    {id:'stories',label:'故事',value:registry.stories.size},
    {id:'spots',label:'设施',value:registry.spots.size},
    {id:'items',label:'物品',value:registry.items.size},
  ];
}
function renderRecordsMain(ctx: UIContext): string {
  const counts = recordCounts(ctx);
  return `
    <div class="service-actions"><button class="primary-button" id="collection-modal">打开完整图鉴</button></div>
    <section class="service-card"><div class="panel-heading"><h3>内容总览</h3><span class="index">当前 Registry</span></div><div class="service-stat-grid">${counts.map(({id,label,value}) => `<div><strong data-records-count="${id}"${id==='students'?' data-records-character-count':''}>${value}</strong><span>${label}</span></div>`).join('')}</div></section>
    ${renderAchievementGroups(ctx)}
    <section class="service-card"><h3>统计口径</h3><p>区域成就仅展示已发现目标；简单累计条件显示当前值与目标，组合条件保留线索。更完整的本世界线和全局统计将在分类页展示。</p></section>`;
}

function renderDatapackWorkspaceParts(ctx: UIContext, state: ServicePageState) {
  const model = createDatapackManagementView(ctx, state.datapackWorkspace);
  return {
    navigation: `<div class="datapack-workspace__sections">${renderNavigation('datapack', model)}</div>`,
    main: `<div class="datapack-workspace__catalog">${renderDatapackMain(state, model)}</div>`,
    inspector: `<div data-pack-workspace-part="settings">${renderDatapackInspector(ctx, model)}</div>`,
  };
}

export function createServiceWorkspaceFrame(ctx: UIContext, service: ServiceWorkspaceId, state: ServicePageState): WorkspaceFrameSpec {
  const datapack = service === 'datapack' ? renderDatapackWorkspaceParts(ctx, state) : undefined;
  const main = datapack ? '' : service === 'saves' ? renderSavesMain(ctx) : renderRecordsMain(ctx);
  const datapackWorkspace = datapack
    ? `<div class="datapack-workspace__parts" data-pack-workspace-part="settings">${datapack.navigation}${datapack.main}</div>`
    : renderNavigation(service);
  const inspector = datapack?.inspector
    ?? `<section class="service-card"><h3>${service === 'saves' ? '安全提示' : '只读记录'}</h3><p>${service === 'saves' ? '读取、新游戏和删除等操作会影响进度，确认前必须查看覆盖范围。' : '图鉴与统计展示来源、范围和状态，不直接修改 PlayerState。'}</p></section><section class="service-card"><h3>下一步</h3><p>选择左侧分类或使用中部主要操作。操作结果会保留在当前页面并通过通知反馈。</p></section>`;
  const navigationHeader = `<div class="service-column-title"><strong>${serviceTitle(service)}</strong></div>`;
  const mainHeader = service === 'saves' ? renderSavesHeader(ctx) : service === 'records' ? renderRecordsHeader(ctx) : '';
  const inspectorHeader = service === 'datapack'
    ? `<div class="service-column-title"><strong>${state.datapackWorkspace?.selectedPackId ? '数据包详情' : '当前选择'}</strong></div>`
    : '<div class="service-column-title"><span class="eyebrow">INSPECTOR</span><strong>当前选择</strong></div>';
  const columns: WorkspaceColumnSpec[] = [
    { key: 'left', width: service === 'datapack' ? 'minmax(0, 1fr)' : 'var(--workspace-left-width)', slot: 'left', workspaceOwner: service, hostId: hostId(service, 'navigation'), themeScope: `left.${service}.navigation`, surface: 'panel', className: service === 'datapack' ? 'service-column datapack-workspace' : 'service-column service-navigation', header: navigationHeader, content: datapackWorkspace, scroll: service === 'datapack' ? 'content' : 'auto' },
    { key: 'center', width: 'var(--workspace-center-width)', slot: 'center', workspaceOwner: service, hostId: hostId(service, 'main'), themeScope: `center.${service}.main`, surface: 'panel', className: 'service-column service-main', header: mainHeader, content: service === 'datapack' ? '' : main, scroll: 'content' },
    { key: 'right', width: 'var(--workspace-right-width)', slot: 'right', workspaceOwner: service, hostId: hostId(service, 'inspector'), themeScope: `right.${service}.inspector`, surface: 'panel', className: 'service-column service-inspector', header: inspectorHeader, content: inspector }
  ];
  return { id: `service-${service}`, panelAliases: service === 'datapack' ? { center: ['left'] } : undefined, layout: { responsive: 'two-column', composition: service === 'datapack' ? 'left-center' : 'columns' }, columns: service === 'datapack' ? [columns[0], columns[2]] : columns };
}

export function renderServiceWorkspace(ctx: UIContext, service: ServiceWorkspaceId, state: ServicePageState): string {
  return renderWorkspaceFrame(ctx, createServiceWorkspaceFrame(ctx, service, state));
}

/** Both record renderers patch the same retained achievement data; each supplies its own markup. */
export function refreshRecordAchievementGroups(
  groups:HTMLElement|null,ctx:UIContext,render:(ctx:UIContext,items:readonly AchievementViewItem[])=>string,
  beforeRemove:(node:HTMLElement)=>void,
):boolean {
  if(!groups?.isConnected)return false;
  const items=ctx.game.getAchievementView();
  if(groups.dataset.achievementShape!==achievementShape(ctx.game.registry,items)){
    const active=groups.ownerDocument.activeElement;
    const template=groups.ownerDocument.createElement('template');
    template.innerHTML=render(ctx,items);
    patchEditorDOM(groups,template.content.firstElementChild as HTMLElement,beforeRemove);
    if(active instanceof HTMLElement&&active.isConnected&&groups.contains(active)&&groups.ownerDocument.activeElement!==active)active.focus({preventScroll:true});
    return true;
  }
  const byId=new Map(items.map(item=>[item.id,item]));
  const set=(row:HTMLElement,selector:string,value:string)=>{
    const text=row.querySelector(selector)?.firstChild;
    if(text?.nodeType===Node.TEXT_NODE&&text.nodeValue!==value)text.nodeValue=value;
  };
  for(const row of groups.querySelectorAll<HTMLElement>('[data-achievement-id]')){
    const item=byId.get(row.dataset.achievementId??'');
    if(!item)continue;
    set(row,'[data-achievement-status]',item.completed?'已完成':'未完成');
    row.querySelector('[data-achievement-status]')?.classList.toggle('is-achieved',item.completed);
    if(!item.progress)continue;
    set(row,'[data-achievement-progress-current]',ctx.formatNumber(item.progress.current));
    set(row,'[data-achievement-progress-comparison]',item.progress.comparator==='>='?'≥':'>');
    set(row,'[data-achievement-progress-target]',ctx.formatNumber(item.progress.target));
  }
  return true;
}
