import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { expect,it } from 'vitest';
import { AronaClickerRuntime } from '../../src/arona-clicker/runtime/runtime';
import { PackageLibrary } from '../../src/data-services/datapack/package-library';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { createWorkingDefinitionFile, workingDefinitionFiles } from '../../src/data-services/datapack/working-definitions';
import { prepareLibraryImport } from '../../src/data-services/datapack/pack-editable-archive';

it('0604 rejects required Init/Item/Spot fields before touching the draft, and saves structurally ready declarations',async()=>{
  const library = new PackageLibrary({bundled:[],enabledBundleIds:[],retiredBundleIds:[]});
  const store = new IndexedDbPackSnapshotStore('0604-required',undefined,undefined,new IDBFactory());
  const runtime = new AronaClickerRuntime({packageLibrary:library});
  try {
    await runtime.restorePackManager(store);
    const pack = await runtime.createEmptyAuthorEditingPack({modId:'station',versionId:'1'});
    expect(pack.ok,pack.message).toBe(true);
    const rid = pack.packRecordId!, copies = runtime.workingCopies;
    const r0 = await openStoredAuthor(runtime,rid);
    const init = {id:'station:init:south',name:'南站',defaultAreas:[]};
    const item = {id:'station:item:ticket',name:'车票',maxStack:9,type:'material',rarity:'common'};
    const spot = {id:'station:spot:press',name:'制票机',description:'生产纸票',purchaseOptions:[{id:'free',costs:[]}]};
    expect(()=>createWorkingDefinitionFile(copies,r0,'inits',init)).toThrow(/description/);
    expect(()=>createWorkingDefinitionFile(copies,r0,'items',item)).toThrow(/description/);
    expect(()=>createWorkingDefinitionFile(copies,r0,'spots',spot)).toThrow(/areaId|tags/);
    expect(copies.get(rid)).toBe(r0);
    expect((await store.pinAuthorFiles([rid])).get(rid)?.files.map(file=>file.path)).toEqual(['datapack.json']);
    const r1 = createWorkingDefinitionFile(copies,r0,'inits',{...init,description:'无人的南站'});
    await copies.flush(r1);
    expect(()=>createWorkingDefinitionFile(copies,r1,'inits',{...init,description:'重复'})).toThrow(/已存在/);
    expect(()=>createWorkingDefinitionFile(copies,r1,'inits',{...init,id:'station:init:../invalid',description:'非法'})).toThrow(/ID/);
    expect(copies.get(rid)).toBe(r1);
    const areaId = 'station:area:waiting';
    const r2 = createWorkingDefinitionFile(copies,r1,'spots',{...spot,tags:[],areaId});
    await copies.flush(r2);
    await expect(runtime.exportAuthorArchive(rid,'runtime')).rejects.toThrow(/waiting/);
    const r3 = createWorkingDefinitionFile(copies,r2,'areas',{id:areaId,name:'候车厅',description:'可进站等候',initId:init.id,defaultSpots:[]});
    const r4 = createWorkingDefinitionFile(copies,r3,'items',{...item,description:'纸质车票'});
    await copies.flush(r4);
    copies.forgetAuthorView(rid);
    const reopened = await openStoredAuthor(runtime,rid);
    expect(workingDefinitionFiles(reopened,['inits']).flatMap(f=>f.rows)[0].value.description).toBe('无人的南站');
    const zip = await runtime.exportAuthorArchive(rid,'runtime');
    const result = await prepareLibraryImport(new Blob([new Uint8Array(zip.bytes)]));
    if (result.kind !== 'runtime') throw new Error('not a runtime ZIP');
    expect(result.prepared.parsed.datapack.spots[0].areaId).toBe(areaId);
    expect(result.prepared.parsed.datapack.items[0].description).toBe('纸质车票');
  } finally { runtime.dispose(); await store.close(); }
},20000);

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
