import type { UIContext } from '../runtime/context';
import { authorVersionRow, type AuthorVersionDocument } from '../workspace/author-file-versions';
import { mergeFragments } from '../../data-services/datapack/fragment-parser';
import type { ActiveStoryEntry, PassiveStoryEntry } from '../../data-services/contracts/story-entry';
import type { StoryDef } from '../../data-services/contracts/story';
import { emptyStoryAuthoring } from '../../data-services/authoring/story-authoring';
import { createStoryEditorState, type StoryEditorTarget, type StoryDraftDocument, type StoryDraftNode } from './model';
import { storyPackCatalog, storySourceGame } from './pack-source';
import type { StoryWorkingView } from './view';

type Table = 'stories' | 'activeStories' | 'passiveStories';
const entryTables = ['activeStories', 'passiveStories'] as const;
const nodeTypes = new Set(['talklet', 'click', 'operation', 'transfer', 'moveToArea', 'moveToCharaspace']);

function rows(document: AuthorVersionDocument, table: Table): Record<string, unknown>[] {
  const list = document.value?.[table];
  return Array.isArray(list) ? list.filter(row => row && typeof row === 'object' && typeof row.id === 'string' && row.id) : [];
}

function tableFor(document: AuthorVersionDocument, target: StoryEditorTarget): Table {
  if (target.kind === 'story') return 'stories';
  const matches = entryTables.flatMap(table => rows(document, table).filter(row => row.id === target.id).map(() => table));
  if (matches.length !== 1) throw new Error(matches.length ? '历史文件内有多个同 ID 的入口，不能确定关联。'
    : '历史文件中没有此入口；不会打开当前同名入口。');
  return matches[0];
}

export function historicalStoryProjection(ctx: UIContext, state: ReturnType<typeof createStoryEditorState>,
  target: StoryEditorTarget, document?: AuthorVersionDocument): { ctx: UIContext; working: StoryWorkingView; diagnostic?: string } {
  const working = { located: false, bodyLocked: true, startContextLocked: true, deleteLocked: true, name: target.id };
  const data = mergeFragments([]);
  const counts = (list: readonly Record<string, unknown>[]) => {
    const result = new Map<unknown, number>();
    for (const row of list) result.set(row.id, (result.get(row.id) ?? 0) + 1);
    return result;
  };
  if (document?.value) {
    const stories = rows(document, 'stories');
    const active = rows(document, 'activeStories');
    const passive = rows(document, 'passiveStories');
    const storyCounts = counts(stories);
    const entryCounts = counts([...active, ...passive]);
    data.stories = stories.filter(row => storyCounts.get(row.id) === 1 && Array.isArray(row.nodes)
      && row.nodes.every(node => node && typeof node === 'object' && typeof node.id === 'string' && nodeTypes.has(node.type))) as unknown as StoryDef[];
    const usableEntry = (row: Record<string, unknown>) => entryCounts.get(row.id) === 1 && typeof row.storyId === 'string'
      && row.activation && typeof row.activation === 'object'
      && ((row.activation as { kind?: string }).kind !== 'affection' || typeof (row.activation as { when?: unknown }).when === 'object'
        && (row.activation as { when?: unknown }).when !== null);
    data.activeStories = active.filter(usableEntry) as unknown as ActiveStoryEntry[];
    data.passiveStories = passive.filter(usableEntry) as unknown as PassiveStoryEntry[];
  }
  const registry = storyPackCatalog([data]);
  const source = { sourceRegistry: registry, sourcePics: { urlOf: () => undefined, defOf: () => undefined, list: () => [] }, authoringProjectIndex: undefined };
  const historicalCtx: UIContext = { ...ctx, ...source,
    game: storySourceGame(ctx.game, source), nameOf: (_kind, id) => id, entityPresentation: undefined,
    background: { layers: [] } };
  state.drafts = [];
  state.target = target;
  if (!document) return { ctx: historicalCtx, working };
  try {
    const table = tableFor(document, target);
    const raw = authorVersionRow(document, table, target.id);
    const isStory = table === 'stories';
    if (isStory ? !registry.stories.has(target.id) : !registry.storyEntries.has(target.id)) {
      throw new Error('这份历史声明不能安全投影。可展开文件原文核对，未使用当前来源补齐。');
    }
    const name = isStory && typeof raw.name === 'string' ? raw.name
      : typeof raw.openingTitle === 'string' ? raw.openingTitle : target.id;
    const publicDescription = typeof raw.publicDescription === 'string' ? raw.publicDescription : undefined;
    const authoring = emptyStoryAuthoring();
    if (!isStory) {
      if (table === 'activeStories') authoring.activeStories = [raw as unknown as ActiveStoryEntry];
      else authoring.passiveStories = [raw as unknown as PassiveStoryEntry];
    }
    const stages = (raw.stages ?? {}) as StoryDraftDocument['stages'];
    const body: StoryDraftDocument = isStory ? { ...raw, id: target.id, name, stages, nodes: raw.nodes as StoryDraftNode[] }
      : { id: String(raw.storyId ?? ''), name, stages: {}, nodes: [] };
    state.drafts = [{ draftId: 'historical:' + target.id, sourceId: null, document: body, savedAt: null,
      dirty: false, persisted: false, authoring, entryOnly: isStory ? undefined : target.id }];
    return { ctx: historicalCtx, working: { ...working, name, publicDescription, document: isStory ? body : undefined,
      entry: isStory ? undefined : raw, openingTitle: typeof raw.openingTitle === 'string' ? raw.openingTitle : undefined,
      triggerCondition: raw.triggerCondition, triggerConditionLocked: true } };
  } catch (error) {
    return { ctx: historicalCtx, working, diagnostic: error instanceof Error ? error.message : String(error) };
  }
}
