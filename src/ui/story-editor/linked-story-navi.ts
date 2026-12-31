import type { UIContext } from '../runtime/context';
import { linkedStoryNaviResults, type NaviRow } from '../workspace/author-navi-query';
import { editorDirectoryClick, projectEditorExplorerTree, renderEditorExplorerSearch, renderEditorExplorerTree } from '../workspace/editor-directory';
import { bindEditorDirectoryScrollbars, refreshEditorDirectoryScrollbars, renderEditorDirectoryScroll } from '../workspace/editor-directory-scroll';
import { EditorExplorerStructureCache, type EditorExplorerNode } from '../workspace/editor-explorer-nodes';
import { patchEditorDOM } from '../workspace/editor-dom';

const keyOf = (row: NaviRow) => JSON.stringify([row.source, row.value, row.path, row.occurrence]);
const address = (source: string, id: string) => JSON.stringify([source, id]);
const unplaced = 'linked-story:without-placement';

export function linkedStoryNaviTree(rows: readonly NaviRow[], directory: readonly EditorExplorerNode[]) {
  const candidates = new Map(rows.filter(row => row.inScope).map(row => [keyOf(row), row]));
  const byAddress = new Map<string, string[]>();
  const labels = new Map<string, number>();
  for (const [key, row] of candidates) {
    const identity = address(row.source, row.value);
    byAddress.set(identity, [...(byAddress.get(identity) ?? []), key]);
    labels.set(row.label, (labels.get(row.label) ?? 0) + 1);
  }
  const byPlacement = new Map(directory.map(node => [node.placementKey, node]));
  const included = new Set<string>();
  const placed = new Set<string>();
  const leaf = (key: string, placementKey: string, parentKey?: string): EditorExplorerNode => {
    const row = candidates.get(key)!;
    return { placementKey, parentKey, sourceKey: row.source, label: row.label,
      resource: { providerKey: 'story', kind: 'story', id: row.value, resourceKey: key },
      searchableText: [row.label, row.value, row.sourceLabel ?? '', row.path],
      presentation: { kind: 'story', tooltip: [row.label, row.value, row.sourceLabel].filter(Boolean).join(' · '),
        auxiliaryLabel: row.disabled ? 'ID 冲突' : (labels.get(row.label) ?? 0) > 1 ? row.sourceLabel ?? row.value : undefined } };
  };
  const positions: EditorExplorerNode[] = [];
  for (const node of directory) {
    if (node.folder || node.resource?.kind !== 'story' || !node.sourceKey) continue;
    const exact = byAddress.get(address(node.sourceKey, node.resource.id));
    if (exact?.length !== 1) continue;
    const key = exact[0];
    placed.add(key);
    positions.push(leaf(key, node.placementKey, node.parentKey));
    for (let parent = node.parentKey; parent !== undefined && !included.has(parent); parent = byPlacement.get(parent)?.parentKey) {
      included.add(parent);
    }
  }
  // Selection has no workbench routing or directory-management actions.
  for (const node of directory) if (included.has(node.placementKey)) positions.push({
    placementKey: node.placementKey, parentKey: node.parentKey, folder: node.folder,
    label: node.label, searchableText: node.searchableText,
    presentation: { kind: node.presentation?.kind },
  });
  const missing = [...candidates.keys()].filter(key => !placed.has(key));
  if (missing.length) positions.push({ placementKey: unplaced, folder: {}, label: '无目录位置', searchableText: [] },
    ...missing.map(key => leaf(key, JSON.stringify([unplaced, key]), unplaced)));
  return { candidates, positions };
}

export function openLinkedStoryNavi(ctx: UIContext, anchor: HTMLElement, rows: readonly NaviRow[], directory: readonly EditorExplorerNode[],
  options: { query: string; select(row: NaviRow): string | undefined; close(): void }): () => void {
  const { candidates, positions } = linkedStoryNaviTree(rows, directory);
  const structure = new EditorExplorerStructureCache();
  const dialog = anchor.ownerDocument.createElement('dialog');
  dialog.className = 'linked-story-navi editor-modal-panel';
  dialog.dataset.linkedStoryNavi = '';
  dialog.setAttribute('aria-label', '选择关联剧情');
  dialog.innerHTML = '<header class="editor-modal-head"><strong>选择关联剧情</strong></header><div class="editor-modal-body">'
    + '<section class="linked-story-navi__browse" aria-label="剧情目录"><div class="linked-story-navi__filters">'
    + renderEditorExplorerSearch(ctx, { query: options.query, channel: 'linked-story', label: '搜索剧情' })
    + '<select data-navi-source aria-label="筛选来源"><option value="">全部可用来源</option></select></div>'
    + renderEditorDirectoryScroll(ctx, 'linked-story', 'linked-story-tree', '', '') + '</section>'
    + '<section class="linked-story-navi__detail" aria-label="剧情简介"><h3>剧情简介</h3>'
    + '<div class="linked-story-navi__summary" data-navi-summary aria-live="polite"></div>'
    + '<p data-navi-status role="status" hidden></p></section></div><footer class="editor-modal-foot editor-author-actions">'
    + '<button type="button" class="mini-action" data-navi-cancel>取消</button>'
    + '<button type="button" class="mini-action" data-navi-confirm disabled>选用这条剧情</button></footer>';
  const input = dialog.querySelector<HTMLInputElement>('input[type="search"]')!;
  const sources = dialog.querySelector<HTMLSelectElement>('[data-navi-source]')!;
  const body = dialog.querySelector<HTMLElement>('[data-overlay-scrollbar-content]')!;
  const summary = dialog.querySelector<HTMLElement>('[data-navi-summary]')!;
  const status = dialog.querySelector<HTMLElement>('[data-navi-status]')!;
  const confirm = dialog.querySelector<HTMLButtonElement>('[data-navi-confirm]')!;
  for (const [id, label] of new Map([...candidates.values()].map(row => [row.source, row.sourceLabel ?? '当前数据包']))) {
    const option = dialog.ownerDocument.createElement('option');
    option.textContent = label; option.value = id; sources.append(option);
  }
  sources.hidden = sources.options.length <= 2;
  const overrides = { normal: Object.create(null) as Record<string, boolean>, search: Object.create(null) as Record<string, boolean> };
  const index = structure.resolve(positions);
  let selected: EditorExplorerNode | undefined;
  let disposed = false;
  const stopScroll = bindEditorDirectoryScrollbars(dialog);
  const feedback = (text = '') => { status.textContent = text; status.hidden = !text; };
  const browse = () => {
    const query = input.value.trim();
    const hits = query ? new Set(linkedStoryNaviResults([...candidates.values()], query).map(keyOf)) : undefined;
    const matchesSource = (node: EditorExplorerNode) => !sources.value || node.sourceKey === sources.value;
    if (selected && (!matchesSource(selected) || hits && !hits.has(selected.resource!.resourceKey))) selected = undefined;
    const tree = projectEditorExplorerTree(positions, {
      query, domainVisible: node => Boolean(node.resource) && matchesSource(node),
      expandedOverrides: overrides.normal, searchExpandedOverrides: overrides.search,
      selectedPlacementKey: selected?.placementKey, defaultExpanded: node => !node.parentKey,
      ...(hits ? { searchPresentation: { mode: 'matched' as const, hitsFor: (node: EditorExplorerNode) =>
        node.resource && hits.has(node.resource.resourceKey) ? 1 : 0 } } : {}),
    }, structure);
    const next = body.cloneNode(false) as HTMLElement;
    next.innerHTML = renderEditorExplorerTree(ctx, tree, candidates.size ? '没有匹配的剧情。' : '没有可用的关联剧情。');
    patchEditorDOM(body, next, () => {}, true);
    refreshEditorDirectoryScrollbars(dialog);
    const row = selected?.resource && candidates.get(selected.resource.resourceKey);
    confirm.disabled = !row || Boolean(row.disabled);
    if (!row) { summary.textContent = '从左侧选择一条剧情，查看它的梗概。'; return; }
    const title = dialog.ownerDocument.createElement('strong');
    title.textContent = row.label;
    const source = dialog.ownerDocument.createElement('small');
    source.textContent = row.sourceLabel ?? '';
    const identity = dialog.ownerDocument.createElement('small');
    identity.textContent = [row.value, row.path].filter(Boolean).join(' · ');
    const description = dialog.ownerDocument.createElement('p');
    const text = row.storySearch?.definition?.publicDescription;
    description.textContent = typeof text === 'string' && text.trim() ? text.trim() : '未填写剧情梗概。';
    summary.replaceChildren(title, source, identity, description);
    if (row.disabled) feedback('剧情 ID 冲突，不能选用。');
  };
  input.addEventListener('input', event => { if (!(event instanceof InputEvent && event.isComposing)) { feedback(); browse(); } });
  sources.addEventListener('change', () => { feedback(); browse(); });
  body.addEventListener('click', event => {
    editorDirectoryClick(body, event, row => index.byKey.get(row.dataset.editorPlacementKey!), {
      expand: (key, _toggle, open) => { overrides[input.value.trim() ? 'search' : 'normal'][key] = open; browse(); },
      select: () => {},
      open: request => {
        selected = request.placementKey ? index.byKey.get(request.placementKey) : undefined;
        feedback(); browse(); return Boolean(selected);
      },
    });
  });
  confirm.onclick = () => {
    const row = selected?.resource && candidates.get(selected.resource.resourceKey);
    if (!dialog.open || !row || row.disabled) return;
    const error = options.select(row);
    if (error) { confirm.disabled = true; feedback(error); }
    else close();
  };
  const finish = () => {
    if (disposed) return;
    disposed = true; stopScroll(); dialog.remove(); options.close();
  };
  function close(): void { if (dialog.open) dialog.close(); finish(); }
  dialog.querySelector<HTMLButtonElement>('[data-navi-cancel]')!.onclick = close;
  // Escape belongs to this native modal, not any underlying editor dialog.
  dialog.addEventListener('keydown', event => { if (event.key === 'Escape') event.stopPropagation(); });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) close();
  });
  dialog.addEventListener('close', finish, { once: true });
  dialog.ownerDocument.body.append(dialog); dialog.showModal(); browse(); input.focus();
  return close;
}
