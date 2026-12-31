import { EditorExplorerStructureCache } from './editor-explorer-nodes';
import type { EditorExplorerNode } from './editor-explorer-nodes';
import { captureWorkspaceScroll, restoreWorkspaceScroll, type WorkspaceScrollPosition } from '../interaction/workspace-scroll';
import type { EditorResourceOpenRequest } from './editor-resource-request';
import type { PanelHeaderContext } from '../components/shared/tabs';
import { patchEditorDOM } from './editor-dom';
import type { EditorExplorerType } from './editor-workbench';
import { unfilteredExplorerState, type EditorExplorerService, type EditorExplorerStateSnapshot } from './editor-explorer-service';
import { bindEditorDirectoryScrollbars, refreshEditorDirectoryScrollbars, renderEditorDirectoryScroll } from './editor-directory-scroll';
import { projectEditorExplorerTree, renderEditorDirectoryTools, renderEditorExplorerSearch, renderEditorExplorerTree } from './editor-directory';
import { createEditorWorkspaceColumn } from './editor-workspace-frame';

export interface EditorExplorerTreeDescription {
  positions: Parameters<typeof projectEditorExplorerTree>[0];
  options: Omit<Parameters<typeof projectEditorExplorerTree>[1], 'query' | 'filtering'>;
  emptyMessage: string;
  noMatchMessage: string;
  semanticHits?: (query: string) => (node: EditorExplorerNode) => number | undefined;
}

interface ExplorerOption {
  value: string;
  label: string;
}

interface ExplorerSelect {
  label: string;
  key: string;
  value: string;
  groups: readonly { label?: string; options: readonly ExplorerOption[] }[];
  attribute?: `data-${string}`;
}

interface ExplorerFacet {
  key: string;
  label: string;
  options: readonly ExplorerOption[];
  presentation?: 'choices' | 'select';
  attribute?: `data-${string}`;
  actionPrefix?: string;
}

const explorerKindLabels = { story: 'Story', entry: 'Entry', init: 'Init', area: 'Area', spot: 'Spot' };
export function editorExplorerKindFilter(kinds: readonly (keyof typeof explorerKindLabels)[]): ExplorerFacet {
  return { key: 'kind', label: '内容类型', options: [{ value: '', label: '全部' },
    ...kinds.map(value => ({ value, label: explorerKindLabels[value] }))] };
}

export interface ExplorerPane {
  key: string;
  title: string;
  scrollKey: string;
  listKey: string;
  listClass?: string;
  className?: string;
  hidden?: boolean;
  search?: Omit<Parameters<typeof renderEditorExplorerSearch>[1], 'query'>;
  filters?: { id: string; defaultOpen?: boolean; facets: readonly ExplorerFacet[]; clearQueryChannels?: readonly string[] };
  controls?: string;
  wrapDirectory?: (search: string, scroll: string) => string;
  tools?: string;
  tree?: EditorExplorerTreeDescription;
  list?: string;
  navigationAttribute?: 'data-world-tree';
  mount?: (root: HTMLElement, controls: {
    readonly signal: AbortSignal;
    snapshot(): EditorExplorerStateSnapshot;
    setFilter(key: string, value: string): void;
  }) => void;
}

export interface EditorExplorerDescription {
  /** Hide the filter/search surface without retiring its query/projection contract. */
  treeOnly?: boolean;
  directoryIntent?: 'edit' | 'preview';
  title: string;
  categories?: { value: string; options: readonly ExplorerOption[] };
  views?: { id: string; value: string; options: readonly ExplorerOption[]; actionPrefix?: string };
  source?: ExplorerSelect;
  sourceWarning?: string;
  leaveAction?: Parameters<typeof createEditorWorkspaceColumn>[1]['leaveAction'];
  className?: string;
  contentClass?: string;
  loadNotice?: { status: 'loading' | 'failed'; message: string };
  panes: readonly ExplorerPane[];
}

export interface EditorExplorerProvider {
  pending?: { tools?: string; className?: string };
  describe: () => EditorExplorerDescription;
  load?: (signal: AbortSignal, explicitRetry: boolean) => Promise<EditorExplorerDescription>;
  isCurrent?: () => boolean;
  canOpen?: (request: EditorResourceOpenRequest) => boolean;
  openResource?: (request: EditorResourceOpenRequest) => boolean;
  selectPlacement?: (placementKey: string) => void;
  beforeRemove?: (root: HTMLElement) => void;
  bindActions?: (root: HTMLElement) => (() => void) | undefined;
  changeControl?: (control: string, value: string) => boolean;
  searchChanged?: () => void;
}

export function renderEditorExplorerColumn(ctx: PanelHeaderContext, type: EditorExplorerType, spec: EditorExplorerDescription, state: EditorExplorerStateSnapshot, cacheFor?: (pane: string) => EditorExplorerStructureCache) {
  const e = ctx.escapeHtml;
  let revealedPlacement: string | undefined;
  if (spec.treeOnly && !spec.panes.some(pane => pane.wrapDirectory)) state = unfilteredExplorerState(state);
  const select = (control: ExplorerSelect, name: string) => {
    const options = control.groups.flatMap(group => group.options);
    return `<label class="${name === 'source' ? 'editor-explorer-source' : ''}">${e(control.label)}
      <select ${control.attribute ?? ''} data-editor-explorer-control="${e(name)}" data-editor-key="${e(control.key)}" title="${e(options.find(option => option.value === control.value)?.label ?? '')}">
        ${control.groups.map(group => {
          const choices = group.options.map(option => `<option value="${e(option.value)}"${option.value === control.value ? ' selected' : ''}>${e(option.label)}</option>`).join('');
          return group.label && choices ? `<optgroup label="${e(group.label)}">${choices}</optgroup>` : choices;
        }).join('')}
      </select></label>`;
  };
  const choice = (control: string, option: ExplorerOption, group: { value: string; actionPrefix?: string }) =>
    `<button type="button" class="mini-action" data-editor-explorer-control="${e(control)}" value="${e(option.value)}"${group.actionPrefix ? ` data-column-action="${e(group.actionPrefix + (option.value || 'all'))}"` : ''} aria-pressed="${option.value === group.value}">${e(option.label)}</button>`;
  const views = spec.views;
  const selectedView = views?.options.find(option => option.value === views.value);
  const nextView = views?.options[(views.options.findIndex(option => option === selectedView) + 1) % views.options.length];
  const titleActions = spec.treeOnly
    ? spec.panes.find(pane => !pane.hidden)?.tools
    : spec.categories && spec.categories.options.length > 1
    ? `<select class="explorer-category" aria-label="浏览种类" data-editor-explorer-control="category">${spec.categories.options.map(option =>
      `<option value="${e(option.value)}"${option.value === spec.categories!.value ? ' selected' : ''}>${e(option.label)}</option>`).join('')}</select>`
    : views && selectedView && nextView ? `<div class="editor-explorer-view" role="group" aria-label="左栏视图">
    <button type="button" class="mini-action" data-sidebar-mode-cycle data-editor-explorer-control="view" value="${e(nextView.value)}" title="切换到${e(nextView.label)}" aria-label="${e(selectedView.label)}，切换到${e(nextView.label)}">${e(selectedView.label)}</button>
    <button type="button" class="mini-action" popovertarget="${e(views.id)}" aria-label="选择左栏视图" title="选择左栏视图"><span aria-hidden="true">▾</span></button>
    <div id="${e(views.id)}" class="editor-explorer-views" popover="auto" role="group" aria-label="选择左栏视图">${views.options.map(option => choice('view', option, views)).join('')}</div>
  </div>` : undefined;
  const panes = spec.panes.map(pane => {
    const query = pane.search ? state.queries[pane.search.channel] ?? '' : '';
    const facets = (pane.filters?.facets ?? []).map(facet => ({ ...facet,
      selected: facet.options.find(option => option.value === state.filters[facet.key]) }));
    const activeFacets = facets.flatMap(({ key, selected }) => selected?.value ? [{ key, ...selected }] : []);
    const summary = [query.trim(), ...activeFacets.map(facet => facet.label)].filter(Boolean).join(' · ');
    const filtering = activeFacets.length > 0;
    const filtersOpen = state.filterPanels[pane.key] ?? pane.filters?.defaultOpen ?? false;
    const search = pane.search ? renderEditorExplorerSearch(ctx, { ...pane.search, query }) : '';
    const treeSpec = pane.tree;
    const semanticMode = treeSpec?.semanticHits && query.trim()
      ? (state.filters.storySearchView === 'all' ? 'all' : 'matched') : undefined;
    const searchMode = semanticMode ? '<select class="explorer-search-view" data-editor-key="search-view" data-editor-search-view aria-label="搜索展示范围">'
      + '<option value="matched"' + (semanticMode === 'matched' ? ' selected' : '') + '>仅命中</option>'
      + '<option value="all"' + (semanticMode === 'all' ? ' selected' : '') + '>全部故事</option></select>' : '';
    const recent = treeSpec?.semanticHits && pane.search ? state.recentQueries?.[pane.search.channel] ?? [] : [];
    const history = recent.length ? '<select class="explorer-search-view" data-editor-key="search-history" data-editor-search-history aria-label="最近搜索">'
      + '<option value="">最近搜索</option>' + recent.map(term => `<option value="${e(term)}">${e(term)}</option>`).join('') + '</select>' : '';
    const searchModeAttribute = semanticMode ? ` data-editor-explorer-search-mode="${semanticMode}"` : '';
    const tree = treeSpec && projectEditorExplorerTree(treeSpec.positions, { ...treeSpec.options, query, filtering,
      ...(semanticMode && treeSpec.semanticHits ? { searchPresentation: { mode: semanticMode, hitsFor: treeSpec.semanticHits(query),
        aggregated: new Set(state.searchAggregated) } } : {}),
      domainVisible: node => (treeSpec.options.domainVisible?.(node) ?? true) && activeFacets.every(facet => {
        const values = node.filterValues?.[facet.key] ?? (facet.key === 'kind' ? node.resource?.kind : undefined);
        return typeof values === 'string' ? values === facet.value : values?.includes(facet.value);
      }),
    }, cacheFor?.(pane.key));
    if (!pane.hidden && treeSpec?.options.revealPlacementKey && tree?.roots.some(root => root.containsReveal)) {
      revealedPlacement = treeSpec.options.revealPlacementKey;
    }
    const content = tree && pane.tree
      ? renderEditorExplorerTree(ctx, tree, tree.emptyReason === 'no-items' ? pane.tree.emptyMessage : pane.tree.noMatchMessage, spec.directoryIntent)
      : pane.list ?? '';
    if (spec.treeOnly) {
      const scroll = renderEditorDirectoryScroll(ctx,pane.scrollKey,pane.listKey,pane.listClass ?? '',pane.navigationAttribute
        ? `<nav ${pane.navigationAttribute} aria-label="${e(pane.title)}">${content}</nav>` : content);
      return `<section class="editor-explorer-pane explorer-single" data-editor-explorer-pane="${e(pane.key)}" data-editor-key="single-pane:${e(pane.key)}"
        aria-label="${e(pane.title)}"${pane.hidden ? ' hidden' : ''}>
        ${pane.controls ?? ''}
        ${pane.wrapDirectory ? pane.wrapDirectory(search, scroll) : scroll}
      </section>`;
    }
    if (spec.categories) {
      const source = spec.source && spec.source.groups.flatMap(g => g.options).length > 1 ? select(spec.source,'source') : '';
      const count = activeFacets.length + (source && spec.source?.value ? 1 : 0);
      const panel = pane.filters && (source || facets.length) ? pane.filters.id : '';
      const conditions = facets.map(facet => {
        const value = facet.selected?.value ?? '';
        return select({...facet,value,groups:[{options:facet.options}]}, 'filter:'+facet.key);
      }).join('');
      return `<section class="editor-explorer-pane explorer-single" data-editor-explorer-pane="${e(pane.key)}" data-editor-key="single-pane"
        aria-label="${e(pane.title)}"${filtering ? ' data-editor-filter-active' : ''}${searchModeAttribute}>
        <div class="explorer-query" data-editor-key="query">${renderEditorExplorerSearch(ctx,{...pane.search!,query,className:undefined})}
        ${searchMode}${history}
        ${panel ? `<button type="button" class="mini-action" data-sidebar-action="filters" data-editor-explorer-control="filters"
          aria-expanded="${filtersOpen}" aria-controls="${e(panel)}">筛选${count ? ' '+count : ''}</button>` : ''}</div>
        ${panel ? `<div class="editor-explorer-filters" id="${e(panel)}" data-editor-key="sidebar-filters"${filtersOpen ? '' : ' hidden'}>
          ${source}${conditions}${activeFacets.length ? '<button type="button" class="mini-action" data-editor-explorer-control="clear">清除条件</button>' : ''}</div>` : ''}
        ${pane.tools ? renderEditorDirectoryTools('目录工具',pane.tools,'tools') : ''}
        ${pane.controls ?? ''}
        ${renderEditorDirectoryScroll(ctx,pane.scrollKey,pane.listKey,'',pane.navigationAttribute
          ? `<nav data-world-tree aria-label="${e(pane.title)}">${content}</nav>` : content)}
      </section>`;
    }
    return `<section class="editor-explorer-pane ${pane.className ?? ''}" data-editor-explorer-pane="${e(pane.key)}" data-editor-key="${e(pane.key)}" aria-label="${e(pane.title)}"${pane.hidden ? ' hidden' : ''}${filtering ? ' data-editor-filter-active' : ''}${searchModeAttribute}>
    ${pane.tools || pane.filters ? renderEditorDirectoryTools('目录工具', (pane.filters
      ? `<button type="button" class="mini-action" data-sidebar-action="filters" data-editor-explorer-control="filters" aria-expanded="${filtersOpen}" aria-controls="${e(pane.filters.id)}">搜索与筛选 <span aria-hidden="true">${filtersOpen ? '▾' : '▸'}</span></button>` : '') + (pane.tools ?? ''), `${pane.key}-tools`) : ''}
    ${pane.filters && summary ? `<div class="editor-explorer-summary" data-editor-key="sidebar-summary"><span title="${e(summary)}">${e(summary)}</span><button type="button" class="mini-action" data-sidebar-action="clear" data-editor-explorer-control="clear">清除筛选</button></div>` : ''}
    ${pane.filters ? `<div class="editor-explorer-filters" id="${e(pane.filters.id)}" data-editor-key="sidebar-filters"${filtersOpen ? '' : ' hidden'}>
      ${search}${searchMode}${history}${facets.map(facet => {
        const control = `filter:${facet.key}`;
        const value = facet.selected?.value ?? '';
        return facet.presentation === 'select' ? select({ ...facet, value, groups: [{ options: facet.options }] }, control)
          : `<div class="editor-explorer-choices" role="group" aria-label="${e(facet.label)}">${facet.options.map(option => choice(control, option, { ...facet, value })).join('')}</div>`;
    }).join('')}</div>` : search + searchMode + history}
    ${pane.controls ?? ''}
    ${renderEditorDirectoryScroll(ctx, pane.scrollKey, pane.listKey, pane.listClass ?? '', pane.navigationAttribute
      ? `<nav ${pane.navigationAttribute} aria-label="${e(pane.title)}">${content}</nav>` : content)}
  </section>`;
  }).join('');
  return { ...createEditorWorkspaceColumn(ctx, { key: 'editor-explorer', slot: 'left', title: spec.title, titleActions,
    leaveAction: spec.leaveAction, className: spec.className, bindingKey: `${type}-explorer`, workspaceOwner: 'editor-workbench',
    hostId: 'editor-explorer', themeScope: 'left.editor', scroll: 'content',
    content: `<div class="editor-explorer-content ${spec.contentClass ?? ''}"${spec.treeOnly ? ' data-editor-explorer-tree-only' : ''}>${!spec.treeOnly && !spec.categories && spec.source ? select(spec.source, 'source') : ''}
      ${spec.sourceWarning ? spec.sourceWarning.length > 200
        ? `<details class="editor-author-hint" data-editor-key="source-diagnostics"><summary role="status">来源诊断 · 展开查看</summary><p>${e(spec.sourceWarning)}</p></details>`
        : `<p class="editor-author-hint" role="status">${e(spec.sourceWarning)}</p>` : ''}${spec.loadNotice ? `<div class="editor-author-hint" data-editor-explorer-load-notice role="${spec.loadNotice.status === 'failed' ? 'alert' : 'status'}"><span>${e(spec.loadNotice.message)}</span>${spec.loadNotice.status === 'failed' ? '<button type="button" class="mini-action" data-editor-explorer-retry>重试</button>' : ''}</div>` : ''}${panes}</div>` }), revealedPlacement };
}

const mountedExplorer = new WeakMap<HTMLElement, {
  refresh: (captureScroll?: boolean) => void;
  refreshSelection: () => void;
  invalidateBody: () => void;
  capture: () => void;
  restore: () => void;
}>();

export function refreshEditorExplorerColumn(root: HTMLElement | undefined, captureScroll = true): boolean {
  const refresh = root && mountedExplorer.get(root)?.refresh;
  if (!refresh || !root?.isConnected) return false;
  refresh(captureScroll);
  return true;
}

/** Visible local controls may change projection while the author read is pending.
 * They must not restart the read or wait behind unrelated project indexing. */
export function refreshEditorExplorerSelection(root: HTMLElement | undefined): boolean {
  const refresh = root && mountedExplorer.get(root)?.refreshSelection;
  if (!refresh || !root?.isConnected) return false;
  refresh();
  return true;
}

/** Updates mounted activity markers without rebuilding a view's data or touching its selection. */
export function markMountedExplorerResource(root: HTMLElement | undefined, identity?: { resourceKey: string; sourceKey?: string }): boolean {
  const mount = root && mountedExplorer.get(root);
  if (!root?.isConnected || !mount) return false;
  mount.invalidateBody();
  for (const row of root.querySelectorAll<HTMLElement>('li[data-active-resource]')) row.removeAttribute('data-active-resource');
  if (identity) for (const row of root.querySelectorAll<HTMLElement>('li[data-editor-highlight-resource]')) {
    if (row.dataset.editorHighlightResource === identity.resourceKey
      && (identity.sourceKey === undefined || row.dataset.editorHighlightSource === identity.sourceKey)) {
      row.setAttribute('data-active-resource', 'true');
    }
  }
  return true;
}

export function editorExplorerScroll(root: HTMLElement | undefined, action: 'capture' | 'restore'): void {
  if (root) mountedExplorer.get(root)?.[action]();
}

const explorerScroll = new WeakMap<EditorExplorerService, Map<EditorExplorerType, Map<string, WorkspaceScrollPosition>>>();

export function createEditorExplorerColumn(ctx: PanelHeaderContext, type: EditorExplorerType, service: EditorExplorerService,
  provider: EditorExplorerProvider, pendingTitle?: string) {
  // Rail transitions commit the destination first. Explicit locate/open callers need the real nodes immediately.
  let description: EditorExplorerDescription = pendingTitle ? {
    title: pendingTitle, treeOnly: true, className:provider.pending?.className, panes:[{tools:provider.pending?.tools,key:'pending',title:pendingTitle,scrollKey:'pending',listKey:'resource-list',
      tree:{positions:[],options:{},emptyMessage:'正在读取目录…',noMatchMessage:''}}],
  } : provider.describe();
  const structures = new Map<string, EditorExplorerStructureCache>();
  const cacheFor = (pane: string) => {
    let cache = structures.get(pane);
    if (!cache) structures.set(pane, cache = new EditorExplorerStructureCache());
    return cache;
  };
  const render = () => renderEditorExplorerColumn(ctx, type, description, service.snapshot(type), cacheFor);
  return { ...render(), bind: (root: HTMLElement, signal: AbortSignal) => {
    const mountedPanes = new Map<string, { root: HTMLElement; abort: AbortController }>();
    const mountPanes = () => {
      const nodes = [...root.querySelectorAll<HTMLElement>('[data-editor-explorer-pane]')];
      for (const [key, mounted] of mountedPanes) {
        if (nodes.includes(mounted.root)) continue;
        mounted.abort.abort();
        mountedPanes.delete(key);
      }
      for (const pane of description.panes) {
        const node = nodes.find(item => item.dataset.editorExplorerPane === pane.key);
        if (!pane.mount || !node || mountedPanes.has(pane.key)) continue;
        const abort = new AbortController();
        mountedPanes.set(pane.key, { root: node, abort });
        pane.mount(node, {
          signal: abort.signal,
          snapshot: () => service.snapshot(type),
          setFilter: (key, value) => {
            if (abort.signal.aborted) return;
            service.setFilter(type, key, value);
            refresh();
          },
        });
      }
    };
    let byType = explorerScroll.get(service);
    if (!byType) explorerScroll.set(service, byType = new Map());
    let anchors = byType.get(type);
    if (!anchors) byType.set(type, anchors = new Map());
    const positions = anchors;
    const hosts = () => [...root.querySelectorAll<HTMLElement>('[data-scroll-key]')];
    const visible = (host: HTMLElement) => !host.closest('[hidden]') &&
      root.closest<HTMLElement>('[data-editor-workspace]')?.dataset.editorWorkspaceView !== 'focus';
    const capture = () => {
      if (!root.isConnected) return;
      for (const host of hosts()) if (visible(host)) {
        const key = host.dataset.scrollKey!;
        const position = captureWorkspaceScroll(host);
        positions.set(key, position);
        service.setScrollTop(type, key, position.top);
      }
    };
    const restore = () => {
      for (const host of hosts()) if (visible(host)) {
        const key = host.dataset.scrollKey!;
        const position = positions.get(key);
        const top = service.scrollTop(type, key);
        if (position?.top === top) restoreWorkspaceScroll(host, position);
        else host.scrollTop = top;
      }
      refreshEditorDirectoryScrollbars(root);
    };
    const current = () => !signal?.aborted && root.isConnected
      && mountedExplorer.get(root) === mount && (provider.isCurrent?.() ?? true);
    const bodySelector = '.workspace-column__body';
    const painted = new Map<string, { node: HTMLElement; markup: string }>();
    const invalidateBody = () => painted.delete(bodySelector);
    const paint = (updated: EditorExplorerDescription, captureScroll: boolean) => {
      if (captureScroll) capture();
      const next = renderEditorExplorerColumn(ctx,type,updated,service.snapshot(type),cacheFor);
      description = updated;
      for (const [selector, markup] of [[bodySelector, next.content], ['.workspace-column__header', next.header ?? '']] as const) {
        const current = root.querySelector<HTMLElement>(selector);
        if (!current) { painted.delete(selector); continue; }
        const previous = painted.get(selector);
        // Story field edits refresh this column too, but an unchanged projection is already mounted.
        if (previous?.node === current && previous.markup === markup) continue;
        painted.delete(selector);
        const template = current.cloneNode(false) as HTMLElement;
        template.innerHTML = markup;
        patchEditorDOM(current, template, provider.beforeRemove ?? (() => {}), true);
        painted.set(selector, { node: current, markup });
      }
      restore();
      mountPanes();
    };
    let frame: number | undefined;
    let timer: number | undefined;
    let request: AbortController | undefined;
    let state: 'ready' | 'loading' | 'failed' = pendingTitle || description.loadNotice?.status === 'loading' ? 'loading' : 'ready';
    let localSelection = 0;
    let loadFailure: string | undefined;
    const refresh = (captureScroll = true, reusePositions = false, local = false) => {
      if (!current() || state !== 'ready' && !local) return;
      if (local) localSelection++;
      let next = reusePositions ? description : provider.describe();
      // Keep the pending/error state and retry action even if the selected local
      // pane does not depend on the author read.
      if (local && state !== 'ready') next = { ...next, loadNotice: state === 'loading'
        ? { status:'loading', message:'正在读取目录…' }
        : { status:'failed', message:loadFailure ?? next.loadNotice?.message ?? '目录读取失败' } };
      paint(next, captureScroll);
    };
    const load = async (explicitRetry = false) => {
      if (!current()) return;
      request?.abort();
      const operation = request = new AbortController();
      const selection = localSelection;
      state = 'loading';
      loadFailure = undefined;
      invalidateBody();
      const status = root.querySelector('[data-editor-explorer-load-notice], .editor-explorer-empty');
      if (status) {
        status.setAttribute('role', 'status');
        status.textContent = '正在读取目录…';
      }
      const live = () => current() && request === operation && !operation.signal.aborted;
      try {
        const next = provider.load ? await provider.load(operation.signal, explicitRetry) : provider.describe();
        if (!live()) return;
        // A slow result may carry a description of the pane that was active
        // when it started. Reproject the current selection from the now loaded data.
        paint(selection === localSelection ? next : provider.describe(), false);
        state = 'ready';
      } catch (error) {
        if (!live()) return;
        state = 'failed';
        loadFailure = '目录读取失败：' + String(error);
        // The local selection can have replaced the old status element.
        // Keep its rows and project the failure onto the current pane.
        paint({ ...description, loadNotice:{status:'failed',message:loadFailure} }, false);
      }
    };
    const mount = { refresh, refreshSelection:()=>refresh(true,false,true), invalidateBody, capture, restore };
    mountedExplorer.set(root, mount);
    const unbind = service.bindColumn(root, type, {
      onLocalTreeChange: invalidateBody,
      onPlacementSelect: provider.selectPlacement,
      resolve: row => {
        const paneKey = row.closest<HTMLElement>('[data-editor-explorer-pane]')?.dataset.editorExplorerPane;
        const key = row.dataset.editorPlacementKey;
        const tree = paneKey && description.panes.find(pane => pane.key === paneKey)?.tree;
        return paneKey && key && tree ? cacheFor(paneKey).resolve(tree.positions).byKey.get(key) : undefined;
      },
      open: request => {
        const pane = !description.treeOnly && description.panes.find(pane => !pane.hidden && pane.tree?.semanticHits && pane.search
          && cacheFor(pane.key).resolve(pane.tree.positions).byKey.has(request.placementKey ?? ''));
        const channel = pane ? pane.search?.channel : undefined;
        const query = channel && service.query(type, channel).trim();
        const scoped = channel && query ? { ...request, search: { query, channel } } : request;
        const opened = (provider.canOpen?.(scoped) ?? true) && (provider.openResource?.(scoped) ?? false);
        if (opened && scoped.search) service.rememberQuery(type, scoped.search.channel);
        return opened;
      },
      onQuery: () => {
        provider.searchChanged?.();
        // A query changes visibility, not the underlying declarations. Explicit reveals must be re-resolved.
        const tree = description.panes[0]?.tree;
        const reuse = !!description.categories && !!tree && !tree.options.revealPlacementKey;
        if (reuse) {
          const state = service.snapshot(type);
          tree.options = {...tree.options, searchExpandedOverrides:{}, expandedOverrides:state.expandedOverrides,
            selectedPlacementKey:state.selectedPlacementKey ?? tree.options.selectedPlacementKey};
        }
        refresh(true, reuse, true);
      },
      onTreeChange: () => refresh(true,false,true),
    });
    const unbindScrollbars = bindEditorDirectoryScrollbars(root);
    const controls = new AbortController();
    const changeControl = (target: HTMLButtonElement | HTMLSelectElement, event: Event) => {
      const control = target.dataset.editorExplorerControl;
      if (!control) return;
      const paneKey = target.closest<HTMLElement>('[data-editor-explorer-pane]')?.dataset.editorExplorerPane;
      const pane = description.panes.find(candidate => candidate.key === paneKey);
      if (description.treeOnly && control !== 'view') return;
      if (control === 'category' && description.categories) {
        const value = target.value;
        if (!description.categories.options.some(o => o.value === value)) return;
        const previous = service.snapshot(type);
        const old = description.categories.value;
        event.stopImmediatePropagation();
        try {
          service.setFilter(type,'category',value);
          if (type === 'story') {
            service.setFilter(type,'kind',value === 'stories' || value === 'entries' ? value : '');
            provider.changeControl?.('view',value === 'senders' ? 'senders' : 'directory');
          }
          refresh(true,false,true);
        } catch (error) {
          if (type === 'story') provider.changeControl?.('view',old === 'senders' ? 'senders' : 'directory');
          service.restore(type,previous);
          target.value = old;
          invalidateBody();
          const message = document.createElement('p');
          message.setAttribute('role','alert');
          message.textContent = '切换失败：' + String(error);
          root.querySelector('.explorer-query')?.after(message);
          return;
        }
        return;
      }
      if (pane?.filters && control === 'filters') service.setFilterPanel(type, pane.key, target.getAttribute('aria-expanded') !== 'true');
      else if (pane?.filters && control === 'clear') service.clearFilters(type, pane.filters.facets.map(facet => facet.key),
        description.categories ? [] : pane.filters.clearQueryChannels ?? (pane.search ? [pane.search.channel] : []));
      else if (pane?.filters && control.startsWith('filter:')) {
        const facet = pane.filters.facets.find(item => `filter:${item.key}` === control);
        if (!facet?.options.some(option => option.value === target.value)) return;
        service.setFilter(type, facet.key, target.value);
      } else if (!provider.changeControl?.(control, target.value)) return;
      event.stopImmediatePropagation();
      if (control === 'view') {
        const menu = target.closest<HTMLElement>('[popover]');
        menu?.hidePopover?.();
        if (menu) root.querySelector<HTMLElement>('[popovertarget]')?.focus({ preventScroll: true });
      }
      refresh(true,false,true);
      if (control === 'filters' && target.getAttribute('aria-expanded') === 'true') {
        target.closest('[data-editor-explorer-pane]')?.querySelector<HTMLElement>('[data-editor-explorer-query]')?.focus({ preventScroll: true });
      }
    };
    root.addEventListener('click', event => {
      const retry = event.target instanceof Element ? event.target.closest('[data-editor-explorer-retry]') : null;
      if (retry && root.contains(retry) && current()) { void load(true); return; }
      const aggregate = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-editor-search-aggregate]') : null;
      if (aggregate && root.contains(aggregate) && current()) {
        const key = aggregate.dataset.editorSearchAggregate;
        if (key) {
          event.preventDefault();
          service.toggleSearchAggregation(type, key);
          refresh(true, true, true);
        }
        return;
      }
      const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('button[data-editor-explorer-control]') : null;
      if (button && root.contains(button)) changeControl(button, event);
    }, { signal: controls.signal });
    root.addEventListener('change', event => {
      if (!(event.target instanceof HTMLSelectElement)) return;
      if (event.target.hasAttribute('data-editor-search-view') && current()) {
        service.setFilter(type, 'storySearchView', event.target.value === 'all' ? 'all' : '');
        provider.searchChanged?.();
        refresh(true, true, true);
        return;
      }
      if (event.target.hasAttribute('data-editor-search-history') && current()) {
        const term = event.target.value;
        const pane = description.panes.find(pane => !pane.hidden && pane.tree?.semanticHits && pane.search);
        if (!term || !pane?.search || !service.snapshot(type).recentQueries?.[pane.search.channel]?.includes(term)) return;
        event.target.value = '';
        service.setQuery(type, pane.search.channel, term);
        service.clearReveal(type);
        service.clearSearchExpansions(type);
        provider.searchChanged?.();
        refresh(true, true, true);
        return;
      }
      changeControl(event.target, event);
    }, { signal: controls.signal });
    root.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || event.isComposing || !(event.target instanceof HTMLInputElement) || !current()) return;
      const channel = event.target.dataset.editorExplorerQuery;
      if (channel && description.panes.some(pane => !pane.hidden && pane.search?.channel === channel && pane.tree?.semanticHits)) {
        service.rememberQuery(type, channel);
        refresh(true, true);
      }
    }, { signal: controls.signal });
    let unbindActions: (() => void) | undefined;
    const dispose = () => {
      if (frame !== undefined) window.cancelAnimationFrame(frame);
      if (timer !== undefined) window.clearTimeout(timer);
      request?.abort();
      structures.clear();
      painted.clear();
      if (mountedExplorer.get(root) === mount) mountedExplorer.delete(root);
      for (const pane of mountedPanes.values()) pane.abort.abort();
      mountedPanes.clear();
      unbind();
      controls.abort();
      unbindScrollbars();
      unbindActions?.();
    };
    try {
      if (state === 'loading') frame = window.requestAnimationFrame(() => {
        timer = window.setTimeout(() => { void load(); }, 0);
      });
      unbindActions = provider.bindActions?.(root);
      restore();
      mountPanes();
    } catch (error) { dispose(); throw error; }
    return () => { capture(); dispose(); };
  } };
}
