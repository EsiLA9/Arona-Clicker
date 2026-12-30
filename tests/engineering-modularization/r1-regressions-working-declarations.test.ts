// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary, loadDefaultDatapack } from '../../src/app/runtime-bootstrap';
import { ordinaryClickButtonTextIssues, projectStoryDefinition } from '../../src/data-services/authoring/story-definition-projection';
import { storedPackContentDigest } from '../../src/data-services/datapack/pack-manager';
import { PackWorkingCopies, workingFileText, type PackWorkingCopy } from '../../src/data-services/datapack/working-copy';
import { changeWorkingDefinitions, workingDefinitionFiles } from '../../src/data-services/datapack/working-definitions';
import { UIController } from '../../src/ui/controller/controller';
import { FolderPackSource } from '../../src/data-services/datapack/source';
import { readProject, type ProjectRead } from '../../src/data-services/datapack/project-source';
import * as workingCopyModule from '../../src/data-services/datapack/working-copy';
import { openPackWorkingDefinitions } from '../../src/ui/workspace/pack-working-definitions';
import { openPackWorkingFiles } from '../../src/ui/workspace/pack-working-files';
import type { StoryDirectoryBrowseState } from '../../src/ui/story-editor/directory-instance';
import { declareFixtureFiles, loadEditingPack, openSingleFileFixture } from './r1-regressions-fixture';

it('reads physical definitions from a damaged multi-file working revision and reports exact addresses', async () => {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const store = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  await library.restore(store);
  await game.workingCopies.restore(store);
  loadDefaultDatapack(game);
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'dev').pack;
  const configured = game.applyPackConfiguration({ enabledIds: library.configuration().enabledIds.map(id => id === base.id ? edit.id : id),
    order: library.configuration().order });
  expect(configured.ok).toBe(true);
  await configured.persistence;
  const spot = [...game.registry.spots.values()][0];
  const reorderedSpot = { ...spot, id: 'base:spot:layout_sample', name: '布局顺序样本' };
  const copy: PackWorkingCopy = { originalId: base.id, recordId: edit.id, source: 'generated', changes: {}, revision: 0,
    baseline: [
      { path: 'world/spots.json', content: JSON.stringify({ name: 'Demo', version: '1.0.0', spots: [spot] }) },
      { path: 'world/other.json', content: JSON.stringify({ spots: [reorderedSpot] }) },
      { path: '.datapack-layout', content: JSON.stringify({ standalone: true, order: { spots: [
    { path: 'world/other.json', index: 0, key: reorderedSpot.id },
    { path: 'world/spots.json', index: 0, key: spot.id },
      ] } }) },
    ] };
  await game.workingCopies.restore({ loadWorkingCopies: async () => [copy], saveWorkingCopy: async () => {} });
  const broken = game.workingCopies.edit(edit.id, 'world/other.json', '{');
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game, root, undefined, configuration);
  const revision = broken.revision;
  const runningName = game.registry.spots.get(spot.id)!.name;
  try {
    openPackWorkingDefinitions(ctrl.editor.createAuthorFileActions(), game, edit.id, 'spots');
    await vi.waitFor(() => expect(document.querySelector('[data-working-definition-list] option[value="0"]')).not.toBeNull());
    const option = document.querySelector<HTMLOptionElement>('[data-working-definition-list] option[value="0"]')!;
    expect(option.dataset).toMatchObject({ recordId: edit.id, revision: String(revision), path: 'world/spots.json',
      table: 'spots', id: spot.id, pointer: '/spots/0' });
    expect(document.querySelector('[data-working-definition-diagnostics]')!.textContent).toContain('world/other.json');
    const select = document.querySelector<HTMLSelectElement>('[data-working-definition-list]')!;
    select.value = '0';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(() => expect(document.querySelector('[data-working-field="name"]')).not.toBeNull());
    expect(document.querySelector('[data-working-definition-address]')!.textContent)
      .toContain(`${edit.id} · r${revision} · world/spots.json · spots · ${spot.id} · /spots/0`);
    expect(game.workingCopies.get(edit.id)!.revision).toBe(revision);
    expect(game.registry.spots.get(spot.id)!.name).toBe(runningName);

    const nameField = document.querySelector<HTMLTextAreaElement>('[data-working-field="name"]')!;
    nameField.value = '地址写回验收';
    nameField.dispatchEvent(new Event('input', { bubbles: true }));
    await vi.waitFor(() => expect(game.workingCopies.get(edit.id)!.revision).toBe(revision + 1));
    const written = game.workingCopies.get(edit.id)!;
    expect(JSON.parse(workingFileText(written, written.baseline.find(file => file.path === 'world/spots.json')!)).spots[0].name)
      .toBe('地址写回验收');
    expect(workingFileText(written, written.baseline.find(file => file.path === 'world/other.json')!)).toBe('{');
    await vi.waitFor(() => expect(game.workingCopies.savedRevision(edit.id)).toBe(written.revision));
    expect(game.registry.spots.get(spot.id)!.name).toBe(runningName);

    const readCurrent = workingCopyModule.readWorkingProject;
    const pending: { copy: PackWorkingCopy; resolve: (project: ProjectRead) => void }[] = [];
    vi.spyOn(workingCopyModule, 'readWorkingProject').mockImplementation(copy => new Promise(resolve => pending.push({ copy, resolve })));
    document.querySelector<HTMLButtonElement>('[data-modal-action="reload"]')!.click();
    await vi.waitFor(() => expect(pending).toHaveLength(1));
    const repaired = game.workingCopies.edit(edit.id, 'world/other.json', JSON.stringify({ spots: [reorderedSpot] }));
    document.querySelector<HTMLButtonElement>('[data-modal-action="reload"]')!.click();
    await vi.waitFor(() => expect(pending).toHaveLength(2));
    pending[1].resolve(await readCurrent(repaired));
    await vi.waitFor(() => expect(document.querySelector<HTMLOptionElement>('[data-working-definition-list] option[value="0"]')?.dataset)
      .toMatchObject({ revision: String(repaired.revision), path: 'world/other.json' }));
    await vi.waitFor(() => expect(document.querySelector<HTMLTextAreaElement>('[data-working-field="name"]')?.value)
      .toBe('地址写回验收'));
    pending[0].resolve(await readCurrent(broken));
    await vi.waitFor(() => expect(document.querySelector('[data-working-definition-status]')!.textContent).not.toContain('world/other.json'));
    expect(document.querySelector('[data-working-definition-address]')!.textContent).toContain(`r${repaired.revision}`);

    game.workingCopies.edit(edit.id, 'world/other.json', JSON.stringify({ spots: [reorderedSpot] }));
    document.querySelector<HTMLButtonElement>('[data-modal-action="reload"]')!.click();
    await vi.waitFor(() => expect(pending).toHaveLength(3));
    pending[2].resolve(await readCurrent(game.workingCopies.get(edit.id)!));
    await vi.waitFor(() => {
      expect(document.querySelector('[data-working-definition-status]')!.textContent).not.toContain('world/other.json');
      expect(document.querySelectorAll('[data-working-definition-list] option')).toHaveLength(3);
    });
    expect(document.querySelector<HTMLOptionElement>('[data-working-definition-list] option[value="0"]')!.dataset.path).toBe('world/other.json');
    expect(document.querySelector<HTMLOptionElement>('[data-working-definition-list] option[value="1"]')!.dataset.path).toBe('world/spots.json');
    game.workingCopies.edit(edit.id, 'world/other.json', JSON.stringify({ spots: [{ ...spot, name: '重复声明' }] }));
    document.querySelector<HTMLButtonElement>('[data-modal-action="reload"]')!.click();
    await vi.waitFor(() => expect(pending).toHaveLength(4));
    pending[3].resolve(await readCurrent(game.workingCopies.get(edit.id)!));
    await vi.waitFor(() => expect(document.querySelectorAll('[data-working-definition-list] option')).toHaveLength(3));
    const definitions = document.querySelector<HTMLSelectElement>('[data-working-definition-list]')!;
    definitions.value = [...definitions.options].find(option => option.dataset.path === 'world/spots.json')!.value;
    definitions.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(() => expect(document.querySelector('[data-working-definition-fields] [role="alert"]')).not.toBeNull());
    expect(document.querySelector('[data-working-definition-fields] [role="alert"]')!.textContent)
      .toContain('world/spots.json#/spots/0');
    expect(document.querySelector('[data-working-field="name"]')).toBeNull();
    expect(copy.revision).toBe(0);
    document.querySelector<HTMLButtonElement>('[data-modal-action="open-file"]')!.click();
    await vi.waitFor(() => expect(document.querySelector('[data-working-file]')).not.toBeNull());
    expect([...document.querySelectorAll<HTMLSelectElement>('[data-working-file]')].at(-1)?.value).toBe('world/spots.json');
  } finally { ctrl.destroy(); game.dispose(); }
}, 20_000);

it('resolves same-field JSON and form-input conflicts with explicit choices', async () => {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const store = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  await library.restore(store);
  await game.workingCopies.restore(store);
  loadDefaultDatapack(game);
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'conflict').pack;
  const configured = game.applyPackConfiguration({ enabledIds: library.configuration().enabledIds.map(id => id === base.id ? edit.id : id),
    order: library.configuration().order });
  expect(configured.ok).toBe(true);
  await configured.persistence;
  const copy = await game.openPackWorkingCopy(edit.id);
  const spotId = 'base:spot:abydos_student_recruitment';
  const spotFile = workingDefinitionFiles(copy, ['spots']).find(file => file.rows.some(row => row.id === spotId))!;
  const spot = spotFile.rows.find(row => row.id === spotId)!;
  expect(spot.value.maxLevel).toBe(1);
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game, root, undefined, configuration);
  const selectSpot = async () => {
    await vi.waitFor(() => expect(document.querySelector('[data-working-definition-list] option[data-id]')).not.toBeNull());
    const list = document.querySelector<HTMLSelectElement>('[data-working-definition-list]')!;
    const option = [...list.options].find(item => item.dataset.id === spot.id && item.dataset.path === spotFile.path)!;
    list.value = option.value;
    list.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(() => expect(document.querySelector('[data-working-field="maxLevel"]')).not.toBeNull());
  };
  try {
    openPackWorkingDefinitions(ctrl.editor.createAuthorFileActions(), game, edit.id, 'spots', spot.id);
    await selectSpot();
    const invalid = document.querySelector<HTMLTextAreaElement>('[data-working-field="maxLevel"]')!;
    invalid.value = '-';
    invalid.dispatchEvent(new Event('input', { bubbles: true }));
    const fileValue = (value: number) => {
      const current = game.workingCopies.get(edit.id)!;
      const documentValue = JSON.parse(workingFileText(current, current.baseline.find(file => file.path === spotFile.path)!));
      documentValue.spots.find((row: { id: string }) => row.id === spot.id).maxLevel = value;
      game.workingCopies.edit(edit.id, spotFile.path, JSON.stringify(documentValue));
    };
    fileValue(12);
    document.querySelector<HTMLButtonElement>('[data-modal-action="reload"]')!.click();
    await vi.waitFor(() => expect(document.querySelector<HTMLOptionElement>('[data-working-definition-list] option[data-id]')?.dataset.revision)
      .toBe(String(game.workingCopies.get(edit.id)!.revision)));
    await selectSpot();
    await vi.waitFor(() => expect(document.querySelector('[data-working-input-resolution="retry-input"]')).not.toBeNull());
    expect((document.querySelector('[data-working-field="maxLevel"]') as HTMLTextAreaElement).value).toBe('-');
    document.querySelector<HTMLButtonElement>('[data-working-input-resolution="retry-input"]')!.click();
    await vi.waitFor(() => expect(game.workingCopies.get(edit.id)?.fieldInputs?.[0])
      .toMatchObject({ raw: '-', original: '12', baseRevision: game.workingCopies.get(edit.id)!.revision - 1 }));
    const retried = document.querySelector<HTMLTextAreaElement>('[data-working-field="maxLevel"]')!;
    retried.value = '14';
    retried.dispatchEvent(new Event('input', { bubbles: true }));
    expect(JSON.parse(workingFileText(game.workingCopies.get(edit.id)!,
      game.workingCopies.get(edit.id)!.baseline.find(file => file.path === spotFile.path)!)).spots.find((row: { id: string }) => row.id === spot.id).maxLevel)
      .toBe(14);
    expect(game.workingCopies.get(edit.id)?.fieldInputs).toEqual([]);

    const latestField = document.querySelector<HTMLTextAreaElement>('[data-working-field="maxLevel"]')!;
    latestField.value = '-';
    latestField.dispatchEvent(new Event('input', { bubbles: true }));
    fileValue(20);
    document.querySelector<HTMLButtonElement>('[data-modal-action="reload"]')!.click();
    await vi.waitFor(() => expect(document.querySelector<HTMLOptionElement>('[data-working-definition-list] option[data-id]')?.dataset.revision)
      .toBe(String(game.workingCopies.get(edit.id)!.revision)));
    await selectSpot();
    await vi.waitFor(() => expect(document.querySelector('[data-working-input-resolution="use-file"]')).not.toBeNull());
    document.querySelector<HTMLButtonElement>('[data-working-input-resolution="use-file"]')!.click();
    await vi.waitFor(() => expect(game.workingCopies.get(edit.id)?.fieldInputs).toEqual([]));
    expect(JSON.parse(workingFileText(game.workingCopies.get(edit.id)!,
      game.workingCopies.get(edit.id)!.baseline.find(file => file.path === spotFile.path)!)).spots.find((row: { id: string }) => row.id === spot.id).maxLevel)
      .toBe(20);
    expect(game.registry.spots.get(spot.id)?.maxLevel).not.toBe(20);
    await vi.waitFor(() => expect(game.workingCopies.savedRevision(edit.id)).toBe(game.workingCopies.get(edit.id)!.revision));
  } finally { ctrl.destroy(); game.dispose(); }
}, 20_000);

it('rejects a definition edit when its physical pointer no longer identifies the same ID', async () => {
  const original: PackWorkingCopy = { originalId: 'base', recordId: 'editing', source: 'generated', changes: {}, revision: 0,
    baseline: [{ path: 'spots.json', content: JSON.stringify({ spots: [{ id: 'spot:a', name: 'A' }] }) }] };
  const copies = new PackWorkingCopies();
  await copies.restore({ loadWorkingCopies: async () => [original], saveWorkingCopy: async () => {} });
  const shiftedText = JSON.stringify({ spots: [{ id: 'spot:new', name: 'New' }, { id: 'spot:a', name: 'A' }] });
  const shifted = copies.edit('editing', 'spots.json', shiftedText);

  expect(() => changeWorkingDefinitions(copies, 'editing', shifted.revision, [{ path: 'spots.json', table: 'spots',
    id: 'spot:a', pointer: '/spots/0', kind: 'field', field: 'name', raw: 'Stale', asText: true }]))
    .toThrow('无法在 spots.json 唯一定位 spot:a');
  expect(copies.get('editing')).toBe(shifted);
  expect(workingFileText(shifted, shifted.baseline[0])).toBe(shiftedText);
});

it('debounces ordinary edits, serializes revisions, and keeps failed autosaves retryable', async () => {
  const original: PackWorkingCopy = { originalId: 'base', recordId: 'editing', source: 'generated', changes: {}, revision: 0,
    baseline: [{ path: 'content.json', content: '{}' }] };
  const saved: PackWorkingCopy[] = [];
  let releaseFirst!: () => void;
  let firstStarted!: () => void;
  let failNext = false;
  const started = new Promise<void>(resolve => { firstStarted = resolve; });
  const copies = new PackWorkingCopies();
  await copies.restore({ loadWorkingCopies: async () => [original], saveWorkingCopy: async copy => {
    if (copy.revision === 1) await new Promise<void>(resolve => { releaseFirst = resolve; firstStarted(); });
    else if (failNext) { failNext = false; throw new Error('store unavailable'); }
    saved.push(copy);
  } });
  let saveFailure: unknown;
  const unsubscribe = copies.subscribePersistence('editing', (_copy, error) => { if (error) saveFailure = error; });
  try {
    copies.edit('editing', 'content.json', '{"value":"R1"}');
    await started;
    const r2 = copies.edit('editing', 'content.json', '{"value":"R2"}');
    releaseFirst();
    await vi.waitFor(() => expect(copies.savedRevision('editing')).toBe(r2.revision));
    expect(saved.map(copy => copy.revision)).toEqual([1, 2]);

    failNext = true;
    const r3 = copies.edit('editing', 'content.json', '{"value":"R3"}');
    await vi.waitFor(() => expect(saveFailure).toBeInstanceOf(Error));
    expect(copies.savedRevision('editing')).toBe(r2.revision);
    expect(workingFileText(copies.get('editing')!, copies.get('editing')!.baseline[0])).toBe('{"value":"R3"}');
    await copies.flush(r3);
    expect(copies.savedRevision('editing')).toBe(r3.revision);
  } finally { unsubscribe(); }
});

it('auto-saves edits from the working-file text editor without waiting for blur', async () => {
  const saved = new Map<string, PackWorkingCopy>();
  const store = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async (copy: PackWorkingCopy) => { saved.set(copy.recordId, structuredClone(copy)); } };
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  await library.restore(store);
  await game.workingCopies.restore(store);
  loadDefaultDatapack(game);
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'dev').pack;
  const configured = game.applyPackConfiguration({ enabledIds: library.configuration().enabledIds.map(id => id === base.id ? edit.id : id),
    order: library.configuration().order });
  expect(configured.ok).toBe(true);
  await configured.persistence;
  const copy = await openSingleFileFixture(game, edit.id, base);
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game, root, undefined, configuration);
  try {
    openPackWorkingFiles(ctrl.editor.createAuthorFileActions(), game, edit.id);
    const text = document.querySelector<HTMLTextAreaElement>('[data-working-text]')!;
    const documentValue = JSON.parse(text.value);
    documentValue.spots[0].name = 'JSON 自动保存验收';
    text.value = JSON.stringify(documentValue);
    text.focus();
    text.dispatchEvent(new Event('input', { bubbles: true }));
    await vi.waitFor(() => expect(game.workingCopies.savedRevision(edit.id)).toBe(1));
    expect(document.activeElement).toBe(text);
    expect(JSON.parse(workingFileText(game.workingCopies.get(edit.id)!,
      game.workingCopies.get(edit.id)!.baseline.find(file => file.path === 'content.json')!)).spots[0].name)
      .toBe('JSON 自动保存验收');
    expect(saved.get(edit.id)?.revision).toBe(1);
    const externalText = JSON.stringify({ ...documentValue, version: '1.0.1' });
    game.workingCopies.edit(edit.id, 'content.json', externalText);
    await vi.waitFor(() => expect(text.value).toBe(externalText));
    await vi.waitFor(() => expect(game.workingCopies.savedRevision(edit.id)).toBe(2));
  } finally { ctrl.destroy(); game.dispose(); }
}, 20_000);

it('keeps physical declaration pointers when layout order changes display ordinals', async () => {
  const json = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
  const project = await readProject(new FolderPackSource([
    { path: '.datapack-layout', read: async () => json({ standalone: true, order: { spots: [
      { path: 'b.json', index: 0, key: 'spot:b' }, { path: 'a.json', index: 0, key: 'spot:a' },
    ] } }) },
    { path: 'a.json', read: async () => json({ name: 'Demo', version: '1.0.0', spots: [{ id: 'spot:a', name: 'A' }] }) },
    { path: 'b.json', read: async () => json({ spots: [{ id: 'spot:b', name: 'B' }] }) },
  ]));

  expect(project.status).toBe('complete');
  expect(project.definitions.map(row => ({ path: row.source.path, pointer: row.source.documentPointer, ordinal: row.ordinal })))
    .toEqual([
      { path: 'a.json', pointer: '/spots/0', ordinal: 1 },
      { path: 'b.json', pointer: '/spots/0', ordinal: 0 },
    ]);
});

it('opens exact adopted author records, rejects unloaded sources and leaves the running Registry unchanged', async () => {
  const persisted = new Map<string, PackWorkingCopy>();
  const store = { load: async () => null, save: async () => {}, clear: async () => {}, loadWorkingCopies: async () => [],
    saveWorkingCopy: async (copy: PackWorkingCopy) => { persisted.set(copy.recordId, structuredClone(copy)); } };
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  await library.restore(store);
  await game.workingCopies.restore(store);
  loadDefaultDatapack(game);
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'dev').pack;
  const gameplay = library.listPacks().find(pack => pack.manifest.modName === 'gameplay-b')!;
  const secondEdit = library.createEditingPack(gameplay.id, undefined, 'dev').pack;
  const unopened = library.createEditingPack(base.id, undefined, 'unopened').pack;
  const chosen=library.configuration();
  const loaded=game.applyPackConfiguration({...chosen,enabledIds:[...chosen.enabledIds.filter(id=>id!==base.id&&id!==gameplay.id),edit.id,secondEdit.id]});
  expect(loaded.ok,loaded.message).toBe(true);
  const copy = await openSingleFileFixture(game, edit.id, base);
  const spotFile = workingDefinitionFiles(copy, ['spots']).find(file => file.rows.length)!;
  const fileOnlySpot = { ...spotFile.rows[0].value, id: 'base:spot:author_file_only', name: '只在作者文件中的 Spot' };
  changeWorkingDefinitions(game.workingCopies, edit.id, copy.revision, [
    { kind: 'add', path: spotFile.path, table: 'spots', id: fileOnlySpot.id, value: fileOnlySpot },
  ]);
  const unsplitCopy = game.workingCopies.get(edit.id)!;
  const sourceFile = unsplitCopy.baseline.find(file => file.path === 'content.json')!;
  const contentDocument = JSON.parse(workingFileText(unsplitCopy, sourceFile));
  const storyDocument = { stories: contentDocument.stories ?? [] };
  const entryDocument = { activeStories: contentDocument.activeStories ?? [], passiveStories: contentDocument.passiveStories ?? [] };
  const directoryDocument = { storyDirectories: contentDocument.storyDirectories ?? [] };
  delete contentDocument.stories;
  delete contentDocument.activeStories;
  delete contentDocument.passiveStories;
  delete contentDocument.storyDirectories;
  const splitCopy: PackWorkingCopy = { ...unsplitCopy, changes: {}, baseline: [
    ...unsplitCopy.baseline.filter(file => file.path !== 'content.json'),
    { path: 'content.json', content: JSON.stringify(contentDocument) },
    { path: 'story/stories.json', content: JSON.stringify(storyDocument) },
    { path: 'story/entries.json', content: JSON.stringify(entryDocument) },
    { path: 'story/directories.json', content: JSON.stringify(directoryDocument) },
  ] };
  declareFixtureFiles(splitCopy);
  await game.workingCopies.restore({ loadWorkingCopies: async () => [splitCopy], saveWorkingCopy: async () => {} });
  const authorCopy = game.workingCopies.get(edit.id)!;
  const storyFile = workingDefinitionFiles(authorCopy, ['stories']).find(file => Array.isArray(file.document.stories))!;
  const storySeed = [...game.registry.stories.values()][0];
  const fileOnlyStory = { ...storySeed, id: 'base:story:author_file_only', name: '只在作者文件中的 Story' };
  const entryFile = workingDefinitionFiles(authorCopy, ['activeStories']).find(file => Array.isArray(file.document.activeStories))!;
  const entrySeed = [...game.registry.activeStories.values()][0];
  const fileOnlyEntry = { ...entrySeed, id: 'base:activestory:author_file_only', storyId: fileOnlyStory.id };
  const fileOnlyDirectory = { id: 'base:story-directory:author_file_only', initId: 'base:init:schale_office', title: '只在作者文件中的目录' };
  changeWorkingDefinitions(game.workingCopies, edit.id, authorCopy.revision, [
    { kind: 'add', path: storyFile.path, table: 'stories', id: fileOnlyStory.id, value: fileOnlyStory },
    { kind: 'add', path: entryFile.path, table: 'activeStories', id: fileOnlyEntry.id, value: fileOnlyEntry },
    { kind: 'add', path: storyFile.path, table: 'storyDirectories', id: fileOnlyDirectory.id, value: fileOnlyDirectory },
  ]);
  const authorProject = await workingCopyModule.readWorkingProject(game.workingCopies.get(edit.id)!);
  expect(authorProject.status).toBe('complete');
  if (authorProject.status !== 'complete') throw new Error('Authoring fixture must parse completely.');
  expect(authorProject.datapack.stories?.some(row => row.id === fileOnlyStory.id)).toBe(true);
  const secondCopy = await game.openPackWorkingCopy(secondEdit.id);
  const secondSpotFile = workingDefinitionFiles(secondCopy, ['spots']).find(file => file.rows.length)!;
  const secondFileSpot = { ...fileOnlySpot, name: '另一个包中的同 ID Spot' };
  changeWorkingDefinitions(game.workingCopies, secondEdit.id, secondCopy.revision, [
    { kind: 'add', path: secondSpotFile.path, table: 'spots', id: secondFileSpot.id, value: secondFileSpot },
  ]);
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game, root, undefined, configuration);
  try {
    vi.spyOn(game, 'canOpenAuthorFilePack').mockReturnValue(true);
    const openAuthoring = vi.spyOn(game, 'openAuthoringWorkingView');
    expect(ctrl.editor.openWorldResource({ kind: 'init', id: 'base:init:schale_office' }, true)).toBe(true);
    expect(root.querySelector('[data-editor-explorer-query="default"]')).toBeNull();
    expect(ctrl.editor.openWorldResource({ kind: 'spot', id: fileOnlySpot.id }, true, `pack:${edit.id}`)).toBe(true);
    await vi.waitFor(() => expect(root.querySelector(
      `[data-world-tree] li[data-editor-highlight-resource="spot:${fileOnlySpot.id}"][data-editor-highlight-source="pack:${edit.id}"] [data-editor-explorer-action="open"]`)).not.toBeNull());
    expect(root.querySelector(`[data-world-tree] [data-editor-highlight-source="pack:${secondEdit.id}"][data-editor-highlight-resource="spot:${fileOnlySpot.id}"]`)).toBeNull();
    expect(root.querySelector(`[data-world-tree] [data-editor-highlight-source="pack:${unopened.id}"]`)).toBeNull();
    expect(ctrl.editor.openWorldResource({ kind: 'spot', id: fileOnlySpot.id }, true, `pack:${secondEdit.id}`)).toBe(false);
    expect(openAuthoring).not.toHaveBeenCalledWith(unopened.id);
    ctrl.flushUIUpdates();
    root.querySelector<HTMLButtonElement>(
      `[data-world-tree] li[data-editor-highlight-resource="spot:${fileOnlySpot.id}"][data-editor-highlight-source="pack:${edit.id}"] [data-editor-explorer-action="open"]`)!.click();
    await vi.waitFor(() => expect(ctrl.editor.activeWorldBrowseInstance()?.state.provider.target?.id).toBe(fileOnlySpot.id));
    expect(ctrl.editor.activeWorldBrowseInstance()?.state.provider.packRecordId).toBe(edit.id);
    expect(root.querySelector('[data-world-detail]')!.textContent).toContain('只在作者文件中的 Spot');
    const baseSourceFile = workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['spots']).find(file => file.rows.some(row => row.id === fileOnlySpot.id))!;
    changeWorkingDefinitions(game.workingCopies, edit.id, game.workingCopies.get(edit.id)!.revision, [
      { path: baseSourceFile.path, table: 'spots', id: fileOnlySpot.id, kind: 'field', field: 'name', raw: '已改名的 Spot', asText: true },
    ]);
    await vi.waitFor(() => expect(root.querySelector(
      `[data-world-tree] li[data-editor-highlight-resource="spot:${fileOnlySpot.id}"][data-editor-highlight-source="pack:${edit.id}"]`)?.textContent)
      .toContain('已改名的 Spot'));
    changeWorkingDefinitions(game.workingCopies, edit.id, game.workingCopies.get(edit.id)!.revision, [
      { kind: 'remove', path: baseSourceFile.path, table: 'spots', id: fileOnlySpot.id },
    ]);
    await vi.waitFor(() => {ctrl.flushUIUpdates();expect(root.querySelector('[data-world-detail]')!.textContent).toContain('当前声明无法读取');});
    expect(ctrl.editor.activeWorldBrowseInstance()?.state.provider.target?.id).toBe(fileOnlySpot.id);
    expect(root.querySelector('[data-ias-working-field="name"]')).toBeNull();
    expect(ctrl.editor.authoringProjectIndex()?.resolve({recordId:edit.id,table:'spots',key:fileOnlySpot.id}).kind).toBe('missing');
    await vi.waitFor(()=>{ctrl.flushUIUpdates();expect(root.querySelector(`[data-world-tree] li[data-editor-highlight-resource="spot:${fileOnlySpot.id}"][data-editor-highlight-source="pack:${edit.id}"]`)).toBeNull();});
    expect(game.registry.spots.has(fileOnlySpot.id)).toBe(false);
    expect(game.getRunningPackId('base')).toBe(edit.id);
    expect(game.getAppliedWorkingRevision(edit.id)).toBeUndefined();
    ctrl.editor.storyEditor.open();
    await vi.waitFor(() => expect(ctrl.editor.storyEditor.isOpen()).toBe(true));
    // Both author records are formally loaded. Visibility does not move this project's Story into the other source.
    await vi.waitFor(()=>expect(ctrl.editor.storyEditor.state.sourceOptions?.map(option=>option.value)).toContain(`pack:${secondEdit.id}`));
    await vi.waitFor(()=>expect(ctrl.editor.authoringProjectIndex()?.declarationsForRecord(secondEdit.id).length).toBeGreaterThan(0));
    expect(ctrl.editor.authoringProjectIndex()?.resolve({recordId:secondEdit.id,table:'stories',key:fileOnlyStory.id}).kind).toBe('missing');
    expect(ctrl.editor.storyEditor.openFromExplorer({ kind: 'story', id: fileOnlyStory.id }, `pack:${secondEdit.id}`)).toBe(false);
    expect(ctrl.editor.authoringProjectIndex()?.resolve({recordId:secondEdit.id,table:'storyDirectories',key:fileOnlyDirectory.id}).kind).toBe('missing');
    expect(ctrl.editor.openStoryDirectoryResource({ sourceKey: `pack:${secondEdit.id}`, initId: fileOnlyDirectory.initId, logicalDirectoryKey: '' })).toBe(true);
    expect((ctrl.editor.browseInstances.active?.state as import('../../src/ui/story-editor/directory-instance').StoryDirectoryBrowseState).management.resource.sourceKey).toBe(`pack:${secondEdit.id}`);
    expect(openAuthoring).not.toHaveBeenCalledWith(unopened.id);
    ctrl.editor.storyEditor.state.sourceSelection = `pack:${edit.id}`;
    ctrl.editor.storyEditor.state.targetPackId = edit.id;
    ctrl.editor.storyEditor.documentSession.syncSource(true);
    await vi.waitFor(() => expect(ctrl.editor.storyEditor.state.sourceRegistry?.stories.has(fileOnlyStory.id)).toBe(true));
    await vi.waitFor(() => expect(ctrl.editor.storyEditor.openFromExplorer({ kind: 'story', id: fileOnlyStory.id }, `pack:${edit.id}`),
      JSON.stringify({ warning: ctrl.editor.storyEditor.state.sourceWarning, options: ctrl.editor.storyEditor.state.sourceOptions,
        target: ctrl.editor.storyEditor.state.target, selection: ctrl.editor.storyEditor.state.sourceSelection,
        error: ctrl.editor.storyEditor.state.error, hasSourceStory: ctrl.editor.storyEditor.state.sourceRegistry?.stories.has(fileOnlyStory.id) })).toBe(true));
    expect(ctrl.editor.storyEditor.state.target).toEqual({ kind: 'story', id: fileOnlyStory.id });
    expect(game.registry.stories.has(fileOnlyStory.id)).toBe(false);
    (ctrl.editor.storyEditor as unknown as { action(action: string): void }).action('new');
    expect(document.querySelector('[data-story-new-file]')).not.toBeNull();
    document.querySelector<HTMLButtonElement>('[data-modal-action="create-story-in-mod"]')!.click();
    let createdStoryId = '';
    await vi.waitFor(() => {
      const target = ctrl.editor.storyEditor.state.target;
      if (target?.kind === 'story' && target.id !== fileOnlyStory.id) createdStoryId = target.id;
      expect(workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories']).flatMap(file => file.rows)
        .some(row => row.id === createdStoryId && createdStoryId.startsWith('base:story:story_'))).toBe(true);
    });
    const copyId = 'base:story:copied_0459';
    ctrl.editor.storyEditor.state.copyStoryId = copyId;
    const copyAction = document.createElement('button');
    copyAction.setAttribute('data-authoring-copy', '');
    (ctrl.editor.storyEditor as unknown as { authoringFields: import('../../src/ui/story-editor/authoring-fields').StoryAuthoringFields }).authoringFields.authoringClick(copyAction);
    await vi.waitFor(() => expect(workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories'])
      .flatMap(file => file.rows).some(row => row.id === copyId)).toBe(true));
    await vi.waitFor(() => expect(workingCopyModule.cachedWorkingProject(game.workingCopies.get(edit.id)!)?.status).toBe('complete'));
    const beforeCancel = workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories']).flatMap(file => file.rows).map(row => row.id);
    (ctrl.editor.storyEditor as unknown as { identityActions: import('../../src/ui/story-editor/identity-actions').StoryIdentityActions }).identityActions.changeStoryId();
    document.querySelector<HTMLButtonElement>('.app-modal .modal-close')!.click();
    expect(workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories']).flatMap(file => file.rows).map(row => row.id)).toEqual(beforeCancel);
    const renameTargetId = ctrl.editor.storyEditor.state.target?.id;
    expect(renameTargetId).toBeTruthy();
    const renameCopy = game.workingCopies.get(edit.id)!;
    const renameEntryFile = workingDefinitionFiles(renameCopy, ['activeStories']).find(file => Array.isArray(file.document.activeStories))!;
    const renameReference = { ...entrySeed, id: 'base:activestory:rename_reference', storyId: renameTargetId! };
    changeWorkingDefinitions(game.workingCopies, edit.id, renameCopy.revision, [
      { kind: 'add', path: renameEntryFile.path, table: 'activeStories', id: renameReference.id, value: renameReference },
    ]);
    await workingCopyModule.readWorkingProject(game.workingCopies.get(edit.id)!);
    (ctrl.editor.storyEditor as unknown as { identityActions: import('../../src/ui/story-editor/identity-actions').StoryIdentityActions }).identityActions.changeStoryId();
    const renameId = document.querySelector<HTMLInputElement>('[data-story-new-id]')!;
    renameId.value = 'renamed_0459';
    renameId.dispatchEvent(new Event('input', { bubbles: true }));
    const beforeRenameRevision = game.workingCopies.get(edit.id)!.revision;
    document.querySelector<HTMLButtonElement>('[data-modal-action="rename-story-id"]')!.click();
    await vi.waitFor(() => expect(workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories'])
      .flatMap(file => file.rows).some(row => row.id === 'base:story:renamed_0459'), JSON.stringify({
        error: document.querySelector('[data-story-identity-error]')?.textContent,
        preview: document.querySelector('[data-story-rename-preview]')?.textContent,
        target: ctrl.editor.storyEditor.state.target, readOnly: ctrl.editor.storyEditor.state.readOnlyReason,
        source: ctrl.editor.storyEditor.state.sourceSelection,
      })).toBe(true));
    expect(game.workingCopies.get(edit.id)!.revision).toBe(beforeRenameRevision + 1);
    expect(workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['activeStories', 'passiveStories']).flatMap(file => file.rows)
      .find(row => row.id === renameReference.id)?.value.storyId).toBe('base:story:renamed_0459');
    expect(Object.keys(game.workingCopies.get(edit.id)!.changes)).toEqual(expect.arrayContaining(['story/entries.json', 'story/stories.json']));
    expect(workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories']).flatMap(file => file.rows)
      .some(row => row.id === copyId)).toBe(false);
    expect(ctrl.editor.storyEditor.state.target).toEqual({ kind: 'story', id: 'base:story:renamed_0459' });
    expect(workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories']).flatMap(file => file.rows)
      .some(row => row.id === fileOnlyStory.id)).toBe(true);
    expect(game.registry.stories.has('base:story:renamed_0459')).toBe(false);
    await vi.waitFor(()=>{ctrl.flushUIUpdates();expect(ctrl.editor.storyEditor.openFromExplorer({ kind: 'entry', id: fileOnlyEntry.id,table:'activeStories' }, `pack:${edit.id}`)).toBe(true);});
    expect(game.registry.storyEntries.has(fileOnlyEntry.id)).toBe(false);
    expect(ctrl.editor.openStoryDirectoryResource({ sourceKey: `pack:${edit.id}`, initId: fileOnlyDirectory.initId, logicalDirectoryKey: '' })).toBe(true);
    expect((ctrl.editor.browseInstances.active!.state as StoryDirectoryBrowseState).management.resource.sourceKey).toBe(`pack:${edit.id}`);
    const selection=library.configuration();
    const normal=game.applyPackConfiguration({...selection,enabledIds:selection.enabledIds.map(id=>id===edit.id?base.id:id===secondEdit.id?gameplay.id:id)});
    expect(normal.ok,normal.message).toBe(true);
    expect(game.getRunningPackId('base')).toBe(base.id);
    expect(game.workingCopies.owns(edit.id)).toBe(true);
    await vi.waitFor(()=>{ctrl.flushUIUpdates();expect(ctrl.editor.authoringProjectIndex()?.declarationsForRecord(edit.id)??[]).toEqual([]);});
    expect(ctrl.editor.storyEditor.openFromExplorer({kind:'story',id:fileOnlyStory.id},`pack:${edit.id}`)).toBe(false);
    expect(game.registry.stories.has(fileOnlyStory.id)).toBe(false);
  } finally { ctrl.destroy(); game.dispose(); }
}, 20_000);

it('rejects an empty ordinary Click label with its physical address and retains the running version', async () => {
  const { game, library } = createAppRuntimeWithLibrary();
  const store = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  const restarted = createAppRuntimeWithLibrary({ packageLibrary: library });
  try {
    await library.restore(store);
    await game.workingCopies.restore(store);
    loadDefaultDatapack(game);
    const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
    const edit = library.createEditingPack(base.id, undefined, 'click-empty-validation').pack;
    const configuration = { enabledIds: [edit.id], order: library.configuration().order };
    expect(game.applyPackConfiguration(configuration).ok).toBe(true);
    const copy = await game.openPackWorkingCopy(edit.id);
    const storiesFile = workingDefinitionFiles(copy, ['stories']).find(file => file.rows.some(row =>
      (row.value.nodes as { type?: string; interaction?: { kind?: string } }[]).some(node => node.type === 'click' && node.interaction?.kind === 'button')))!;
    const row = storiesFile.rows.find(item => (item.value.nodes as { type?: string; interaction?: { kind?: string } }[])
      .some(node => node.type === 'click' && node.interaction?.kind === 'button'))!;
    const story = structuredClone(row.value) as { id: string; nodes: { id: string; type: string; interaction?: { kind: string; text: string } }[] };
    const nodeIndex = story.nodes.findIndex(node => node.type === 'click' && node.interaction?.kind === 'button');
    const node = story.nodes[nodeIndex];
    const buttonIssues = ordinaryClickButtonTextIssues({ ...story, nodes: story.nodes.map((item, index) => index === nodeIndex
      ? { ...item, interaction: { kind: 'button', text: '' } } : item) });
    expect(buttonIssues).toEqual([{ path: `nodes[${nodeIndex}].interaction.text`, message: '必须是非空字符串', nodeId: node.id }]);
    expect(projectStoryDefinition({ ...story, nodes: story.nodes.map((item, index) => index === nodeIndex
      ? { ...item, interaction: { kind: 'button', text: '' } } : item) }).ok).toBe(false);
    expect(projectStoryDefinition({ ...story, nodes: story.nodes.map((item, index) => index === nodeIndex
      ? { ...item, interaction: { kind: 'button', text: '' } } : item) }, undefined, { allowEmptyButtonText: true }).ok).toBe(true);

    const baseline = copy.baseline.find(file => file.path === storiesFile.path)!;
    const document = JSON.parse(workingFileText(copy, baseline)) as { stories: typeof story[] };
    const declaration = document.stories.find(item => item.id === story.id)!;
    declaration.nodes[nodeIndex].interaction!.text = '';
    const broken = game.workingCopies.edit(edit.id, storiesFile.path, JSON.stringify(document));
    await game.workingCopies.flush(broken);
    expect(JSON.parse(workingFileText(broken, baseline)).stories.find((item: { id: string }) => item.id === story.id)
      .nodes[nodeIndex].interaction.text).toBe('');
    const runningLabel = (game.registry.stories.get(story.id)!.nodes[nodeIndex] as { interaction: { text: string } }).interaction.text;
    const rejected = await game.applyWorkspaceConfiguration(configuration);
    expect(rejected, rejected.message).toMatchObject({ ok: false, phase: 'validate-candidate' });
    expect(rejected.message).toContain(`工作文件 ${edit.id} · ${storiesFile.path}#${row.pointer} · ${story.id} · ${node.id} · interaction.text`);
    expect(game.workingCopies.savedRevision(edit.id)).toBe(broken.revision);
    expect((game.registry.stories.get(story.id)!.nodes[nodeIndex] as { interaction: { text: string } }).interaction.text).toBe(runningLabel);

    document.stories.find(item => item.id === story.id)!.nodes[nodeIndex].interaction!.text = '修正后的按钮';
    const fixed = game.workingCopies.edit(edit.id, storiesFile.path, JSON.stringify(document));
    await game.workingCopies.flush(fixed);
    expect(await game.applyWorkspaceConfiguration(configuration)).toMatchObject({ ok: true });
    expect((game.registry.stories.get(story.id)!.nodes[nodeIndex] as { interaction: { text: string } }).interaction.text).toBe('修正后的按钮');
    expect(restarted.game.restoreAppliedWorkspace()).toBe(true);

    const applied = library.getLastApplied()!.packs.find(pack => pack.id === edit.id)!;
    const appliedStory = applied.datapack.stories.find(item => item.id === story.id)!;
    const appliedNode = appliedStory.nodes[nodeIndex] as { id: string; type: 'click'; interaction: { kind: 'button'; text: string } };
    appliedNode.interaction.text = '';
    Object.assign(applied, { contentDigest: storedPackContentDigest(applied) });
    const invalidRestart = createAppRuntimeWithLibrary({ packageLibrary: library });
    try {
      expect(() => invalidRestart.game.restoreAppliedWorkspace()).toThrow(`${story.id} · ${node.id} · interaction.text`);
    } finally { invalidRestart.game.dispose(); }
  } finally {
    restarted.game.dispose();
    game.dispose();
  }
}, 20_000);
