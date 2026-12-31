import type { RunningPackSource } from '../../arona-clicker/contracts/runtime/runtime';
import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import type { StoryDef } from '../../data-services/contracts/story';
import { searchStorySubject, storySearchToken, type StorySearchSubject } from './story-search';

export interface NaviRow {
  kind: string;
  value: string;
  label: string;
  source: string;
  path: string;
  stage?: string;
  sourceLabel?: string;
  occurrence?: string;
  inScope?: boolean;
  disabled?: boolean;
  storySearch?: StorySearchSubject;
}

export function storyNaviRows(packs: readonly RunningPackSource[], record: string,
  index: AuthoringProjectIndex | undefined, readReleased?: (recordId: string) => readonly StoryDef[] | undefined,
  onlyId?: string): NaviRow[] {
  // Exact owner first; other Mods use the existing adopted selection (listed
  // first), not an unrelated newly-opened author version.
  const byMod = new Map([...packs].reverse().map(pack => [pack.modName, pack]));
  const owner = packs.find(pack => pack.packRecordId === record);
  if(owner)byMod.set(owner.modName,owner);
  const allowed = new Set<string>();
  function visit(pack: RunningPackSource | undefined): void {
    if (!pack || allowed.has(pack.packRecordId)) return;
    allowed.add(pack.packRecordId);
    for (const dependency of pack.dependencies) visit(byMod.get(dependency));
  }
  if (owner) {
    visit(owner);
    visit(byMod.get('base'));
  }
  const exact = onlyId === undefined ? undefined : index?.candidates('stories', onlyId) ?? [];
  const rows = packs.flatMap(pack => {
    const declarations = index?.declarationsForRecord(pack.packRecordId);
    const source = pack.packRecordId;
    const sourceLabel = [pack.name, pack.version && 'v' + pack.version].filter(Boolean).join(' · ');
    const subject = (id: string, label: string, path: string, definition?: StoryDef): StorySearchSubject => ({
      kind: 'story', id, label, definition, sourceKey: source, resourceKey: JSON.stringify([source, 'story', id]),
      metadata: [sourceLabel, source, path],
    });
    if (declarations?.length) return (exact ? exact.filter(row => row.recordId === source) : declarations).flatMap(({ declaration }) =>
      declaration.record.table !== 'stories' || !declaration.key ? [] : [{
        kind: 'story', source, sourceLabel, occurrence: declaration.record.occurrenceId, value: declaration.key, label: declaration.name || declaration.key,
        path: declaration.record.source.path, disabled: declaration.state === 'duplicate',
        storySearch: subject(declaration.key, declaration.name || declaration.key, declaration.record.source.path, declaration.record.value as StoryDef),
      }]);
    const listed = onlyId === undefined ? pack.stories : pack.stories.filter(story => story.id === onlyId);
    if (!listed.length) return [];
    const definitions = readReleased?.(source);
    const released = onlyId === undefined ? new Map(definitions?.map(story => [story.id, story])) : undefined;
    const definition = onlyId === undefined ? undefined : definitions?.find(story => story.id === onlyId);
    return listed.map(story => ({ kind: 'story', source, sourceLabel, value: story.id, label: story.label, path: '', disabled: false,
      storySearch: subject(story.id, story.label, '', released?.get(story.id) ?? definition) }));
  });
  const counts = new Map<string, { own: number; visible: number }>();
  for (const row of rows) if (allowed.has(row.source)) {
    const count = counts.get(row.value) ?? { own:0, visible:0 };
    if (row.source === record) count.own++;
    count.visible++;
    counts.set(row.value, count);
  }
  return rows.map(row => {
    const count = counts.get(row.value);
    const resolves = count && (count.own ? count.own === 1 && row.source === record : count.visible === 1);
    return { ...row, inScope: allowed.has(row.source), disabled: row.disabled || !allowed.has(row.source) || !resolves };
  });
}

export function naviResults<T extends NaviRow>(rows: readonly T[], kind: string, text: string, stage?: string | null) {
  const needle = text.trim().toLowerCase();
  const rank = (row: T) => Number(row.value.toLowerCase() !== needle);
  const token = storySearchToken(text);
  return rows.filter(row => row.kind === kind && (kind !== 'group' || stage === undefined || (row.stage ?? null) === stage)
    && (!needle || (row.storySearch ? searchStorySubject(row.storySearch, token).length > 0
      : (kind !== 'story' || token.mode === 'text') && [row.value, row.label, row.source, row.path].some(key => key.toLowerCase().includes(needle)))))
    .sort((a,b) => rank(a) - rank(b) || a.label.localeCompare(b.label, 'zh') || a.value.localeCompare(b.value)
      || a.source.localeCompare(b.source) || a.path.localeCompare(b.path));
}

/** Field lookup accepts independent fragments across the Story name, ID and source. */
export function linkedStoryNaviResults(rows: readonly NaviRow[], text: string): NaviRow[] {
  const token = storySearchToken(text);
  if (token.mode === 'reference' || !token.query) return naviResults(rows, 'story', text);
  const fold = (value: string) => value.normalize('NFKC').toLocaleLowerCase();
  const query = fold(token.query);
  const words = query.split(/\s+/u).filter(Boolean);
  const matches = rows.flatMap(row => {
    const identity = [fold(row.value), fold(row.label)];
    const haystack = identity.concat(fold(row.sourceLabel ?? ''), fold(row.path), fold(row.source));
    const rank = identity.includes(query) ? 0
      : identity.some(str => str.startsWith(query)) ? 1
      : words.every(word => haystack.some(str => str.includes(word))) ? 2
      : row.storySearch && searchStorySubject(row.storySearch, token).length ? 3 : undefined;
    return rank === undefined ? [] : [{ row, rank }];
  });
  return matches.sort((a,b) => a.rank - b.rank || a.row.label.localeCompare(b.row.label, 'zh')
    || a.row.value.localeCompare(b.row.value) || a.row.source.localeCompare(b.row.source)).map(hit => hit.row);
}
