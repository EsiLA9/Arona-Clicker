import { expect, it } from 'vitest';
import type { ProjectRead, DefinitionRecord } from '../../src/data-services/datapack/project-source';
import type { PackManifest } from '../../src/data-services/datapack/manifest';
import { buildAuthorStoryAnalysis, type AuthorStorySelection, type AuthorStorySource } from '../../src/ui/story-editor/author-story-analysis';
import { buildStoryFlagCatalog } from '../../src/ui/story-editor/flag-catalog';
import { createStoryEditorState } from '../../src/ui/story-editor/model';
import { potentialStoryCalls, sameStoryRelationTarget, storyRelationsForView } from '../../src/ui/story-editor/relations-model';
import type { UIContext } from '../../src/ui/runtime/context';

const story = (id: string, edges: string[] = [], flag?: string) => ({
  id, name: id, stages: {}, nodes: [
    ...edges.map((storyId, i) => ({ type: 'transfer', id: 'goto' + i, transfer: { mode: 'goto', storyId } })),
    ...(flag ? [{ type: 'operation', id: 'set', action: { kind: 'localFlag', op: 'set', name: flag } }] : []),
  ],
});
const entry = (id: string, storyId: string, prerequisite?: string) => ({
  id, storyId, triggerCondition: { logic: 'and', conditions: [] },
  activation: prerequisite ? { kind: 'affection', when: { kind: 'after-story', storyId: prerequisite } } : { kind: 'active' },
});
const record = (table: string, value: {id:string}): DefinitionRecord => ({
  key: value.id, table, value, occurrenceId: table + ':' + value.id, ordinal: 0,
  source: { path: value.id + '.json', documentPointer: '/' + table + '/0' },
});
function source(mod: string, dependencies: string[], definitions: DefinitionRecord[]): AuthorStorySource {
  const manifest = { modName: mod, dependencies } as PackManifest;
  const project: ProjectRead = { project: mod, packageRef: mod, status: 'incomplete', files: [], diagnostics: [], definitions, manifest };
  return { project, recordId: mod, label: mod, revision: 0, mod, dependencies };
}
const select = (id: string, type: 'stories'|'passiveStories', value: unknown): AuthorStorySelection =>
  ({ key: { id, type, mod: 'mod' }, source: { recordId:'mod' }, kind: 'ready', value });

it('projects mixed pinned history plus accepted files, including unseen reverse calls, without legacy draft or Registry input', () => {
  const state = Object.assign(createStoryEditorState(), { historical: true as const });
  const a = {kind:'entry' as const,id:'A',table:'passiveStories' as const};
  const current = (reverse: 'X' | 'Y' | 'none', d: ReturnType<typeof story> | undefined, selections: AuthorStorySelection[]) => {
    const rows = [
      record('passiveStories', entry('A','C', 'prerequisite')),
      record('stories', story('B', ['C'])),
      record('stories', story('C', [], 'oldFlag')),
      ...(d ? [record('stories',d)] : []),
      record('stories', story('prerequisite')),
      record('activeStories', { ...entry('X','B'), ...(reverse === 'X' ? { followUps: [{id:'next',waitFor:{kind:'next-enter-area',areaId:'area'},outcome:{kind:'start-story-entry',storyEntryId:'A'}}] } : {}) }),
      record('activeStories', { ...entry('Y','B'), ...(reverse === 'Y' ? { followUps: [{id:'next',waitFor:{kind:'next-enter-area',areaId:'area'},outcome:{kind:'start-story-entry',storyEntryId:'A'}}] } : {}) }),
    ];
    state.authorRelations = buildAuthorStoryAnalysis('mod', [source('mod',[],rows)], selections);
    const target = state.authorRelations.resolve(a).target!;
    const relations = storyRelationsForView({} as UIContext, state);
    const flags = buildStoryFlagCatalog(state, relations, target, true);
    return { potential: potentialStoryCalls(relations,target).map(call=>call.to.id),
      incoming: relations.calls.filter(call=>sameStoryRelationTarget(call.to,target)).map(call=>call.from.id), flags };
  };
  const historical = select('A','passiveStories',entry('A','B','prerequisite'));
  const pin = select('B','stories',story('B',['D']));
  expect(current('X',story('D'),[historical])).toMatchObject({ potential:['B','C'], incoming:['X'],
    flags:{ uses:[expect.objectContaining({ name:'oldFlag' })] } });
  expect(current('none',story('D',['B'],'newFlag'),[historical,pin])).toMatchObject({ potential:['B','D'], incoming:[],
    flags:{uses:[expect.objectContaining({name:'newFlag'})],missing:[]} });
  expect(current('Y',undefined,[historical,pin])).toMatchObject({ incoming:['Y'],flags:{uses:[],missing:[expect.objectContaining({id:'D'})]} });
  expect(current('Y',story('D',[],'repaired'),[historical,pin]).flags).toMatchObject({ uses:[expect.objectContaining({name:'repaired'})],missing:[] });
});

it('keeps duplicate same-ID declarations in their own Mod and refuses ambiguous or unread dependencies', () => {
  const a = source('mod',['dep','dep2'],[record('stories',story('unique',['B']))]);
  const b = source('dep',[],[record('stories',story('B',[], 'depFlag'))]);
  const c = source('dep2',[],[record('stories',story('B',[], 'otherFlag'))]);
  const hidden = source('hidden',[],[record('stories',story('B'))]);
  const ref = {kind:'story' as const,id:'B'};
  expect(buildAuthorStoryAnalysis('mod',[a,b,hidden],[]).resolve(ref).target?.recordId).toBe('dep');
  expect(buildAuthorStoryAnalysis('mod',[a,b,c,hidden],[]).resolve(ref)).toEqual({issue:'ambiguous'});
  expect(buildAuthorStoryAnalysis('mod',[a,b,{...c,project:undefined,issue:'loading'}],[]).resolve(ref)).toEqual({issue:'loading'});
  const local = source('mod',['dep','dep2'],[record('stories',story('B'))]);
  expect(buildAuthorStoryAnalysis('mod',[local,b,c,hidden],[]).resolve(ref).target?.recordId).toBe('mod');
  const restoring = buildAuthorStoryAnalysis('mod', [{...local, project:undefined, issue:'loading'}, b], []);
  expect(restoring.resolve(ref)).toEqual({issue:'loading'});
  expect(restoring.relations.stories.size).toBe(1);
  expect(restoring.issue).toBe('loading');
  const unavailable: AuthorStorySelection = {key:{mod:'mod',type:'stories',id:'B'},source:{recordId:'mod'},kind:'unavailable',message:'missing version'};
  expect(buildAuthorStoryAnalysis('mod',[local,b,c], [unavailable]).resolve(ref)).toMatchObject({issue:'invalid'});
});
