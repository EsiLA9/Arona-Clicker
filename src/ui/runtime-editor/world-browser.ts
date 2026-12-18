import type { WorkingQueryOpen } from '../../data-services/authoring/working-content-query';
import { clearCreationFeedback, showCreationFeedback } from '../workspace/definition-creation-feedback';
import { renderWorkingSpotFunctions, spotFunctionIssue, spotFunctionKind, spotReferenceOptions, switchedSpotFunction } from './working-spot-functions';
import { invalidSpotPayment, renderWorkingSpotPayments, type SpotPaymentField } from './working-spot-payments';
import { areaNeighbors, areaRevealTargets, renderAreaInformation, renderAreaReference, renderAreaTopology, validAreaInformation, worldAreaChoices } from './working-area';
import { storyReferenceOptions } from '../story-editor/property-options';
import { parseEntityId } from '../../engine/core/entity-id';
import { readWorkingProject, type PackWorkingCopy } from '../../data-services/datapack/working-copy';
import type { openStoryEditorDialog } from '../story-editor/editor-dialog';
import { renderInitStartStory, renderWorkingRevealList, validWorkingReveals, worldRevealTargets } from './working-world-reveal';
import { runtimePackAvailable, runtimeWorldPack } from '../workspace/runtime-pack-source';
import type { PackCatalogReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import type { EditorExplorerNode } from '../workspace/editor-explorer-nodes';
import { chooseEditorExplorerPosition, indexEditorExplorer } from '../workspace/editor-explorer-nodes';
import { editorExplorerKindFilter, type EditorExplorerDescription } from '../workspace/editor-explorer-column';
import { renderEditorReviewFields, renderEditorReviewSection } from '../workspace/editor-review';
import type { UIContext } from '../runtime/context';
import { createEditorWorkspaceColumn } from '../workspace/editor-workspace-frame';
import type { WorkspaceColumnSpec } from '../components/shared/workspace-frame';
import { editorLayout } from '../workspace/editor-workspace';
import { patchEditorDOM } from '../workspace/editor-dom';
import { renderWorkingListButton, type openWorkingListDialog } from '../workspace/working-list-controls';
import { setValueAt, valueAt, type ValuePath } from '../story-editor/structured-value';
import { workingDefinitionButton } from '../workspace/pack-working-definitions';
import { AuthorViewSave, authorViewSaveLabel, readAuthorViewSaveState, type AuthorViewSaveState } from '../workspace/author-view-save';
import type { AuthorWorkbenchClosePlan } from '../workspace/author-workbench-close';
import { authorConflictControls, bindAuthorConflictControls } from '../workspace/author-save-conflicts';
import { isNumericAuthoringKind, requireContentPolicy } from '../../data-services/authoring/content-policy';
import { encodeTagList, validateTagList } from '../../data-services/authoring/content-policy-dsl';
import type { RuntimeWorkbenchPort, RuntimeWorkingCopyPort } from '../../arona-clicker/runtime/runtime-ui-host';
import { renderAuthorSemanticReference } from '../workspace/author-semantic-reference';
import { authorVersionRow, type AuthorFileVersionTarget, type AuthorFileView, type AuthorVersionDocument } from '../workspace/author-file-versions';
import { changeWorkingDefinitions, confirmDevicePreset, createWorkingDefinitionFile, devicePresetResourceOptions, previewDevicePreset, removeWorkingDefinitionFile, validateWorkingDefinitionCreation, WorkingDefinitionCreationError, type DevicePresetInput, type DevicePresetPreview, workingDefinitionFiles, workingEntityFiles, type WorkingDefinitionChange } from '../../data-services/datapack/working-definitions';
import type { EditorExplorerStateSnapshot } from '../workspace/editor-explorer-service';
import type { EditorWorkbenchBusinessProjection } from '../workspace/editor-workbench';
import { resolveWorldSummary, worldBrowseProviderKey, worldEntityKey, worldExplorerNodes, type WorldBrowseInstance, type WorldEntityRef, type WorldSummary } from './world-browser-provider';
import { runtimeEditorFieldViews } from './form';
import { renderTagList } from './collections';
import { renderWorkingConditionField, type openConditionTreeDialog } from '../story-editor/condition-tree-dialog';
import { STORY_CONDITION_TARGETS } from '../story-editor/condition-fields';
import { isWorldCondition } from '../../data-services/registry/world-reveal-validation';
import type { WorldAuthoringSource } from './world-authoring-source';
export { resolveWorldResourceRequest, worldEntityKey, type WorldBrowseInstance, type WorldBrowseInstanceState, type WorldEntityRef, type WorldProviderState } from './world-browser-provider';
export type WorldBrowserSession = WorldBrowseInstance;

const worldColumns = {
  detail: { slot: 'center', key: 'editor-content', title: '内容摘要' },
  review: { slot: 'right', key: 'editor-inspector', title: '便捷信息' },
} as const;
export function worldSourceKey(ctx: UIContext, ref: WorldEntityRef, packRecordId?: string): string | undefined {
  if (packRecordId) return `pack:${packRecordId}`;
  const packId = runtimeWorldPack(ctx, ref);
  return packId ? `pack:${packId}` : undefined;
}

type HistoricalWorldReference = (tables: readonly string[], id: string) => string;

export function renderWorldDetail(ctx: UIContext, summary?: WorldSummary, sourceKey?: string, reference?: HistoricalWorldReference): string {
  const e = ctx.escapeHtml;
  if (!summary) return '<p>从左侧目录选择世界内容。</p>';
  const link = (ref: WorldEntityRef, name: string) => {
    if (reference) return reference([worldTables[ref.kind]], ref.id);
    const source = sourceKey ?? worldSourceKey(ctx, ref);
    return `<button type="button" class="mini-action" data-editor-resource-origin="instance-link" data-editor-resource-provider="world" data-editor-resource-kind="${ref.kind}" data-editor-resource-id="${e(ref.id)}" data-editor-resource-key="${e(worldEntityKey(ref))}"${source ? ` data-editor-resource-source="${e(source)}"` : ''}>${e(name)}</button>`;
  };
  const fields = [
    { label: '类型', content: summary.kindLabel },
    { label: 'ID', content: `<code>${e(summary.ref.id)}</code>` },
    ...(summary.parent ? [{ label: summary.ref.kind === 'area' ? '所属 Init' : '所属 Area', content: link(summary.parent.ref, summary.parent.label) }] : []),
  ];
  return `<h3>${e(summary.title)}</h3>${renderEditorReviewFields(ctx, '内容摘要', fields)}
    <p>${e(summary.description)}</p>
    ${summary.children.length || summary.ref.kind !== 'spot' ? renderEditorReviewSection(ctx, 'world-children', summary.ref.kind === 'init' ? '所属 Area' : '所属 Spot',
      summary.children.length ? `<ul>${summary.children.map(item => `<li>${link(item.ref, item.label)}</li>`).join('')}</ul>` : '', '暂无条目。') : ''}`;
}

export function describeWorldExplorer(ctx: UIContext, state: EditorExplorerStateSnapshot, active?: { resourceKey: string; sourceKey?: string },
  recovery: readonly EditorExplorerNode[] = [], authoringSources: readonly WorldAuthoringSource[] = []): EditorExplorerDescription {
  const positions = [...worldExplorerNodes(ctx.game.registry, ref => worldSourceKey(ctx, ref), authoringSources), ...recovery];
  const reveal = state.reveal;
  const revealPlacementKey = reveal && chooseEditorExplorerPosition(indexEditorExplorer(positions).candidates(reveal.resourceKey, reveal.sourceKey),
    reveal.placementKey ?? state.selectedPlacementKey)?.placementKey;
  return { title: '世界目录', leaveAction: 'data-world-editor-leave', panes: [{
      key: 'world-directory', title: '世界目录', scrollKey: 'world-tree', listKey: 'world-tree-list',
      search: { channel: 'default', label: '搜索世界内容', className: 'editor-explorer-search',
        attributes: 'data-editor-key="world-search"' },
      filters: { id: 'world-explorer-filters', defaultOpen: true, facets: [editorExplorerKindFilter(['init', 'area', 'spot'])] },
      tools: `<button type="button" class="mini-action" data-editor-workspace-action="locate-world"${active ? '' : ' disabled'}>定位当前世界资源</button>`,
      navigationAttribute: 'data-world-tree',
      tree: { positions, options: {
        expandedOverrides: state.expandedOverrides, searchExpandedOverrides: state.searchExpandedOverrides,
        selectedPlacementKey: state.selectedPlacementKey, activeResourceKey: active?.resourceKey, activeSourceKey: active?.sourceKey, revealPlacementKey,
      }, emptyMessage: '当前没有世界内容。', noMatchMessage: '没有匹配的世界内容。' },
  }] };
}

const worldTables = { init: 'inits', area: 'areas', spot: 'spots' } as const;
const worldDefaults = {
  inits: { field: 'defaultAreas', table: 'areas', parent: 'initId', label: '默认区域' },
  areas: { field: 'defaultSpots', table: 'spots', parent: 'areaId', label: '默认设施' },
} as const;

function worldWorkingFields(session: WorldBrowserSession, copies?: RuntimeWorkingCopyPort) {
  const { target, packRecordId, recovery } = session.state.provider;
  const copy = packRecordId ? copies?.get(packRecordId) : undefined;
  if (!target || recovery || !copy) return undefined;
  try {
    const table = worldTables[target.kind];
    const defaults = table === 'spots' ? undefined : worldDefaults[table];
    const files = workingEntityFiles(copy, [table], target.id);
    const matches = files.flatMap(file => file.rows.filter(row => row.table === table && row.id === target.id)
      .map(row => ({ path: file.path, value: row.value, pointer: row.pointer })));
    if (matches.length !== 1) return undefined;
    const { path, value, pointer } = matches[0];
    const hasPending = (field: string) => copy.fieldInputs?.find(input => input.path === path && input.table === table
      && input.id === value.id && input.field === field);
    const children = defaults ? workingDefinitionFiles(copy, [defaults.table]).flatMap(file => file.rows) : [];
    return { copy, table, path, value, pointer, defaults, children, hasPending };
  } catch { /* Invalid file text can be corrected in the file editor. */ }
  return undefined;
}

const acceptedWorldViewEdits = new WeakMap<WorldBrowserSession['state'], PackWorkingCopy>();

export function worldWorkingClosePlan(session: WorldBrowserSession, copies?: RuntimeWorkingCopyPort): AuthorWorkbenchClosePlan | undefined {
  const working = worldWorkingFields(session, copies);
  if (!copies || !working || !copies.isDirty(working.copy.recordId)) return;
  const copy = acceptedWorldViewEdits.get(session.state);
  if (!copy || copy.recordId !== working.copy.recordId || (copies.savedRevision(copy.recordId) ?? -1) >= copy.revision) return;
  const saves = new AuthorViewSave(copies);
  return { localInput:false, cancelWait: () => saves.dispose(), save(observer) {
    const kind = saves.state(copy).kind;
    const scope = { ...observer, current: () => observer.current() && copies.get(copy.recordId) === copy };
    return kind === 'failed' || kind === 'checking' ? saves.retry(copy, scope) : saves.save(copy, scope);
  } };
}

type WorldFields = Pick<NonNullable<ReturnType<typeof worldWorkingFields>>, 'table' | 'path' | 'value' | 'hasPending' | 'defaults'> & {
  copy?: PackWorkingCopy;
  children: readonly { id: string; value: Record<string, unknown> }[];
};

function historicalWorldRows(document: AuthorVersionDocument, table: string) {
  const rows = document.value?.[table];
  return Array.isArray(rows) ? rows.filter((row): row is Record<string, unknown> =>
    row && typeof row === 'object' && !Array.isArray(row)) : [];
}

function historicalWorldReference(ctx: UIContext, document: AuthorVersionDocument, view?: AuthorFileView): HistoricalWorldReference {
  return (tables, id) => {
    if (!id) return '未设置';
    const e = ctx.escapeHtml;
    const rows = tables.flatMap(table => historicalWorldRows(document, table))
      .filter(row => (row.id ?? row.resourceId) === id);
    const identity = `<code>${e(id)}</code>`;
    if (rows.length !== 1) return `${identity}${rows.length ? ' <small>此版本的目标不唯一</small>' : ''}${renderAuthorSemanticReference(ctx, view, tables, id)}`;
    const row = rows[0];
    const name = [row.name, row.displayName, row.label, row.title].find(value => typeof value === 'string' && value && value !== id);
    return `<details><summary>${name ? e(String(name)) + ' · ' : ''}${identity}</summary>
      <p>${e(typeof row.description === 'string' && row.description ? row.description : '此目标来自同一份历史文件。')}</p></details>`;
  };
}

function worldWorkingLists(working: WorldFields) {
  const lists: Array<{ path: ValuePath; kind: Parameters<typeof openWorkingListDialog>[3]['kind']; label: string; value: unknown; pending?: boolean }> = [];
  if (working.table === 'inits') {
    const pending = working.hasPending('purchaseCost');
    let value: unknown = working.value.purchaseCost;
    if (pending) try { value = JSON.parse(pending.raw); } catch { value = pending.raw; }
    lists.push({ path: ['purchaseCost'], kind: 'resource-amount', label: '解锁费用', value, pending: Boolean(pending) });
  }
  if (working.table !== 'spots') return lists;
  const fields = { purchaseOptions: worldFieldValue(working, 'purchaseOptions'), levelUpgrades: worldFieldValue(working, 'levelUpgrades') };
  const payments = (path: ValuePath, label: string) => {
    const options = valueAt(fields, path);
    if (!Array.isArray(options)) return;
    options.forEach((option, index) => {
      const id = valueAt(option, ['id']);
      if (typeof id !== 'string') return;
      lists.push({ path: [...path, index, 'costs'], kind: 'payment-cost', label: `${label} · ${id}`, value: valueAt(option, ['costs']) });
    });
  };
  payments(['purchaseOptions'], '购买费用');
  if (Array.isArray(fields.levelUpgrades)) fields.levelUpgrades.forEach((upgrade, index) => {
    const level = valueAt(upgrade, ['level']);
    const path = ['levelUpgrades', index];
    lists.push({ path: [...path, 'effects'], kind: 'effect', label: `Lv.${level} 升级效果`, value: valueAt(upgrade, ['effects']) });
    payments([...path, 'paymentOptions'], `Lv.${level} 升级费用`);
  });
  return lists;
}

function worldFieldValue(working: WorldFields, field: string): unknown {
  const pending = working.hasPending(field);
  if (!pending) return working.value[field];
  try { return JSON.parse(pending.raw); } catch { return pending.raw; }
}

function worldDefaultIds(working: WorldFields): string[] | undefined {
  if (!working.defaults || working.hasPending(working.defaults.field)) return undefined;
  const ids = working.value[working.defaults.field];
  return Array.isArray(ids) && ids.every(id => typeof id === 'string') ? ids : undefined;
}

function worldTagInputs(working: WorldFields): string[] | undefined {
  const pending = working.hasPending('tags');
  if (pending) {
    try {
      const raw: unknown = JSON.parse(pending.raw);
      return Array.isArray(raw) && raw.every(item => typeof item === 'string') ? raw : undefined;
    } catch { return undefined; }
  }
  const tags = working.value.tags;
  if (tags === undefined) return [];
  return Array.isArray(tags) && tags.every(path => Array.isArray(path) && path.every(item => typeof item === 'string'))
    ? tags.map(path => path.join('/')) : undefined;
}

function renderWorldDefaults(ctx: UIContext, working: WorldFields, reference?: HistoricalWorldReference): string {
  if (!working.defaults) return '';
  const e = ctx.escapeHtml;
  const { field, table, parent, label } = working.defaults;
  const ids = worldDefaultIds(working);
  if (!ids) return `<p role="status">${label}无法读取，请用「编辑定义字段」检查对应输入。</p>`;
  if (reference) return `<fieldset data-editor-key="ias-list:${field}"><legend>${label}</legend><ul>${ids.map(id =>
    `<li>${reference([table], id)}</li>`).join('')}</ul></fieldset>`;
  const options = new Map<string, string>();
  const applied = table === 'areas' ? ctx.game.registry.areas : ctx.game.registry.spots;
  for (const item of applied.values()) {
    const ref = { kind: table === 'areas' ? 'area' as const : 'spot' as const, id: item.id };
    if (runtimeWorldPack(ctx, ref) === working.copy?.recordId) continue;
    if ((parent === 'initId' ? 'initId' in item && item.initId : 'areaId' in item && item.areaId) === working.value.id) {
      options.set(item.id, item.name || item.id);
    }
  }
  for (const row of working.children) {
    if (row.value[parent] === working.value.id) options.set(row.id, typeof row.value.name === 'string' ? row.value.name : row.id);
    else options.delete(row.id);
  }
  const available = [...options].filter(([id]) => !ids.includes(id));
  return `<fieldset data-editor-key="ias-list:${field}"><legend>${label}</legend>
    ${ids.length ? `<ul>${ids.map((id, index) => `<li data-editor-key="ias-list:${field}:${index}">${e(options.get(id) ?? id)}
      <button type="button" class="mini-action" data-ias-move-default="up" data-ias-default-index="${index}" data-ias-default-id="${e(id)}"${index ? '' : ' disabled'}>上移</button>
      <button type="button" class="mini-action" data-ias-move-default="down" data-ias-default-index="${index}" data-ias-default-id="${e(id)}"${index + 1 < ids.length ? '' : ' disabled'}>下移</button>
      <button type="button" class="mini-action" data-ias-remove-default="${index}" data-ias-default-id="${e(id)}" aria-label="移除 ${e(options.get(id) ?? id)}">移除</button></li>`).join('')}</ul>` : ''}
    ${available.length ? `<label>添加${label}<select data-ias-add-default data-editor-key="ias-add:${field}">
      <option value="">选择…</option>${available.map(([id, name]) => `<option value="${e(id)}">${e(name)}</option>`).join('')}</select></label>` : ''}
  </fieldset>`;
}

const mountedWorldSaves = new WeakMap<WorldBrowserSession['state'], AuthorViewSave>();

export function worldFileVersionTarget(ctx: UIContext, session: WorldBrowserSession,
  runtime?: RuntimeWorkbenchPort): AuthorFileVersionTarget | undefined {
  if (!runtime) return;
  const working = worldWorkingFields(session, runtime.workingCopies);
  if (!working) return;
  const owner = session.state.provider;
  const query = ctx.game as Partial<PackCatalogReadModel>;
  const revision = query.getRunningPackRevision?.();
  const same = () => session.state.provider === owner && runtimePackAvailable(query, working.copy.recordId, revision);
  return { runtime, copy: working.copy, path: working.path, isCurrent: same,
    renderReadOnly: (ctx, history) => {
      const value = authorVersionRow(history, working.table, working.value.id) as typeof working.value;
      return `<h3>${ctx.escapeHtml(String(value.name ?? value.id))}</h3>${renderWorldDeclarationFields(ctx, session.id,
        { ...working, value, children: [], hasPending: () => undefined })}`;
    },
    onChanged: next => { if (same()) acceptedWorldViewEdits.set(session.state, next); } };
}

function worldSaveButtonLabel(state: AuthorViewSaveState): string {
  return state.kind === 'checking' ? '核查保存结果' : state.kind === 'failed' ? '重试保存工作文件' : '保存工作文件';
}

function renderWorldWorkingFields(ctx: UIContext, session: WorldBrowserSession, copies?: RuntimeWorkingCopyPort): string {
  const { target, packRecordId } = session.state.provider;
  if (!target || !packRecordId || !copies?.owns(packRecordId)) return '';
  const working = worldWorkingFields(session, copies);
  if (!working) return '<p role="status">无法定位工作文件中的定义，请在文件编辑器中检查。</p>';
  const e = ctx.escapeHtml;
  const save = mountedWorldSaves.get(session.state)?.state(working.copy) ?? readAuthorViewSaveState(copies, working.copy);
  return `<p role="status" data-ias-save-status>${e(authorViewSaveLabel(save))}</p>
    <button type="button" class="mini-action" data-ias-save-action${save.kind === 'conflict' ? ' disabled' : ''}>${worldSaveButtonLabel(save)}</button>`
    + renderWorldDeclarationFields(ctx, session.id, working, `<div class="editor-author-actions">
      <button type="button" class="mini-action" data-working-init-action="create">新增 ${working.table === 'inits' ? 'Init' : working.table === 'areas' ? 'Area' : 'Spot'}</button>
      ${working.copy.entityFileMod && working.table !== 'spots' ? `<button type="button" class="mini-action" data-working-init-action="create-child">新增 ${working.table === 'inits' ? 'Area' : 'Spot'}</button>` : ''}
      <button type="button" class="mini-action mini-action--danger" data-working-init-action="remove">删除 ${working.table === 'inits' ? 'Init' : working.table === 'areas' ? 'Area' : 'Spot'}</button></div>`
    + (copies.isAuthorView(packRecordId) && editorLayout.state.mode === 'classic'
      ? '<button type="button" class="mini-action" data-editor-workspace-action="review-author-file-versions">版本…</button>' : ''));
}

function renderWorldDeclarationFields(ctx: UIContext, sessionId: string, working: WorldFields, editingTools = '',
  reference?: HistoricalWorldReference): string {
  const e = ctx.escapeHtml;
  const policy = requireContentPolicy(working.table);
  const tags = worldTagInputs(working);
  const tagForm = tags ? renderTagList(ctx, tags) + (working.hasPending('tags')
    ? '<p role="status">工作稿已保留标签原文，请补齐每一级路径或移除未完成的标签。</p>' : '')
    : '<p role="status">标签无法读取，请在「编辑定义字段」检查标签数组。</p>';
  const nested = (markup: string) => reference && markup
    ? `<fieldset disabled style="border:0;margin:0;padding:0;min-width:0">${markup}</fieldset>` : markup;
  return runtimeEditorFieldViews(ctx, policy, working.value, { referenceOptions: !reference }).filter(view => view.key !== 'idName').map(view => {
    const retained = working.hasPending(view.key);
    const key = e(view.key);
    const value = retained?.raw ?? view.value;
    const attr = `data-ias-working-field="${key}" data-editor-key="ias:${key}"`;
    let control: string;
    if (reference) {
      const table = view.key === 'startStoryId' ? ['stories', 'activeStories'] : view.key === 'initId' ? ['inits']
        : view.key === 'areaId' ? ['areas'] : view.key === 'navigationMapId' ? ['areaMaps'] : undefined;
      if (table && value) return `<div data-editor-key="ias-row:${key}"><span>${e(view.label)}</span> ${reference(table, value)}</div>`;
      control = view.key === 'description' ? `<textarea ${attr} readonly>${e(value)}</textarea>`
        : `<input ${attr} readonly value="${e(value)}">`;
    } else if (working.table === 'inits' && view.key === 'startStoryId') {
      control = renderInitStartStory(ctx, attr, value);
    } else if (working.table === 'areas' && (view.key === 'initId' || view.key === 'navigationMapId')) {
      control = renderAreaReference(ctx, attr, value, view.key === 'initId' ? 'init' : 'areaMap', view.key === 'navigationMapId');
    } else if (view.control === 'checkbox') {
      const invalid = ['', 'true', 'false'].includes(value) ? '' : `<option value="${e(value)}" selected disabled>${e(value)}</option>`;
      control = `<select ${attr}>${[['', '默认'], ['true', '是'], ['false', '否']].map(([option, label]) =>
        `<option value="${option}"${value === option ? ' selected' : ''}>${label}</option>`).join('')}${invalid}</select>`;
    } else if (view.key === 'description') {
      control = `<textarea ${attr}>${e(value)}</textarea>`;
    } else {
      const listId = `ias-${sessionId.replace(/[^a-z0-9_-]/gi, '-')}-${key}`;
      const list = view.options.length ? ` list="${e(listId)}"` : '';
      control = `<input ${attr}${list}${view.control === 'number' ? ' inputmode="numeric"' : ''} value="${e(value)}">`;
      if (list) control += `<datalist id="${e(listId)}">${view.options.map(option =>
        `<option value="${e(option.value)}" label="${e(option.label)}"></option>`).join('')}</datalist>`;
    }
    return `<label data-editor-key="ias-row:${key}">${e(view.label)}${control}</label>${
      retained ? `<p role="status" data-editor-key="ias-error:${key}">工作稿已保留输入，请修正后返回游戏。</p>` : ''}`;
  }).join('') + renderWorldDefaults(ctx, working, reference) + nested(tagForm)
    + nested(working.table === 'spots' ? renderWorkingSpotPayments(ctx, worldFieldValue(working, 'purchaseOptions'),
      worldFieldValue(working, 'levelUpgrades'), worldFieldValue(working, 'maxLevel'), Boolean(working.hasPending('purchaseOptions') || working.hasPending('levelUpgrades'))) : '')
    + nested((working.table === 'inits' ? worldWorkingLists(working) : []).map(list => `<p data-editor-key="ias-list:${e(JSON.stringify(list.path))}">${renderWorkingListButton(ctx, JSON.stringify(list.path),
      list.label, list.value, list.kind !== 'resource-amount' && Boolean(working.hasPending(String(list.path[0]))))}
      ${list.pending ? '<span role="status">工作稿已保留输入原文，请修正后返回游戏。</span>' : ''}</p>`).join(''))
    + nested(working.table === 'inits' || working.table === 'spots' ? renderWorkingRevealList(ctx, worldFieldValue(working, 'revealTriggers'), Boolean(working.hasPending('revealTriggers'))) : '')
    + (working.table === 'spots' ? renderWorkingSpotFunctions(ctx, worldFieldValue(working, 'functionalities'),
      worldFieldValue(working, 'gachaPools'), Boolean(working.hasPending('functionalities')), reference) : '')
    + editingTools
    + (working.table === 'areas' ? renderAreaTopology(ctx, working.value, reference)
      + nested(renderAreaInformation(ctx, worldFieldValue(working, 'reveal'), worldFieldValue(working, 'onVisitReveal'), Boolean(working.hasPending('reveal')))) : '')
    + nested(working.table === 'areas' ? renderWorkingConditionField(ctx, 'enterCondition', '进入条件', working.value.enterCondition,
      { optional: true, pending: Boolean(working.hasPending('enterCondition')) }) : '')
    + `<details data-editor-key="ias-source-file"><summary>完整声明</summary><code>${e(working.path)}</code><pre>${e(JSON.stringify(working.value, null, 2))}</pre></details>`;
}

export function renderWorldSessionDetail(ctx: UIContext, session: WorldBrowserSession, copies?: RuntimeWorkingCopyPort,
  authoringSource?: WorldAuthoringSource, history?: AuthorFileView['historical'], view?: AuthorFileView): string {
  const e = ctx.escapeHtml;
  const { target, packRecordId, recovery } = session.state.provider;
  if (history) {
    const document = history.document;
    if (!target || !document || history.recordId !== packRecordId) return '';
    try {
      const table = worldTables[target.kind];
      const value = authorVersionRow(document, table, target.id) as WorldFields['value'];
      const reference = historicalWorldReference(ctx, document, view);
      const defaults = table === 'spots' ? undefined : worldDefaults[table];
      const parentField = target.kind === 'area' ? 'initId' : target.kind === 'spot' ? 'areaId' : undefined;
      const parentId = parentField && value[parentField];
      const parentKind = target.kind === 'area' ? 'init' : 'area';
      const childKind = target.kind === 'init' ? 'area' : 'spot';
      const children = defaults ? new Set(historicalWorldRows(document, defaults.table).flatMap(row =>
        row[defaults.parent] === target.id && typeof row.id === 'string' ? [row.id] : [])) : [];
      const summary: WorldSummary = {
        ref: target,
        title: typeof value.name === 'string' && value.name ? value.name : target.id,
        kindLabel: target.kind === 'init' ? 'Init' : target.kind === 'area' ? 'Area' : 'Spot',
        description: typeof value.description === 'string' ? value.description : '',
        parent: typeof parentId === 'string' && parentId ? { ref: { kind: parentKind, id: parentId }, label: parentId } : undefined,
        children: [...children].map(id => ({ ref: { kind: childKind, id }, label: id })),
      };
      return renderWorldDetail(ctx, summary, undefined, reference)
        + `<section data-ias-working-fields aria-label="工作文件字段">${renderWorldDeclarationFields(ctx, session.id,
          { table, path: document.path, value, defaults, children: [], hasPending: () => undefined }, '', reference)}</section>`;
    } catch (error) {
      return `<p role="status">${e(error instanceof Error ? error.message : String(error))}</p>`;
    }
  }
  if (recovery) {
    const e = ctx.escapeHtml;
    const { resource, sourceKey } = recovery;
    return `<h3>${e(session.presentation.title)}</h3><p>此草稿由旧 Runtime 编辑会话保管。</p>
      <button type="button" class="mini-action" data-editor-resource-origin="instance-link" data-editor-resource-provider="runtime-draft"
        data-editor-resource-id="${e(resource.id)}" data-editor-resource-kind="${e(resource.kind)}"
        data-editor-resource-key="${e(resource.resourceKey)}" data-editor-resource-source="${e(sourceKey ?? '')}">打开旧编辑会话</button>`;
  }
  if (packRecordId && !runtimePackAvailable(ctx.game as Partial<PackCatalogReadModel>, packRecordId)) {
    return '<p role="status">此数据包当前不可用。可在数据包管理中继续处理其工作文件。</p>';
  }
  const hasWorkingCopy = Boolean(packRecordId && copies?.owns(packRecordId));
  const catalog = hasWorkingCopy ? authoringSource?.catalog : ctx.game.registry;
  const summary = target && catalog && (hasWorkingCopy || !packRecordId || runtimeWorldPack(ctx, target) === packRecordId)
    ? resolveWorldSummary(catalog, target) : undefined;
  const readIssue = authoringSource?.diagnostics[0];
  const authoringDiagnostics = hasWorkingCopy && authoringSource?.authoringDiagnostics?.length
    ? `<details class="editor-author-hint"><summary>${authoringSource.authoringDiagnostics.length} 条作者来源诊断</summary><ul>${authoringSource.authoringDiagnostics.map(item => `<li>${e(item)}</li>`).join('')}</ul></details>` : '';
  return target && !summary
    ? `<p role="status">${hasWorkingCopy ? readIssue ? `工作文件 ${e(readIssue.path)} 有读取问题：${e(readIssue.message)}`
      : authoringSource ? '该资源已从当前工作文件删除；其他来源仍可独立打开。' : '正在读取此包的工作文件，或当前声明无法定位。'
      : '原世界内容当前不可用。重新启用其数据包后，可返回此实例。'}</p>`
      + (target && packRecordId ? `<section data-ias-working-fields aria-label="工作文件字段">${renderWorldWorkingFields(ctx, session, copies)}</section>${workingDefinitionButton(ctx, packRecordId, worldTables[target.kind], target.id)}` : '')
    : `${renderWorldDetail(ctx, summary, packRecordId ? `pack:${packRecordId}` : undefined)}${authoringDiagnostics}`
      + (target && packRecordId ? `<section data-ias-working-fields aria-label="工作文件字段">${renderWorldWorkingFields(ctx, session, copies)}</section>` : '')
      + (target ? workingDefinitionButton(ctx, packRecordId, worldTables[target.kind], target.id) : '');
}

type OpenDeviceQuery = (recordId: string) => Promise<WorkingQueryOpen>;
type OpenWorldAction = (trigger: HTMLElement, options: Parameters<typeof openStoryEditorDialog>[1]) => HTMLElement;
type OpenWorldList = (trigger: HTMLButtonElement, options: Parameters<typeof openWorkingListDialog>[3]) => void;
type OpenWorldCondition = (trigger: HTMLButtonElement, options: Parameters<typeof openConditionTreeDialog>[3]) => void;

export function createWorldEditorBusinessColumns(ctx: UIContext, session: WorldBrowserSession, copies?: RuntimeWorkingCopyPort,
  onSaveError?: (message: string) => void, authoringSource?: WorldAuthoringSource, openCondition?: OpenWorldCondition,
  openList?: OpenWorldList, openAction?: OpenWorldAction, onCreated?: (id: string, recordId: string, kind: WorldEntityRef['kind']) => void, openDeviceQuery?: OpenDeviceQuery, view?: AuthorFileView): WorkspaceColumnSpec[] {
  const detail = renderWorldSessionDetail(ctx, session, copies, authoringSource, view?.historical, view);
  const binding = `${session.id}:${session.state.provider.recovery?.sourceKey ?? 'document'}:${view?.generation ?? 0}`;
  return [
    createEditorWorkspaceColumn(ctx, { ...worldColumns.detail, bindingKey: `world-detail:${binding}`, hostId: 'world-detail',
      workspaceOwner: 'world-editor', themeScope: 'center.world-editor',
      content: `<section data-world-detail>${detail}${!view?.historical && session.state.provider.packRecordId && copies?.isAuthorView(session.state.provider.packRecordId)
        ? `<details><summary>处理保存冲突</summary>${authorConflictControls}</details>` : ''}</section>`, bind: copies && !view?.historical ? (root, signal) => {
        const packId = session.state.provider.packRecordId;
        const query = ctx.game as Partial<PackCatalogReadModel>;
        const revision = query.getRunningPackRevision?.();
        const available = () => root.isConnected && !signal.aborted && (view?.canWrite() ?? true)
          && Boolean(packId && runtimePackAvailable(query, packId, revision));
        const save = new AuthorViewSave(copies);
        mountedWorldSaves.set(session.state, save);
        const workingFields = () => available() ? worldWorkingFields(session, copies) : undefined;
        const editWorkingDefinitions = (...args: Parameters<typeof changeWorkingDefinitions>) => {
          if (!available()) throw new Error('当前视图已离开工作稿，未修改文件。');
          const before = copies.get(args[1]);
          const next = changeWorkingDefinitions(...args);
          if (next !== before) acceptedWorldViewEdits.set(session.state, next);
          return next;
        };
        for (const name of ['click', 'change', 'input', 'compositionend']) {
          root.addEventListener(name, event => {
            if (!packId || available()) return;
            event.preventDefault();
            event.stopImmediatePropagation();
          }, { signal, capture: true });
        }
        if (packId) bindAuthorConflictControls(root, copies, packId, signal, available);
        const report = (error: unknown) => onSaveError?.(error instanceof Error ? error.message : String(error));
        const unsubscribe = packId && copies.subscribe(packId, () => {
          const fields = root.querySelector<HTMLElement>('[data-ias-working-fields]');
          if (!fields || !available()) return;
          const next = fields.cloneNode(false) as HTMLElement;
          next.innerHTML = renderWorldWorkingFields(ctx, session, copies);
          patchEditorDOM(fields, next, () => {});
        });
        const refreshSave = (state: AuthorViewSaveState): void => {
          if (!available() || copies.get(state.copy.recordId) !== state.copy) return;
          const status = root.querySelector<HTMLElement>('[data-ias-save-status]');
          if (status) status.textContent = authorViewSaveLabel(state);
          const button = root.querySelector<HTMLButtonElement>('[data-ias-save-action]');
          if (button) {
            button.disabled = state.kind === 'conflict';
            button.textContent = worldSaveButtonLabel(state);
          }
        };
        const unsubscribePersistence = packId && copies.subscribePersistence(packId, persisted => {
          if (copies.get(packId) !== persisted || !available()) return;
          refreshSave(save.state(persisted));
        });
        root.addEventListener('click', event => {
          if (!(event.target instanceof Element) || !event.target.closest('[data-ias-save-action]')) return;
          const working = workingFields();
          if (!working) return;
          const copy = working.copy;
          const observer = { current: () => available() && workingFields()?.copy === copy, publish: refreshSave };
          const state = save.state(copy);
          void (state.kind === 'failed' || state.kind === 'checking' ? save.retry(copy, observer) : save.save(copy, observer));
        }, { signal });
        const editTags = (edit: { kind: 'add' } | { kind: 'remove'; index: number } | { kind: 'input'; index: number; text: string }) => {
          const current = workingFields();
          if (!current) return;
          const tags = worldTagInputs(current);
          if (!tags || 'index' in edit && (!Number.isInteger(edit.index) || edit.index < 0 || edit.index >= tags.length)) return;
          if (edit.kind === 'add') tags.push('');
          else if (edit.kind === 'remove') tags.splice(edit.index, 1);
          else tags[edit.index] = edit.text;
          const { copy, table, path, value } = current;
          const invalid = Boolean(validateTagList(tags, 'tags'));
          try {
            editWorkingDefinitions(copies, copy.recordId, copy.revision, [
              { kind: 'field', table, path, id: value.id, field: 'tags',
                raw: JSON.stringify(invalid ? tags : encodeTagList(tags)), unresolved: invalid },
            ]);
          } catch (error) { report(error); }
        };
        const editDefaults = (edit: { add: string } | { index: number; id: string; direction?: -1 | 1 }) => {
          const current = workingFields();
          if (!current?.defaults) return;
          const ids = worldDefaultIds(current);
          if (!ids) return;
          const { copy, table, path, value, defaults } = current;
          let nextIds: string[];
          if ('add' in edit) {
            if (!edit.add || ids.includes(edit.add)) return;
            nextIds = [...ids, edit.add];
          } else {
            if (ids[edit.index] !== edit.id) return;
            nextIds = [...ids];
            if (edit.direction) {
              const adjacent = edit.index + edit.direction;
              if (adjacent < 0 || adjacent >= nextIds.length) return;
              [nextIds[adjacent], nextIds[edit.index]] = [nextIds[edit.index], nextIds[adjacent]];
            } else nextIds.splice(edit.index, 1);
          }
          try {
            editWorkingDefinitions(copies, copy.recordId, copy.revision,
              [{ kind: 'field', table, path, id: value.id, field: defaults.field, raw: JSON.stringify(nextIds) }]);
          } catch (error) { report(error); }
        };
        const editEnterCondition = (button: HTMLButtonElement) => {
          const opened = workingFields();
          if (opened?.table !== 'areas' || opened.hasPending('enterCondition')) return;
          const original = opened.value.enterCondition;
          const commit = (condition: unknown): string | undefined => {
            const current = workingFields();
            if (signal.aborted || !button.isConnected || !current || current.copy.recordId !== opened.copy.recordId
              || current.path !== opened.path || current.value.id !== opened.value.id || current.hasPending('enterCondition')
              || JSON.stringify(current.value.enterCondition) !== JSON.stringify(original)) {
              return '进入条件已变化，请关闭后重新打开。';
            }
            if (condition !== undefined && !isWorldCondition(condition)) return '进入条件必须包含有效条件。';
            const { copy, table, path, value, pointer } = current;
            try {
              editWorkingDefinitions(copies, copy.recordId, copy.revision, [{ kind: 'field', table, path, id: value.id,
                pointer, field: 'enterCondition', raw: JSON.stringify(condition ?? null), unset: condition === undefined }]);
            } catch (error) { return error instanceof Error ? error.message : String(error); }
          };
          if (button.hasAttribute('data-working-clear-condition')) {
            const error = commit(undefined);
            if (error) report(error);
            return;
          }
          openCondition?.(button, { original: original ?? { type: 'AND', conditions: [] }, label: '进入条件', plainRoot: true,
            targets: [...STORY_CONDITION_TARGETS, ['hasAreaMap', '已收录区域地图']],
            availableInits: typeof opened.value.initId === 'string' ? [opened.value.initId] : [],
            globalFlags: [], beforeRemove: () => {}, onClose: () => {}, commit });
        };
        const editWorkingList = (button: HTMLButtonElement) => {
          const opened = workingFields();
          if (!opened) return;
          const list = worldWorkingLists(opened).find(list => JSON.stringify(list.path) === button.dataset.workingList);
          if (!list) return;
          const field = String(list.path[0]);
          const original = worldFieldValue(opened, field);
          const pending = opened.hasPending(field);
          openList?.(button, { kind: list.kind, label: list.label,
            path: list.path.map((part, index) => typeof part === 'number' ? `[${part}]` : index ? `.${part}` : part).join(''),
            original: list.value, allowIncomplete: opened.table === 'spots',
            commit: (value, unresolved) => {
              const live = workingFields();
              if (signal.aborted || !button.isConnected || !live || live.copy.recordId !== opened.copy.recordId
                || live.path !== opened.path || live.pointer !== opened.pointer || live.value.id !== opened.value.id
                || JSON.stringify(live.hasPending(field)) !== JSON.stringify(pending) || JSON.stringify(worldFieldValue(live, field)) !== JSON.stringify(original)) {
                return '列表已变化，请关闭后重新打开。';
              }
              const edited = { [field]: structuredClone(original) };
              if (!setValueAt(edited, list.path, value)) return '无法定位列表。';
              if (field === 'purchaseOptions' || field === 'levelUpgrades') {
                unresolved ||= Boolean(invalidSpotPayment(field, edited[field], live.value.maxLevel));
              }
              const { copy, table, path, pointer } = live;
              try {
                editWorkingDefinitions(copies, copy.recordId, copy.revision, [
                  { kind: 'field', table, path, id: live.value.id, pointer, field, raw: JSON.stringify(edited[field]), unresolved },
                ]);
              } catch (error) { return error instanceof Error ? error.message : String(error); }
            },
          });
        };
        const editReveal = (control: HTMLButtonElement | HTMLSelectElement) => {
          const opened = workingFields();
          if (!opened || opened.table !== 'inits' && opened.table !== 'spots') return;
          const field = 'revealTriggers';
          const original = worldFieldValue(opened, field);
          if (original !== undefined && !Array.isArray(original)) return;
          const rows = structuredClone(original ?? []) as Record<string, unknown>[];
          const index = Number(control.closest<HTMLElement>('[data-world-reveal-row]')?.dataset.worldRevealRow);
          const commit = (incomplete = false): string | undefined => {
            const current = workingFields();
            if (signal.aborted || !control.isConnected || !current || current.copy.recordId !== opened.copy.recordId
              || current.path !== opened.path || current.pointer !== opened.pointer || current.value.id !== opened.value.id
              || JSON.stringify(worldFieldValue(current, field)) !== JSON.stringify(original)) return '揭示规则已变化，请重新打开。';
            const { copy, table, path, pointer, value } = current;
            try {
              editWorkingDefinitions(copies, copy.recordId, copy.revision, [{ kind: 'field', table, path, pointer, id: value.id,
                field, raw: JSON.stringify(rows), unresolved: incomplete || !validWorkingReveals(rows) }]);
            } catch (error) { return error instanceof Error ? error.message : String(error); }
          };
          const mutateCondition = (condition: unknown, incomplete = false) => {
            if (!setValueAt(rows, [index, 'condition'], condition, condition === undefined)) return '无法定位该揭示条件。';
            return commit(incomplete);
          };
          const action = control.dataset.worldRevealAction;
          if (action === 'add') rows.push({ reveal: 'name' });
          else if (!Number.isInteger(index) || index < 0 || index >= rows.length) return;
          else if (control.hasAttribute('data-working-condition')) {
            if (!rows[index] || typeof rows[index] !== 'object') return;
            openCondition?.(control as HTMLButtonElement, {
              original: rows[index].condition ?? { type: 'AND', conditions: [] }, label: '揭示条件', plainRoot: true,
              targets: [...STORY_CONDITION_TARGETS, ['hasAreaMap', '已收录区域地图']],
              availableInits: opened.table === 'inits' ? [opened.value.id] : [], globalFlags: [],
              beforeRemove: () => {}, onClose: () => {}, commit: mutateCondition,
              commitIncomplete: condition => mutateCondition(condition, true),
            });
            return;
          } else if (control.hasAttribute('data-working-clear-condition')) {
            const error = mutateCondition(undefined);
            if (error) report(error);
            return;
          } else if (control instanceof HTMLSelectElement) {
            if (!worldRevealTargets.some(([key]) => key === control.value)) return;
            rows[index] = { ...rows[index], reveal: control.value };
          } else if (action === 'remove') rows.splice(index, 1);
          else {
            const adjacent = index + (action === 'up' ? -1 : 1);
            if (adjacent < 0 || adjacent >= rows.length) return;
            [rows[index], rows[adjacent]] = [rows[adjacent], rows[index]];
          }
          const error = commit();
          if (error) report(error);
        };

        const editSpotCollection = (control: HTMLButtonElement | HTMLInputElement | HTMLSelectElement) => {
          const opened = workingFields();
          if (opened?.table !== 'spots') return;
          const poolRow = control.closest<HTMLElement>('[data-spot-pool-index]');
          const pool = Boolean(poolRow || control.hasAttribute('data-spot-pool-add'));
          const field = pool ? 'gachaPools' : 'functionalities';
          const original = worldFieldValue(opened, field);
          if (original !== undefined && !Array.isArray(original)) return;
          const rows: unknown[] = structuredClone(original ?? []);
          const index = Number(poolRow?.dataset.spotPoolIndex ?? control.closest<HTMLElement>('[data-spot-function-row]')?.dataset.spotFunctionRow);
          const row = rows[index];
          const commit = (incomplete = false): string | undefined => {
            const current = workingFields();
            if (signal.aborted || !control.isConnected || !current || current.copy.recordId !== opened.copy.recordId
              || current.path !== opened.path || current.pointer !== opened.pointer || current.value.id !== opened.value.id
              || JSON.stringify(worldFieldValue(current, field)) !== JSON.stringify(original)) return '设施集合已变化，请重新打开。';
            const { copy, table, path, pointer, value } = current;
            try {
              editWorkingDefinitions(copies, copy.recordId, copy.revision, [{ kind: 'field', table, path, pointer, id: value.id,
                field, raw: JSON.stringify(rows), unresolved: incomplete || (!pool && Boolean(spotFunctionIssue(ctx, rows))) }]);
            } catch (error) { return error instanceof Error ? error.message : String(error); }
          };
          const changeCondition = (condition: unknown, incomplete = false) => {
            if (!setValueAt(rows, [index, 'condition'], condition, condition === undefined)) return '无法定位该功能条件。';
            return commit(incomplete);
          };
          const action = pool ? control.dataset.spotPoolCommand : control.dataset.spotFunctionCommand;
          if (pool && control instanceof HTMLSelectElement) {
            if (rows.includes(control.value) || !spotReferenceOptions(ctx, 'gachaPools').some(option => option.value === control.value && !option.disabled)) return;
            rows.push(control.value);
          } else if (action === 'add') {
            const identity = parseEntityId(opened.value.id);
            if (!identity) return;
            let suffix = 1;
            const id = () => `${identity.mod}:flow:${opened.value.id.split(':').at(-1)}_function_${suffix}`;
            while (rows.some(item => valueAt(item, ['id']) === id())) suffix++;
            rows.push({ id: id(), kind: 'gacha' });
          } else if (!Number.isInteger(index) || index < 0 || index >= rows.length || poolRow && row !== poolRow.dataset.spotPoolId) return;
          else if (action === 'remove') rows.splice(index, 1);
          else if (action === 'up' || action === 'down') {
            const adjacent = index + (action === 'up' ? -1 : 1);
            if (adjacent < 0 || adjacent >= rows.length) return;
            [rows[index], rows[adjacent]] = [rows[adjacent], rows[index]];
          } else if (row && typeof row === 'object' && !Array.isArray(row)) {
            const definition = row as Record<string, unknown>;
            if (control instanceof HTMLButtonElement) {
              if (control.hasAttribute('data-working-clear-condition')) {
                const error = changeCondition(undefined);
                if (error) report(error);
              } else openCondition?.(control, {
                original: definition.condition ?? { type: 'AND', conditions: [] }, label: '功能条件', plainRoot: true,
                targets: [...STORY_CONDITION_TARGETS, ['hasAreaMap', '已收录区域地图']], availableInits: [], globalFlags: [],
                beforeRemove: () => {}, onClose: () => {}, commit: changeCondition,
                commitIncomplete: condition => changeCondition(condition, true),
              });
              return;
            }
            const key = control.dataset.spotFunctionField;
            if (!key) return;
            const raw = control.value;
            if (key === 'kind') {
              if (!spotFunctionKind(raw) || definition.kind === raw) return;
              rows[index] = switchedSpotFunction(definition, raw);
            } else if (!raw && ['requiresOwned', 'startLevel', 'mapEntryLabel'].includes(key)) delete definition[key];
            else if (key === 'requiresOwned') definition[key] = raw === 'true';
            else if (['amount', 'amountPerLevel', 'startLevel'].includes(key)) {
              try { definition[key] = JSON.parse(raw); } catch { definition[key] = raw; }
            } else definition[key] = raw;
          } else return;
          const error = commit();
          if (error) report(error);
        };

        const editSpotPayment = (control: HTMLInputElement | HTMLButtonElement) => {
          const opened = workingFields();
          if (opened?.table !== 'spots') return;
          let path: ValuePath;
          try {
            const raw = control.dataset.spotPath ?? (control.dataset.workingCondition ?? control.dataset.workingClearCondition)?.slice('spotRule:'.length);
            const value: unknown = JSON.parse(raw ?? 'null');
            if (!Array.isArray(value) || !value.every(part => typeof part === 'string' || Number.isInteger(part))) return;
            path = value;
          } catch { return; }
          const field = path[0] as SpotPaymentField;
          if (field !== 'purchaseOptions' && field !== 'levelUpgrades') return;
          const original = worldFieldValue(opened, field);
          const state = { [field]: structuredClone(original ?? []) };
          const commit = (incomplete = false): string | undefined => {
            const current = workingFields();
            if (signal.aborted || !control.isConnected || !current || current.copy.recordId !== opened.copy.recordId
              || current.path !== opened.path || current.pointer !== opened.pointer || current.value.id !== opened.value.id
              || JSON.stringify(worldFieldValue(current, field)) !== JSON.stringify(original)) return '支付或升级已变化，请重新打开。';
            try {
              editWorkingDefinitions(copies, current.copy.recordId, current.copy.revision, [
                { kind: 'field', field, table: 'spots', path: current.path, id: current.value.id, pointer: current.pointer,
                  raw: JSON.stringify(state[field]), unresolved: incomplete || Boolean(invalidSpotPayment(field, state[field], current.value.maxLevel)) },
              ]);
            } catch (error) { return error instanceof Error ? error.message : String(error); }
          };
          const condition = (value: unknown, incomplete = false) => setValueAt(state, path, value, value === undefined)
            ? commit(incomplete) : '无法定位支付条件。';
          if (control.hasAttribute('data-working-condition')) {
            openCondition?.(control as HTMLButtonElement, {
              original: valueAt(state, path) ?? { type: 'AND', conditions: [] }, label: '支付或升级条件', plainRoot: true,
              targets: [...STORY_CONDITION_TARGETS, ['hasAreaMap', '已收录区域地图']], availableInits: [], globalFlags: [],
              beforeRemove: () => {}, onClose: () => {}, commit: condition, commitIncomplete: value => condition(value, true),
            });
            return;
          }
          if (control.hasAttribute('data-working-clear-condition')) {
            const error = condition(undefined);
            if (error) report(error);
            return;
          }
          if (control instanceof HTMLInputElement) {
            const key = path.at(-1);
            const raw = control.value.trim();
            const value = key === 'level' && /^\d+$/.test(raw) ? Number(raw) : control.value;
            if (!setValueAt(state, path, value, key === 'label' && !raw)) return;
          } else {
            const action = control.dataset.spotCommand;
            if (action === 'add-option' || action === 'add-upgrade') {
              const rows = valueAt(state, path);
              if (!Array.isArray(rows)) return;
              if (action === 'add-option') {
                let suffix = rows.length + 1;
                while (rows.some(row => valueAt(row, ['id']) === `option_${suffix}`)) suffix++;
                rows.push({ id: `option_${suffix}`, costs: [] });
              } else {
                let level = 1;
                while (rows.some(row => valueAt(row, ['level']) === level)) level++;
                rows.push({ level, paymentOptions: [{ id: 'standard', costs: [] }], effects: [] });
              }
            } else {
              const rows = valueAt(state, path.slice(0, -1));
              const index = path.at(-1);
              if (!Array.isArray(rows) || typeof index !== 'number' || index < 0 || index >= rows.length) return;
              if (action === 'remove') rows.splice(index, 1);
              else if (action === 'up' || action === 'down') {
                const adjacent = index + (action === 'up' ? -1 : 1);
                if (adjacent < 0 || adjacent >= rows.length) return;
                [rows[index], rows[adjacent]] = [rows[adjacent], rows[index]];
              } else return;
            }
          }
          const error = commit();
          if (error) report(error);
        };

        const editAreaEdge = (button: HTMLButtonElement) => {
          const opened = workingFields();
          if (opened?.table !== 'areas' || opened.hasPending('adjacentAreaIds')) return;
          const action = button.dataset.areaEdgeAction;
          const add = action === 'add' || action === 'add-both';
          const both = action === 'add-both' || action === 'remove-both';
          const status = root.querySelector<HTMLElement>('[data-area-edge-status]');
          const explain = (message: string) => { if (status) status.textContent = message; };
          const id = button.closest<HTMLElement>('[data-area-edge-id]')?.dataset.areaEdgeId
            ?? root.querySelector<HTMLSelectElement>('[data-area-edge-target]')?.value;
          const origin = opened.value.id;
          if (!id || id === origin) { explain('请选择另一个 Area。'); return; }
          const neighbors = areaNeighbors(opened.value.adjacentAreaIds);
          if (!neighbors || !both && add === neighbors.includes(id)) return;
          const peers = workingDefinitionFiles(opened.copy, ['areas']).flatMap(file => file.rows.filter(row => row.id === id)
            .map(row => ({ row, path: file.path })));
          const peer = peers.length === 1 ? peers[0] : undefined;
          const sameInit = peer ? peer.row.value.initId === opened.value.initId
            : worldAreaChoices(ctx, opened.value.initId).some(option => option.value === id && !option.disabled);
          if ((add || both) && !sameInit) { explain('目标不存在、存在冲突或不属于同一 Init。'); return; }
          if (both && (!peer || opened.copy.fieldInputs?.some(input => input.table === 'areas' && input.id === id && input.field === 'adjacentAreaIds'))) {
            explain('另一端在不同包、为只读或有待修正的输入。可以选择单向操作。'); return;
          }
          const change = (ids: string[], targetId: string) => add
            ? ids.includes(targetId) ? ids : [...ids, targetId] : ids.filter(item => item !== targetId);
          const revised = change(neighbors, id);
          const edits: WorkingDefinitionChange[] = JSON.stringify(revised) !== JSON.stringify(neighbors) ? [{
            kind: 'field', field: 'adjacentAreaIds', table: 'areas', path: opened.path, id: origin, pointer: opened.pointer,
            raw: JSON.stringify(revised),
          }] : [];
          if (both && peer) {
            const reverse = areaNeighbors(peer.row.value.adjacentAreaIds);
            if (!reverse) { explain('另一端的相邻列表无法读取。'); return; }
            const next = change(reverse, origin);
            if (JSON.stringify(next) !== JSON.stringify(reverse)) edits.push({
              kind: 'field', field: 'adjacentAreaIds', table: 'areas', path: peer.path, id, pointer: peer.row.pointer,
              raw: JSON.stringify(next),
            });
          }
          if (!edits.length) { explain('双向连接已存在。'); return; }
          const commit = () => {
            const current = workingFields();
            if (signal.aborted || !button.isConnected || current?.copy !== opened.copy) throw new Error('拓扑已变化，请重新核对。');
            editWorkingDefinitions(copies, opened.copy.recordId, opened.copy.revision, edits);
          };
          if (both && openAction) {
            const e = ctx.escapeHtml;
            const panel = openAction(button, {
              title: add ? '添加双向连接' : '移除双向连接',
              body: `<p>${e(origin)} ↔ ${e(id)}</p><p role="alert" data-area-edge-error hidden></p>`,
              footer: '<button type="button" class="modal-close">取消</button><button type="button" class="primary-button" data-modal-action="commit-area-edge">确认</button>',
              onAction: action => {
                if (action !== 'commit-area-edge') return;
                try { commit(); panel.querySelector<HTMLButtonElement>('.modal-close')?.click(); }
                catch (error) {
                  const message = panel.querySelector<HTMLElement>('[data-area-edge-error]')!;
                  message.textContent = error instanceof Error ? error.message : String(error);
                  message.hidden = false;
                }
              },
            });
          } else if (!both) try { commit(); } catch (error) { report(error); }
        };

        const editAreaInformation = (control: HTMLInputElement | HTMLButtonElement | HTMLSelectElement) => {
          const opened = workingFields();
          if (opened?.table !== 'areas') return;
          const field = control.hasAttribute('data-area-visit-key') || control.hasAttribute('data-area-visit-reset') ? 'onVisitReveal' : 'reveal';
          const original = worldFieldValue(opened, field);
          const commit = (next: unknown, unresolved = false): string | undefined => {
            const current = workingFields();
            if (signal.aborted || !control.isConnected || !current || current.copy.recordId !== opened.copy.recordId
              || current.path !== opened.path || current.pointer !== opened.pointer || current.value.id !== opened.value.id
              || JSON.stringify(worldFieldValue(current, field)) !== JSON.stringify(original)) return '区域信息已变化，请重新打开。';
            try {
              editWorkingDefinitions(copies, current.copy.recordId, current.copy.revision, [{ kind: 'field', field,
                table: 'areas', path: current.path, id: current.value.id, pointer: current.pointer,
                raw: JSON.stringify(next ?? null), unset: next === undefined, unresolved }]);
            } catch (error) { return error instanceof Error ? error.message : String(error); }
          };
          const notify = (error: string | undefined) => { if (error) report(error); };
          if (field === 'onVisitReveal') {
            if (!(control instanceof HTMLInputElement)) { notify(commit(undefined)); return; }
            const key = control.dataset.areaVisitKey;
            if (!key || !areaRevealTargets.some(([target]) => target === key)) return;
            const values = Array.isArray(original) ? original : ['existence', 'name'];
            notify(commit(control.checked ? [...new Set([...values, key])] : values.filter(item => item !== key)));
            return;
          }
          const key = control.closest<HTMLElement>('[data-area-reveal-key]')?.dataset.areaRevealKey;
          if (!key || !areaRevealTargets.some(([target]) => target === key)
            || original !== undefined && (!original || typeof original !== 'object' || Array.isArray(original))) return;
          const rules = { ...original as Record<string, unknown> };
          const apply = (condition: unknown, incomplete = false) => {
            rules[key] = { mode: 'condition', condition };
            return commit(rules, incomplete || !validAreaInformation(rules));
          };
          if (control instanceof HTMLSelectElement) {
            if (!control.value) {
              delete rules[key];
              notify(commit(Object.keys(rules).length ? rules : undefined, !validAreaInformation(rules)));
            } else if (control.value === 'explicit') {
              rules[key] = { mode: 'explicit' };
              notify(commit(rules, !validAreaInformation(rules)));
            } else if (control.value === 'condition') notify(apply({ type: 'AND', conditions: [] }, true));
          } else {
            openCondition?.(control as HTMLButtonElement, {
              original: valueAt(rules, [key, 'condition']) ?? { type: 'AND', conditions: [] }, label: '区域揭示条件', plainRoot: true,
              targets: [...STORY_CONDITION_TARGETS, ['hasAreaMap', '已收录区域地图']],
              availableInits: typeof opened.value.initId === 'string' ? [opened.value.initId] : [], globalFlags: [],
              beforeRemove: () => {}, onClose: () => {}, commit: condition => {
                if (!isWorldCondition(condition)) return '揭示条件必须包含有效条件。';
                return apply(condition);
              },
              commitIncomplete: condition => apply(condition, true),
            });
          }
        };

        const editDefinition = (button: HTMLButtonElement) => {
          const opened = workingFields();
          if (!opened || !openAction) return;
          const child = button.dataset.workingInitAction === 'create-child';
          const table = child ? opened.table === 'inits' ? 'areas' : 'spots' : opened.table;
          const kind = table === 'inits' ? 'init' : table === 'areas' ? 'area' : 'spot';
          const label = kind === 'init' ? 'Init' : kind === 'area' ? 'Area' : 'Spot';
          const identity = parseEntityId(opened.value.id);
          if (!identity) return;
          const files = workingDefinitionFiles(opened.copy, [table]);
          const create = child || button.dataset.workingInitAction === 'create';
          const e = ctx.escapeHtml;
          const sourceKind = kind === 'area' ? 'init' : 'area';
          const sourceField = kind === 'area' ? opened.value.initId : opened.value.areaId;
          const sourceOptions = kind === 'init' ? [] : storyReferenceOptions(ctx, sourceKind)
            .filter(option => !option.disabled);
          const referenceList = `creation-parents-${crypto.randomUUID()}`;
          const deviceAvailable = kind === 'spot' && create && !!opened.copy.entityFileMod && !!openDeviceQuery;
          const deviceMode = () => panel.querySelector<HTMLSelectElement>('[data-device-preset-mode]')?.value === 'device';
          const deviceInput = (): DevicePresetInput => {
            const read = (selector:string) => panel.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(selector)!.value.trim();
            const readNumber = (selector:string) => {
              const value = read(selector);
              return value === '' ? NaN : Number(value);
            };
            return {
              id:`${identity.mod}:spot:${read('[data-working-init-id]')}`,
              name:read('[data-working-init-name]'),description:read('[data-working-init-description]'),
              areaId:read('[data-working-spot-area]'),resourceId:read('[data-device-yield]'),
              priceResourceId:read('[data-device-payment-resource]'),
              purchasePrice:readNumber('[data-device-price]'),amountPerLevel:readNumber('[data-device-yield-amount]'),
              maxLevel:readNumber('[data-device-max-level]'),upgradePrice:readNumber('[data-device-upgrade]'),
            };
          };
          let pendingDevice: DevicePresetPreview | undefined;
          let previewSequence = 0;
          let deviceBusy = false;
          const panel = openAction(button, {
            title: `${create ? '新增' : '删除'} ${label}`,
            body: (create ? (opened.copy.entityFileMod ? '' : `<label>文件<select data-working-init-path data-creation-field="path">${files.map(file =>
              `<option value="${e(file.path)}"${file.path === opened.path ? ' selected' : ''}>${e(file.path)}</option>`).join('')}</select></label>
              `) + `<label>ID 名称<input data-working-init-id data-creation-field="id" required></label><label>显示名称<input data-working-init-name data-creation-field="name" required></label>
              <label>说明<textarea data-working-init-description data-creation-field="description" required></textarea></label>
              ${kind === 'init' ? '' : `<label>${kind === 'area' ? '所属世界线' : '所属区域'}<input
              ${kind === 'area' ? 'data-working-area-init data-creation-field="initId"' : 'data-working-spot-area data-creation-field="areaId"'}
              value="${e(String(child ? opened.value.id : sourceField ?? ''))}" list="${referenceList}" required></label>
              <datalist id="${referenceList}">${sourceOptions.map(option => `<option value="${e(option.value)}" label="${e(option.label)}"></option>`).join('')}</datalist>
              <p data-working-init-reference-note role="status"></p>`}` : `<p>从工作文件删除 ${e(opened.value.id)}？</p>`)
              + (deviceAvailable ? `<label>创建方式<select data-device-preset-mode>
                <option value="plain">普通空白定义</option><option value="device">基础生产设备</option></select></label>
                <fieldset data-device-preset-fields hidden><legend>基础生产设备</legend>
                  <label>产出资源<select data-device-yield data-creation-field="resourceId"><option value="">请选择资源</option></select></label>
                  <label>每级每 tick 产出<input type="number" min="1" step="1" value="1" data-device-yield-amount data-creation-field="amountPerLevel"></label>
                  <label>支付资源<select data-device-payment-resource data-creation-field="priceResourceId"><option value="">免费可不选</option></select></label>
                  <label>购买价格<input type="number" min="0" step="1" value="0" data-device-price data-creation-field="purchasePrice"></label>
                  <label>最高等级<input type="number" min="1" max="20" step="1" value="2" data-device-max-level data-creation-field="maxLevel"></label>
                  <label>每级升级价格<input type="number" min="0" step="1" value="0" data-device-upgrade data-creation-field="upgradePrice"></label>
                  <p data-device-resource-status role="status"></p>
                  <button type="button" class="mini-action" data-device-resource-refresh>刷新资源</button>
                  <button type="button" class="mini-action" data-modal-action="preview-device-preset" disabled>预览变更</button>
                  <p data-device-preview-result role="status">选择资源并预览。预设只生成普通 Spot，可以在 World 继续编辑。</p>
                </fieldset>` : '')
              + '<p class="editor-author-error" data-working-init-error role="alert" hidden></p>',
            footer: '<button type="button" class="modal-close">取消</button><button type="button" class="primary-button" data-modal-action="commit-working-init">确认</button>',
            onAction: action => {
              if (action !== 'commit-working-init' && action !== 'preview-device-preset' || deviceBusy) return;
              void (async () => {
                try {
                  const current = workingFields();
                  if (signal.aborted || !button.isConnected || !current || current.copy !== opened.copy) throw new Error(`${label} 来源已变化，请重新打开。`);
                  if (deviceAvailable && deviceMode()) {
                    const notice = panel.querySelector<HTMLElement>('[data-working-init-error]')!;
                    clearCreationFeedback(panel,notice);
                    const input = deviceInput();
                    const sequence = ++previewSequence;
                    deviceBusy = true;
                    try {
                      if (action === 'preview-device-preset') {
                        pendingDevice = undefined;
                        panel.querySelector<HTMLButtonElement>('[data-modal-action="commit-working-init"]')!.disabled = true;
                        panel.querySelector<HTMLElement>('[data-device-preview-result]')!.textContent = '正在核对当前工作文件…';
                      } else if (!pendingDevice) throw new Error('请先预览本次设备变更。');
                      const queryResult = await openDeviceQuery!(opened.copy.recordId);
                      if (!panel.isConnected || !available() || sequence !== previewSequence) {
                        if (queryResult.kind === 'ready') queryResult.query.close();
                        return;
                      }
                      if (queryResult.kind !== 'ready') throw new Error(queryResult.reason);
                      const currentQuery = queryResult.query;
                      try {
                        if (copies.get(opened.copy.recordId) !== opened.copy) throw new Error('工作修订已变化，请重新打开创建设备。');
                        if (action === 'preview-device-preset') {
                          const plan = previewDevicePreset(copies,opened.copy,currentQuery,input);
                          pendingDevice = plan;
                          panel.querySelector<HTMLElement>('[data-device-preview-result]')!.textContent = `${plan.change}。文件：${plan.paths.join('、')}`;
                          panel.querySelector<HTMLButtonElement>('[data-modal-action="commit-working-init"]')!.disabled = false;
                        } else {
                          const next = confirmDevicePreset(copies,pendingDevice!,currentQuery,input);
                          acceptedWorldViewEdits.set(session.state,next);
                          panel.querySelector<HTMLButtonElement>('.modal-close')?.click();
                          void copies.flush(next).catch(error=>onSaveError?.(String(error)));
                          await readWorkingProject(next);
                          if (available() && copies.get(next.recordId) === next) onCreated?.(input.id,next.recordId,'spot');
                        }
                      } finally { currentQuery.close(); }
                    } finally { deviceBusy = false; }
                    return;
                  }
                  if (action === 'preview-device-preset') return;
                  if (create) {
                    clearCreationFeedback(panel,panel.querySelector<HTMLElement>('[data-working-init-error]')!);
                    const name = panel.querySelector<HTMLInputElement>('[data-working-init-name]')?.value.trim() ?? '';
                    const description = panel.querySelector<HTMLTextAreaElement>('[data-working-init-description]')?.value.trim() ?? '';
                    const suffix = panel.querySelector<HTMLInputElement>('[data-working-init-id]')?.value.trim() ?? '';
                    const id = `${identity.mod}:${kind}:${suffix}`;
                    const path = panel.querySelector<HTMLSelectElement>('[data-working-init-path]')?.value;
                    if (!current.copy.entityFileMod && (!path || !files.some(file => file.path === path))) {
                      throw new WorkingDefinitionCreationError('path','path','请选择有效的目标文件。');
                    }
                    const initId = panel.querySelector<HTMLInputElement>('[data-working-area-init]')?.value.trim() ?? '';
                    const areaId = panel.querySelector<HTMLInputElement>('[data-working-spot-area]')?.value.trim() ?? '';
                    const value = kind === 'init' ? { id, name, description, defaultAreas: [] }
                      : kind === 'area' ? { id, name, description, initId, defaultSpots: [] }
                        : { id, name, description, areaId, purchaseOptions: [], tags: [] };
                    if (!current.copy.entityFileMod) validateWorkingDefinitionCreation(current.copy, table, value);
                    const next = current.copy.entityFileMod ? createWorkingDefinitionFile(copies, current.copy, table, value)
                      : editWorkingDefinitions(copies, current.copy.recordId, current.copy.revision,
                        [{ kind: 'add', table, path: path!, id, value }]);
                    panel.querySelector<HTMLButtonElement>('.modal-close')?.click();
                    await readWorkingProject(next);
                    if (available() && copies.get(next.recordId) === next) onCreated?.(id, next.recordId, kind);
                  } else {
                    const id = current.value.id;
                    if (current.copy.entityFileMod) {
                      removeWorkingDefinitionFile(copies, current.copy, current.path);
                      panel.querySelector<HTMLButtonElement>('.modal-close')?.click();
                      return;
                    }
                    const project = await readWorkingProject(current.copy);
                    const references = ctx.authoringProjectIndex?.candidates(table, id).filter(row => row.recordId === current.copy.recordId)
                      .flatMap(row => ctx.authoringProjectIndex!.references(row.declaration, 'in').incoming) ?? [];
                    const paths = kind === 'init' ? ['initId', 'availableInits'] : kind === 'area' ? ['areaId', 'defaultAreas', 'adjacentAreaIds'] : ['spotId', 'defaultSpots'];
                    const uses = (row: unknown) => paths.some(field => {
                      const value = valueAt(row, [field]);
                      return value === id || Array.isArray(value) && value.includes(id);
                    });
                    const local = project.definitions.find(row => valueAt(row.value, ['id']) !== id && uses(row.value));
                    const applied = kind !== 'area' ? [...ctx.game.registry.areas.values()]
                      : [...ctx.game.registry.areas.values(), ...ctx.game.registry.spots.values(), ...ctx.game.registry.inits.values()];
                    const runtime = applied.find(row => parseEntityId(row.id)?.mod !== identity.mod && uses(row));
                    if (references.length || local || runtime) {
                      const first = references[0]?.source.source.path ?? local?.source.path ?? runtime?.id;
                      throw new Error(`${label} 仍被引用：${first}`);
                    }
                    if (!available() || !panel.isConnected || copies.get(current.copy.recordId) !== current.copy) return;
                    editWorkingDefinitions(copies, current.copy.recordId, current.copy.revision,
                      [{ kind: 'remove', table, path: current.path, pointer: current.pointer, id }]);
                    panel.querySelector<HTMLButtonElement>('.modal-close')?.click();
                  }
                } catch (error) {
                  const message = panel.querySelector<HTMLElement>('[data-working-init-error]')!;
                  showCreationFeedback(panel, message, error);
                  const previewNotice = panel.querySelector<HTMLElement>('[data-device-preview-result]');
                  if (previewNotice?.textContent === '正在核对当前工作文件…') previewNotice.textContent = '请修正后重新预览。';
                }
              })();
            },
          });
          if (deviceAvailable) {
            const mode = panel.querySelector<HTMLSelectElement>('[data-device-preset-mode]')!;
            const status = panel.querySelector<HTMLElement>('[data-device-resource-status]')!;
            const refresh = panel.querySelector<HTMLButtonElement>('[data-device-resource-refresh]')!;
            const previewButton = panel.querySelector<HTMLButtonElement>('[data-modal-action="preview-device-preset"]')!;
            const resourceSelects = [...panel.querySelectorAll<HTMLSelectElement>('[data-device-yield],[data-device-payment-resource]')];
            let request = 0;
            const invalidateDevicePreview = () => {
              ++previewSequence;
              pendingDevice = undefined;
              panel.querySelector<HTMLElement>('[data-device-preset-fields]')!.hidden = !deviceMode();
              panel.querySelector<HTMLButtonElement>('[data-modal-action="commit-working-init"]')!.disabled = deviceMode();
              panel.querySelector<HTMLElement>('[data-device-preview-result]')!.textContent = '请选择资源并预览当前变更。';
            };
            const refreshDeviceResources = async () => {
              const issued = ++request;
              if (!deviceMode()) return;
              invalidateDevicePreview();
              const isCurrent = () => panel.isConnected && available() && issued === request && deviceMode();
              const enable = (ready: boolean) => {
                previewButton.disabled = !ready;
                for (const select of resourceSelects) select.disabled = !ready;
              };
              enable(false);
              refresh.disabled = true;
              status.textContent = '正在读取当前工作文件中的资源…';
              try {
                const openedQuery = await openDeviceQuery!(opened.copy.recordId);
                if (openedQuery.kind !== 'ready') throw new Error(openedQuery.reason);
                try {
                  if (!isCurrent()) return;
                  if (copies.get(opened.copy.recordId) !== opened.copy) throw new Error('工作修订已变化，请重新打开创建设备。');
                  const options = devicePresetResourceOptions(openedQuery.query);
                  for (const select of resourceSelects) {
                    const selected = select.value;
                    select.replaceChildren(select.options[0], ...options.map(({id,label}) => {
                      const option = document.createElement('option');
                      option.value = id;
                      option.textContent = `${label} · ${id}`;
                      return option;
                    }));
                    if (options.some(option => option.id === selected)) select.value = selected;
                  }
                  status.textContent = options.length ? '' : '当前工作范围没有可用资源，请先创建或启用所属数据包。';
                  enable(options.length > 0);
                } finally { openedQuery.query.close(); }
              } catch (error) {
                if (isCurrent()) status.textContent = error instanceof Error ? error.message : String(error);
              } finally {
                if (isCurrent()) refresh.disabled = false;
              }
            };
            panel.addEventListener('input',invalidateDevicePreview,{signal});
            panel.addEventListener('change',invalidateDevicePreview,{signal});
            mode.addEventListener('change',() => { void refreshDeviceResources(); },{signal});
            refresh.addEventListener('click',() => { void refreshDeviceResources(); },{signal});
          }
          const reference = panel.querySelector<HTMLInputElement>('[data-working-area-init],[data-working-spot-area]');
          if (reference) {
            const note = panel.querySelector<HTMLElement>('[data-working-init-reference-note]')!;
            const showReference = () => {
              const target = reference.value.trim();
              const resolved = sourceOptions.some(option => option.value === target);
              note.textContent = target && !resolved ? `暂未找到 ${target}。可以先创建；发行前须在本定义的 ${reference.dataset.creationField} 字段更正，或补建所在数据包的定义。` : '';
            };
            reference.addEventListener('input', showReference, {signal});
            showReference();
          }
        };

        root.addEventListener('click', event => {
          const target = event.target instanceof Element ? event.target : null;
          const initAction = target?.closest<HTMLButtonElement>('[data-working-init-action]');
          if (initAction && !initAction.disabled && root.contains(initAction)) { editDefinition(initAction); return; }
          const spot = target?.closest<HTMLButtonElement>('button[data-spot-function-command], button[data-spot-pool-command], button[data-working-condition^="spotFunction:"], button[data-working-clear-condition^="spotFunction:"]');
          if (spot && !spot.disabled && root.contains(spot)) { editSpotCollection(spot); return; }
          const payment = target?.closest<HTMLButtonElement>('button[data-spot-command], button[data-working-condition^="spotRule:"], button[data-working-clear-condition^="spotRule:"]');
          if (payment && !payment.disabled && root.contains(payment)) { editSpotPayment(payment); return; }
          const edge = target?.closest<HTMLButtonElement>('[data-area-edge-action]');
          if (edge && !edge.disabled && root.contains(edge)) { editAreaEdge(edge); return; }
          const areaInfo = target?.closest<HTMLButtonElement>('button[data-working-condition^="areaReveal:"], button[data-area-visit-reset]');
          if (areaInfo && !areaInfo.disabled && root.contains(areaInfo)) { editAreaInformation(areaInfo); return; }
          const revealAction = target?.closest<HTMLButtonElement>('button[data-world-reveal-action], button[data-working-condition^="revealTriggers:"], button[data-working-clear-condition^="revealTriggers:"]');
          if (revealAction && !revealAction.disabled && root.contains(revealAction)) { editReveal(revealAction); return; }
          const listButton = target?.closest<HTMLButtonElement>('[data-working-list]');
          if (listButton && !listButton.disabled && root.contains(listButton)) {
            editWorkingList(listButton);
            return;
          }
          const conditionButton = target?.closest<HTMLButtonElement>('[data-working-condition="enterCondition"], [data-working-clear-condition="enterCondition"]');
          if (conditionButton && !conditionButton.disabled && root.contains(conditionButton)) {
            editEnterCondition(conditionButton);
            return;
          }
          const tagButton = target?.closest('button');
          if (tagButton?.closest<HTMLElement>('[data-runtime-collection]')?.dataset.runtimeCollection === 'tag-list') {
            if (tagButton.hasAttribute('data-runtime-collection-add')) editTags({ kind: 'add' });
            else if (tagButton.hasAttribute('data-runtime-collection-remove')) {
              editTags({ kind: 'remove', index: Number(tagButton.closest<HTMLElement>('[data-runtime-collection-row]')?.dataset.runtimeCollectionIndex) });
            }
            return;
          }
          const move = target?.closest<HTMLButtonElement>('[data-ias-move-default]');
          if (move && !move.disabled && root.contains(move) && move.dataset.iasDefaultId !== undefined) {
            editDefaults({ index: Number(move.dataset.iasDefaultIndex), id: move.dataset.iasDefaultId, direction: move.dataset.iasMoveDefault === 'up' ? -1 : 1 });
            return;
          }
          const button = target?.closest<HTMLElement>('[data-ias-remove-default]');
          if (button && root.contains(button) && button.dataset.iasDefaultId !== undefined) {
            editDefaults({ index: Number(button.dataset.iasRemoveDefault), id: button.dataset.iasDefaultId });
          }
        }, { signal });
        root.addEventListener('change', event => {
          const select = event.target;
          if (select instanceof HTMLSelectElement && select.matches('[data-spot-function-field], [data-spot-pool-add]')) editSpotCollection(select);
          if (select instanceof HTMLSelectElement && select.hasAttribute('data-ias-add-default')) editDefaults({ add: select.value });
          if (select instanceof HTMLSelectElement && select.hasAttribute('data-world-reveal-target')) editReveal(select);
          if (select instanceof HTMLSelectElement && select.hasAttribute('data-area-reveal-mode')
            || select instanceof HTMLInputElement && select.hasAttribute('data-area-visit-key')) editAreaInformation(select);
        }, { signal });
        const editField = (event: Event) => {
          const field = event.target;
          if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) return;
          if (field instanceof HTMLInputElement && field.hasAttribute('data-spot-function-field') && event.type === 'input') {
            editSpotCollection(field);
            return;
          }
          if (field instanceof HTMLInputElement && field.hasAttribute('data-spot-field') && event.type === 'input') {
            editSpotPayment(field);
            return;
          }
          if (field.hasAttribute('data-runtime-collection-input') && field.closest('[data-runtime-collection="tag-list"]')) {
            editTags({ kind: 'input', index: Number(field.closest<HTMLElement>('[data-runtime-collection-row]')?.dataset.runtimeCollectionIndex), text: field.value });
            return;
          }
          const name = field.dataset.iasWorkingField;
          if (event.type === 'change' && !(field instanceof HTMLSelectElement)) return;
          if (field instanceof HTMLSelectElement && (event.type !== 'change' || field.selectedOptions[0]?.disabled)) return;
          const kind = session.state.provider.target?.kind;
          if (!name || !kind || name === 'idName') return;
          const spec = requireContentPolicy(worldTables[kind]).fields.find(candidate => candidate.key === name);
          if (!spec) return;
          const current = workingFields();
          if (!current) return;
          try {
            const { copy, table, path, value } = current;
            if (table === 'areas' && name === 'initId' && field.value !== value.initId) {
              if (!field.value) throw new Error('请选择有效的所属 Init。');
              const id = value.id;
              const local = workingDefinitionFiles(copy, ['areas', 'inits']).flatMap(file => file.rows);
              const mismatch = local.find(row => row.table === 'inits' && row.id !== field.value && areaNeighbors(row.value.defaultAreas)?.includes(id)
                || row.table === 'areas' && row.value.initId !== field.value
                  && (areaNeighbors(row.value.adjacentAreaIds)?.includes(id) || areaNeighbors(value.adjacentAreaIds)?.includes(row.id)));
              const neighbors = areaNeighbors(value.adjacentAreaIds);
              if (mismatch || neighbors?.some(neighbor => !worldAreaChoices(ctx, field.value).some(candidate => candidate.value === neighbor && !candidate.disabled))) {
                throw new Error(`迁移会使默认区域或相邻关系失效：${mismatch?.id ?? id}`);
              }
            }
            const number = isNumericAuthoringKind(spec.kind);
            const typed = number || spec.kind === 'boolean';
            const unset = spec.required === false && field.value === '' && (typed || spec.kind === 'ref');
            editWorkingDefinitions(copies, copy.recordId, copy.revision,
              [{ kind: 'field', table, path, id: value.id, field: name, raw: field.value, asText: !typed, unset,
                unresolved: number && (!/^-?(0|[1-9]\d*)$/.test(field.value) || !Number.isSafeInteger(Number(field.value))
                  || table === 'spots' && name === 'maxLevel' && Boolean(invalidSpotPayment('levelUpgrades',
                    worldFieldValue(current, 'levelUpgrades') ?? [], Number(field.value)))) }]);
          } catch (error) { report(error); }
        };
        root.addEventListener('input', event => {
          if (!(event instanceof InputEvent) || !event.isComposing) editField(event);
        }, { signal });
        root.addEventListener('compositionend', editField, { signal });
        root.addEventListener('change', editField, { signal });
        return () => {
          save.dispose();
          if (mountedWorldSaves.get(session.state) === save) mountedWorldSaves.delete(session.state);
          if (unsubscribe) unsubscribe();
          if (unsubscribePersistence) unsubscribePersistence();
        };
      } : undefined }),
    createEditorWorkspaceColumn(ctx, { ...worldColumns.review, bindingKey: `world-review:${binding}`, hostId: 'world-review',
      workspaceOwner: 'world-editor', themeScope: 'right.world-editor', visible: editorLayout.state.mode === 'advanced', content: '' }),
  ];
}

export function createWorldEditorBusinessProjection(ctx: UIContext, session: WorldBrowserSession, copies?: RuntimeWorkingCopyPort,
  onSaveError?: (message: string) => void, authoringSource?: WorldAuthoringSource, openCondition?: OpenWorldCondition,
  openList?: OpenWorldList, openAction?: OpenWorldAction, onCreated?: (id: string, recordId: string, kind: WorldEntityRef['kind']) => void, openDeviceQuery?: OpenDeviceQuery, view?: AuthorFileView): EditorWorkbenchBusinessProjection {
  return { columns: createWorldEditorBusinessColumns(ctx, session, copies, onSaveError, authoringSource, openCondition, openList, openAction, onCreated, openDeviceQuery, view), canDuplicate: true, commands: '', status: '当前运行内容' };
}
