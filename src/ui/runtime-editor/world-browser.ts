import { runtimeWorldPack } from '../workspace/runtime-pack-source';
import type { EditorExplorerNode } from '../workspace/editor-explorer-nodes';
import { chooseEditorExplorerPosition, indexEditorExplorer } from '../workspace/editor-explorer-nodes';
import { editorExplorerKindFilter, type EditorExplorerDescription } from '../workspace/editor-explorer-column';
import { renderEditorReviewFields, renderEditorReviewSection } from '../workspace/editor-review';
import type { UIContext } from '../runtime/context';
import { createEditorWorkspaceColumn } from '../workspace/editor-workspace-frame';
import type { WorkspaceColumnSpec } from '../components/shared/workspace-frame';
import { editorLayout, renderEditorTool, renderEditorToolGroup } from '../workspace/editor-workspace';
import { workingDefinitionButton } from '../workspace/pack-working-definitions';
import type { PackWorkingCopies } from '../../data-services/datapack/working-copy';
import { changeWorkingDefinitions, workingDefinitionFiles } from '../../data-services/datapack/working-definitions';
import type { EditorExplorerStateSnapshot } from '../workspace/editor-explorer-service';
import type { EditorWorkbenchBusinessChrome, EditorWorkbenchBusinessProjection } from '../workspace/editor-workbench';
import { resolveWorldSummary, worldBrowseProviderKey, worldEntityKey, worldExplorerNodes, type WorldBrowseInstance, type WorldEntityRef, type WorldSummary } from './world-browser-provider';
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
  const working = worldWorkingFields(session, copies);
  const text = (field: 'name' | 'description') => {
    const value = working?.value[field];
    return ctx.escapeHtml(typeof value === 'string' ? value : '');
  };
  return target && !summary
    ? '<p role="status">原世界内容当前不可用。重新启用其数据包后，可返回此实例。</p>'
    : renderWorldDetail(ctx, summary) + (working ? `<section aria-label="工作文件字段">
      <label>名称<input data-ias-working-field="name" value="${text('name')}"></label>
      <label>描述<textarea data-ias-working-field="description">${text('description')}</textarea></label>
    </section>` : '') + (target ? workingDefinitionButton(ctx, packRecordId, worldTables[target.kind], target.id) : '');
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
          const current = worldWorkingFields(session, copies);
          for (const field of root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-ias-working-field]')) {
            const value = current?.value[field.dataset.iasWorkingField!];
            if (document.activeElement !== field && typeof value === 'string') field.value = value;
          }
        });
        root.addEventListener('input', event => {
          const field = event.target;
          if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return;
          const name = field.dataset.iasWorkingField;
          if (name !== 'name' && name !== 'description') return;
          const current = worldWorkingFields(session, copies);
          if (!current) return;
          const report = (error: unknown) => onSaveError?.(error instanceof Error ? error.message : String(error));
          try {
            const { copy, table, path, value } = current;
            const next = changeWorkingDefinitions(copies, copy.recordId, copy.revision,
              [{ kind: 'field', table, path, id: value.id, field: name, raw: field.value, asText: true }]);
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
