import { bindPreparedContent, buildContent, compiledProject } from '../../src/data-services/datapack/content-build';
import { buildReleaseContent, buildReleasePack, releasePackReport } from '../../src/data-services/datapack/pack-release';
import { expect, it } from 'vitest';
import { createAuthoringProjectIndex, type AuthoringProjectSource } from '../../src/data-services/authoring/authoring-project-index';
import { FolderPackSource } from '../../src/data-services/datapack/source';
import { readProject } from '../../src/data-services/datapack/project-source';
import { usesManifestOrder, declarationKey } from '../../src/data-services/datapack/declarations';
import { Registry } from '../../src/data-services/registry/registry';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';

async function source(modName: string, data: Record<string, unknown[]> = {}, dependencies: string[] = [], recordId = modName) {
  const order = Object.fromEntries(Object.entries(data).filter(([key]) => usesManifestOrder(key))
    .map(([key, values]) => [key, [...new Set(values.map(value => declarationKey(key, value)))]]));
  const manifest = { formatVersion: 2, modName, name: modName, version: '1', dependencies, definitions: ['defs.json'], order };
  const source = new FolderPackSource([manifest, data].map((value, i) => ({
    path: i ? 'defs.json' : 'datapack.json', read: async () => new TextEncoder().encode(JSON.stringify(value)),
  })), true);
  return { recordId, revision: 1, label: modName, project: await readProject(source) };
}
const link = (...sources: AuthoringProjectSource[]) => createAuthoringProjectIndex(sources, 'link')!;
const id = 'left:area:place';
const spot = (id:string,areaId:string) => ({id,areaId,name:'Shop',description:'',purchaseOptions:[],tags:[]});
const area = (n: number) => ({ id, initId: defaultDatapack.inits[n].id, name: 'Area', description: '', defaultSpots: [], adjacentAreaIds: [] });

it('selects the last legal override, preserving catalog history and a single parent', async () => {
  const left = await source('left', { areas: [area(0)] });
  const right = await source('right', { areas: [area(1)] });
  const consumer = await source('third', { spots: [spot('third:spot:shop',id)] });
  for (const list of [[left, right], [right, left], [left]]) {
    const index = link(consumer, ...list);
    const chain = index.link!.chain('areas', id);
    expect(chain.map(row => index.address(row)?.recordId)).toEqual(list.map(row => row.recordId));
    const winner = chain[chain.length - 1];
    expect(index.link!.reason.get(winner)).toBe('effective');
    const from = index.candidates('spots')[0].declaration;
    const edge = index.references(from).outgoing.find(row => row.value === id)!;
    expect(edge.status).toBe('resolved');
    expect(edge.candidates[0].declaration).toBe(winner);
    expect(index.references(winner).incoming[0].sourceDeclaration).toBe(from);
    expect(index.references(winner).incoming[0].source.source.documentPointer).toBe('/spots/0/areaId');
    for (const shadow of chain.slice(0, -1)) {
      expect(index.link!.reason.get(shadow)).toBe('overridden');
      expect(index.references(shadow)).toEqual({ incoming: [], outgoing: [] });
    }
    const registry = new Registry();
    registry.load(defaultDatapack);
    for (const { project } of list) {
      if (project.status !== 'complete') throw Error('invalid fixture');
      registry.load(project.datapack);
    }
    expect(registry.areas.get(id)).toEqual(winner.record.value);
    expect(defaultDatapack.inits.flatMap(init => registry.areasOfInit(init.id)).filter(key => key === id)).toEqual([id]);
  }
  const duplicate = await source('right', { areas: [area(0), area(1)] });
  const invalid = link(left, duplicate, consumer);
  expect(invalid.link!.problems.map(p => p.code)).toContain('declaration.conflict');
  expect(invalid.link!.chain('areas', id).some(row => invalid.link!.effective.has(row))).toBe(false);
});

it('distinguishes missing keys, unavailable dependencies, conflicts and cycles from content links', async () => {
  const user = await source('user', { spots: [spot('shop',id)] }, ['left']);
  const target = await source('left', { areas: [area(0)] });
  const status = (index: ReturnType<typeof link>) => index.references(index.candidates('spots')[0].declaration).outgoing[0].status;
  expect(status(link(user, target))).toBe('resolved');
  expect(status(link(user, await source('left')))).toBe('missing');
  expect(status(link(user))).toBe('unverified');
  expect(link(user).link!.problems[0].code).toBe('dependency.missing');
  expect(link(user, await source('left', {}, ['user'])).link!.problems[0].code).toBe('dependency.cycle');
  expect(link(target, await source('left',{},[],'left-other-record')).link!.problems[0].code).toBe('mod.conflict');
  const override = await source('top', { areas: [area(1)] }, ['left']);
  expect(link(override, target).link!.chain('areas', id)[1].packageRef).toBe(override.project.packageRef);
  const stories = await source('story', { stories: ['a','b'].map((id, i) => ({
    id,name:id,startContext:{type:'area',areaId:defaultDatapack.areas[0].id},
    nodes:[{id:'transfer',type:'transfer',transfer:{mode:'goto',storyId:i ? 'a':'b'}}],
  })) });
  const index = link(stories);
  expect(index.link!.problems).toEqual([]);
  for (const { declaration } of index.candidates('stories')) {
    const edges = index.references(declaration);
    const transfer=edges.outgoing.find(edge=>edge.source.source.documentPointer?.endsWith('/transfer/storyId'))!;
    expect(transfer.status).toBe('resolved');
    expect(edges.incoming[0].sourceDeclaration).toBe(transfer.candidates[0].declaration);
  }
});

it('checks and prepares the same pinned candidates without writing to the running world', async () => {
  const base = { id: 'base', manifest: { modName: 'base', version: '1', name: 'base', dependencies: [] },
    datapack: defaultDatapack, sourceKind: 'bundle' as const, importedAt: 0, images: [] };
  const check = buildContent([{ record: base }], 'check');
  expect(check.kind, check.report.problems.join('\n')).toBe('inspected');
  expect(check).not.toHaveProperty('registry');
  const prepared = buildContent([{ record: base }], 'prepare');
  expect(prepared.kind).toBe('prepared');
  expect(prepared.report.counts).toMatchObject({ links: 1, candidates: 1, writes: 0 });
  if (prepared.kind !== 'prepared') throw Error('no candidate');
  const registry = new Registry();
  bindPreparedContent(prepared.content, registry);
  const invalid = { ...base, manifest: { ...base.manifest, dependencies: ['absent'] } };
  const blocked = buildContent([{ record: invalid }], 'prepare');
  expect(blocked.kind).toBe('blocked');
  expect(blocked.report.counts.candidates).toBe(0);
  expect(blocked).not.toHaveProperty('registry');
  expect(registry.areas.size).toBe(defaultDatapack.areas.length);
  const inspect = buildContent([{ record: invalid }], 'inspect');
  expect(inspect.kind).toBe('inspected');
  expect(inspect.report.counts.candidates).toBe(0);
  expect(inspect.report.problems).toEqual(blocked.report.problems);
});

it('recomputes selected scope, reports an excluded target and rejects absent image bytes', async () => {
  const modName = 'test';
  const manifest = { formatVersion: 2 as const, name: modName, modName, version: '1', dependencies: [],
    definitions: ['ref.json', 'items.json'], order: { items: ['test:item:x'] } };
  const record = { manifest, id: 'test', sourceKind: 'editing' as const, importedAt: 0, images: [], datapack: defaultDatapack };
  const files = [manifest, { dropTables: [{ id: 'test:droptable:t', maxRolls:1,entries: [{ itemId: 'test:item:x',min:1,max:1,weight:1 }] }] },
    { items: [{ id: 'test:item:x',name:'Item',description:'',rarity:'common',type:'key',maxStack:1 }] }].map((value, i) => ({
      path: ['datapack.json', ...manifest.definitions][i], kind: 'json' as const, bytes: new Blob([JSON.stringify(value)]),
    }));
  const output = await buildReleasePack(record, { kept: files.slice(0, 2), excluded: files.slice(2), decisions: [] });
  expect(output.project.counts).toEqual({ enumerations: 1, byteReads: 2, decodes: 2, objectReads: 0 });
  expect(output.record.manifest.definitions).toEqual(['ref.json']);
  expect(output.record.manifest.order).toEqual({});
  await expect(buildReleaseContent([{ ...output, info: releasePackReport(record) }], record.id))
    .rejects.toThrow(/ref.json#.*items.json 已排除/);
  const incomplete = buildContent([{ record: { ...record, manifest: { ...manifest, icon: 'assets/missing.svg' } } }], 'check');
  expect(incomplete.report.problems[0]).toContain('assets/missing.svg');
  expect(incomplete.kind).toBe('blocked');
});

it('does not build a project report about values that the runtime would not bind', () => {
  const datapack = structuredClone(defaultDatapack);
  const record = { id: 'base', manifest: { modName: 'base', version: datapack.version, name: datapack.name, dependencies: [] },
    datapack, sourceKind: 'bundle' as const, importedAt: 0, images: [] };
  const project = structuredClone(compiledProject(record));
  const row = project.definitions.find(def => def.table === 'spots')!;
  row.value = { ...row.value as object, name: 'report-only replacement' };
  const result = buildContent([{ record, project }], 'prepare');
  expect(result.kind).toBe('blocked');
  expect(result.report.counts.candidates).toBe(0);
  expect(result.report.problems).toContainEqual(expect.stringContaining('声明与实际装载行不符'));
});

it('validates authored resource wallets at their physical declaration, not their display names', async () => {
  const root = { id: 'base', manifest: { modName: 'base', version: '1', name: 'base', dependencies: [] },
    datapack: defaultDatapack, sourceKind: 'bundle' as const, importedAt: 0, images: [] };
  const id = 'pond:resource:droplet';
  const good = await source('pond', { resourceDefinitions: [
    { resourceId: id, label: '券' },
    { resourceId: 'pond:resource:ticket', label: '水滴', wallet: 'Global' },
  ] });
  const toInput = ({ project, recordId }: typeof good) => {
    if (project.status !== 'complete' || !project.manifest) throw Error('Malformed fixture');
    return { record: { ...root, id: recordId, manifest: project.manifest, datapack: project.datapack }, project };
  };
  const result = buildContent([{ record: root }, toInput(good)], 'prepare');
  expect(result.kind, result.report.problems.join('\n')).toBe('prepared');
  if (result.kind !== 'prepared') throw Error('no candidate');
  const registry = new Registry();
  bindPreparedContent(result.content, registry);
  expect(registry.resourceDefinitions.get(id)).toMatchObject({ wallet: 'InitRun' });
  const ticket = 'pond:resource:ticket';
  expect(registry.resourceDefinitions.get(ticket)).toMatchObject({ wallet: 'Global' });
  expect(Object.isFrozen(registry.resourceDefinitions.get(ticket))).toBe(true);
  const isolated = new Registry();
  if (good.project.status !== 'complete') throw Error('Malformed fixture');
  isolated.load({ ...good.project.datapack, resourceDefinitions: [
    { resourceId: id, label: '水滴', wallet: 'Global' },
    { resourceId: ticket, label: '券' },
  ] });
  expect([isolated.resourceWalletOf(id), isolated.resourceWalletOf(ticket)]).toEqual(['Global', 'InitRun']);
  expect([registry.resourceWalletOf(id), registry.resourceWalletOf(ticket)]).toEqual(['InitRun', 'Global']);
  const unresolved = await source('pond', { inits: [{ id: 'pond:init:place', name: 'Pond', description: '',
    defaultAreas: [], purchaseCost: [{ resourceId: id, amount: 1 }],
  }] });
  const blocked = buildContent([{ record: root }, toInput(unresolved)], 'prepare');
  expect(blocked.kind).toBe('blocked');
  expect(blocked.report.problems).toContainEqual(expect.stringContaining('defs.json#/inits/0/purchaseCost/0/resourceId'));
  const duplicated = await source('pond', { resourceDefinitions: [
    { resourceId: id, label: 'first' }, { resourceId: id, label: 'again' },
  ] });
  expect(link(duplicated).link!.problems).toContainEqual(expect.objectContaining({ code: 'declaration.conflict' }));
  const illegal = await source('pond', { resourceDefinitions: [{ resourceId: id, label: '水滴', wallet: 'Init' }] });
  expect(illegal.project.diagnostics).toContainEqual(expect.objectContaining({
    path: 'defs.json', documentPointer: '/resourceDefinitions/0/wallet',
  }));
});

it('accepts only cosmetic missing map-node pictures at the real content adoption boundary',()=>{
  const datapack=structuredClone(defaultDatapack),missing='base:icon(pic):missing-map',bytes='base:icon(pic):missing-map-bytes';
  datapack.pics!.push({id:bytes,src:'zip:images/pmissing.png'});
  datapack.areaMaps!.push({id:'base:area-map:missing-art',name:'Missing art',nodes:[
    {id:'missing',position:{x:0,y:0},appearance:{art:{kind:'picture',picId:missing}}},
    {id:'bytes',position:{x:100,y:0},appearance:{art:{kind:'picture',picId:bytes}}}
  ],edges:[]});
  const record={id:'base',manifest:{formatVersion:2 as const,modName:'base',name:'base',version:'1',dependencies:[],definitions:['content.json']},
    datapack,sourceKind:'bundle' as const,importedAt:0,images:[]};
  const accepted=buildContent([{record}],'prepare');
  expect(accepted.kind,accepted.report.problems.join('\n')).toBe('prepared');
  const map=datapack.areaMaps!.at(-1)!;
  map.background={picId:bytes};
  const blocked=buildContent([{record}],'prepare');
  expect(blocked.kind).toBe('blocked');
  expect(blocked.report.problems.join(' ')).toContain('pmissing.png');
  map.background={picId:missing};
  const missingBackground=buildContent([{record}],'prepare');
  expect(missingBackground.kind).toBe('blocked');
});
