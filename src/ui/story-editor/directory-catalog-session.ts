import { buildStoryDirectory, storyHierarchyNodeId } from '../../arona-clicker/content/story/story-directory';
import type { StoryDirectoryCatalog, StoryDirectoryDocument, StoryDirectoryNode } from '../../arona-clicker/contracts/story/story-directory-view';
import type { StoryAuthoringResult } from '../../arona-clicker/contracts/runtime/story-authoring';
import type { ContentCatalogQueryPort } from '../../arona-clicker/contracts/runtime/content-catalog';
import type { PackCatalogReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import type { StoryDirectoryDef, StoryEntryDirectoryPlacement, RegisteredStoryDirectory } from '../../data-services/contracts/story-directory';
import type { StoryEntryDef } from '../../data-services/contracts/story-entry';
import type { StoryDirectoryReference } from '../../data-services/authoring/story-directory-references';
import type { UIContext } from '../runtime/context';
import { storyEditingMod } from './identity';
import type { AuthorFileView } from '../workspace/author-file-versions';
import { buildEditorStoryDirectories } from './sidebar-tree';
import { mergeDirectoryDesigns } from './directory-status';
import { preferStoryDirectoryDescription } from '../../data-services/registry/story-directory-validation';
import type { StoryDirectoryManagementState } from './directory-management-state';

export const directoryDesignFields = {
  title: 'title', description: 'description', cover: 'coverPicId', theme: 'themeDesignId',
  public: 'public', external: 'acceptExternalEntries',
} as const;
export type DirectoryDesignField = typeof directoryDesignFields[keyof typeof directoryDesignFields];

export interface DirectoryManagementOptions {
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

export function openDirectoryCatalog(ctx: UIContext, liveOptions: DirectoryManagementOptions, historical?: HistoricalStoryDirectory) {
  const options = historical ? { ...liveOptions, canCreateWorkingDirectory:false, setupPacks:[],
    directoryOwner:undefined, archiveOwner:undefined, writeField:undefined, save:undefined,
    references:() => [], place:() => undefined,
  } : liveOptions;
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
  const canSetPath = () => Boolean(options.archiveOwner && state.archiveTarget && (targetStory || targetEntry) && (initId || targetStory)
    && (!targetModName || !state.archiveTarget.modName || state.archiveTarget.modName === targetModName)
    && (!applicable?.length || applicable.includes(initId)));
  const canPlace = (node?: StoryDirectoryNode) => Boolean(canSetPath() && node && (node.source === 'Path'
    || (initId && (node.modName === targetModName || targetEntry && node.definition?.acceptExternalEntries))));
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

  return {
    options, targetStory, targetEntry, initId, packId, targetModName, initTitle,
    get tree() { return tree; }, get editing() { return editing; },
    refreshTree() { tree = build(); }, reloadSavedPack() { editing = readPack(); tree = build(); },
    directoryDefinitions, canSetPath, canPlace, title, path, owns, candidatesAt, candidates, primaryOf,
    candidate, selectedDefinition, ownsDesign, canEditDesign, themes, movable,
  };
}
