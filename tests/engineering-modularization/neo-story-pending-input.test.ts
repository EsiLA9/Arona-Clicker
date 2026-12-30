// @vitest-environment happy-dom
import { Blob as NodeBlob } from 'node:buffer';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { UIController } from '../../src/ui/controller/controller';
import { editorLayout } from '../../src/ui/workspace/editor-workspace';

it('keeps invalid NEO Story input with its tab, never in the declaration, and only abandons it on explicit close', async () => {
  vi.stubGlobal('Blob',NodeBlob);vi.stubGlobal('IDBKeyRange',IDBKeyRange);
  const store=new IndexedDbPackSnapshotStore('neo-story-pending',undefined,undefined,new IDBFactory());
  const {game,library,configuration}=createAppRuntimeWithLibrary();
  const root=document.body.appendChild(document.createElement('main'));
  const old=editorLayout.state.neo;let ctrl:UIController|undefined;
  try {
    await game.restorePackManager(store);await game.workingCopies.restore(store);game.applyEnabledPacks();
    const fork=await game.createAuthorEditingPack(game.getRunningPackId('base')!,'neo-story-pending');
    expect(fork.ok,fork.message).toBe(true);const record=fork.packRecordId!;
    const base=game.getRunningPackId('base')!;
    const adopted=await game.applyWorkspaceConfiguration({enabledIds:library.configuration().enabledIds.map(id=>id===base?record:id),order:library.configuration().order},true);
    expect(adopted.ok,adopted.message).toBe(true);
    const copy=await game.openAuthoringWorkingView(record);
    game.retireLegacyAuthoring();editorLayout.setNeo(true);
    const ui=ctrl=new UIController(game,root,undefined,configuration);ui.editor.openStoryEditor(true);
    const refresh=()=>ui.flushUIUpdates();
    const wait=(assertion:()=>void)=>vi.waitFor(()=>{refresh();assertion();},{timeout:5000});
    const open=()=>ui.editor.openAuthorDeclaration(record,'stories','base:story:schale_welcome');
    await vi.waitFor(()=>expect(open()).toBe(true),{timeout:5000});
    const node=()=>root.querySelector<HTMLElement>('[data-neo-node="p4-work"]')!;
    await wait(()=>expect(node()).not.toBeNull());node().click();
    const field=()=>root.querySelector<HTMLInputElement>('[data-neo-field="base"]')!;
    await wait(()=>expect(field()?.value).toBe('4'));
    const instance=ui.editor.browseInstances.activeId!;
    field().value='invalid';field().dispatchEvent(new Event('input',{bubbles:true}));
    expect(field().getAttribute('aria-invalid')).toBe('true');
    expect(game.workingCopies.get(record)).toBe(copy);
    // A pending field cannot lose its owner through a destructive row action.
    const remove=node().querySelector<HTMLButtonElement>('[data-neo-row-action="delete"]');
    expect(remove).not.toBeNull();remove!.click();refresh();
    expect(node()).not.toBeNull();expect(game.workingCopies.get(record)).toBe(copy);
    const changeType=[...root.querySelectorAll<HTMLButtonElement>('[data-column-action^="neo-node-type:"]')]
      .find(button=>button.getAttribute('aria-selected')!=='true'&&!button.disabled);
    expect(changeType).toBeDefined();changeType!.click();refresh();
    expect(game.workingCopies.get(record)).toBe(copy);
    expect(field().value).toBe('invalid');
    for(const page of ['appearance','basic']){
      root.querySelector<HTMLButtonElement>('[data-column-action="neo-designer:'+page+'"]')!.click();refresh();
    }
    await wait(()=>expect(field()?.value).toBe('invalid'));
    const close=()=>root.querySelector<HTMLButtonElement>('[data-editor-workspace-action="close"][data-editor-instance="'+instance+'"]')!.click();
    const click=(action:string)=>document.querySelector<HTMLButtonElement>('[data-modal-action="'+action+'"]')!.click();
    close();click('save-view');
    await wait(()=>expect(document.querySelector('[data-author-close-status]')?.textContent).toContain('未提交输入'));
    click('cancel-close');expect(ui.editor.browseInstances.activeId).toBe(instance);
    await wait(()=>expect(field().value).toBe('invalid'));
    close();click('discard-view');await wait(()=>expect(ui.editor.browseInstances.get(instance)).toBeUndefined());
    await vi.waitFor(()=>expect(open()).toBe(true),{timeout:5000});await wait(()=>expect(node()).not.toBeNull());node().click();
    await wait(()=>expect(field()?.value).toBe('4'));
    expect(game.workingCopies.get(record)).toBe(copy);
  }finally{ctrl?.destroy();game.dispose();editorLayout.setNeo(old);root.remove();localStorage.clear();await store.close();vi.unstubAllGlobals();}
},20000);
