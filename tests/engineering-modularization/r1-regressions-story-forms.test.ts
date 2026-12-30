// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary, loadDefaultDatapack } from '../../src/app/runtime-bootstrap';
import { changeWorkingDefinitions, workingDefinitionFiles } from '../../src/data-services/datapack/working-definitions';
import { UIController } from '../../src/ui/controller/controller';
import { editorLayout } from '../../src/ui/workspace/editor-workspace';
import * as workingCopyModule from '../../src/data-services/datapack/working-copy';
import { loadEditingPack, openSingleFileFixture } from './r1-regressions-fixture';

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
  const originalNeo=editorLayout.state.neo;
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
    openList('["levelUpgrades",0,"paymentOptions",0,"costs"]');
    click('[data-working-list-action="add"]', document);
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
    const neoToggle=root.querySelector<HTMLButtonElement>('[data-editor-workspace-action="neo"]')!;
    if(neoToggle.getAttribute('aria-pressed')!=='true')neoToggle.click();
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
  } finally { ctrl.destroy(); game.dispose(); editorLayout.setNeo(originalNeo); }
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
  const field = (dataset: 'storyPropertyPath' | 'storyBranchPath', path: (string | number)[]) =>
    [...root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input, textarea, select')]
      .find(item => item.dataset[dataset] === JSON.stringify(path));
  const set = (target: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | undefined, value: string) => {
    expect(target).toBeDefined();
    target!.value = value;
    target!.dispatchEvent(new Event(target instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
    ctrl.flushUIUpdates();
  };
  const pathButton = (attr: string, path: (string | number)[]) => {
    const button = [...root.querySelectorAll<HTMLButtonElement>(`button[${attr}]`)]
      .find(candidate => candidate.getAttribute(attr) === JSON.stringify(path));
    expect(button, `${attr} ${JSON.stringify(path)}`).toBeDefined();
    expect(button!.disabled).toBe(false);
    button!.click(); ctrl.flushUIUpdates();
  };
  try {
    ctrl.enterInit('base:init:schale_office'); game.tick();
    expect(ctrl.editor.storyEditor.openFromExplorer({ kind: 'story', id: story.id }, `pack:${edit.id}`)).toBe(true);
    ctrl.flushUIUpdates();
    click('[data-editor-action="add-working-click"]');
    const clickId = ctrl.editor.storyEditor.state.selectedNodeId!;
    const nodes = () => definition().nodes as { id: string; requiresFlag?: string; interaction?: Record<string, unknown> }[];
    const interaction = () => nodes().find(node => node.id === clickId)!.interaction!;
    set(field('storyPropertyPath', ['interaction', 'press', 'rand']), '-');
    expect(interaction()).toMatchObject({ press: { rand: '-' } });
    expect(root.querySelector('[data-story-issue-path$="interaction.press.base"]')).not.toBeNull();
    set(field('storyPropertyPath', ['interaction', 'press', 'base']), '2');
    set(field('storyPropertyPath', ['interaction', 'press', 'rand']), '3');
    expect(interaction()).toMatchObject({ press: { base: 2, rand: 3 } });
    set(field('storyPropertyPath', ['interaction', 'press', 'rand']), '');
    set(field('storyPropertyPath', ['interaction', 'press', 'base']), '');
    expect(interaction()).not.toHaveProperty('press');

    set(field('storyBranchPath', ['interaction']), 'choice');
    const optionsPath = ['interaction', 'options'];
    const options = () => interaction().options as { id: string; text: string; marks?: string[] }[];
    pathButton('data-story-row-path', optionsPath);
    set(field('storyPropertyPath', [...optionsPath, 1, 'text']), '第二项');
    const secondId = options()[1].id;
    const rename = `[data-story-rename-option-id][data-story-option-id="${secondId}"]`;
    click(rename);
    set(document.querySelector<HTMLInputElement>('[data-story-option-id-input]')!, options()[0].id);
    click('[data-modal-action="rename-story-option-id"]', document);
    expect(options()[1].id).toBe(secondId);
    set(document.querySelector<HTMLInputElement>('[data-story-option-id-input]')!, 'investigate');
    click('[data-modal-action="rename-story-option-id"]', document);
    expect(options()[1].id).toBe('investigate');
    pathButton('data-story-path', [...optionsPath, 1, 'showWhen']);
    pathButton('data-choice-condition', [...optionsPath, 1, 'showWhen']);
    set(document.querySelector<HTMLSelectElement>('[data-condition-field="operator"]')!, 'OR');
    click('[data-modal-action="apply-condition-tree"]', document);
    expect(options()[1]).toMatchObject({ showWhen: { type: 'OR', conditions: [] } });

    pathButton('data-choice-condition', [...optionsPath, 1, 'showWhen']);
    click('[data-condition-add="leaf"]', document);
    click('[data-condition-select="1"]', document);
    const conditionField = (name: string) => document.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-condition-field="${name}"]`) ?? undefined;
    set(conditionField('target'), 'alwaysTrue');
    set(conditionField('comparator'), '==');
    set(conditionField('value'), '-');
    click('[data-modal-action="apply-condition-tree"]', document);
    expect(document.querySelector<HTMLButtonElement>('[data-modal-action="save-incomplete-condition"]')?.hidden).toBe(false);
    click('[data-modal-action="save-incomplete-condition"]', document);
    expect(options()[1]).toMatchObject({ showWhen: { conditions: [{ target: 'alwaysTrue', value: '-' }] } });
    pathButton('data-choice-condition', [...optionsPath, 1, 'showWhen']);
    click('[data-condition-select="1"]', document);
    expect(conditionField('value')?.value).toBe('-');
    set(conditionField('value'), '1');
    click('[data-modal-action="apply-condition-tree"]', document);
    expect(options()[1]).toMatchObject({ showWhen: { conditions: [{ target: 'alwaysTrue', value: 1 }] } });

    const optionPath = [...optionsPath, 1];
    pathButton('data-story-row-path', [...optionPath, 'marks']);
    set(field('storyPropertyPath', [...optionPath, 'marks', 0]), 'investigated');
    const follower = nodes().find(node => node.id !== clickId)!;
    const linked = changeWorkingDefinitions(game.workingCopies, edit.id, latest().revision, [{ kind: 'field', field: 'nodes',
      path: file.path, table: 'stories', id: story.id, raw: JSON.stringify(nodes().map(node => node.id === follower.id
        ? { ...node, requiresFlag: 'investigated' } : node)) }]);
    await workingCopyModule.readWorkingProject(linked);
    ctrl.flushUIUpdates();
    click(`[data-story-choice-flag-unbind][data-story-node-id="${follower.id}"]`);
    expect(nodes().find(node => node.id === follower.id)).not.toHaveProperty('requiresFlag');
    expect(options()[1].marks).toEqual(['investigated']);
    const up = [...root.querySelectorAll<HTMLButtonElement>('[data-story-row-action="up"]')]
      .find(button => button.dataset.storyRowPath === JSON.stringify(optionsPath) && !button.disabled)!;
    expect(up).toBeDefined(); up.click(); ctrl.flushUIUpdates();
    expect(options()[0]).toMatchObject({ id: 'investigate', text: '第二项', showWhen: { type: 'OR' } });
    const remove = [...root.querySelectorAll<HTMLButtonElement>('[data-story-row-action="remove"]')]
      .filter(button => button.dataset.storyRowPath === JSON.stringify(optionsPath)).at(-1);
    expect(remove).toBeDefined(); remove!.click(); ctrl.flushUIUpdates();
    expect(options().map(option => option.id)).toEqual(['investigate']);

    set(field('storyBranchPath', ['interaction']), 'entryCard');
    const request = ['interaction', 'card', 'request'];
    await vi.waitFor(() => {
      ctrl.flushUIUpdates();
      expect((field('storyPropertyPath', [...request, 'entryId']) as HTMLSelectElement)?.querySelector(`option[value="${targetEntry.id}"]`)).not.toBeNull();
    });
    set(field('storyPropertyPath', [...request, 'entryId']), targetEntry.id);
    expect(interaction()).toMatchObject({ kind: 'entryCard', card: { request: { entryType: 'active', intent: 'card', owner: null, entryId: targetEntry.id } } });
    expect(interaction()).not.toHaveProperty('options');
    const continuation = ['interaction', 'card', 'continuation'];
    pathButton('data-story-path', continuation);
    set(field('storyPropertyPath', [...continuation, 'areaId']), area.id);
    expect(interaction()).toMatchObject({ card: { continuation: { areaId: area.id } } });
    await vi.waitFor(() => {
      ctrl.flushUIUpdates();
      expect(root.querySelector(`[data-editor-node="${clickId}"] [data-editor-entry-target="${targetEntry.id}"]`)?.textContent).toContain(targetEntry.openingTitle);
    });
    set(field('storyBranchPath', ['interaction']), 'areaContinue');
    set(field('storyPropertyPath', ['interaction', 'areaId']), area.id);
    expect(interaction()).toMatchObject({ kind: 'areaContinue', areaId: area.id });
    expect(interaction()).not.toHaveProperty('card');
    game.workingCopies.undo(edit.id); game.workingCopies.undo(edit.id);
    expect(interaction()).toMatchObject({ kind: 'entryCard', card: { request: { entryId: targetEntry.id } } });
    const removed = changeWorkingDefinitions(game.workingCopies, edit.id, latest().revision, [
      { kind: 'remove', path: file.path, table: 'activeStories', id: targetEntry.id },
    ]);
    await workingCopyModule.readWorkingProject(removed);
    await vi.waitFor(() => {
      ctrl.flushUIUpdates();
      const entrySelect = field('storyPropertyPath', [...request, 'entryId']) as HTMLSelectElement;
      expect(entrySelect.querySelector<HTMLOptionElement>('[data-reference-missing]')?.value).toBe(targetEntry.id);
    });
    expect(interaction()).toMatchObject({ card: { request: { entryId: targetEntry.id } } });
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
  const property = (path: string[], branch = false) => {
    const attribute = branch ? 'data-story-branch-path' : 'data-story-property-path';
    return [...root.querySelectorAll<HTMLInputElement | HTMLSelectElement>(`[${attribute}]`)]
      .find(field => field.getAttribute(attribute) === JSON.stringify(path));
  };
  try {
    ctrl.enterInit('base:init:schale_office'); game.tick();
    expect(ctrl.editor.storyEditor.openFromExplorer({ kind: 'story', id: story.id }, `pack:${edit.id}`)).toBe(true);
    ctrl.flushUIUpdates();
    click('[data-editor-start-context]');
    set(root.querySelector<HTMLSelectElement>('[data-editor-field="story-context-type"]'), 'chara');
    expect(definition().startContext).toEqual({ type: 'chara', characterId: '' });
    expect(root.querySelector('[data-story-issue-path="startContext.characterId"]')).not.toBeNull();
    const variantField = await vi.waitFor(() => {
      ctrl.flushUIUpdates();
      const field = root.querySelector<HTMLSelectElement>('[data-editor-field="story-context-character"]');
      expect([...field?.options ?? []].some(option => option.value === variant.id && !option.disabled)).toBe(true);
      return field!;
    });
    set(variantField, variant.id);
    expect(definition().startContext).toEqual({ type: 'chara', characterId: variant.id });
    expect(root.querySelector('[data-editor-start-context]')?.textContent).toContain(variant.displayName);
    root.querySelector<HTMLElement>('[data-editor-node="message"]')!.click();
    ctrl.flushUIUpdates();
    const sender = root.querySelector<HTMLSelectElement>('[data-editor-field="sender"]')!;
    const character = [...sender.options].find(option => option.value.startsWith('variant:') && !option.disabled)!;
    set(sender, character.value);
    set(property(['content', 'displayName']), '临时显示名');
    set(property(['appearance', 'style', 'font']), 'mono');
    set(property(['appearance', 'presentation', 'avatarMode']), 'hide');
    expect(node()).toMatchObject({ content: { speaker: character.value.slice('variant:'.length), displayName: '临时显示名' },
      appearance: { style: { font: 'mono' }, presentation: { avatarMode: 'hide' } } });
    click('[data-story-reset-design="appearance"]');
    expect(node()).not.toHaveProperty('appearance');
    game.workingCopies.undo(edit.id); ctrl.flushUIUpdates();
    expect(property(['appearance', 'style', 'font'])?.value).toBe('mono');

    set(property(['performance', 'pacing', 'typing']), '0');
    set(property(['performance', 'layout'], true), 'positioned');
    set(property(['performance', 'layout', 'x']), '-');
    expect(node()).toMatchObject({ performance: { layout: { x: '-' }, pacing: { typing: 0 } } });
    expect(property(['performance', 'layout', 'x'])?.value).toBe('-');
    expect(root.querySelector('[data-story-issue-path="nodes[0].performance.layout.x"]')).not.toBeNull();
    expect(await game.createWorkingStoryAuthoringPreview(latest(), { storyId: story.id })).toMatchObject({ ok:false,message:expect.stringMatching(/content\.json#\/stories\/\d+\/nodes\/0\/performance\/layout\/x \[shape\.type\]/) });
    set(property(['performance', 'layout', 'x']), '0.2');
    set(property(['performance', 'layout'], true), 'flow');
    expect(node()).toMatchObject({ performance: { pacing: { typing: 0 } } });
    expect(node()).toHaveProperty('performance.layout', { mode: 'flow' });
    game.workingCopies.undo(edit.id); ctrl.flushUIUpdates();

    click('[data-story-performance-toggle="message"]');
    const canvas = root.querySelector<HTMLElement>('[data-story-overlay-canvas]')!;
    const overlay = canvas.querySelector<HTMLElement>('[data-chat-text="message"]')!;
    canvas.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100);
    canvas.setPointerCapture = () => {};
    const pointer = (type: string, x: number, y: number, target: HTMLElement) => {
      const event = new MouseEvent(type, { bubbles: true, button: 0, clientX: x, clientY: y });
      Object.defineProperty(event, 'pointerId', { value: 1 });
      target.dispatchEvent(event);
    };
    const beforeDrag = latest().revision;
    pointer('pointerdown', 70, 50, overlay);
    pointer('pointermove', 80, 40, canvas);
    expect(latest().revision).toBe(beforeDrag);
    pointer('pointercancel', 80, 40, canvas);
    ctrl.flushUIUpdates();
    expect(latest().revision).toBe(beforeDrag);
    pointer('pointerdown', 70, 50, overlay);
    pointer('pointermove', 80, 40, canvas);
    pointer('pointerup', 80, 40, canvas);
    ctrl.flushUIUpdates();
    expect(latest().revision).toBe(beforeDrag + 1);
    const placed = node() as { performance: { layout: { x: number; y: number } } };
    expect(placed.performance.layout.x).toBeCloseTo(0.3);
    expect(placed.performance.layout.y).toBeCloseTo(0.1);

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
    click('[data-editor-action="add-working-click"]');
    const clickId = ctrl.editor.storyEditor.state.selectedNodeId;
    set(property(['appearance', 'style', 'background']), 'false');
    const clickNode = (definition().nodes as { id: string }[]).find(item => item.id === clickId);
    expect(clickNode).toMatchObject({ appearance: { style: { background: false } } });
    expect(property(['appearance', 'template'])).toBeUndefined();
    expect(property(['performance', 'pacing', 'typing'])).toBeUndefined();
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
  const select = async (path: string[], value: string) => {
    const field = await vi.waitFor(() => {
      ctrl.flushUIUpdates();
      const field = [...root.querySelectorAll<HTMLSelectElement>('select[data-story-property-path]')]
        .find(candidate => candidate.dataset.storyPropertyPath === JSON.stringify(path));
      expect([...field?.options ?? []].some(option => option.value === value && !option.disabled)).toBe(true);
      return field!;
    });
    field.value = value;
    field.dispatchEvent(new Event('change', { bubbles: true }));
    ctrl.flushUIUpdates();
  };
  try {
    ctrl.enterInit('base:init:schale_office'); game.tick();
    expect(ctrl.editor.storyEditor.openFromExplorer({ kind: 'story', id: story.id }, `pack:${edit.id}`)).toBe(true);
    ctrl.flushUIUpdates();
    click('[data-editor-action="add-working-transfer"]');
    const transferId = ctrl.editor.storyEditor.state.selectedNodeId!;
    await select(['transfer', 'storyId'], targetStory.id);
    await select(['transfer', 'mode'], 'insert');
    expect(definition().nodes).toContainEqual({ id: transferId, type: 'transfer', transfer: { storyId: targetStory.id, mode: 'insert' } });
    await vi.waitFor(() => expect(root.querySelector(`[data-editor-node="${transferId}"] [data-editor-target-source]`)?.textContent)
      .toContain(targetStory.name));
    click(`[data-editor-node="${transferId}"] [data-editor-target-source]`);
    expect(ctrl.editor.storyEditor.state.target?.id).toBe(targetStory.id);
    expect(ctrl.editor.storyEditor.openFromExplorer({ kind: 'story', id: story.id }, `pack:${edit.id}`)).toBe(true);
    ctrl.flushUIUpdates();

    click('[data-editor-action="add-working-moveToArea"]');
    const moveId = ctrl.editor.storyEditor.state.selectedNodeId!;
    await select(['areaId'], targetArea.id);
    expect(root.querySelector(`[data-editor-node="${moveId}"]`)?.textContent).toContain(targetArea.name);
    click('[data-column-action="story-editor-node-type:moveToCharaspace"]');
    await select(['characterId'], targetVariant.id);
    expect(definition().nodes).toContainEqual({ id: moveId, type: 'moveToCharaspace', characterId: targetVariant.id });
    expect(root.querySelector(`[data-editor-node="${moveId}"]`)?.textContent).toContain(targetVariant.displayName);
    game.workingCopies.undo(edit.id);
    game.workingCopies.undo(edit.id);
    expect(definition().nodes).toContainEqual({ id: moveId, type: 'moveToArea', areaId: targetArea.id });
    ctrl.flushUIUpdates();
    click('[data-editor-action="add-working-moveToCharaspace"]');
    const charaId = ctrl.editor.storyEditor.state.selectedNodeId!;
    await select(['characterId'], targetVariant.id);
    expect(definition().nodes).toContainEqual({ id: charaId, type: 'moveToCharaspace', characterId: targetVariant.id });

    const removed = changeWorkingDefinitions(game.workingCopies, edit.id, latest().revision, [
      { kind: 'remove', path: content.path, table: 'stories', id: targetStory.id },
    ]);
    await workingCopyModule.readWorkingProject(removed);
    await vi.waitFor(() => expect(ctrl.editor.authoringProjectIndex()?.referenceDiagnostics()).toContainEqual(expect.objectContaining({
      recordId: edit.id, reference: expect.objectContaining({ value: targetStory.id,
        source: expect.objectContaining({ source: expect.objectContaining({ path: content.path, documentPointer: expect.stringMatching(/\/transfer\/storyId$/) }) }) }),
    })));
    await vi.waitFor(() => {
      ctrl.flushUIUpdates();
      expect(root.querySelector<HTMLButtonElement>(`[data-editor-node="${transferId}"] [data-editor-story-target]`)?.disabled).toBe(true);
    });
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
  const click = (selector: string, scope: ParentNode = root) => {
    const button = scope.querySelector<HTMLButtonElement>(selector);
    expect(button, selector).not.toBeNull(); button!.click();
  };
  const property = (path: string, value: string) => {
    const field = [...root.querySelectorAll<HTMLInputElement>('[data-story-property-path]')]
      .find(item => item.dataset.storyPropertyPath === path);
    expect(field, path).not.toBeUndefined(); field!.value = value; field!.dispatchEvent(new Event('input', { bubbles: true }));
  };
  try {
    ctrl.enterInit('base:init:schale_office'); game.tick();
    const spot = [...game.registry.spots.values()][0]!;
    expect(ctrl.editor.openWorldResource({ kind: 'spot', id: spot.id }, true)).toBe(true);
    const story = [...game.registry.stories.values()].find(row => row.nodes.some(node => node.type === 'talklet'))!;
    expect(ctrl.editor.storyEditor.openFromExplorer({ kind: 'story', id: story.id }, `pack:${edit.id}`)).toBe(true);
    ctrl.flushUIUpdates();
    await vi.waitFor(() => expect(ctrl.editor.storyEditor.state.sourceWarning).not.toBe('正在读取当前工作文件。'));
    click('[data-editor-action="info"]'); ctrl.flushUIUpdates();
    click('[data-editor-action="add-working-operation"]');
    ctrl.flushUIUpdates();
    const operationId = ctrl.editor.storyEditor.state.selectedNodeId!;
    await workingCopyModule.readWorkingProject(game.workingCopies.get(edit.id)!);
    ctrl.flushUIUpdates();
    let row = workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories']).flatMap(file => file.rows).find(item => item.id === story.id)!;
    let workingStory = row.value as unknown as typeof story;
    const operation = workingStory.nodes.find(node => node.id === operationId)!;
    expect(operation).toMatchObject({ type: 'operation' });
    expect(root.querySelector(`[data-story-node-properties="${operationId}"]`)).not.toBeNull();
    await vi.waitFor(() => expect(root.querySelector(`[data-story-node-properties="${operationId}"]`)).not.toBeNull());
    expect(game.registry.stories.get(story.id)?.nodes.some(node => node.id === operation.id)).toBe(false);

    let actionKind = [...root.querySelectorAll<HTMLSelectElement>('[data-story-branch-path]')]
      .find(field => field.dataset.storyBranchPath === '["action"]')!;
    actionKind.value = 'localFlag'; actionKind.dispatchEvent(new Event('change', { bubbles: true })); ctrl.flushUIUpdates();
    const localFlagOperation = root.querySelector<HTMLSelectElement>('[data-editor-field="local-flag-op"]');
    expect(localFlagOperation).not.toBeNull(); localFlagOperation!.value = 'set';
    localFlagOperation!.dispatchEvent(new Event('change', { bubbles: true })); ctrl.flushUIUpdates();
    const localFlagType = root.querySelector<HTMLSelectElement>('[data-editor-field="local-flag-type"]');
    expect(localFlagType).not.toBeNull(); localFlagType!.value = 'number';
    localFlagType!.dispatchEvent(new Event('change', { bubbles: true })); ctrl.flushUIUpdates();
    const localFlagName = root.querySelector<HTMLInputElement>('[data-editor-field="local-flag-name"]');
    expect(localFlagName).not.toBeNull(); localFlagName!.value = 'operation_flag';
    localFlagName!.dispatchEvent(new Event('change', { bubbles: true })); ctrl.flushUIUpdates();
    const localFlagValue = root.querySelector<HTMLInputElement>('[data-editor-field="local-flag-value"]');
    expect(localFlagValue).not.toBeNull(); localFlagValue!.value = '2.5'; localFlagValue!.dispatchEvent(new Event('input', { bubbles: true })); ctrl.flushUIUpdates();
    row = workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories']).flatMap(file => file.rows).find(item => item.id === story.id)!;
    workingStory = row.value as unknown as typeof story;
    expect(workingStory.nodes.find(node => node.id === operation.id)).toMatchObject({
      action: { kind: 'localFlag', op: 'set', name: 'operation_flag', value: 2.5 },
    });
    actionKind = [...root.querySelectorAll<HTMLSelectElement>('[data-story-branch-path]')]
      .find(field => field.dataset.storyBranchPath === '["action"]')!;
    actionKind.value = 'state'; actionKind.dispatchEvent(new Event('change', { bubbles: true })); ctrl.flushUIUpdates();

    const currentActionKind = [...root.querySelectorAll<HTMLSelectElement>('[data-story-branch-path]')]
      .find(field => field.dataset.storyBranchPath === '["action"]')!;
    expect(currentActionKind).not.toBeUndefined();
    const addEffects = [...root.querySelectorAll<HTMLButtonElement>('[data-story-row-action="add"]')]
      .find(button => button.dataset.storyRowPath === '["action","effects"]')!;
    expect(addEffects.disabled, JSON.stringify({ working: Boolean(game.workingCopies.get(edit.id)), storageBlocked: ctrl.editor.storyEditor.state.storageBlocked,
      selected: ctrl.editor.storyEditor.state.selectedNodeId, path: addEffects.dataset.storyRowPath })).toBe(false);
    addEffects.click(); ctrl.flushUIUpdates();
    row = workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories']).flatMap(file => file.rows).find(item => item.id === story.id)!;
    workingStory = row.value as unknown as typeof story;
    const insertedOperation = workingStory.nodes.find(node => node.id === operation.id);
    expect(insertedOperation?.type).toBe('operation');
    if (insertedOperation?.type !== 'operation') throw new Error('工作文件中的 Operation 未创建。');
    expect(insertedOperation.action.kind).toBe('state');
    if (insertedOperation.action.kind !== 'state') throw new Error('Operation 行为类型不是 state。');
    expect(insertedOperation.action.effects).toHaveLength(1);
    const effectKind = [...root.querySelectorAll<HTMLSelectElement>('[data-story-branch-path]')]
      .find(field => field.dataset.storyBranchPath === '["action","effects",0]')!;
    effectKind.value = 'addResource'; effectKind.dispatchEvent(new Event('change', { bubbles: true })); ctrl.flushUIUpdates();
    property('["action","effects",0,"resourceId"]', 'base:resource:credit');
    property('["action","effects",0,"amount"]', '3');
    const addSecond = [...root.querySelectorAll<HTMLButtonElement>('[data-story-row-action="add"]')]
      .find(button => button.dataset.storyRowPath === '["action","effects"]')!;
    addSecond.click(); ctrl.flushUIUpdates();
    const secondKind = [...root.querySelectorAll<HTMLSelectElement>('[data-story-branch-path]')]
      .find(field => field.dataset.storyBranchPath === '["action","effects",1]')!;
    secondKind.value = 'setFlag'; secondKind.dispatchEvent(new Event('change', { bubbles: true })); ctrl.flushUIUpdates();
    property('["action","effects",1,"flagId"]', 'operation_done');
    const flagType = [...root.querySelectorAll<HTMLSelectElement>('[data-story-literal-kind-path]')]
      .find(field => field.dataset.storyLiteralKindPath === '["action","effects",1,"value"]')!;
    flagType.value = 'string'; flagType.dispatchEvent(new Event('change', { bubbles: true })); ctrl.flushUIUpdates();
    property('["action","effects",1,"value"]', 'done'); ctrl.flushUIUpdates();

    row = workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories']).flatMap(file => file.rows).find(item => item.id === story.id)!;
    workingStory = row.value as unknown as typeof story;
    expect(workingStory.nodes.find(node => node.id === operation.id)).toMatchObject({ action: { kind: 'state', effects: [
      { op: 'addResource', resourceId: 'base:resource:credit', amount: 3 }, { op: 'setFlag', flagId: 'operation_done', value: 'done' },
    ] } });
    const rows = [...root.querySelectorAll<HTMLButtonElement>('[data-story-row-action="up"]')]
      .filter(button => button.dataset.storyRowPath === '["action","effects"]');
    expect(rows).toHaveLength(2);
    rows[1]!.click(); ctrl.flushUIUpdates();
    let effects = (workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories']).flatMap(file => file.rows)
      .find(item => item.id === story.id)!.value.nodes as { id: string; action?: { effects?: { op: string }[] } }[])
      .find(node => node.id === operation.id)!.action!.effects!;
    expect(effects.map(effect => effect.op)).toEqual(['setFlag', 'addResource']);
    const removeSecond = [...root.querySelectorAll<HTMLButtonElement>('[data-story-row-action="remove"]')]
      .filter(button => button.dataset.storyRowPath === '["action","effects"]').at(-1)!;
    removeSecond.click(); ctrl.flushUIUpdates();
    expect((workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories']).flatMap(file => file.rows)
      .find(item => item.id === story.id)!.value.nodes as { id: string; action?: { effects?: { op: string }[] } }[])
      .find(node => node.id === operation.id)!.action!.effects!.map(effect => effect.op)).toEqual(['setFlag']);
    expect(game.workingCopies.undo(edit.id)).toBeDefined(); ctrl.flushUIUpdates();
    effects = (workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories']).flatMap(file => file.rows)
      .find(item => item.id === story.id)!.value.nodes as { id: string; action?: { effects?: { op: string }[] } }[])
      .find(node => node.id === operation.id)!.action!.effects!;
    expect(effects.map(effect => effect.op)).toEqual(['setFlag', 'addResource']);
    await game.workingCopies.flush(game.workingCopies.get(edit.id)!);
    const running = game.registry.stories.get(story.id)!;
    expect(running.nodes.some(node => node.id === operation.id)).toBe(false);
    expect(await game.applyWorkspaceConfiguration(plan)).toMatchObject({ ok: true });
    expect(game.registry.stories.get(story.id)?.nodes.find(node => node.id === operation.id)).toMatchObject({
      type: 'operation', action: { kind: 'state', effects: [{ op: 'setFlag' }, { op: 'addResource' }] },
    });
  } finally { ctrl.destroy(); game.dispose(); }
}, 20_000);
