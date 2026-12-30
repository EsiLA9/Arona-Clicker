import { projectThemeOwner } from '../../data-services/registry/theme-references';
import type { ContentCatalogQueryPort } from '../../arona-clicker/contracts/runtime/content-catalog';
import type { GameReadModel, PackCatalogEntry, PackCatalogReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import type { Datapack } from '../../data-services/contracts/datapack';
import type { StoryEntryDef } from '../../data-services/contracts/story-entry';
import type { UIContext } from '../runtime/context';
import { displayName } from '../../engine/core/display-name';
import { runtimePackId } from '../workspace/runtime-pack-source';
import type { StoryDraft, StoryEditorState } from './model';
import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import { isListField, mergeFragments } from '../../data-services/datapack/fragment-parser';
import { projectEntityKey, type ProjectRead } from '../../data-services/datapack/project-source';

export type StoryExplorerSource = { kind: 'runtime' } | { kind: 'pack'; packId: string } | { kind: 'draft'; draftId: string };
export type StoryDirectoryMode = 'all' | 'stories' | 'entries';
export interface StoryExplorerState {
  auxiliaryTool?: 'senders' | 'cast';
  castRatio?: number;
  source: StoryExplorerSource;
}
export interface StoryExplorerProjection {
  source: StoryExplorerSource;
  sourceOptions: readonly { value: string; label: string; group: 'packs' | 'drafts' }[];
  drafts: readonly StoryDraft[];
  sourceRegistry?: ContentCatalogQueryPort;
  sourcePics?: GameReadModel['pics'];
  sourceWarning?: string;
  authoringProjectIndex?: AuthoringProjectIndex;
  sourceMod?: string;
  runtimeScope: string;
  available: boolean;
}

export function createStoryExplorerState(): StoryExplorerState {
  return { source: { kind: 'runtime' } };
}

/** Legacy control values are normalized only at the select/input boundary. */
export function parseStoryExplorerSource(value: string): StoryExplorerSource | undefined {
  if (!value) return { kind: 'runtime' };
  if (value.startsWith('pack:') && value.length > 5) return { kind: 'pack', packId: value.slice(5) };
  if (value.startsWith('draft:') && value.length > 6) return { kind: 'draft', draftId: value.slice(6) };
  return undefined;
}

export function storyExplorerSourceValue(source: StoryExplorerSource): string {
  return source.kind === 'runtime' ? '' : `${source.kind}:${source.kind === 'pack' ? source.packId : source.draftId}`;
}

export type StoryPackEntry = Pick<PackCatalogEntry, 'id' | 'packRecordId' | 'modName' | 'name' | 'version'
  | 'dependencies' | 'contentDigest' | 'editingMode'> & { temporary?: boolean };

export function runningStoryPacks(query: Partial<PackCatalogReadModel>, catalog: ReturnType<PackCatalogReadModel['getPackCatalog']> | undefined): StoryPackEntry[] {
  const result = new Map<string, StoryPackEntry>();
  for (const entry of catalog?.entries ?? []) {
    if (entry.editingMode === 'editing' || isLoadedStoryPack(query, entry)) result.set(entry.packRecordId ?? entry.id, entry);
  }
  for (const { packRecordId, modName, name, version, dependencies, temporary } of query.getRunningPackSources?.() ?? []) {
    const entry = result.get(packRecordId);
    result.set(packRecordId, { id: packRecordId, modName, name, version, dependencies, ...entry, temporary });
  }
  return [...result.values()];
}

export function isLoadedStoryPack(query: Partial<PackCatalogReadModel>, entry: StoryPackEntry): boolean {
  return runtimePackId(query, entry.modName) === (entry.packRecordId ?? entry.id);
}

export function storyPackSource(entry: StoryPackEntry): NonNullable<StoryDraft['packSource']> {
  return { packRecordId: entry.packRecordId ?? entry.id, modName: entry.modName, dependencies: entry.dependencies ?? [], digest: entry.contentDigest,
    label: `${entry.name} · ${entry.version} · ${entry.editingMode === 'editing' ? '编辑态' : '普通态'}` };
}

export function storySourceGame(game: GameReadModel, state: Pick<StoryExplorerProjection, 'sourceRegistry' | 'sourcePics' | 'authoringProjectIndex'>): GameReadModel {
  const registry = state.sourceRegistry;
  if (!registry && !state.authoringProjectIndex) return game;
  return new Proxy({} as GameReadModel, {
    get(_target, key) {
      if (key === 'registry' && registry) return registry;
      if (key === 'pics' && state.sourcePics) return state.sourcePics;
      if (key === 'authoringProjectIndex') return state.authoringProjectIndex;
      const value = Reflect.get(game, key);
      return typeof value === 'function' ? value.bind(game) : value;
    },
  });
}

export function storySourceContext(ctx: UIContext, state: Pick<StoryExplorerProjection, 'sourceRegistry' | 'sourcePics' | 'authoringProjectIndex'>): UIContext {
  if (!state.sourceRegistry && !state.authoringProjectIndex) return ctx;
  const game = storySourceGame(ctx.game, state);
  const authoringProjectIndex = state.authoringProjectIndex ?? ctx.authoringProjectIndex;
  return { ...ctx, game, authoringProjectIndex, nameOf: (type, id) => displayName(game.registry, type, id) };
}

/** Index the runtime's loaded source and dependencies for a scoped editor view. */
export function storyPackCatalog(packs: readonly Datapack[]): ContentCatalogQueryPort {
  const index = <T>(rows: (pack: Datapack) => readonly T[] | undefined, key: (row: T) => string) =>
    new Map(packs.flatMap(pack => (rows(pack) ?? []).map(row => [key(row), row] as const)));
  const id = <T extends { id: string }>(row: T) => row.id;
  const themes = index(pack => pack.themes, id);
  const projected = <T extends {id:string}>(rows:(pack:Datapack)=>readonly T[]|undefined) => new Map([...index(rows,id)].map(([key,row])=>[key,projectThemeOwner(row,themes)]));
  const activeStories = index(pack => pack.activeStories, id);
  const passiveStories = index(pack => pack.passiveStories, id);
  const owner = (key: string, has: (pack: Datapack) => boolean) => {
    const pack = [...packs].reverse().find(has);
    return pack && (pack.modName ?? 'base');
  };
  return {
    stories: index(pack => pack.stories, id),
    activeStories, passiveStories,
    storyEntries: new Map<string, StoryEntryDef>([...activeStories, ...passiveStories]),
    passivePools: index(pack => pack.passivePools, id),
    storyDirectories: index(pack => pack.storyDirectories?.map(definition => ({ definition, modName: pack.modName ?? 'base' })), row => row.definition.id),
    storyDirectoryCharacterOwner: key => owner(key, pack => pack.characters.some(row => row.id === key)),
    storyDirectoryContentOwner: (key, kind) => owner(key, pack => (kind === 'story' ? pack.stories : [...pack.activeStories, ...pack.passiveStories]).some(row => row.id === key)),
    inits: projected(pack => pack.inits),
    areas: projected(pack => pack.areas),
    areaMaps: index(pack => pack.areaMaps, id),
    maps: index(pack => pack.maps, id),
    spots: projected(pack => pack.spots),
    enhancements: projected(pack => pack.enhancements),
    funcletDefs: index(pack => pack.funcletDefs, id),
    items: index(pack => pack.items, id),
    characters: index(pack => pack.characters, id),
    npcs: index(pack => pack.npcs, id),
    characterVariants: projected(pack => pack.characterVariants),
    pics: index(pack => pack.pics, id),
    gachaPools: index(pack => pack.gachaPools, id),
    shops: projected(pack => pack.shops),
    colorGroups: index(pack => pack.colorGroups, id),
    themes,
    themeDesigns: index(pack => pack.themeDesigns, id),
    colorEquipments: projected(pack => pack.colorEquipments),
    resourceDefinitions: index(pack => pack.resourceDefinitions, row => row.resourceId),
  };
}

export function storyDatapackFromProject(project: ProjectRead, modName: string): Datapack {
  if (project.status === 'complete') return project.datapack;
  const tables = new Map<string, unknown[]>();
  for (const record of project.definitions) {
    if (!isListField(record.table) || !projectEntityKey(record.value)) continue;
    const rows = tables.get(record.table) ?? [];
    rows.push(record.value);
    tables.set(record.table, rows);
  }
  const data = mergeFragments([]);
  return { ...data, ...Object.fromEntries(tables), modName };
}
