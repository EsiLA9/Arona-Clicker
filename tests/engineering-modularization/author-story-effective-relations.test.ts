import { expect, it, vi } from 'vitest';
import * as referenceModule from '../../src/data-services/authoring/reference-index';
import * as referenceRules from '../../src/data-services/registry/runtime-content-reference-rules';
import { freezeDocument } from '../../src/data-services/datapack/source-snapshot';
import { createAuthoringProjectIndex } from '../../src/data-services/authoring/authoring-project-index';
import type { ProjectRead, DefinitionRecord } from '../../src/data-services/datapack/project-source';
import type { PackManifest } from '../../src/data-services/datapack/manifest';
import { buildAuthorStoryAnalysis, type AuthorStorySelection, type AuthorStorySource } from '../../src/ui/story-editor/author-story-analysis';
import { buildStoryFlagCatalog, storyFlagHasReturnContract } from '../../src/ui/story-editor/flag-catalog';
import {renderNeoRelations,renderNeoFlagCatalog} from '../../src/ui/story-editor/neo-relations';
import { createStoryEditorState } from '../../src/ui/story-editor/model';
import { potentialStoryCalls, sameStoryRelationTarget, storyRelationsForView } from '../../src/ui/story-editor/relations-model';
import type { UIContext } from '../../src/ui/runtime/context';

const story = (id: string, edges: string[] = [], flag?: string) => ({
  id, name: id, nodes: [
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

it('keeps shared transfers directional, separates same-named flags by Entry, and bounds recursive call locations', () => {
  const rows = [
    record('activeStories',entry('startA','A')), record('activeStories',entry('startB','B')),
    record('stories',story('A',['C','C'],'originA')),
    record('stories',story('B',['C'],'originB')),
    record('stories',story('C',['D'],'shared')),
    record('stories',story('D',['C'],'tail')),
  ];
  const analysis = buildAuthorStoryAnalysis('mod',[source('mod',[],rows)],[]);
  const state = createStoryEditorState();
  state.authorRelations=analysis;
  const target=(id:string)=>analysis.resolve({kind:'story',id}).target!;
  const catalog=(id:string)=>buildStoryFlagCatalog(state,analysis.relations,target(id),true);
  const b=catalog('B'), c=catalog('C');
  expect(b.uses.map(use=>use.name)).toContain('originB');
  expect(b.uses.map(use=>use.name)).not.toContain('originA');
  expect(c.uses.map(use=>use.name)).toEqual(expect.arrayContaining(['originA','originB','shared','tail']));
  expect(c.uses.filter(use=>use.name==='shared').map(use=>use.scope)).toHaveLength(2);
  expect(new Set(c.uses.filter(use=>use.name==='shared').map(use=>use.scope)).size).toBe(2);
  const calls=potentialStoryCalls(analysis.relations,target('A'),true);
  expect(calls.filter(call=>call.from.id==='A'&&call.to.id==='C')).toHaveLength(2);
  expect(calls.filter(call=>call.from.id==='D'&&call.to.id==='C')).toHaveLength(1);
  expect(calls.map(call=>call.to.id)).not.toContain('B');
});

it('exposes return declarations but never promotes isolated child locals into the caller candidates',()=>{
  const parent={...story('A',[],'parentFlag'),nodes:[
    ...story('A',[],'parentFlag').nodes,
    {id:'card',type:'click',interaction:{kind:'entryCard',card:{request:{entryId:'startB',entryType:'active',owner:null,intent:'card'},continuation:{returnFlags:['returned']}}}},
  ]};
  const child={...story('B',[],'childOnly'),nodes:[
    ...story('B',[],'childOnly').nodes,
    {id:'return-write',type:'operation',action:{kind:'localFlag',op:'set',name:'returned',value:true}},
    {id:'remove',type:'operation',action:{kind:'localFlag',op:'remove',name:'childOnly'}},
  ]};
  const analysis=buildAuthorStoryAnalysis('mod',[source('mod',[],[
    record('stories',parent),record('stories',child),record('activeStories',entry('startA','A')),record('activeStories',entry('startB','B')),
  ])],[]);
  const state=createStoryEditorState();state.authorRelations=analysis;
  const target=analysis.resolve({kind:'story',id:'A'}).target!;
  const catalog=buildStoryFlagCatalog(state,analysis.relations,target,true,true);
  expect(catalog.uses).toContainEqual(expect.objectContaining({name:'returned',usage:'return',available:true,source:expect.objectContaining({id:'A'})}));
  expect(catalog.uses).toContainEqual(expect.objectContaining({name:'returned',usage:'write',available:false,source:expect.objectContaining({id:'B'})}));
  expect(catalog.uses).toContainEqual(expect.objectContaining({name:'childOnly',usage:'remove',available:false}));
  expect(catalog.uses.filter(use=>use.name==='childOnly').every(use=>!use.available)).toBe(true);
  const childCatalog=buildStoryFlagCatalog(state,analysis.relations,analysis.resolve({kind:'story',id:'B'}).target!,true);
  expect(childCatalog.uses.map(use=>use.name)).not.toContain('parentFlag');
  const childTarget=analysis.resolve({kind:'story',id:'B'}).target!;
  expect(storyFlagHasReturnContract(analysis.relations,childTarget,'returned')).toBe(true);
  expect(storyFlagHasReturnContract(analysis.relations,childTarget,'childOnly')).toBe(false);
});

it('resolves author declarations without scanning generic mention index, reusing frozen Story references between accepted revisions',()=>{
  const a=freezeDocument(story('A',['B'])) as ReturnType<typeof story>;
  const b=freezeDocument(story('B',[],'stable')) as ReturnType<typeof story>;
  const owner=source('mod',[],[record('stories',a),record('stories',b)]);
  const index=vi.spyOn(referenceModule,'createReferenceIndex');
  const collect=vi.spyOn(referenceRules,'collectDefinitionReferences');
  try{
    const analysis=buildAuthorStoryAnalysis('mod',[owner],[]);
    expect(analysis.resolve({kind:'story',id:'B'}).target?.recordId).toBe('mod');
    expect(index).not.toHaveBeenCalled();
    const baseline=collect.mock.calls.length;
    expect(baseline).toBeGreaterThanOrEqual(2);
    const changed=freezeDocument({...a,name:'new display'}) as ReturnType<typeof story>;
    buildAuthorStoryAnalysis('mod',[source('mod',[],[record('stories',changed),record('stories',b)])],[]);
    expect(index).not.toHaveBeenCalled();
    expect(collect.mock.calls.length).toBe(baseline+1);
    const lookup=createAuthoringProjectIndex([{recordId:owner.recordId,label:owner.label,revision:owner.revision,project:owner.project!}])!;
    expect(lookup.resolveReference('mod',['stories'],'A').kind).toBe('unique');
    expect(index).not.toHaveBeenCalled();
    void lookup.mentions;void lookup.diagnostics;
    expect(index).toHaveBeenCalledTimes(1);
  }finally{collect.mockRestore();index.mockRestore();}
});

it('historical Story displays only its own direct references and local flag uses; only own node locators are active',()=>{
 const rows=[record('stories',story('A',['B'],'oldLocal')),record('stories',story('B',['C'],'foreignFlag')),record('stories',story('C')),record('stories',story('X',['A']))];
 const analysis=buildAuthorStoryAnalysis('mod',[source('mod',[],rows)],[select('A','stories',story('A',['B'],'oldLocal'))]);
 const state=Object.assign(createStoryEditorState(),{historical:true as const,authorRelations:analysis,target:{kind:'story' as const,id:'A',recordId:'mod'}});
 const ctx={escapeHtml:(v:unknown)=>String(v).replace(/"/g,'&quot;')} as UIContext;
 const html=renderNeoRelations(ctx,state);
 expect(html).toContain('data-reference-role="call"');
 expect(html).toMatch(/data-reference-role="call"[^>]* disabled/);
 expect(html).toContain('data-reference-role="call-source"');
 expect(html).not.toMatch(/data-reference-role="call-source"[^>]* disabled/);
 expect(html.match(/data-reference-role="call"/g)).toHaveLength(1);
 expect(html).not.toContain('data-reference-role="incoming"');
 const flags=renderNeoFlagCatalog(ctx,state);
 expect(flags).toContain('oldLocal');
 expect(flags).not.toContain('foreignFlag');
});
