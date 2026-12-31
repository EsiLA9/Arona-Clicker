// @vitest-environment happy-dom
import { expect,it,vi } from 'vitest';
import { Blob as NodeBlob } from 'node:buffer';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { createAppRuntimeWithLibrary } from '../../../src/app/runtime-bootstrap';
import { UIController } from '../../../src/ui/controller/controller';
import { editorLayout } from '../../../src/ui/workspace/editor-workspace';
import { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';
import type { StoryEntryDef } from '../../../src/data-services/contracts/story-entry';
import { readWorkingProject } from '../../../src/data-services/datapack/working-copy';
import '../../../src/ui/runtime/service-definitions';

async function fixture(run: (f:{game:ReturnType<typeof createAppRuntimeWithLibrary>['game'];library:ReturnType<typeof createAppRuntimeWithLibrary>['library'];ui:UIController;root:HTMLElement;record:string;base:string;click:(selector:string)=>void;refresh:()=>void})=>Promise<void>) {
  vi.stubGlobal('Blob',NodeBlob); vi.stubGlobal('IDBKeyRange',IDBKeyRange);
  const store=new IndexedDbPackSnapshotStore('neo-entry-pack',undefined,undefined,new IDBFactory());
  const {game,library,configuration}=createAppRuntimeWithLibrary(); const root=document.body.appendChild(document.createElement('main'));
  const old=editorLayout.state;let ui:UIController|undefined;
  try {
    await game.restorePackManager(store);await game.workingCopies.restore(store);game.applyEnabledPacks();
    const base=game.getRunningPackId('base')!,fork=await game.createAuthorEditingPack(base,'neo-entry-test');
    expect(fork.ok,fork.message).toBe(true);const record=fork.packRecordId!;
    expect((await game.applyWorkspaceConfiguration({enabledIds:library.configuration().enabledIds.map(id=>id===base?record:id),order:library.configuration().order},true)).ok).toBe(true);
    await game.openAuthoringWorkingView(record);game.retireLegacyAuthoring();
    ui=new UIController(game,root,undefined,configuration);ui.mount();ui.navigateToService('settings');ui.render();
    const controller=ui; const refresh=()=>controller.flushUIUpdates();
    const click=(selector:string)=>{const button=document.querySelector<HTMLElement>(selector);expect(button,selector).not.toBeNull();button!.click();refresh();};
    click('#advanced-editor-launch');
    await run({game,library,ui,root,record,base,click,refresh});
  }finally{ui?.destroy();game.dispose();root.remove();localStorage.clear();await store.close();vi.unstubAllGlobals();}
}

it('edits active, random and affection Entry declarations in their actual NEO workbench with shared reward controls and independent tab scroll', async()=>fixture(async({game,ui,root,record,click,refresh})=>{
  const id='base:activestory:schale_welcome';
  const open=async(table:string,key:string)=>vi.waitFor(()=>{expect(ui.editor.openAuthorDeclaration(record,table,key)).toBe(true);refresh();},{timeout:5000});
  await open('activeStories',id);
  await vi.waitFor(()=>{refresh();expect(root.querySelector('.neo-entry-fields')).not.toBeNull();});
  const rev=()=>game.workingCopies.get(record)!.revision;
  const getEntry=async()=>(await readWorkingProject(game.workingCopies.get(record)!)).definitions.find(row=>row.table==='activeStories'&&row.key===id)!.value as StoryEntryDef;
  const title=root.querySelector<HTMLInputElement>('[data-story-working-field="openingTitle"]')!;
  expect(title.readOnly).toBe(false);title.focus(); title.value='入口验证';title.dispatchEvent(new Event('input',{bubbles:true}));refresh();
  expect((await getEntry()).openingTitle).toBe('入口验证');
  await vi.waitFor(()=>{refresh();expect(root.querySelector('.neo-relations')?.textContent).toContain('schale_welcome');},{timeout:5000});
  expect(root.querySelector('.neo-flag-table')).not.toBeNull();
  const viewport=()=>root.querySelector<HTMLElement>('.story-editor-center .neo-entry')!;
  const tab=(key:string)=>click(`[data-column-action="story-editor-entry-tab:${key}"]`);
  viewport().scrollTop=78;tab('rewards');expect(root.querySelector('.neo-effect-summary')).not.toBeNull();
  const before=rev();click('[data-working-list="completionReward.first"]');
  expect(document.querySelector('.modal-panel .neo-effect-list')).not.toBeNull();
  click('.modal-panel [data-neo-gap=""]');
  const newRow=()=>[...document.querySelectorAll<HTMLElement>('.modal-panel .neo-effect-row')].at(-1)!;
  const target=newRow().querySelector<HTMLSelectElement>('[data-working-list-field="target"]')!;
  const option=[...target.options].find(option=>!option.disabled&&option.value)!;
  target.value=option.value;target.dispatchEvent(new Event('change',{bubbles:true}));
  const amount=newRow().querySelector<HTMLInputElement>('[data-working-list-field="value"]')!;amount.value='5';amount.dispatchEvent(new Event('input',{bubbles:true}));
  newRow().querySelector<HTMLButtonElement>('[data-neo-row-action="copy"]')!.click();
  expect(rev()).toBe(before);click('.modal-panel .modal-foot .modal-close');expect(rev()).toBe(before);
  click('[data-working-list="completionReward.first"]');click('.modal-panel [data-neo-gap=""]');
  const target2=newRow().querySelector<HTMLSelectElement>('[data-working-list-field="target"]')!;target2.value=option.value;target2.dispatchEvent(new Event('change',{bubbles:true}));
  const value=newRow().querySelector<HTMLInputElement>('[data-working-list-field="value"]')!;value.value='5';value.dispatchEvent(new Event('input',{bubbles:true}));
  click('[data-modal-action="commit-working-list"]');await vi.waitFor(()=>{refresh();expect(document.querySelector('.modal-panel .neo-effect-list')).toBeNull();});
  expect(rev()).toBe(before+1);
  expect((await getEntry()).completionReward).toMatchObject({first:expect.arrayContaining([expect.objectContaining({op:'addResource',target:option.value,value:5})])});
  viewport().scrollTop=45;tab('basic');expect(viewport().scrollTop).toBe(78);tab('rewards');expect(viewport().scrollTop).toBe(45);
  tab('gates'); const beforeCondition=rev();click('[data-working-condition="triggerCondition"]');expect(document.querySelector('.modal-panel')).not.toBeNull();click('.modal-panel .modal-foot .modal-close');expect(rev()).toBe(beforeCondition);
  tab('organize');expect(viewport().textContent).toContain('故事归属');
  const tag=root.querySelector<HTMLInputElement>('[data-nv-key="tags"] input')!;
  const prior=rev();
  tag.focus();tag.value='school/abydos';
  tag.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:true}));
  expect(document.querySelector('.nv-quick')).toBeNull();
  tag.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'school/abydos'}));
  expect(document.querySelector('.nv-quick')).not.toBeNull();
  expect(rev()).toBe(prior);
  tag.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
  refresh();
  expect((await getEntry()).tags).toContainEqual(['school','abydos']);
  expect(rev()).toBe(prior+1);
  const currentInits=(await getEntry()).availableInits;
  const addedInit=[...game.registry.inits.keys()].find(id=>!currentInits.includes(id));
  expect(addedInit).toBeDefined();
  await vi.waitFor(()=>{
    refresh();
    const resolved=ui.editor.authoringProjectIndex()?.resolve({recordId:record,table:'inits',key:addedInit!});
    expect(resolved?.kind).toBe('unique');
    expect(resolved?.kind==='unique'&&resolved.row.revision).toBe(prior+1);
    expect(root.querySelector('[data-nv-key="availableInits"] [data-nv-pick]')).not.toBeNull();
  },{timeout:5000});
  click('[data-nv-key="availableInits"] [data-nv-pick]');
  const targetInit='.nv-picker [data-row][data-nv-value="'+addedInit+'"]';
  expect(document.querySelector(targetInit),document.querySelector('.nv-picker')?.textContent??'Init picker did not open').not.toBeNull();
  click(targetInit);
  expect(rev()).toBe(prior+1);
  click('.nv-picker [data-modal-action="apply"]');
  expect(rev()).toBe(prior+2);
  expect((await getEntry()).availableInits).toEqual([...currentInits,addedInit]);
  expect(document.querySelector('.nv-picker')).toBeNull();
  tab('basic');expect(root.querySelector<HTMLInputElement>('[data-story-working-field="openingTitle"]')?.value).toBe('入口验证');
  for (const kind of ['random','affection'] as const) {
    const entry=[...game.registry.storyEntries.values()].find(item=>item.activation.kind===kind)!;await open('passiveStories',entry.id);
    await vi.waitFor(()=>{refresh();expect(root.querySelector('.neo-entry-channel')?.textContent).toContain(kind==='random'?'随机':'好感');});
    expect(root.querySelector(kind==='random'?'[data-working-entry-field="activation.weight"]':'[data-nv-key="owner"]')).not.toBeNull();
  }
}),40_000);

it('resolves teachers and public NPCs from author files and forks the bundled Base without replacing the old draft',async()=>fixture(async({game,ui,root,record,base,click,refresh})=>{
  const initial=game.workingCopies.get(record)!;
  const project=await readWorkingProject(initial);
  expect(project.definitions.filter(d=>d.table==='npcs').map(d=>d.key)).toContain('base:npc:teacher');
  await vi.waitFor(()=>expect(ui.editor.openAuthorDeclaration(record,'stories','base:story:schale_welcome')).toBe(true),{timeout:5000});
  const row='[data-neo-node="p3-body"]';
  await vi.waitFor(()=>{refresh();expect(root.querySelector(row)?.textContent).toContain('老师');},{timeout:5000});
  const original=location.href;
  try {
    history.replaceState(null,'','?debugSpeaker=1');
    const stream=()=>root.querySelector<HTMLElement>('[data-scroll-key="neo-story-center"]')!;
    const originalStream=stream();
    originalStream.scrollTop=427;
    // Simulate a transient layout shift during the inspector swap in a layoutless DOM.
    Object.defineProperty(originalStream,'clientHeight',{configurable:true,value:320});
    const anchor=originalStream.querySelector<HTMLElement>('[data-neo-node]')!;
    const bounds=vi.spyOn(anchor,'getBoundingClientRect').mockImplementation(()=>
      new DOMRect(0,originalStream.querySelector('.is-selected[data-neo-node]')?12:64,200,50));
    const changes=new MutationObserver(()=>{});
    changes.observe(originalStream,{subtree:true,attributes:true,childList:true,characterData:true});
    const mount=vi.spyOn(ui.columns,'mount');
    click(row);
    expect(mount).not.toHaveBeenCalled();
    expect(changes.takeRecords().map(change=>[change.attributeName,change.target===root.querySelector(row)])).toEqual([['class',true]]);
    const other=originalStream.querySelector<HTMLElement>('[data-neo-node]:not([data-neo-node="p3-body"])')!;
    click(`[data-neo-node="${other.dataset.neoNode}"]`);
    expect(originalStream.querySelector('.is-selected[data-neo-node]')===other).toBe(true);
    expect(root.querySelector<HTMLElement>('[data-neo-fields]')?.dataset.neoFields).toBe(other.dataset.neoNode);
    expect(changes.takeRecords().map(change=>change.attributeName)).toEqual(['class','class']);
    click(row);
    expect(mount).not.toHaveBeenCalled();
    mount.mockRestore();
    changes.disconnect();
    bounds.mockRestore();
    Reflect.deleteProperty(originalStream,'clientHeight');
    expect(stream()===originalStream).toBe(true);
    expect(stream().scrollTop).toBe(427);
    const report=root.querySelector<HTMLTextAreaElement>('[data-speaker-debug] textarea')!;
    expect(report.readOnly).toBe(true);
    expect(JSON.parse(report.value)).toMatchObject({speaker:'base:npc:teacher',enabledMatches:1,
      scoped:{teacher:true},context:{working:{teacher:true},runtime:{teacher:true}}});
  } finally { history.replaceState(null,'',original); }
  const field='[data-nv-key="sender"]';
  expect(root.querySelector(field)?.textContent).toContain('base:npc:teacher');
  click(field+' [data-nv-pick]');
  expect(document.querySelector('[data-nv-value="teacher"]')?.textContent).toContain('老师');
  expect(document.querySelector('[data-nv-value="npc:base:npc:ayane"]')?.textContent).toContain('彩奈');
  click('.nv-picker .modal-close');
  click('.story-editor-right [data-column-back]');
  expect(root.querySelector<HTMLElement>('[data-scroll-key="neo-story-center"]')!.scrollTop).toBe(427);
  expect(game.workingCopies.get(record)!.revision).toBe(initial.revision);
  click('[data-editor-work-type="pack-management"]');
  await vi.waitFor(()=>{refresh();expect(root.querySelector('.neo-pack-management')).not.toBeNull();});
  click(`[data-pack-select="${record}"]`);
  click(`[data-from-base][data-pack-create-editing="${base}"]`);
  const version=document.querySelector<HTMLInputElement>('[data-pack-editing-version]')!;
  version.value='neo-fresh';
  click('[data-modal-action="create-and-stage-base"]');
  await vi.waitFor(()=>{refresh();expect(document.querySelector('[data-modal-action="create-and-stage-base"]')).toBeNull();},{timeout:5000});
  expect(game.getRunningPackId('base')).toBe(record);
  expect(game.workingCopies.get(record)!.revision).toBe(initial.revision);
  const fresh=game.getPackCatalog().entries.find(item=>item.modName==='base'&&item.version==='neo-fresh')!;
  expect(ui.packConfiguration.read()?.draftEnabledIds,JSON.stringify(ui.packConfiguration.read()?.lastResult)).toContain(fresh.id);
  await vi.waitFor(()=>{refresh();
    expect(root.querySelector(`[data-pack-id="${fresh.id}"]`)?.closest('[data-pack-dropzone]')?.getAttribute('data-pack-dropzone'),
      root.querySelector('.neo-pack-management')?.textContent?.slice(-420)).toBe('enabled');
  });
}),40_000);

it('remembers explicit NEO viewer pages across instances without changing their authored contents',async()=>fixture(async({game,ui,root,record,click,refresh})=>{
  const entry=(await readWorkingProject(game.workingCopies.get(record)!)).definitions.filter(row=>row.table==='activeStories').map(row=>row.key).filter(Boolean) as string[];
  expect(entry.length).toBeGreaterThan(1);
  const stories=(await readWorkingProject(game.workingCopies.get(record)!)).definitions.filter(row=>row.table==='stories').map(row=>row.key).filter(Boolean) as string[];
  const open=async(table:string,key:string,tab:string)=>{
    await vi.waitFor(()=>{expect(ui.editor.openAuthorDeclaration(record,table,key)).toBe(true);refresh();});
    await vi.waitFor(()=>{refresh();expect(root.querySelector('[data-column-action="'+tab+'"][aria-selected="true"]')).not.toBeNull();});
  };
  const rev=game.workingCopies.get(record)!.revision;
  await open('activeStories',entry[0]!,'story-editor-entry-tab:basic');
  click('[data-column-action="story-editor-entry-tab:rewards"]');
  await open('activeStories',entry[1]!,'story-editor-entry-tab:rewards');
  click('[data-column-action="story-editor-entry-tab:gates"]');
  await open('activeStories',entry[0]!,'story-editor-entry-tab:gates');
  await open('stories',stories[0]!,'story-editor-inspector-tab:overview');
  click('[data-column-action="story-editor-inspector-tab:relations"]');
  await open('stories',stories[1]!,'story-editor-inspector-tab:relations');
  click('[data-column-action="story-editor-inspector-tab:flags"]');
  await open('stories',stories[0]!,'story-editor-inspector-tab:flags');
  expect(game.workingCopies.get(record)!.revision).toBe(rev);
  expect(editorLayout.viewChoice('entry.center.page')).toBe('gates');
  expect(editorLayout.viewChoice('story.right.inspector')).toBe('flags');
}),40000);

it('keeps one pack-management selection and draft across views, retains hidden selection, and confirms removal only for a local disposable copy',async()=>fixture(async({game,library,ui,root,base,click,refresh})=>{
  const spare=await game.createAuthorEditingPack(base,'neo-spare');expect(spare.ok,spare.message).toBe(true);const id=spare.packRecordId!;
  click('[data-editor-work-type="pack-management"]');await vi.waitFor(()=>{refresh();expect(root.querySelector('.neo-pack-management')).not.toBeNull();});
  const inspector=()=>root.querySelector('.neo-pack-inspector')?.textContent;
  const scopeTabs=()=>Array.from(root.querySelectorAll('[data-switch-tabs="pack-scope"] [role="tab"]'),tab=>[tab.getAttribute('data-datapack-mode'),tab.getAttribute('aria-selected')]);
  expect(scopeTabs()).toEqual([['classic','true'],['development','false']]);
  click('[data-pack-select="'+base+'"]');
  expect(inspector()).toMatch(/导出时间.*?\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}/s);
  click('[data-pack-select="gameplay-b@1.0.1"]');
  expect(inspector()).toMatch(/导出时间.*?未记录/s);
  const selected=()=>root.querySelector('.editor-pack-row.is-selected')?.getAttribute('data-pack-id');
  click(`[data-pack-select="${id}"]`);expect(selected()).toBe(id);
  expect(root.querySelector('.neo-pack-inspector')?.textContent).toContain('本地编辑副本');
  expect(root.querySelectorAll('.editor-pack-list-shell[data-overlay-scrollbar-bound]')).toHaveLength(2);
  click('[data-datapack-mode="development"]');expect(root.querySelector('.neo-pack-inspector')?.textContent).toContain('筛选范围之外');
  click('[data-datapack-mode="classic"]');expect(selected()).toBe(id);
  const manager=ui.editor.browseInstances.activeId!;
  ui.editor.openStoryEditor(true);expect(ui.editor.activateEditorBrowseInstance(manager)).toBe(true);refresh();expect(selected()).toBe(id);
  expect(scopeTabs()).toEqual([['classic','true'],['development','false']]);
  click('[data-datapack-mode="development"]');expect(scopeTabs()).toEqual([['classic','false'],['development','true']]);
  ui.editor.openStoryEditor(true);expect(ui.editor.activateEditorBrowseInstance(manager)).toBe(true);refresh();expect(scopeTabs()).toEqual([['classic','false'],['development','true']]);
  click('[data-datapack-mode="classic"]');expect(selected()).toBe(id);
  // The active NEO input owner (not the retired Runtime panel) must protect
  // this record both when reviewing removal and when confirming a prior review.
  let pending = true;
  const candidate = ui.modal.open({title:'Author candidate',body:'<input>',authorInput:{recordId:id,pending:()=>pending}});
  expect(ui.editor.packHasLocalInput(id)).toBe(true);
  expect(ui.editor.packHasLocalInput(base)).toBe(false);
  pending=false;
  ui.modal.close(); expect(candidate.isConnected).toBe(false);
  // Model a late per-record provider input while the separate removal dialog is
  // active. The modal input stack above is also guarded against opening dialogs.
  const originalGuard=ui.editor.packHasLocalInput.bind(ui.editor);
  const guard=vi.spyOn(ui.editor,'packHasLocalInput').mockImplementation(record=>record===id&&pending||originalGuard(record));
  pending=true;
  click(`[data-pack-remove="${id}"]`);
  const removal = () => document.querySelector<HTMLButtonElement>('[data-modal-action="remove-datapack"]')!;
  const status = () => document.querySelector<HTMLElement>('[data-pack-remove-status]')!;
  await vi.waitFor(()=>expect(status().textContent).toContain('未保存修改'));
  expect(removal().disabled).toBe(true);
  pending=false;
  click('[data-modal-action="recheck-remove-datapack"]');
  await vi.waitFor(()=>expect(removal().disabled).toBe(false));
  pending=true;
  click('[data-modal-action="remove-datapack"]');
  await vi.waitFor(()=>expect(status().textContent).toContain('未保存修改'));
  expect(game.getPackCatalog().entries.some(row=>row.id===id)).toBe(true);
  pending=false;
  ui.modal.close();
  guard.mockRestore();
  click(`[data-pack-remove="${id}"]`);await vi.waitFor(()=>expect(document.querySelector<HTMLButtonElement>('[data-modal-action="remove-datapack"]')?.disabled).toBe(false));
  click('.modal-panel .modal-foot .modal-close');expect(game.getPackCatalog().entries.some(row=>row.id===id)).toBe(true);
  click(`[data-pack-remove="${id}"]`);await vi.waitFor(()=>expect(document.querySelector<HTMLButtonElement>('[data-modal-action="remove-datapack"]')?.disabled).toBe(false));
  click('[data-modal-action="remove-datapack"]');await vi.waitFor(()=>{refresh();expect(game.getPackCatalog().entries.some(row=>row.id===id)).toBe(false);});
  expect(root.querySelector(`[data-pack-id="${id}"]`)).toBeNull();expect(game.getPackCatalog().entries.some(row=>row.id===base)).toBe(true);
  expect(root.querySelector(`[data-pack-remove="${base}"]`)).toBeNull();
  const other=game.getPackCatalog().entries.find(row=>row.enabled&&row.modName!=='base');expect(other).not.toBeUndefined();
  click(`[data-pack-select="${other!.id}"]`);click(`[data-pack-enabled-toggle="${other!.id}"]`);
  expect(library.configuration().enabledIds).toContain(other!.id);
  ui.editor.openStoryEditor(true);expect(ui.editor.activateEditorBrowseInstance(manager)).toBe(true);refresh();expect(root.querySelector(`[data-pack-id="${other!.id}"]`)?.closest('[data-pack-dropzone]')?.getAttribute('data-pack-dropzone')).toBe('disabled');
  ui.editor.openStoryEditor(true);expect(ui.editor.activateEditorBrowseInstance(manager)).toBe(true);refresh();expect(root.querySelector(`[data-pack-id="${other!.id}"]`)?.closest('[data-pack-dropzone]')?.getAttribute('data-pack-dropzone')).toBe('disabled');
  click('[data-pack-discard]');click('[data-modal-action="discard-datapack-draft"]');expect(library.configuration().enabledIds).toContain(other!.id);
}),40_000);

it('opens and cancels the existing Choice showWhen field in the real NEO inspector without writing records',async()=>fixture(async({game,ui,root,record,click,refresh})=>{
  const story=[...game.registry.stories.values()].find(story=>story.nodes.some(node=>node.type==='click'&&node.interaction.kind==='choice'))!;
  expect(story).toBeDefined();
  const node=story.nodes.find(node=>node.type==='click'&&node.interaction.kind==='choice')!;
  await vi.waitFor(()=>{expect(ui.editor.openAuthorDeclaration(record,'stories',story.id)).toBe(true);refresh();},{timeout:5000});
  await vi.waitFor(()=>{refresh();expect(root.querySelector(`[data-neo-node="${node.id}"]`)).not.toBeNull();},{timeout:5000});
  click(`[data-neo-node="${node.id}"]`);
  const opener=root.querySelector<HTMLButtonElement>('[data-neo-choice-condition]:not([data-neo-clear-condition])')!;
  expect(opener).toBeDefined();
  const rev=()=>game.workingCopies.get(record)!.revision;
  const before=rev();
  opener.click();expect(document.querySelector('[data-modal-action="apply-condition-tree"]')).not.toBeNull();
  click('.modal-panel .modal-foot .modal-close');expect(rev()).toBe(before);
}),30_000);

it('uses the same reviewed identity dialog for Entry and Story, keeping invalid input and cancel out of the working copy',async()=>fixture(async({game,ui,root,record,click,refresh})=>{
  const initial=game.workingCopies.get(record)!.revision;
  const entryId='base:activestory:schale_welcome';
  const open=async(table:string,id:string)=>vi.waitFor(()=>{expect(ui.editor.openAuthorDeclaration(record,table,id)).toBe(true);refresh();},{timeout:5000});
  await open('activeStories',entryId);
  await vi.waitFor(()=>{refresh();expect(root.querySelector('[data-working-entry-action="rename"]')).not.toBeNull();});
  click('[data-working-entry-action="rename"]');
  const inspect=(name:string,plan:string,apply:string)=>{
    const dialog=document.querySelector<HTMLElement>('.story-id-dialog')!;
    expect(dialog).not.toBeNull();
    expect(dialog.querySelector('[data-editor-key="field:mod"]')?.textContent).toContain('base');
    expect(dialog.querySelector('[data-editor-key="field:destination"]')).not.toBeNull();
    expect(dialog.querySelector('.story-id-review h3')?.textContent).toBe('引用检查');
    expect(dialog.querySelector('['+plan+']')).not.toBeNull();
    const input=dialog.querySelector<HTMLInputElement>('['+name+']')!;
    const button=dialog.querySelector<HTMLButtonElement>('[data-modal-action="'+apply+'"]')!;
    expect(button.disabled).toBe(true);
    input.value='INVALID NAME';input.dispatchEvent(new Event('input',{bubbles:true}));
    expect(button.disabled).toBe(true);
    return {input,button,feedback:dialog.querySelector<HTMLElement>('['+plan+']')!};
  };
  const entry=inspect('data-working-entry-new-name','data-working-entry-plan','confirm-working-entry-identity');
  await vi.waitFor(()=>expect(entry.feedback.dataset.state).toBe('blocked'));
  entry.input.value='neo_identity_cancel_entry';entry.input.dispatchEvent(new Event('input',{bubbles:true}));
  await vi.waitFor(()=>expect(entry.button.disabled).toBe(false),{timeout:5000});
  click('.story-id-dialog .modal-foot .modal-close');
  expect(game.workingCopies.get(record)!.revision).toBe(initial);
  const story=game.registry.storyEntries.get(entryId)!.storyId;
  await open('stories',story);
  await vi.waitFor(()=>{refresh();expect(root.querySelector('[data-editor-action="rename-id"]')).not.toBeNull();});
  click('[data-editor-action="rename-id"]');
  const s=inspect('data-working-story-id','data-working-story-plan','confirm-working-story-file');
  await vi.waitFor(()=>expect(s.feedback.dataset.state).toBe('blocked'),{timeout:5000});
  click('.story-id-dialog .modal-foot .modal-close');
  expect(game.workingCopies.get(record)!.revision).toBe(initial);
}),30_000);

it('1145 edits local discovery groups and two investigations in the actual NEO author fields',async()=>fixture(async({game,ui,root,record,click,refresh})=>{
  const id='base:area-map:schale_office';
  const getMap=async()=>(await readWorkingProject(game.workingCopies.get(record)!)).definitions.find(r=>r.table==='areaMaps'&&r.key===id)!.value as import('../../../src/data-services/contracts/area-map').AreaMapDef;
  const initial=await getMap(),members=initial.nodes.filter(n=>!n.reveal?.existence).slice(-2),source=initial.nodes.find(n=>!members.some(m=>m.id===n.id))!;
  expect(members).toHaveLength(2);
  await vi.waitFor(()=>{expect(ui.editor.openAuthorDeclaration(record,'areaMaps',id)).toBe(true);refresh();});
  await vi.waitFor(()=>{refresh();expect(root.querySelector('.neo-map-inspector [data-column-action="map-inspector:overview"]')).toBeTruthy();});
  click('[data-column-action="map-inspector:overview"]');
  const wait=async(selector:string)=>{await vi.waitFor(()=>{refresh();expect(document.querySelector(selector)).toBeTruthy();},{timeout:5000});};
  const choice=(value:unknown)=>{
    const row=[...document.querySelectorAll<HTMLButtonElement>('.modal-panel [data-nv-value]')].find(b=>b.dataset.nvValue===JSON.stringify(value));
    expect(row,JSON.stringify(value)).toBeTruthy();row!.click();
  };
  await wait('[data-map-group="add"]');click('[data-map-group="add"]');
  await wait('.modal-panel [data-nv-value]');
  members.forEach(n=>choice(['node',n.id]));click('.modal-panel [data-modal-action="apply"]');
  expect(document.querySelector('.modal-panel [data-message]')?.textContent??'').toBe('');
  await vi.waitFor(async()=>{refresh();expect((await getMap()).nodeGroups).toMatchObject([{id:'group_1',nodeIds:members.map(n=>n.id)}]);});
  await wait('[data-map-discovery="first"]');click('[data-map-discovery="first"]');
  await wait('.modal-panel [data-nv-value]');
  choice(['group','group_1']);click('.modal-panel [data-modal-action="apply"]');
  await vi.waitFor(async()=>{refresh();expect((await getMap()).firstEntryDiscovery?.selectors).toEqual([{kind:'group',groupId:'group_1'}]);});
  await wait('[data-map-group="delete"]');click('[data-map-group="delete"]');
  expect(root.querySelector('[data-map-status]')?.textContent).toContain('仍有本图引用');
  expect((await getMap()).nodeGroups).toHaveLength(1);
  click('[data-map-group="hide"]');await wait('.modal-panel [data-modal-action="confirm"]');
  click('.modal-panel [data-modal-action="confirm"]');
  await vi.waitFor(async()=>{refresh();expect((await getMap()).nodes.filter(n=>members.some(m=>m.id===n.id)).map(n=>n.reveal?.existence)).toEqual([{mode:'explicit'},{mode:'explicit'}]);});
  click('[data-column-action="map-inspector:relations"]');
  const sourceSelector='[data-map-node-target="'+source.id+'"]';await wait(sourceSelector);click(sourceSelector);
  await wait('[data-column-action="map-node-content:interaction"]');click('[data-column-action="map-node-content:interaction"]');
  const addInvestigation=async(value:unknown)=>{
    await wait('[data-map-functions] [data-neo-gap=""]');click('[data-map-functions] [data-neo-gap=""]');
    const select=root.querySelector<HTMLSelectElement>('[data-map-add-kind]')!;expect(select).toBeTruthy();
    select.value='investigate';select.dispatchEvent(new Event('change',{bubbles:true}));
    await wait('.modal-panel [data-nv-value]');choice(value);click('.modal-panel [data-modal-action="apply"]');
  };
  await addInvestigation(['group','group_1']);
  await vi.waitFor(async()=>{refresh();expect((await getMap()).nodes.find(n=>n.id===source.id)?.functionalities?.filter(f=>f.kind==='investigate')).toHaveLength(1);});
  await addInvestigation(['node',members[0].id]);
  await vi.waitFor(async()=>{refresh();expect((await getMap()).nodes.find(n=>n.id===source.id)?.functionalities?.filter(f=>f.kind==='investigate')).toHaveLength(2);});
  const runtimeMap=game.registry.areaMaps.get(id)!;
  expect(runtimeMap.nodeGroups).toBeUndefined();
  const revision=game.workingCopies.get(record)!.revision;
  const preview=root.querySelector<HTMLSelectElement>('[data-map-knowledge-preview]')!;
  preview.value='entry';preview.dispatchEvent(new Event('change',{bubbles:true}));refresh();
  expect(game.workingCopies.get(record)!.revision).toBe(revision);
  expect(runtimeMap.nodeGroups).toBeUndefined();
}));

it('opens the office in NEO without gameplay chrome or document writes',async()=>fixture(async({game,ui,root,record,refresh})=>{
  const revision=game.workingCopies.get(record)!.revision;
  await vi.waitFor(()=>{expect(ui.editor.openAuthorDeclaration(record,'areaMaps','base:area-map:schale_office')).toBe(true);refresh();},{timeout:5000});
  const viewport=()=>root.querySelector<SVGSVGElement>('.neo-area-map [data-area-map-viewport]');
  await vi.waitFor(()=>{refresh();expect(viewport()).toBeTruthy();},{timeout:5000});
  const svg=viewport()!;
  expect(svg.querySelectorAll('[data-area-map-node]').length).toBeGreaterThanOrEqual(4);
  expect(svg.querySelector('[data-area-map-edge]')).toBeTruthy();
  expect(root.querySelector('.neo-area-map :is(.area-map-toolbar,[data-entity-field],[data-area-map-action])')).toBeNull();
  const node=svg.querySelector('[data-area-map-node]')!;
  node.dispatchEvent(new MouseEvent('click',{bubbles:true}));
  expect(node.getAttribute('aria-pressed')).toBe('true');
  const transform=()=>svg.querySelector('[data-area-map-world]')!.getAttribute('transform');
  const before=transform();
  const inspector=root.querySelector<HTMLElement>('.neo-map-inspector')!;
  expect(inspector.querySelectorAll('[data-map-detail-header]:not([hidden])')).toHaveLength(1);
  expect(inspector.querySelector('[data-map-field=x]')).toBeTruthy();
  expect(inspector.querySelector('[data-editor-key="field:nodeId"] [data-map-operation=rename]')).toBeTruthy();
  expect(inspector.querySelector('[data-map-operation=save]')).toBeNull();
  inspector.querySelector<HTMLButtonElement>('[data-column-back]')!.click();
  const second=inspector.querySelectorAll<HTMLButtonElement>('[data-map-node-target]')[1];
  expect(second).toBeTruthy();second.click();
  expect(node.getAttribute('aria-pressed')).toBe('false');
  expect(svg.querySelectorAll('[data-area-map-node]')[1].getAttribute('aria-pressed')).toBe('true');
  expect(inspector.querySelector('[data-map-field=x]')).toBeTruthy();
  expect(transform()).toBe(before);
  Object.defineProperty(svg,'getScreenCTM',{value:()=>null,configurable:true});
  svg.dispatchEvent(new WheelEvent('wheel',{deltaY:100,bubbles:true,cancelable:true}));
  expect(transform()).not.toBe(before);
  refresh();
  expect(viewport()).toBe(svg);
  expect(game.workingCopies.get(record)!.revision).toBe(revision);
}));
