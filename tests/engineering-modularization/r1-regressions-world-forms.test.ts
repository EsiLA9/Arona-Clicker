// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary, loadDefaultDatapack } from '../../src/app/runtime-bootstrap';
import { workingFileText } from '../../src/data-services/datapack/working-copy';
import { changeWorkingDefinitions, workingDefinitionFiles } from '../../src/data-services/datapack/working-definitions';
import { prepareAreaConnection } from '../../src/ui/runtime-editor/working-area';
import { UIController } from '../../src/ui/controller/controller';
import * as workingCopyModule from '../../src/data-services/datapack/working-copy';
import { declareFixtureFiles, loadEditingPack, openSingleFileFixture } from './r1-regressions-fixture';

async function visitWorldTab(ctrl: UIController, root: HTMLElement, page: string) {
  await vi.waitFor(() => {
    ctrl.flushUIUpdates();
    expect(root.querySelector<HTMLButtonElement>('[data-column-action="world-editor-page:'+page+'"]')).not.toBeNull();
  });
  const tab = root.querySelector<HTMLButtonElement>('[data-column-action="world-editor-page:'+page+'"]')!;
  if (tab.getAttribute('aria-selected') !== 'true') tab.click();
  ctrl.flushUIUpdates();
}
async function waitWorldAuthorIndex(ctrl: UIController, copy: import('../../src/data-services/datapack/working-copy').PackWorkingCopy) {
  const project=await workingCopyModule.readWorkingProject(copy);
  await vi.waitFor(()=>{ctrl.flushUIUpdates();expect(ctrl.editor.authoringProjectIndex()?.coversSource(copy.recordId,copy.revision,project)).toBe(true);});
}
async function chooseWorldReference(ctrl: UIController, root: HTMLElement, key: string, value: string) {
  const field = () => root.querySelector<HTMLElement>('[data-nv-key="'+key+'"]');
  await vi.waitFor(() => { ctrl.flushUIUpdates(); expect(field()).not.toBeNull(); });
  if (!value) { field()!.querySelector<HTMLButtonElement>('[data-nv-remove]')!.click(); ctrl.flushUIUpdates(); return; }
  field()!.querySelector<HTMLButtonElement>('[data-nv-pick]')!.click();
  ctrl.flushUIUpdates();
  const modal = document.querySelector<HTMLElement>('.modal-panel.nv-picker')!;
  expect(modal).toBeTruthy();
  const selector='[data-nv-value="'+value+'"]';
  if(!modal.querySelector(selector)){
    const search=modal.querySelector<HTMLInputElement>('input[type="search"]')!;
    search.value=value;search.dispatchEvent(new Event('input',{bubbles:true}));ctrl.flushUIUpdates();
  }
  await vi.waitFor(()=>{ctrl.flushUIUpdates();expect(modal.querySelector(selector)).not.toBeNull();});
  const target=modal.querySelector<HTMLButtonElement>(selector)!;
  expect(target.disabled).toBe(false);
  target.click();
  modal.querySelector<HTMLButtonElement>('[data-modal-action="apply"]')!.click();ctrl.flushUIUpdates();
}

it('authors Init launch, reveal rules, defaults and definition identity through working files', async () => {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const store = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  await library.restore(store);
  await game.workingCopies.restore(store);
  loadDefaultDatapack(game);
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'working-init-business').pack;
  loadEditingPack(game, library, base.id, edit.id);
  const copy = await openSingleFileFixture(game, edit.id, base);
  const file = workingDefinitionFiles(copy, ['inits', 'areas', 'activeStories']).find(file => file.rows.length)!;
  const init = file.rows.find(row => row.id === 'base:init:schale_office')!;
  const worldAreas = file.rows.filter(row => row.table === 'areas' && row.value.initId === init.id).slice(0, 2).map(row => row.id);
  expect(worldAreas).toHaveLength(2);
  const prototype = file.rows.find(row => row.table === 'activeStories')!;
  const entry = { ...prototype.value, id: 'base:activestory:launch_working_init' };
  const configured = changeWorkingDefinitions(game.workingCopies, edit.id, copy.revision, [
    { kind: 'add', path: file.path, table: 'activeStories', id: entry.id, value: entry },
    { kind: 'field', path: file.path, table: 'inits', id: init.id, field: 'defaultAreas', raw: JSON.stringify(worldAreas) },
  ]);
  await workingCopyModule.readWorkingProject(configured);
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game, root, undefined, configuration);
  const latest = () => game.workingCopies.get(edit.id)!;
  const row = (id = init.id) => workingDefinitionFiles(latest(), ['inits']).flatMap(file => file.rows).find(row => row.id === id)?.value;
  const click = (selector: string, scope: ParentNode = root) => {
    const button = scope.querySelector<HTMLButtonElement>(selector);
    expect(button, selector).not.toBeNull(); expect(button?.disabled, selector).toBe(false);
    button!.click(); ctrl.flushUIUpdates();
  };
  const set = (selector: string, value: string, scope: ParentNode = root) => {
    const input = scope.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(selector);
    expect(input, selector).not.toBeNull();
    input!.value = value; expect(input!.value).toBe(value);
    input!.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
    ctrl.flushUIUpdates();
  };
  try {
    ctrl.enterInit(init.id); game.tick();
    await vi.waitFor(() => expect(ctrl.editor.openWorldResource({ kind: 'init', id: init.id }, true, `pack:${edit.id}`)).toBe(true));
    await visitWorldTab(ctrl,root,'start');
    await chooseWorldReference(ctrl,root,'startStoryId',entry.id);
    expect(row()?.startStoryId).toBe(entry.id);
    await chooseWorldReference(ctrl,root,'startStoryId','');
    expect(row()).not.toHaveProperty('startStoryId');
    await visitWorldTab(ctrl,root,'defaults');
    click('[data-ias-move-default="down"]:not([disabled])');
    expect(row()?.defaultAreas).toEqual([...worldAreas].reverse());
    game.workingCopies.undo(edit.id); ctrl.flushUIUpdates();
    expect(row()?.defaultAreas).toEqual(worldAreas);

    await visitWorldTab(ctrl,root,'triggers');
    const oldReveals = Array.isArray(row()?.revealTriggers) ? row()!.revealTriggers as unknown[] : [];
    const index = oldReveals.length;
    const reveal = `[data-world-reveal-row="${index}"]`;
    click('[data-world-reveal-action="add"]');
    set(`${reveal} [data-world-reveal-target]`, 'utility');
    click(`${reveal} [data-working-condition]`);
    set('[data-condition-field="operator"]', 'OR', document);
    click('[data-modal-action="apply-condition-tree"]', document);
    expect(row()?.revealTriggers).toEqual([...oldReveals, { reveal: 'utility', condition: { type: 'OR', conditions: [] } }]);
    click(`${reveal} [data-working-clear-condition]`);
    expect(row()?.revealTriggers).toEqual([...oldReveals, { reveal: 'utility' }]);
    expect(row()?.enterEffects).toEqual(init.value.enterEffects);

    click('[data-working-init-action="remove"]');
    click('[data-modal-action="commit-working-init"]', document);
    await vi.waitFor(() => expect(document.querySelector('[data-working-init-error]')?.textContent).toContain('仍被引用'));
    expect(row()).toBeDefined();
    click('.modal-close', document);
    click('[data-working-init-action="create"]');
    set('[data-working-init-id]', 'working_business', document);
    set('[data-working-init-name]', '文件世界线', document);
    set('[data-working-init-description]', '待应用世界线', document);
    click('[data-modal-action="commit-working-init"]', document);
    const newId = 'base:init:working_business';
    expect(row(newId)).toEqual({ id: newId, name: '文件世界线', description: '待应用世界线', defaultAreas: [] });
    await vi.waitFor(() => {
      ctrl.flushUIUpdates();
      expect(ctrl.editor.activeWorldBrowseInstance()?.state.provider.target?.id).toBe(newId);
    });
    click('[data-working-init-action="remove"]');
    click('[data-modal-action="commit-working-init"]', document);
    await vi.waitFor(() => expect(row(newId)).toBeUndefined());
    expect(game.registry.inits.has(newId)).toBe(false);
    game.workingCopies.undo(edit.id);
    expect(row(newId)?.name).toBe('文件世界线');
    await game.workingCopies.flush(latest());
  } finally { ctrl.destroy(); game.dispose(); }
}, 30_000);

it('commits both Area edges across source files and keeps access and reveal fields independent', async () => {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const store = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  await library.restore(store);
  await game.workingCopies.restore(store);
  loadDefaultDatapack(game);
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'working-area-topology').pack;
  loadEditingPack(game, library, base.id, edit.id);
  const generated = await openSingleFileFixture(game, edit.id, base);
  const rootFile = generated.baseline.find(file => file.path === 'content.json')!;
  const content = JSON.parse(workingCopyModule.workingFileText(generated, rootFile));
  const initId = 'base:init:schale_office';
  const a = 'base:area:working_topology_a', b = 'base:area:working_topology_b';
  const access = { type: 'AND', conditions: [{ target: 'alwaysTrue', key: '', comparator: '==', value: 1 }] };
  const first = { id: a, initId, name: '事务起点', description: '', defaultSpots: [], adjacentAreaIds: [], enterCondition: access };
  const second = { id: b, initId, name: '事务终点', description: '', defaultSpots: [], adjacentAreaIds: [] };
  const copy = { ...generated, source: 'zip' as const, baseline: [...generated.baseline,
    { path: 'world/office.json', content: JSON.stringify({ areas: [first] }) },
    { path: 'world/library.json', content: JSON.stringify({ areas: [second] }) },
  ] };
  declareFixtureFiles(copy);
  await game.workingCopies.restore({ loadWorkingCopies: async () => [copy], saveWorkingCopy: store.saveWorkingCopy });
  await workingCopyModule.readWorkingProject(copy);
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game, root, undefined, configuration);
  const latest = () => game.workingCopies.get(edit.id)!;
  const row = (id = a) => workingDefinitionFiles(latest(), ['areas']).flatMap(file => file.rows).find(row => row.id === id)?.value;
  const click = (selector: string, scope: ParentNode = root) => {
    const button = scope.querySelector<HTMLButtonElement>(selector);
    expect(button, selector).not.toBeNull(); expect(button?.disabled, selector).toBe(false);
    button!.click(); ctrl.flushUIUpdates();
  };
  const select = (selector: string, value: string, scope: ParentNode = root) => {
    const control = scope.querySelector<HTMLSelectElement>(selector);
    expect(control, selector).not.toBeNull();
    control!.value = value; expect(control!.value).toBe(value);
    control!.dispatchEvent(new Event('change', { bubbles: true }));
    ctrl.flushUIUpdates();
  };
  try {
    ctrl.enterInit(initId); game.tick();
    await vi.waitFor(() => expect(ctrl.editor.openWorldResource({ kind: 'area', id: a }, true, `pack:${edit.id}`)).toBe(true));
    await visitWorldTab(ctrl,root,'navigation');
    await vi.waitFor(() => {
      ctrl.flushUIUpdates();
      expect([...root.querySelectorAll<HTMLOptionElement>('[data-area-edge-target] option')].some(option => option.value === b)).toBe(true);
    });
    // NEO intentionally exposes outgoing edges only. The retired Classic shortcut
    // for two directions is not recreated; preserve the existing connection planner
    // and the cross-file transaction/stale-revision checks at their real boundary.
    expect(root.querySelector('[data-area-edge-action$="-both"]')).toBeNull();
    const planBoth = () => {
      const copy=latest();
      const source=workingDefinitionFiles(copy,['areas']).find(file=>file.rows.some(item=>item.id===a))!;
      const origin=source.rows.find(item=>item.id===a)!;
      const plan=prepareAreaConnection({copy,path:source.path,pointer:origin.pointer,value:{...origin.value,id:a}},b,'add-both',()=>false);
      expect(plan.kind).toBe('edits');
      if(plan.kind!=='edits')throw Error('Expected a two-file edge plan');
      expect(plan.edits).toHaveLength(2);
      return {copy,edits:plan.edits};
    };
    const oldPlan=planBoth();
    const stale = changeWorkingDefinitions(game.workingCopies, edit.id, latest().revision, [
      { kind: 'field', path: 'world/library.json', table: 'areas', id: b, field: 'description', raw: '并发改动', asText: true },
    ]);
    expect(()=>changeWorkingDefinitions(game.workingCopies,edit.id,oldPlan.copy.revision,oldPlan.edits)).toThrow();
    expect(row()?.adjacentAreaIds).toEqual([]);
    expect(row(b)?.adjacentAreaIds).toEqual([]);
    await workingCopyModule.readWorkingProject(stale);
    const fresh=planBoth();
    changeWorkingDefinitions(game.workingCopies,edit.id,fresh.copy.revision,fresh.edits);
    expect(latest().revision).toBe(stale.revision + 1);
    expect(Object.keys(latest().changes)).toEqual(expect.arrayContaining(['world/library.json', 'world/office.json']));
    expect(row()?.adjacentAreaIds).toEqual([b]); expect(row(b)?.adjacentAreaIds).toEqual([a]);
    game.workingCopies.undo(edit.id); ctrl.flushUIUpdates();
    expect(row()?.adjacentAreaIds).toEqual([]); expect(row(b)?.adjacentAreaIds).toEqual([]);
    await workingCopyModule.readWorkingProject(latest());
    await vi.waitFor(()=>{ctrl.flushUIUpdates();expect(root.querySelector<HTMLOptionElement>('[data-area-edge-target] option[value="'+b+'"]')).not.toBeNull();});
    await waitWorldAuthorIndex(ctrl,latest());
    select('[data-area-edge-target]', b);
    click('[data-area-edge-action="add"]');
    expect(row()?.adjacentAreaIds).toEqual([b]); expect(row(b)?.adjacentAreaIds).toEqual([]);

    const differentInit = content.inits.find((item: { id: string }) => item.id !== initId)?.id;
    if (differentInit) {
      await visitWorldTab(ctrl,root,'basic');
      click('[data-nv-key="initId"] [data-nv-pick]');
      const modal=document.querySelector<HTMLElement>('.nv-picker')!;
      const target=modal.querySelector<HTMLButtonElement>('[data-nv-value="'+differentInit+'"]');
      expect(target?.disabled??true).toBe(true);
      click('.modal-close',document);
      expect(row()?.initId).toBe(initId);
    }
    await visitWorldTab(ctrl,root,'enter');
    select('[data-area-reveal-key="name"] [data-area-reveal-mode]', 'explicit');
    const visit = root.querySelector<HTMLInputElement>('[data-area-visit-key="utility"]')!;
    visit.click(); ctrl.flushUIUpdates();
    expect(row()).toMatchObject({ reveal: { name: { mode: 'explicit' } }, onVisitReveal: ['existence', 'name', 'utility'], enterCondition: access });
    click('[data-working-clear-condition="enterCondition"]');
    expect(row()).not.toHaveProperty('enterCondition');
    expect(row()?.reveal).toEqual({ name: { mode: 'explicit' } });
    click('[data-area-visit-reset]');
    expect(row()).not.toHaveProperty('onVisitReveal');
    expect(game.registry.areas.has(a)).toBe(false);
    await game.workingCopies.flush(latest());
  } finally { ctrl.destroy(); game.dispose(); }
}, 30_000);

it('authors Spot payment options and upgrades, preserving rejected values and publishing only the candidate', async () => {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const store = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  await library.restore(store);
  await game.workingCopies.restore(store);
  loadDefaultDatapack(game);
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'working-spot-payments').pack;
  loadEditingPack(game, library, base.id, edit.id);
  const copy = await game.openPackWorkingCopy(edit.id);
  const file = workingDefinitionFiles(copy, ['spots']).find(item => item.rows.length)!;
  const spot = file.rows[0];
  const resourceId = 'base:resource:credit';
  const originalCost = { type: 'resource', resourceId, amount: { type: 'const', value: 10 } };
  const initial = [{ id: 'buy', costs: [originalCost] }];
  const untouched = { id: 'base:flow:untouched', kind: 'gacha' };
  const flow = { id: 'base:flow:working_output', kind: 'flow', resource: resourceId, amount: { type: 'const', value: 5 }, requiresOwned: false };
  const upgrade = { level: 2, paymentOptions: [{ id: 'standard', costs: [] }], effects: [] };
  const configured = changeWorkingDefinitions(game.workingCopies, edit.id, copy.revision, [
    { kind: 'field', path: file.path, table: 'spots', id: spot.id, field: 'purchaseOptions', raw: JSON.stringify(initial) },
    { kind: 'field', path: file.path, table: 'spots', id: spot.id, field: 'levelUpgrades', raw: JSON.stringify([upgrade]) },
    { kind: 'field', path: file.path, table: 'spots', id: spot.id, field: 'maxLevel', raw: '8' },
    { kind: 'field', path: file.path, table: 'spots', id: spot.id, field: 'functionalities', raw: JSON.stringify([flow, untouched]) },
  ]);
  await workingCopyModule.readWorkingProject(configured);
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game, root, undefined, configuration);
  const latest = () => game.workingCopies.get(edit.id)!;
  const row = () => workingDefinitionFiles(latest(), ['spots']).flatMap(file => file.rows).find(row => row.id === spot.id)!.value;
  const click = (selector: string, scope: ParentNode = root) => {
    const button = scope.querySelector<HTMLButtonElement>(selector);
    expect(button, selector).not.toBeNull(); expect(button?.disabled, selector).toBe(false);
    button!.click(); ctrl.flushUIUpdates();
  };
  const set = (selector: string, text: string, scope: ParentNode = root) => {
    const input = scope.querySelector<HTMLInputElement | HTMLSelectElement>(selector);
    expect(input, selector).not.toBeNull();
    input!.value = text; expect(input!.value).toBe(text);
    input!.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
    ctrl.flushUIUpdates();
  };
  const openList = async (key: string) => {
    // The current modal confirms its exact author reference witness, not the
    // previous working revision's candidates. Wait for the real indexed copy.
    const current=latest(),project=await workingCopyModule.readWorkingProject(current);
    await vi.waitFor(()=>{
      ctrl.flushUIUpdates();
      const index=ctrl.editor.authoringProjectIndex();
      expect(latest()).toBe(current);
      expect(index?.coversSource(edit.id,current.revision,project)).toBe(true);
      expect(index?.resolveReference(edit.id,['resourceDefinitions'],resourceId).kind).toBe('unique');
    });
    const button = [...root.querySelectorAll<HTMLButtonElement>('[data-working-list]')].find(item => item.dataset.workingList === key);
    expect(button, key).toBeDefined(); expect(button?.disabled).toBe(false); button!.click();
    await vi.waitFor(()=>expect(document.querySelector('[data-modal-action="commit-working-list"]')).not.toBeNull());
  };
  const commit = () => click('[data-modal-action="commit-working-list"]', document);
  const plan = { ...library.configuration(), enabledIds: library.configuration().enabledIds.map(id => id === base.id ? edit.id : id) };
  try {
    ctrl.enterInit('base:init:schale_office'); game.tick();
    await vi.waitFor(() => expect(ctrl.editor.openWorldResource({ kind: 'spot', id: spot.id }, true, `pack:${edit.id}`)).toBe(true));
    click('[data-working-init-action="create"]');
    set('[data-working-init-id]', 'author_test_spot', document);
    set('[data-working-init-name]', 'Author Spot', document);
    const beforeCreate = latest();
    click('[data-modal-action="commit-working-init"]', document);
    expect(document.querySelector('[data-working-init-error]')?.textContent).toContain('description');
    expect(document.activeElement).toBe(document.querySelector('[data-working-init-description]'));
    expect(latest()).toBe(beforeCreate);
    expect(document.querySelector<HTMLInputElement>('[data-working-init-name]')?.value).toBe('Author Spot');
    set('[data-working-init-description]', 'Test equipment', document);
    click('[data-modal-action="commit-working-init"]', document);
    const addedId = 'base:spot:author_test_spot';
    const allSpots = () => workingDefinitionFiles(latest(), ['spots']).flatMap(file => file.rows);
    await vi.waitFor(() => {
      ctrl.flushUIUpdates();
      expect(allSpots().find(item => item.id === addedId)?.value).toMatchObject({ areaId: spot.value.areaId, purchaseOptions: [], tags: [] });
      expect(root.textContent).toContain(addedId);
    });
    click('[data-working-init-action="remove"]');
    click('[data-modal-action="commit-working-init"]', document);
    await vi.waitFor(() => expect(allSpots().some(item => item.id === addedId)).toBe(false));
    game.workingCopies.undo(edit.id);
    expect(allSpots().some(item => item.id === addedId)).toBe(true);
    game.workingCopies.undo(edit.id);
    await vi.waitFor(() => expect(ctrl.editor.openWorldResource({ kind: 'spot', id: spot.id }, true, `pack:${edit.id}`)).toBe(true));
    ctrl.flushUIUpdates();

    await visitWorldTab(ctrl,root,'functions');
    click('[data-spot-function-open="0"]');
    const firstFunction = '[data-spot-function-row="0"]';
    set(`${firstFunction} [data-spot-function-field="amount"]`, '-');
    expect(latest().fieldInputs?.find(input => input.field === 'functionalities')?.raw).toContain('"amount":"-"');
    expect(row().functionalities).toEqual([flow, untouched]);
    await waitWorldAuthorIndex(ctrl,latest());
    set(`${firstFunction} [data-spot-function-field="kind"]`, 'linearYield');
    await waitWorldAuthorIndex(ctrl,latest());
    set(`${firstFunction} [data-spot-function-field="amountPerLevel"]`, '0');
    await waitWorldAuthorIndex(ctrl,latest());
    const { amount: _amount, ...common } = flow;
    const converted = { ...common, kind: 'linearYield', amountPerLevel: 0 };
    expect(row().functionalities).toEqual([converted, untouched]);
    click(`${firstFunction} [data-spot-function-command="down"]`);
    expect(row().functionalities).toEqual([untouched, converted]);
    game.workingCopies.undo(edit.id); ctrl.flushUIUpdates();
    expect(row().functionalities).toEqual([converted, untouched]);

    await visitWorldTab(ctrl,root,'purchase');
    await openList('["purchaseOptions",0,"costs"]');
    set('[data-working-list-field="amount"]', '-', document); commit();
    expect(document.querySelector('[data-working-list-error]')?.textContent).toContain('purchaseOptions[0].costs[0].amount');
    click('[data-modal-action="retain-working-list"]', document);
    expect(latest().fieldInputs?.find(input => input.field === 'purchaseOptions')?.raw).toContain('"amount":"-"');
    expect(row().purchaseOptions).toEqual(initial);
    await openList('["purchaseOptions",0,"costs"]');
    expect(document.querySelector<HTMLInputElement>('[data-working-list-field="amount"]')?.value).toBe('-');
    set('[data-working-list-field="amount"]', '20', document); commit();
    expect(row().purchaseOptions).toEqual([{ id: 'buy', costs: [{ ...originalCost, amount: { type: 'const', value: 20 } }] }]);

    click('[data-spot-command="add-option"]');
    const movePurchase = [...root.querySelectorAll<HTMLButtonElement>('[data-spot-command="up"]')]
      .find(button=>button.dataset.spotPath===JSON.stringify(['purchaseOptions',1]));
    expect(movePurchase).toBeDefined();
    movePurchase!.click(); ctrl.flushUIUpdates();
    expect((row().purchaseOptions as { id: string }[]).map(item => item.id)).toEqual(['option_2', 'buy']);
    game.workingCopies.undo(edit.id); ctrl.flushUIUpdates();
    expect((row().purchaseOptions as { id: string }[]).map(item => item.id)).toEqual(['buy', 'option_2']);

    click('[data-spot-command="add-upgrade"]');
    const level = [...root.querySelectorAll<HTMLInputElement>('[data-spot-field]')]
      .find(field => field.dataset.spotPath === '["levelUpgrades",1,"level"]')!;
    level.value = '4'; level.dispatchEvent(new Event('input', { bubbles: true })); ctrl.flushUIUpdates();
    await openList('["levelUpgrades",1,"effects"]');
    click('[data-working-list-action="add"]', document);
    set('[data-working-list-field="target"]', resourceId, document);
    set('[data-working-list-field="value"]', '3', document); commit();
    expect(row().levelUpgrades).toEqual([upgrade, { level: 4, paymentOptions: [{ id: 'standard', costs: [] }],
      effects: [{ op: 'addResource', target: resourceId, value: 3 }] }]);

    set('[data-ias-working-field="maxLevel"]', '1');
    expect(root.querySelector('[data-spot-payment-issue]')?.textContent).toContain('超过等级上限');
    expect(row().maxLevel).toBe(8);
    expect(await game.applyWorkspaceConfiguration(plan)).toMatchObject({ ok: false });
    const previous = game.registry.spots.get(spot.id)?.purchaseOptions;
    expect(previous).not.toEqual(row().purchaseOptions);
    set('[data-ias-working-field="maxLevel"]', '8');
    await game.workingCopies.flush(latest());
    expect(await game.applyWorkspaceConfiguration(plan)).toMatchObject({ ok: true });
    expect(game.registry.spots.get(spot.id)?.purchaseOptions).toEqual(row().purchaseOptions);
    expect(game.registry.spots.get(spot.id)?.levelUpgrades).toEqual(row().levelUpgrades);
  } finally { ctrl.destroy(); game.dispose(); }
}, 30_000);

it('waits for the exact World save and keeps a later field edit visible while an earlier commit finishes', async () => {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const root = document.body.appendChild(document.createElement('main'));
  let ctrl: UIController | undefined;
  const accepted: { revision: number; name: unknown }[] = [];
  const durable: { revision: number; name: unknown }[] = [];
  const gates = new Map<number, Promise<void>>();
  let watched: string | undefined;
  const hold = (revision: number) => {
    let release!: () => void;
    gates.set(revision, new Promise<void>(resolve => { release = resolve; }));
    return release;
  };
  const id = 'base:init:schale_office';
  const store = {
    load: async () => null, save: async () => {}, clear: async () => {}, loadWorkingCopies: async () => [],
    saveWorkingCopy: async (copy: import('../../src/data-services/datapack/working-copy').PackWorkingCopy) => {
      if (copy.recordId !== watched) return;
      const row = workingDefinitionFiles(copy, ['inits']).flatMap(file => file.rows).find(row => row.id === id)!;
      const entry = { revision: copy.revision, name: row.value.name };
      accepted.push(entry);
      await gates.get(copy.revision);
      durable.push(entry);
    },
  };
  const openGates: (() => void)[] = [];
  try {
    await library.restore(store);
    await game.workingCopies.restore(store);
    loadDefaultDatapack(game);
    const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
    const edit = library.createEditingPack(base.id, undefined, 'world-receipt').pack;
    loadEditingPack(game, library, base.id, edit.id);
    const initial = await game.openPackWorkingCopy(edit.id);
    await workingCopyModule.readWorkingProject(initial);
    const controller = ctrl = new UIController(game, root, undefined, configuration);
    controller.enterInit(id);
    await vi.waitFor(() => expect(controller.editor.openWorldResource({ kind: 'init', id }, true, `pack:${edit.id}`)).toBe(true));
    const name = () => root.querySelector<HTMLInputElement>('[data-ias-working-field="name"]')!;
    const status = () => root.querySelector<HTMLElement>('[data-ias-save-status]')?.textContent;
    await vi.waitFor(() => expect(name()).not.toBeNull());
    const input = (value: string) => {
      const element = name();
      element.focus();
      element.value = value;
      element.dispatchEvent(new Event('input', { bubbles: true }));
    };
    watched = edit.id;
    const r2 = initial.revision + 1, r3 = r2 + 1;
    const finish2 = hold(r2), finish3 = hold(r3);
    openGates.push(finish2, finish3);
    input('较早的世界线名称');
    const save = () => root.querySelector<HTMLButtonElement>('[data-ias-save-action]')!.click();
    save();
    save();
    await vi.waitFor(() => expect(accepted.map(entry => entry.revision)).toEqual([r2]));
    expect(status()).toContain('正在保存');
    expect(durable).toEqual([]);
    input('后输入的世界线名称');
    expect(game.workingCopies.get(edit.id)?.revision).toBe(r3);
    finish2();
    await vi.waitFor(() => expect(durable.map(entry => entry.revision)).toEqual([r2]));
    expect(name().value).toBe('后输入的世界线名称');
    expect(status()).not.toContain('已保存');
    save();
    await vi.waitFor(() => expect(accepted.map(entry => entry.revision)).toEqual([r2, r3]));
    finish3();
    await vi.waitFor(() => expect(status()).toContain('已保存'));
    expect(durable.map(entry => entry.name)).toEqual(['较早的世界线名称', '后输入的世界线名称']);
  } finally {
    for (const release of openGates) release();
    ctrl?.destroy();
    game.dispose();
    root.remove();
  }
}, 20_000);
