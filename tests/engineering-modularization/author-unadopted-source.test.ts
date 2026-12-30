// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { Blob as NodeBlob } from 'node:buffer';
import { IDBFactory } from 'fake-indexeddb';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { readWorkingProject } from '../../src/data-services/datapack/working-copy';
import { editorLayout } from '../../src/ui/workspace/editor-workspace';
const RUNTIME_EDITOR_DRAFT_STORAGE_KEY='acprogram_runtime_editor_draft',STORY_EDITOR_STORAGE_KEY='acprogram_story_editor_drafts';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { UIController } from '../../src/ui/controller/controller';
import { createUIContext } from '../../src/ui/runtime/context';
import { authorPackAvailable, editorPackSources } from '../../src/ui/workspace/runtime-pack-source';
import { changeWorkingDefinitions, workingDefinitionFiles } from '../../src/data-services/datapack/working-definitions';
import { worldFileVersionTarget } from '../../src/ui/runtime-editor/world-browser';
import type { WorldBrowserSession } from '../../src/ui/runtime-editor/world-browser';
import type { PackCatalogReadModel } from '../../src/arona-clicker/contracts/runtime/runtime';

it('restricts author scope to exact formal records and never reads unadopted candidates',()=>{
  const row=(id:string,modName:string,editingMode:string,dependencies:string[]=[])=>({id,modName,editingMode,name:modName,version:'1',dependencies});
  const getPackCatalog=vi.fn(()=>({entries:[row('a','base','normal'),row('b','base','editing',['dep']),row('c','dep','normal')]}));
  const query={getPackCatalog,
    getPackConfiguration:()=>({enabledIds:['a'],order:['a','b','c']}),
    getEditorPackSources:()=>[{packRecordId:'a',modName:'base',name:'base',version:'1',dependencies:[],stories:[],entries:[],temporary:false,editingMode:'normal'}],
  } as unknown as PackCatalogReadModel;
  expect(editorPackSources(query).map(row=>row.packRecordId)).toEqual(['a']);
  expect(authorPackAvailable(query,'b')).toBe(false);
  expect(getPackCatalog).not.toHaveBeenCalled();
  expect(authorPackAvailable(query,'c')).toBe(false);
});

it('an adopted author record owns its working declaration without changing the adopted game', async () => {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const storage = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  await library.restore(storage);
  await game.workingCopies.restore(storage);
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const original = library.configuration().enabledIds;
  const configured = game.applyPackConfiguration(library.configuration());
  expect(configured.ok).toBe(true);
  await configured.persistence;
  const edit = library.createEditingPack(base.id, undefined, 'unadopted-author').pack;
  expect(authorPackAvailable(game,edit.id)).toBe(false);
  const adopted = await game.applyWorkspaceConfiguration({enabledIds:original.map(id=>id===base.id?edit.id:id),order:library.configuration().order},true);
  expect(adopted.ok,adopted.message).toBe(true);
  const enabled=library.configuration().enabledIds;
  await game.openPackWorkingCopy(edit.id);
  const root = document.body.appendChild(document.createElement('main'));
  const ctrl = new UIController(game, root, undefined, configuration);
  try {
    const init = base.datapack.inits[0];
    const query = ctrl.host.packs;
    expect(query.getRunningPackId?.('base')).toBe(edit.id);
    expect(authorPackAvailable(query, edit.id)).toBe(true);
    expect(authorPackAvailable(query, base.id)).toBe(false);
    expect(editorPackSources(query).some(row => row.packRecordId === edit.id)).toBe(true);
    const copy = game.workingCopies.get(edit.id)!;
    const file = workingDefinitionFiles(copy, ['inits']).find(file => file.rows.some(row => row.id === init.id))!;
    const row = file.rows.find(row => row.id === init.id)!;
    changeWorkingDefinitions(game.workingCopies, edit.id, copy.revision, [{kind:'field',table:'inits',path:file.path,
      pointer:row.pointer,id:init.id,field:'name',raw:'Independent author',asText:true}]);
    const session = {id:'unadopted',state:{provider:{packRecordId:edit.id,target:{kind:'init',id:init.id}}}} as unknown as WorldBrowserSession;
    const target = worldFileVersionTarget(createUIContext(ctrl.game), session, ctrl.workbenchContentRuntime!);
    expect(target?.contentValue).toMatchObject({name:'Independent author'});
    expect(game.registry.inits.get(init.id)?.name).toBe(init.name);
    expect(library.configuration().enabledIds).toEqual(enabled);
  } finally { ctrl.destroy(); game.dispose(); root.remove(); }
});

it('rejects an unadopted Entry source then opens it after explicit adoption through NEO', async()=>{
  vi.stubGlobal('Blob',NodeBlob);
  const store=new IndexedDbPackSnapshotStore('unadopted-author-entry',undefined,undefined,new IDBFactory());
  const { game,library,configuration }=createAppRuntimeWithLibrary();
  const root=document.body.appendChild(document.createElement('main'));
  const old=editorLayout.state;
  let ctrl:UIController|undefined;
  try {
    await game.restorePackManager(store);await game.workingCopies.restore(store);game.applyEnabledPacks();
    // Formal startup retires legacy authoring. Old envelopes must not be
    // parsed, overwritten or cleared while a current file-backed draft is used.
    const retiredKeys=[RUNTIME_EDITOR_DRAFT_STORAGE_KEY,STORY_EDITOR_STORAGE_KEY];
    retiredKeys.forEach(key=>localStorage.setItem(key,'retired-format-kept'));
    const base=game.getRunningPackId('base')!;
    const result=await game.createAuthorEditingPack(base,'unadopted-entry');
    expect(result.ok,result.message).toBe(true);
    const record=result.packRecordId!;
    await expect(game.openAuthoringWorkingView(record)).rejects.toThrow();
    expect(game.workingCopies.get(record)).toBeUndefined();
    const adopted=await game.applyWorkspaceConfiguration({enabledIds:library.configuration().enabledIds.map(id=>id===base?record:id),order:library.configuration().order},true);
    expect(adopted.ok,adopted.message).toBe(true);
    const working=await game.openAuthoringWorkingView(record);
    const project=await readWorkingProject(working);
    const original=project.definitions.find(row=>row.table==='activeStories')!;
    const id=original.key!;
    editorLayout.setNeo(true);
    game.retireLegacyAuthoring();
    ctrl=new UIController(game,root,undefined,configuration);
    ctrl.editor.openStoryEditor(true);
    await vi.waitFor(()=>expect(ctrl!.editor.openAuthorDeclaration(record,'activeStories',id)).toBe(true),{timeout:5000});
    await vi.waitFor(()=>{
      ctrl!.flushUIUpdates();
      expect(ctrl!.editor.storyEditor.documentSession.readWorkingTarget()).toMatchObject({kind:'entry',id,copy:{recordId:record}});
    },{timeout:5000});
    await vi.waitFor(()=>{ctrl!.flushUIUpdates();expect(root.querySelector('[data-story-working-field="openingTitle"]')).not.toBeNull();},{timeout:5000});
    expect(game.getRunningPackId('base')).toBe(record);
    expect(game.workingCopies.get(record)).toBe(working);
    for(const key of retiredKeys)expect(localStorage.getItem(key)).toBe('retired-format-kept');
  } finally {editorLayout.setNeo(old.neo);ctrl?.destroy();game.dispose();root.remove();await store.close();vi.unstubAllGlobals();}
});

it('keeps the formal A/base vector through a configured C and a same-Mod B until successful adoption', async()=>{
  vi.stubGlobal('Blob',NodeBlob);
  const store=new IndexedDbPackSnapshotStore('editor-formal-scope',undefined,undefined,new IDBFactory());
  const {game,library,configuration}=createAppRuntimeWithLibrary();
  const root=document.body.appendChild(document.createElement('main'));
  let ctrl:UIController|undefined;
  const old=editorLayout.state;
  try{
    await game.restorePackManager(store);await game.workingCopies.restore(store);game.applyEnabledPacks();
    const base=game.getRunningPackId('base')!;
    async function create(modId:string,versionId:string){
      const result=await game.createEmptyAuthorEditingPack({modId,versionId});
      expect(result.ok,result.message).toBe(true);
      return result.packRecordId!;
    }
    const a=await create('scope','1'),b=await create('scope','2'),c=await create('pending','1');
    const select=async (...ids:string[])=>{
      const result=await game.applyWorkspaceConfiguration({enabledIds:[base,...ids],order:library.configuration().order},true);
      expect(result.ok,result.message).toBe(true);
    };
    await select(a);
    // Configuration is deliberately changed, but the actual adopted vector is unchanged.
    library.setEnabled(c,true);
    expect(library.configuration().enabledIds).toContain(c);
    const opened=vi.spyOn(game,'openAuthoringWorkingView');
    const read=vi.spyOn(game,'getPackRecord');
    const preview=vi.spyOn(game,'previewAuthorFilePack');
    const initial=game.getEditorPackSources();
    expect(initial.map(row=>row.packRecordId)).toEqual([base,a]);
    expect(initial.find(row=>row.packRecordId===base)?.editingMode).toBe('normal');
    expect(game.workingCopies.get(b)).toBeUndefined();
    expect(game.workingCopies.get(c)).toBeUndefined();
    editorLayout.setNeo(true);
    ctrl=new UIController(game,root,undefined,configuration);
    ctrl.editor.openStoryEditor(true);
    await vi.waitFor(()=>expect(game.workingCopies.get(a)).toBeDefined(),{timeout:5000});
    expect(opened.mock.calls.map(([id])=>id)).not.toContain(b);
    expect(opened.mock.calls.map(([id])=>id)).not.toContain(c);
    expect(read.mock.calls.map(([id])=>id)).not.toContain(b);
    expect(read.mock.calls.map(([id])=>id)).not.toContain(c);
    expect(preview.mock.calls.map(([id])=>id)).not.toContain(b);
    expect(preview.mock.calls.map(([id])=>id)).not.toContain(c);
    expect(await game.openWorkingContentQuery([b])).toMatchObject({kind:'unavailable'});
    expect(await game.openWorkingContentQuery([c])).toMatchObject({kind:'unavailable'});
    await expect(game.openAuthoringWorkingView(b)).rejects.toThrow(/未正式采用/);
    await expect(game.openAuthoringWorkingView(c)).rejects.toThrow(/未正式采用/);
    const copy=game.workingCopies.get(a)!;
    const id='scope:item:sample';
    const accepted=game.workingCopies.writeFrom(copy,[{path:'items/sample.json',create:true,text:JSON.stringify({items:[{id,name:'A',description:'',type:'material',rarity:'common',maxStack:1}]})}]);
    await game.workingCopies.flush(accepted);
    expect(game.registry.items.has(id)).toBe(false);
    ctrl.destroy();ctrl=undefined;
    const before=game.getEditorPackSources();
    const rejected=await game.applyWorkspaceConfiguration({enabledIds:[base,a,b],order:library.configuration().order},true);
    expect(rejected.ok).toBe(false);
    expect(game.getEditorPackSources()).toBe(before);
    await select(b);
    expect(game.getEditorPackSources().map(row=>row.packRecordId)).toEqual([base,b]);
    await expect(game.openAuthoringWorkingView(a)).rejects.toThrow(/未正式采用/);
    const bcopy=await game.openAuthoringWorkingView(b);
    expect(bcopy.recordId).toBe(b);
    expect(game.registry.items.has(id)).toBe(false);
    await select(a);
    expect(game.getEditorPackSources().map(row=>row.packRecordId)).toEqual([base,a]);
    const reopened=await game.openAuthoringWorkingView(a);
    expect((await readWorkingProject(reopened)).definitions.find(row=>row.key===id)?.value).toMatchObject({name:'A'});
    expect(game.workingCopies.get(c)).toBeUndefined();
  }finally{ctrl?.destroy();editorLayout.setNeo(old.neo);game.dispose();root.remove();await store.close();vi.unstubAllGlobals();}
});
