import 'fake-indexeddb/auto';
import {readFileSync} from 'node:fs';
import {it,expect} from 'vitest';
import {archiveAuthorRevision,prepareLibraryImport} from '../../src/data-services/datapack/pack-editable-archive';
import {writeZipArchive} from '../../src/data-services/archive/archive-writer';
import {buildReleasePack,selectReleaseFiles} from '../../src/data-services/datapack/pack-release';
import {planAuthorOrganization,readAuthorOrganization,type AuthorOrganizationAction} from '../../src/data-services/datapack/author-organization';
import {extractPackFiles,type AuthorPackPreview} from '../../src/data-services/datapack/pack-authoring-source';
import {bookmarks} from '../../src/ui/workspace/author-bookmarks';
import {naviResults} from '../../src/ui/workspace/author-navi-query';

it('moves grouped notes, reimports editing ZIP and rebuilds the pinned ordinary ZIP',async()=>{
  const base=await prepareLibraryImport(new Blob([new Uint8Array(readFileSync('datapack-dev/addition-test-0.1.0.zip'))]));
  if(base.kind!=='runtime')throw new Error('expected ordinary input');
  const {files,parsed}=base.prepared;
  const source={kind:'imported-archive' as const,archiveAvailable:true};
  const recordId='local-a';
  const from='notes/draft.md',to='notes/review.md';
  let snapshot:AuthorPackPreview={recordId,source,root:{recordId,recordEpoch:'roundtrip-epoch',source,head:12,mode:'editing',baseline:12,auxiliaryVersion:0},
    files:[...files,{path:from,kind:'other' as const,bytes:new Blob(['review text'])}].map(f=>({...f,fileRevision:12}))};
  async function apply(action:AuthorOrganizationAction){
    const updates=await planAuthorOrganization(snapshot,action);
    const head=snapshot.root!.head+1;
    const rows=new Map(snapshot.files.map(f=>[f.path,f]));
    for(const change of updates){
      expect(rows.get(change.path)?.fileRevision ?? null).toBe(change.expectedFileRevision);
      if(change.file)rows.set(change.path,{...change.file,fileRevision:head});
      else rows.delete(change.path);
    }
    snapshot={...snapshot,files:[...rows.values()],root:{...snapshot.root!,head}};
  }
  const story=(await readAuthorOrganization(snapshot)).stories[0].address;
  let raw='';
  const store=bookmarks({getItem:()=>raw||null,setItem:(_,v)=>{raw=v;}});
  store.set({record:recordId,address:story,title:'local-only',revision:12},true);
  const noteBookmark = {record:recordId,address:{path:from},title:from,revision:12};
  store.set(noteBookmark,true);
  await apply({kind:'associate',source:story,targetPath:from});
  await apply({kind:'mark',path:from,mark:'exclude'});
  for(const stage of ['draft','review']){
    await apply({kind:'group',edit:{kind:'create',id:stage,name:stage,stage}});
    const path=(await readAuthorOrganization(snapshot)).groups.find(g=>g.id===stage)!.path;
    await apply({kind:'group',edit:{kind:'add',path,member:story}});
    await apply({kind:'group',edit:{kind:'add',path,member:{path:from}}});
  }
  await apply({kind:'move',from,to});
  store.move(noteBookmark,to,snapshot.root!.head);
  const fixed=snapshot;
  const editing=await prepareLibraryImport(new Blob([new Uint8Array(await archiveAuthorRevision(fixed,files))]));
  if(editing.kind!=='editable')throw new Error('expected editing archive');
  expect(editing.prepared.sourceRevision).toBe(21);
  const imported=await readAuthorOrganization({...fixed,recordId:'new',root:{...fixed.root!,recordId:'new'},
    files:editing.prepared.files.map(f=>({...f,fileRevision:1}))});
  expect(imported.diagnostics).toEqual([]);
  expect(imported.associations[0].target.path).toBe(to);
  expect(imported.marks.get(to)).toBe('exclude');
  expect(imported.groups.every(g=>g.members.length===2&&g.members.every(m=>m.resolved))).toBe(true);
  const rows=imported.groups.map(g=>({source:'new',kind:'group',path:g.path,label:g.name,stage:g.stage,value:g.id}));
  expect(naviResults(rows,'group','','review').map(r=>r.value)).toEqual(['review']);
  expect(store.read().map(r=>r.record)).toEqual([recordId,recordId]);
  expect(store.read()[1].address.path).toBe(to);
  const selection=await selectReleaseFiles(fixed);
  await apply({kind:'mark',path:to,mark:'allow'});
  const release=await buildReleasePack({...parsed,id:recordId,sourceKind:'editing',importedAt:1},selection);
  const entries=await Promise.all(release.files.map(async f=>({path:f.path,content:new Uint8Array(await f.bytes.arrayBuffer())})));
  const ordinary=await prepareLibraryImport(new Blob([new Uint8Array(await writeZipArchive({entries}))]));
  if(ordinary.kind!=='runtime')throw new Error('expected ordinary archive');
  expect(ordinary.prepared.parsed.datapack.stories).toEqual(parsed.datapack.stories);
  expect(ordinary.prepared.files.some(f=>f.path.startsWith('.author/')||f.path===to)).toBe(false);
  for(const file of [...ordinary.prepared.files,...editing.prepared.files]){
    expect(await file.bytes.text()).not.toContain('local-only');
  }
});

it('0603 publishes pinned r2 and r3 ZIPs with the same type volumes, and reimports both', async()=>{
  const {IDBFactory}=await import('fake-indexeddb');
  const {IndexedDbPackSnapshotStore}=await import('../../src/data-services/datapack/pack-storage');
  const {PackageLibrary}=await import('../../src/data-services/datapack/package-library');
  const {AronaClickerRuntime}=await import('../../src/arona-clicker/runtime/runtime');
  const {readWorkingProject}=await import('../../src/data-services/datapack/working-copy');
  const sample = {id:'volumes:item:ticket',name:'车票',description:'头版',type:'material' as const,rarity:'common' as const,maxStack:9,useEffects:[]};
  const manifest = {formatVersion:2 as const,definitions:['content.json'],modName:'volumes',name:'Volume sample',version:'1',dependencies:[]};
  const datapack = {name:manifest.name,version:'1',inits:[],areas:[],spots:[],enhancements:[],activeStories:[],passiveStories:[],
    stories:[],items:[sample],funcletDefs:[],characters:[]};
  const logo = Uint8Array.from([137,80,78,71,0,255]);
  const images = [{path:'assets/logo.png',url:'data:image/png;base64,'+Buffer.from(logo).toString('base64')}];
  const library = new PackageLibrary({bundled:[{id:'volumes@1',manifest,datapack,images,sourceKind:'bundle',importedAt:0}],
    enabledBundleIds:[],retiredBundleIds:[]});
  const store = new IndexedDbPackSnapshotStore('authorVolumes',undefined,undefined,new IDBFactory());
  const runtime = new AronaClickerRuntime({packageLibrary:library});
  try {
    await runtime.restorePackManager(store);
    await runtime.workingCopies.restore(store);
    const old = runtime.createEditingPack('volumes@1','preview');
    expect(old.ok).toBe(true);
    const legacy = await runtime.workingCopies.create(library.getPack(old.packRecordId!)!,await library.workCopyAuthorMaterial(old.packRecordId!));
    expect(legacy.baseline.map(file=>file.path)).toContain('items/volumes%3Aitem%3Aticket.json');
    expect(await store.readAuthorPack(old.packRecordId!)).toBeUndefined();
    await library.persist();
    const created = await runtime.createAuthorEditingPack('volumes@1','2');
    expect(created.ok,created.message).toBe(true);
    const id = created.packRecordId!;
    const r0 = await openStoredAuthor(runtime,id);
    const copy = runtime.workingCopies;
    const path = 'items/volumes%3Aitem%3Aticket.json';
    const r1 = copy.writeFrom(r0,[{path:'notes/private.md',create:true,text:'draft note'}]);
    await copy.flush(r1);
    const edit = (current:typeof r0, description:string) => copy.writeFrom(current,
      [{path,text:JSON.stringify({items:[{...sample,description}]})}]);
    const r2 = edit(r1,'保存二版');
    await copy.flush(r2);
    const stamp2 = copy.savedStamp(id)!;
    const r3 = edit(r2,'未存三版');
    const external = await runtime.exportAuthorArchive(id,'runtime',{savedRevision:2,savedStamp:stamp2});
    const editing = await runtime.exportAuthorArchive(id,'editing');
    expect(external.savedRevision).toBe(2);
    expect(editing.savedRevision).toBe(2);
    expect(editing.report?.inputs[0].paths).toContain(path);
    expect(external.report?.inputs[0].paths).toContain(path);
    const immutable = (bytes:Uint8Array) => prepareLibraryImport(new Blob([new Uint8Array(bytes)]));
    const normal = await immutable(external.bytes);
    const editZip = await immutable(editing.bytes);
    if(normal.kind!=='runtime'||editZip.kind!=='editable')throw new Error('wrong ZIP type');
    const descriptor=(await extractPackFiles(new Blob([new Uint8Array(editing.bytes)]))).find(f=>f.path==='editing-package.json')!;
    expect(editZip.prepared.archiveExportedAt).toBe(JSON.parse(await descriptor.bytes.text()).exportedAt);
    for(const stamp of [normal.prepared.parsed.manifest.exportedAt,JSON.parse(await descriptor.bytes.text()).exportedAt]){
      expect(new Date(stamp).toISOString()).toBe(stamp);
    }
    expect(normal.prepared.parsed.datapack.items[0].description).toBe('保存二版');
    expect(normal.prepared.files.map(f=>f.path).sort()).toEqual(['assets/logo.png','datapack.json',path]);
    expect(editZip.prepared.files.map(f=>f.path)).toContain('notes/private.md');
    expect(editZip.prepared.baseline.map(f=>f.path)).not.toContain('notes/private.md');
    for(const files of [normal.prepared.files,editZip.prepared.files,editZip.prepared.baseline]){
      expect(new Uint8Array(await files.find(f=>f.path==='assets/logo.png')!.bytes.arrayBuffer())).toEqual(logo);
    }
    const fixed = await runtime.registerZipSource(normal.prepared);
    const fork = await runtime.createAuthorEditingPack(fixed,'3');
    expect(fork.ok,fork.message).toBe(true);
    const imported = await runtime.registerEditableArchive(editZip.prepared,'4');
    for(const id of [fork.packRecordId!,imported]) {
      const reopened = await openStoredAuthor(runtime,id);
      const read = await readWorkingProject(reopened);
      expect(read.status).toBe('complete');
      if(read.status!=='complete')throw new Error('bad reimport');
      expect(read.datapack.items[0].description).toBe('保存二版');
      const saved=edit(reopened,'再次编辑');
      await copy.flush(saved);
      expect((await runtime.exportAuthorArchive(id,'runtime')).savedRevision).toBe(copy.savedStamp(id)!.head);
    }
    await copy.flush(r3);
    const final = await immutable((await runtime.exportAuthorArchive(id,'runtime')).bytes);
    if(final.kind!=='runtime')throw new Error('wrong final ZIP type');
    expect(final.prepared.parsed.datapack.items[0].description).toBe('未存三版');
  } finally { runtime.dispose(); await store.close(); }
},30000);

// Storage fixture deliberately does not adopt incomplete or archived author data.
// This uses the actual package-library persistence adapter, not an editor permission.
async function openStoredAuthor(runtime: import('../../src/arona-clicker/runtime/runtime').AronaClickerRuntime,id:string) {
  const library=runtime.packManager;
  const owner=library.getPack(id);
  const preview=await library.previewAuthorFilePack(id);
  return runtime.workingCopies.attachAuthorPreview(preview,{
    save:(base,commit)=>library.saveAuthorFileAction(base,commit),
    readBatch:batch=>library.readAuthorBatch(batch),
    protectSwitchDraft:request=>library.protectAuthorSwitchDraft(request),
    reload:()=>library.previewAuthorFilePack(id),
  },()=>library.getPack(id)===owner);
}
