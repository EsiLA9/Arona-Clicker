// @vitest-environment happy-dom
import {afterEach,expect,it,vi} from 'vitest';
import {IDBFactory,IDBKeyRange} from 'fake-indexeddb';
import {webcrypto} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createAppRuntimeWithLibrary,DEFAULT_INIT_ID} from '../../../src/app/runtime-bootstrap';
import {createProductPackageLibrary} from '../../../src/arona-clicker/content/package-library';
import {PackageLibrary} from '../../../src/data-services/datapack/package-library';
import {IndexedDbPackSnapshotStore} from '../../../src/data-services/datapack/pack-storage';
import {durableHead} from '../../../src/data-services/datapack/adoption-store';
import type {SaveCheckpoint} from '../../../src/arona-clicker/contracts/runtime/save-checkpoint';
import {retiredCommittedReason} from '../../../src/arona-clicker/runtime/committed-progress';
import {RUINS_TRIP_ID} from '../../../src/arona-clicker/content/gameplay-b/ruins-field-trip';
import {UIController} from '../../../src/ui/controller/controller';
import '../../../src/ui/runtime/service-definitions';

const sessions:ReturnType<typeof createAppRuntimeWithLibrary>[]=[];
const stores:IndexedDbPackSnapshotStore[]=[];
afterEach(async()=>{
  for(const product of sessions.splice(0))product.game.dispose();
  for(const store of stores.splice(0))await store.close();
  localStorage.clear();vi.unstubAllGlobals();vi.restoreAllMocks();
});

/** Actual former built-in release: retain the shipped map, sources and actions;
 * 1.0.0 declared none of the later grade metadata. This is adopted by the
 * normal product pipeline, not injected into a GameInstance or hand fixture. */
function formerProductLibrary(enabled=true){
  const current=createProductPackageLibrary();
  const base=current.getPack('base@1.0.3')!,newGameplay=current.getPack('gameplay-b@1.0.1')!;
  const datapack=structuredClone(newGameplay.datapack);
  Object.assign(datapack,{version:'1.0.0'});
  for(const map of datapack.maps??[]){
    Object.assign(map,{resumeVersion:3});
    for(const card of map.fieldTrip.cards)Reflect.deleteProperty(card,'rank');
  }
  const old={...newGameplay,id:'gameplay-b@1.0.0',packRecordId:'gameplay-b@1.0.0',
    manifest:{...newGameplay.manifest,version:'1.0.0'},datapack,contentDigest:undefined};
  return new PackageLibrary({bundled:[base,old],enabledBundleIds:enabled?[old.id]:[],retiredBundleIds:[]});
}
function environment(){
  vi.stubGlobal('crypto',webcrypto);vi.stubGlobal('IDBKeyRange',IDBKeyRange);vi.stubGlobal('BroadcastChannel',undefined);
  const factory=new IDBFactory();
  return async (library?:PackageLibrary)=>{
    const product=createAppRuntimeWithLibrary({packageLibrary:library,offlineNow:()=>1000});
    sessions.push(product);
    const store=IndexedDbPackSnapshotStore.openGameLibrary('official-field-trip-release',factory as unknown as globalThis.IDBFactory);
    stores.push(store);
    await product.library.restore(store);
    product.game.attachAdoptionStorage(store,async path=>'data:image/'+(path.endsWith('.png')?'png':'svg+xml')+';base64,'+(await readFile('.'+path)).toString('base64'));
    return {...product,disk:store.openAdoption<SaveCheckpoint>()};
  };
}

it('archives the real rankless bundled release, adopts the new official content, and opens Shiroko through the actual contacts and cultivation controls',async()=>{
  const open=environment(),former=await open(formerProductLibrary());
  expect(await former.game.bootAdoptedSession()).toBe('new');
  expect(former.game.registry.maps.get(RUINS_TRIP_ID)?.fieldTrip.cards.find(c=>c.id==='snipe')?.rank).toBeUndefined();
  expect(former.game.inits.enterInit(DEFAULT_INIT_ID)).toBe(true);
  await former.game.persistProgress();
  const original=(await former.disk.read())!;
  expect(original.head.ordered).toEqual(['base@1.0.3','gameplay-b@1.0.0']);
  former.game.dispose();

  const current=await open();
  expect(current.library.configuration().enabledIds).toContain('gameplay-b@1.0.1');
  expect(current.library.getPack('gameplay-b@1.0.0')).toBeUndefined();
  const external=structuredClone(original);
  const oldRecord=external.material.inputs.find(input=>input.record.manifest.modName==='gameplay-b')!.record;
  Object.assign(oldRecord,{sourceKind:'zip'});
  expect(retiredCommittedReason(external,current.library.listPacks())).toBeUndefined();
  expect(await current.game.bootAdoptedSession()).toEqual({kind:'rebuilt-retired',previous:durableHead(original)});
  expect(await current.disk.readRetired(original.head.adoptionId)).toEqual(original);
  const adopted=(await current.disk.read())!;
  expect(adopted.head.ordered).toEqual(['base@1.0.3','gameplay-b@1.0.1']);
  expect(current.game.registry.maps.get(RUINS_TRIP_ID)?.fieldTrip.cards.find(c=>c.id==='snipe')?.rank?.scale?.amounts).toHaveLength(9);

  const game=current.game;
  expect(game.inits.enterInit(DEFAULT_INIT_ID)).toBe(true);
  game.storyService.resetPlayback();
  const root=document.body.appendChild(document.createElement('main')),ui=new UIController(game,root,undefined,current.configuration);
  try{
    ui.mount();ui.commands.stop();ui.render();
    const q=<T extends HTMLElement=HTMLElement>(selector:string):T=>{
      const node=root.querySelector<T>(selector);expect(node,selector).not.toBeNull();return node!;
    };
    const click=(selector:string)=>q<HTMLButtonElement>(selector).click();
    const recruit='base:spot:abydos_student_recruitment';
    expect(game.state.roster?.["base:variant:shiroko"]).toBeUndefined();
    click('[data-next-spot-focus="'+recruit+'"]');
    click('[data-upgrade="'+recruit+'"]');
    expect(game.state.roster?.["base:variant:shiroko"]).toBeDefined();
    click('[data-workspace-navigation="contacts"]');
    click("[data-select-variant=\"base:variant:shiroko\"]");
    game.storyService.resetPlayback();ui.refreshChatPanel();
    click("[data-next-character-inspect=\"base:variant:shiroko\"]");
    expect(q('[data-next-training-page]').dataset.characterVariant).toBe("base:variant:shiroko");
    expect(q('.training-name').textContent).toContain('砂狼白子');
    const normal=q('[data-training-card-kind="normal"]'),skill=q('[data-training-card-kind="skill"]');
    expect(normal.querySelectorAll('.training-card')).toHaveLength(7);
    expect(skill.querySelectorAll('.training-card')).toHaveLength(1);
    const snipe=q('[data-ui-key="snipe"]');
    expect(snipe.dataset.grade).toBe('B');
    expect(snipe.querySelector('.trip-card-name')?.textContent).toBe('弱点狙击');
    expect(snipe.querySelector('.trip-card-face')?.getAttribute('data-grade')).toBe('B');
    expect(snipe.querySelector(':scope > .training-card-memo .training-card-themes')?.textContent).toBe('作战');
    expect(snipe.querySelector('.trip-card-info .trip-card-target')?.textContent).toBe('对方单体');
    expect(snipe.querySelector('.trip-card-info .training-card-themes,.trip-card-info .training-rank-badge,.trip-card-info .preview-source')).toBeNull();
    expect(snipe.querySelector('.trip-card-heading .training-affinity-parts')?.textContent).toContain('感知');
    expect(snipe.querySelector('.training-card-memo .training-rank-badge')).toBeNull();
    expect(snipe.querySelector('.training-provenance .training-rank-badge + .preview-source')?.textContent).toBe('角色固有');
    expect(snipe.querySelector('.trip-card-body .training-provenance .training-rank-badge')?.textContent).toBe('后排');
    expect(snipe.querySelector('.preview-source')?.textContent).toBe('角色固有');
    expect([...snipe.querySelectorAll<HTMLElement>('.training-fusion i')].map(i=>[i.dataset.stat,i.dataset.weight])).toEqual([['3','70'],['4','30']]);
    expect(q('[data-ui-key="strike"]').querySelector('.preview-source')?.textContent).toBe('固有');
    click('[data-ui-key="snipe"]');
    const preview=q('[data-preview-level]');
    expect(preview.dataset.grade).toBe('B');
    expect(preview.querySelector('.trip-card-effect')?.textContent).toBe('伤害 10');
    preview.click();
    expect(preview.dataset.grade).toBe('A');
    expect(preview.querySelector('.trip-card-effect')?.textContent).toBe('伤害 12');
    const wheel=new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:-120});
    preview.dispatchEvent(wheel);
    expect(wheel.defaultPrevented).toBe(true);
    expect(preview.dataset.grade).toBe('S');
    expect(preview.querySelector('.trip-card-effect')?.textContent).toBe('伤害 13');
    preview.click();preview.click();
    expect(preview.dataset.grade).toBe('SSS');
    expect(preview.querySelector('.trip-card-face')?.getAttribute('data-grade')).toBe('SSS');
    expect(preview.querySelector(':scope > .training-card-memo .training-card-themes')?.textContent).toBe('作战');
    expect(preview.querySelector('.trip-card-effect')?.textContent).toBe('伤害 20');
    // This is a read-model preview, never a player mutation.
    expect(game.mapRun.getFieldTripParty(RUINS_TRIP_ID).find(seat=>seat.variantId==="base:variant:shiroko")?.stats).toBeUndefined();
    click('[data-close-preview]');
    expect(q('.training-zoom').hidden).toBe(true);
  }finally{ui.destroy();root.remove();}
},60_000);

it('preserves an ordinary committed game which never enabled Gameplay B',async()=>{
  const open=environment(),former=await open(formerProductLibrary(false));
  expect(await former.game.bootAdoptedSession()).toBe('new');
  expect(former.game.inits.enterInit(DEFAULT_INIT_ID)).toBe(true);
  await former.game.persistProgress();
  const before=(await former.disk.read())!;
  expect(before.head.ordered).toEqual(['base@1.0.3']);
  former.game.dispose();
  const current=await open();
  expect(await current.game.bootAdoptedSession()).toBe('restored');
  expect((await current.disk.read())!.head.adoptionId).toBe(before.head.adoptionId);
  expect(await current.disk.readRetired(before.head.adoptionId)).toBeUndefined();
  expect(current.game.state.activeInit).toBe(DEFAULT_INIT_ID);
  expect(current.game.registry.maps.has(RUINS_TRIP_ID)).toBe(false);
},60_000);
