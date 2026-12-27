import { afterEach, expect, it, vi } from 'vitest';
import { IDBFactory, IDBKeyRange, IDBObjectStore } from 'fake-indexeddb';
import { readFile } from 'node:fs/promises';
import { createAppRuntimeWithLibrary, DEFAULT_INIT_ID } from '../../src/app/runtime-bootstrap';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import type { SaveCheckpoint } from '../../src/arona-clicker/contracts/runtime/save-checkpoint';
import { durableHead } from '../../src/data-services/datapack/adoption-store';
import { declarationOrder } from '../../src/data-services/datapack/declarations';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { baseDatapackSource } from '../../src/arona-clicker/content/base-datapack-source';
import type { Datapack } from '../../src/data-services/contracts/datapack';

const apps: ReturnType<typeof createAppRuntimeWithLibrary>[]=[], stores: IndexedDbPackSnapshotStore[]=[];
afterEach(async()=>{
  for(const app of apps.splice(0))app.game.dispose();
  for(const store of stores.splice(0))await store.close();
  vi.restoreAllMocks();vi.unstubAllGlobals();
});
const mapId='base:area-map:schale_office',baseId='base@1.0.3';
function setup(){
  vi.stubGlobal('BroadcastChannel',undefined);vi.stubGlobal('IDBKeyRange',IDBKeyRange);
  vi.spyOn(console,'debug').mockImplementation(()=>{});
  const factory=new IDBFactory();
  return async (refreshLocalBundles=true,localBase?:Datapack)=>{
    const app=createAppRuntimeWithLibrary({refreshLocalBundles,offlineNow:()=>5000},localBase);
    apps.push(app);
    const store=IndexedDbPackSnapshotStore.openGameLibrary('development-refresh',factory as unknown as globalThis.IDBFactory);
    stores.push(store);
    await app.library.restore(store);
    app.game.attachAdoptionStorage(store,async path=>'data:image/'+(path.endsWith('.png')?'png':'svg+xml')+';base64,'+(await readFile('.'+path)).toString('base64'));
    return {...app,store,disk:store.openAdoption<SaveCheckpoint>()};
  };
}
type App=Awaited<ReturnType<ReturnType<typeof setup>>>;
it('uses bundled defaults once when the first selection contains obsolete Story data',async()=>{
  const app=await setup()();
  const base=app.library.getPack(baseId)!;
  const id='base@obsolete';
  const datapack=structuredClone(base.datapack);
  Object.assign(datapack.stories![0].nodes[0],{stageId:'old'});
  app.library.savePack({...base,id,packRecordId:id,sourceKind:'editing',contentDigest:undefined,
    manifest:{...base.manifest,version:'obsolete'},datapack:{...datapack,version:'obsolete'}});
  const draft=app.library.configuration();
  const selected={...draft,enabledIds:draft.enabledIds.map(key=>key===baseId?id:key)};
  await app.library.acceptPreparedConfiguration(selected,app.library.recordsForConfiguration(selected));
  const attempts=vi.spyOn(app.library,'bundledStartupConfiguration');
  expect(await app.game.bootAdoptedSession()).toBe('new');
  expect(attempts).toHaveBeenCalledTimes(1);
  expect(app.library.configuration().enabledIds).toEqual(draft.enabledIds);
  expect(app.library.getPack(id)).toBeDefined();
},60000);

it('retires only changed Story playback across same-version TS refresh and the next cold boot',async()=>{
  const open=setup(), first=await open(true,baseDatapackSource);
  await first.game.bootAdoptedSession();
  expect(first.game.inits.enterInit(DEFAULT_INIT_ID)).toBe(true);
  const entry='base:activestory:schale_welcome';
  expect(first.game.story.startActiveStory(entry,null)).toMatchObject({success:true});
  expect(first.game.story.saveCursors().global.playback.run?.source.entryId).toBe(entry);
  first.game.mutations.changeResource('base:resource:credit',345);
  const {worldProgressId,progressId,resources}=first.game.state;
  const credit=resources['base:resource:credit'];
  expect(first.game.state.storyEntryReads?.[entry]).toBeUndefined();
  await first.game.persistProgress();
  first.game.dispose();
  const changed=structuredClone(baseDatapackSource);
  const story=changed.stories!.find(row=>row.id==='base:story:schale_welcome')!;
  Object.assign(story,{nodes:story.nodes.slice(1)});
  for(let pass=0;pass<2;pass++){
    const current=await open(true,changed);
    const boot=await current.game.bootAdoptedSession();
    if(!pass)expect(boot).toMatchObject({kind:'refreshed-local',preservedProgress:true});
    else expect(boot).toBe('restored');
    expect(current.game.state).toMatchObject({worldProgressId,progressId,resources:{'base:resource:credit':credit}});
    expect(current.game.story.saveCursors().global.playback.run).toBeNull();
    expect(current.game.state.storyLog).toHaveLength(0);
    expect(current.game.state.storyEntryReads?.[entry]).toBeUndefined();
    current.game.dispose();
  }
},60000);
function oldMaps(app:App){
  const base=app.library.getPack(baseId)!;
  const datapack=structuredClone(base.datapack);
  for(const node of datapack.areaMaps!.find(row=>row.id===mapId)!.nodes)delete node.appearance;
  app.library.savePack({...base,datapack,contentDigest:undefined});
}
it('reloads real same-version Base map declarations, preserving game progress, external same-mod imports and unadopted author files',async()=>{
  const open=setup(),old=await open();
  oldMaps(old);
  const bundle=old.library.listPacks().find(pack=>pack.manifest.modName==='gameplay-b')!;
  const importedId='gameplay-b@external';
  const external={...structuredClone(bundle),id:importedId,packRecordId:importedId,sourceKind:'zip' as const,
    manifest:{...bundle.manifest,version:'external'},datapack:{...bundle.datapack,version:'external'},contentDigest:undefined};
  expect(old.library.importFixed(external).kind).toBe('added');
  old.library.setEnabled(bundle.id,false);old.library.setEnabled(importedId,true);
  const draft=await old.library.createEmptyFileEditing({modId:'local-draft',versionId:'1.0.0'});
  old.library.setEnabled(draft.id,true);
  await old.library.persist();
  expect(await old.game.bootAdoptedSession()).toBe('new');
  expect(old.game.registry.areaMaps.get(mapId)!.nodes.every(node=>!node.appearance)).toBe(true);
  expect(old.game.inits.enterInit(DEFAULT_INIT_ID)).toBe(true);
  old.game.tick();old.game.mutations.changeResource('base:resource:credit',345);
  const position={progressId:old.game.state.progressId,worldProgressId:old.game.state.worldProgressId,activeInit:old.game.state.activeInit,
    currentAreaId:old.game.state.currentAreaId,totalFrames:old.game.state.totalFrames,credit:old.game.state.resources['base:resource:credit']};
  await old.game.persistProgress();
  const before=(await old.disk.read())!;
  expect(old.game.getAppliedWorkingRevision(draft.id)).toBe(0);
  const edit=await old.game.openAuthoringWorkingView(draft.id);
  const itemId='local-draft:item:not_adopted';
  await old.game.workingCopies.flush(old.game.workingCopies.writeFrom(edit,[{
    path:'items/not_adopted.json',create:true,
    text:JSON.stringify({items:[{id:itemId,name:'Unadopted draft',description:'',maxStack:99,rarity:'common',type:'material'}]}),
  }]));
  const draftBefore=(await old.library.pinAuthorFiles([draft.id])).get(draft.id)!;
  expect(draftBefore.root?.head).toBe(1);
  // This is a pending next-start choice, not a request to adopt it during local refresh.
  old.library.setEnabled(importedId,false);await old.library.persist();
  const pending=old.library.configuration();
  old.game.dispose();
  const current=await open(true,baseDatapackSource);
  const status=await current.game.bootAdoptedSession();
  expect(status).toEqual({kind:'refreshed-local',previous:durableHead(before),preservedProgress:true});
  const map=current.game.registry.areaMaps.get(mapId)!;
  const actual=defaultDatapack.areaMaps!.find(row=>row.id===mapId)!;
  expect(actual.nodes[0].appearance).toBeTruthy();
  expect(map.nodes.map(node=>node.appearance)).toEqual(actual.nodes.map(node=>node.appearance));
  const {credit,...facts}=position;
  expect(current.game.state).toMatchObject({...facts,resources:{'base:resource:credit':credit}});
  expect(current.game.getRunningPackId('gameplay-b')).toBe(importedId);
  expect(current.library.configuration()).toEqual(pending);
  expect((await current.library.pinAuthorFiles([draft.id])).get(draft.id)!.root).toEqual(draftBefore.root);
  expect(current.game.getAppliedWorkingRevision(draft.id)).toBe(0);
  expect(current.game.registry.items.get(itemId)).toBeUndefined();
  const adopted=(await current.disk.read())!;
  expect(adopted.material.inputs.find(input=>input.record.id===importedId)).toEqual(before.material.inputs.find(input=>input.record.id===importedId));
  expect(adopted.material.inputs.find(input=>input.record.id===draft.id)).toEqual(before.material.inputs.find(input=>input.record.id===draft.id));
  expect(adopted.progress.saveRevision).toBe(before.progress.saveRevision+1);
  expect(adopted.head.adoptionId).not.toBe(before.head.adoptionId);
  expect(await current.disk.readRetired(before.head.adoptionId)).toBeUndefined();
  current.game.dispose();
  const again=await open(true,baseDatapackSource);
  expect(await again.game.bootAdoptedSession()).toBe('restored');
  expect((await again.disk.read())!.head.adoptionId).toBe(adopted.head.adoptionId);
  expect(again.game.registry.areaMaps.get(mapId)!.nodes.map(node=>node.appearance)).toEqual(actual.nodes.map(node=>node.appearance));
},60000);

it('archives only an incompatible progress when a locally removed facility was actually owned',async()=>{
  const open=setup(),old=await open();
  const base=old.library.getPack(baseId)!,datapack=structuredClone(base.datapack);
  const id='base:spot:old_test_facility';
  datapack.spots.push({id,areaId:'base:area:schale_main',name:'Former fixture',description:'',tags:[],maxLevel:1,purchaseOptions:[],functionalities:[]} as typeof datapack.spots[number]);
  old.library.savePack({...base,datapack,manifest:{...base.manifest,order:declarationOrder(datapack)},contentDigest:undefined});
  await old.library.persist();await old.game.bootAdoptedSession();
  expect(old.game.inits.enterInit(DEFAULT_INIT_ID)).toBe(true);
  old.game.mutations.setSpotLevel(id,1);
  await old.game.persistProgress();const before=(await old.disk.read())!;old.game.dispose();
  const current=await open();
  expect(await current.game.bootAdoptedSession()).toEqual({kind:'refreshed-local',previous:durableHead(before),preservedProgress:false});
  expect(current.game.state.activeInit).toBe('');
  expect(current.game.registry.spots.has(id)).toBe(false);
  expect(await current.disk.readRetired(before.head.adoptionId)).toEqual(before);
  expect((await current.disk.read())!.progress.saveRevision).toBe(before.progress.saveRevision+1);
},60000);

it('keeps the original sealed game on a failed refresh transaction, and production restore remains frozen',async()=>{
  const open=setup(),old=await open();oldMaps(old);
  await old.library.persist();await old.game.bootAdoptedSession();
  const before=(await old.disk.read())!;old.game.dispose();
  const production=await open(false);
  expect(await production.game.bootAdoptedSession()).toBe('restored');
  expect(production.game.registry.areaMaps.get(mapId)!.nodes.every(node=>!node.appearance)).toBe(true);
  production.game.dispose();
  const current=await open();
  const put=IDBObjectStore.prototype.put;
  const fault=vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(this:IDBObjectStore,data,key){
    if(this.name==='progress'&&key==='current')throw new Error('simulated refresh failure');
    return put.call(this,data,key);
  });
  try{await expect(current.game.bootAdoptedSession()).rejects.toThrow(/simulated refresh failure/);}
  finally{fault.mockRestore();}
  expect(await current.disk.read()).toEqual(before);
  expect(await current.disk.readRetired(before.head.adoptionId)).toBeUndefined();
},60000);

it('uses the live TypeScript source without waiting for its generated JSON, and keeps the published default unchanged',async()=>{
  const open=setup(),first=await open(true,baseDatapackSource);
  await first.game.bootAdoptedSession();
  const before=(await first.disk.read())!;
  const localBase=structuredClone(baseDatapackSource);
  const node=localBase.areaMaps!.find(row=>row.id===mapId)!.nodes[0];
  node.appearance={...node.appearance!,size:61};
  first.game.dispose();
  const current=await open(true,localBase);
  expect(await current.game.bootAdoptedSession()).toEqual({kind:'refreshed-local',previous:durableHead(before),preservedProgress:true});
  expect(current.game.registry.areaMaps.get(mapId)!.nodes[0].appearance?.size).toBe(61);
  expect(defaultDatapack.areaMaps!.find(row=>row.id===mapId)!.nodes[0].appearance?.size).not.toBe(61);
},60000);
