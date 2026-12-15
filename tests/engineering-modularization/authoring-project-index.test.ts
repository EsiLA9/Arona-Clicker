import { sameResource, sameDeclaration } from '../../src/data-services/authoring/definition-catalog';
import { expect, it } from 'vitest';
import { createAuthoringProjectIndex } from '../../src/data-services/authoring/authoring-project-index';
import { readProject } from '../../src/data-services/datapack/project-source';
import { FolderPackSource } from '../../src/data-services/datapack/source';
import { parseFragmentValue } from '../../src/data-services/datapack/fragment-parser';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import bundledBaseManifest from '../../src/arona-clicker/content/base-pack/datapack.json';

const encoder = new TextEncoder();
async function project(recordId: string, modName: string, files: Record<string, unknown>, dependencies: string[] = []) {
  return readProject(new FolderPackSource(Object.entries({
    'datapack.json': { modName, name: modName, version: '1.0.0', dependencies }, ...files,
  }).map(([path, value]) => ({ path, read: async () => encoder.encode(JSON.stringify(value)) }))));
}

it('resolves bundled base references and still reports a missing drop item', async () => {
  const itemId = 'base:item:removed_from_test';
  const [first, ...remaining] = defaultDatapack.dropTables!;
  const content = { ...defaultDatapack, dropTables: [
    { ...first, entries: [...first.entries, { itemId, min: 1, max: 1, weight: 1 }] },
    ...remaining,
  ] };
  const base = await project('base-editing', 'base', { 'datapack.json': bundledBaseManifest, 'content.json': content });
  expect(base.status).toBe('complete');
  const index = createAuthoringProjectIndex([{ recordId: 'base-editing', revision: 1, label: 'base 编辑副本', project: base }])!;
  const issues = index.referenceDiagnostics('base-editing');
  expect(issues.map(issue => [issue.reference.value, issue.reference.status, issue.reference.targetKinds]))
    .toEqual([[itemId, 'missing', ['items']]]);
  const table = index.candidates('dropTables', first.id)[0].declaration;
  const outgoing = index.references(table, 'out').outgoing;
  expect(outgoing).toContainEqual(expect.objectContaining({
    value: first.guaranteed![0].itemId, status: 'resolved', targetKinds: ['items'],
    source: expect.objectContaining({ source: expect.objectContaining({ documentPointer: '/dropTables/0/guaranteed/0/itemId' }) }),
  }));
});

it('searches current project definitions by display, table, and physical file and keeps reference addresses', async () => {
  const stories = await project('story-pack', 'story-pack', {
    'story/one.json': { stories: [{ id: 'story-pack:story:welcome', name: '欢迎剧情', startContext: { type: 'area', areaId: 'base:area:school' }, nodes: [], stages: {} }],
      activeStories: [{ id: 'story-pack:activestory:welcome', storyId: 'story-pack:story:welcome', availableInits: [],
        triggerCondition: { type: 'AND', conditions: [] }, activation: { kind: 'active' } }] },
  }, ['base']);
  const duplicate = await project('other-pack', 'other-pack', {
    'copy.json': { stories: [{ id: 'story-pack:story:welcome', name: '重复声明', startContext: { type: 'area', areaId: 'base:area:school' }, nodes: [], stages: {} }] },
  });
  const index = createAuthoringProjectIndex([
    { recordId: 'story-record', revision: 3, label: 'Story 编辑副本', project: stories },
    { recordId: 'other-record', revision: 8, label: '另一编辑副本', project: duplicate },
  ])!;
  const byFile = index.search('story/one.json');
  expect(byFile.map(row => [row.recordId, row.revision, row.declaration.record.table, row.declaration.record.source.path]))
    .toContainEqual(['story-record', 3, 'stories', 'story/one.json']);
  expect(index.search('欢迎剧情')[0]?.declaration.state).toBe('unique');
  const source = byFile.find(row => row.declaration.record.table === 'activeStories')!;
  const outgoing = index.references({ packageRef: source.declaration.packageRef, occurrenceId: source.declaration.occurrenceId }, 'out').outgoing;
  expect(outgoing).toContainEqual(expect.objectContaining({ value: 'story-pack:story:welcome', status: 'ambiguous',
    source: expect.objectContaining({ source: expect.objectContaining({ path: 'story/one.json', documentPointer: '/activeStories/0/storyId' }) }) }));
  expect(index.coverage.missingDependencies).toContain('base');
});

it('keeps legacy Entry declarations at their source and does not infer converted references', async () => {
  const entry = { id: 'demo:passivestory:legacy', storyId: 'demo:story:start', type: 'passive',
    owner: 'demo:character:owner', weight: 1, repeatable: false, pushAfterStory: 'demo:story:before' };
  const fragment = { passiveStories: [entry] };
  expect(() => parseFragmentValue('story/entries.json', fragment))
    .toThrow('[story/entries.json] passiveStories[0] 不符合当前 Entry 格式：demo:passivestory:legacy.type 非法');
  expect(fragment).toEqual({ passiveStories: [entry] });
  const raw = await project('demo', 'demo', { 'story/entries.json': fragment });
  expect(raw.status).toBe('incomplete');
  const declaration = raw.definitions.find(row => row.table === 'passiveStories');
  expect(declaration).toMatchObject({ value: entry, source: { path: 'story/entries.json', documentPointer: '/passiveStories/0' } });
  expect(declaration?.value).not.toHaveProperty('activation');
  const index = createAuthoringProjectIndex([{ recordId: 'demo', revision: 1, label: 'demo', project: raw }])!;
  const source = index.search(entry.id)[0].declaration;
  const outgoing = index.references({ packageRef: source.packageRef, occurrenceId: source.occurrenceId }, 'out').outgoing;
  expect(outgoing.some(reference => reference.value === entry.pushAfterStory)).toBe(false);
});

it('re-resolves a reference from an unchanged declaration when its target file disappears', async () => {
  const identity = (name: string) => ({ name, version: '1.0.0' });
  const areaId = 'world:area:harbor';
  const stories = await project('stories', 'stories', {
    'identity.json': identity('stories'),
    'story/arrival.json': { stories: [{ id: 'stories:story:arrival', name: 'Arrival', startContext: { type: 'area', areaId }, nodes: [] }] },
  }, ['world']);
  const before = await project('world', 'world', { 'identity.json': identity('world'), 'area.json': { areas: [{ id: areaId, name: 'Harbor' }] } });
  const after = await project('world', 'world', { 'identity.json': identity('world') });
  const link = (world: typeof before) => {
    const index = createAuthoringProjectIndex([
      { recordId: 'story', revision: 0, label: 'Story', project: stories },
      { recordId: 'world', revision: world === before ? 1 : 2, label: 'World', project: world },
    ])!;
    return index.references(index.candidates('stories', 'stories:story:arrival')[0].declaration, 'out')
      .outgoing.find(reference => reference.value === areaId);
  };
  expect(link(before)?.status).toBe('resolved');
  expect(link(after)?.status).toBe('missing');
});

it('relocates by source and table without treating an alias or a duplicate as a writable row', async () => {
  const key = 'a:story:one';
  const identity = {recordId:'record',table:'stories',key};
  expect(sameDeclaration(identity, {...identity})).toBe(true);
  expect(sameDeclaration(identity, {...identity,recordId:'overlay'})).toBe(false);
  expect(sameResource(identity, {...identity,recordId:'overlay'})).toBe(true);
  expect(sameResource({...identity,table:'activeStories'}, {...identity,table:'passiveStories'})).toBe(false);
  for (const path of ['old.json','old.json','moved.json']) {
    const input = await project('record','a',{[path]:{stories:[{id:key}]}});
    const index = createAuthoringProjectIndex([{recordId:'record',revision:2,label:'a',project:input}])!;
    expect(index.resolve(identity)).toMatchObject({kind:'unique',row:{declaration:{record:{source:{path}}}}});
    expect(index.resolve({...identity,recordId:'b'}).kind).toBe('missing');
  }
  const input = await project('record','a',{'a.json':{stories:[{id:key},{id:key}],activeStories:[{id:key}],passiveStories:[{id:key}]}});
  const index = createAuthoringProjectIndex([{recordId:'record',revision:3,label:'a',project:input}])!;
  expect(index.resolve(identity).kind).toBe('ambiguous');
  expect(index.resolve({...identity,table:'storyEntries'}).kind).toBe('ambiguous');
  expect(index.resolve({...identity,table:'activeStories'}).kind).toBe('unique');
});
