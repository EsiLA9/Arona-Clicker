import { createAuthoringProjectIndex, type AuthoringProjectSource } from '../../data-services/authoring/authoring-project-index';
import { contentIdForDeclaration, contentIdKey, type ContentId } from '../../data-services/authoring/content-id';
import type { StoryDef } from '../../data-services/contracts/story';
import type { StoryEntryDef } from '../../data-services/contracts/story-entry';
import type { DefinitionRecord } from '../../data-services/datapack/project-source';
import { collectStoryRelations } from './relations-model';
import type { StoryEditorTarget } from './model';

export type AuthorStorySelection = { key: ContentId; source: { recordId: string } } &
  ({ kind: 'ready'; value: unknown } | { kind: 'unavailable'; message: string });
export interface AuthorStorySource extends Omit<AuthoringProjectSource, 'project'> {
  mod: string;
  dependencies: readonly string[];
  project?: AuthoringProjectSource['project'];
  issue?: 'loading' | 'invalid';
}
type Issue = 'loading' | 'invalid' | 'ambiguous' | 'missing';
export const authorStoryIssue = (issue: Issue): string => ({
  loading: '正在读取相关声明…', invalid: '相关声明或所选版本读取失败。', ambiguous: '有多个同名目标，无法确定来源。', missing: '找不到目标。',
})[issue];
const isStoryTable = (table: string): table is 'stories' | 'activeStories' | 'passiveStories' =>
  table === 'stories' || table === 'activeStories' || table === 'passiveStories';
const targetOf = (recordId: string, table: 'stories' | 'activeStories' | 'passiveStories', id: string): StoryEditorTarget =>
  table === 'stories' ? { kind: 'story', id, recordId } : { kind: 'entry', id, recordId, table };

/** One snapshot for all story analysis consumers. Current body comes only from accepted project rows. */
export function buildAuthorStoryAnalysis(root: string, sources: readonly AuthorStorySource[], selections: readonly AuthorStorySelection[]) {
  const selectionFor = new Map(selections.map(selection => [JSON.stringify([selection.source.recordId, contentIdKey(selection.key)]), selection]));
  const byMod = new Map(sources.map(source => [source.mod, source]));
  const byRecord = new Map(sources.map(source => [source.recordId, source]));
  const byScope = new Map<string, readonly AuthorStorySource[]>();
  const scoping = (owner: string) => {
    const cached = byScope.get(owner);
    if (cached) return cached;
    const result = new Set<AuthorStorySource>();
    const visit = (source?: AuthorStorySource) => {
      if (!source || result.has(source)) return;
      result.add(source);
      for (const mod of source.dependencies) visit(byMod.get(mod));
    };
    visit(byRecord.get(owner)); visit(byMod.get('base'));
    const scope = [...result];
    byScope.set(owner, scope);
    return scope;
  };
  const rows = new Map<string, { target: StoryEditorTarget; definition?: StoryDef | StoryEntryDef; issue?: 'invalid' }>();
  const indexes = sources.flatMap(source => {
    if (!source.project) return [];
    const definitions = source.project.definitions.filter(row => isStoryTable(row.table)).map((row): DefinitionRecord => {
      const key = contentIdForDeclaration(source.mod, row);
      if (!key || !isStoryTable(key.type)) return row;
      const selected = selectionFor.get(JSON.stringify([source.recordId, contentIdKey(key)]));
      const target = targetOf(source.recordId, key.type, key.id);
      const value = selected?.kind === 'ready' ? selected.value : row.value;
      const good = selected?.kind !== 'unavailable' && !!value && typeof value === 'object'
        && (key.type === 'stories' ? Array.isArray((value as StoryDef).nodes) : typeof (value as StoryEntryDef).storyId === 'string' && !!(value as StoryEntryDef).activation);
      rows.set(JSON.stringify([source.recordId, row.occurrenceId]), {
        target, ...(good ? { definition: value as StoryDef | StoryEntryDef } : { issue: 'invalid' }),
      });
      // Preserve occurrence identity and placement, including unavailable placeholders for correct ambiguity.
      return selected?.kind === 'ready' ? { ...row, value: selected.value } : row;
    });
    return [{ recordId: source.recordId, label: source.label, revision: source.revision, project: { ...source.project, definitions } }];
  });
  const index = createAuthoringProjectIndex(indexes);
  const resolve = (ref: StoryEditorTarget, owner = ref.recordId ?? root, tables?: readonly string[]): {
    target?: StoryEditorTarget; definition?: StoryDef | StoryEntryDef; issue?: Issue;
  } => {
    const kinds = tables ?? (ref.kind === 'story' ? ['stories'] : ref.table ? [ref.table] : ['activeStories', 'passiveStories']);
    const own = byRecord.get(owner);
    if (own?.issue && !own.project) return { issue: own.issue };
    const found = index?.resolveReference(owner, kinds, ref.id);
    if (found?.kind === 'unique') {
      const row = rows.get(JSON.stringify([found.row.recordId, found.row.declaration.record.occurrenceId]));
      if (row) {
        // A local declaration wins. A dependency answer is incomplete while another legal input is loading.
        const unresolved = found.row.recordId !== owner && scoping(owner).find(source => source.issue);
        return unresolved ? { issue: unresolved.issue } : row;
      }
    }
    if (found?.kind === 'ambiguous') return { issue: 'ambiguous' };
    const relevant = scoping(owner);
    const issue = relevant.find(source => source?.issue)?.issue;
    return { issue: issue ?? 'missing' };
  };
  const stories: [StoryEditorTarget, StoryDef][] = [], entries: [StoryEditorTarget, StoryEntryDef][] = [];
  for (const row of rows.values()) {
    if (!row.definition || !row.target.recordId) continue;
    const unique = resolve(row.target);
    if (!unique.definition || unique.target?.recordId !== row.target.recordId) continue;
    if (row.target.kind === 'story') stories.push([row.target, row.definition as StoryDef]);
    else entries.push([row.target, row.definition as StoryEntryDef]);
  }
  const relations = collectStoryRelations(stories, entries, (from, to, tables) =>
    resolve(to, from.recordId, tables).target ?? { ...to, recordId: from.recordId });
  // Reverse references may originate outside the observed document's outgoing dependency scope.
  const issue = sources.find(source => source.issue === 'loading')?.issue ?? sources.find(source => source.issue)?.issue
    ?? (selections.some(selection => selection.kind === 'unavailable' && byRecord.has(selection.source.recordId)) ? 'invalid' : undefined);
  return { relations, resolve, issue };
}

export type AuthorStoryAnalysis = ReturnType<typeof buildAuthorStoryAnalysis>;
