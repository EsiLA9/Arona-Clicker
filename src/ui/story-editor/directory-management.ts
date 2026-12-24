import { projectEditorExplorerTree, renderEditorExplorerTree } from '../workspace/editor-directory';
import type { EditorExplorerNode } from '../workspace/editor-explorer-nodes';
import { storyBrowseIdentity } from './workspace-session';
import { storyDirectoryBrowseProviderKey, storyDirectoryResourceKey, storyDirectoryResourceRefId } from './directory-instance';
import { renderEditorReviewFields } from '../workspace/editor-review';
import { buildStoryDirectory, storyHierarchyNodeId } from '../../arona-clicker/content/story/story-directory';
import type { StoryDirectoryCatalog, StoryDirectoryDocument, StoryDirectoryNode } from '../../arona-clicker/contracts/story/story-directory-view';
import type { StoryAuthoringResult } from '../../arona-clicker/contracts/runtime/story-authoring';
import type { ContentCatalogQueryPort } from '../../arona-clicker/contracts/runtime/content-catalog';
import type { PackCatalogReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import { isStoryHierarchy, parseCharacterStoryDirectoryId, type StoryDirectoryDef, type StoryEntryDirectoryPlacement } from '../../data-services/contracts/story-directory';
import { storyEntryType, type StoryEntryDef } from '../../data-services/contracts/story-entry';
import type { EditorEntryIconType } from '../components/shared/editor-entity-icon';
import type { StoryDirectoryReference } from '../../data-services/authoring/story-directory-references';
import type { UIContext } from '../runtime/context';
import { storyEditingMod } from './identity';
import type { AuthorFileView } from '../workspace/author-file-versions';
import { renderAuthorSemanticReference } from '../workspace/author-semantic-reference';
import { buildEditorStoryDirectories } from './sidebar-tree';
import { renderStoryDirectoryDetails } from '../components/story/story-directory-details';
import { renderTabs } from '../components/shared/tabs';
import { directoryStatus, mergeDirectoryDesigns } from './directory-status';
import { preferStoryDirectoryDescription } from '../../data-services/registry/story-directory-validation';
import type { RegisteredStoryDirectory } from '../../data-services/contracts/story-directory';
import { saveDirectoryPreview, type DirectoryPreviewIntent, type StoryDirectoryManagementState } from './directory-management-state';

const directoryDesignFields = {
  title: 'title', description: 'description', cover: 'coverPicId', theme: 'themeDesignId',
  public: 'public', external: 'acceptExternalEntries',
} as const;
export type DirectoryDesignField = typeof directoryDesignFields[keyof typeof directoryDesignFields];

interface DirectoryManagementOptions {
  state: StoryDirectoryManagementState;
  stories: ReadonlyMap<string, StoryDirectoryDocument>;
  entries: ReadonlyMap<string, StoryEntryDef>;
  initIds: readonly string[];
  contentOwner: StoryDirectoryCatalog['storyDirectoryContentOwner'];
  sourceLabel?: string;
  sourceMod?: string;
  appliedCatalog: () => ContentCatalogQueryPort;
  directoryCreationFiles?: readonly string[];
  defaultEntityFiles?: boolean;
  canCreateWorkingDirectory: boolean;
  setupPacks: readonly string[];
  directoryOwner?: string;
  archiveOwner?: string;
  workingDirectories?: () => readonly StoryDirectoryDef[];
  writeField?: (id: string, field: DirectoryDesignField, value: string | boolean | undefined) => StoryAuthoringResult;
  save?: (packId: string, directory: StoryDirectoryDef | readonly StoryDirectoryDef[], remove?: boolean, creationPath?: string) => StoryAuthoringResult;
  references: (packId: string, node: StoryDirectoryNode) => readonly (StoryDirectoryReference & { source?: string; sourceLabel?: string })[];
  place: (initId: string, position: Omit<StoryEntryDirectoryPlacement, 'initId'> | undefined) => string | undefined;
}

export interface HistoricalStoryDirectory {
  readonly view: AuthorFileView;
  readonly definition?: StoryDirectoryDef;
  readonly modName: string;
  readonly definitionId: string;
}

export function createStoryDirectoryManagement(ctx: UIContext, liveOptions: DirectoryManagementOptions, historical?: HistoricalStoryDirectory) {
  const options = historical ? { ...liveOptions, canCreateWorkingDirectory:false, setupPacks:[],
    directoryOwner:undefined, archiveOwner:undefined, writeField:undefined, save:undefined,
    references:() => [], place:() => undefined,
  } : liveOptions;
  const e = ctx.escapeHtml;
  const registry = ctx.game.registry;
  const state = options.state;
  const navigation = state.navigation;
  const working = state.working;
  const targetStory = !historical && state.archiveTarget?.kind === 'story' ? options.stories.get(state.archiveTarget.id) : undefined;
  const targetEntry = !historical && state.archiveTarget?.kind === 'entry' ? options.entries.get(state.archiveTarget.id) : undefined;
  const targetModName = !historical && state.archiveTarget
    ? state.archiveTarget.modName ?? registry.storyDirectoryContentOwner(state.archiveTarget.id, state.archiveTarget.kind)
      ?? state.archiveTarget.id.split(':')[0]
    : undefined;
  const applicable = targetEntry?.availableInits;
  const initId = state.resource.initId;
  const packId = state.writeBinding?.packRecordId ?? '';
  const readPack = () => {
    if (historical || !packId) return undefined;
    try { return storyEditingMod(ctx.game, packId).record; }
    catch {
      const record = (ctx.game as typeof ctx.game & Partial<PackCatalogReadModel>).getPackRecord?.(packId);
      return record?.editingMode === 'editing' && record.manifest.modName === state.writeBinding?.modName ? record : undefined;
    }
  };
  let editing = readPack();
  const directoryDefinitions = () => {
    const modName = editing?.manifest.modName ?? historical?.modName;
    const definitions = new Map([...registry.storyDirectories].filter(([, row]) => row.modName !== modName));
    for (const definition of options.workingDirectories?.() ?? editing?.datapack.storyDirectories ?? []) {
      if (modName) definitions.set(definition.id, { definition, modName });
    }
    if (historical) {
      definitions.delete(historical.definitionId);
      if (historical.definition) definitions.set(historical.definitionId, { definition:historical.definition, modName:historical.modName });
    }
    return definitions;
  };
  const build = (includeHierarchyPath?: string) => {
    const modName = editing?.manifest.modName;
    const characters = new Map(registry.characters);
    for (const character of editing?.datapack.characters ?? []) if (!characters.has(character.id)) characters.set(character.id, character);
    const catalog: StoryDirectoryCatalog = { storyDirectories: directoryDefinitions(), stories: options.stories,
      storyEntries: options.entries, characters, storyDirectoryContentOwner: (id, kind) => id === state.archiveTarget?.id
        ? targetModName ?? modName : options.contentOwner(id, kind),
      storyDirectoryCharacterOwner: id => registry.storyDirectoryCharacterOwner(id)
        ?? (editing?.datapack.characters.some(row => row.id === id) ? modName : undefined) };
    return initId ? buildStoryDirectory(catalog, initId, { includeEmptyCharacters: true, includeHierarchyPath })
      : buildEditorStoryDirectories(catalog, options.initIds, historical ? '' : ctx.view.activeInit).trees.get('')!;
  };
  const hierarchyPrefix = storyHierarchyNodeId('');
  const capturedDefinition = historical?.definition;
  if (capturedDefinition) navigation.selectedDirectoryKey = capturedDefinition.hierarchyString
    ? storyHierarchyNodeId(capturedDefinition.hierarchyString) : capturedDefinition.id;
  const requestedDirectoryKey = navigation.selectedDirectoryKey;
  const reopenPath = (!historical || capturedDefinition) && requestedDirectoryKey.startsWith(hierarchyPrefix)
    ? requestedDirectoryKey.slice(hierarchyPrefix.length) : undefined;
  let tree = build(reopenPath);
  if (!navigation.selectedDirectoryKey && targetEntry) navigation.selectedDirectoryKey = tree.entryFolders.get(targetEntry.id)?.id ?? '';
  else if (!navigation.selectedDirectoryKey && targetStory) navigation.selectedDirectoryKey = [...tree.nodes.values()]
    .find(node => node.stories.some(story => story.id === targetStory.id))?.id ?? '';
  if (!state.resource.logicalDirectoryKey) state.resource.logicalDirectoryKey = navigation.selectedDirectoryKey;
  const tabScroll = navigation.tabScroll;
  const expanded = navigation.expandedPlacementKeys;
  const values = working.values;
  const canSetPath = () => Boolean(options.archiveOwner && state.archiveTarget && (targetStory || targetEntry) && (initId || targetStory)
    && (!targetModName || !state.archiveTarget.modName || state.archiveTarget.modName === targetModName)
    && (!applicable?.length || applicable.includes(initId)));
  const canPlace = (node?: StoryDirectoryNode) => Boolean(canSetPath() && node && (node.source === 'Path'
    || (initId && (node.modName === targetModName || targetEntry && node.definition?.acceptExternalEntries))));
  const button = (name: string, label: string, disabled = false) => `<button type="button" class="mini-action${name === 'confirm-remove' ? ' mini-action--danger' : ''}" data-directory-action="${name}"${disabled ? ' disabled' : ''}>${label}</button>`;
  const createButton = (name: string, label: string, owner?: string) =>
    `<button type="button" class="mini-action" data-directory-create="${name}"${owner ? ` data-directory-create-owner="${e(owner)}"` : ''}>${label}</button>`;
  const value = (key: string, fallback?: string | number) => values.get(key) ?? String(fallback ?? '');
  const field = (key: string, label: string, fallback?: string | number, type = 'text') =>
    `<label class="editor-author-property">${label}<input data-directory-field="${key}" type="${type}" value="${e(value(key, fallback))}"></label>`;
  const checked = (key: string, fallback?: boolean) => value(key, fallback ? 'true' : '') === 'true' ? ' checked' : '';
  const initTitle = initId ? registry.inits.get(initId)?.name || initId : '其他';
  const historicDefinition = () => historical && navigation.selectedDesignId !== '' ? historical.definition : undefined;
  const title = () => tree.nodes.get(navigation.selectedDirectoryKey)?.title ?? historicDefinition()?.title ?? initTitle;
  const path = (id?: string): string => {
    const parts = [];
    let node = id ? tree.nodes.get(id) : undefined;
    const visited = new Set<string>();
    while (node && !visited.has(node.id)) {
      visited.add(node.id);
      parts.unshift(node.title);
      node = tree.nodes.get(node.parentId ?? '');
    }
    return [initTitle, ...parts].join(' / ');
  };
  const owns = (node?: StoryDirectoryNode) => Boolean(editing && options.save && initId && node?.modName === editing.manifest.modName);
  const candidatesAt = (node: StoryDirectoryNode, definitions: ReadonlyMap<string, RegisteredStoryDirectory>) =>
    [...definitions.values()].filter(row => row.definition.initId === initId && row.definition.hierarchyString === node.hierarchyString);
  const candidates = (node: StoryDirectoryNode) => candidatesAt(node,
    historical ? directoryDefinitions()
      : mergeDirectoryDesigns(directoryDefinitions(), options.appliedCatalog().storyDirectories, editing?.manifest.modName ?? options.sourceMod),
  ).sort((a, b) => a.definition.id.localeCompare(b.definition.id));
  const primaryOf = (rows: readonly RegisteredStoryDirectory[]) => rows.reduce<RegisteredStoryDirectory | undefined>(
    (winner, row) => preferStoryDirectoryDescription(row.definition, winner?.definition) ? row : winner, undefined);
  const candidate = (node: StoryDirectoryNode) => navigation.selectedDesignId === ''
    ? undefined : navigation.selectedDesignId ? candidates(node).find(row => row.definition.id === navigation.selectedDesignId)
      : node.hierarchyPrimary?.definition.primary === 'path' ? undefined : node.hierarchyPrimary;
  const selectedDefinition = (node?: StoryDirectoryNode) => node?.source === 'Path'
    ? candidate(node)?.definition ?? (historical && navigation.selectedDesignId === undefined ? historicDefinition() : undefined)
    : node?.definition ?? historicDefinition();
  const ownsDesign = (node?: StoryDirectoryNode) => node?.source === 'Path'
    ? Boolean(editing && options.save && initId && candidate(node)?.modName === editing.manifest.modName) : owns(node);
  const canEditDesign = (node?: StoryDirectoryNode) => Boolean(editing && options.save && initId
    && (working.create || ownsDesign(node) && working.editingDesign));
  const themes = () => new Map([...registry.themeDesigns, ...(editing?.datapack.themeDesigns ?? []).map(row => [row.id, row] as const)]);
  const movable = (node?: StoryDirectoryNode): node is StoryDirectoryNode & { definition: StoryDirectoryDef } =>
    Boolean(owns(node) && node?.source === 'Manual' && node.definition);
  const cancelPreview = () => {
    saveDirectoryPreview(state);
    working.status = '';
    working.sorting = undefined;
    working.moving = false;
    working.removing = false;
    working.moveParent = undefined;
  };
  const children = () => tree.nodes.get(navigation.selectedDirectoryKey)?.children
    ?? (historical && navigation.selectedDirectoryKey ? [] : tree.roots);
  const editableChildren = () => children().filter(movable);
  // Compare only the facts the user is confirming. Commands below read the
  // latest actual declarations, so titles/descriptions and unrelated files stay intact.
  const nodeTerms = (node?: StoryDirectoryNode) => node
    ? [node.id, node.initId, node.modName, node.source, node.parentId, node.hierarchyString] : null;
  const previewTerms = (intent: DirectoryPreviewIntent) => {
    const node = tree.nodes.get(navigation.selectedDirectoryKey);
    if (intent.kind === 'archive') {
      if (!options.archiveOwner || !canSetPath()) return;
      const placement = targetEntry?.directoryPlacements?.find(row => row.initId === initId);
      return JSON.stringify([options.archiveOwner, state.archiveTarget?.id, targetModName, initId,
        targetStory ? [targetStory.initId, targetStory.directoryId, targetStory.hierarchyString]
          : [placement?.directoryId, placement?.hierarchyString, placement?.order],
        intent.mode === 'place' ? [canPlace(node), nodeTerms(node)] : null]);
    }
    if (!options.directoryOwner) return;
    if (intent.kind === 'sort') {
      return JSON.stringify([options.directoryOwner, initId, nodeTerms(node),
        editableChildren().map(child => [child.id, child.order])]);
    }
    if (intent.kind === 'move') {
      return JSON.stringify([options.directoryOwner, nodeTerms(node),
        intent.parent ? nodeTerms(tree.nodes.get(intent.parent)) : null]);
    }
    return JSON.stringify([options.directoryOwner, nodeTerms(node), selectedDefinition(node)?.id, node
      ? options.references(packId, node).map(reference => JSON.stringify([reference.source, reference.kind, reference.id])).sort() : []]);
  };
  const stalePreview = () => Boolean(working.preview && working.preview.terms !== previewTerms(working.preview));
  const recordPreview = (intent: DirectoryPreviewIntent) => {
    const terms = previewTerms(intent);
    if (terms !== undefined) saveDirectoryPreview(state, { ...intent, terms });
  };
  const previewChanges = (kind: 'move' | 'remove' | 'sort') => {
    if (stalePreview()) return false;
    if (kind === 'move') recordPreview({ kind, parent: working.moveParent });
    else if (kind === 'remove') recordPreview({ kind, design: navigation.selectedDesignId });
    else if (working.sorting) recordPreview({ kind, order: [...working.sorting] });
    return true;
  };
  const pendingOrder = () => {
    const current = editableChildren();
    if (!working.sorting || working.sorting.length !== current.length
      || new Set(working.sorting).size !== current.length || current.some(child => !working.sorting!.includes(child.id))
      || current.every((child, index) => child.id === working.sorting![index])) return [];
    const slots = current.map(child => child.order ?? Number.MAX_SAFE_INTEGER);
    for (let index = slots.length - 2; index >= 0; index--) {
      const next = slots[index + 1];
      if (slots[index] >= next) slots[index] = next - Math.max(1, Math.abs(next) * Number.EPSILON);
    }
    const finite = slots.every(Number.isFinite);
    return working.sorting.map((id, index) => ({ ...tree.nodes.get(id)!.definition!, order: finite ? slots[index] : index * 100 }));
  };
  const parentChoices = (node: StoryDirectoryNode) => {
    const excluded = new Set<string>();
    const exclude = (item: StoryDirectoryNode) => { excluded.add(item.id); item.children.forEach(exclude); };
    exclude(node);
    return new Set([...tree.nodes.values()].filter(item => item.source !== 'Path' && owns(item) && !excluded.has(item.id)).map(item => item.id));
  };
  const contentsPositions = (): EditorExplorerNode[] => {
    const current = tree.nodes.get(navigation.selectedDirectoryKey);
    const positions: EditorExplorerNode[] = [];
    const sourceKey = state.resource.sourceKey;
    const packCatalog = ctx.game as typeof ctx.game & Partial<PackCatalogReadModel>;
    const leaf = (kind: 'story' | 'entry', id: string, label: string, parentKey?: string, entryType?: EditorEntryIconType) => {
      const target = { kind, id };
      const owner = options.contentOwner(id, kind) ?? id.split(':')[0];
      const resourceKey = storyBrowseIdentity(target, sourceKey, !sourceKey ? packCatalog.getRunningStoryPackId?.(owner) : undefined).resourceKey;
      positions.push({ placementKey: JSON.stringify([parentKey, kind, id]), parentKey, sourceKey,
        label, searchableText: [label, id], resource: { providerKey: 'story', kind, id, resourceKey },
        presentation: { entryType, auxiliaryLabel: kind === 'story' ? '正文' : '入口' } });
    };
    const leaves = (folder?: StoryDirectoryNode, parentKey?: string) => {
      for (const story of folder?.stories ?? []) leaf('story', story.id, story.name, parentKey);
      for (const { id } of folder?.entries ?? []) {
        const entry = options.entries.get(id);
        leaf('entry', id, entry?.openingTitle || options.stories.get(entry?.storyId ?? '')?.name || id, parentKey, storyEntryType(entry));
      }
    };
    const branch = (child: StoryDirectoryNode, parentKey?: string) => {
      const userResource = { initId, logicalDirectoryKey: child.id, sourceKey };
      const ref = storyDirectoryResourceRefId(userResource);
      const resource = { ...ref, providerKey: storyDirectoryBrowseProviderKey,
        resourceKey: storyDirectoryResourceKey(userResource), ownerModName: child.modName };
      const sorting = working.sorting;
      const index = !parentKey ? sorting?.indexOf(child.id) ?? -1 : -1;
      const actions = sorting && index >= 0 ? [
        { id: 'up', label: '上移', disabledReason: index === 0 ? '已在第一项' : undefined,
          run: (root: HTMLElement) => action('up:' + child.id, root) },
        { id: 'down', label: '下移', disabledReason: index === sorting.length - 1 ? '已在最后一项' : undefined,
          run: (root: HTMLElement) => action('down:' + child.id, root) },
      ] : undefined;
      positions.push({ placementKey: child.id, parentKey, folder: {}, sourceKey, resource,
        label: child.title, searchableText: [child.title, child.id], actions, resourceActionLabel: '管理目录 · ' + child.title,
        selectDisabledReason: sorting ? '正在调整同级顺序' : undefined,
        openDisabledReason: sorting ? '正在调整同级顺序' : undefined,
        presentation: { auxiliaryLabel: (child.children.length + child.stories.length + child.entries.length) + ' 项' } });
      if (!sorting) {
        child.children.forEach(item => branch(item, child.id));
        leaves(child, child.id);
      }
    };
    const order = new Map(pendingOrder().map(row => [row.id, row.order]));
    const directories = children();
    const ordered = order.size ? [...directories].sort((a, b) => (order.get(a.id) ?? a.order ?? Number.MAX_SAFE_INTEGER)
      - (order.get(b.id) ?? b.order ?? Number.MAX_SAFE_INTEGER) || a.id.localeCompare(b.id)) : directories;
    ordered.forEach(child => branch(child));
    leaves(current);
    return positions;
  };
  const renderContent = () => {
    const toolbar = working.sorting && !stalePreview()
      ? button('save-order', '保存顺序', pendingOrder().length === 0) + button('cancel-order', '取消')
      : !targetStory && !targetEntry && !working.create && !working.moving && !working.removing && editableChildren().length > 1 ? button('sort', '调整同级顺序') : '';
    const projection = projectEditorExplorerTree(contentsPositions(), { query: '', defaultExpanded: row => expanded.has(row.placementKey) });
    return `${toolbar ? `<div class="editor-author-actions story-editor-actions--tools" data-editor-key="directory-order-tools">${toolbar}</div>` : ''}
      ${historical ? '<p class="editor-author-hint">只有选中目录的声明切换了版本；周围目录与内容仍用于浏览当前工程。</p>' : ''}
      <div data-directory-explorer="contents" data-editor-key="directory-contents">${renderEditorExplorerTree(ctx, projection, '此目录暂无内容。')}</div>`;
  };

  const movePositions = (node: StoryDirectoryNode): EditorExplorerNode[] => {
    const allowed = parentChoices(node);
    const positions: EditorExplorerNode[] = [];
    const collect = (items: readonly StoryDirectoryNode[], parentKey?: string) => {
      for (const item of items) {
        positions.push({ placementKey: item.id, parentKey, folder: {}, label: item.title, searchableText: [path(item.id), item.id],
          selectDisabledReason: allowed.has(item.id) ? undefined : '此目录不能作为上级',
          select: root => action('parent:' + item.id, root) });
        collect(item.children, item.id);
      }
    };
    positions.push({ placementKey: '', label: 'Init 根目录', searchableText: ['Init 根目录', initTitle],
      select: root => action('parent:', root) });
    collect(tree.roots);
    return positions;
  };
  const renderMove = (node: StoryDirectoryNode) => {
    const allowed = parentChoices(node);
    const projection = projectEditorExplorerTree(movePositions(node), { query: working.moveQuery,
      domainVisible: row => row.placementKey === '' || allowed.has(row.placementKey), defaultExpanded: () => true, selectedPlacementKey: working.moveParent });
    const choices = renderEditorExplorerTree(ctx, projection, '没有可选的上级目录。');
    const currentParent = node.definition?.parentId ?? '';
    return `<div class="story-editor-authoring">
      <label class="editor-author-property">搜索上级目录<input type="search" data-directory-field="move-query" value="${e(working.moveQuery)}"></label>
      <p class="editor-author-hint">原位置：${e(path(node.id))}</p>
      ${working.moveParent === undefined ? '' : `<p class="editor-author-hint">新位置：${e(path(working.moveParent) + ' / ' + node.title)}</p>`}
      <div data-directory-explorer="move" data-editor-key="directory-move-tree">${choices}</div>
      <div class="editor-author-actions story-editor-actions--tools">${button('confirm-move', '确认移动', working.moveParent === undefined || working.moveParent === currentParent)}${button('cancel-move', '取消')}</div>
    </div>`;
  };

  const renderRemove = (node: StoryDirectoryNode) => {
    const refs = options.references(packId, node);
    return `<div class="story-editor-authoring">
      <p>${refs.length ? options.defaultEntityFiles ? '移除目录后可按以下位置处理引用。' : '请先整理以下引用，再移除目录。' : node.source === 'Path' ? `删除「${e(candidate(node)?.definition.title || candidate(node)?.definition.id || '目录资料')}」？此路径下的故事和阅读记录会保留。` : node.source === 'AutoCreated' ? '确认恢复此角色目录的默认资料？' : '确认移除此目录？'}</p>
      ${refs.map(ref => `<button type="button" class="story-editor-list-item" data-directory-reference-kind="${ref.kind}" data-directory-reference-id="${e(ref.id)}"
        data-directory-reference-init="${e(initId)}"${ref.source ? ` data-directory-reference-source="${e(ref.source)}"` : ''}><strong>${e(ref.title)}</strong><small>${e(ref.sourceLabel || (ref.kind === 'directory' ? '子目录' : ref.kind === 'story' ? '正文' : '入口'))} · ${e(ref.id)}</small></button>`).join('')}
      <div class="editor-author-actions story-editor-actions--tools">${button('confirm-remove', node.source === 'Path' ? '确认删除' : node.source === 'AutoCreated' ? '确认恢复' : '确认移除', !options.defaultEntityFiles && Boolean(refs.length))}${button('cancel-remove', '取消')}</div>
    </div>`;
  };

  const renderPreview = () => {
    const node = tree.nodes.get(navigation.selectedDirectoryKey);
    const editable = canEditDesign(node);
    const definition = working.create ? undefined : selectedDefinition(node);
    const publicDirectory = editable ? value('public', definition?.public ? 'true' : '') === 'true' : definition?.public;
    const description = !navigation.selectedDirectoryKey && !working.create ? registry.inits.get(initId)?.description : definition?.description;
    const characterId = node?.source === 'AutoCreated' && parseCharacterStoryDirectoryId(node.id)?.characterId;
    const defaultTitle = characterId ? registry.characters.get(characterId)?.displayName || title()
      : working.create === 'path' ? value('new-hierarchy').split('/').at(-1) || '新建目录'
      : working.create === 'legacy' ? '新建目录' : node?.source === 'Path' ? node.hierarchyString.split('/').at(-1)! : title();
    const themeId = editable ? value('theme', definition?.themeDesignId) : definition?.themeDesignId;
    if (historical && !definition && !(node?.source === 'Path' && navigation.selectedDesignId === '')) {
      return '<p role="status">此版本没有可显示的目录声明。</p>';
    }
    if (node?.source === 'Path' && !definition && !working.create) {
      return '<p class="editor-author-hint">默认使用路径末级作为目录名称。</p>';
    }
    return `<small class="editor-author-hint">玩家资料预览${designDirty() ? ' · 未保存' : ''}</small>
      ${renderStoryDirectoryDetails(ctx, {
        title: (editable ? value('title', definition?.title).trim() : definition?.title) || defaultTitle,
        description: editable ? value('description', description) : description,
        coverPicId: editable ? value('cover', definition?.coverPicId) : definition?.coverPicId,
        theme: themeId ? themes().get(themeId) ?? options.appliedCatalog().themeDesigns.get(themeId) : undefined,
      })}
      ${definition || editable ? `<small class="editor-author-hint">${publicDirectory ? '提前公开目录资料' : '目录可见后展示资料'}</small>` : ''}
      ${historical && definition ? renderEditorReviewFields(ctx, '历史资料来源', [
        { label: '目录 ID', content: '<code>' + e(definition.id) + '</code>' },
        ...(definition.parentId ? [{ label: '上级目录', content: renderAuthorSemanticReference(ctx, historical.view, ['storyDirectories'], definition.parentId) }] : []),
        ...(definition.characterId ? [{ label: '角色', content: renderAuthorSemanticReference(ctx, historical.view, ['characters'], definition.characterId) }] : []),
        ...(definition.coverPicId ? [{ label: '封面', content: renderAuthorSemanticReference(ctx, historical.view, ['pics'], definition.coverPicId) }] : []),
        ...(definition.themeDesignId ? [{ label: '主题', content: renderAuthorSemanticReference(ctx, historical.view, ['themeDesigns'], definition.themeDesignId) }] : []),
      ]) : ''}`;
  };

  const designFields = ['id', 'title', 'description', 'cover', 'theme', 'public', 'external', 'new-hierarchy', 'definition-file'];
  const designDirty = () => Boolean(working.create || designFields.some(key => values.has(key)));
  const clearDesign = () => designFields.forEach(key => values.delete(key));
  const renderDesign = () => {
    const node = tree.nodes.get(navigation.selectedDirectoryKey);
    const pathNode = node?.source === 'Path';
    const pathForm = working.create === 'path' || working.create === 'design' || !working.create && pathNode;
    const definition = working.create ? undefined : pathNode ? candidate(node)?.definition : node?.definition;
    const autoSave = options.writeField && definition && !designDirty();
    if (options.writeField && working.create) {
      return `<div class="story-editor-authoring">
        ${working.create === 'path' ? field('new-hierarchy', '层级路径', pathNode ? node.hierarchyString + '/' : '') : ''}
        ${field('id', pathForm ? '资料短名' : '目录短名')}
        ${options.defaultEntityFiles ? '' : `<label class="editor-author-property">源文件<select data-directory-field="definition-file">
          ${options.directoryCreationFiles?.map(path => `<option value="${e(path)}"${value('definition-file') === path ? ' selected' : ''}>${e(path)}</option>`).join('') ?? ''}
        </select></label>`}
        <div class="editor-author-actions story-editor-actions--tools">${button('save', '创建并编辑')}${button('cancel', '取消')}</div>
      </div>`;
    }
    const covers = new Map(registry.pics);
    for (const picture of editing?.datapack.pics ?? []) covers.set(picture.id, picture);
    return `<div class="story-editor-authoring">
      <div class="story-hierarchy-preview" data-directory-preview data-editor-key="directory-preview">${renderPreview()}</div>
      ${canEditDesign(node) ? `${working.create === 'path' ? field('new-hierarchy', '层级路径', pathNode ? node.hierarchyString + '/' : '') : ''}
        ${working.create ? field('id', pathForm ? '资料短名' : '目录短名') : ''}
        ${field('title', '标题', definition?.title ?? (working.create ? undefined : node?.source === 'Manual' ? node.title : undefined))}
        <label class="editor-author-property">公开简介<textarea data-directory-field="description">${e(value('description', definition?.description))}</textarea></label>
        <label class="editor-author-property">封面<select data-directory-field="cover"><option value="">无</option>${[...covers.values()].map(pic => `<option value="${e(pic.id)}"${pic.id === value('cover', definition?.coverPicId) ? ' selected' : ''}>${e(pic.label ?? pic.id)}</option>`).join('')}</select></label>
        <label class="editor-author-property">目录主题<select data-directory-field="theme"><option value=""${value('theme', definition?.themeDesignId) ? '' : ' selected'}>默认主题</option>${[...themes().values()].map(theme => `<option value="${e(theme.id)}"${theme.id === value('theme', definition?.themeDesignId) ? ' selected' : ''}>${e(theme.name)}</option>`).join('')}</select></label>
        ${working.create === 'legacy' || !working.create && node?.source === 'Manual' ? `<p class="editor-author-hint">上级目录：${e(path(working.create ? node?.id : node?.parentId))}</p>` : ''}
        <label><input type="checkbox" data-directory-field="public"${checked('public', definition?.public)}> 提前公开目录资料</label>
        ${pathForm ? '' : `<label><input type="checkbox" data-directory-field="external"${checked('external', definition?.acceptExternalEntries)}> 允许其他 Mod 明确收录自有入口</label>`}
        <div class="editor-author-actions story-editor-actions--tools">${autoSave
          ? button('finish-design', '完成编辑')
          : button('save', pathForm ? '保存目录资料' : '保存目录', Boolean(working.sorting))
            + (working.create ? button('cancel', '取消') : button('reset-design', '取消编辑'))}</div>` : ''}
    </div>`;
  };

  const renderDetails = () => {
    const node = tree.nodes.get(navigation.selectedDirectoryKey);
    if (stalePreview()) return `<p role="status">预览的目标、位置或受影响目录已变化。请取消后重新核对。</p>${button('cancel-stale-preview', '取消旧预览')}`;
    const preview = working.preview;
    if (preview?.kind === 'archive') {
      const existing = targetEntry?.directoryPlacements?.find(row => row.initId === initId);
      const original = targetStory?.hierarchyString ?? existing?.hierarchyString ?? targetStory?.directoryId ?? existing?.directoryId;
      const destination = preview.mode === 'clear' ? '自动归档' : preview.hierarchyString ?? path(preview.directoryId);
      return `<div class="story-editor-authoring">
        <p>原位置：${e(original ?? '自动归档')}</p><p>新位置：${e(destination)}${preview.order === undefined ? '' : ` · 顺序 ${preview.order}`}</p>
        ${button('confirm-archive', '确认归档')}${button('cancel-archive', '取消')}</div>`;
    }
    if (node && working.moving) return renderMove(node);
    if (node && working.removing) return renderRemove(node);
    const pathNode = node?.source === 'Path';
    const placement = targetEntry?.directoryPlacements?.find(row => row.initId === initId);
    const targetPath = targetStory?.hierarchyString ?? placement?.hierarchyString;
    const writable = editing && options.save && initId && !working.sorting && !working.moving && !working.removing;
    const selected = pathNode ? candidate(node) : undefined;
    const choices = pathNode ? candidates(node) : [];
    const details = node && directoryStatus(node, choices.length);
    const applied = pathNode && !historical ? primaryOf(candidatesAt(node, options.appliedCatalog().storyDirectories)) : undefined;
    const next = primaryOf(choices);
    const appliedLabel = (row?: RegisteredStoryDirectory) => row && row.definition.primary !== 'path'
      ? `${row.definition.title || row.definition.id} · ${row.modName}` : '路径默认显示';
    const ownsCurrent = ownsDesign(node);
    const busy = designDirty();
    const definition = selectedDefinition(node);
    const creationActions = options.canCreateWorkingDirectory && initId && !busy && !working.sorting && !working.removing && !working.moving
      ? (pathNode ? createButton('new-design', '创建手动资料') : '')
        + (!navigation.selectedDirectoryKey || !pathNode && node?.modName ? createButton('new', '新建子目录', node?.modName) : '')
        + (!navigation.selectedDirectoryKey || pathNode ? createButton('new-path', '新建路径目录') : '')
        + (node?.source === 'AutoCreated' && node.modName && !definition && !working.editingDesign
          ? createButton('edit-design', '创建手动资料', node.modName) : '') : '';
    const actions = button('view-design', '查看') + creationActions + (writable
      ? (ownsCurrent && definition ? button('edit-design', '编辑', busy || working.editingDesign)
          + button('remove', node?.source === 'AutoCreated' ? '恢复默认资料' : '删除', busy) : '')
        + (movable(node) ? button('move', '移动目录', busy) : '') : '');
    return `<div class="story-editor-authoring story-hierarchy-inspector">
      <p class="story-hierarchy-path" title="层级位置">${e(pathNode ? `${initTitle} / ${node.hierarchyString.split('/').join(' / ')}` : path(navigation.selectedDirectoryKey))}</p>
      ${node?.modName && !pathNode ? `<p class="editor-author-hint">所属 Mod ${e(node.modName)}</p>` : ''}
      ${options.sourceLabel ? `<p class="editor-author-hint">${e(options.sourceLabel)}</p>` : ''}
      ${options.setupPacks.map(id => `<button type="button" class="mini-action" data-directory-setup-pack="${e(id)}">建立工作副本 · ${e(id)}</button>`).join('')}
      ${details ? renderEditorReviewFields(ctx, '层级状态', [
        { label: '构建来源', content: e(details.origin) },
        { label: '手动资料', content: details.designs ? `${details.designs} 份` : '无' },
        { label: '直接归属', content: `${details.stories} 条 Story · ${details.entries} 条 Entry` },
      ]) : ''}
      ${pathNode ? `${historical ? renderEditorReviewFields(ctx, '历史资料', [
        { label: '此版本', content: e(appliedLabel(next)) },
      ]) : renderEditorReviewFields(ctx, '资料生效状态', [
        { label: '当前生效', content: e(appliedLabel(applied)) },
        ...(JSON.stringify(next?.definition) !== JSON.stringify(applied?.definition)
          ? [{ label: '应用后', content: e(next?.definition.id === applied?.definition.id && appliedLabel(next) === appliedLabel(applied)
            ? '资料有更新' : appliedLabel(next)) }] : []),
      ])}
        <p class="editor-author-hint">选择已有资料后可预览。</p>
        <ul class="story-editor-tree" aria-label="选择已有手动资料">
          <li><button type="button" class="story-editor-tree-row" data-directory-action="candidate:" aria-pressed="${!working.create && !selected}">路径默认显示</button></li>
          ${choices.map(row => `<li><button type="button" class="story-editor-tree-row"
            data-directory-action="candidate:${e(row.definition.id)}" aria-pressed="${!working.create && selected?.definition.id === row.definition.id}" title="${e(row.definition.id)}">
            <span class="story-editor-tree-name">${e(row.definition.title || row.definition.id)}</span><small>${e(row.modName)}</small></button></li>`).join('')}
        </ul>
      ` : ''}
      <div class="editor-author-actions story-editor-actions--tools" role="group" aria-label="资料操作">${actions}</div>
      ${pathNode ? `
        ${writable && choices.some(row => row.modName === editing?.manifest.modName) ? `<div class="editor-author-actions story-editor-actions--tools" role="group" aria-label="显示设置">
          ${ownsDesign(node) ? button('primary-design', '设为主资料', Boolean(working.create) || working.editingDesign || selected?.definition.primary === 'design') : ''}
          ${button('primary-path', '恢复默认显示', Boolean(working.create) || working.editingDesign || node.hierarchyPrimary?.definition.primary === 'path' && node.hierarchyPrimary.modName === editing?.manifest.modName)}
        </div>` : ''}` : ''}
      ${canSetPath() && !working.create ? `<div class="editor-author-actions story-editor-actions--tools">
        ${field('placement-hierarchy', '层级路径（用 / 分隔）', targetPath ?? (pathNode ? node.hierarchyString : ''))}
        ${targetEntry ? field('placement-order', '入口顺序', placement?.order, 'number') : ''}
        ${button('place-path', '按路径归档')}${canPlace(node) ? button('place', '将当前内容放在这里') : ''}</div>` : ''}
      ${canSetPath() && (targetStory?.directoryId || targetPath || placement) ? button('clear', '恢复自动归档') : ''}
    </div>`;
  };
  const input = (control: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) => {
    if (historical) return;
    const key = control.dataset.directoryField;
    if (key === 'move-query') { working.moveQuery = control.value; return 'region'; }
    if (options.writeField && !designDirty() && key && Object.prototype.hasOwnProperty.call(directoryDesignFields, key)) {
      const node = tree.nodes.get(navigation.selectedDirectoryKey);
      const definition = node?.source === 'Path' ? candidate(node)?.definition : node?.definition;
      if (definition && canEditDesign(node)) {
        const field = directoryDesignFields[key as keyof typeof directoryDesignFields];
        const raw = control instanceof HTMLInputElement && control.type === 'checkbox' ? control.checked
          : (key === 'cover' || key === 'theme') && !control.value ? undefined : control.value;
        const result = options.writeField(definition.id, field, raw);
        working.status = result.message;
        if (result.ok) tree = build();
        return 'preview';
      }
    }
    if (key) values.set(key,
      control instanceof HTMLInputElement && control.type === 'checkbox' ? String(control.checked) : control.value);
    if (key && designFields.includes(key)) return 'preview';
  };
  const commit = (updates: StoryDirectoryDef | readonly StoryDirectoryDef[], remove = false, creationPath?: string) => {
    const result = options.save!(packId, updates, remove, creationPath);
    working.status = result.message;
    if (!result.ok) return false;
    editing = readPack();
    tree = build();
    return true;
  };
  const action = (name: string, root: HTMLElement): boolean => {
    const node = tree.nodes.get(navigation.selectedDirectoryKey);
    const switchTab = (next: typeof navigation.tab) => {
      if (next === navigation.tab) return;
      tabScroll[navigation.tab] = root.querySelector<HTMLElement>('.story-editor-center .workspace-column__body')?.scrollTop ?? 0;
      navigation.tab = next;
      navigation.pendingScrollTop = tabScroll[navigation.tab];
    };
    if (name === 'tab:design' || name === 'tab:contents') {
      switchTab(name === 'tab:design' ? 'design' : 'contents');
      return false;
    }
    if (name === 'view-design') { switchTab('design'); return false; }
    if (name.startsWith('candidate:') && node?.source === 'Path') {
      if (working.moving || working.removing || working.sorting) return false;
      if (designDirty()) { working.status = '请先保存或放弃当前目录设计。'; return false; }
      const id = name.slice('candidate:'.length);
      if (id && !candidates(node).some(row => row.definition.id === id)) return false;
      navigation.selectedDesignId = id;
      working.editingDesign = false;
      working.status = '';
      switchTab('design');
      return false;
    }
    if (!editing || historical) return false;
    const read = (key: string, fallback?: string | number) => (values.get(key) ?? String(fallback ?? '')).trim() || undefined;
    const selected = (key: string, fallback?: boolean) => values.has(key) ? values.get(key) === 'true' : fallback;
    if (name === 'finish-design') { working.editingDesign = false; return false; }
    if (name === 'reset-design') { clearDesign(); working.editingDesign = false; working.status = ''; return false; }
    if (name === 'edit-design' && ownsDesign(node) && !working.create && !working.sorting && !working.removing) {
      working.editingDesign = true;
      working.status = '';
      switchTab('design');
      return false;
    }
    if (name === 'new-design' && node?.source === 'Path' && options.save && initId && !working.sorting && !working.moving && !working.removing) {
      if (designDirty()) { working.status = '请先保存或放弃当前目录设计。'; return false; }
      working.create = 'design';
      working.editingDesign = false;
      switchTab('design');
      return false;
    }
    if (name === 'new' || name === 'new-path' || name === 'cancel') {
      if (name !== 'cancel' && (!options.save || !initId || working.sorting || navigation.selectedDirectoryKey &&
        (name === 'new' ? node?.source === 'Path' || !owns(node) : node?.source !== 'Path'))) return false;
      if (name !== 'cancel' && designDirty()) { working.status = '请先保存或放弃当前目录设计。'; return false; }
      working.create = name === 'new' ? 'legacy' : name === 'new-path' ? 'path' : undefined;
      working.editingDesign = false;
      clearDesign(); working.status = '';
      if (working.create) switchTab('design');
      return false;
    }
    if (name === 'cancel-stale-preview' || name === 'cancel-archive') { cancelPreview(); return false; }
    if (stalePreview()) return false;
    if (name === 'confirm-archive') {
      const preview = working.preview;
      if (preview?.kind !== 'archive' || !canSetPath() || preview.mode === 'place' && !canPlace(node)
        || preview.directoryId && node?.id !== preview.directoryId) return false;
      const { directoryId, hierarchyString, order } = preview;
      working.status = options.place(initId, preview.mode === 'clear' ? undefined : { directoryId, hierarchyString, order }) ?? '';
      if (working.status) return false;
      cancelPreview();
      values.delete('placement-order');
      values.delete('placement-hierarchy');
      return true;
    }
    if ((name === 'place' || name === 'place-path' || name === 'clear') && options.archiveOwner) {
      if (!canSetPath() || name === 'place' && !canPlace(node)) return false;
      const order = read('placement-order', targetEntry?.directoryPlacements?.find(row => row.initId === initId)?.order);
      const hierarchyString = name === 'place-path'
        ? read('placement-hierarchy', targetStory?.hierarchyString ?? targetEntry?.directoryPlacements?.find(row => row.initId === initId)?.hierarchyString ?? (node?.source === 'Path' ? node.hierarchyString : undefined))
        : node?.source === 'Path' ? node.hierarchyString : undefined;
      if (name === 'place-path' && !isStoryHierarchy(hierarchyString)) { working.status = '请填写有效的层级路径，各级用 / 分隔。'; return false; }
      const position = name === 'clear' ? undefined : {
        ...(hierarchyString ? { hierarchyString } : { directoryId: node?.id }),
        ...(order === undefined ? {} : { order: Number(order) }),
      };
      if (position?.order !== undefined && !Number.isFinite(position.order)) { working.status = '请填写有效的顺序。'; return false; }
      recordPreview({ kind: 'archive', mode: name, ...position });
      working.status = '';
      return false;
    }
    if (!options.save || !initId) return false;
    if ((name === 'primary-design' || name === 'primary-path') && node?.source === 'Path' && !working.sorting && !working.moving && !working.removing) {
      if (designDirty()) { working.status = '请先保存或放弃当前目录设计。'; return false; }
      const own = candidates(node).filter(row => row.modName === editing?.manifest.modName);
      const selected = candidate(node);
      const preferred = selected?.modName === editing.manifest.modName ? selected
        : name === 'primary-path' ? own[0] : undefined;
      if (!preferred) return false;
      const primary = name === 'primary-path' ? 'path' : 'design';
      const changes: StoryDirectoryDef[] = [{ ...preferred.definition, primary }];
      for (const row of own) {
        if (row.definition.id === preferred.definition.id || !row.definition.primary) continue;
        const { primary: previous, ...definition } = row.definition;
        changes.push(definition);
      }
      if (commit(changes)) {
        navigation.selectedDesignId = primary === 'path' ? '' : preferred.definition.id;
        switchTab('design');
      }
      return false;
    }
    if (name === 'sort' && !targetStory && !targetEntry && !working.create && !working.moving && !working.removing) {
      working.sorting = editableChildren().map(child => child.id);
      previewChanges('sort');
      working.status = '仅调整当前编辑态 Mod 的手动子目录。';
      return false;
    }
    if (working.sorting) {
      if (name === 'cancel-order') cancelPreview();
      else if (name === 'save-order') {
        const updates = pendingOrder();
        if (updates.length && commit(updates)) { working.sorting = undefined; saveDirectoryPreview(state); }
      } else if (name.startsWith('up:') || name.startsWith('down:')) {
        const index = working.sorting.indexOf(name.slice(name.indexOf(':') + 1));
        const next = index + (name.startsWith('up:') ? -1 : 1);
        if (index >= 0 && next >= 0 && next < working.sorting.length) {
          [working.sorting[index], working.sorting[next]] = [working.sorting[next], working.sorting[index]];
          previewChanges('sort');
        }
      }
      return false;
    }
    if (name === 'move' && movable(node) && !designDirty()) {
      working.moving = true; working.moveQuery = ''; working.moveParent = undefined; working.status = '';
      previewChanges('move');
      return false;
    }
    if (working.moving && movable(node)) {
      if (name === 'cancel-move') cancelPreview();
      else if (name.startsWith('parent:')) {
        const candidate = name.slice('parent:'.length);
        if (!candidate || parentChoices(node).has(candidate)) {
          working.moveParent = candidate;
          previewChanges('move');
        }
      } else if (name === 'confirm-move' && working.moveParent !== undefined && (node.definition.parentId ?? '') !== working.moveParent
        && (!working.moveParent || parentChoices(node).has(working.moveParent))) {
        if (commit({ ...node.definition, parentId: working.moveParent || undefined })) {
          working.moving = false;
          saveDirectoryPreview(state);
        }
      }
      return false;
    }
    const pathNode = node?.source === 'Path';
    const currentDefinition = selectedDefinition(node);
    if (name === 'remove' && currentDefinition && ownsDesign(node) && !designDirty()) {
      working.removing = true; working.status = '';
      previewChanges('remove');
      return false;
    }
    if (working.removing && node && currentDefinition && ownsDesign(node)) {
      if (name === 'cancel-remove') cancelPreview();
      else if (name === 'confirm-remove' && (options.defaultEntityFiles || !options.references(packId, node).length) && commit(currentDefinition, true)) {
        working.removing = false;
        saveDirectoryPreview(state);
        working.editingDesign = false;
        clearDesign();
        navigation.selectedDesignId = undefined;
        navigation.selectedDirectoryKey = tree.nodes.has(node.id) ? node.id : node.parentId ?? '';
        if (state.resource.logicalDirectoryKey === node.id) state.resource.logicalDirectoryKey = navigation.selectedDirectoryKey;
      }
      return false;
    }
    if (name !== 'save' || !canEditDesign(node)) return false;
    const pathForm = working.create === 'path' || working.create === 'design' || !working.create && pathNode;
    const definition = currentDefinition;
    const shortId = read('id');
    const hierarchyString = working.create === 'path' ? read('new-hierarchy', pathNode ? `${node!.hierarchyString}/` : '') : pathForm ? node!.hierarchyString : undefined;
    if (pathForm && !isStoryHierarchy(hierarchyString)) { working.status = '请填写有效的层级路径，各级用 / 分隔。'; return false; }
    const newDefinition = Boolean(working.create);
    if (newDefinition && (!shortId || !/^[a-z0-9_-]+$/.test(shortId))) { working.status = '短名使用小写字母、数字、下划线或连字符。'; return false; }
    const id = newDefinition ? `${editing.manifest.modName}:${pathForm ? 'story-hierarchy' : 'story-directory'}:${shortId}` : currentDefinition?.id ?? node!.id;
    if (newDefinition && directoryDefinitions().get(id)?.modName === editing.manifest.modName) { working.status = '该 Mod 已有同 ID 的目录资料。'; return false; }
    const characterId = !working.create && node?.source === 'AutoCreated' ? node.definition?.characterId ?? parseCharacterStoryDirectoryId(node.id)?.characterId : undefined;
    const directory: StoryDirectoryDef = { id, initId,
      title: options.writeField && newDefinition && !pathForm ? shortId
        : read('title', definition?.title ?? (!working.create && node?.source === 'Manual' ? node.title : undefined)),
      description: read('description', definition?.description),
      coverPicId: read('cover', definition?.coverPicId), themeDesignId: read('theme', definition?.themeDesignId),
      order: working.create ? undefined : currentDefinition?.order, public: selected('public', definition?.public),
      ...(pathForm ? { hierarchyString, primary: working.create ? undefined : currentDefinition?.primary }
        : { characterId, parentId: working.create ? node?.id : node?.definition?.parentId,
          acceptExternalEntries: selected('external', definition?.acceptExternalEntries) }) };
    const creationPath = newDefinition && options.writeField ? value('definition-file', options.directoryCreationFiles?.[0]) : undefined;
    if (commit(directory, false, creationPath)) {
      working.create = undefined;
      working.editingDesign = Boolean(options.writeField && newDefinition) || !hierarchyString;
      clearDesign();
      navigation.selectedDesignId = hierarchyString ? id : undefined;
      navigation.selectedDirectoryKey = hierarchyString ? storyHierarchyNodeId(hierarchyString) : id;
      state.resource.logicalDirectoryKey = navigation.selectedDirectoryKey;
    }
    return false;
  };
  return { title, renderDetails,
    selectedOwnedDefinition: () => {
      const node = tree.nodes.get(navigation.selectedDirectoryKey);
      return ownsDesign(node) ? selectedDefinition(node) : undefined;
    },
    treePositions: (scope?: string) => {
      if (scope === 'contents') return contentsPositions();
      const selected = tree.nodes.get(navigation.selectedDirectoryKey);
      return scope === 'move' && selected ? movePositions(selected) : [];
    },
    fold: (key: string, open: boolean) => { if (open) expanded.add(key); else expanded.delete(key); }, renderPreview, input, action, status: () => working.status,
    hasWriteConflict: () => working.status.includes('编辑态 Mod 已变化'),
    renderTabs: () => renderTabs(ctx, 'center', [
      { id: 'design', label: '目录设计', action: 'directory-tab:design' },
      { id: 'contents', label: '内容概览', action: 'directory-tab:contents' },
    ], navigation.tab, '层级管理'),
    renderContent: () => `<section role="tabpanel" aria-label="目录设计" data-editor-key="directory-design"${navigation.tab !== 'design' ? ' hidden' : ''}>${renderDesign()}</section>
      <section role="tabpanel" aria-label="内容概览" data-editor-key="directory-overview"${navigation.tab !== 'contents' ? ' hidden' : ''}>${renderContent()}</section>`,
    restoreTabScroll: (body?: HTMLElement | null) => {
      if (body && navigation.pendingScrollTop !== undefined) body.scrollTop = navigation.pendingScrollTop;
      navigation.pendingScrollTop = undefined;
    },
    editedDirectories: () => editing && { modName: editing.manifest.modName, definitions: editing.datapack.storyDirectories ?? [] },
    location: () => ({ initId, directoryId: navigation.selectedDirectoryKey }) };
}
