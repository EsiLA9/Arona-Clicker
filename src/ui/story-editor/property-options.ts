import { naviResults } from '../workspace/author-navi';
import { storyEntryType } from '../../data-services/contracts/story-entry';
import type { UIContext } from '../runtime/context';
import { storyEntries, type StoryEditorState } from './model';

export type StoryReferenceKind = 'story' | 'entry' | 'activeEntry' | 'passiveEntry' | 'resource' | 'spot' | 'area' | 'areaMap' | 'init' | 'enhancement' | 'item' | 'character' | 'variant' | 'image' | 'colorGroup' | 'funclet';

export function isWorkingReferenceNamespace(ctx: Pick<UIContext, 'authoringProjectIndex'>, id: string): boolean {
  const modName = id.split(':', 1)[0];
  return Boolean(ctx.authoringProjectIndex?.coverage.projects.some(project => project.modName === modName));
}

export function storyReferenceDocuments(ctx: UIContext, state?: StoryEditorState) {
  const stories = new Map<string, { id: string; name: string; initId?: string }>();
  for (const story of ctx.game.registry.stories.values()) if (!isWorkingReferenceNamespace(ctx, story.id)) stories.set(story.id, story);
  for (const row of ctx.authoringProjectIndex?.candidates('stories') ?? []) {
    const value = row.declaration.record.value as { id?: unknown; name?: unknown; initId?: unknown };
    if (typeof value.id === 'string' && typeof value.name === 'string') stories.set(value.id,
      { id: value.id, name: value.name, ...(typeof value.initId === 'string' ? { initId: value.initId } : {}) });
  }
  for (const draft of state?.drafts ?? []) if (!isWorkingReferenceNamespace(ctx, draft.document.id)
    && (!draft.entryOnly || !stories.has(draft.document.id))) stories.set(draft.document.id, draft.document);
  return stories;
}

function authoringReferenceOptions(ctx: UIContext, kind: StoryReferenceKind): Array<{ value: string; label: string; disabled?: boolean }> {
  const tables: Partial<Record<StoryReferenceKind, string[]>> = {
    story: ['stories'], entry: ['activeStories', 'passiveStories'], activeEntry: ['activeStories'], passiveEntry: ['passiveStories'],
    spot: ['spots'], area: ['areas'], init: ['inits'], areaMap: ['areaMaps'], enhancement: ['enhancements'], item: ['items'],
    character: ['characters'], variant: ['characterVariants'], resource: ['resourceDefinitions'], colorGroup: ['colorGroups'],
  };
  const groups = new Map<string, ReturnType<NonNullable<typeof ctx.authoringProjectIndex>['candidates']>>();
  for (const table of tables[kind] ?? []) for (const row of ctx.authoringProjectIndex?.candidates(table) ?? []) {
    const id = row.declaration.key;
    if (!id) continue;
    groups.set(id, [...(groups.get(id) ?? []), row]);
  }
  return [...groups].map(([value, rows]) => {
    const first = rows[0];
    const raw = first.declaration.record.value as Record<string, unknown>;
    const label = kind === 'entry'
      ? `${first.declaration.record.table === 'activeStories' ? '主动' : '被动'} · ${String(raw.openingTitle ?? first.declaration.name)}`
      : String(raw.displayName ?? raw.name ?? raw.title ?? raw.label ?? first.declaration.name);
    const sources = [...new Set(rows.map(row => `${row.label} · ${row.declaration.record.source.path}`))].join(' / ');
    const duplicate = rows.length > 1 || rows.some(row => row.declaration.state === 'duplicate');
    return { value, label: `${label} · ${value} · ${sources}${duplicate ? ' · ID 冲突' : ''}`, disabled: duplicate };
  });
}

/** Full content registry choices for Story authoring; player unlock state is never consulted. */
export function storyReferenceOptions(ctx: UIContext, kind: StoryReferenceKind, state?: StoryEditorState): Array<{ value: string; label: string; disabled?: boolean }> {
  const registry = ctx.game.registry;
  const authoring = authoringReferenceOptions(ctx, kind);
  const merge = (current: Array<{ value: string; label: string }>) => {
    const rows = new Map(authoring.map(option => [option.value, option]));
    const prefersWorkingFiles = kind === 'story' || kind === 'area' || kind === 'variant' || kind === 'character'
      || kind === 'entry' || kind === 'activeEntry' || kind === 'passiveEntry';
    for (const option of current) if (!rows.has(option.value)
      && (!prefersWorkingFiles || !isWorkingReferenceNamespace(ctx, option.value))) rows.set(option.value, option);
    return [...rows.values()];
  };
  switch (kind) {
    case 'funclet': return [...registry.funcletDefs.values()].map(x=>({value:x.id,label:x.description || x.id}));
    case 'story': {
      const options = merge([...storyReferenceDocuments(ctx, state).values()].map(x => ({ value: x.id, label: x.name || x.id })));
      return naviResults(options.map(option => ({ ...option, kind, source: '', path: '' })), kind, '')
        .map(({value, label, disabled}) => ({value, label, disabled}));
    }
    case 'entry':
    case 'activeEntry':
    case 'passiveEntry': {
      const stories = storyReferenceDocuments(ctx, state);
      return merge([...(state ? storyEntries(state,registry.storyEntries) : registry.storyEntries).values()].filter(x => kind === 'entry' || storyEntryType(x) === (kind === 'activeEntry' ? 'active' : 'passive')).map(x => ({ value: x.id, label: `${storyEntryType(x) === 'active' ? '主动' : '被动'} · ${x.openingTitle || stories.get(x.storyId)?.name || x.id}` })));
    }
    case 'resource': return merge([...registry.resourceDefinitions.values()].map(x => ({ value: x.resourceId, label: x.label || x.resourceId })));
    case 'spot': return merge([...registry.spots.values()].map(x => ({ value: x.id, label: x.name || x.id })));
    case 'area': return merge([...registry.areas.values()].map(x => ({ value: x.id, label: x.name || x.id })));
    case 'areaMap': return merge([...registry.areaMaps.values()].map(x => ({ value: x.id, label: x.name || x.id })));
    case 'init': return merge([...registry.inits.values()].map(x => ({ value: x.id, label: x.name || x.id })));
    case 'enhancement': return merge([...registry.enhancements.values()].map(x => ({ value: x.id, label: x.name || x.id })));
    case 'item': return merge([...registry.items.values()].map(x => ({ value: x.id, label: x.name || x.id })));
    case 'character': return merge([...registry.characters.values()].map(x => ({ value: x.id, label: x.displayName || x.id })));
    case 'variant': return merge([...registry.characterVariants.values()].map(x => ({ value: x.id, label: x.displayName || x.id })));
    case 'colorGroup': return merge([...registry.colorGroups.values()].map(x => ({ value: x.id, label: x.name || x.id })));
    case 'image': return [...registry.pics.values()].map(x => ({ value: x.id, label: x.label || x.id }));
  }
}

export function renderStoryReferenceOptions(ctx: UIContext, kind: StoryReferenceKind): string {
  return storyReferenceOptions(ctx, kind).map(option => `<option value="${ctx.escapeHtml(option.value)}"${option.disabled ? ' disabled' : ''}>${ctx.escapeHtml(option.label)}</option>`).join('');
}
