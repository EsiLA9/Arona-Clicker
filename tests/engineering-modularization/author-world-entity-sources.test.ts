// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { workingDefinitionFiles } from '../../src/data-services/datapack/working-definitions';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { UIController } from '../../src/ui/controller/controller';
import { createUIContext } from '../../src/ui/runtime/context';
import { createWorldEditorBusinessColumns, worldFileVersionTarget, reuseWorldBrowseState } from '../../src/ui/runtime-editor/world-browser';
import type { WorldBrowserSession } from '../../src/ui/runtime-editor/world-browser';
import { entityTool } from '../../src/ui/workspace/entity-workbench';
import type { EntityDraft } from '../../src/ui/workspace/entity-document';
import type { AuthorFileView } from '../../src/ui/workspace/author-file-versions';
import {acceptedWorldViewEdits} from '../../src/ui/runtime-editor/world-edit-model';
import {editorLayout} from '../../src/ui/workspace/editor-workspace';
import {conditionReferenceRows} from '../../src/ui/components/shared/conditions/reference';
import {authorDocumentReadContext} from '../../src/ui/workspace/author-semantic-reference';

function renderWorldSessionDetail(...args: [Parameters<typeof createWorldEditorBusinessColumns>[0], WorldBrowserSession, Parameters<typeof createWorldEditorBusinessColumns>[2], Parameters<typeof createWorldEditorBusinessColumns>[4], AuthorFileView]): string {
  return createWorldEditorBusinessColumns(args[0],args[1],args[2],undefined,args[3],undefined,undefined,undefined,undefined,undefined,args[4])
    .map(column=>column.content ?? '').join('');
}

async function fixture() {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const storage = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  await library.restore(storage);
  await game.workingCopies.restore(storage);
  const initial = library.configuration();
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'world-entity-0643').pack;
  const configured = game.applyPackConfiguration({
    enabledIds: initial.enabledIds.map(id => id === base.id ? edit.id : id),order:library.configuration().order,
  });
  expect(configured.ok).toBe(true);
  await configured.persistence;
  await game.openPackWorkingCopy(edit.id);
  const root = document.body.appendChild(document.createElement('main'));
  const ctrl = new UIController(game, root, undefined, configuration);
  const ctx = createUIContext(ctrl.game);
  return { game, base, record:edit.id, root, ctrl, ctx, dispose() { ctrl.destroy(); game.dispose(); root.remove(); } };
}

it('reads one selected World declaration on the native surface without adding current children or using the old file', async () => {
  const f = await fixture();
  try {
    const init = f.base.datapack.inits[0];
    expect(entityTool(() => f.ctrl.editor.createEntityWorkbenchActions()).restoreRecord?.([f.record, 'inits', init.id])).toBeUndefined();
    const session = { id: 'history-world', state: { provider: { packRecordId: f.record,
      target: { kind: 'init', id: init.id } } }, presentation: { title: 'unused' } } as unknown as WorldBrowserSession;
    const copies = f.ctrl.workbenchContentRuntime!.workingCopies;
    const current = worldFileVersionTarget(f.ctx, session, f.ctrl.workbenchContentRuntime);
    expect(current?.contentId).toEqual({ mod: 'base', type: 'inits', id: init.id });
    expect(current?.contentValue).toMatchObject({ id: init.id });
    const defaultArea = 'base:area:explicitly-listed';
    const start = 'base:story:not-in-current';
    const view: AuthorFileView = { generation: 2, canWrite: () => false, declaration: {
      key: current!.contentId!, mode: 'baseline', value: { id: init.id, name: 'Frozen World A1',
        defaultAreas: [defaultArea], startStoryId: start },
      source: { recordId: f.record, recordEpoch: 'fake', label: 'The predecessor', path: 'older.json', documentPointer: '/inits/4' },
    }, semanticReference: { resolve: (_types, id) => id === defaultArea
      ? { kind: 'one', owner: f.record, content: { mod: 'base', type: 'areas', id } } : { kind: 'missing' } } };
    f.root.innerHTML = renderWorldSessionDetail(f.ctx,session,copies,undefined,view);
    // Historical declaration displays its own IDs; it never reopens a current counterpart.
    expect(f.root.querySelector<HTMLInputElement>('[data-ias-working-field=name]')?.value).toBe('Frozen World A1');
    expect(f.root.querySelector('[data-ias-working-field=name]:not([readonly]):not([disabled])')).toBeNull();
    expect(f.root.querySelector('[data-author-semantic-reference]')).toBeNull();
    session.state.neoPage='defaults';
    f.root.innerHTML=renderWorldSessionDetail(f.ctx,session,copies,undefined,view);
    expect(f.root.textContent).toContain(defaultArea);
    expect(f.root.querySelector('[data-author-semantic-reference]')).toBeNull();
    session.state.neoPage='start';
    f.root.innerHTML=renderWorldSessionDetail(f.ctx,session,copies,undefined,view);
    expect(f.root.textContent).toContain(start);
    expect(f.root.textContent).toContain('历史引用');
    expect(f.root.textContent).toContain('older.json');
    expect(f.root.textContent).not.toContain(init.defaultAreas.find(id => id !== defaultArea) ?? '\0');
    expect(f.root.querySelector('[data-ias-save-action],[data-working-init-action]')).toBeNull();
    const wrong = renderWorldSessionDetail(f.ctx, session, copies, undefined, { ...view, declaration: {
      ...view.declaration!, source: { ...view.declaration!.source!, recordId: 'someone-else' },
    } });
    expect(wrong).toContain('当前声明无法读取');
    expect(wrong).not.toContain('Frozen World A1');
    expect(wrong).not.toContain(init.name);
  } finally { f.dispose(); }
});

it('opens an ordinary Entity under a logical key and keeps unsubmitted fields separate from its historical form', async () => {
  const f = await fixture();
  const mounts: AbortController[] = [];
  try {
    const item = f.base.datapack.items!.find(row => typeof row.name === 'string')!;
    f.ctrl.editor.openWorldBrowser(true);
    await vi.waitFor(() => expect(f.ctrl.editor.openAuthorDeclaration(f.record, 'items', item.id)).toBe(true));
    const instance = f.ctrl.editor.browseInstances.active!;
    const state = instance.state as Parameters<ReturnType<typeof entityTool>['project']>[1];
    const draft = state.tool as EntityDraft;
    const provider = entityTool(() => f.ctrl.editor.createEntityWorkbenchActions());
    const target = provider.fileVersions!(f.ctx, state)!;
    expect(target.contentId).toEqual({ mod: 'base', type: 'items', id: item.id });
    const mount = (fileView?: AuthorFileView) => {
      mounts.splice(0).forEach(x => x.abort());
      const { columns } = provider.project(f.ctx, state, undefined, fileView);
      f.root.innerHTML = '';
      const workbench = f.root.appendChild(document.createElement('section'));
      workbench.dataset.editorWorkspace = '';
      for (const column of columns) {
        const host = workbench.appendChild(document.createElement('div'));
        host.dataset.slot = column.slot;
        host.innerHTML = column.content ?? '';
        const bound = new AbortController();
        mounts.push(bound);
        column.bind?.(host, bound.signal);
      }
    };
    const name = () => f.root.querySelector<HTMLTextAreaElement>('[data-neo-entity-field="name"]')!;
    const revision = f.game.workingCopies.get(f.record)!.revision;
    mount();
    expect(name().value).toBe(item.name);
    name().value = 'Unsubmitted current value';
    name().dispatchEvent(new Event('input', { bubbles: true }));
    expect(draft.inputs.size).toBe(1);
    expect(target.declarationRestoreBlocked?.()).toContain('尚未提交');

    const view: AuthorFileView = { generation: 3, canWrite: () => false, declaration: {
      key: target.contentId!, mode: 'lastRunnable', value: { id: item.id, name: 'Organized past value', rarity: 'common' },
      source: { recordId: f.record, recordEpoch: 'fake', label: 'Last organized', path: 'pre-move/items.json', documentPointer: '/items/5' },
    } };
    mount(view);
    expect(name().value).toBe('Organized past value');
    expect(name().disabled).toBe(true);
    name().focus();
    expect(name().value).not.toBe('Unsubmitted current value');
    expect(f.root.querySelector('[data-neo-entity-field]:not([disabled]):not([readonly])')).toBeNull();
    expect(f.root.querySelector<HTMLInputElement>('[data-neo-entity-field="description"]')?.value ?? '').toBe('');
    expect(f.root.textContent).toContain('pre-move/items.json');
    name().value = 'Synthetic stale input';
    name().dispatchEvent(new Event('input', { bubbles: true }));
    expect(f.game.workingCopies.get(f.record)!.revision).toBe(revision);
    mount({ generation: 4, canWrite: () => true, declaration: {
      key: target.contentId!, mode: 'current', value: target.contentValue,
    } });
    expect(name().value).toBe('Unsubmitted current value');
    expect(name().disabled).toBe(false);
  } finally { mounts.splice(0).forEach(x => x.abort()); f.dispose(); }
}, 20_000);


it('uses resourceId for ordinary Entity identity and never falls back to the current reference or fields when a historical read is unavailable', async () => {
  const f = await fixture();
  try {
    const resource = f.base.datapack.resourceDefinitions!.find(row => row.resourceId.startsWith('base:'))!;
    f.ctrl.editor.openWorldBrowser(true);
    await vi.waitFor(() => expect(f.ctrl.editor.openAuthorDeclaration(f.record, 'resourceDefinitions', resource.resourceId)).toBe(true));
    const provider = entityTool(() => f.ctrl.editor.createEntityWorkbenchActions());
    const state = f.ctrl.editor.browseInstances.active!.state as Parameters<typeof provider.project>[1];
    const target = provider.fileVersions!(f.ctx, state)!;
    expect(target.contentId).toEqual({ mod: 'base', type: 'resourceDefinitions', id: resource.resourceId });
    const view: AuthorFileView = { generation: 6, canWrite: () => false, declaration: {
      key: target.contentId!, mode: 'baseline',
      value: { resourceId: resource.resourceId, label: 'Explicit historic resource label', wallet: 'Global' },
      source: { recordId: f.record, recordEpoch: 'fake', label: 'The predecessor', path: 'old/resource.json', documentPointer: '/resourceDefinitions/0' },
    } };
    const html = (current: AuthorFileView) => provider.project(f.ctx, state, undefined, current).columns.map(column => column.content).join('');
    f.root.innerHTML = html(view);
    expect(f.root.textContent).toContain(resource.resourceId);
    expect(f.root.querySelector<HTMLTextAreaElement>('[data-neo-entity-field="label"]')?.value).toBe('Explicit historic resource label');
    const missing = html({ ...view, declaration: { key: target.contentId!, mode: 'baseline', unavailable: { message: '同 Mod 存在重复声明。' } } });
    expect(missing).toContain('同 Mod 存在重复声明');
    expect(missing).not.toContain('data-neo-entity-field');
    expect(missing).not.toContain('Explicit historic resource label');
  } finally { f.dispose(); }
}, 20_000);


it('renders selected current World references through the same scope-qualified semantic link without locking the fields', async () => {
  const f=await fixture();
  try {
    const init=f.base.datapack.inits.find(row=>row.defaultAreas.length)!;
    const area=init.defaultAreas[0];
    f.ctrl.editor.openWorldBrowser(true);
    await vi.waitFor(()=>expect(f.ctrl.editor.openAuthorDeclaration(f.record,'inits',init.id)).toBe(true));
    const refresh=()=>f.ctrl.flushUIUpdates();
    const tab=(page:string)=>f.root.querySelector<HTMLButtonElement>('[data-column-action="world-editor-page:'+page+'"]')!;
    await vi.waitFor(()=>{refresh();expect(tab('defaults')).toBeTruthy();});
    tab('defaults').click();refresh();
    const link=()=>[...f.root.querySelectorAll<HTMLButtonElement>('[data-neo-world-defaults] [data-author-semantic-reference]')].find(button=>JSON.parse(button.dataset.authorSemanticReference!)[8]?.content.id===area);
    await vi.waitFor(()=>{refresh();expect(link()).toBeTruthy();});
    const address=JSON.parse(link()!.dataset.authorSemanticReference!);
    expect(address[8].owner).toBe(f.record);
    expect(address[8].content).toEqual({mod:'base',type:'areas',id:area});
    expect(address[8].path).toBeTruthy();
    expect(link()!.disabled).toBe(false);
    tab('basic').click();refresh();
    expect(f.root.querySelector('[data-ias-save-action]')).not.toBeNull();
    expect(f.root.querySelector<HTMLInputElement>('[data-ias-working-field=name]')?.disabled).toBe(false);
  } finally {f.dispose();}
});


it('edits shared visual references in the real IAS source document without copying a Theme or Pic', async () => {
  const f=await fixture();
  try {
    const area=f.base.datapack.areas.find(row=>row.id==='base:area:schale_main')!;
    const otherTheme=f.base.datapack.themes!.filter(row=>row.id!==area.themeId).at(-1)!.id;
    const pic=f.base.datapack.pics![0].id;
    f.ctrl.editor.openWorldBrowser(true);
    await vi.waitFor(()=>expect(f.ctrl.editor.openAuthorDeclaration(f.record,'areas',area.id)).toBe(true));
    const refresh=()=>f.ctrl.flushUIUpdates();
    const field=(key:string)=>f.root.querySelector<HTMLElement>('[data-nv-key="'+key+'"]');
    const set=async(key:string,value:string)=>{
      await vi.waitFor(()=>{refresh();expect(field(key)).not.toBeNull();});
      if(!value){field(key)!.querySelector<HTMLButtonElement>('[data-nv-remove]')!.click();refresh();return;}
      field(key)!.querySelector<HTMLButtonElement>('[data-nv-pick]')!.click();refresh();
      const modal=document.querySelector<HTMLElement>('.modal-panel.nv-picker')!;
      expect(modal).toBeTruthy();
      const selector='[data-nv-value="'+value+'"]';
      if(!modal.querySelector(selector)){
        const search=modal.querySelector<HTMLInputElement>('input[type="search"]')!;
        expect(search).not.toBeNull();search.value=value;search.dispatchEvent(new Event('input',{bubbles:true}));refresh();
      }
      await vi.waitFor(()=>{refresh();expect(modal.querySelector(selector),value+"\n"+modal.innerText).not.toBeNull();});
      modal.querySelector<HTMLButtonElement>(selector)!.click();
      modal.querySelector<HTMLButtonElement>('[data-modal-action=apply]')!.click();refresh();
    };
    const row=()=>workingDefinitionFiles(f.game.workingCopies.get(f.record)!,['areas']).flatMap(file=>file.rows).find(item=>item.id===area.id)!.value;
    await set('themeId',otherTheme);
    expect(row()).toMatchObject({themeId:otherTheme});
    expect(row()).not.toHaveProperty('theme');
    await vi.waitFor(()=>{
      refresh();
      const view=f.ctrl.editor.workbench.authorFileView();
      const candidate=view.semanticReference?.resolve(['pics'],pic);
      expect(candidate,JSON.stringify({pic,candidates:f.ctrl.editor.authoringProjectIndex()?.candidates('pics',pic)})).toMatchObject({kind:'one'});
    });
    await set('coverPicId',pic);
    expect(row()).toMatchObject({coverPicId:pic});
    await set('coverPicId','');
    expect(row()).not.toHaveProperty('coverPicId');
  } finally { f.dispose(); }
},20000);
it('retains the exact accepted working copy only for a reopened logical World declaration in the same source',async()=>{
  const f=await fixture();
  try{
    const init=f.base.datapack.inits[0];
    const ref={kind:'init' as const,id:init.id};
    const previous={provider:{target:ref,packRecordId:f.record,sourceKey:'pack:'+f.record},neoPage:'defaults' as const};
    const accepted=f.game.workingCopies.get(f.record)!;
    acceptedWorldViewEdits.set(previous,accepted);
    const requested={provider:{...previous.provider,workingRevision:accepted.revision+1}};
    const reopened=reuseWorldBrowseState(previous,requested);
    expect(reopened.provider).toBe(requested.provider);
    expect(reopened.neoPage).toBe(previous.neoPage);
    expect(acceptedWorldViewEdits.get(reopened)).toBe(accepted);
    const otherSource=reuseWorldBrowseState(previous,{provider:{...previous.provider,packRecordId:'other',sourceKey:'pack:other'}});
    const otherEntity=reuseWorldBrowseState(previous,{provider:{...previous.provider,target:{kind:'init',id:'other'}}});
    expect(acceptedWorldViewEdits.get(otherSource)).toBeUndefined();
    expect(acceptedWorldViewEdits.get(otherEntity)).toBeUndefined();
  }finally{f.dispose();}
});

it('NEO shows actual readonly current-runtime World content without author inputs or inferred historical relations',async()=>{
  const f=await fixture();const old=editorLayout.state;
  try{
    const area=f.base.datapack.areas.find(row=>row.id==='base:area:schale_main')!;

    const session={id:'installed-world',state:{provider:{target:{kind:'area',id:area.id},packRecordId:f.record,sourceKey:'pack:'+f.record}},presentation:{title:area.name}} as unknown as WorldBrowserSession;
    const readOnly={generation:1,canWrite:()=>false};
    const [center,right]=createWorldEditorBusinessColumns(f.ctx,session,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,readOnly);
    f.root.innerHTML=(center.content??'')+(right.content??'');
    expect(f.root.querySelector('[data-neo-world-info]')?.textContent).toContain(area.id);
    expect(f.root.querySelector<HTMLTextAreaElement>('[data-world-detail] [data-ias-working-field="description"]')?.value).toBe(area.description);
    expect(f.root.textContent).toContain('当前运行来源');
    expect(f.root.querySelector('[data-ias-working-field]:not([readonly]):not([disabled]), [data-ias-save-action]')).toBeNull();
    expect(f.root.querySelector('[data-neo-world-info] [data-neo-author-relations]')).not.toBeNull();
    expect(f.root.querySelector('[data-neo-world-info] [data-author-semantic-reference]')).toBeNull();
    const historical={...readOnly,declaration:{key:{mod:'base',type:'areas' as const,id:area.id},mode:'baseline' as const,unavailable:{message:'历史版本不可用'}}};
    expect(renderWorldSessionDetail(f.ctx,session,undefined,undefined,historical)).not.toContain(area.description);
  }finally{f.dispose();}
});

it('does not expose current Pic or gacha candidate data in historical Entity declarations', async () => {
  const f=await fixture();
  try {
    const pic=f.base.datapack.pics!.find(row=>row.label && row.label!==row.id)!;
    const item=f.base.datapack.items![0];
    const pool=f.base.datapack.gachaPools![0];
    expect(pic).toBeDefined();
    expect(pool).toBeDefined();
    f.ctrl.editor.openWorldBrowser(true);
    const provider=entityTool(()=>f.ctrl.editor.createEntityWorkbenchActions());
    for(const sample of [
      {table:'items' as const,id:item.id,value:{...item,iconPicId:pic.id},ref:pic.id,label:pic.label!},
      {table:'gachaPools' as const,id:pool.id,value:{...pool},ref:pool.currency,label:f.base.datapack.resourceDefinitions!.find(row=>row.resourceId===pool.currency)?.label??''}
    ]) {
      await vi.waitFor(()=>expect(f.ctrl.editor.openAuthorDeclaration(f.record,sample.table,sample.id)).toBe(true));
      const state=f.ctrl.editor.browseInstances.active!.state as Parameters<typeof provider.project>[1];
      const target=provider.fileVersions!(f.ctx,state)!;
      // A current read-only view has no editing permission, but its current
      // reference catalog is still a legitimate read source.
      const current:AuthorFileView={generation:9,canWrite:()=>false,declaration:{key:target.contentId!,mode:'current',value:target.contentValue}};
      f.root.innerHTML=provider.project(f.ctx,state,undefined,current).columns.map(col=>col.content).join('');
      expect(f.root.querySelector('[data-nv-pick]')).not.toBeNull();
      expect(f.root.querySelector<HTMLInputElement>('[data-nv-input]')?.readOnly).toBe(true);
      const view:AuthorFileView={generation:10,canWrite:()=>false,declaration:{key:target.contentId!,mode:'lastRunnable',value:sample.value,
        source:{recordId:f.record,recordEpoch:'fake',label:'Past declaration',path:'old/entity.json',documentPointer:'/0'}}};
      expect(conditionReferenceRows({ctx:f.ctx,kind:'resource',recordId:f.record}).length).toBeGreaterThan(0);
      expect(conditionReferenceRows({ctx:authorDocumentReadContext(f.ctx,view),kind:'resource',recordId:f.record})).toEqual([]);
      for (const mode of ['lastRunnable','baseline'] as const) {
        f.root.innerHTML=provider.project(f.ctx,state,undefined,{...view,declaration:{...view.declaration!,mode}}).columns.map(col=>col.content).join('');
        expect(f.root.innerHTML).toContain(sample.ref);
        if(sample.label && sample.label!==sample.ref) expect(f.root.innerHTML).not.toContain(sample.label);
        expect(f.root.querySelector('[data-nv-pick],[data-nv-open],[data-author-semantic-reference]')).toBeNull();
      }
    }
  } finally { f.dispose(); }
}, 20_000);
