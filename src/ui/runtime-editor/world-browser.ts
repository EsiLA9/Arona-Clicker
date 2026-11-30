import { runtimeWorldPack } from '../workspace/runtime-pack-source';
import type { EditorExplorerNode } from '../workspace/editor-explorer-nodes';
import { chooseEditorExplorerPosition, indexEditorExplorer } from '../workspace/editor-explorer-nodes';
import { editorExplorerKindFilter, type EditorExplorerDescription } from '../workspace/editor-explorer-column';
import { renderEditorReviewFields, renderEditorReviewSection } from '../workspace/editor-review';
import type { UIContext } from '../runtime/context';
import { createEditorWorkspaceColumn } from '../workspace/editor-workspace-frame';
import type { WorkspaceColumnSpec } from '../components/shared/workspace-frame';
import { editorLayout, renderEditorTool, renderEditorToolGroup } from '../workspace/editor-workspace';
import { patchEditorDOM } from '../workspace/editor-dom';
import { workingDefinitionButton } from '../workspace/pack-working-definitions';
import { isNumericAuthoringKind, requireContentPolicy } from '../../data-services/authoring/content-policy';
import type { PackWorkingCopies } from '../../data-services/datapack/working-copy';
import { changeWorkingDefinitions, workingDefinitionFiles } from '../../data-services/datapack/working-definitions';
import type { EditorExplorerStateSnapshot } from '../workspace/editor-explorer-service';
import type { EditorWorkbenchBusinessChrome, EditorWorkbenchBusinessProjection } from '../workspace/editor-workbench';
import { resolveWorldSummary, worldBrowseProviderKey, worldEntityKey, worldExplorerNodes, type WorldBrowseInstance, type WorldEntityRef, type WorldSummary } from './world-browser-provider';
import { runtimeEditorFieldViews } from './form';
export { resolveWorldResourceRequest, worldEntityKey, type WorldBrowseInstance, type WorldBrowseInstanceState, type WorldEntityRef, type WorldProviderState } from './world-browser-provider';
export type WorldBrowserSession = WorldBrowseInstance;

const worldColumns = {
  detail: { slot: 'center', key: 'editor-content', title: '内容摘要' },
  review: { slot: 'right', key: 'editor-inspector', title: '便捷信息' },
} as const;
export function worldSourceKey(ctx: UIContext, ref: WorldEntityRef): string | undefined {
  const packId = runtimeWorldPack(ctx, ref);
  return packId ? `pack:${packId}` : undefined;
}

export function renderWorldDetail(ctx: UIContext, summary?: WorldSummary): string {
  const e = ctx.escapeHtml;
  if (!summary) return '<p>从左侧目录选择世界内容。</p>';
  const link = (ref: WorldEntityRef, name: string) => {
    const source = worldSourceKey(ctx, ref);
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

export function describeWorldExplorer(ctx: UIContext, state: EditorExplorerStateSnapshot, active?: { resourceKey: string; sourceKey?: string }, recovery: readonly EditorExplorerNode[] = []): EditorExplorerDescription {
  const positions = [...worldExplorerNodes(ctx.game.registry, ref => worldSourceKey(ctx, ref)), ...recovery];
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

function worldWorkingFields(session: WorldBrowserSession, copies?: PackWorkingCopies) {
  const { target, packRecordId, recovery } = session.state.provider;
  const copy = packRecordId ? copies?.get(packRecordId) : undefined;
  if (!target || recovery || !copy) return undefined;
  try {
    const table = worldTables[target.kind];
    const matches = workingDefinitionFiles(copy, [table]).flatMap(file => file.rows.filter(row => row.id === target.id)
      .map(row => ({ path: file.path, value: row.value })));
    if (matches.length === 1) return { copy, table, ...matches[0] };
  } catch { /* Invalid file text can be corrected in the file editor. */ }
  return undefined;
}

function renderWorldWorkingFields(ctx: UIContext, session: WorldBrowserSession, copies?: PackWorkingCopies): string {
  const { target, packRecordId } = session.state.provider;
  if (!target || !packRecordId || !copies?.owns(packRecordId)) return '';
  const working = worldWorkingFields(session, copies);
  if (!working) return '<p role="status">无法定位工作文件中的定义，请在文件编辑器中检查。</p>';
  const e = ctx.escapeHtml;
  const policy = requireContentPolicy(working.table);
  return runtimeEditorFieldViews(ctx, policy, working.value).filter(view => view.key !== 'idName').map(view => {
    const retained = working.copy.fieldInputs?.find(input => input.path === working.path && input.table === working.table
      && input.id === working.value.id && input.field === view.key);
    const key = e(view.key);
    const value = retained?.raw ?? view.value;
    const attr = `data-ias-working-field="${key}" data-editor-key="ias:${key}"`;
    let control: string;
    if (view.control === 'checkbox') {
      const invalid = ['', 'true', 'false'].includes(value) ? '' : `<option value="${e(value)}" selected disabled>${e(value)}</option>`;
      control = `<select ${attr}>${[['', '默认'], ['true', '是'], ['false', '否']].map(([option, label]) =>
        `<option value="${option}"${value === option ? ' selected' : ''}>${label}</option>`).join('')}${invalid}</select>`;
    } else if (view.key === 'description') {
      control = `<textarea ${attr}>${e(value)}</textarea>`;
    } else {
      const listId = `ias-${session.id.replace(/[^a-z0-9_-]/gi, '-')}-${key}`;
      const list = view.options.length ? ` list="${e(listId)}"` : '';
      control = `<input ${attr}${list}${view.control === 'number' ? ' inputmode="numeric"' : ''} value="${e(value)}">`;
      if (list) control += `<datalist id="${e(listId)}">${view.options.map(option =>
        `<option value="${e(option.value)}" label="${e(option.label)}"></option>`).join('')}</datalist>`;
    }
    return `<label data-editor-key="ias-row:${key}">${e(view.label)}${control}</label>${
      retained ? `<p role="status" data-editor-key="ias-error:${key}">输入已保存，请修正后返回游戏。</p>` : ''}`;
  }).join('');
}

export function renderWorldSessionDetail(ctx: UIContext, session: WorldBrowserSession, copies?: PackWorkingCopies): string {
  const { target, packRecordId, recovery } = session.state.provider;
  if (recovery) {
    const e = ctx.escapeHtml;
    const { resource, sourceKey } = recovery;
    return `<h3>${e(session.presentation.title)}</h3><p>此草稿由旧 Runtime 编辑会话保管。</p>
      <button type="button" class="mini-action" data-editor-resource-origin="instance-link" data-editor-resource-provider="runtime-draft"
        data-editor-resource-id="${e(resource.id)}" data-editor-resource-kind="${e(resource.kind)}"
        data-editor-resource-key="${e(resource.resourceKey)}" data-editor-resource-source="${e(sourceKey ?? '')}">打开旧编辑会话</button>`;
  }
  const summary = target && (!packRecordId || runtimeWorldPack(ctx, target) === packRecordId) ? resolveWorldSummary(ctx.game.registry, target) : undefined;
  return target && !summary
    ? '<p role="status">原世界内容当前不可用。重新启用其数据包后，可返回此实例。</p>'
    : renderWorldDetail(ctx, summary)
      + (target && packRecordId ? `<section data-ias-working-fields aria-label="工作文件字段">${renderWorldWorkingFields(ctx, session, copies)}</section>` : '')
      + (target ? workingDefinitionButton(ctx, packRecordId, worldTables[target.kind], target.id) : '');
}

export function createWorldEditorBusinessColumns(ctx: UIContext, session: WorldBrowserSession, copies?: PackWorkingCopies,
  onSaveError?: (message: string) => void): WorkspaceColumnSpec[] {
  const detail = renderWorldSessionDetail(ctx, session, copies);
  const binding = `${session.id}:${session.state.provider.recovery?.sourceKey ?? 'document'}`;
  return [
    createEditorWorkspaceColumn(ctx, { ...worldColumns.detail, bindingKey: `world-detail:${binding}`, hostId: 'world-detail',
      workspaceOwner: 'world-editor', themeScope: 'center.world-editor',
      content: `<section data-world-detail>${detail}</section>`, bind: copies && ((root, signal) => {
        const packId = session.state.provider.packRecordId;
        const unsubscribe = packId && copies.subscribe(packId, () => {
          const fields = root.querySelector<HTMLElement>('[data-ias-working-fields]');
          if (!fields) return;
          const next = fields.cloneNode(false) as HTMLElement;
          next.innerHTML = renderWorldWorkingFields(ctx, session, copies);
          patchEditorDOM(fields, next, () => {});
        });
        root.addEventListener('input', event => {
          const field = event.target;
          if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) return;
          const name = field.dataset.iasWorkingField;
          const kind = session.state.provider.target?.kind;
          if (!name || !kind || name === 'idName') return;
          const spec = requireContentPolicy(worldTables[kind]).fields.find(candidate => candidate.key === name);
          if (!spec) return;
          const current = worldWorkingFields(session, copies);
          if (!current) return;
          const report = (error: unknown) => onSaveError?.(error instanceof Error ? error.message : String(error));
          try {
            const { copy, table, path, value } = current;
            const number = isNumericAuthoringKind(spec.kind);
            const typed = number || spec.kind === 'boolean';
            const unset = spec.required === false && field.value === '' && (typed || spec.kind === 'ref');
            const next = changeWorkingDefinitions(copies, copy.recordId, copy.revision,
              [{ kind: 'field', table, path, id: value.id, field: name, raw: field.value, asText: !typed, unset,
                unresolved: number && (!/^-?(0|[1-9]\d*)$/.test(field.value) || !Number.isSafeInteger(Number(field.value))) }]);
            void copies.flush(next).catch(report);
          } catch (error) { report(error); }
        }, { signal });
        return () => { if (unsubscribe) unsubscribe(); };
      }) }),
    createEditorWorkspaceColumn(ctx, { ...worldColumns.review, bindingKey: `world-review:${binding}`, hostId: 'world-review',
      workspaceOwner: 'world-editor', themeScope: 'right.world-editor', visible: editorLayout.state.mode === 'advanced', content: '' }),
  ];
}

export function worldEditorBusinessChrome(ctx: UIContext): EditorWorkbenchBusinessChrome {
  return {
    canDuplicate: true,
    commands: renderEditorToolGroup('世界内容', renderEditorTool(ctx, 'locate', '显示目录', 'locate-world')),
    status: '当前运行内容',
  };
}

export function createWorldEditorBusinessProjection(ctx: UIContext, session: WorldBrowserSession, copies?: PackWorkingCopies,
  onSaveError?: (message: string) => void): EditorWorkbenchBusinessProjection {
  return { columns: createWorldEditorBusinessColumns(ctx, session, copies, onSaveError), ...worldEditorBusinessChrome(ctx) };
}
