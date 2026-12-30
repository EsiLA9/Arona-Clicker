// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { workingDefinitionFiles } from '../../src/data-services/datapack/working-definitions';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { UIController } from '../../src/ui/controller/controller';
import { createUIContext } from '../../src/ui/runtime/context';
import { createWorldEditorBusinessColumns, renderWorldSessionDetail, worldFileVersionTarget, reuseWorldBrowseState } from '../../src/ui/runtime-editor/world-browser';
import type { WorldBrowserSession } from '../../src/ui/runtime-editor/world-browser';
import { entityTool } from '../../src/ui/workspace/entity-workbench';
import type { EntityDraft } from '../../src/ui/workspace/entity-document';
import type { AuthorFileView } from '../../src/ui/workspace/author-file-versions';
import {acceptedWorldViewEdits} from '../../src/ui/runtime-editor/world-edit-model';
import {editorLayout} from '../../src/ui/workspace/editor-workspace';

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

it('reads one selected World declaration on the native surface without adding current children or using the old file', async () => {
  const f = await fixture();
  try {
    const init = f.base.datapack.inits[0];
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
    const [center] = createWorldEditorBusinessColumns(f.ctx, session, copies, undefined, undefined,
      undefined, undefined, undefined, undefined, undefined, view);
    f.root.innerHTML = center.content!;
    // Historical content may bind navigation; field inputs and save remain read-only.
    expect(f.root.querySelector('h3')?.textContent).toBe('Frozen World A1');
    expect(f.root.querySelector<HTMLInputElement>('[data-ias-working-field="name"]')?.readOnly).toBe(true);
    const link = f.root.querySelector<HTMLButtonElement>('[data-author-semantic-reference]')!;
    expect(JSON.parse(link.dataset.authorSemanticReference!)).toEqual([2, ['areas'], defaultArea,[f.record,'base','areas',defaultArea,null,null,null]]);
    expect(link.disabled).toBe(false);
    expect(f.root.textContent).toContain('找不到引用目标');
    expect(f.root.textContent).toContain('older.json');
    expect(f.root.textContent).not.toContain(init.defaultAreas.find(id => id !== defaultArea) ?? '\0');
    expect(f.root.querySelector('[data-ias-save-action],[data-working-init-action]')).toBeNull();
    const wrong = renderWorldSessionDetail(f.ctx, session, copies, undefined, { ...view, declaration: {
      ...view.declaration!, source: { ...view.declaration!.source!, recordId: 'someone-else' },
    } });
    expect(wrong).toContain('无法读取这条世界声明的所选版本');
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
    const name = () => f.root.querySelector<HTMLTextAreaElement>('[data-entity-field="name"]')!;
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
    expect(name().readOnly).toBe(true);
    name().focus();
    expect(f.root.querySelector('[data-entity-preview]')?.textContent).toContain('Organized past value');
    expect(f.root.querySelector('[data-entity-save]')).toBeNull();
    expect(f.root.querySelector('[data-entity-field="description"]')).toBeNull();
    expect(f.root.textContent).toContain('pre-move/items.json');
    name().value = 'Synthetic stale input';
    name().dispatchEvent(new Event('input', { bubbles: true }));
    expect(f.game.workingCopies.get(f.record)!.revision).toBe(revision);
    mount({ generation: 4, canWrite: () => true, declaration: {
      key: target.contentId!, mode: 'current', value: target.contentValue,
    } });
    expect(name().value).toBe('Unsubmitted current value');
    expect(name().readOnly).toBe(false);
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
    expect(f.root.querySelector<HTMLTextAreaElement>('[data-entity-field="resourceId"]')?.value).toBe(resource.resourceId);
    expect(f.root.querySelector<HTMLTextAreaElement>('[data-entity-field="label"]')?.value).toBe('Explicit historic resource label');
    const missing = html({ ...view, declaration: { key: target.contentId!, mode: 'baseline', unavailable: { message: '同 Mod 存在重复声明。' } } });
    expect(missing).toContain('同 Mod 存在重复声明');
    expect(missing).not.toContain('data-entity-field');
    expect(missing).not.toContain('Explicit historic resource label');
  } finally { f.dispose(); }
}, 20_000);


it('renders selected current World references through the same scope-qualified semantic link without locking the fields', async () => {
  const f=await fixture();
  try {
    const init=f.base.datapack.inits.find(row=>row.defaultAreas.length)!;
    const area=init.defaultAreas[0];
    const session={id:'current-world',state:{provider:{packRecordId:f.record,target:{kind:'init',id:init.id}}},presentation:{title:'unused'}} as unknown as WorldBrowserSession;
    const copies=f.ctrl.workbenchContentRuntime!.workingCopies;
    const view:AuthorFileView={generation:9,canWrite:()=>true,semanticReference:{resolve:(tables,id)=>id===area&&tables.includes('areas')
      ? {kind:'one',owner:f.record,content:{mod:'base',type:'areas',id},label:'Resolved area'}:{kind:'missing'}}};
    f.root.innerHTML=renderWorldSessionDetail(f.ctx,session,copies,undefined,view);
    const link=[...f.root.querySelectorAll<HTMLButtonElement>('[data-author-semantic-reference]')]
      .find(button=>JSON.parse(button.dataset.authorSemanticReference!)[2]===area)!;
    expect(JSON.parse(link.dataset.authorSemanticReference!)).toEqual([9,['areas'],area,[f.record,'base','areas',area,null,null,null]]);
    expect(link.textContent).toBe('Resolved area');
    expect(f.root.querySelector('[data-ias-save-action]')).not.toBeNull();
    expect(f.root.querySelector<HTMLInputElement>('[data-ias-working-field=name]')?.readOnly).toBe(false);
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
    const field=(key:string)=>f.root.querySelector<HTMLSelectElement>('[data-ias-working-field="'+key+'"]');
    await vi.waitFor(()=>{f.ctrl.flushUIUpdates();expect(field('themeId')).not.toBeNull();expect([...field('themeId')!.options].some(option=>option.value===otherTheme)).toBe(true);});
    const set=(key:string,value:string)=>{const input=field(key)!;input.value=value;expect(input.value).toBe(value);input.dispatchEvent(new Event('change',{bubbles:true}));f.ctrl.flushUIUpdates();};
    const row=()=>workingDefinitionFiles(f.game.workingCopies.get(f.record)!,['areas']).flatMap(file=>file.rows).find(item=>item.id===area.id)!.value;
    set('themeId',otherTheme);
    expect(row()).toMatchObject({themeId:otherTheme});
    expect(row()).not.toHaveProperty('theme');
    await vi.waitFor(()=>{f.ctrl.flushUIUpdates();expect([...field('coverPicId')!.options].some(option=>option.value===pic)).toBe(true);});
    set('coverPicId',pic);
    expect(row()).toMatchObject({coverPicId:pic});
    set('coverPicId','');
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
    editorLayout.setNeo(true);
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
  }finally{editorLayout.setNeo(old.neo);f.dispose();}
});
