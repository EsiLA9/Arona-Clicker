// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import {Blob as NodeBlob} from 'node:buffer';
import {IDBFactory,IDBKeyRange} from 'fake-indexeddb';
import {createAppRuntimeWithLibrary} from '../../../src/app/runtime-bootstrap';
import {UIController} from '../../../src/ui/controller/controller';
import {editorLayout} from '../../../src/ui/workspace/editor-workspace';
import {IndexedDbPackSnapshotStore} from '../../../src/data-services/datapack/pack-storage';
import {readSetting} from '../../../src/data-services/datapack/entity-setting-working';
import {settingDocumentSeed} from '../../../src/ui/workspace/entity-settings';
import '../../../src/ui/runtime/service-definitions';

it('opens an adopted configuration through the real workbench, edits and clears structured values',async()=>{
  vi.stubGlobal('Blob',NodeBlob);vi.stubGlobal('IDBKeyRange',IDBKeyRange);
  const store=new IndexedDbPackSnapshotStore('neo-settings-pack',undefined,undefined,new IDBFactory());
  const {game,library,configuration}=createAppRuntimeWithLibrary();
  const root=document.body.appendChild(document.createElement('main'));
  const old=editorLayout.state;let ui:UIController|undefined;
  try{
    await game.restorePackManager(store);await game.workingCopies.restore(store);game.applyEnabledPacks();
    const base=game.getRunningPackId('base')!,fork=await game.createAuthorEditingPack(base,'neo-settings-test');
    expect(fork.ok,fork.message).toBe(true);const record=fork.packRecordId!;
    await expect(game.openAuthoringWorkingView(record)).rejects.toThrow(/未正式采用/);
    const adopted=await game.applyWorkspaceConfiguration({enabledIds:library.configuration().enabledIds.map(id=>id===base?record:id),order:library.configuration().order},true);
    expect(adopted.ok,adopted.message).toBe(true);
    await game.openAuthoringWorkingView(record);editorLayout.setNeo(true);
    ui=new UIController(game,root,undefined,configuration);ui.mount();ui.navigateToService('settings');ui.render();
    root.querySelector<HTMLElement>('#advanced-editor-launch')!.click();
    const refresh=()=>ui!.flushUIUpdates();
    const before=game.registry.affectionConfig?.maxLevel;
    const enabled=library.configuration().enabledIds;
    // Missing optional config is opened by settingsPane's registered fallback, not an existing declaration.
    const seed=settingDocumentSeed(ui.editor.createEntityWorkbenchActions(),record,'affectionConfig');
    expect(seed).toBeTruthy();expect(ui.editor.openWorkbenchToolRecord(seed!)).toBe(true);refresh();
    const field=()=>root.querySelector<HTMLInputElement>('[data-setting-scalar="maxLevel"]')!;
    await vi.waitFor(()=>{refresh();expect(field()).not.toBeNull();},{timeout:5000});
    expect(field().disabled).toBe(false);
    const read=()=>(readSetting(game.workingCopies.get(record)!,'affectionConfig').value??{}) as {maxLevel?:number};
    const prior=game.workingCopies.get(record)!;
    field().value='-1';field().dispatchEvent(new Event('change',{bubbles:true}));refresh();
    expect(game.workingCopies.get(record)).toBe(prior);
    field().value='7';field().dispatchEvent(new Event('change',{bubbles:true}));
    await vi.waitFor(()=>{refresh();expect(read().maxLevel).toBe(7);});
    await vi.waitFor(()=>{refresh();expect(root.querySelector('[data-setting-clear="maxLevel"]')).not.toBeNull();});
    root.querySelector<HTMLButtonElement>('[data-setting-clear="maxLevel"]')!.click();
    await vi.waitFor(()=>{refresh();expect(read().maxLevel).toBeUndefined();});
    expect(game.registry.affectionConfig?.maxLevel).toBe(before);
    expect(library.configuration().enabledIds).toEqual(enabled);
    expect(root.querySelector('textarea[data-setting-value]')).toBeNull();
    const gear=settingDocumentSeed(ui.editor.createEntityWorkbenchActions(),record,'gearConfig');
    expect(gear).toBeTruthy();expect(ui.editor.openWorkbenchToolRecord(gear!)).toBe(true);refresh();
    const picker=()=>root.querySelector<HTMLSelectElement>('[data-setting-gear-new="expItems"] [data-setting-new-item]')!;
    const amount=()=>root.querySelector<HTMLInputElement>('[data-setting-gear-new="expItems"] [data-setting-new-number]')!;
    await vi.waitFor(()=>{refresh();const index=ui!.editor.createEntityWorkbenchActions().index();expect(index?.candidates('items').some(r=>r.recordId===record),'exact source index unavailable').toBe(true);expect(picker()?.options.length,'configuration projection did not refresh candidates').toBeGreaterThan(1);},{timeout:8000});
    const gearBefore=readSetting(game.workingCopies.get(record)!,'gearConfig').value as {expItems?:{itemId:string;exp:number}[]};
    const candidate=Array.from(picker().options).find(o=>o.value&&!o.disabled&&!gearBefore?.expItems?.some(r=>r.itemId===o.value))!;
    expect(candidate).toBeTruthy();picker().value=candidate.value;picker().dispatchEvent(new Event('change',{bubbles:true}));
    amount().value='11';amount().dispatchEvent(new Event('input',{bubbles:true}));
    const gearInstance=ui.editor.browseInstances.active!;
    expect(ui.editor.workbench.hasPendingInput(gearInstance)).toBe(true);
    expect((readSetting(game.workingCopies.get(record)!,'gearConfig').value as typeof gearBefore)?.expItems).toEqual(gearBefore?.expItems);
    expect(ui.editor.openWorkbenchToolRecord(seed!)).toBe(true);refresh();
    expect(ui.editor.openWorkbenchToolRecord(gear!)).toBe(true);refresh();
    await vi.waitFor(()=>{refresh();expect(picker()?.value).toBe(candidate.value);expect(amount()?.value).toBe('11');});
    root.querySelector<HTMLButtonElement>('[data-setting-gear-add="expItems"]')!.click();
    await vi.waitFor(()=>{refresh();expect((readSetting(game.workingCopies.get(record)!,'gearConfig').value as typeof gearBefore).expItems).toContainEqual({itemId:candidate.value,exp:11});});
  }finally{ui?.destroy();game.dispose();editorLayout.setNeo(old.neo);root.remove();localStorage.clear();await store.close();vi.unstubAllGlobals();}
},20000);
