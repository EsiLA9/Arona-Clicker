// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary, loadDefaultDatapack } from '../../src/app/runtime-bootstrap';
import { workingFileText, type PackWorkingCopy } from '../../src/data-services/datapack/working-copy';
import { changeWorkingDefinitions, workingDefinitionFiles } from '../../src/data-services/datapack/working-definitions';
import { UIController } from '../../src/ui/controller/controller';
import { CONDITION_REFERENCES } from '../../src/ui/components/shared/conditions/tools';
import * as workingCopyModule from '../../src/data-services/datapack/working-copy';
import { declareFixtureFiles, loadEditingPack, openSingleFileFixture } from './r1-regressions-fixture';

it('keeps live Area, AreaMap and Variant pickers when the old prototype condition retires', () => {
  expect(CONDITION_REFERENCES).toMatchObject({
    area: 'area',
    hasAreaMap: 'areaMap',
    affectionLevel: 'variant',
  });
  expect(CONDITION_REFERENCES).not.toHaveProperty('protoStat');
});

it('edits Area and Entry conditions through the same tree and source-specific file fields', async () => {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const saveWorkingCopy = vi.fn(async () => {});
  const store = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy };
  await library.restore(store);
  await game.workingCopies.restore(store);
  loadDefaultDatapack(game);
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'condition-working-file').pack;
  loadEditingPack(game, library, base.id, edit.id);
  const copy = await openSingleFileFixture(game, edit.id, base);
  const file = workingDefinitionFiles(copy, ['areas', 'activeStories']).find(item => item.rows.length)!;
  const area = file.rows.find(row => row.table === 'areas')!;
  const entry = file.rows.find(row => row.table === 'activeStories')!;
  const targetArea = { ...area.value, id: 'base:area:condition_working_only', name: '仅作者可见条件目标' };
  const original = { type: 'AND', conditions: [{ target: 'area', key: area.id, comparator: '==', value: 1 }] };
  const configured = changeWorkingDefinitions(game.workingCopies, edit.id, copy.revision, [
    { kind: 'add', path: file.path, table: 'areas', id: targetArea.id, value: targetArea },
    { kind: 'field', path: file.path, table: 'areas', id: area.id, field: 'enterCondition', raw: JSON.stringify(original) },
    { kind: 'field', path: file.path, table: 'activeStories', id: entry.id, field: 'triggerCondition', raw: JSON.stringify(original) },
  ]);
  await game.workingCopies.flush(configured);
  await workingCopyModule.readWorkingProject(configured);
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game, root, undefined, configuration);
  const click = <T extends HTMLElement>(selector: string, scope: ParentNode = root): T => {
    const button = scope.querySelector<T>(selector);
    expect(button, selector).not.toBeNull(); button!.click(); ctrl.flushUIUpdates(); return button!;
  };
  const workingValue = (table: 'areas' | 'activeStories', id: string, field: string) =>
    workingDefinitionFiles(game.workingCopies.get(edit.id)!, [table]).flatMap(item => item.rows).find(row => row.id === id)?.value[field];
  const changeOperator = () => {
    const op = document.querySelector<HTMLSelectElement>('select[data-condition-field="operator"]')!;
    expect(op?.value).toBe('AND');
    op.value = 'OR'; op.dispatchEvent(new Event('change', { bubbles: true }));
  };
  try {
    ctrl.enterInit('base:init:schale_office'); game.tick();
    await vi.waitFor(() => expect(ctrl.editor.openWorldResource({ kind: 'area', id: area.id }, true, `pack:${edit.id}`)).toBe(true));
    click('[data-column-action="world-editor-page:enter"]');
    click('[data-working-condition="enterCondition"]');
    changeOperator();
    click('[data-condition-select="1"]', document);
    click('[data-nv-pick]', document);
    click(`[data-nv-value="${targetArea.id}"]`, document);
    click('.nv-picker [data-modal-action=apply]', document);
    click('[data-modal-action="apply-condition-tree"]', document);
    expect(workingValue('areas', area.id, 'enterCondition')).toEqual({ type: 'OR', conditions: [{ ...original.conditions[0], key: targetArea.id }] });
    expect(workingValue('activeStories', entry.id, 'triggerCondition')).toEqual(original);
    const areaEdit = game.workingCopies.get(edit.id)!;
    saveWorkingCopy.mockRejectedValueOnce(new Error('condition store unavailable'));
    await expect(game.workingCopies.flush(areaEdit)).rejects.toThrow('condition store unavailable');
    expect(game.workingCopies.get(edit.id)).toBe(areaEdit);
    await game.workingCopies.flush(areaEdit);
    game.workingCopies.undo(edit.id);
    expect(workingValue('areas', area.id, 'enterCondition')).toEqual(original);

    expect(ctrl.editor.storyEditor.openFromExplorer({ kind: 'entry', id: entry.id }, `pack:${edit.id}`)).toBe(true);
    ctrl.flushUIUpdates();
    click('[data-column-action="story-editor-entry-tab:gates"]');
    click('[data-working-condition="triggerCondition"]');
    changeOperator();
    click('[data-modal-action="apply-condition-tree"]', document);
    expect(workingValue('activeStories', entry.id, 'triggerCondition')).toEqual({ ...original, type: 'OR' });
    expect(workingValue('areas', area.id, 'enterCondition')).toEqual(original);
    expect(game.registry.areas.has(targetArea.id)).toBe(false);
    expect(game.registry.activeStories.get(entry.id)?.triggerCondition).not.toEqual({ ...original, type: 'OR' });
    await game.workingCopies.flush(game.workingCopies.get(edit.id)!);
  } finally { ctrl.destroy(); game.dispose(); }
}, 20_000);

it('writes Entry activation, replay and identity commands to the owned declaration across files', async () => {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const store = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  await library.restore(store);
  await game.workingCopies.restore(store);
  loadDefaultDatapack(game);
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'working-entry-activation').pack;
  loadEditingPack(game, library, base.id, edit.id);
  const generated = await openSingleFileFixture(game, edit.id, base);
  const source = generated.baseline.find(file => file.path === 'content.json')!;
  const content = JSON.parse(workingCopyModule.workingFileText(generated, source));
  const story = content.stories[0];
  const owner = content.characterVariants[0].id;
  const areaId = content.areas[0].id;
  const initId = content.inits[0].id;
  const id = 'base:activestory:working_activation';
  const guardedId = 'base:passivestory:working_guarded';
  const common = { storyId: story.id, availableInits: [], triggerCondition: { type: 'AND', conditions: [] } };
  const entry = { ...common, id, activation: { kind: 'active', fallback: { kind: 'fixed-area', areaId } },
    completionReward: { first: [] } };
  const guarded = { ...common, id: guardedId, activation: { kind: 'random', repeatable: false, weight: 4 } };
  const pool = { id: 'base:passivepool:working_guard', name: '抽取池', children: [{ id: guardedId, weight: 1 }] };
  const { passiveStories, ...main } = content;
  main.activeStories.push(entry);
  main.passivePools = [...main.passivePools ?? [], pool];
  const copy: PackWorkingCopy = { ...generated, source: 'zip', baseline: [
    ...generated.baseline.filter(file => file !== source),
    { path: 'content.json', content: JSON.stringify(main) },
    { path: 'story/passive.json', content: JSON.stringify({ passiveStories: [...passiveStories, guarded] }) },
  ] };
  declareFixtureFiles(copy);
  await game.workingCopies.restore({ loadWorkingCopies: async () => [copy], saveWorkingCopy: store.saveWorkingCopy });
  await workingCopyModule.readWorkingProject(copy);
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game, root, undefined, configuration);
  const latest = () => game.workingCopies.get(edit.id)!;
  const row = (key: string, table?: string) => workingDefinitionFiles(latest(), ['activeStories', 'passiveStories'])
    .flatMap(file => file.rows.map(row => ({ ...row, path: file.path }))).find(row => row.id === key && (!table || table === row.table));
  const open = async (kind: 'story' | 'entry', id: string) => {
    await vi.waitFor(() => expect(ctrl.editor.storyEditor.openFromExplorer({ kind, id }, `pack:${edit.id}`)).toBe(true));
    await vi.waitFor(() => {
      ctrl.flushUIUpdates();
      const pages = [...root.querySelectorAll<HTMLElement>('[data-editor-entry-page], [data-working-entry-id]')]
        .map(element => element.dataset.workingEntryId ?? element.dataset.editorEntryPage);
      expect(root.querySelector(kind === 'entry' ? `[data-working-entry-id="${id}"]` : '[data-neo-collection="story"]'),
        JSON.stringify({ kind, id, target: ctrl.editor.storyEditor.state.target, pages,
          status: root.querySelector('.story-editor-center')?.textContent?.slice(0, 400) })).not.toBeNull();
    });
  };
  const click = (selector: string, scope: ParentNode = root) => {
    const button = scope.querySelector<HTMLButtonElement>(selector);
    expect(button, selector).not.toBeNull(); expect(button?.disabled, selector).toBe(false);
    button!.click(); ctrl.flushUIUpdates();
  };
  const field = (key: string) => root.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-working-entry-field="${key}"]`);
  const set = (target: HTMLSelectElement | HTMLInputElement | null | undefined, value: string) => {
    expect(target).toBeTruthy(); target!.value = value; expect(target!.value).toBe(value);
    target!.dispatchEvent(new Event(target instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
    ctrl.flushUIUpdates();
  };
  const confirmActivation = () => click('[data-modal-action="confirm-entry-activation"]', document);
  try {
    ctrl.enterInit('base:init:schale_office'); game.tick();
    await open('entry', id);
    set(field('activation.fallback.kind'), 'current-area');
    expect(row(id)?.value.activation).toEqual({ kind: 'active', fallback: { kind: 'current-area' } });
    expect(row(id)?.value.completionReward).toEqual(entry.completionReward);
    set(field('replayable'), 'false');
    expect(row(id)?.value.replayable).toBe(false);
    set(field('replayable'), '');
    expect(row(id)?.value).not.toHaveProperty('replayable');
    click('[data-column-action="story-editor-entry-tab:organize"]');
    await vi.waitFor(()=>{ctrl.flushUIUpdates();expect(ctrl.editor.authoringProjectIndex()?.resolve({recordId:edit.id,table:'inits',key:initId}).kind).toBe('unique');});
    click('[data-nv-key="availableInits"] [data-nv-pick]');
    click('.nv-picker [data-nv-value="'+initId+'"]',document);
    click('.nv-picker [data-modal-action="apply"]',document);
    expect(row(id)?.value.availableInits).toEqual([initId]);
    click('[data-column-action="story-editor-entry-tab:basic"]');

    const before = latest().revision;
    set(field('activation.kind'), 'random');
    expect(document.querySelector<HTMLSelectElement>('[data-working-entry-file]')?.value).toBe('story/passive.json');
    confirmActivation();
    await vi.waitFor(() => {
      ctrl.flushUIUpdates();
      expect(row(id, 'passiveStories')?.path).toBe('story/passive.json');
      expect(field('activation.weight')).not.toBeNull();
    });
    expect(row(id, 'activeStories')).toBeUndefined();
    expect(latest().revision).toBe(before + 1);
    expect(Object.keys(latest().changes)).toEqual(expect.arrayContaining(['content.json', 'story/passive.json']));
    game.workingCopies.undo(edit.id); ctrl.flushUIUpdates();
    expect(row(id, 'activeStories')).toBeDefined(); expect(row(id, 'passiveStories')).toBeUndefined();
    await workingCopyModule.readWorkingProject(latest());
    ctrl.flushUIUpdates();
    set(field('activation.kind'), 'random');
    confirmActivation();
    await vi.waitFor(() => { ctrl.flushUIUpdates(); expect(field('activation.weight')).not.toBeNull(); });
    set(field('activation.weight'), '-');
    expect(latest().fieldInputs?.find(input => input.field === 'activation')?.raw).toContain('"weight":"-"');
    expect(row(id)?.value.activation).toEqual({ kind: 'random', weight: 1, repeatable: false });
    expect(field('activation.weight')?.value).toBe('-');
    set(field('activation.weight'), '2.5');
    set(field('activation.cooldownFrames'), '60');
    expect(row(id)?.value.activation).toMatchObject({ weight: 2.5, cooldownFrames: 60 });

    set(field('activation.kind'), 'affection');
    set(document.querySelector<HTMLSelectElement>('[data-entry-activation-owner]'), owner);
    confirmActivation();
    await vi.waitFor(() => { ctrl.flushUIUpdates(); expect(field('activation.when.kind')).not.toBeNull(); });
    set(field('activation.cooldownFrames'), '30');
    set(field('activation.when.kind'), 'after-story');
    expect(row(id)?.value).toMatchObject({ owner, activation: { kind: 'affection', cooldownFrames: 30, when: { kind: 'after-story', storyId: story.id } } });
    expect(row(id)?.value).not.toHaveProperty('activation.when.level');

    await open('entry', guardedId);
    expect(field('activation.kind')?.value).toBe('random');
    set(field('activation.kind'), 'affection');
    set(document.querySelector<HTMLSelectElement>('[data-entry-activation-owner]'), owner);
    confirmActivation();
    await vi.waitFor(() => expect(document.querySelector('[data-working-entry-error]')?.textContent).toContain(pool.id));
    expect(row(guardedId)?.value.activation).toEqual(guarded.activation);
    click('.modal-close', document);

    await open('entry', id);
    click('[data-working-entry-action="rename"]');
    set(document.querySelector<HTMLInputElement>('[data-working-entry-new-name]'), 'renamed_working_activation');
    await vi.waitFor(() => expect(document.querySelector<HTMLButtonElement>('[data-modal-action="confirm-working-entry-identity"]')?.disabled).toBe(false));
    click('[data-modal-action="confirm-working-entry-identity"]', document);
    const renamed = 'base:activestory:renamed_working_activation';
    await vi.waitFor(() => { ctrl.flushUIUpdates(); expect(ctrl.editor.storyEditor.state.target?.id).toBe(renamed); });
    expect(row(id)).toBeUndefined();
    expect(row(renamed)?.path).toBe('story/passive.json');
    click('[data-working-entry-action="delete"]');
    click('[data-modal-action="confirm-working-entry-identity"]', document);
    await vi.waitFor(() => expect(row(renamed)).toBeUndefined());

    await open('story', story.id);
    click('[data-column-action="story-editor-inspector-tab:relations"]');
    expect(root.querySelectorAll('[data-working-entry-create]')).toHaveLength(3);
    const beforeCreate=latest().revision;
    click('[data-working-entry-create="active"]');
    const existing=main.activeStories[0].id as string;
    set(document.querySelector<HTMLInputElement>('[data-working-entry-new-name]'),existing.split(':').at(-1)!);
    click('[data-modal-action="create-working-entry"]', document);
    await vi.waitFor(()=>expect(document.querySelector('[data-working-entry-error]')?.textContent).toContain(existing));
    expect(latest().revision).toBe(beforeCreate);
    click('.modal-close',document);
    click('[data-working-entry-create="active"]');
    set(document.querySelector<HTMLInputElement>('[data-working-entry-new-name]'), 'created_working_activation');
    click('[data-modal-action="create-working-entry"]', document);
    const created = 'base:activestory:created_working_activation';
    await vi.waitFor(() => { ctrl.flushUIUpdates(); expect(ctrl.editor.storyEditor.state.target?.id).toBe(created); });
    expect(row(created, 'activeStories')?.value).toMatchObject({ storyId: story.id, activation: { kind: 'active' } });
    expect(row(created, 'activeStories')?.path).toBe('content.json');
    expect(latest().revision).toBe(beforeCreate+1);
    expect(game.registry.storyEntries.has(created)).toBe(false);
    await game.workingCopies.flush(latest());
  } finally { ctrl.destroy(); game.dispose(); }
}, 40_000);

it('keeps Entry reward and follow-up edits, their rejected raw inputs, and undo in the source file', async () => {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const store = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  await library.restore(store);
  await game.workingCopies.restore(store);
  loadDefaultDatapack(game);
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'entry-outcomes').pack;
  loadEditingPack(game, library, base.id, edit.id);
  const copy = await openSingleFileFixture(game, edit.id, base);
  const file = workingDefinitionFiles(copy, ['activeStories', 'areas']).find(item => item.rows.length)!;
  const entry = file.rows.find(row => row.table === 'activeStories')!;
  const area = file.rows.find(row => row.table === 'areas')!;
  const nextEntry = { ...entry.value, id: 'base:activestory:working_follow_up', openingTitle: '文件里的后续' };
  const effect = { op: 'addResource', target: 'base:resource:credit', value: 2 };
  const first = { first: [effect], repeat: [{ ...effect, value: 1 }] };
  const configured = changeWorkingDefinitions(game.workingCopies, edit.id, copy.revision, [
    { kind: 'field', path: file.path, table: 'activeStories', id: entry.id, field: 'completionReward', raw: JSON.stringify(first) },
    { kind: 'add', path: file.path, table: 'activeStories', id: nextEntry.id, value: nextEntry },
  ]);
  await workingCopyModule.readWorkingProject(configured);
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game, root, undefined, configuration);
  const latest = () => game.workingCopies.get(edit.id)!;
  const row = () => workingDefinitionFiles(latest(), ['activeStories']).flatMap(file => file.rows).find(row => row.id === entry.id)!.value;
  const click = (selector: string, scope: ParentNode = root) => {
    const button = scope.querySelector<HTMLButtonElement>(selector);
    expect(button, selector).not.toBeNull(); expect(button?.disabled, selector).toBe(false);
    button!.click(); ctrl.flushUIUpdates();
  };
  const set = (element: HTMLSelectElement | HTMLInputElement | null | undefined, value: string) => {
    expect(element).toBeTruthy();
    element!.value = value; expect(element!.value).toBe(value);
    element!.dispatchEvent(new Event(element instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
    ctrl.flushUIUpdates();
  };
  const byPath = <T extends HTMLElement>(attribute: string, path: (number | string)[], extra = '') =>
    [...root.querySelectorAll<T>(`[${attribute}]${extra}`)].find(item => item.getAttribute(attribute) === JSON.stringify(path));
  const clickPath = (attribute: string, path: (number | string)[], extra = '') => {
    const control = byPath<HTMLButtonElement>(attribute, path, extra);
    expect(control).toBeDefined(); expect(control!.disabled).toBe(false);
    control!.click(); ctrl.flushUIUpdates();
  };
  try {
    ctrl.enterInit('base:init:schale_office'); game.tick();
    expect(ctrl.editor.storyEditor.openFromExplorer({ kind: 'entry', id: entry.id }, `pack:${edit.id}`)).toBe(true);
    ctrl.flushUIUpdates();
    click('[data-column-action="story-editor-entry-tab:rewards"]');
    click('[data-working-list="completionReward.first"]');
    const effectValue = () => document.querySelector<HTMLInputElement>('[data-working-list-field="value"]');
    set(effectValue(), '-');
    click('[data-modal-action="commit-working-list"]', document);
    click('[data-modal-action="retain-working-list"]', document);
    expect(row().completionReward).toEqual(first);
    expect(latest().fieldInputs?.find(input => input.field === 'completionReward')?.raw).toContain('"value":"-"');
    // The retained raw input changed the exact source revision. Wait for that
    // revision's author index instead of asking the modal to use a prior one.
    await workingCopyModule.readWorkingProject(latest());
    await vi.waitFor(()=>{ctrl.flushUIUpdates();expect(ctrl.editor.authoringProjectIndex()?.resolveReference(edit.id,['resourceDefinitions'],effect.target).kind).toBe('unique');});
    click('[data-working-list="completionReward.first"]');
    expect(effectValue()?.value).toBe('-');
    set(effectValue(), '5');
    click('[data-modal-action="commit-working-list"]', document);
    expect(row().completionReward, document.querySelector('[data-working-list-error]')?.textContent+' | '+JSON.stringify(ctrl.editor.authoringProjectIndex()?.resolveReference(edit.id,['resourceDefinitions'],effect.target))).toEqual({ first: [{ ...effect, value: 5 }], repeat: first.repeat });

    set(root.querySelector<HTMLSelectElement>('[data-working-entry-field="completionStrategy"]'), 'conditional');
    clickPath('data-value-path', ['conditionalRewards'], '[data-value-action="add"]');
    clickPath('data-value-path', ['conditionalRewards'], '[data-value-action="add"]');
    clickPath('data-working-entry-condition', ['conditionalRewards', 0, 'condition']);
    set(document.querySelector<HTMLSelectElement>('[data-condition-field="operator"]'), 'OR');
    click('[data-modal-action="apply-condition-tree"]', document);
    clickPath('data-value-path', ['conditionalRewards', 0], '[data-value-action="down"]');
    expect(row().conditionalRewards).toEqual([
      { condition: { type: 'AND', conditions: [] }, effects: [] }, { condition: { type: 'OR', conditions: [] }, effects: [] },
    ]);
    set(root.querySelector<HTMLSelectElement>('[data-working-entry-field="completionStrategy"]'), 'simple');
    expect(root.querySelector('[aria-label="条件奖励表"]')).toBeNull();
    expect(row().conditionalRewards).toHaveLength(2);

    click('[data-column-action="story-editor-entry-tab:rewards"]');
    set([...root.querySelectorAll<HTMLSelectElement>('[data-working-entry-field="outcome-seed"]')].find(select=>[...select.options].some(option=>option.value==='followUps')), 'followUps');
    clickPath('data-value-path', ['followUps'], '[data-value-action="add"]');
    expect(latest().fieldInputs?.some(input => input.field === 'followUps')).toBe(true);
    expect(root.querySelector('[data-entry-outcome-input="followUps"]')?.textContent).toContain('waitFor.areaId');
    set(byPath<HTMLSelectElement>('data-value-path', ['followUps', 0, 'waitFor', 'areaId']), area.id);
    expect(root.querySelector('[data-entry-outcome-input="followUps"]')?.textContent).toContain('outcome.storyEntryId');
    await vi.waitFor(() => {
      ctrl.flushUIUpdates();
      const target = byPath<HTMLSelectElement>('data-value-path', ['followUps', 0, 'outcome', 'storyEntryId']);
      expect([...target?.options ?? []].some(option => option.value === nextEntry.id && !option.disabled)).toBe(true);
    });
    set(byPath<HTMLSelectElement>('data-value-path', ['followUps', 0, 'outcome', 'storyEntryId']), nextEntry.id);
    expect(row().followUps).toMatchObject([{ waitFor: { areaId: area.id }, outcome: { storyEntryId: nextEntry.id } }]);
    expect(latest().fieldInputs?.some(input => input.field === 'followUps')).toBe(false);
    const firstTab = ctrl.editor.browseInstances.activeId;
    await workingCopyModule.readWorkingProject(latest());
    await vi.waitFor(() => expect(ctrl.editor.storyEditor.openFromExplorer({ kind: 'entry', id: nextEntry.id }, `pack:${edit.id}`)).toBe(true));
    expect(ctrl.editor.browseInstances.activeId).not.toBe(firstTab);
    game.workingCopies.undo(edit.id); ctrl.flushUIUpdates();
    expect(row().followUps).toEqual([]);
    await workingCopyModule.readWorkingProject(latest());
    await vi.waitFor(() => expect(ctrl.editor.storyEditor.openFromExplorer({ kind: 'entry', id: entry.id }, `pack:${edit.id}`)).toBe(true));
    ctrl.flushUIUpdates();
    click('[data-column-action="story-editor-entry-tab:rewards"]');
    expect(root.querySelector('[data-entry-outcome-input="followUps"]')?.textContent).toContain('outcome.storyEntryId');
    expect(game.registry.activeStories.get(entry.id)?.followUps).toBeUndefined();
  } finally { ctrl.destroy(); game.dispose(); }
}, 30_000);

it('updates only the selected pool declaration and retains its attachment while editing', async () => {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const saveWorkingCopy = vi.fn(async (_copy: PackWorkingCopy) => {});
  const store = { load: async () => null, save: async () => {}, clear: async () => {}, loadWorkingCopies: async () => [], saveWorkingCopy };
  await library.restore(store);
  await game.workingCopies.restore(store);
  loadDefaultDatapack(game);
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'pool-a').pack;
  loadEditingPack(game, library, base.id, edit.id);
  const secondOriginalId = 'base-author-fixture-v2';
  library.importPack({ ...base, id: secondOriginalId, packRecordId: secondOriginalId, contentDigest: undefined,
    manifest: { ...base.manifest, version: secondOriginalId }, datapack: { ...base.datapack, version: secondOriginalId } });
  const sibling = library.createEditingPack(secondOriginalId, undefined, 'pool-b').pack;
  const original = await openSingleFileFixture(game, edit.id, base);
  loadEditingPack(game, library, edit.id, sibling.id);
  const other = await openSingleFileFixture(game, sibling.id, library.getPack(secondOriginalId)!);
  const selected = library.configuration();
  const switched = await game.applyWorkspaceConfiguration({...selected,enabledIds:selected.enabledIds.map(id=>id===sibling.id?edit.id:id)},true,{source:'saved'});
  expect(switched.ok,switched.message).toBe(true);
  const file = original.baseline.find(file => file.path === 'content.json')!;
  const main = JSON.parse(workingCopyModule.workingFileText(original, file));
  const prototype = main.passiveStories.find((entry: { activation: { kind: string } }) => entry.activation.kind === 'random');
  const id = 'base:passivestory:working_pool_member';
  const poolId = 'base:passivepool:working_pool_link';
  const entry = { ...prototype, id };
  const attached = [{ id, weight: 2 }, { id: prototype.id, weight: 3 }];
  main.passiveStories.push(entry);
  const { passivePools, ...content } = main;
  const files = (copy: PackWorkingCopy, label: string) => [
    ...copy.baseline.filter(file => file.path !== 'content.json'),
    { path: 'content.json', content: JSON.stringify(content) },
    { path: 'story/pools.json', content: JSON.stringify({ passivePools: [...passivePools, { id: poolId, name: label, children: attached }] }) },
  ];
  const a = { ...original, source: 'zip' as const, baseline: files(original, '作者池 A') };
  const b = { ...other, source: 'zip' as const, baseline: files(other, '作者池 B') };
  declareFixtureFiles(a);
  declareFixtureFiles(b);
  await game.workingCopies.restore({ loadWorkingCopies: async () => [a, b], saveWorkingCopy });
  await Promise.all([workingCopyModule.readWorkingProject(a), workingCopyModule.readWorkingProject(b)]);
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game, root, undefined, configuration);
  const head = (recordId = a.recordId) => game.workingCopies.get(recordId)!;
  const pool = (recordId = a.recordId) => workingDefinitionFiles(head(recordId), ['passivePools']).flatMap(file => file.rows).find(row => row.id === poolId)!.value;
  const click = (selector: string, scope: ParentNode = root) => {
    const button = scope.querySelector<HTMLButtonElement>(selector);
    expect(button, selector).not.toBeNull(); expect(button?.disabled, selector).toBe(false);
    button!.click(); ctrl.flushUIUpdates();
  };
  const set = (selector: string, value: string) => {
    const input = document.querySelector<HTMLInputElement | HTMLSelectElement>(selector);
    expect(input, selector).not.toBeNull();
    input!.value = value; expect(input!.value).toBe(value);
    input!.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
  };
  const poolButton = async (recordId: string, action = 'editor') => vi.waitFor(() => {
    ctrl.flushUIUpdates();
    const block = [...root.querySelectorAll<HTMLElement>('[data-working-pool]')].find(node => node.dataset.workingPool === JSON.stringify([recordId, 'story/pools.json', poolId]));
    const button = block?.querySelector<HTMLButtonElement>(`[data-working-pool-action="${action}"]`);
    expect(button).toBeDefined();
    return button!;
  });
  try {
    ctrl.enterInit('base:init:schale_office'); game.tick();
    expect(ctrl.editor.storyEditor.openFromExplorer({ kind: 'entry', id }, `pack:${edit.id}`)).toBe(true);
    ctrl.flushUIUpdates();
    click('[data-column-action="story-editor-entry-tab:organize"]');
    expect((await poolButton(a.recordId)).closest('details')?.textContent).toContain('作者池 A');
    expect([...root.querySelectorAll<HTMLElement>('[data-working-pool]')]
      .some(node => node.dataset.workingPool === JSON.stringify([b.recordId, 'story/pools.json', poolId]))).toBe(false);
    // The former sibling's files remain intact, but its same-ID declarations
    // are now outside the adopted author index as well as the relation UI.
    expect(ctrl.editor.authoringProjectIndex()?.resolve({recordId:b.recordId,table:'passivePools',key:poolId}).kind).toBe('missing');
    (await poolButton(a.recordId)).click();
    click('[data-pool-child="1"] [data-pool-edit="up"]', document);
    set('[data-pool-child="1"] [data-pool-field="weight"]', '-');
    click('[data-modal-action="commit-working-pool"]', document);
    expect(document.querySelector('[data-pool-error]')?.textContent).toContain('children[1].weight');
    click('[data-modal-action="retain-working-pool"]', document);
    expect(head(a.recordId).fieldInputs?.at(0)?.raw).toContain('"weight":"-"');
    expect(pool(a.recordId).children).toEqual(attached);
    (await poolButton(a.recordId)).click();
    expect(document.querySelector<HTMLInputElement>('[data-pool-child="1"] [data-pool-field="weight"]')?.value).toBe('-');
    set('[data-pool-child="1"] [data-pool-field="weight"]', '');
    click('[data-modal-action="commit-working-pool"]', document);
    expect(pool(a.recordId).children).toEqual([{ id: prototype.id, weight: 3 }, { id }]);
    expect(pool(b.recordId).children).toEqual(attached);
    expect(Object.keys(head(a.recordId).changes)).toEqual(['story/pools.json']);
    expect(game.registry.passivePools.has(poolId)).toBe(false);

    (await poolButton(a.recordId)).click();
    set('[data-pool-child="1"] [data-pool-field="id"]', poolId);
    click('[data-modal-action="commit-working-pool"]', document);
    expect(document.querySelector('[data-pool-error]')?.textContent).toContain('循环');
    click('[data-pool-child="1"] [data-pool-edit="remove"]', document);
    saveWorkingCopy.mockRejectedValueOnce(new Error('store temporarily unavailable'));
    click('[data-modal-action="commit-working-pool"]', document);
    expect(pool(a.recordId).children).toEqual([{ id: prototype.id, weight: 3 }]);
    expect((await poolButton(a.recordId)).closest('details')?.textContent).toContain('已解除关联');
    await game.workingCopies.flush(head(a.recordId));
    game.workingCopies.undo(a.recordId);
    await workingCopyModule.readWorkingProject(head(a.recordId));
    expect(pool(a.recordId).children).toEqual([{ id: prototype.id, weight: 3 }, { id }]);
    (await poolButton(a.recordId, 'condition')).click();
    set('[data-condition-field="operator"]', 'OR');
    click('[data-modal-action="apply-condition-tree"]', document);
    expect(pool(a.recordId).condition).toEqual({ type: 'OR', conditions: [] });
    expect(pool(b.recordId)).not.toHaveProperty('condition');
    await Promise.all([game.workingCopies.flush(head(a.recordId)), game.workingCopies.flush(head(b.recordId))]);
  } finally { ctrl.destroy(); game.dispose(); }
}, 30_000);
