// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import {Blob as NodeBlob} from 'node:buffer';
import {IDBFactory,IDBKeyRange} from 'fake-indexeddb';
import {IndexedDbPackSnapshotStore} from '../../src/data-services/datapack/pack-storage';
import {createAppRuntimeWithLibrary} from '../../src/app/runtime-bootstrap';
import {createWorkingDefinitionFile,workingDefinitionFiles} from '../../src/data-services/datapack/working-definitions';
import {createAuthoringProjectIndex} from '../../src/data-services/authoring/authoring-project-index';
import {readWorkingProject} from '../../src/data-services/datapack/working-copy';
import {UIController} from '../../src/ui/controller/controller';
import {editorLayout} from '../../src/ui/workspace/editor-workspace';
import '../../src/ui/runtime/service-definitions';

it('requires the fresh complete author scope before deleting through NEO, protects unadopted dependency uses, and permits a truly unused declaration',async()=>{
 const {game,library,configuration}=createAppRuntimeWithLibrary();
 vi.stubGlobal('Blob',NodeBlob);vi.stubGlobal('IDBKeyRange',IDBKeyRange);
 const store=new IndexedDbPackSnapshotStore('neo-world-deletion-fence',undefined,undefined,new IDBFactory());
 const root=document.body.appendChild(document.createElement('main'));
 let ctrl:UIController|undefined;const previous=editorLayout.state.neo;
 try{
   await game.restorePackManager(store);await game.workingCopies.restore(store);game.applyEnabledPacks();
   const original=game.getRunningPackId('base')!,beforeEnabled=library.configuration().enabledIds;
   const fork=await game.createAuthorEditingPack(original,'deletion-fence');expect(fork.ok).toBe(true);const owner=fork.packRecordId!;
   const dependent=await game.createEmptyAuthorEditingPack({modId:'delete-proof',versionId:'1'});expect(dependent.ok).toBe(true);const peer=dependent.packRecordId!;
   await game.openAuthoringWorkingView(owner);await game.openAuthoringWorkingView(peer);
   const guarded='base:area:qa_delete_guarded',clean='base:area:qa_delete_clean',spot='delete-proof:spot:incoming';
   for(const id of [guarded,clean])createWorkingDefinitionFile(game.workingCopies,game.workingCopies.get(owner)!,'areas',{id,initId:'base:init:schale_office',name:id,description:'QA only',defaultSpots:[]});
   createWorkingDefinitionFile(game.workingCopies,game.workingCopies.get(peer)!,'spots',{id:spot,areaId:guarded,name:'QA incoming',description:'QA only',purchaseOptions:[],tags:[]});
   const targetCopy=game.workingCopies.get(owner)!,peerCopy=game.workingCopies.get(peer)!;
   const targetProject=await readWorkingProject(targetCopy);await readWorkingProject(peerCopy);
   const read=(r:string,t:'areas'|'spots',id:string)=>workingDefinitionFiles(game.workingCopies.get(r)!,[t]).flatMap(f=>f.rows).find(x=>x.id===id)?.value;
   editorLayout.setNeo(true);game.retireLegacyAuthoring();ctrl=new UIController(game,root,undefined,configuration);
   ctrl.editor.openStoryEditor(true);
   const update=()=>ctrl!.flushUIUpdates();
   const open=async(id:string)=>{await vi.waitFor(()=>{update();expect(ctrl!.editor.openAuthorDeclaration(owner,'areas',id)).toBe(true);},{timeout:10000});
     await vi.waitFor(()=>{update();expect(root.querySelector('[data-working-init-action="remove"]')).not.toBeNull();});};
   const remove=()=>{const control=root.querySelector<HTMLButtonElement>('[data-working-init-action="remove"]')!;control.closest('details')?.setAttribute('open','');control.click();return document.querySelector<HTMLButtonElement>('[data-modal-action="commit-working-init"]')!;};
   const error=()=>document.querySelector('[data-working-init-error]')?.textContent??'';
   const cancel=()=>document.querySelector<HTMLButtonElement>('.app-modal.is-open .modal-close')!.click();
   const exactIndex=ctrl.editor.authoringProjectIndex.bind(ctrl.editor);
   const ready=()=>vi.waitFor(()=>{update();const index=exactIndex();expect(index?.coversSource(owner,targetCopy.revision)).toBe(true);expect(index?.coversSource(peer,peerCopy.revision)).toBe(true);},{timeout:10000});
   await open(clean);await ready();
   // Fault injection only in this isolated fixture: the live getter disappears
   // after the modal opens. The old mounted index must not authorize a deletion.
   const pending=remove();expect(pending).toBeTruthy();
   const unavailable=vi.spyOn(ctrl.editor,'authoringProjectIndex').mockReturnValue(undefined);
   try{pending.click();await vi.waitFor(()=>expect(error()).toContain('索引'));expect(read(owner,'areas',clean)).toBeDefined();expect(game.workingCopies.get(owner)).toBe(targetCopy);}
   finally{unavailable.mockRestore();cancel();}
   // A partial index may already locate the exact target but still omit a
   // pending author dependency; proving the target alone is insufficient.
   const partial=createAuthoringProjectIndex([{recordId:owner,revision:targetCopy.revision,label:'target only',project:targetProject}])!;
   expect(partial.resolve({recordId:owner,table:'areas',key:clean}).kind).toBe('unique');
   const partialButton=remove();
   const partialRead=vi.spyOn(ctrl.editor,'authoringProjectIndex').mockReturnValue(partial);
   try{partialButton.click();await vi.waitFor(()=>expect(error()).toContain('索引'));expect(game.workingCopies.get(owner)).toBe(targetCopy);}
   finally{partialRead.mockRestore();cancel();}
   await open(guarded);await ready();
   remove().click();await vi.waitFor(()=>expect(error()).toContain('仍被引用'));expect(read(owner,'areas',guarded)).toBeDefined();expect(game.workingCopies.get(owner)).toBe(targetCopy);cancel();
   await open(clean);await ready();remove().click();
   await vi.waitFor(()=>expect(read(owner,'areas',clean)).toBeUndefined(),{timeout:10000});
   expect(read(owner,'areas',guarded)).toBeDefined();expect(read(peer,'spots',spot)?.areaId).toBe(guarded);expect(game.workingCopies.get(peer)).toBe(peerCopy);
   await game.workingCopies.flush(game.workingCopies.get(owner)!);
   expect(game.registry.areas.has(clean)).toBe(false);expect(game.getRunningPackId('base')).toBe(original);expect(library.configuration().enabledIds).toEqual(beforeEnabled);
 }finally{editorLayout.setNeo(previous);ctrl?.destroy();game.dispose();root.remove();await store.close();vi.unstubAllGlobals();}
},30000);
