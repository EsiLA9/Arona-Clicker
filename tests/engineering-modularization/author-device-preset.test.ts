import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { expect,it } from 'vitest';
import { AronaClickerRuntime } from '../../src/arona-clicker/runtime/runtime';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { PackageLibrary } from '../../src/data-services/datapack/package-library';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { createWorkingDefinitionFile, workingDefinitionFiles } from '../../src/data-services/datapack/working-definitions';
import { prepareLibraryImport } from '../../src/data-services/datapack/pack-editable-archive';

it('0605 station preset pins working refs, buys and grows an ordinary device from both archived definitions', async()=>{
  const library = new PackageLibrary({bundled:[],enabledBundleIds:[],retiredBundleIds:[]});
  const store = new IndexedDbPackSnapshotStore('0605-device',undefined,undefined,new IDBFactory());
  const runtime = new AronaClickerRuntime({packageLibrary:library});
  const game = new GameInstance();
  const areaId = 'test-device:area:waiting', initId = 'test-device:init:south';
  const resourceId = 'test-device:resource:stamp', yieldId = 'test-device:resource:water';
  const collector = 'test-device:spot:stamps';
  try {
    await runtime.restorePackManager(store);
    const created = await runtime.createEmptyAuthorEditingPack({modId:'test-device',versionId:'1'});
    expect(created.ok,created.message).toBe(true);
    const record = created.packRecordId!, copies = runtime.workingCopies;
    const r0 = await openStoredAuthor(runtime,record);
    const r1 = createWorkingDefinitionFile(copies,r0,'inits',{id:initId,name:'南站',description:'始发',defaultAreas:[areaId]});
    const r2 = createWorkingDefinitionFile(copies,r1,'areas',{id:areaId,initId,name:'候车厅',description:'等候',defaultSpots:[]});
    const r3 = copies.writeFrom(r2,[{path:'resourceDefinitions/test.json',create:true,text:JSON.stringify({
      resourceDefinitions:[{resourceId,label:'印花'},{resourceId:yieldId,label:'水滴'}],
    })}]);
    const ready = createWorkingDefinitionFile(copies,r3,'spots',{
      id:collector,areaId,name:'印花架',description:'点击取得印花',tags:[],purchaseOptions:[],
      functionalities:[{id:'stamp',kind:'clickYield',requiresOwned:false,resource:resourceId,amount:4}],
    });
    await copies.flush(ready);
    const adopted=await runtime.applyWorkspaceConfiguration({enabledIds:[record],order:[record]},true);
    expect(adopted.ok,adopted.message).toBe(true);
    const query = async () => {
      const opened = await runtime.openWorkingContentQuery([record], { enabledIds:[record],order:[record] });
      if (opened.kind!=='ready') throw new Error(opened.reason);
      return opened.query;
    };
    const paidInput = {id:'test-device:spot:press',name:'制票机',description:'每 tick 出产',areaId,resourceId:yieldId,
      priceResourceId:resourceId,purchasePrice:5,amountPerLevel:2,maxLevel:2,upgradePrice:3};
    const freeInput = {...paidInput,id:'test-device:spot:free',name:'免费设备',purchasePrice:0,upgradePrice:0};
    const {previewDevicePreset,confirmDevicePreset} = await import('../../src/data-services/datapack/working-definitions');
    expect(typeof previewDevicePreset).toBe('function');
    const beforePaid = await query();
    const plan = previewDevicePreset(copies,ready,beforePaid,paidInput);
    expect(plan.paths).toEqual(['world/spots/test-device%3Aspot%3Apress.json','datapack.json']);
    expect(copies.get(record)).toBe(ready); // Cancelling has nothing to clean up.
    expect(()=>confirmDevicePreset(copies,plan,beforePaid,{...paidInput,amountPerLevel:3})).toThrow(/预览/);
    const confirmation = await query();
    const paid = confirmDevicePreset(copies,plan,confirmation,paidInput);
    await copies.flush(paid);
    expect(()=>confirmDevicePreset(copies,plan,confirmation,paidInput)).toThrow(/变化/);
    const beforeFree = await query();
    const free = confirmDevicePreset(copies,previewDevicePreset(copies,paid,beforeFree,freeInput),beforeFree,freeInput);
    await copies.flush(free);
    const invalid = await query();
    expect(()=>previewDevicePreset(copies,free,invalid,{...freeInput,id:'test-device:spot:no-orphan',areaId:'test-device:area:missing'})).toThrow(/areaId/);
    const undone = copies.undo(record)!;
    await copies.flush(undone.copy);
    expect(workingDefinitionFiles(undone.copy,['spots']).flatMap(f=>f.rows).map(row=>row.id)).toEqual([collector,paidInput.id]);
    const restored = copies.redo(record)!;
    await copies.flush(restored.copy);
    const result = await prepareLibraryImport(new Blob([new Uint8Array((await runtime.exportAuthorArchive(record,'runtime')).bytes)]));
    if (result.kind !== 'runtime') throw new Error('expected ordinary archive');
    const {datapack} = result.prepared.parsed;
    expect(datapack.areas[0].defaultSpots).toEqual([]);
    game.init([datapack]);
    expect(game.inits.enterInit(initId)).toBe(true);
    expect(game.registry.characters.size).toBe(0);
    expect(game.registry.gachaPools.size).toBe(0);
    expect(game.spot.unlockSpot(paidInput.id,'purchase').status).toBe('rejected');
    expect(game.spot.unlockSpot(freeInput.id,'purchase').status).toBe('committed');
    for (let i = 0; i < 2; i++) expect(game.spot.collectSpotResource(collector,'stamp')).toMatchObject({
      status:'committed',result:{resourceId,credited:4},
    });
    expect(game.spot.unlockSpot(paidInput.id,'purchase').status).toBe('committed');
    expect(game.state.resources[resourceId]).toBe(3);
    const production = () => {
      const tick = game.tick();
      if (tick.status!=='committed') throw new Error('tick not committed');
      return tick.result.productions.find(row=>row.resource===yieldId)?.amount;
    };
    expect(production()).toBe(4);
    expect(game.spot.upgradeSpot(paidInput.id,'upgrade').status).toBe('committed');
    expect(game.state.resources[resourceId]).toBe(0);
    expect(production()).toBe(6);
  } finally { game.dispose(); runtime.dispose(); await store.close(); }
},25000);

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
