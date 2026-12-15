import { projectStoryDefinition } from '../../src/data-services/authoring/story-definition-projection';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { buildReleasePack } from '../../src/data-services/datapack/pack-release';
import { expect, it, vi } from 'vitest';
import JSZip from 'jszip';
import { FolderPackSource, ZipPackSource } from '../../src/data-services/datapack/source';
import { snapshotSource } from '../../src/data-services/datapack/source-snapshot';
import { parsePack } from '../../src/data-services/datapack/pack-parser';
import { readProject } from '../../src/data-services/datapack/project-source';

const bytes = (text: string) => new TextEncoder().encode(text);
const entry = (path: string, text: string) => ({path, read: vi.fn(async () => bytes(text))});
const manifest = (...definitions: string[]) => entry('datapack.json', JSON.stringify({
  formatVersion: 2, name: 'demo', version: '1', modName: 'demo', definitions,
}));
const content = '{"name":"demo","version":"1","items":[]}';

it.each([1,10])('shares the bytes and JSON across inspection and import for %i inputs', async count => {
  const files = [manifest(...Array.from({length:count}, (_,i)=>i+'.json')), ...Array.from({length: count}, (_,i) => entry(i+'.json',content))];
  const snapshot = await snapshotSource(new FolderPackSource(files,true));
  const [project,pack] = await Promise.all([readProject(snapshot),parsePack(snapshot)]);
  expect(project.status).toBe('complete');
  expect(pack.jsonFileCount).toBe(count);
  for (const file of files) expect(file.read).toHaveBeenCalledTimes(1);
  expect(await snapshot.entries[1].decode()).toBe(project.files.find(f=>f.path==='0.json')!.raw);
  expect(Object.isFrozen(project.files[1].raw?.items)).toBe(true);
});

it('keeps failed bytes and valid siblings, only retries on a new snapshot', async () => {
  const bad = entry('bad.json','{"items":');
  const item = { id: 'demo:item:x', name: 'X', description: '', type: 'material', rarity: 'common', maxStack: 99 };
  const input = new FolderPackSource([entry('datapack.json', JSON.stringify({ formatVersion: 2, name: 'demo', version: '1', modName: 'demo',
    definitions: ['bad.json','ok.json'], order: { items: [item.id] } })), bad, entry('ok.json', JSON.stringify({ items: [item] }))], true);
  const snapshot = await snapshotSource(input);
  const [a,b] = await Promise.all([0,1].map(()=>snapshot.entries[1].decode().catch(e=>e)));
  expect(a).toBe(b);
  const result = await readProject(snapshot,false);
  expect(result.status).toBe('incomplete');
  expect(result.definitions.map(row => row.value)).toEqual([item]);
  expect(result.files.find(f=>f.path==='bad.json')!.bytes).toEqual(bytes('{"items":'));
  expect(bad.read).toHaveBeenCalledTimes(1);
  bad.read.mockResolvedValue(bytes(content));
  expect((await readProject(snapshot, false)).status).toBe('incomplete');
  expect(bad.read).toHaveBeenCalledTimes(1);
  expect((await readProject(input)).status).toBe('complete');
  expect(bad.read).toHaveBeenCalledTimes(2);
});

it('uses the pinned object without serializing it for indexing', async () => {
  const file = {...entry('one.json',content),readJson:vi.fn(()=>JSON.parse(content))};
  const input = new FolderPackSource([manifest(file.path),file],true);
  const project = await readProject(input,false);
  expect(project.status).toBe('complete');
  expect(file.read).not.toHaveBeenCalled();
  expect(file.readJson).toHaveBeenCalledTimes(1);
});

it('rejects invalid paths before any reads and reports a missing manifest separately', async () => {
  const good = manifest();
  await expect(snapshotSource(new FolderPackSource([good,entry('DATAPACK.json','')]))).rejects.toMatchObject({code:'collision'});
  await expect(snapshotSource(new FolderPackSource([good,{...entry('x.json',''),originalPath:'../x.json'}]))).rejects.toMatchObject({code:'path'});
  expect(good.read).not.toHaveBeenCalled();
  await expect(parsePack(new FolderPackSource([]))).rejects.toMatchObject({code:'manifest'});
});

it('checks versioned and unversioned sources and never mixes a late asset into an index', async () => {
  let rev = 1;
  const file = entry('one.json',content);
  file.read.mockImplementation(async()=>{ rev++; return bytes(content); });
  const changed = await readProject({kind:'folder',revision:()=>rev,list:async()=>[manifest(file.path),file]});
  expect(changed.status).toBe('incomplete');
  expect(changed.files).toHaveLength(0);
  const moving = entry('one.json',content);
  moving.read.mockResolvedValueOnce(bytes('{"items":[]}'));
  await expect(parsePack(new FolderPackSource([manifest(moving.path),moving]))).rejects.toMatchObject({code:'changed'});
  const asset = entry('x.png','a');
  const snapshot = await snapshotSource(new FolderPackSource([manifest('one.json'),entry('one.json',content),asset]));
  expect((await readProject(snapshot,false)).status).toBe('complete');
  expect(asset.read).not.toHaveBeenCalled();
  await expect(parsePack(snapshot)).rejects.toMatchObject({code:'changed'});
});

it('classifies ZIP and folder entries identically independent of enumeration', async () => {
  const files = [manifest(),entry('z.json',content),entry('a.png','abc')];
  const zip = new JSZip();
  for (const f of files) zip.file(f.path,await f.read());
  const describe = async (source: ZipPackSource | FolderPackSource) =>
    (await snapshotSource(source)).entries.map(e=>[e.comparisonKey,e.role]).sort();
  expect(await describe(new FolderPackSource(files.reverse()))).toEqual(await describe(new ZipPackSource(zip)));
});

it('reads the manifest and item only once for the selected release and its source index', async () => {
  const metadata = {formatVersion:2 as const,definitions:['items/x.json'],order:{items:['demo:item:x']},modName:'demo',name:'demo',version:'1',dependencies:[]};
  const item = {id:'demo:item:x',name:'X',description:'',type:'material',rarity:'common',maxStack:99};
  const kept = [
    {path:'datapack.json',kind:'json' as const,bytes:new Blob([JSON.stringify(metadata)])},
    {path:'items/x.json',kind:'json' as const,bytes:new Blob([JSON.stringify({items:[item]})])},
  ];
  const parsed = await parsePack(new FolderPackSource(kept.map(file => ({
    path:file.path,read:async()=>new Uint8Array(await file.bytes.arrayBuffer()),
  })),true));
  const reads = kept.map(file => vi.spyOn(file.bytes,'arrayBuffer'));
  const release = await buildReleasePack({...parsed,id:'record',sourceKind:'editing',importedAt:1},
    {kept,excluded:[],decisions:[]});
  expect(release.project.definitions[0].value).toEqual(item);
  expect(release.record.datapack.items).toEqual([item]);
  for (const read of reads) expect(read).toHaveBeenCalledTimes(1);
});

it('allows Story projection on immutable authoring values, including continuation cards', async () => {
  const stories = defaultDatapack.stories.filter(story => JSON.stringify(story).includes('"continuation"'));
  expect(stories.length).toBeGreaterThan(0);
  const input = new FolderPackSource([manifest('story.json'),entry('story.json',JSON.stringify({stories}))],true);
  const project = await readProject(input,false);
  expect(project.definitions).toHaveLength(stories.length);
  for (const row of project.definitions) {
    expect(Object.isFrozen(row.value)).toBe(true);
    expect(() => projectStoryDefinition(row.value)).not.toThrow();
  }
  expect(project.definitions.map(row=>row.value)).toEqual(stories);
});

it('shares the consistency pass for mutable sources and rejects path-set changes', async () => {
  const file = entry('x.json',content);
  const input = new FolderPackSource([manifest(file.path),file]);
  const snapshot = await snapshotSource(input);
  await Promise.all([parsePack(snapshot),readProject(snapshot,false)]);
  expect(file.read).toHaveBeenCalledTimes(2);
  const files = [manifest(file.path),file];
  const moving = await snapshotSource(new FolderPackSource(files));
  files.pop();
  await expect(moving.verify()).rejects.toMatchObject({code:'changed'});
  files.push(file);
  await expect(moving.verify()).rejects.toMatchObject({code:'changed'});
});
