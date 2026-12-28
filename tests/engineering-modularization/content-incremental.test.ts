import { describe, expect, it } from 'vitest';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { createAuthoringProjectIndex, type AuthoringProjectSource } from '../../src/data-services/authoring/authoring-project-index';
import type { CatalogDeclaration } from '../../src/data-services/authoring/definition-catalog';
import type { StoryDef } from '../../src/data-services/contracts/story';
import { buildContent, preparedFacts, type ContentInput } from '../../src/data-services/datapack/content-build';
import { ContentBuildLane, versionedBuildInput, type BuildLaneInput, type BuildLaneOutcome } from '../../src/data-services/datapack/content-build-lane';
import { declarationsForTesting, describeProject } from './incremental-assertions';
import { readProject, type ProjectRead } from '../../src/data-services/datapack/project-source';
import { FolderPackSource } from '../../src/data-services/datapack/source';
import { freezeDocument } from '../../src/data-services/datapack/source-snapshot';

const encode = new TextEncoder();

type Doc = { readonly path: string; readonly value: unknown; readonly revision: string | number };
const doc = (path: string, value: unknown, revision: string | number = 0): Doc => ({ path, value, revision });
const baseArea = 'base:area:schale_main';

function bytes(value: unknown): Uint8Array {
  return encode.encode(typeof value === 'string' ? value : JSON.stringify(value));
}
function sourceOf(id: string, docs: readonly Doc[], options?: {
  epoch?: string; manifestRevision?: number; fixed?: boolean; read?: (path: string) => void;
  definitions?: string[]; order?: Record<string, string[]>; dependencies?: string[];
}): BuildLaneInput {
  const manifest = doc('datapack.json', {
    formatVersion: 2, modName: id, name: id, version: '1',
    dependencies: options?.dependencies ?? [], order: options?.order ?? {},
    definitions: options?.definitions ?? docs.map(file => file.path),
  }, options?.manifestRevision ?? 0);
  const all = [manifest, ...docs];
  const files = all.map(file => ({ path: file.path, fileRevision: file.revision }));
  const entries = all.map(({path,value}) => ({
    path, read: async () => { options?.read?.(path); return bytes(value); },
  }));
  const source = new FolderPackSource(entries, options?.fixed ?? true);
  const proof = { recordId: id, recordEpoch: options?.epoch ?? 'initial', files };
  return source.fixed ? versionedBuildInput(source, proof) : { source, proof };
}

function result<T>(outcome: BuildLaneOutcome<T>) {
  if (outcome.kind === 'failed') throw outcome.error;
  if (outcome.kind !== 'published') throw new Error('Expected latest publication');
  return outcome;
}

function gate() {
  let resolve!: () => void;
  const wait = new Promise<void>(r => { resolve = r; });
  return { wait, resolve };
}

function story(i: number, text = 'a') {
  return {
    id: 'bench:story:s' + i, name: 'Story ' + i, startContext: { type: 'area', areaId: baseArea },

    nodes: [{ id: 'line', type: 'talklet', content: { kind: 'narration', text } }],
  } satisfies StoryDef;
}

describe('0574: author build snapshot reuse and publication', () => {
  it('reads only changed bytes with a proven new file vector, even after rehydrating the whole source', async () => {
    const lane = new ContentBuildLane<ProjectRead>();
    const read: string[] = [];
    const definitions = Array.from({ length: 1000 }, (_, i) =>
      doc('stories/s' + i + '.json', { stories: [story(i)] }));
    const make = (docs: readonly Doc[], epoch = 'initial') =>
      sourceOf('bench', docs, { epoch, dependencies: ['base'], read: path => read.push(path) });
    const build = ([snapshot]: Parameters<Parameters<typeof lane.run>[0]['build']>[0]) => readProject(snapshot, false);
    try {
      const first = result(await lane.run({ inputs: [make(definitions)], build }));
      expect(first.reusedDocuments).toBe(0);
      expect(first.value.counts).toMatchObject({ byteReads: 1001, decodes: 1001 });
      expect(first.value.status).toBe('complete');
      expect(lane.retainedDocuments).toBe(1001);
      expect(read).toHaveLength(1001);

      const next = definitions.map((datum, i) => i === 7 ? doc(datum.path, { stories: [story(7, 'b')] }, 1)
        : { ...datum, value: structuredClone(datum.value) });
      read.length = 0;
      const warm = result(await lane.run({ inputs: [make(next)], build }));
      expect(warm.reusedDocuments).toBe(1000);
      expect(warm.value.counts).toMatchObject({ byteReads: 1, decodes: 1 });
      expect(read).toEqual([next[7].path]);
      const foundStory = (project: ProjectRead) => project.definitions.find(row => row.key === story(7).id)!;
      expect(foundStory(warm.value).value).toEqual(story(7, 'b'));
      expect(foundStory(first.value).value).toEqual(story(7, 'a'));
      expect(foundStory(warm.value).source.packageRef).toBe(warm.value.packageRef);
      expect(foundStory(first.value).source.packageRef).toBe(first.value.packageRef);
      const full = await readProject(make(next).source, false);
      expect(describeProject(warm.value)).toEqual(describeProject(full));

      if (warm.value.status !== 'complete' || !warm.value.manifest) throw new Error('Unexpected fixture diagnostic');
      const check = buildContent([
        { record: {
          id: 'base@' + defaultDatapack.version, datapack: structuredClone(defaultDatapack),
          manifest: { modName:'base', name:defaultDatapack.name, version:defaultDatapack.version, dependencies:[] },
          images:[], sourceKind:'bundle', importedAt:0,
        } },
        { project: warm.value, record: {
          id:'bench@1', manifest:warm.value.manifest, datapack:warm.value.datapack,
          images:[], sourceKind:'folder', importedAt:0,
        } },
      ], 'check');
      expect(check.kind, check.report.problems.join('\n')).toBe('inspected');

      read.length = 0;
      const recreated = result(await lane.run({ inputs: [make(definitions, 'recreated')], build }));
      expect(recreated.reusedDocuments).toBe(0);
      expect(foundStory(recreated.value).value).toEqual(story(7, 'a'));
      expect(read).toHaveLength(1001);
    } finally { lane.close(); }
    expect(lane.retainedDocuments).toBe(0);
    expect(lane.current).toBeUndefined();
  });

  it('orders a blocked inspection, dropped middle request, and a fixed release separately', async () => {
    const lane = new ContentBuildLane<ProjectRead>();
    const independent = new ContentBuildLane<ProjectRead>();
    const slowlyRead = gate();
    const oldStarted = gate();
    let cleanups = 0, skippedCalls = 0;
    const data = sourceOf('bench', [doc('a.json', { stories: [story(7)] })]);
    const slow = lane.run({ inputs: [data], build: async ([snapshot], signal) => {
      const project = await readProject(snapshot, false);
      oldStarted.resolve();
      try { await slowlyRead.wait; return project; }
      finally { if (signal.aborted) cleanups++; }
    } });
    try {
      await oldStarted.wait;
      const superseded = lane.run({ inputs: [data], build: ([snapshot]) => {
        skippedCalls++;
        return readProject(snapshot, false);
      } });
      const bad = sourceOf('bench', [doc('a.json', '{', 1)]);
      const head = lane.run({ inputs: [bad], build: ([snapshot]) => readProject(snapshot, false) });
      expect(lane.current).toBeUndefined();
      expect(await superseded).toEqual({ kind:'obsolete' });
      const released = result(await independent.run({ inputs:[data], build: ([snapshot]) => readProject(snapshot, false) }));
      expect(released.value.status).toBe('complete');
      slowlyRead.resolve();
      expect(await slow).toEqual({ kind:'obsolete' });
      const latest = result(await head);
      expect(latest.value.status).toBe('incomplete');
      expect(lane.current?.value).toBe(latest.value);
      expect(lane.current?.value.diagnostics).toMatchObject([{ code:'document.invalid', path:'a.json' }]);
      expect(cleanups).toBe(1);
      expect(skippedCalls).toBe(0);
      expect(independent.current?.value).toBe(released.value);
    } finally { slowlyRead.resolve(); lane.close(); independent.close(); }
  });

  it('refuses partial, unverified and duplicate revision vectors instead of reusing stale bytes', async () => {
    const lane = new ContentBuildLane<ProjectRead[]>();
    const good = sourceOf('bench', [doc('a.json', { stories: [story(7, 'valid')] })]);
    const build = (snapshots: Parameters<Parameters<typeof lane.run>[0]['build']>[0]) =>
      Promise.all(snapshots.map(snapshot => readProject(snapshot, false)));
    try {
      await lane.run({inputs:[good],build});
      const wrong = sourceOf('bench', [doc('a.json', { stories: [story(7, 'wrong-proof')] })]);
      const incomplete = { ...wrong, proof: { ...wrong.proof!, files: [wrong.proof!.files[0]] } };
      const selected = result(await lane.run({ inputs: [incomplete], build }));
      expect(selected.reusedDocuments).toBe(0);
      expect(selected.value[0].definitions[0].value).toEqual(story(7, 'wrong-proof'));
      expect(lane.retainedDocuments).toBe(0);

      await lane.run({ inputs: [good], build });
      const swappedSource = result(await lane.run({ inputs: [{ source: wrong.source, proof: good.proof }], build }));
      expect(swappedSource.reusedDocuments).toBe(0);
      expect(swappedSource.value[0].definitions[0].value).toEqual(story(7, 'wrong-proof'));

      await lane.run({ inputs: [good], build });
      const mutable = sourceOf('bench', [doc('a.json', { stories: [story(7, 'mutable')] })], { fixed: false });
      const second = result(await lane.run({ inputs: [mutable], build }));
      expect(second.reusedDocuments).toBe(0);
      expect(second.value[0].counts).toMatchObject({ enumerations: 2, byteReads: 4, decodes: 2 });
      expect(second.value[0].definitions[0].value).toEqual(story(7, 'mutable'));

      await lane.run({ inputs: [good], build });
      const duplicate = result(await lane.run({ inputs: [good, wrong], build }));
      expect(duplicate.reusedDocuments).toBe(0);
      expect(duplicate.value.map(value => value.definitions[0].value)).toEqual([story(7, 'valid'), story(7, 'wrong-proof')]);
      expect(lane.retainedDocuments).toBe(0);
    } finally { lane.close(); }
  });

  it('drops an otherwise valid result when the final publication guard reenters the lane', async () => {
    const lane = new ContentBuildLane<ProjectRead>();
    const old = sourceOf('bench', [doc('old.json', { stories: [story(7, 'stale')] })]);
    const next = sourceOf('bench', [doc('next.json', { stories: [story(7, 'current')] }, 1)], { manifestRevision:1 });
    const build = ([snapshot]: readonly import('../../src/data-services/datapack/source-snapshot').SourceSnapshot[]) =>
      readProject(snapshot, false);
    let checks = 0;
    let second: ReturnType<typeof lane.run> | undefined;
    try {
      const initial = await lane.run({
        inputs:[old], build,
        stillCurrent: () => {
          if (++checks === 4) second = lane.run({ inputs:[next], build });
          return true;
        },
      });
      expect(initial).toEqual({kind:'obsolete'});
      expect(checks).toBe(4);
      expect(second).toBeDefined();
      const published = result(await second!);
      expect(lane.current?.value).toBe(published.value);
      expect(published.value.definitions[0].value).toEqual(story(7, 'current'));
      expect(lane.retainedDocuments).toBe(2);
    } finally { lane.close(); }
  });

  it('retries a failed canonical read and releases cache ownership on closure', async () => {
    const lane = new ContentBuildLane<ProjectRead>();
    const error = new Error('injected read failure');
    let fail = true;
    const input = sourceOf('bench', [doc('a.json', { stories: [story(7, 'works')] })], {
      read: path => { if (path === 'a.json' && fail) throw error; },
    });
    const build = ([snapshot]: readonly import('../../src/data-services/datapack/source-snapshot').SourceSnapshot[]) =>
      readProject(snapshot, false);
    const reading = gate(), display = gate();
    try {
      const rejected = result(await lane.run({ inputs:[input], build }));
      expect(rejected.value.status).toBe('incomplete');
      expect(lane.retainedDocuments).toBe(1);
      fail = false;
      const accepted = result(await lane.run({ inputs:[input], build }));
      expect(accepted.value.status).toBe('complete');
      expect(accepted.reusedDocuments).toBe(1);
      expect(lane.retainedDocuments).toBe(2);
      const slow = lane.run({inputs:[input], async build(snapshots) {
        const value = await build(snapshots);
        reading.resolve();
        await display.wait;
        return value;
      }});
      await reading.wait;
      const pending = lane.run({inputs:[input],build});
      lane.close();
      expect(lane.retainedDocuments).toBe(0);
      expect(await pending).toEqual({kind:'obsolete'});
      display.resolve();
      expect(await slow).toEqual({kind:'obsolete'});
      expect(lane.current).toBeUndefined();
      expect(lane.retainedDocuments).toBe(0);
      expect(await lane.run({inputs:[input],build})).toEqual({kind:'obsolete'});
    } finally { display.resolve(); lane.close(); }
  });

  it('keeps local templates path-relative without binding old occurrence IDs', async () => {
    const { id:_invalid, ...withoutId } = story(0);
    const shared = freezeDocument({ stories: [{ ...withoutId, name: 'No key' }], extras: { 'a/~': { t:'int', v:2 } } });
    function read(path: string) {
      const source = sourceOf('bench', [doc(path, shared)]);
      return readProject(new FolderPackSource([
        { path: 'datapack.json', read: async () => (await source.source.list())[0].read() },
        { path, read: async () => bytes(shared), readJson: () => shared },
      ], true), false);
    }
    const before = await read('old.json');
    const after = await read('new.json');
    expect(before.diagnostics).toMatchObject([{ code: 'key.required', path: 'old.json', documentPointer:'/stories/0/id' }]);
    expect(after.diagnostics).toMatchObject([{ code: 'key.required', path: 'new.json', documentPointer:'/stories/0/id' }]);
    expect(after.definitions.find(r => r.table === 'extras')?.source).toEqual({
      packageRef: after.packageRef, path: 'new.json', documentPointer: '/extras/a~1~0',
    });
    expect(before.definitions.find(r => r.table === 'extras')?.source.path).toBe('old.json');
    expect(after.packageRef).not.toBe(before.packageRef);
  });
});

it('matches the full linker on deletion, negative dependencies, path changes, broken inputs and reorder', async () => {
  const lane = new ContentBuildLane<AuthoringProjectSource[]>();
  const areaId = 'left:area:door';
  const spotId = 'watcher:spot:letter';
  const validArea = (name: string) => ({ areas: [{
    id: areaId, initId: 'left:init:office', name, description: '', defaultSpots: [],
  }] });
  const leftBase = doc('init.json', { inits: [{ id:'left:init:office', name:'Office', description:'', defaultAreas:[] }] });
  const left = (file: Doc | undefined, manifestRevision = 0) => sourceOf('left', [leftBase, ...(file ? [file] : [])], {
    manifestRevision, order: { inits: ['left:init:office'], ...(file ? { areas:[areaId] } : {}) },
  });
  const right = sourceOf('right', [doc('cover.json', validArea('night'))], { order: { areas:[areaId] } });
  const watch = sourceOf('watcher', [doc('spot.json', { spots:[{ id:spotId, areaId, name:'Letter', description:'',purchaseOptions:[],tags:[] }] })], { order: { spots:[spotId] } });

  const base = left(doc('area.json', validArea('day')));
  const moved = left(doc('area/after.json', validArea('reopened'), 3), 3);
  const broken = left(doc('area.json', '{', 2));
  const frames = [
    { inputs: [base, right, watch], status: 'resolved', winner: 'right', path:'cover.json' },
    { inputs: [right, base, watch], status: 'resolved', winner: 'left', path:'area.json' },
    { inputs: [base, watch], status: 'resolved', winner: 'left', path:'area.json' },
    { inputs: [left(undefined, 1), watch], status: 'missing' },
    { inputs: [moved, watch], status: 'resolved', winner: 'left', path:'area/after.json' },
    { inputs: [broken, watch], status: 'unverified' },
    { inputs: [moved, watch], status: 'resolved', winner: 'left', path:'area/after.json' },
  ] as const;

  try {
    for (const frame of frames) {
      const identify = (project: ProjectRead, i: number) => ({
        recordId: frame.inputs[i].proof!.recordId, label: frame.inputs[i].proof!.recordId, revision: i, project,
      });
      const warm = result(await lane.run({ inputs: frame.inputs,
        async build(pinned) { return (await Promise.all(pinned.map(snapshot => readProject(snapshot, false)))).map(identify); },
      }));
      const full = (await Promise.all(frame.inputs.map(input => readProject(input.source, false)))).map(identify);
      expect(warm.value.map(row => describeProject(row.project))).toEqual(full.map(row => describeProject(row.project)));
      const incremental = createAuthoringProjectIndex(warm.value, 'link')!;
      const plain = createAuthoringProjectIndex(full, 'link')!;
      expect(declarationsForTesting(incremental)).toEqual(declarationsForTesting(plain));
      const loc = incremental.candidates('spots', spotId)[0];
      const outgoing = incremental.references(loc.declaration).outgoing.find(ref => ref.value === areaId);
      expect(outgoing?.status).toBe(frame.status);
      for (const row of incremental.candidates('areas', areaId)) {
        const incoming = incremental.references(row.declaration).incoming;
        expect(incoming).toHaveLength('winner' in frame && row.recordId === frame.winner ? 1 : 0);
      }
      if ('winner' in frame) {
        const winner = outgoing?.candidates[0]?.declaration as CatalogDeclaration;
        expect(incremental.address(winner)?.recordId).toBe(frame.winner);
        expect(winner.record.source.path).toBe(frame.path);
      }
      expect(lane.current?.generation).toBe(warm.generation);
    }
  } finally { lane.close(); }
});

it('does not carry compiled mutable facts or raw field values into another reference report', () => {
  const datapack = structuredClone(defaultDatapack);
  const spot = datapack.spots[0];
  const initialArea = spot.areaId;
  const movedArea = datapack.areas.find(area => area.id !== initialArea)!.id;
  const record = {
    id: 'base@' + datapack.version, datapack,
    manifest: { modName:'base', name:datapack.name, version:datapack.version, dependencies:[] },
    images:[], sourceKind:'bundle' as const, importedAt:0,
  };
  const makeReport = () => buildContent([{record}], 'inspect').report.index!;
  const outgoing = (index: ReturnType<typeof makeReport>) => {
    const location = index.candidates('spots',spot.id)[0];
    return index.references(location.declaration).outgoing.find(row => row.source.path === '$.areaId')!;
  };
  const first = makeReport();
  expect(outgoing(first)).toMatchObject({ status:'resolved', value:initialArea, rawValue:initialArea });
  spot.areaId = movedArea;
  const after = makeReport();
  expect(outgoing(after)).toMatchObject({ status:'resolved', value:movedArea, rawValue:movedArea });
  expect(outgoing(after).candidates[0].declaration?.key).toBe(movedArea);
  expect(outgoing(first)).toMatchObject({ status:'resolved', value:initialArea, rawValue:initialArea });
});

it('retains incomplete source diagnostics without reading physical content for any build purpose', async () => {
  const project = await readProject(sourceOf('damaged', [doc('broken.json', '{')]).source, false);
  if (project.status !== 'incomplete' || !project.manifest) throw new Error('Expected pinned, incomplete project');
  const input: ContentInput = { project, record: {
    id:'damaged@1', manifest:project.manifest, images:[], sourceKind:'folder', importedAt:0,
    get datapack(): never { throw new Error('Incomplete project was materialized'); },
  }};
  for (const purpose of ['inspect','check','prepare','release'] as const) {
    const result = buildContent([input], purpose, input.record.id);
    expect(result.kind).toBe(purpose === 'inspect' ? 'inspected' : 'blocked');
    expect(result.report.sources[0].project).toBe(project);
    expect(result.report.problems.join(' ')).toContain('broken.json');
    expect(result.report.counts).toMatchObject({ links:1, candidates:0, writes:0 });
  }
});

it('0574 seed 574: 100 proof-carrying rebuilds match cold source, canonical link and strict materialization', async () => {
  const seed = 574;
  let entropy = seed;
  const next = () => entropy = (Math.imul(entropy,1664525) + 1013904223) >>> 0;
  const x = 'left:area:desk';
  const y = 'left:area:hall';
  const z = 'right:area:gallery';
  const missing = 'left:area:return';
  const init = 'left:init:reading';
  const watched = 'watcher:spot:record';
  const area = (id:string, name:string) => ({id,initId:init,name,description:'',defaultSpots:[]});
  const fixed = doc('world/init.json',{inits:[{id:init,name:'Reading',description:'',defaultAreas:[y]}]});
  const hall = doc('world/hall.json',{areas:[area(y,'Hall')]});
  const books = Array.from({length:32},(_,i) => doc('library/p'+i+'.json',{items:[{
    id:'left:item:paper-'+i,name:'Paper '+i,description:'',maxStack:9,rarity:'common',type:'material',
  }]}));
  const lane = new ContentBuildLane<ReturnType<typeof buildContent>>();
  type LinkIn = Parameters<Parameters<typeof lane.run>[0]['build']>[0];
  const cursor = { warmReads:0,coldReads:0,warmDecodes:0,coldDecodes:0,peakRetained:0,links:0,validations:0,blocked:0 };
  const times: Array<{ warmMs:number;coldMs:number }> = [];
  const convert = (project:ProjectRead,recordId:string):ContentInput => {
    if (!project.manifest) throw new Error('No manifest for the probe');
    return {project,record:{
      id:recordId,manifest:project.manifest,images:[],sourceKind:'folder',importedAt:0,
      get datapack() {
        if (project.status !== 'complete') throw new Error('Incomplete source must not reach physical materialization');
        return project.datapack;
      },
    }};
  };
  try {
    for(let cycle=0;cycle<10;cycle++) {
      const name = 'Desk '+(next() % 10000);
      const r = cycle * 20 + 80; // nonreused file versions within a given owner epoch
      const leftArea = doc('world/desk.json',{areas:[area(x,name)]},r);
      const moved = doc('world/later/desk.json',{areas:[area(x,name)]},r+4);
      const damaged = doc(moved.path,'{',r+5);
      const repaired = doc(moved.path,moved.value,r+6);
      const found = doc('world/return.json',{areas:[area(missing,'Returned')]},r+7);
      const cover = doc('world/cover.json',{areas:[area(x,name)]},r);
      const gallery = doc('world/gallery.json',{areas:[area(z,'Gallery')]});
      const epoch = 'session:' + cycle;
      const nextBooks = [...books];
      const edited = next() % books.length;
      nextBooks[edited] = doc(books[edited].path,{items:[{
        id:'left:item:paper-'+edited,name:'Revised '+name,description:'',maxStack:9,rarity:'common',type:'material',
      }]},r+9);
      const watcher = (target:string, version:number) => doc('world/spot.json',{spots:[{
        id:watched,areaId:target,name:'Record',description:'',purchaseOptions:[],tags:[],
      }]},version);
      const frames = [
        {file:leftArea,target:x,state:'resolved',winner:'left',path:leftArea.path,order:[x,y]},
        {file:leftArea,target:x,state:'resolved',winner:'right',path:cover.path,overlay:'last',order:[x,y,z]},
        {file:leftArea,target:x,state:'resolved',winner:'left',path:leftArea.path,overlay:'first',order:[x,z,y]},
        {file:undefined,target:x,state:'resolved',winner:'right',path:cover.path,overlay:'last',order:[y,x,z]},
        {file:undefined,target:x,state:'missing'},
        {file:moved,target:x,state:'resolved',winner:'left',path:moved.path,order:[x,y]},
        {file:damaged,target:x,state:'unverified'},
        {file:repaired,target:missing,state:'missing'},
        {file:repaired,target:missing,state:'resolved',winner:'left',path:found.path,added:true,order:[x,y,missing]},
        {file:leftArea,target:x,state:'resolved',winner:'left',path:leftArea.path,newOwner:true,order:[x,y]},
      ] as const;
      for(let step=0;step<frames.length;step++) {
        const f=frames[step];
        const at='cycle '+cycle+' step '+step;
        const read = (kind:'warm'|'cold') => () => { cursor[kind === 'warm'?'warmReads':'coldReads']++; };
        const make = (kind:'warm'|'cold') => {
          const targetRead=read(kind);
          const left = sourceOf('left',[fixed,...(f.file?[f.file]:[]),hall,...('added' in f?[found]:[]),
            ...(('newOwner' in f)?nextBooks:books)],{
            epoch:'newOwner' in f?epoch+':replaced':epoch,
            manifestRevision:r+step,read:targetRead,
            order:{inits:[init],areas:[...(f.file?[x]:[]),y,...('added' in f?[missing]:[])],
              items:books.map((_,i)=>'left:item:paper-'+i)},
          });
          const right = sourceOf('right',[cover,gallery],{manifestRevision:r,read:targetRead,order:{areas:[x,z]}});
          const spot = sourceOf('watcher',[watcher(f.target,f.target===x?r:r+1)],{manifestRevision:r,
            dependencies:['left'],read:targetRead,order:{spots:[watched]}});
          return 'overlay' in f ? f.overlay === 'first' ? [right,left,spot] : [left,right,spot] : [left,spot];
        };
        const ids = (sources: ReturnType<typeof make>) => sources.map(source=>source.proof!.recordId);
        const warm = make('warm');
        const cold = make('cold');
        const build = async (input:LinkIn, recordIds:readonly string[]) => buildContent(
          await Promise.all(input.map(async (source,i)=>convert(await readProject(source,false),recordIds[i]))),'prepare');
        const warmStarted=performance.now();
        const hit = result(await lane.run({inputs:warm,build:snapshots=>build(snapshots,ids(warm))}));
        const coldStarted=performance.now();
        const full = buildContent(await Promise.all(cold.map(async (input,i)=>
          convert(await readProject(input.source,false),ids(cold)[i]))),'prepare');
        times.push({warmMs:coldStarted-warmStarted,coldMs:performance.now()-coldStarted});
        const actual=hit.value;
        cursor.warmDecodes+=actual.report.reads.reduce((n,row)=>n+(row.source?.decodes??0),0);
        cursor.coldDecodes+=full.report.reads.reduce((n,row)=>n+(row.source?.decodes??0),0);
        cursor.peakRetained=Math.max(cursor.peakRetained,lane.retainedDocuments);
        cursor.links+=actual.report.counts.links;
        cursor.validations+=actual.report.counts.candidates;
        cursor.blocked+=Number(actual.kind==='blocked');
        expect(actual.report.counts.writes,at).toBe(0);
        expect(actual.report.problems,at).toEqual(full.report.problems);
        expect(actual.report.problems,at).not.toContain('Incomplete source must not reach physical materialization');
        expect(actual.report.sources.map(row=>describeProject(row.project)),at).toEqual(full.report.sources.map(row=>describeProject(row.project)));
        expect(actual.kind,at+' '+actual.report.problems.join('\n')).toBe(f.state==='resolved'?'prepared':'blocked');
        expect(actual.kind,at).toBe(full.kind);
        const report=actual.report.index!;
        expect(declarationsForTesting(report),at).toEqual(declarationsForTesting(full.report.index!));
        const from=report.candidates('spots',watched)[0].declaration;
        const ref=report.references(from).outgoing.find(row=>row.value===f.target);
        expect(ref?.status,at).toBe(f.state);
        for(const candidate of report.candidates('areas',f.target)) {
          const incoming=report.references(candidate.declaration).incoming.filter(row=>row.value===f.target);
          expect(incoming,at).toHaveLength('winner' in f && candidate.recordId===f.winner?1:0);
        }
        if('winner' in f && actual.kind==='prepared' && full.kind==='prepared') {
          const winning=ref?.candidates[0]?.declaration;
          expect(winning && report.address(winning)?.recordId,at).toBe(f.winner);
          expect(winning?.record.source.path,at).toBe(f.path);
          const actualFacts=preparedFacts(actual.content) as {registry:{_areas:readonly [string,unknown][]}};
          expect(actualFacts,at).toEqual(preparedFacts(full.content));
          expect(actualFacts.registry._areas.map(([key])=>key),at).toEqual(f.order);
        }
        expect(lane.current?.generation,at).toBe(hit.generation);
      }
    }
    // Bounded cache and exactly one current canonical link per warm action.
    expect(cursor).toEqual({warmReads:910,coldReads:3880,warmDecodes:910,coldDecodes:3880,
      peakRetained:41,links:100,validations:70,blocked:30});
    if(process.env.ENGINE_INCREMENTAL_PROFILE==='1') {
      const percentile=(values:number[],rank:number)=>values.sort((a,b)=>a-b)[rank-1];
      console.info('0574 deterministic matrix:',JSON.stringify({
        seed,actions:times.length,...cursor,
        p50warm:percentile(times.map(t=>t.warmMs),50),p95warm:percentile(times.map(t=>t.warmMs),95),
        p50cold:percentile(times.map(t=>t.coldMs),50),p95cold:percentile(times.map(t=>t.coldMs),95),
        memory:process.memoryUsage(),activeReportSlots:Number(lane.current!==undefined),
      }));
    }
  } finally {lane.close();}
  expect(lane.retainedDocuments).toBe(0);
  expect(lane.current).toBeUndefined();
  expect(await lane.run({inputs:[],build:()=>{ throw new Error('closed lane restarted'); }})).toEqual({kind:'obsolete'});
},50_000);
