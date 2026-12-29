// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { workingDefinitionFiles } from '../../src/data-services/datapack/working-definitions';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { UIController } from '../../src/ui/controller/controller';
import { createUIContext } from '../../src/ui/runtime/context';
import { entityTool } from '../../src/ui/workspace/entity-workbench';
import { resolveEntityDocument, saveEntity, setEntityInput, type EntityDraft } from '../../src/ui/workspace/entity-document';
import { editorLayout } from '../../src/ui/workspace/editor-workspace';
import type { AuthorFileView } from '../../src/ui/workspace/author-file-versions';

async function fixture() {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const storage = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  await library.restore(storage);
  await game.workingCopies.restore(storage);
  const initial = library.configuration();
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'enhancement-host-1160').pack;
  const configured = game.applyPackConfiguration({
    enabledIds: initial.enabledIds.map(id => id === base.id ? edit.id : id),
    order: library.configuration().order,
  });
  expect(configured.ok).toBe(true);
  await configured.persistence;
  await game.openPackWorkingCopy(edit.id);
  const root = document.body.appendChild(document.createElement('main'));
  const ctrl = new UIController(game, root, undefined, configuration);
  const ctx = createUIContext(ctrl.game);
  return { game, base, record: edit.id, root, ctrl, ctx, dispose() { ctrl.destroy(); game.dispose(); root.remove(); } };
}

it('keeps an exact Enhancement draft across historical views and rejects stale mounted callbacks', async () => {
  const f=await fixture();
  const mounts:AbortController[]=[];
  try {
    const enhancement=f.base.datapack.enhancements!.find(row=>row.addsFunctionalities===undefined)!;
    f.ctrl.editor.openWorldBrowser(true);
    await vi.waitFor(()=>expect(f.ctrl.editor.openAuthorDeclaration(f.record,'enhancements',enhancement.id)).toBe(true));
    const state=f.ctrl.editor.browseInstances.active!.state as Parameters<ReturnType<typeof entityTool>['project']>[1];
    const draft=state.tool as EntityDraft;
    const actions=f.ctrl.editor.createEntityWorkbenchActions();
    let generation=1;
    let current=true;
    const provider=entityTool(()=>({...actions,captureView:()=>{const captured=generation;return()=>current&&captured===generation;}}));
    const target=provider.fileVersions!(f.ctx,state)!;
    const initial=f.game.workingCopies.get(f.record)!;
    const show=(view?:AuthorFileView)=>{
      const {columns}=provider.project(f.ctx,state,undefined,view);
      f.root.innerHTML='';
      const host=f.root.appendChild(document.createElement('section'));
      const signal=new AbortController();mounts.push(signal);
      for(const col of columns){
        const node=host.appendChild(document.createElement('div'));
        node.innerHTML=col.content??'';
        col.bind?.(node,signal.signal);
      }
      return host;
    };
    const host=show();
    const input=host.querySelector<HTMLTextAreaElement>('[data-entity-field="name"]')!;
    const type=(field:HTMLTextAreaElement,value:string)=>{
      field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}));
    };
    type(input,'只属于当前强化草稿');
    expect(draft.inputs.get('name')?.text).toBe('只属于当前强化草稿');
    // Invalidate before attempting a late event, even while the old DOM is still connected.
    generation++;
    type(input,'不能写入的旧回调');
    host.querySelector<HTMLButtonElement>('[data-entity-save]')!.click();
    expect(draft.inputs.get('name')?.text).toBe('只属于当前强化草稿');
    expect(f.game.workingCopies.get(f.record)).toBe(initial);
    current=false;
    const history=show({generation,canWrite:()=>false,declaration:{
      key:target.contentId!,mode:'baseline',value:{...enhancement,name:'历史强化名称'},
      source:{recordId:f.record,recordEpoch:'fixture',label:'旧版',path:target.path,documentPointer:'/enhancements/0'},
    }});
    const historicInput=history.querySelector<HTMLTextAreaElement>('[data-entity-field="name"]')!;
    expect(historicInput.readOnly).toBe(true);
    expect(historicInput.value).toBe('历史强化名称');
    type(historicInput,'拒绝历史写入');
    expect(history.querySelector('[data-entity-save]')).toBeNull();
    expect(draft.inputs.get('name')?.text).toBe('只属于当前强化草稿');
    current=true;
    const reopened=show();
    expect(reopened.querySelector<HTMLTextAreaElement>('[data-entity-field="name"]')?.value).toBe('只属于当前强化草稿');
    // The new section can add an initially absent field without touching its siblings.
    draft.inputs.clear();
    const row=resolveEntityDocument(actions,draft.identity)!;
    setEntityInput(draft,row,'addsFunctionalities',JSON.stringify([{id:'research-park',kind:'parkInit'}]),initial);
    expect(draft.inputs.has('addsFunctionalities')).toBe(true);
    const next=saveEntity(f.game.workingCopies,draft);
    expect(next.revision).toBe(initial.revision+1);
    const updated=resolveEntityDocument(actions,draft.identity)!;
    expect(updated.value).toEqual({...row.value,addsFunctionalities:[{id:'research-park',kind:'parkInit'}]});
    setEntityInput(draft,updated,'notAnAuthorField','1',next);
    expect(draft.inputs.size).toBe(0);
    setEntityInput(draft,updated,'addsFunctionalities',JSON.stringify([{id:'repeat',kind:'parkInit'},{id:'repeat',kind:'parkInit'}]),next);
    expect(()=>saveEntity(f.game.workingCopies,draft)).toThrow('不得重名');
    expect(f.game.workingCopies.get(f.record)).toBe(next);
    expect(draft.inputs.has('addsFunctionalities')).toBe(true);
  } finally { mounts.forEach(m=>m.abort());f.dispose(); }
},20_000);

it('edits and reopens an Enhancement through the existing actual workspace tab',async()=>{
  const f=await fixture();
  try{
    const row=f.base.datapack.enhancements![0];
    f.ctrl.editor.openWorldBrowser(true);
    await vi.waitFor(()=>expect(f.ctrl.editor.openAuthorDeclaration(f.record,'enhancements',row.id)).toBe(true));
    const id=f.ctrl.editor.browseInstances.active!.id;
    const name=()=>f.root.querySelector<HTMLTextAreaElement>('[data-entity-field="name"]')!;
    await vi.waitFor(()=>expect(name()?.value).toBe(row.name));
    name().value='演练强化';
    name().dispatchEvent(new Event('input',{bubbles:true}));
    f.root.querySelector<HTMLButtonElement>('[data-entity-save]')!.click();
    const actions=f.ctrl.editor.createEntityWorkbenchActions();
    await vi.waitFor(()=>expect(resolveEntityDocument(actions,{record:f.record,table:'enhancements',key:row.id})?.value.name).toBe('演练强化'));
    await vi.waitFor(()=>expect(f.game.workingCopies.savedRevision(f.record)).toBe(f.game.workingCopies.get(f.record)!.revision));
    const other=f.base.datapack.enhancements!.find(value=>value.id!==row.id)!;
    expect(f.ctrl.editor.openAuthorDeclaration(f.record,'enhancements',other.id)).toBe(true);
    await vi.waitFor(()=>expect(name()?.value).toBe(other.name));
    expect(f.ctrl.editor.activateEditorBrowseInstance(id)).toBe(true);
    await vi.waitFor(()=>expect(name()?.value).toBe('演练强化'));
    expect(f.game.registry.enhancements.get(row.id)?.name).toBe(row.name);
  }finally{f.dispose();}
},20_000);

it('opens an exact Enhancement attachment by its shared authored occurrence in NEO',async()=>{
  const f=await fixture(),previous=editorLayout.state.neo;
  try{
    editorLayout.setNeo(false);
    const row=f.base.datapack.enhancements!.find(value=>value.attachment.kind==='spot')!;
    expect(row.attachment.kind).toBe('spot');
    if(row.attachment.kind!=='spot')throw Error('fixture needs an explicit spot');
    const target=row.attachment.spotId;
    f.ctrl.editor.openWorldBrowser(true);
    await vi.waitFor(()=>expect(f.ctrl.editor.openAuthorDeclaration(f.record,'enhancements',row.id)).toBe(true));
    const instance=f.ctrl.editor.browseInstances.active!;
    // The same instance was first mounted under Classic. A layout toggle must replace
    // its binder, not just patch the newly rendered tabs into the Classic column.
    expect(f.root.querySelector('[data-switch-tabs="enhancement-inspector"]')).toBeNull();
    const toggle=f.root.querySelector<HTMLButtonElement>('[data-editor-workspace-action="neo"]')!;
    expect(toggle).toBeTruthy();
    toggle.click();
    const switcher=()=>f.root.querySelector<HTMLButtonElement>('[data-switch-tabs="enhancement-inspector"] button[data-column-action="enhancement-inspector:relations"]')!;
    await vi.waitFor(()=>expect(switcher()).toBeTruthy());
    switcher().click();
    const panel=()=>f.root.querySelector<HTMLElement>('[data-enhancement-inspector-page="relations"]')!;
    expect(panel().hidden).toBe(false);
    const link=()=>[...panel().querySelectorAll<HTMLButtonElement>('button[data-author-semantic-reference]')]
      .find(button=>button.dataset.authorSemanticReference?.includes(target)&&!button.disabled);
    await vi.waitFor(()=>expect(link()).toBeTruthy());
    expect(panel().textContent).toContain('引用了谁');
    expect(panel().textContent).toContain('谁引用了我');
    link()!.click();
    await vi.waitFor(()=>expect(f.ctrl.editor.browseInstances.active?.resourceKey).not.toBe(instance.resourceKey));
    expect(f.ctrl.editor.browseInstances.active?.providerKey).toBe('world');
    expect(f.ctrl.editor.browseInstances.active?.resourceKey).toContain(target);
    expect(f.ctrl.editor.activateEditorBrowseInstance(instance.id)).toBe(true);
    await vi.waitFor(()=>expect(panel()?.hidden).toBe(false));
  }finally{f.dispose();editorLayout.setNeo(previous);}
},20_000);

it('reuses the world service summaries and amount dialog, saving only Enhancement.price',async()=>{
  const f=await fixture(),previous=editorLayout.state.neo;
  try{
    editorLayout.setNeo(true);
    const source=f.base.datapack.enhancements!.find(row=>row.id==='base:enhancement:field_logistics')!;
    expect(source.price?.length).toBeGreaterThan(0);
    f.ctrl.editor.openWorldBrowser(true);
    await vi.waitFor(()=>expect(f.ctrl.editor.openAuthorDeclaration(f.record,'enhancements',source.id)).toBe(true));
    const actions=f.ctrl.editor.createEntityWorkbenchActions();
    const identity={record:f.record,table:'enhancements',key:source.id} as const;
    const row=()=>resolveEntityDocument(actions,identity)!;
    const before=structuredClone(row().value);
    const revision=f.game.workingCopies.get(f.record)!.revision;
    const editor=()=>f.root.querySelector<HTMLButtonElement>('[data-enhancement-price]')!;
    const modal=()=>document.querySelector<HTMLElement>('[data-working-list-rows]')?.closest<HTMLElement>('.modal-content')??document.body;
    const amount=()=>document.querySelector<HTMLInputElement>('[data-working-list-field="amount"]')!;
    const changeAmount=(value:string)=>{amount().value=value;amount().dispatchEvent(new Event('input',{bubbles:true}));};
    await vi.waitFor(()=>expect(editor()).toBeTruthy());
    expect(f.root.querySelector('[data-neo-world-functions]')?.textContent).toContain('强化追加');
    expect(f.root.querySelector('[data-neo-world-functions]')?.textContent).toContain('restart');
    expect(f.root.querySelector('[data-entity-field="price"]')).toBeNull();
    editor().click();
    await vi.waitFor(()=>expect(amount()).toBeTruthy());
    changeAmount('987');
    const cancel=modal().querySelector<HTMLButtonElement>('.modal-close')!;
    cancel.click();
    await vi.waitFor(()=>expect(amount()).toBeFalsy());
    expect(f.game.workingCopies.get(f.record)!.revision).toBe(revision);
    expect(row().value).toEqual(before);
    editor().click();
    await vi.waitFor(()=>expect(amount()).toBeTruthy());
    changeAmount(String(source.price![0].amount+1));
    document.querySelector<HTMLButtonElement>('[data-modal-action="commit-working-list"]')!.click();
    const expected={...before,price:source.price!.map((cost,i)=>i?cost:{...cost,amount:cost.amount+1})};
    await vi.waitFor(()=>expect(row().value).toEqual(expected));
    await vi.waitFor(()=>expect(f.game.workingCopies.savedRevision(f.record)).toBe(revision+1));
    expect(f.game.registry.enhancements.get(source.id)?.price).toEqual(source.price);
    const instance=f.ctrl.editor.browseInstances.active!;
    const other=f.base.datapack.enhancements!.find(item=>item.id!==source.id)!;
    expect(f.ctrl.editor.openAuthorDeclaration(f.record,'enhancements',other.id)).toBe(true);
    expect(f.ctrl.editor.activateEditorBrowseInstance(instance.id)).toBe(true);
    await vi.waitFor(()=>expect(editor()).toBeTruthy());
    expect(row().value).toEqual(expected);
  }finally{f.dispose();editorLayout.setNeo(previous);}
},20_000);
