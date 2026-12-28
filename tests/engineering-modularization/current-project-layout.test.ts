import 'fake-indexeddb/auto';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { writeZipArchive, type ArchivePlan } from '../../src/data-services/archive/archive-writer';
import { parsePack, parsePackFromZipBuffer } from '../../src/data-services/datapack/pack-parser';
import { planProjectLayout, type LayoutRequest } from '../../src/data-services/datapack/project-layout';
import { readProject, type ProjectRead } from '../../src/data-services/datapack/project-source';
import { FolderPackSource, openZipPackSource, SingleFilePackSource } from '../../src/data-services/datapack/source';

const image = 'assets/addition-test.svg';
const canonical = 'datapack-dev/addition-test-0.1.0.zip';
const sourceDir = 'datapack-dev/sources/addition_test';
const story = 'addition-test:story:welcome';
const spot = 'addition-test:spot:scanner';
const json = (path:string,value:unknown) => raw(path,new TextEncoder().encode(JSON.stringify(value)));
const raw = (path: string, bytes:Uint8Array) => ({ path,read:async()=>bytes });

async function sourceFolder(root = sourceDir) {
  const files: ReturnType<typeof raw>[]=[];
  async function visit(directory:string, parent = '') {
    for (const item of await readdir(directory,{withFileTypes:true})) {
      const relative = parent + item.name;
      if (item.isDirectory()) await visit(join(directory,item.name),relative+'/');
      else files.push(raw(relative,await readFile(join(directory,item.name))));
    }
  }
  await visit(root);
  return files;
}
function layout(project: ProjectRead,request:LayoutRequest):ArchivePlan {
  const out=planProjectLayout(project,request);
  expect(out.diagnostics).toEqual([]);
  expect(out.archive).toBeDefined();
  return out.archive!;
}
const asSource = async (archive: ArchivePlan) => openZipPackSource(await writeZipArchive(archive));

it('0575 reads the canonical archive then split/group/merge emits current, physically relocated and unchanged runtime material', async()=>{
  const fixed = await parsePackFromZipBuffer(await readFile(canonical));
  const original = await readProject(new FolderPackSource([...(await sourceFolder()),json('notes/unselected.json',{custom:true})]));
  expect(original).toMatchObject({ status:'complete',datapack:fixed.datapack });
  let read = original;
  for (const request of [{kind:'split',by:'table'},{kind:'split',by:'entity'},{kind:'group',by:'init'}] satisfies LayoutRequest[]) {
    read = await readProject(await asSource(layout(read,request)));
    expect(read).toMatchObject({ status:'complete',datapack:fixed.datapack });
  }
  const selected = read.definitions.find(value=>value.table==='spots' && value.key===spot)!;
  const collision = planProjectLayout(read,{kind:'merge',occurrences:[selected.occurrenceId],target:'notes/unselected.json'});
  expect(collision.archive).toBeUndefined();
  expect(collision.diagnostics[0].message).toContain('冲突');
  read = await readProject(await asSource(layout(read,{kind:'merge',occurrences:[selected.occurrenceId],target:'moves/selected.json'})));
  expect(read.definitions.find(value=>value.key===spot)?.source.path).toBe('moves/selected.json');
  expect(read.manifest?.order).toEqual(original.manifest?.order);
  const merged = await asSource(layout(read,{kind:'merge'}));
  const final = await readProject(merged);
  expect(final).toMatchObject({status:'complete',datapack:fixed.datapack});
  expect(final.files.find(file=>file.path==='notes/unselected.json')).toMatchObject({role:'other',bytes:expect.any(Uint8Array)});
  expect(final.manifest?.definitions).not.toContain('notes/unselected.json');
  expect(final.files.find(file=>file.path===image)?.bytes).toEqual(original.files.find(file=>file.path===image)?.bytes);
  expect((await parsePack(merged)).datapack).toEqual(fixed.datapack);
});

it('0575 leaves a bad declared file and historical format inspectable but offers neither an output plan nor a silent conversion', async()=>{
  const current = await readProject(new FolderPackSource(await sourceFolder()));
  const damaged = new FolderPackSource([...(await sourceFolder()).filter(file=>file.path!=='datapack.json'),
    json('datapack.json',{...current.manifest,definitions:[...current.manifest!.definitions!,'bad.json']}),
    raw('bad.json',new Uint8Array([123]))]);
  const partial=await readProject(damaged);
  expect(partial).toMatchObject({status:'incomplete',diagnostics:[{path:'bad.json',code:'document.invalid'}]});
  expect(partial.definitions.map(item=>item.occurrenceId)).toEqual(current.definitions.map(item=>item.occurrenceId));
  expect(planProjectLayout(partial,{kind:'merge'}).archive).toBeUndefined();
  await expect(parsePack(damaged)).rejects.toThrow('bad.json');

  const single=new SingleFilePackSource(json('loose.json',{items:[]}));
  const project=await readProject(single);
  const blocked=planProjectLayout(project,{kind:'split',by:'table'});
  expect(blocked.archive).toBeUndefined();
  expect(blocked.diagnostics[0].code).toBe('scope.current-required');
  await expect(parsePack(single)).rejects.toThrow('单文件仅供编辑');
});

it('0561 / 0575 CLI uses the same read-only occurrences: show missing coverage, exact selected incoming edge, and reject old output mode',async()=>{
  const run=(...args:string[])=>spawnSync(process.execPath,['scripts/datapack-layout.mjs',...args],{encoding:'utf8',timeout:15000,
    env:{...process.env,NODE_NO_WARNINGS:'1',NODE_ENV:'test'}});
  const find=run('find',canonical,'--table','spots','--id',spot);
  expect(find.status,find.stderr).toBe(2);
  const found=JSON.parse(find.stdout);
  expect(found.coverage.gaps).toContainEqual(expect.objectContaining({code:'dependency-missing',source:'base'}));
  expect(found.declarations[0]).toMatchObject({key:spot,source:{kind:'file',path:'00-world.json',pointer:'/spots/0',writable:false}});
  const refs=run('refs',canonical,'--table','stories','--id',story,'--direction','in','--dependency','src/arona-clicker/content/base-pack','--effective');
  expect(refs.status,refs.stderr).toBe(0);
  const exact=JSON.parse(refs.stdout);
  expect(exact.scope.selectionId).toBe('selected');
  expect(exact.coverage.complete).toBe(true);
  expect(exact.declarations.find((item:{declaration:{key:string}})=>item.declaration.key===story)?.incoming)
    .toContainEqual(expect.objectContaining({value:story,status:'resolved',sourcePointer:'/activeStories/0/storyId'}));
  const deprecated=run('merge',canonical,'--compatible');
  expect(deprecated.status).toBe(1);
  expect(deprecated.stderr).toContain('--compatible');

  const directory=await mkdtemp(join(tmpdir(),'ac-current-layout-'));
  try {
    const output=join(directory,'existing.zip');
    await writeFile(output,'previous');
    const refused=run('merge',canonical,'--out',output);
    expect(refused.status).toBe(1);
    expect(await readFile(output,'utf8')).toBe('previous');
    const historical=join(directory,'loose.json');
    await writeFile(historical,JSON.stringify({stories:[{id:'screen:story:loose'}]}));
    const refusedLink=run('refs',historical,'--table','stories','--id','screen:story:loose','--effective');
    expect(refusedLink.status,refusedLink.stderr).toBe(2);
    expect(JSON.parse(refusedLink.stdout)).toMatchObject({
      coverage:{complete:false,gaps:expect.arrayContaining([expect.objectContaining({code:'source-incomplete',path:'datapack.json'})])},
      declarations:[{declaration:{status:'not-linked'}}],
    });
  } finally { await rm(directory,{recursive:true,force:true}); }
},35000);

it('0602 plans only genuinely sourceless records, preserving pinned single files and rejecting lost sources', async()=>{
  const [{PackageLibrary}, {IndexedDbPackSnapshotStore}, {IDBFactory}, {preparePackImport,planGeneratedAuthorFiles}] = await Promise.all([
    import('../../src/data-services/datapack/package-library'), import('../../src/data-services/datapack/pack-storage'),
    import('fake-indexeddb'), import('../../src/data-services/datapack/pack-authoring-source'),
  ]);
  const parsed = await parsePackFromZipBuffer(await readFile(canonical));
  const source = { ...parsed, id:'parsed-only', sourceKind:'bundle' as const, importedAt:0 };
  const bytesOf = (files:ReturnType<typeof planGeneratedAuthorFiles>) =>
    Promise.all(files.map(async file=>[file.path,await file.bytes.text()]));
  expect(await bytesOf(planGeneratedAuthorFiles(source))).toEqual(await bytesOf(planGeneratedAuthorFiles(source)));
  const empty = { ...source, images:[], datapack:{name:'empty',version:'1'} as typeof source.datapack };
  expect(planGeneratedAuthorFiles(empty).map(file=>file.path)).toEqual(['datapack.json']);
  expect(()=>planGeneratedAuthorFiles({...empty,datapack:{...empty.datapack, anotherTable:[], missingTable:{}} as typeof empty.datapack}))
    .toThrow(/anotherTable、missingTable/);
  expect(()=>planGeneratedAuthorFiles({...source,images:[...source.images,{path:'ASSETS/ADDITION-TEST.SVG',url:'ignored'}]}))
    .toThrow(/重复/);
  expect(()=>planGeneratedAuthorFiles({...source,images:[{path:'assets/NUL.svg',url:'ignored'}]}))
    .toThrow(/不可移植/);
  const missing = { ...source,id:'missing',sourceKind:'zip' as const,
    manifest:{...source.manifest,modName:'missing'}, datapack:{...source.datapack,modName:'missing'} };
  const library = new PackageLibrary({bundled:[source,missing],enabledBundleIds:[],retiredBundleIds:[]});
  const store = new IndexedDbPackSnapshotStore('0602-layout',undefined,undefined,new IDBFactory());
  await library.restore(store);
  try {
    const generated = await library.createFileEditingPack(source.id);
    const fileSet = (await store.pinAuthorFiles([generated.pack.id])).get(generated.pack.id)!;
    expect(fileSet.files.map(row=>row.path)).toContain('world/spots/addition-test%3Aspot%3Ascanner.json');
    expect(fileSet.files.map(row=>row.path)).not.toContain('content.json');
    const manifest = JSON.parse(await fileSet.files.find(row=>row.path==='datapack.json')!.bytes.text());
    expect(manifest.definitions).toContain('story/stories/addition-test%3Astory%3Awelcome.json');
    expect(manifest.dependencies).toEqual(parsed.manifest.dependencies);
    expect(manifest.order.spots).toEqual(parsed.manifest.order?.spots);
    const roundtrip = await parsePack(new FolderPackSource(fileSet.files.map(({path,bytes})=>({
      path, read:async()=>new Uint8Array(await bytes.arrayBuffer()),
    }))));
    expect(roundtrip.datapack.spots).toEqual(parsed.datapack.spots);
    expect(roundtrip.datapack.extras).toEqual(parsed.datapack.extras);
    // A missing required original is an error before publication.
    await expect(library.createFileEditingPack(missing.id)).rejects.toThrow(/源文件/);
    const hex = new Uint8Array([239,187,191,...new TextEncoder().encode('{"items":[]}\r\n')]);
    const zip = await writeZipArchive({entries:[
      {path:'datapack.json',content:JSON.stringify({formatVersion:2,modName:'single',name:'单体',version:'1',definitions:['content.json']})},
      {path:'content.json',content:hex},
    ]});
    const fixed = await library.importZipSource(await preparePackImport(new Blob([new Uint8Array(zip)])));
    const fork = await library.createFileEditingPack(fixed.id);
    const pinned = (await store.pinAuthorFiles([fork.pack.id])).get(fork.pack.id)!;
    expect(pinned.files.map(f=>f.path).sort()).toEqual(['content.json','datapack.json']);
    expect(new Uint8Array(await pinned.files.find(f=>f.path==='content.json')!.bytes.arrayBuffer())).toEqual(hex);
  } finally { await store.close(); }
});
