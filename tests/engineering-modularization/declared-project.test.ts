import { createReferenceIndex } from '../../src/data-services/authoring/reference-index';
import { readWorkingProject, cachedWorkingProject, buildWorkingPack } from '../../src/data-services/datapack/working-copy';
import { formatProjectDiagnostic } from '../../src/data-services/datapack/project-source';
import { expect, it, vi } from 'vitest';
import JSZip from 'jszip';
import { PassivePoolSystem } from '../../src/arona-clicker/services/economy/passive-pool-system';
import { createDefaultState } from '../../src/arona-clicker/state/state-factory';
import { ConditionSystem } from '../../src/engine/expression/condition-system';
import { Registry } from '../../src/data-services/registry/registry';
import { FolderPackSource, ZipPackSource } from '../../src/data-services/datapack/source';
import { parsePack } from '../../src/data-services/datapack/pack-parser';
import { readProject } from '../../src/data-services/datapack/project-source';
import { generateAuthorFiles, prepareRuntimeImport } from '../../src/data-services/datapack/pack-authoring-source';
import { buildReleasePack } from '../../src/data-services/datapack/pack-release';
import { createDefinitionCatalog } from '../../src/data-services/authoring/definition-catalog';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';

const identity = { formatVersion: 2 as const, name: 'test', version: '1', modName: 'test', dependencies: [] };
const metadata = { id: 'test', sourceKind: 'editing' as const, importedAt: 1 };
const entry = (id: string) => ({ id, storyId: defaultDatapack.passiveStories[0].storyId, availableInits: [],
  activation: { kind: 'random', weight: 1, repeatable: true },triggerCondition:{ type:'AND',conditions:[] } });
const story=(id:string)=>({id,name:id,startContext:{type:'area',areaId:defaultDatapack.areas[0].id},stages:{},nodes:[]});
const keys = ['z', 'm', 'a'].map(id => 'test:passivestory:' + id);
const encode = (value: unknown) => typeof value === 'string' ? value : JSON.stringify(value);

function input(files: Record<string, unknown>, order = {}, definitions = Object.keys(files)) {
  const all = { 'datapack.json': { ...identity, order, definitions }, ...files };
  return new FolderPackSource(Object.entries(all).reverse().map(([path, value]) => ({
    path, read: async () => new TextEncoder().encode(encode(value)),
  })), true);
}

it('preserves actual pool picks and ordinals through regrouping and reversed ZIP enumeration', async () => {
  const [z, m, a] = keys.map(entry);
  const order = { passiveStories: keys };
  const first = input({ 'a.json': { passiveStories: [m, a] }, 'b.json': { passiveStories: [z] } }, order);
  const zip = new JSZip();
  const moved = input(Object.fromEntries([a, m, z].map(row => ['new/' + row.id.slice(-1) + '.json', { passiveStories: [row] }])), order);
  for (const file of await moved.list()) zip.file(file.path, await file.read());
  const last = input({ 'all.json': { passiveStories: [a, z, m] } }, order);
  const positions: string[] = [];
  for (const source of [first, new ZipPackSource(await JSZip.loadAsync(await zip.generateAsync({ type: 'uint8array' }))), last]) {
    const project = await readProject(source);
    const pack = await parsePack(source);
    expect(project).toMatchObject({ status: 'complete', datapack: pack.datapack });
    expect(project.definitions.map(r => [r.key, r.ordinal])).toEqual(keys.map((key, i) => [key, i]));
    positions.push(project.definitions[1].occurrenceId);
    const registry = new Registry();
    registry.load(defaultDatapack);
    registry.load(pack.datapack);
    const pools = new PassivePoolSystem(registry, new ConditionSystem());
    expect(pools.pickPath(createDefaultState(),row=>keys.includes(row.id),{random:()=>0.5})?.entryId).toBe(keys[1]);
  }
  expect(new Set(positions).size).toBe(3);
});

it('preserves extras pointers, natural keys, raw fields and ignores unselected JSON', async () => {
  const chosen={extras:{'a/~':{t:'int',v:2}},resourceDefinitions:[{resourceId:'n',label:'New'}],stories:[story('z')]};
  const files={'x.json':chosen,'y.json':{stories:[story('a')]},'draft.json':'{','.datapack-layout':'{'};
  const order={resourceDefinitions:['n']};
  const paths=['x.json','y.json'];
  const source=input(files,order,paths);
  const project=await readProject(source);
  expect(project.definitions.find(d=>d.table==='extras')?.source.documentPointer).toBe('/extras/a~1~0');
  expect(createDefinitionCatalog(project).candidates('resourceDefinitions','n')).toHaveLength(1);
  expect((await parsePack(source)).datapack.stories.map(s=>s.id)).toEqual(['a','z']);
  const unknown=input({...files,'x.json':{...chosen,future:true}},order,paths);
  const repair=await readProject(unknown);
  expect(repair.files.find(f=>f.path==='x.json')?.raw?.future).toBe(true);
  expect(repair.diagnostics).toMatchObject([{code:'shape.unknown-field',path:'x.json',documentPointer:'/future'}]);
  await expect(parsePack(unknown)).rejects.toMatchObject({diagnostics:repair.diagnostics.map(({packageRef:_ref,...issue})=>issue)});
});

it('keeps every conflicting declaration and rejects invalid order and scope', async () => {
  const repeated={gearConfig:defaultDatapack.gearConfig,extras:{a:{t:'int',v:1}},passiveStories:[entry('x')]};
  const source = input({ 'a.json': repeated, 'b.json': repeated }, { passiveStories: ['y', 'y'], stories: [] });
  const result = await readProject(source);
  expect(result.definitions).toHaveLength(6);
  const duplicates = result.diagnostics.filter(d => d.code === 'key.duplicate');
  expect(duplicates).toHaveLength(3);
  for (const issue of duplicates) expect(issue).toMatchObject({ path: 'b.json', related: [{ path: 'a.json' }] });
  expect(result.diagnostics.map(d => d.code)).toEqual(expect.arrayContaining([
    'order.unknown', 'order.missing', 'order.duplicate', 'order.unsupported',
  ]));
  await expect(parsePack(source)).rejects.toThrow();
  await expect(parsePack(input({}, {}, ['missing.json']))).rejects.toThrow();
});

it('retains independent failures for inspection, import and publication', async () => {
  const source = input({ 'a.json': '{', 'b.json': { resourceDefinitions:[{label:'Missing key'}],
    passiveStories: [{ ...entry('m'), activation: { kind: 'random', weight: 1 } }, { ...entry('z'), storyId: '' }] } },
    { passiveStories: ['z', 'm'] });
  const project = await readProject(source);
  const expected = [
    { path: 'a.json', code: 'document.invalid' },
    { path: 'b.json', code: 'entry.invalid', documentPointer: '/passiveStories/0/activation/repeatable' },
    { path: 'b.json', code: 'entry.storyId', documentPointer: '/passiveStories/1/storyId' },
    { path: 'b.json', code: 'key.required', documentPointer: '/resourceDefinitions/0/resourceId' },
  ];
  expect(project.diagnostics).toMatchObject(expected);
  expect(project).not.toHaveProperty('datapack');
  await expect(parsePack(source)).rejects.toMatchObject({ diagnostics: expected });
  const kept = await Promise.all((await source.list()).map(async file => ({
    path: file.path, kind: 'json' as const, bytes: new Blob([new Uint8Array(await file.read())]),
  })));
  await expect(buildReleasePack({ ...metadata, manifest: identity, datapack: defaultDatapack, images: [] },
    { kept, decisions: [], excluded: [] })).rejects.toMatchObject({ diagnostics: expected });
});

it('rebuilds full Base from a generated manifest and a split release', async () => {
  const files = await generateAuthorFiles({ ...metadata, manifest: { ...identity, modName: 'base' },
    datapack: defaultDatapack, images: [] });
  const { parsed } = await prepareRuntimeImport(new Blob(), files);
  expect(parsed.datapack.passiveStories).toEqual(defaultDatapack.passiveStories);
  const manifest = { ...parsed.manifest, definitions: ['second.json', 'first.json'] };
  const { passiveStories, ...rest } = defaultDatapack;
  const split = [manifest, { passiveStories: passiveStories.slice(10) }, { ...rest, passiveStories: passiveStories.slice(0, 10) }];
  const kept = ['datapack.json', ...manifest.definitions].map((path, i) => ({
    path, kind: 'json' as const, bytes: new Blob([JSON.stringify(split[i])]),
  }));
  const draft = { path: 'unlisted.json', kind: 'json' as const, bytes: new Blob(['{']) };
  const release = await buildReleasePack({ ...metadata, ...parsed }, { kept: [...kept, draft], decisions: [], excluded: [] });
  expect(release.files).toEqual(kept);
  expect(release.project.status === 'complete' && release.project.datapack.stories).toBe(release.record.datapack.stories);
  const generated = await buildReleasePack({ ...metadata, ...parsed });
  expect(generated.project.manifest?.formatVersion).toBe(2);
  expect(release.record.datapack).toEqual(parsed.datapack);
  expect((await prepareRuntimeImport(new Blob(), release.files)).parsed.datapack).toEqual(parsed.datapack);
});

it('keeps form errors and unbound references on the exact working revision', async () => {
  const manifest = { ...identity, definitions: ['entries.json'], order: { passiveStories: keys } };
  const valid = keys.map(entry);
  const bad = { ...valid[0], activation: { kind: 'random', weight: 1 } };
  const old = { originalId: 'id', recordId: 'id', source: 'generated' as const, revision: 4, changes: {},
    baseline: [{ path: 'datapack.json', content: encode(manifest) },
      { path: 'entries.json', content: encode({ passiveStories: [bad, ...valid.slice(1)] }) }] };
  const fixed = { ...old, revision: 5, changes: { 'entries.json': encode({ passiveStories: valid }) } };
  const previous = readWorkingProject(old);
  const current = await readWorkingProject(fixed);
  const project = await previous;
  const refs = createReferenceIndex(createDefinitionCatalog(project));
  expect(refs.diagnostics).toHaveLength(1);
  const issue = { code: 'entry.invalid', path: 'entries.json', revision: 4,
    documentPointer: '/passiveStories/0/activation/repeatable' };
  expect(refs.diagnostics[0]).toMatchObject(issue);
  expect(formatProjectDiagnostic(refs.diagnostics[0])).toContain('entries.json#/passiveStories/0/activation/repeatable [entry.invalid]');
  await expect(buildWorkingPack(old, { ...metadata, manifest, datapack: defaultDatapack, images: [] }))
    .rejects.toMatchObject({ diagnostics: [issue] });
  expect(cachedWorkingProject(fixed)).toBe(current);
  expect(current.diagnostics).toEqual([]);
  expect(refs.demands).toContainEqual(expect.objectContaining({
    point: expect.objectContaining({ source: expect.objectContaining({ documentPointer: '/passiveStories/0/storyId' }) }),
    request: expect.objectContaining({ scope: 'global', targetKinds: ['stories'], value: valid[0].storyId }),
  }));
});

it('joins concurrent reads independent of completion order and captures real image bytes', async () => {
  const [z, m, a] = keys.map(entry);
  const files = await input({ 'a.json': { passiveStories: [z] }, 'b.json': { passiveStories: [m, a] } },
    { passiveStories: keys }).list();
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  const completed: string[] = [];
  const delayed = files.map(file => ({ path: file.path, read: async () => {
    if (file.path === 'a.json') await wait;
    const bytes = await file.read();
    if (file.path === 'b.json') release();
    completed.push(file.path);
    return bytes;
  } }));
  delayed.push({ path: 'assets/icon.png', read: async () => new Uint8Array([1, 2, 3]) });
  const pack = await parsePack(new FolderPackSource(delayed));
  expect(completed.slice(0, 3)).toEqual(['datapack.json', 'b.json', 'a.json']);
  expect(pack.datapack.passiveStories.map(row => row.id)).toEqual(keys);
  expect(pack.images).toEqual([{ path: 'assets/icon.png', url: 'data:image/png;base64,AQID' }]);
});

it('rejects malformed or repeated selection without promoting nearby drafts', async () => {
  const files = { 'ok.json': {stories:[story('ok')]}, 'unused.json': '{' };
  const repeated = await readProject(input(files, {}, ['ok.json', 'ok.json']));
  expect(repeated.diagnostics).toMatchObject([{ code: 'scope.invalid', documentPointer: '/definitions/1' }]);
  expect(repeated.definitions).toHaveLength(1);
  await expect(parsePack(input(files, { stories: 4 }))).rejects.toMatchObject({
    diagnostics: [{ code: 'manifest.invalid' }],
  });
});
