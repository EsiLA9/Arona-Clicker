// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import {Blob as NodeBlob} from 'node:buffer';
import {IDBFactory,IDBKeyRange} from 'fake-indexeddb';
import {createAppRuntimeWithLibrary} from '../../../src/app/runtime-bootstrap';
import {UIController} from '../../../src/ui/controller/controller';
import {editorLayout} from '../../../src/ui/workspace/editor-workspace';
import {IndexedDbPackSnapshotStore} from '../../../src/data-services/datapack/pack-storage';
import {readWorkingProject} from '../../../src/data-services/datapack/working-copy';
import '../../../src/ui/runtime/service-definitions';

it('mounts actual IAS declarations in the NEO shell without creating a second writer; preserves versions, tabs and classic access',async()=>{
  vi.stubGlobal('Blob',NodeBlob);vi.stubGlobal('IDBKeyRange',IDBKeyRange);
  const store=new IndexedDbPackSnapshotStore('neo-world-host-1160',undefined,undefined,new IDBFactory());
  const {game,library,configuration}=createAppRuntimeWithLibrary();
  const root=document.body.appendChild(document.createElement('main'));
  const old=editorLayout.state;let ui:UIController|undefined;
  try{
    await game.restorePackManager(store);await game.workingCopies.restore(store);game.applyEnabledPacks();
    const base=game.getRunningPackId('base')!,fork=await game.createAuthorEditingPack(base,'neo-world-host-1160');
    expect(fork.ok,fork.message).toBe(true);const record=fork.packRecordId!;
    expect((await game.applyWorkspaceConfiguration({enabledIds:library.configuration().enabledIds.map(id=>id===base?record:id),order:library.configuration().order},true)).ok).toBe(true);
    await game.openAuthoringWorkingView(record);game.retireLegacyAuthoring();editorLayout.setNeo(true);
    ui=new UIController(game,root,undefined,configuration);ui.mount();ui.navigateToService('settings');ui.render();
    const controller=ui,refresh=()=>controller.flushUIUpdates();
    const click=(selector:string)=>{
      const button=root.querySelector<HTMLButtonElement>(selector);
      expect(button,selector).not.toBeNull();button!.click();refresh();
    };
    const open=async(table:string,id:string)=>{
      await vi.waitFor(()=>{expect(controller.editor.openAuthorDeclaration(record,table,id)).toBe(true);refresh();});
      await vi.waitFor(()=>{refresh();expect(root.querySelector('[data-world-detail]')).not.toBeNull();expect(root.querySelector('[data-world-neo-inspector]')).not.toBeNull();});
    };
    click('#advanced-editor-launch');
    const init='base:init:schale_office',area='base:area:schale_main';
    await open('inits',init);
    const initInstance=controller.editor.browseInstances.active!.id;
    const name=()=>root.querySelector<HTMLInputElement>('[data-ias-working-field="name"]')!;
    const edit=(input:HTMLInputElement,value:string)=>{input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));refresh();};
    const row=async(table:string,id:string)=>(await readWorkingProject(game.workingCopies.get(record)!)).definitions.find(row=>row.table===table&&row.key===id)!.value as {name:string};
    const start=game.workingCopies.get(record)!.revision;
    edit(name(),'NEO 世界线');
    expect((await row('inits',init)).name).toBe('NEO 世界线');expect(game.workingCopies.get(record)!.revision).toBe(start+1);
    click('[data-column-action="world-inspector:relations"]');
    expect(root.querySelector<HTMLElement>('[data-world-inspector-page="properties"]')?.hidden).toBe(true);
    const staleInput=name();
    await open('areas',area);
    const areaInstance=controller.editor.browseInstances.active!.id;expect(areaInstance).not.toBe(initInstance);
    expect(root.querySelector<HTMLElement>('[data-world-inspector-page="properties"]')?.hidden).toBe(false);
    edit(staleInput,'stale');expect(game.workingCopies.get(record)!.revision).toBe(start+1);
    expect((await row('inits',init)).name).toBe('NEO 世界线');
    await open('inits',init);expect(controller.editor.browseInstances.active!.id).toBe(initInstance);
    expect(root.querySelector<HTMLElement>('[data-world-inspector-page="relations"]')?.hidden).toBe(false);
    await vi.waitFor(()=>{refresh();expect(root.querySelector<HTMLButtonElement>('[data-author-version="baseline"]')?.disabled).toBe(false);});
    click('[data-author-version="baseline"]');
    await vi.waitFor(()=>{refresh();expect(name()?.readOnly).toBe(true);expect(root.querySelector('[data-ias-save-action]')).toBeNull();});
    expect(name().value).not.toBe('NEO 世界线');
    edit(name(),'historical');expect(game.workingCopies.get(record)!.revision).toBe(start+1);
    click('[data-author-version="current"]');
    await vi.waitFor(()=>{refresh();expect(name()?.value).toBe('NEO 世界线');expect(name()?.readOnly).toBe(false);});
    click('[data-editor-workspace-action="neo"]');
    await vi.waitFor(()=>{refresh();expect(root.querySelector('[data-world-neo-inspector]')).toBeNull();expect(name()?.value).toBe('NEO 世界线');});
    click('[data-editor-workspace-action="neo"]');
    await vi.waitFor(()=>{refresh();expect(root.querySelector('[data-world-neo-inspector]')).not.toBeNull();expect(name()?.value).toBe('NEO 世界线');});
    // Both parent tables consume the same selector and row, not two copies of the child entity.
    const choose=async(child:string,cancel=false)=>{
      await vi.waitFor(()=>{refresh();expect(root.querySelector<HTMLButtonElement>('[data-neo-world-default-add]')?.disabled).toBe(false);});
      click('[data-neo-world-default-add]');
      const modal=document.querySelector<HTMLElement>('.modal-panel.nv-picker')!;expect(modal).not.toBeNull();
      const item=modal.querySelector<HTMLButtonElement>('[data-nv-value="'+child+'"]')!;expect(item).not.toBeNull();item.click();
      modal.querySelector<HTMLButtonElement>(cancel?'[data-nv-cancel]':'[data-modal-action=apply]')!.click();refresh();
    };
    let before=game.workingCopies.get(record)!.revision;
    const libraryArea='base:area:schale_library',spot='base:spot:field_work';
    const oldArea=await row('areas',libraryArea);
    await choose(libraryArea,true);expect(game.workingCopies.get(record)!.revision).toBe(before);
    await choose(libraryArea);expect(game.workingCopies.get(record)!.revision).toBe(before+1);
    expect(await row('areas',libraryArea)).toEqual(oldArea);
    expect(await row('inits',init)).toMatchObject({defaultAreas:expect.arrayContaining([libraryArea])});
    await open('areas',area);
    before=game.workingCopies.get(record)!.revision;const oldSpot=await row('spots',spot);
    await choose(spot);expect(game.workingCopies.get(record)!.revision).toBe(before+1);
    expect(await row('spots',spot)).toEqual(oldSpot);
    expect(await row('areas',area)).toMatchObject({defaultSpots:expect.arrayContaining([spot])});
    click('[data-ias-move-default=up][data-ias-default-id="'+spot+'"]');
    expect(game.workingCopies.get(record)!.revision).toBe(before+2);
    click('[data-ias-remove-default][data-ias-default-id="'+spot+'"]');
    expect(game.workingCopies.get(record)!.revision).toBe(before+3);
    expect(await row('spots',spot)).toEqual(oldSpot);
    expect(await row('areas',area)).not.toMatchObject({defaultSpots:expect.arrayContaining([spot])});
  }finally{ui?.destroy();game.dispose();editorLayout.setNeo(old.neo);root.remove();localStorage.clear();await store.close();vi.unstubAllGlobals();}
},30_000);
