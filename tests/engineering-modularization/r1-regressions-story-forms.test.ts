// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary, loadDefaultDatapack } from '../../src/app/runtime-bootstrap';
import { changeWorkingDefinitions, workingDefinitionFiles } from '../../src/data-services/datapack/working-definitions';
import { UIController } from '../../src/ui/controller/controller';
import { addRow, editProperty, moveRowBy, removeRow, rowIdAt } from '../../src/ui/story-editor/property-model';
import { renameStoryChoiceOptionId, type StoryDraft, type StoryDraftNode } from '../../src/ui/story-editor/model';
import * as workingCopyModule from '../../src/data-services/datapack/working-copy';
import { loadEditingPack, openSingleFileFixture } from './r1-regressions-fixture';

// The permanent NEO form deliberately has fewer dedicated controls than Classic.
// For former Classic-only nested controls test their model mutation through the
// same exact selected-file transaction used by NEO, not a private DOM fallback.
function mutateNode(ctrl:UIController, id:string, mutation:(draft:StoryDraft,node:StoryDraftNode)=>boolean) {
  const owner=ctrl.editor.storyEditor as unknown as {mutateWorkingNode(callback:(draft:StoryDraft,node:StoryDraftNode)=>boolean, accepts:(node:StoryDraftNode)=>boolean, options:{nodeId:string}):boolean};
  const changed=owner.mutateWorkingNode(mutation,()=>true,{nodeId:id});
  ctrl.flushUIUpdates();return changed;
}
function neoInsert(ctrl:UIController,root:HTMLElement,type:string,text='继续') {
  (root.querySelector('[data-neo-gap=""]') as HTMLElement).click();
  const field=root.querySelector<HTMLTextAreaElement>('.neo-composer textarea')!;
  field.value=text;field.dispatchEvent(new Event('input',{bubbles:true}));
  root.querySelector<HTMLButtonElement>('.neo-composer button')!.click();ctrl.flushUIUpdates();
  if(type!=='talklet')root.querySelector<HTMLButtonElement>(`[data-column-action="neo-node-type:${type}"]`)!.click();
  ctrl.flushUIUpdates();return ctrl.editor.storyEditor.state.selectedNodeId!;
}
function setNeoField(ctrl:UIController,root:HTMLElement,key:string,value:string) {
  const field=root.querySelector<HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement>(`[data-neo-field="${key}"]`)!;
  expect(field,key).not.toBeNull();
  field.value=value;field.dispatchEvent(new Event(field instanceof HTMLSelectElement?'change':'input',{bubbles:true}));ctrl.flushUIUpdates();return field;
}
async function pickNeo(ctrl:UIController,root:HTMLElement,key:string,value:string) {
  await vi.waitFor(()=>{ctrl.flushUIUpdates();expect(root.querySelector<HTMLButtonElement>(`[data-nv-key="${key}"] [data-nv-pick]`)?.disabled).toBe(false);});
  root.querySelector<HTMLButtonElement>(`[data-nv-key="${key}"] [data-nv-pick]`)!.click();ctrl.flushUIUpdates();
  await vi.waitFor(()=>expect(document.querySelector<HTMLButtonElement>(`[data-nv-value="${value}"]`)?.disabled).toBe(false));
  document.querySelector<HTMLButtonElement>(`[data-nv-value="${value}"]`)!.click();
  document.querySelector<HTMLButtonElement>('.nv-picker [data-modal-action="apply"]')!.click();ctrl.flushUIUpdates();
}

it('shares Effect lists and resource selection across Story, Init and Spot working files', async () => {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const store = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  await library.restore(store);
  await game.workingCopies.restore(store);
  loadDefaultDatapack(game);
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'shared-working-lists').pack;
  loadEditingPack(game, library, base.id, edit.id);
  const copy = await openSingleFileFixture(game, edit.id, base);
  const file = workingDefinitionFiles(copy, ['inits', 'spots', 'activeStories']).find(item => item.rows.length)!;
  const init = file.rows.find(row => row.table === 'inits' && row.id === 'base:init:schale_office')!;
  const spot = file.rows.find(row => row.table === 'spots')!;
  const entry = file.rows.find(row => row.table === 'activeStories')!;
  const previousCost = [{ resourceId: 'base:resource:credit', amount: 5 }];
  const previousRewards = { first: [{ op: 'travelToArea', target: 'base:area:schale_main', value: 0, notice: true }],
    repeat: [{ op: 'setFlag', target: 'keep', value: 'as-is' }] };
  const upgrade = { level: 2, paymentOptions: [{ id: 'standard', costs: [] }],
    effects: [{ op: 'addResource', target: 'base:resource:credit', value: 1 }] };
  const configured = changeWorkingDefinitions(game.workingCopies, edit.id, copy.revision, [
    { kind: 'field', path: file.path, table: 'inits', id: init.id, field: 'purchaseCost', raw: JSON.stringify(previousCost) },
    { kind: 'field', path: file.path, table: 'spots', id: spot.id, field: 'levelUpgrades', raw: JSON.stringify([upgrade]) },
    { kind: 'field', path: file.path, table: 'activeStories', id: entry.id, field: 'completionReward', raw: JSON.stringify(previousRewards) },
  ]);
  await workingCopyModule.readWorkingProject(configured);
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game, root, undefined, configuration);

  const latest = () => game.workingCopies.get(edit.id)!;
  const value = (table: 'inits' | 'spots' | 'activeStories', id: string, field: string) =>
    workingDefinitionFiles(latest(), [table]).flatMap(file => file.rows).find(row => row.id === id)?.value[field];
  const click = (selector: string, scope: ParentNode = root) => {
    const button = scope.querySelector<HTMLButtonElement>(selector);
    expect(button, selector).not.toBeNull();
    expect(button?.disabled, selector).toBe(false);
    button!.click(); ctrl.flushUIUpdates();
  };
  const openList = (key: string) => {
    const list = [...root.querySelectorAll<HTMLButtonElement>('[data-working-list]')].find(button => button.dataset.workingList === key);
    expect(list, key).toBeDefined();
    expect(list?.disabled, key).toBe(false);
    list!.click();
  };
  const field = (key: string, row = 0) => document.querySelector<HTMLInputElement | HTMLSelectElement>(
    `[data-working-list-row="${row}"] [data-working-list-field="${key}"]`) ?? undefined;
  const set = (key: string, text: string, row = 0) => {
    const input = field(key, row);
    expect(input, key).toBeDefined();
    input!.value = text;
    expect(input!.value).toBe(text);
    input!.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
  };
  const save = () => click('[data-modal-action="commit-working-list"]', document);
  try {
    ctrl.enterInit('base:init:schale_office'); game.tick();
    await vi.waitFor(() => expect(ctrl.editor.openWorldResource({ kind: 'init', id: init.id }, true, `pack:${edit.id}`)).toBe(true));
    click('[data-column-action="world-editor-page:start"]');
    openList('["purchaseCost"]');
    const resource = field('resourceId')!.value;
    expect(resource).toBe('base:resource:credit');
    const beforeInvalid=latest();
    set('amount', '-'); save();
    expect(latest()).toBe(beforeInvalid);
    expect(document.querySelector<HTMLElement>('[data-working-list-error]')?.hidden).toBe(false);
    expect(value('inits', init.id, 'purchaseCost')).toEqual(previousCost);
    expect(field('amount')?.value).toBe('-');
    set('amount', '12'); save();
    expect(value('inits', init.id, 'purchaseCost')).toEqual([{ resourceId: resource, amount: 12 }]);
    expect(latest().fieldInputs ?? []).toEqual([]);

    await vi.waitFor(() => expect(ctrl.editor.openWorldResource({ kind: 'spot', id: spot.id }, true, `pack:${edit.id}`)).toBe(true));
    click('[data-column-action="world-editor-page:purchase"]');
    openList('["levelUpgrades",0,"paymentOptions",0,"costs"]');
    click('[data-working-list-rows] [data-neo-gap]', document);
    set('resourceId', resource);
    set('amount', '{"type":"bogus"}'); save();
    expect(document.querySelector('[data-working-list-error]')?.textContent).toContain('levelUpgrades[0].paymentOptions[0].costs[0].amount');
    const expression = { type: 'mul', left: { type: 'const', value: 2 }, right: { type: 'const', value: 5 } };
    set('amount', JSON.stringify(expression)); save();
    expect(value('spots', spot.id, 'levelUpgrades')).toMatchObject([{ paymentOptions: [{ costs: [{ type: 'resource', resourceId: resource, amount: expression }] }] }]);
    await workingCopyModule.readWorkingProject(latest());
    await vi.waitFor(()=>{ctrl.flushUIUpdates();expect(ctrl.editor.authoringProjectIndex()?.resolve({recordId:edit.id,table:'spots',key:spot.id}).kind).toBe('unique');});
    openList('["levelUpgrades",0,"effects"]');
    click('[data-working-list-action="add"]', document);
    set('target', resource, 1); set('value', '7', 1);
    click('[data-working-list-row="1"] [data-working-list-action="up"]', document); save();
    expect(document.querySelector<HTMLElement>('[data-working-list-error]:not([hidden])')?.textContent??'').toBe('');
    expect(value('spots', spot.id, 'levelUpgrades')).toMatchObject([{ effects: [{ value: 7 }, { value: 1 }] }]);
    game.workingCopies.undo(edit.id); ctrl.flushUIUpdates();
    expect(value('spots', spot.id, 'levelUpgrades')).toMatchObject([{ effects: upgrade.effects,
      paymentOptions: [{ costs: [{ amount: expression }] }] }]);

    expect(ctrl.editor.storyEditor.openFromExplorer({ kind: 'entry', id: entry.id }, `pack:${edit.id}`)).toBe(true);
    ctrl.flushUIUpdates();
    ctrl.flushUIUpdates();
    click('[data-column-action="story-editor-entry-tab:rewards"]');
    await vi.waitFor(()=>{ctrl.flushUIUpdates();expect(ctrl.editor.authoringProjectIndex()?.resolveReference(edit.id,['resourceDefinitions'],resource).kind).toBe('unique');});
    openList('completionReward.first');
    expect(field('notice')?.value).toBe('true');
    set('op', 'addResource');
    expect(field('notice')).toBeUndefined();
    set('target', resource); set('value', '9');
    const append=[...document.querySelectorAll<HTMLButtonElement>('[data-working-list-rows] [data-neo-gap]')].at(-1)!;
    expect(append).toBeTruthy();append.click();
    set('target', resource, 1); set('value', '11', 1);
    click('[data-working-list-row="1"] [data-neo-row-action="delete"]', document); save();
    expect(document.querySelector<HTMLElement>('[data-working-list-error]:not([hidden])')?.textContent??'').toBe('');
    expect(value('activeStories', entry.id, 'completionReward')).toEqual({
      first: [{ op: 'addResource', target: resource, value: 9 }], repeat: previousRewards.repeat,
    });
    expect(game.registry.activeStories.get(entry.id)?.completionReward?.first).not.toEqual([{ op: 'addResource', target: resource, value: 9 }]);
    await game.workingCopies.flush(latest());
  } finally { ctrl.destroy(); game.dispose(); }
}, 30_000);

it('edits Click press, Choice and source-owned entry cards in the selected Story file', async () => {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const store = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  await library.restore(store);
  await game.workingCopies.restore(store);
  loadDefaultDatapack(game);
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'click-working-file').pack;
  loadEditingPack(game, library, base.id, edit.id);
  const copy = await openSingleFileFixture(game, edit.id, base);
  const file = workingDefinitionFiles(copy, ['stories', 'activeStories', 'areas']).find(item => item.rows.length)!;
  const story = file.rows.find(row => row.table === 'stories')!;
  const area = file.rows.find(row => row.table === 'areas')!;
  const entry = file.rows.find(row => row.table === 'activeStories')!;
  const targetEntry = { ...entry.value, id: 'base:activestory:working_card', openingTitle: '仅工作文件的入口' };
  const configured = changeWorkingDefinitions(game.workingCopies, edit.id, copy.revision, [
    { kind: 'add', path: file.path, table: 'activeStories', id: targetEntry.id, value: targetEntry },
  ]);
  await workingCopyModule.readWorkingProject(configured);
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game, root, undefined, configuration);
  const latest = () => game.workingCopies.get(edit.id)!;
  const definition = () => workingDefinitionFiles(latest(), ['stories']).flatMap(item => item.rows).find(row => row.id === story.id)!.value;
  const click = (selector: string, scope: ParentNode = root) => {
    const button = scope.querySelector<HTMLButtonElement>(selector);
    expect(button, selector).not.toBeNull(); expect(button!.disabled, selector).toBe(false);
    button!.click(); ctrl.flushUIUpdates();
  };
  const set = (target: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | undefined, value: string) => {
    expect(target).toBeDefined();
    target!.value = value;
    target!.dispatchEvent(new Event(target instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
    ctrl.flushUIUpdates();
  };
  try {
    ctrl.enterInit('base:init:schale_office'); game.tick();
    expect(ctrl.editor.storyEditor.openFromExplorer({ kind: 'story', id: story.id }, `pack:${edit.id}`)).toBe(true);
    ctrl.flushUIUpdates();
    const clickId = neoInsert(ctrl,root,'click');
    setNeoField(ctrl,root,'interaction','button');setNeoField(ctrl,root,'body','继续');
    const nodes = () => definition().nodes as { id: string; requiresFlag?: string; interaction?: Record<string, unknown> }[];
    const interaction = () => nodes().find(node => node.id === clickId)!.interaction!;
    const beforeInvalid=latest();
    const rand=setNeoField(ctrl,root,'rand','-');
    expect(rand.getAttribute('aria-invalid')).toBe('true');
    expect(latest()).toBe(beforeInvalid);
    rand.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    const orphanRand=setNeoField(ctrl,root,'rand','3');
    expect(orphanRand.getAttribute('aria-invalid')).toBe('true');expect(latest()).toBe(beforeInvalid);
    orphanRand.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    setNeoField(ctrl,root,'base','2');setNeoField(ctrl,root,'rand','3');
    expect(interaction()).toMatchObject({ press: { base: 2, rand: 3 } });
    setNeoField(ctrl,root,'rand','');setNeoField(ctrl,root,'base','');
    expect(interaction()).not.toHaveProperty('press');
    setNeoField(ctrl,root,'interaction','choice');
    const optionsPath = ['interaction','options'];
    const options=()=>interaction().options as {id:string;text:string;marks?:string[]}[];
    expect(mutateNode(ctrl,clickId,d=>editProperty(d,clickId,optionsPath,[{id:'first',text:'第一项'}]))).toBe(true);
    expect(mutateNode(ctrl,clickId,draft=>!!addRow(draft,clickId,optionsPath,{id:'investigate',text:'第二项'}))).toBe(true);
    expect(options()[1]).toMatchObject({id:'investigate',text:'第二项'});
    const rev=latest();
    mutateNode(ctrl,clickId,draft=>renameStoryChoiceOptionId(draft,clickId,1,'investigate',options()[0].id));
    expect(latest()).toBe(rev);expect(options()[1].id).toBe('investigate');
    click('[data-neo-choice-condition="investigate"]:not([data-neo-clear-condition])');
    set(document.querySelector<HTMLSelectElement>('[data-condition-field="operator"]')!, 'OR');
    click('[data-modal-action="apply-condition-tree"]', document);
    expect(options()[1]).toMatchObject({showWhen:{type:'OR',conditions:[]}});
    click('[data-neo-choice-condition="investigate"]:not([data-neo-clear-condition])');
    click('[data-condition-add="leaf"]',document);click('[data-condition-select="1"]',document);
    const conditionField=(name:string)=>document.querySelector<HTMLInputElement|HTMLSelectElement>(`[data-condition-field="${name}"]`)??undefined;
    set(conditionField('target'),'alwaysTrue');set(conditionField('comparator'),'==');set(conditionField('value'),'-');
    click('[data-modal-action="apply-condition-tree"]',document);
    expect(document.querySelector<HTMLButtonElement>('[data-modal-action="save-incomplete-condition"]')?.hidden).toBe(false);
    click('[data-modal-action="save-incomplete-condition"]',document);
    expect(options()[1]).toMatchObject({showWhen:{conditions:[{target:'alwaysTrue',value:'-'}]}});
    click('[data-neo-choice-condition="investigate"]:not([data-neo-clear-condition])');click('[data-condition-select="1"]',document);
    expect(conditionField('value')?.value).toBe('-');set(conditionField('value'),'1');click('[data-modal-action="apply-condition-tree"]',document);
    expect(options()[1]).toMatchObject({showWhen:{conditions:[{target:'alwaysTrue',value:1}]}});
    expect(mutateNode(ctrl,clickId,draft=>editProperty(draft,clickId,[...optionsPath,1,'marks'],['investigated']))).toBe(true);
    expect(options()[1].marks).toEqual(['investigated']);
    expect(mutateNode(ctrl,clickId,draft=>moveRowBy(draft,clickId,optionsPath,rowIdAt(draft,clickId,optionsPath,1)!,-1))).toBe(true);
    expect(options()[0]).toMatchObject({id:'investigate',text:'第二项',showWhen:{type:'OR'}});
    expect(mutateNode(ctrl,clickId,draft=>removeRow(draft,clickId,optionsPath,rowIdAt(draft,clickId,optionsPath,1)!))).toBe(true);
    expect(options().map(o=>o.id)).toEqual(['investigate']);
    setNeoField(ctrl,root,'interaction','entryCard');await pickNeo(ctrl,root,'entry',targetEntry.id);
    expect(interaction()).toMatchObject({kind:'entryCard',card:{request:{entryType:'active',intent:'card',owner:null,entryId:targetEntry.id}}});
    expect(interaction()).not.toHaveProperty('options');
    expect(mutateNode(ctrl,clickId,draft=>editProperty(draft,clickId,['interaction','card','continuation'],{areaId:area.id}))).toBe(true);
    expect(interaction()).toMatchObject({card:{continuation:{areaId:area.id}}});
    setNeoField(ctrl,root,'interaction','areaContinue');await pickNeo(ctrl,root,'area',area.id);
    expect(interaction()).toMatchObject({kind:'areaContinue',areaId:area.id});
    expect(interaction()).not.toHaveProperty('card');
    game.workingCopies.undo(edit.id);game.workingCopies.undo(edit.id);ctrl.flushUIUpdates();
    expect(interaction()).toMatchObject({kind:'entryCard',card:{request:{entryId:targetEntry.id}}});
    const removed=changeWorkingDefinitions(game.workingCopies,edit.id,latest().revision,[{kind:'remove',path:file.path,table:'activeStories',id:targetEntry.id}]);
    await workingCopyModule.readWorkingProject(removed);
    await vi.waitFor(()=>expect(ctrl.editor.authoringProjectIndex()?.referenceDiagnostics()).toContainEqual(expect.objectContaining({recordId:edit.id,reference:expect.objectContaining({value:targetEntry.id})})));
    expect(interaction()).toMatchObject({card:{request:{entryId:targetEntry.id}}});
    expect(game.registry.activeStories.has(targetEntry.id)).toBe(false);
    expect(game.registry.stories.get(story.id)?.nodes.some(node => node.id === clickId)).toBe(false);
    await game.workingCopies.flush(latest());
  } finally { ctrl.destroy(); game.dispose(); }
}, 30_000);

it('edits Story presentation in working files and pins the sandbox to the launch revision', async () => {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const store = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  await library.restore(store);
  await game.workingCopies.restore(store);
  loadDefaultDatapack(game);
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'story-presentation').pack;
  loadEditingPack(game, library, base.id, edit.id);
  const copy = await openSingleFileFixture(game, edit.id, base);
  const file = workingDefinitionFiles(copy, ['stories', 'areas', 'characterVariants', 'characters']).find(file => file.rows.length)!;
  const area = file.rows.find(row => row.table === 'areas')!;
  const variant = { ...file.rows.find(row => row.table === 'characterVariants')!.value,
    id: 'base:variant:story_presentation', displayName: '文件里的场景' };
  const story = { id: 'base:story:working_presentation', name: '文件演出', startContext: { type: 'area', areaId: area.id },
    nodes: [{ id: 'message', type: 'talklet', content: { kind: 'talk', text: '第一版演出' } }] };
  const configured = changeWorkingDefinitions(game.workingCopies, edit.id, copy.revision, [
    { kind: 'add', path: file.path, table: 'stories', id: story.id, value: story },
    { kind: 'add', path: file.path, table: 'characterVariants', id: variant.id, value: variant },
  ]);
  await workingCopyModule.readWorkingProject(configured);
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game, root, undefined, configuration);
  const latest = () => game.workingCopies.get(edit.id)!;
  const definition = () => workingDefinitionFiles(latest(), ['stories']).flatMap(file => file.rows).find(row => row.id === story.id)!.value;
  const node = () => (definition().nodes as unknown[])[0];
  const click = (selector: string) => {
    const button = root.querySelector<HTMLButtonElement>(selector);
    expect(button, selector).not.toBeNull();
    expect(button!.disabled, selector).toBe(false);
    button!.click(); ctrl.flushUIUpdates();
  };
  const set = (field: HTMLInputElement | HTMLSelectElement | null | undefined, value: string) => {
    expect(field).toBeTruthy();
    expect(field!.disabled).toBe(false);
    field!.value = value;
    expect(field!.value).toBe(value);
    field!.dispatchEvent(new Event(field instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
    ctrl.flushUIUpdates();
  };
  try {
    ctrl.enterInit('base:init:schale_office'); game.tick();
    expect(ctrl.editor.storyEditor.openFromExplorer({ kind: 'story', id: story.id }, `pack:${edit.id}`)).toBe(true);
    ctrl.flushUIUpdates();
    // Start context is now an inert projection. Change the selected exact
    // author file, then exercise the permanent designer and preview.
    const scene=changeWorkingDefinitions(game.workingCopies,edit.id,latest().revision,[
      {kind:'field',field:'startContext',path:file.path,table:'stories',id:story.id,raw:JSON.stringify({type:'chara',characterId:variant.id})},
    ]);
    await workingCopyModule.readWorkingProject(scene);
    await vi.waitFor(()=>{ctrl.flushUIUpdates();expect(definition().startContext).toEqual({type:'chara',characterId:variant.id});});
    expect(root.querySelector('[data-neo-collection="story"]')?.textContent).toContain(variant.displayName);
    root.querySelector<HTMLElement>('[data-neo-node="message"]')!.click();ctrl.flushUIUpdates();
    await pickNeo(ctrl,root,'sender','variant:'+variant.id);
    setNeoField(ctrl,root,'displayName','临时显示名');
    click('[data-column-action="neo-designer:appearance"]');
    setNeoField(ctrl,root,'font','mono');
    setNeoField(ctrl,root,'avatarMode','hide');
    expect(node()).toMatchObject({content:{speaker:variant.id,displayName:'临时显示名'},appearance:{style:{font:'mono'},presentation:{avatarMode:'hide'}}});
    click('[data-neo-reset="appearance"]');expect(node()).not.toHaveProperty('appearance');
    game.workingCopies.undo(edit.id);ctrl.flushUIUpdates();
    expect(root.querySelector<HTMLInputElement>('[data-neo-field="font"]')?.value).toBe('mono');
    click('[data-column-action="neo-designer:performance"]');
    setNeoField(ctrl,root,'typing','0');setNeoField(ctrl,root,'layout','positioned');
    const beforeInvalid=latest().revision;
    setNeoField(ctrl,root,'x','-');
    expect(latest().revision).toBe(beforeInvalid);
    expect(root.querySelector<HTMLInputElement>('[data-neo-field="x"]')?.value).toBe('-');
    expect(root.querySelector('[data-neo-field="x"]')?.getAttribute('aria-invalid')).toBe('true');
    setNeoField(ctrl,root,'x','0.2');setNeoField(ctrl,root,'y','0.1');
    setNeoField(ctrl,root,'layout','flow');
    expect(node()).toHaveProperty('performance.layout',{mode:'flow'});
    game.workingCopies.undo(edit.id);ctrl.flushUIUpdates();
    setNeoField(ctrl,root,'x','0.3');
    const placed=node() as {performance:{layout:{x:number;y:number}}};
    expect(placed.performance.layout).toMatchObject({mode:'positioned',x:0.3,y:0.1});
    const shellBeforePreview = root.querySelector<HTMLElement>('[data-editor-workspace]')!;
    const beforePreview = ctrl.editor.browseInstances.activeId;
    const explorerBeforePreview = ctrl.editor.workbench.activeExplorerType;
    click('[data-authoring-action="preview"][data-editor-key="quick-preview"]');
    changeWorkingDefinitions(game.workingCopies, edit.id, latest().revision, [
      { kind: 'field', field: 'startContext', path: file.path, table: 'stories', id: story.id, raw: JSON.stringify(story.startContext) },
    ]);
    await vi.waitFor(() => {
      expect(ctrl.editor.storyEditor.state.preview?.projection?.scene, ctrl.editor.storyEditor.state.error ?? undefined)
        .toEqual({ type: 'chara', id: variant.id });
    });
    expect(ctrl.editor.storyEditor.state.preview?.playback?.entries.find(entry => entry.text === '第一版演出')?.performance?.layout)
      .toMatchObject({ mode: 'positioned', x: placed.performance.layout.x, y: placed.performance.layout.y });
    expect(game.registry.stories.has(story.id)).toBe(false);
    expect(game.registry.characterVariants.has(variant.id)).toBe(false);
    expect(shellBeforePreview.dataset.editorWorkspaceTemporary).toBe('true');
    const previewStage=await vi.waitFor(()=>{
      ctrl.flushUIUpdates();
      const stage=root.querySelector<HTMLElement>('[data-editor-key="preview-stage"]')!;
      expect(stage).toBeTruthy();
      expect(ctrl.themeSession.receipt(stage)?.plan).toBeTruthy();
      return stage;
    });
    expect(document.documentElement.hasAttribute('data-editor-next-colors')).toBe(true);
    expect(root.querySelectorAll('[data-authoring-action="restart-preview"]')).toHaveLength(1);
    expect(root.querySelector('.editor-workspace__ribbon [data-authoring-action="restart-preview"]')).toBeTruthy();
    click('.editor-workspace__ribbon [data-authoring-action="restart-preview"]');
    await vi.waitFor(()=>{ctrl.flushUIUpdates();expect(ctrl.editor.storyEditor.state.preview?.projection?.scene).toBeTruthy();});
    click('[data-authoring-action="close-preview"]');
    await vi.waitFor(()=>{ctrl.flushUIUpdates();expect(ctrl.themeSession.receipt(previewStage)).toBeUndefined();});
    expect(root.querySelector('[data-editor-workspace]')).toBe(shellBeforePreview);
    expect(shellBeforePreview.dataset.editorWorkspaceTemporary).toBe('false');
    expect(ctrl.editor.browseInstances.activeId).toBe(beforePreview);
    expect(ctrl.editor.workbench.activeExplorerType).toBe(explorerBeforePreview);
    // Switching the committed Talklet must discard only design that the
    // Click schema forbids, not the shared style or spatial layout.
    root.querySelector<HTMLElement>('[data-neo-node="message"]')!.click();ctrl.flushUIUpdates();
    click('[data-column-action="neo-node-type:click"]');
    expect(node()).toMatchObject({type:'click',appearance:{style:{font:'mono'}},performance:{layout:placed.performance.layout}});
    expect(node()).not.toHaveProperty('appearance.presentation');
    expect(node()).not.toHaveProperty('appearance.template');
    expect(node()).not.toHaveProperty('performance.pacing');
    click('[data-column-action="neo-node-type:operation"]');
    expect(node()).toMatchObject({type:'operation'});
    expect(node()).not.toHaveProperty('appearance');
    expect(node()).not.toHaveProperty('performance');
    const clickId=neoInsert(ctrl,root,'click');
    click('[data-column-action="neo-designer:appearance"]');
    setNeoField(ctrl,root,'background','false');
    const clickNode=(definition().nodes as {id:string}[]).find(item=>item.id===clickId);
    expect(clickNode).toMatchObject({appearance:{style:{background:false}}});
    expect(root.querySelector('[data-neo-field="template"]')).toBeNull();
    click('[data-column-action="neo-designer:performance"]');
    expect(root.querySelector('[data-neo-field="typing"]')).toBeNull();
    await game.workingCopies.flush(latest());
  } finally { ctrl.destroy(); game.dispose(); }
}, 30_000);

it('inserts and switches Story travel nodes using unapplied file targets', async () => {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const store = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  await library.restore(store);
  await game.workingCopies.restore(store);
  loadDefaultDatapack(game);
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'travel-working-file').pack;
  loadEditingPack(game, library, base.id, edit.id);
  const copy = await openSingleFileFixture(game, edit.id, base);
  const content = workingDefinitionFiles(copy, ['stories', 'areas', 'characterVariants']).find(file => file.rows.length)!;
  const story = content.rows.find(row => row.table === 'stories')!;
  const area = content.rows.find(row => row.table === 'areas')!;
  const variant = content.rows.find(row => row.table === 'characterVariants')!;
  const targetStory = { ...story.value, id: 'base:story:working_travel', name: '文件转移目标' };
  const targetArea = { ...area.value, id: 'base:area:working_travel', name: '文件区域目标' };
  const targetVariant = { ...variant.value, id: 'base:variant:working_travel', displayName: '文件角色目标' };
  const working = changeWorkingDefinitions(game.workingCopies, edit.id, copy.revision, [
    { kind: 'add', path: content.path, table: 'stories', id: targetStory.id, value: targetStory },
    { kind: 'add', path: content.path, table: 'areas', id: targetArea.id, value: targetArea },
    { kind: 'add', path: content.path, table: 'characterVariants', id: targetVariant.id, value: targetVariant },
  ]);
  await workingCopyModule.readWorkingProject(working);
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game, root, undefined, configuration);
  const latest = () => game.workingCopies.get(edit.id)!;
  const definition = () => workingDefinitionFiles(latest(), ['stories']).flatMap(file => file.rows).find(row => row.id === story.id)!.value;
  const click = (selector: string) => {
    const button = root.querySelector<HTMLButtonElement>(selector);
    expect(button, selector).not.toBeNull();
    button!.click(); ctrl.flushUIUpdates();
  };
  try {
    ctrl.enterInit('base:init:schale_office'); game.tick();
    expect(ctrl.editor.storyEditor.openFromExplorer({ kind: 'story', id: story.id }, `pack:${edit.id}`)).toBe(true);
    ctrl.flushUIUpdates();
    const transferId=neoInsert(ctrl,root,'transfer');
    await pickNeo(ctrl,root,'destination',targetStory.id);
    setNeoField(ctrl,root,'transferMode','insert');
    expect(definition().nodes).toContainEqual({id:transferId,type:'transfer',transfer:{storyId:targetStory.id,mode:'insert'}});
    expect(ctrl.editor.storyEditor.openFromExplorer({kind:'story',id:targetStory.id},`pack:${edit.id}`)).toBe(true);
    expect(ctrl.editor.storyEditor.state.target?.id).toBe(targetStory.id);
    expect(ctrl.editor.storyEditor.openFromExplorer({kind:'story',id:story.id},`pack:${edit.id}`)).toBe(true);ctrl.flushUIUpdates();
    const moveId=neoInsert(ctrl,root,'moveToArea');await pickNeo(ctrl,root,'moveToArea',targetArea.id);
    expect(root.querySelector(`[data-neo-node="${moveId}"]`)?.textContent).toContain(targetArea.name);
    click('[data-column-action="neo-node-type:moveToCharaspace"]');await pickNeo(ctrl,root,'moveToCharaspace',targetVariant.id);
    expect(definition().nodes).toContainEqual({id:moveId,type:'moveToCharaspace',characterId:targetVariant.id});
    expect(root.querySelector(`[data-neo-node="${moveId}"]`)?.textContent).toContain(targetVariant.displayName);
    game.workingCopies.undo(edit.id);game.workingCopies.undo(edit.id);ctrl.flushUIUpdates();
    expect(definition().nodes).toContainEqual({id:moveId,type:'moveToArea',areaId:targetArea.id});
    const charaId=neoInsert(ctrl,root,'moveToCharaspace');await pickNeo(ctrl,root,'moveToCharaspace',targetVariant.id);
    expect(definition().nodes).toContainEqual({id:charaId,type:'moveToCharaspace',characterId:targetVariant.id});
    const removed = changeWorkingDefinitions(game.workingCopies, edit.id, latest().revision, [
      { kind: 'remove', path: content.path, table: 'stories', id: targetStory.id },
    ]);
    await workingCopyModule.readWorkingProject(removed);
    await vi.waitFor(() => expect(ctrl.editor.authoringProjectIndex()?.referenceDiagnostics()).toContainEqual(expect.objectContaining({
      recordId: edit.id, reference: expect.objectContaining({ value: targetStory.id,
        source: expect.objectContaining({ source: expect.objectContaining({ path: content.path, documentPointer: expect.stringMatching(/\/transfer\/storyId$/) }) }) }),
    })));
    // A deleted source remains declared in the working node and is reported
    // by the source-owned reference index; NEO must never replace it silently.
    expect(definition().nodes).toContainEqual({id:transferId,type:'transfer',transfer:{storyId:targetStory.id,mode:'insert'}});
    expect(game.registry.areas.has(targetArea.id)).toBe(false);
    expect(game.registry.stories.get(story.id)?.nodes.some(node => node.id === transferId)).toBe(false);
    await game.workingCopies.flush(latest());
  } finally { ctrl.destroy(); game.dispose(); }
}, 20_000);

it('edits Story Operation actions and ordered state effects directly in the selected working file', async () => {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const store = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  const root = document.body.appendChild(document.createElement('div'));
  await library.restore(store);
  await game.workingCopies.restore(store);
  loadDefaultDatapack(game);
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'operation-working-file').pack;
  const plan = { enabledIds: library.configuration().enabledIds.map(id => id === base.id ? edit.id : id),
    order: library.configuration().order };
  const configured = game.applyPackConfiguration(plan);
  expect(configured.ok).toBe(true);
  await configured.persistence;
  const workingSource=await game.openPackWorkingCopy(edit.id);
  expect(workingSource.recordId).toBe(edit.id);
  const ctrl = new UIController(game, root, undefined, configuration);
  try {
    ctrl.enterInit('base:init:schale_office'); game.tick();
    const spot = [...game.registry.spots.values()][0]!;
    expect(ctrl.editor.openWorldResource({ kind: 'spot', id: spot.id }, true)).toBe(true);
    const story = [...game.registry.stories.values()].find(row => row.nodes.some(node => node.type === 'talklet'))!;
    expect(ctrl.editor.storyEditor.openFromExplorer({ kind: 'story', id: story.id }, `pack:${edit.id}`)).toBe(true);
    ctrl.flushUIUpdates();
    await vi.waitFor(() => expect(ctrl.editor.storyEditor.state.sourceWarning).not.toBe('正在读取当前工作文件。'));
    const operationId=neoInsert(ctrl,root,'operation');
    await workingCopyModule.readWorkingProject(game.workingCopies.get(edit.id)!);ctrl.flushUIUpdates();
    const workingNode=()=> (workingDefinitionFiles(game.workingCopies.get(edit.id)!,['stories']).flatMap(file=>file.rows).find(item=>item.id===story.id)!.value.nodes as typeof story.nodes).find(node=>node.id===operationId)!;
    expect(workingNode()).toMatchObject({type:'operation'});
    expect(game.registry.stories.get(story.id)?.nodes.some(node=>node.id===operationId)).toBe(false);
    setNeoField(ctrl,root,'action','localFlag');
    setNeoField(ctrl,root,'localOp','set');setNeoField(ctrl,root,'localType','number');
    setNeoField(ctrl,root,'localName','operation_flag');setNeoField(ctrl,root,'localValue','2.5');
    expect(workingNode()).toMatchObject({action:{kind:'localFlag',op:'set',name:'operation_flag',value:2.5}});
    setNeoField(ctrl,root,'action','state');
    expect(mutateNode(ctrl,operationId,(d,n)=>editProperty(d,n.id,['action','effects'],[{op:'addResource',resourceId:'base:resource:credit',amount:3}]))).toBe(true);
    expect(mutateNode(ctrl,operationId,(d,n)=>!!addRow(d,n.id,['action','effects'],{op:'setFlag',flagId:'operation_done',value:'done'}))).toBe(true);
    expect(workingNode()).toMatchObject({action:{kind:'state',effects:[
      {op:'addResource',resourceId:'base:resource:credit',amount:3},{op:'setFlag',flagId:'operation_done',value:'done'},
    ]}});
    const effects=()=> { const node=workingNode(); if(node.type!=='operation'||node.action.kind!=='state') throw new Error('Expected state operation'); return node.action.effects.map(effect=>effect.op); };
    expect(mutateNode(ctrl,operationId,(d,n)=>moveRowBy(d,n.id,['action','effects'],rowIdAt(d,n.id,['action','effects'],1)!,-1))).toBe(true);
    expect(effects()).toEqual(['setFlag','addResource']);
    expect(mutateNode(ctrl,operationId,(d,n)=>removeRow(d,n.id,['action','effects'],rowIdAt(d,n.id,['action','effects'],1)!))).toBe(true);
    expect(effects()).toEqual(['setFlag']);
    expect(game.workingCopies.undo(edit.id)).toBeDefined();ctrl.flushUIUpdates();
    expect(effects()).toEqual(['setFlag','addResource']);
    await game.workingCopies.flush(game.workingCopies.get(edit.id)!);
    const running = game.registry.stories.get(story.id)!;
    expect(running.nodes.some(node => node.id === operationId)).toBe(false);
    expect(await game.applyWorkspaceConfiguration(plan)).toMatchObject({ ok: true });
    expect(game.registry.stories.get(story.id)?.nodes.find(node => node.id === operationId)).toMatchObject({
      type: 'operation', action: { kind: 'state', effects: [{ op: 'setFlag' }, { op: 'addResource' }] },
    });
  } finally { ctrl.destroy(); game.dispose(); }
}, 20_000);
