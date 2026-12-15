import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { updateScope } from '../../src/data-services/datapack/manifest-scope';

function declareFixtureFiles(copy: PackWorkingCopy): void {
  const root = copy.baseline.find(file => file.path === 'datapack.json')!;
  const manifest = JSON.parse(workingCopyModule.workingFileText(copy, root));
  const updated = updateScope({ ...manifest, definitions: [], order: {} }, copy.baseline.map(file => ({
    path: file.path, after: workingCopyModule.workingFileText(copy, file),
  })));
  Object.assign(root, { content: JSON.stringify(updated) });
}

// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { readFile } from 'node:fs/promises';
import { createAppRuntimeWithLibrary, loadDefaultDatapack } from '../../src/app/runtime-bootstrap';
import { createProductPackageLibrary } from '../../src/arona-clicker/content/package-library';
import { ordinaryClickButtonTextIssues, projectStoryDefinition } from '../../src/data-services/authoring/story-definition-projection';
import { storedPackContentDigest, type PackManagerSnapshot } from '../../src/data-services/datapack/pack-manager';
import { parsePackFromZipBuffer } from '../../src/data-services/datapack/pack-parser';
import { PackWorkingCopies, workingFileText, type PackWorkingCopy } from '../../src/data-services/datapack/working-copy';
import { changeWorkingDefinitions, restoreWorkingDefinitions, workingDefinitionFiles } from '../../src/data-services/datapack/working-definitions';
import { SaveSystem } from '../../src/data-services/persistence/storage';
import { UIController } from '../../src/ui/controller/controller';
import { FolderPackSource } from '../../src/data-services/datapack/source';
import { readProject, type ProjectRead } from '../../src/data-services/datapack/project-source';
import * as workingCopyModule from '../../src/data-services/datapack/working-copy';
import { openPackWorkingDefinitions } from '../../src/ui/workspace/pack-working-definitions';
import { openPackWorkingFiles } from '../../src/ui/workspace/pack-working-files';
import * as runtimeEditorActions from '../../src/ui/runtime-editor/actions';
import type { EditorResourceOpenRequest } from '../../src/ui/workspace/editor-resource-request';
import type { StoryDirectoryBrowseState } from '../../src/ui/story-editor/directory-instance';
import '../../src/ui/runtime/service-definitions';

function controlledStore() {
  let fail!: (error: Error) => void;
  let complete!: () => void;
  let entered!: () => void;
  const writing = new Promise<void>(resolve => { entered = resolve; });
  const snapshots: PackManagerSnapshot[] = [];
  const save = vi.fn(async (snapshot: PackManagerSnapshot) => { snapshots.push(snapshot); });
  save.mockImplementationOnce(snapshot => new Promise<void>((resolve, reject) => {
    complete = () => { snapshots.push(snapshot); resolve(); };
    fail = reject;
    entered();
  }));
  return {
    writing, snapshots, save,
    fail: () => fail(new Error('store unavailable')),
    complete: () => complete(),
    store: { load: async () => null, save, clear: async () => {} },
  };
}

function app() {
  const { game, configuration, library } = createAppRuntimeWithLibrary();
  game.applyEnabledPacks();
  const root = document.body.appendChild(document.createElement('div'));
  const controller = new UIController(game, root, undefined, configuration);
  const click = (selector: string) => {
    const button = document.querySelector<HTMLButtonElement>(selector);
    expect(button, selector).not.toBeNull();
    button!.click();
  };
  return { game, configuration, library, root, controller, click };
}

function loadEditingPack(game: ReturnType<typeof createAppRuntimeWithLibrary>['game'],
  library: ReturnType<typeof createAppRuntimeWithLibrary>['library'], originalId: string, editingId: string) {
  const current = library.configuration();
  expect(game.applyPackConfiguration({ ...current,
    enabledIds: current.enabledIds.map(id => id === originalId ? editingId : id) }).ok).toBe(true);
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
  localStorage.clear();
});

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
    openPackWorkingDefinitions(ctrl, game, edit.id, 'spots');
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
  const spotFile = workingDefinitionFiles(copy, ['spots']).find(file => file.rows.length)!;
  const spot = spotFile.rows.find(row => Object.prototype.hasOwnProperty.call(row.value, 'maxLevel'))!;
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
    openPackWorkingDefinitions(ctrl, game, edit.id, 'spots', spot.id);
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
  const copy = await game.openPackWorkingCopy(edit.id);
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game, root, undefined, configuration);
  try {
    openPackWorkingFiles(ctrl, game, edit.id);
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

it('opens working files only for the running pack record without changing the running Registry', async () => {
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
  loadEditingPack(game, library, base.id, edit.id);
  const copy = await game.openPackWorkingCopy(edit.id);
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
    expect(ctrl.openWorldResource({ kind: 'init', id: 'base:init:schale_office' }, true)).toBe(true);
    const query = root.querySelector<HTMLInputElement>('[data-editor-explorer-query="default"]')!;
    query.value = fileOnlySpot.id;
    query.dispatchEvent(new Event('input', { bubbles: true }));
    await vi.waitFor(() => expect(root.querySelector(
      `[data-world-tree] li[data-editor-highlight-resource="spot:${fileOnlySpot.id}"][data-editor-highlight-source="pack:${edit.id}"] [data-editor-explorer-action="open"]`)).not.toBeNull());
    expect(root.querySelector(`[data-world-tree] [data-editor-highlight-source="pack:${secondEdit.id}"]`)).toBeNull();
    expect(ctrl.openWorldResource({ kind: 'spot', id: fileOnlySpot.id }, true, `pack:${secondEdit.id}`)).toBe(false);
    expect(openAuthoring).not.toHaveBeenCalledWith(unopened.id);
    ctrl.flushUIUpdates();
    root.querySelector<HTMLButtonElement>(
      `[data-world-tree] li[data-editor-highlight-resource="spot:${fileOnlySpot.id}"][data-editor-highlight-source="pack:${edit.id}"] [data-editor-explorer-action="open"]`)!.click();
    await vi.waitFor(() => expect(ctrl.activeWorldBrowseInstance()?.state.provider.target?.id).toBe(fileOnlySpot.id));
    expect(ctrl.activeWorldBrowseInstance()?.state.provider.packRecordId).toBe(edit.id);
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
    await vi.waitFor(() => expect(root.querySelector('[data-world-detail]')!.textContent).toContain('已从当前工作文件删除'));
    expect(root.querySelector(`[data-world-tree] li[data-editor-highlight-resource="spot:${fileOnlySpot.id}"][data-editor-highlight-source="pack:${edit.id}"]`)).toBeNull();
    expect(game.registry.spots.has(fileOnlySpot.id)).toBe(false);
    expect(game.getRunningPackId('base')).toBe(edit.id);
    expect(game.getAppliedWorkingRevision(edit.id)).toBeUndefined();
    ctrl.storyEditor.open();
    await vi.waitFor(() => expect(ctrl.storyEditor.isOpen()).toBe(true));
    expect(ctrl.storyEditor.state.sourceOptions?.map(option => option.value)).not.toContain(`pack:${secondEdit.id}`);
    expect(ctrl.authoringProjectIndex()?.declarationsForRecord(secondEdit.id)).toEqual([]);
    expect(ctrl.storyEditor.openFromExplorer({ kind: 'story', id: fileOnlyStory.id }, `pack:${secondEdit.id}`)).toBe(false);
    expect(ctrl.openStoryDirectoryResource({ sourceKey: `pack:${secondEdit.id}`, initId: fileOnlyDirectory.initId, logicalDirectoryKey: '' })).toBe(false);
    expect(openAuthoring).not.toHaveBeenCalledWith(unopened.id);
    ctrl.storyEditor.state.sourceSelection = `pack:${edit.id}`;
    ctrl.storyEditor.state.targetPackId = edit.id;
    (ctrl.storyEditor as unknown as { syncSource(force: boolean): void }).syncSource(true);
    await vi.waitFor(() => expect(ctrl.storyEditor.state.sourceRegistry?.stories.has(fileOnlyStory.id)).toBe(true));
    await vi.waitFor(() => expect(ctrl.storyEditor.openFromExplorer({ kind: 'story', id: fileOnlyStory.id }, `pack:${edit.id}`),
      JSON.stringify({ warning: ctrl.storyEditor.state.sourceWarning, options: ctrl.storyEditor.state.sourceOptions,
        target: ctrl.storyEditor.state.target, selection: ctrl.storyEditor.state.sourceSelection,
        error: ctrl.storyEditor.state.error, hasSourceStory: ctrl.storyEditor.state.sourceRegistry?.stories.has(fileOnlyStory.id) })).toBe(true));
    expect(ctrl.storyEditor.state.target).toEqual({ kind: 'story', id: fileOnlyStory.id });
    expect(game.registry.stories.has(fileOnlyStory.id)).toBe(false);
    (ctrl.storyEditor as unknown as { action(action: string): void }).action('new');
    expect(document.querySelector('[data-story-new-file]')).not.toBeNull();
    document.querySelector<HTMLButtonElement>('[data-modal-action="create-story-in-mod"]')!.click();
    let createdStoryId = '';
    await vi.waitFor(() => {
      const target = ctrl.storyEditor.state.target;
      if (target?.kind === 'story' && target.id !== fileOnlyStory.id) createdStoryId = target.id;
      expect(workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories']).flatMap(file => file.rows)
        .some(row => row.id === createdStoryId && createdStoryId.startsWith('base:story:story_'))).toBe(true);
    });
    const copyId = 'base:story:copied_0459';
    ctrl.storyEditor.state.copyStoryId = copyId;
    const copyAction = document.createElement('button');
    copyAction.setAttribute('data-authoring-copy', '');
    (ctrl.storyEditor as unknown as { authoringClick(target: HTMLElement): void }).authoringClick(copyAction);
    await vi.waitFor(() => expect(workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories'])
      .flatMap(file => file.rows).some(row => row.id === copyId)).toBe(true));
    await vi.waitFor(() => expect(workingCopyModule.cachedWorkingProject(game.workingCopies.get(edit.id)!)?.status).toBe('complete'));
    const beforeCancel = workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories']).flatMap(file => file.rows).map(row => row.id);
    (ctrl.storyEditor as unknown as { changeStoryId(): void }).changeStoryId();
    document.querySelector<HTMLButtonElement>('.app-modal .modal-close')!.click();
    expect(workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories']).flatMap(file => file.rows).map(row => row.id)).toEqual(beforeCancel);
    const renameTargetId = ctrl.storyEditor.state.target?.id;
    expect(renameTargetId).toBeTruthy();
    const renameCopy = game.workingCopies.get(edit.id)!;
    const renameEntryFile = workingDefinitionFiles(renameCopy, ['activeStories']).find(file => Array.isArray(file.document.activeStories))!;
    const renameReference = { ...entrySeed, id: 'base:activestory:rename_reference', storyId: renameTargetId! };
    changeWorkingDefinitions(game.workingCopies, edit.id, renameCopy.revision, [
      { kind: 'add', path: renameEntryFile.path, table: 'activeStories', id: renameReference.id, value: renameReference },
    ]);
    await workingCopyModule.readWorkingProject(game.workingCopies.get(edit.id)!);
    (ctrl.storyEditor as unknown as { changeStoryId(): void }).changeStoryId();
    const renameId = document.querySelector<HTMLInputElement>('[data-story-new-id]')!;
    renameId.value = 'renamed_0459';
    renameId.dispatchEvent(new Event('input', { bubbles: true }));
    const beforeRenameRevision = game.workingCopies.get(edit.id)!.revision;
    document.querySelector<HTMLButtonElement>('[data-modal-action="rename-story-id"]')!.click();
    await vi.waitFor(() => expect(workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories'])
      .flatMap(file => file.rows).some(row => row.id === 'base:story:renamed_0459'), JSON.stringify({
        error: document.querySelector('[data-story-identity-error]')?.textContent,
        preview: document.querySelector('[data-story-rename-preview]')?.textContent,
        target: ctrl.storyEditor.state.target, readOnly: ctrl.storyEditor.state.readOnlyReason,
        source: ctrl.storyEditor.state.sourceSelection,
      })).toBe(true));
    expect(game.workingCopies.get(edit.id)!.revision).toBe(beforeRenameRevision + 1);
    expect(workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['activeStories', 'passiveStories']).flatMap(file => file.rows)
      .find(row => row.id === renameReference.id)?.value.storyId).toBe('base:story:renamed_0459');
    expect(Object.keys(game.workingCopies.get(edit.id)!.changes)).toEqual(expect.arrayContaining(['story/entries.json', 'story/stories.json']));
    expect(workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories']).flatMap(file => file.rows)
      .some(row => row.id === copyId)).toBe(false);
    expect(ctrl.storyEditor.state.target).toEqual({ kind: 'story', id: 'base:story:renamed_0459' });
    expect(workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories']).flatMap(file => file.rows)
      .some(row => row.id === fileOnlyStory.id)).toBe(true);
    expect(game.registry.stories.has('base:story:renamed_0459')).toBe(false);
    expect(ctrl.storyEditor.openFromExplorer({ kind: 'entry', id: fileOnlyEntry.id }, `pack:${edit.id}`)).toBe(true);
    expect(game.registry.storyEntries.has(fileOnlyEntry.id)).toBe(false);
    expect(ctrl.openStoryDirectoryResource({ sourceKey: `pack:${edit.id}`, initId: fileOnlyDirectory.initId, logicalDirectoryKey: '' })).toBe(true);
    expect((ctrl.browseInstances.active!.state as StoryDirectoryBrowseState).management.resource.sourceKey).toBe(`pack:${edit.id}`);
    loadEditingPack(game, library, edit.id, base.id);
    expect(ctrl.authoringProjectIndex()).toBeUndefined();
    expect(ctrl.storyEditor.openFromExplorer({ kind: 'story', id: fileOnlyStory.id }, `pack:${edit.id}`)).toBe(false);
    expect(game.workingCopies.owns(edit.id)).toBe(true);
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
  const copy = await game.openPackWorkingCopy(edit.id);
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
    ctrl.resumeInit('base:init:schale_office'); game.tick();
    await vi.waitFor(() => expect(ctrl.openWorldResource({ kind: 'area', id: area.id }, true, `pack:${edit.id}`)).toBe(true));
    click('[data-working-condition="enterCondition"]');
    changeOperator();
    click('[data-condition-select="1"]', document);
    click('[data-condition-open-editor]', document);
    click(`[data-condition-picker-choice="${targetArea.id}"]`, document);
    click('[data-condition-subeditor="confirm"]', document);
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

    expect(ctrl.storyEditor.openFromExplorer({ kind: 'entry', id: entry.id }, `pack:${edit.id}`)).toBe(true);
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
  const generated = await game.openPackWorkingCopy(edit.id);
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
    await vi.waitFor(() => expect(ctrl.storyEditor.openFromExplorer({ kind, id }, `pack:${edit.id}`)).toBe(true));
    await vi.waitFor(() => {
      ctrl.flushUIUpdates();
      const pages = [...root.querySelectorAll<HTMLElement>('[data-editor-entry-page], [data-working-entry-id]')]
        .map(element => element.dataset.workingEntryId ?? element.dataset.editorEntryPage);
      expect(root.querySelector(kind === 'entry' ? `[data-working-entry-id="${id}"]` : '[data-editor-start-context]'),
        JSON.stringify({ kind, id, target: ctrl.storyEditor.state.target, pages,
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
    ctrl.resumeInit('base:init:schale_office'); game.tick();
    await open('entry', id);
    set(field('activation.fallback.kind'), 'current-area');
    expect(row(id)?.value.activation).toEqual({ kind: 'active', fallback: { kind: 'current-area' } });
    expect(row(id)?.value.completionReward).toEqual(entry.completionReward);
    set(field('replayable'), 'false');
    expect(row(id)?.value.replayable).toBe(false);
    set(field('replayable'), '');
    expect(row(id)?.value).not.toHaveProperty('replayable');
    click('[data-column-action="story-editor-entry-tab:gates"]');
    const init = root.querySelector<HTMLInputElement>(`[data-working-entry-field="availableInits"][value="${initId}"]`)!;
    init.click(); ctrl.flushUIUpdates();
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
    click('[data-modal-action="confirm-working-entry-identity"]', document);
    const renamed = 'base:activestory:renamed_working_activation';
    await vi.waitFor(() => { ctrl.flushUIUpdates(); expect(ctrl.storyEditor.state.target?.id).toBe(renamed); });
    expect(row(id)).toBeUndefined();
    expect(row(renamed)?.path).toBe('story/passive.json');
    click('[data-working-entry-action="delete"]');
    click('[data-modal-action="confirm-working-entry-identity"]', document);
    await vi.waitFor(() => expect(row(renamed)).toBeUndefined());

    await open('story', story.id);
    click('[data-editor-action="info"]');
    click('[data-column-action="story-editor-inspector-tab:relations"]');
    click('[data-working-entry-create="active"]');
    set(document.querySelector<HTMLInputElement>('[data-working-entry-new-name]'), 'created_working_activation');
    click('[data-modal-action="create-working-entry"]', document);
    const created = 'base:activestory:created_working_activation';
    await vi.waitFor(() => { ctrl.flushUIUpdates(); expect(ctrl.storyEditor.state.target?.id).toBe(created); });
    expect(row(created, 'activeStories')?.value).toMatchObject({ storyId: story.id, activation: { kind: 'active' } });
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
  const copy = await game.openPackWorkingCopy(edit.id);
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
    ctrl.resumeInit('base:init:schale_office'); game.tick();
    expect(ctrl.storyEditor.openFromExplorer({ kind: 'entry', id: entry.id }, `pack:${edit.id}`)).toBe(true);
    ctrl.flushUIUpdates();
    click('[data-column-action="story-editor-entry-tab:rewards"]');
    click('[data-working-list="completionReward.first"]');
    const effectValue = () => document.querySelector<HTMLInputElement>('[data-working-list-field="value"]');
    set(effectValue(), '-');
    click('[data-modal-action="commit-working-list"]', document);
    click('[data-modal-action="retain-working-list"]', document);
    expect(row().completionReward).toEqual(first);
    expect(latest().fieldInputs?.find(input => input.field === 'completionReward')?.raw).toContain('"value":"-"');
    click('[data-working-list="completionReward.first"]');
    expect(effectValue()?.value).toBe('-');
    set(effectValue(), '5');
    click('[data-modal-action="commit-working-list"]', document);
    expect(row().completionReward).toEqual({ first: [{ ...effect, value: 5 }], repeat: first.repeat });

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

    click('[data-column-action="story-editor-entry-tab:gates"]');
    set(root.querySelector<HTMLSelectElement>('[data-working-entry-field="outcome-seed"]'), 'followUps');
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
    const advancedMode = root.querySelector<HTMLButtonElement>('[data-editor-workspace-action="mode"]');
    if (advancedMode?.textContent?.includes('高级模式')) { advancedMode.click(); ctrl.flushUIUpdates(); }
    const firstTab = ctrl.browseInstances.activeId;
    await workingCopyModule.readWorkingProject(latest());
    await vi.waitFor(() => expect(ctrl.storyEditor.openFromExplorer({ kind: 'entry', id: nextEntry.id }, `pack:${edit.id}`)).toBe(true));
    expect(ctrl.browseInstances.activeId).not.toBe(firstTab);
    game.workingCopies.undo(edit.id); ctrl.flushUIUpdates();
    expect(row().followUps).toEqual([]);
    await workingCopyModule.readWorkingProject(latest());
    await vi.waitFor(() => expect(ctrl.storyEditor.openFromExplorer({ kind: 'entry', id: entry.id }, `pack:${edit.id}`)).toBe(true));
    ctrl.flushUIUpdates();
    click('[data-column-action="story-editor-entry-tab:gates"]');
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
  const original = await game.openPackWorkingCopy(edit.id);
  const other = await game.openPackWorkingCopy(sibling.id);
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
    ctrl.resumeInit('base:init:schale_office'); game.tick();
    expect(ctrl.storyEditor.openFromExplorer({ kind: 'entry', id }, `pack:${edit.id}`)).toBe(true);
    ctrl.flushUIUpdates();
    click('[data-column-action="story-editor-entry-tab:gates"]');
    expect((await poolButton(a.recordId)).closest('details')?.textContent).toContain('作者池 A');
    expect([...root.querySelectorAll<HTMLElement>('[data-working-pool]')]
      .some(node => node.dataset.workingPool === JSON.stringify([b.recordId, 'story/pools.json', poolId]))).toBe(false);
    expect(ctrl.authoringProjectIndex()?.declarationsForRecord(b.recordId)).toEqual([]);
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
  const copy = await game.openPackWorkingCopy(edit.id);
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
    ctrl.resumeInit(init.id); game.tick();
    await vi.waitFor(() => expect(ctrl.openWorldResource({ kind: 'init', id: init.id }, true, `pack:${edit.id}`)).toBe(true));
    await vi.waitFor(() => {
      ctrl.flushUIUpdates();
      expect([...root.querySelectorAll<HTMLOptionElement>('[data-ias-working-field="startStoryId"] option')]
        .some(option => option.value === entry.id && !option.disabled)).toBe(true);
    });
    set('[data-ias-working-field="startStoryId"]', entry.id);
    expect(row()?.startStoryId).toBe(entry.id);
    set('[data-ias-working-field="startStoryId"]', '');
    expect(row()).not.toHaveProperty('startStoryId');
    click('[data-ias-move-default="down"]:not([disabled])');
    expect(row()?.defaultAreas).toEqual([...worldAreas].reverse());
    game.workingCopies.undo(edit.id); ctrl.flushUIUpdates();
    expect(row()?.defaultAreas).toEqual(worldAreas);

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
      expect(ctrl.activeWorldBrowseInstance()?.state.provider.target?.id).toBe(newId);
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
  const generated = await game.openPackWorkingCopy(edit.id);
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
    ctrl.resumeInit(initId); game.tick();
    await vi.waitFor(() => expect(ctrl.openWorldResource({ kind: 'area', id: a }, true, `pack:${edit.id}`)).toBe(true));
    await vi.waitFor(() => {
      ctrl.flushUIUpdates();
      expect([...root.querySelectorAll<HTMLOptionElement>('[data-area-edge-target] option')].some(option => option.value === b)).toBe(true);
    });
    select('[data-area-edge-target]', b);
    click('[data-area-edge-action="add-both"]');
    const stale = changeWorkingDefinitions(game.workingCopies, edit.id, latest().revision, [
      { kind: 'field', path: 'world/library.json', table: 'areas', id: b, field: 'description', raw: '并发改动', asText: true },
    ]);
    click('[data-modal-action="commit-area-edge"]', document);
    expect(document.querySelector('[data-area-edge-error]')?.textContent).toContain('已变化');
    expect(row()?.adjacentAreaIds).toEqual([]);
    expect(row(b)?.adjacentAreaIds).toEqual([]);
    click('.modal-close', document);
    await workingCopyModule.readWorkingProject(stale);
    ctrl.flushUIUpdates();

    select('[data-area-edge-target]', b);
    click('[data-area-edge-action="add-both"]');
    click('[data-modal-action="commit-area-edge"]', document);
    expect(latest().revision).toBe(stale.revision + 1);
    expect(Object.keys(latest().changes)).toEqual(expect.arrayContaining(['world/library.json', 'world/office.json']));
    expect(row()?.adjacentAreaIds).toEqual([b]); expect(row(b)?.adjacentAreaIds).toEqual([a]);
    game.workingCopies.undo(edit.id); ctrl.flushUIUpdates();
    expect(row()?.adjacentAreaIds).toEqual([]); expect(row(b)?.adjacentAreaIds).toEqual([]);
    await workingCopyModule.readWorkingProject(latest()); ctrl.flushUIUpdates();
    select('[data-area-edge-target]', b);
    click('[data-area-edge-action="add"]');
    expect(row()?.adjacentAreaIds).toEqual([b]); expect(row(b)?.adjacentAreaIds).toEqual([]);
    click('[data-area-edge-id] [data-area-edge-action="add-both"]');
    click('[data-modal-action="commit-area-edge"]', document);
    expect(row(b)?.adjacentAreaIds).toEqual([a]);

    const differentInit = content.inits.find((item: { id: string }) => item.id !== initId)?.id;
    if (differentInit) {
      select('[data-ias-working-field="initId"]', differentInit);
      expect(row()?.initId).toBe(initId);
    }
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
  const untouched = { id: 'base:flow:untouched', kind: 'variantTrainingEntry' };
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
  const openList = (key: string) => {
    const button = [...root.querySelectorAll<HTMLButtonElement>('[data-working-list]')].find(item => item.dataset.workingList === key);
    expect(button, key).toBeDefined(); expect(button?.disabled).toBe(false); button!.click();
  };
  const commit = () => click('[data-modal-action="commit-working-list"]', document);
  const plan = { ...library.configuration(), enabledIds: library.configuration().enabledIds.map(id => id === base.id ? edit.id : id) };
  try {
    ctrl.resumeInit('base:init:schale_office'); game.tick();
    await vi.waitFor(() => expect(ctrl.openWorldResource({ kind: 'spot', id: spot.id }, true, `pack:${edit.id}`)).toBe(true));
    click('[data-working-init-action="create"]');
    set('[data-working-init-id]', 'author_test_spot', document);
    set('[data-working-init-name]', 'Author Spot', document);
    click('[data-modal-action="commit-working-init"]', document);
    const addedId = 'base:spot:author_test_spot';
    const allSpots = () => workingDefinitionFiles(latest(), ['spots']).flatMap(file => file.rows);
    await vi.waitFor(() => {
      ctrl.flushUIUpdates();
      expect(allSpots().find(item => item.id === addedId)?.value).toMatchObject({ areaId: spot.value.areaId, purchaseOptions: [] });
      expect(root.textContent).toContain(addedId);
    });
    click('[data-working-init-action="remove"]');
    click('[data-modal-action="commit-working-init"]', document);
    await vi.waitFor(() => expect(allSpots().some(item => item.id === addedId)).toBe(false));
    game.workingCopies.undo(edit.id);
    expect(allSpots().some(item => item.id === addedId)).toBe(true);
    game.workingCopies.undo(edit.id);
    await vi.waitFor(() => expect(ctrl.openWorldResource({ kind: 'spot', id: spot.id }, true, `pack:${edit.id}`)).toBe(true));
    ctrl.flushUIUpdates();

    const firstFunction = '[data-spot-function-row="0"]';
    set(`${firstFunction} [data-spot-function-field="amount"]`, '-');
    expect(latest().fieldInputs?.find(input => input.field === 'functionalities')?.raw).toContain('"amount":"-"');
    expect(row().functionalities).toEqual([flow, untouched]);
    set(`${firstFunction} [data-spot-function-field="kind"]`, 'linearYield');
    set(`${firstFunction} [data-spot-function-field="amountPerLevel"]`, '0');
    const { amount: _amount, ...common } = flow;
    const converted = { ...common, kind: 'linearYield', amountPerLevel: 0 };
    expect(row().functionalities).toEqual([converted, untouched]);
    click(`${firstFunction} [data-spot-function-command="down"]`);
    expect(row().functionalities).toEqual([untouched, converted]);
    game.workingCopies.undo(edit.id); ctrl.flushUIUpdates();
    expect(row().functionalities).toEqual([converted, untouched]);

    openList('["purchaseOptions",0,"costs"]');
    set('[data-working-list-field="amount"]', '-', document); commit();
    expect(document.querySelector('[data-working-list-error]')?.textContent).toContain('purchaseOptions[0].costs[0].amount');
    click('[data-modal-action="retain-working-list"]', document);
    expect(latest().fieldInputs?.find(input => input.field === 'purchaseOptions')?.raw).toContain('"amount":"-"');
    expect(row().purchaseOptions).toEqual(initial);
    openList('["purchaseOptions",0,"costs"]');
    expect(document.querySelector<HTMLInputElement>('[data-working-list-field="amount"]')?.value).toBe('-');
    set('[data-working-list-field="amount"]', '20', document); commit();
    expect(row().purchaseOptions).toEqual([{ id: 'buy', costs: [{ ...originalCost, amount: { type: 'const', value: 20 } }] }]);

    click('[data-spot-command="add-option"]');
    const purchase = '[data-editor-key=spot-payments] > fieldset:first-of-type';
    const options = root.querySelectorAll<HTMLElement>(`${purchase} [data-spot-payment]`);
    options[1].querySelector<HTMLButtonElement>('[data-spot-command="up"]')!.click(); ctrl.flushUIUpdates();
    expect((row().purchaseOptions as { id: string }[]).map(item => item.id)).toEqual(['option_2', 'buy']);
    game.workingCopies.undo(edit.id); ctrl.flushUIUpdates();
    expect((row().purchaseOptions as { id: string }[]).map(item => item.id)).toEqual(['buy', 'option_2']);

    click('[data-spot-command="add-upgrade"]');
    const level = [...root.querySelectorAll<HTMLInputElement>('[data-spot-field]')]
      .find(field => field.dataset.spotPath === '["levelUpgrades",1,"level"]')!;
    level.value = '4'; level.dispatchEvent(new Event('input', { bubbles: true })); ctrl.flushUIUpdates();
    openList('["levelUpgrades",1,"effects"]');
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
  const copy = await game.openPackWorkingCopy(edit.id);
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
    ctrl.resumeInit('base:init:schale_office'); game.tick();
    await vi.waitFor(() => expect(ctrl.openWorldResource({ kind: 'init', id: init.id }, true, `pack:${edit.id}`)).toBe(true));
    openList('["purchaseCost"]');
    const resource = field('resourceId')!.value;
    expect(resource).toBe('base:resource:credit');
    set('amount', '-'); save();
    expect(latest().fieldInputs?.find(input => input.field === 'purchaseCost')?.raw).toContain('"amount":"-"');
    expect(value('inits', init.id, 'purchaseCost')).toEqual(previousCost);
    openList('["purchaseCost"]');
    expect(field('amount')?.value).toBe('-');
    set('amount', '12'); save();
    expect(value('inits', init.id, 'purchaseCost')).toEqual([{ resourceId: resource, amount: 12 }]);
    expect(latest().fieldInputs ?? []).toEqual([]);

    await vi.waitFor(() => expect(ctrl.openWorldResource({ kind: 'spot', id: spot.id }, true, `pack:${edit.id}`)).toBe(true));
    openList('["levelUpgrades",0,"paymentOptions",0,"costs"]');
    click('[data-working-list-action="add"]', document);
    set('resourceId', resource);
    set('amount', '{"type":"bogus"}'); save();
    expect(document.querySelector('[data-working-list-error]')?.textContent).toContain('levelUpgrades[0].paymentOptions[0].costs[0].amount');
    const expression = { type: 'mul', left: { type: 'const', value: 2 }, right: { type: 'const', value: 5 } };
    set('amount', JSON.stringify(expression)); save();
    expect(value('spots', spot.id, 'levelUpgrades')).toMatchObject([{ paymentOptions: [{ costs: [{ type: 'resource', resourceId: resource, amount: expression }] }] }]);
    openList('["levelUpgrades",0,"effects"]');
    click('[data-working-list-action="add"]', document);
    set('target', resource, 1); set('value', '7', 1);
    click('[data-working-list-row="1"] [data-working-list-action="up"]', document); save();
    expect(value('spots', spot.id, 'levelUpgrades')).toMatchObject([{ effects: [{ value: 7 }, { value: 1 }] }]);
    game.workingCopies.undo(edit.id); ctrl.flushUIUpdates();
    expect(value('spots', spot.id, 'levelUpgrades')).toMatchObject([{ effects: upgrade.effects,
      paymentOptions: [{ costs: [{ amount: expression }] }] }]);

    expect(ctrl.storyEditor.openFromExplorer({ kind: 'entry', id: entry.id }, `pack:${edit.id}`)).toBe(true);
    ctrl.flushUIUpdates();
    click('[data-column-action="story-editor-entry-tab:rewards"]');
    openList('completionReward.first');
    expect(field('notice')?.value).toBe('true');
    set('op', 'addResource');
    expect(field('notice')).toBeUndefined();
    set('target', resource); set('value', '9');
    click('[data-working-list-action="add"]', document);
    set('target', resource, 1); set('value', '11', 1);
    click('[data-working-list-row="1"] [data-working-list-action="remove"]', document); save();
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
  const copy = await game.openPackWorkingCopy(edit.id);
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
    ctrl.resumeInit('base:init:schale_office'); game.tick();
    expect(ctrl.storyEditor.openFromExplorer({ kind: 'story', id: story.id }, `pack:${edit.id}`)).toBe(true);
    ctrl.flushUIUpdates();
    click('[data-editor-action="add-working-click"]');
    const clickId = ctrl.storyEditor.state.selectedNodeId!;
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
  const copy = await game.openPackWorkingCopy(edit.id);
  const file = workingDefinitionFiles(copy, ['stories', 'areas', 'characterVariants', 'characters']).find(file => file.rows.length)!;
  const area = file.rows.find(row => row.table === 'areas')!;
  const variant = { ...file.rows.find(row => row.table === 'characterVariants')!.value,
    id: 'base:variant:story_presentation', displayName: '文件里的场景' };
  const story = { id: 'base:story:working_presentation', name: '文件演出', startContext: { type: 'area', areaId: area.id },
    nodes: [{ id: 'message', type: 'talklet', stageId: 'start', content: { kind: 'talk', text: '第一版演出' } }], stages: { start: { advance: 'input' } } };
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
    ctrl.resumeInit('base:init:schale_office'); game.tick();
    expect(ctrl.storyEditor.openFromExplorer({ kind: 'story', id: story.id }, `pack:${edit.id}`)).toBe(true);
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
    const character = [...sender.options].find(option => option.value.startsWith('character:') && !option.disabled)!;
    set(sender, character.value);
    set(property(['content', 'displayName']), '临时显示名');
    set(property(['appearance', 'style', 'font']), 'mono');
    set(property(['appearance', 'presentation', 'avatarMode']), 'hide');
    expect(node()).toMatchObject({ content: { characterId: character.value.slice('character:'.length), displayName: '临时显示名' },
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
    expect(await game.createWorkingStoryAuthoringPreview(latest(), { storyId: story.id })).toMatchObject({ ok: false, message: expect.stringContaining('performance.layout.x') });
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
    const beforePreview = ctrl.browseInstances.activeId;
    const explorerBeforePreview = ctrl.workbench.activeExplorerType;
    click('[data-authoring-action="preview"][data-editor-key="quick-preview"]');
    changeWorkingDefinitions(game.workingCopies, edit.id, latest().revision, [
      { kind: 'field', field: 'startContext', path: file.path, table: 'stories', id: story.id, raw: JSON.stringify(story.startContext) },
    ]);
    await vi.waitFor(() => {
      expect(ctrl.storyEditor.state.preview?.projection?.scene, ctrl.storyEditor.state.error ?? undefined)
        .toEqual({ type: 'chara', id: variant.id });
    });
    expect(ctrl.storyEditor.state.preview?.playback?.entries.find(entry => entry.text === '第一版演出')?.performance?.layout)
      .toMatchObject({ mode: 'positioned', x: placed.performance.layout.x, y: placed.performance.layout.y });
    expect(game.registry.stories.has(story.id)).toBe(false);
    expect(game.registry.characterVariants.has(variant.id)).toBe(false);
    expect(shellBeforePreview.dataset.editorWorkspaceTemporary).toBe('true');
    click('[data-authoring-action="close-preview"]');
    expect(root.querySelector('[data-editor-workspace]')).toBe(shellBeforePreview);
    expect(shellBeforePreview.dataset.editorWorkspaceTemporary).toBe('false');
    expect(ctrl.browseInstances.activeId).toBe(beforePreview);
    expect(ctrl.workbench.activeExplorerType).toBe(explorerBeforePreview);
    click('[data-editor-action="add-working-click"]');
    const clickId = ctrl.storyEditor.state.selectedNodeId;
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
  const copy = await game.openPackWorkingCopy(edit.id);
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
    ctrl.resumeInit('base:init:schale_office'); game.tick();
    expect(ctrl.storyEditor.openFromExplorer({ kind: 'story', id: story.id }, `pack:${edit.id}`)).toBe(true);
    ctrl.flushUIUpdates();
    click('[data-editor-action="add-working-transfer"]');
    const transferId = ctrl.storyEditor.state.selectedNodeId!;
    await select(['transfer', 'storyId'], targetStory.id);
    await select(['transfer', 'mode'], 'insert');
    expect(definition().nodes).toContainEqual({ id: transferId, type: 'transfer', transfer: { storyId: targetStory.id, mode: 'insert' } });
    await vi.waitFor(() => expect(root.querySelector(`[data-editor-node="${transferId}"] [data-editor-target-source]`)?.textContent)
      .toContain(targetStory.name));
    click(`[data-editor-node="${transferId}"] [data-editor-target-source]`);
    expect(ctrl.storyEditor.state.target?.id).toBe(targetStory.id);
    expect(ctrl.storyEditor.openFromExplorer({ kind: 'story', id: story.id }, `pack:${edit.id}`)).toBe(true);
    ctrl.flushUIUpdates();

    click('[data-editor-action="add-working-moveToArea"]');
    const moveId = ctrl.storyEditor.state.selectedNodeId!;
    await select(['areaId'], targetArea.id);
    expect(root.querySelector(`[data-editor-node="${moveId}"]`)?.textContent).toContain(targetArea.name);
    click('[data-column-action="story-editor-node-type:moveToCharaspace"]');
    await select(['characterId'], targetVariant.id);
    expect(definition().nodes).toContainEqual({ id: moveId, type: 'moveToCharaspace', characterId: targetVariant.id });
    expect(root.querySelector(`[data-editor-node="${moveId}"]`)?.textContent).toContain(targetVariant.displayName);
    expect(definition().stages).toEqual(story.value.stages);
    game.workingCopies.undo(edit.id);
    game.workingCopies.undo(edit.id);
    expect(definition().nodes).toContainEqual({ id: moveId, type: 'moveToArea', areaId: targetArea.id });
    ctrl.flushUIUpdates();
    click('[data-editor-action="add-working-moveToCharaspace"]');
    const charaId = ctrl.storyEditor.state.selectedNodeId!;
    await select(['characterId'], targetVariant.id);
    expect(definition().nodes).toContainEqual({ id: charaId, type: 'moveToCharaspace', characterId: targetVariant.id });

    const removed = changeWorkingDefinitions(game.workingCopies, edit.id, latest().revision, [
      { kind: 'remove', path: content.path, table: 'stories', id: targetStory.id },
    ]);
    await workingCopyModule.readWorkingProject(removed);
    await vi.waitFor(() => expect(ctrl.authoringProjectIndex()?.referenceDiagnostics()).toContainEqual(expect.objectContaining({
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
    ctrl.resumeInit('base:init:schale_office'); game.tick();
    const spot = [...game.registry.spots.values()][0]!;
    expect(ctrl.openWorldResource({ kind: 'spot', id: spot.id }, true)).toBe(true);
    click('[data-working-definitions]');
    click('[data-modal-action="generated"]', document);
    await vi.waitFor(() => expect(document.querySelector('[data-working-field="name"]')).not.toBeNull());
    ctrl.modal.close();
    const story = [...game.registry.stories.values()].find(row => row.nodes.some(node => node.type === 'talklet'))!;
    const originalStages = structuredClone(story.stages);
    expect(ctrl.storyEditor.openFromExplorer({ kind: 'story', id: story.id }, `pack:${edit.id}`)).toBe(true);
    ctrl.flushUIUpdates();
    await vi.waitFor(() => expect(ctrl.storyEditor.state.sourceWarning).not.toBe('正在读取当前工作文件。'));
    click('[data-editor-action="info"]'); ctrl.flushUIUpdates();
    click('[data-editor-action="add-working-operation"]');
    ctrl.flushUIUpdates();
    const operationId = ctrl.storyEditor.state.selectedNodeId!;
    await workingCopyModule.readWorkingProject(game.workingCopies.get(edit.id)!);
    ctrl.flushUIUpdates();
    let row = workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories']).flatMap(file => file.rows).find(item => item.id === story.id)!;
    let workingStory = row.value as unknown as typeof story;
    const operation = workingStory.nodes.find(node => node.id === operationId)!;
    expect(operation).toMatchObject({ type: 'operation' });
    expect(root.querySelector(`[data-story-node-properties="${operationId}"]`)).not.toBeNull();
    await vi.waitFor(() => expect(root.querySelector(`[data-story-node-properties="${operationId}"]`)).not.toBeNull());
    expect(workingStory.stages).toEqual(originalStages);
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
    expect(addEffects.disabled, JSON.stringify({ working: Boolean(game.workingCopies.get(edit.id)), storageBlocked: ctrl.storyEditor.state.storageBlocked,
      selected: ctrl.storyEditor.state.selectedNodeId, path: addEffects.dataset.storyRowPath })).toBe(false);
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
    expect(workingStory.stages).toEqual(originalStages);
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

it('reports candidate resume failure without reloading the old runtime', async () => {
  const { game, library } = createAppRuntimeWithLibrary();
  const store = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  await library.restore(store);
  await game.workingCopies.restore(store);
  loadDefaultDatapack(game);
  expect(game.inits.resumeInit('base:init:schale_office')).toBe(true);
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'rollback-stage').pack;
  const configuration = { enabledIds: [edit.id], order: library.configuration().order };
  const configured = game.applyPackConfiguration(configuration);
  expect(configured.ok).toBe(true);
  await configured.persistence;
  const copy = await game.openPackWorkingCopy(edit.id);
  const spot = workingDefinitionFiles(copy, ['spots'])[0].rows[0];
  changeWorkingDefinitions(game.workingCopies, edit.id, copy.revision, [{ kind: 'field', path: 'content.json', table: 'spots',
    id: spot.id, field: 'name', raw: 'candidate', asText: true }]);
  const oldRegistry = game.registry;
  const oldState = game.state;
  const load = vi.spyOn(GameInstance.prototype, 'load').mockImplementation(function(this: GameInstance) {
    expect(this.registry).not.toBe(oldRegistry);
    throw new Error('load failure injected');
  });
  try {
    const result = await game.applyWorkspaceConfiguration(configuration);
    expect(result).toMatchObject({ ok: false, phase: 'resume-current-test', resumeIncompatible: true });
    expect(result.message).toContain('load failure injected');
    expect(load).toHaveBeenCalledTimes(1);
    expect(game.registry).toBe(oldRegistry);
    expect(game.state).toBe(oldState);
    expect(game.getAppliedWorkingRevision(edit.id)).toBeUndefined();
  } finally { load.mockRestore(); game.dispose(); }
}, 20_000);

it('pins both enabled packs before saving and boots the last whole combination after a failed application', async () => {
  let snapshot: PackManagerSnapshot | null = null;
  const working = new Map<string, PackWorkingCopy>();
  const saveWorkingCopy = vi.fn(async (copy: PackWorkingCopy) => { working.set(copy.recordId, structuredClone(copy)); });
  const save = vi.fn(async (next: PackManagerSnapshot) => { snapshot = structuredClone(next); });
  const store = { load: async () => snapshot && structuredClone(snapshot), save, clear: async () => {},
    loadWorkingCopies: async () => structuredClone([...working.values()]), saveWorkingCopy };
  const { game, library } = createAppRuntimeWithLibrary();
  const restarted = createAppRuntimeWithLibrary();
  try {
    await library.restore(store);
    await game.workingCopies.restore(store);
    loadDefaultDatapack(game);
    expect(game.inits.resumeInit('base:init:schale_office')).toBe(true);
    const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
    const gameplay = library.listPacks().find(pack => pack.manifest.modName === 'gameplay-b')!;
    const originalDigests = [storedPackContentDigest(base), storedPackContentDigest(gameplay)];
    const baseEdit = library.createEditingPack(base.id, undefined, 'dev').pack;
    const gameplayEdit = library.createEditingPack(gameplay.id, undefined, 'dev').pack;
    const enabledIds = [baseEdit.id, gameplayEdit.id];
    const configuration = { enabledIds, order: library.configuration().order };
    const baseCopy = await game.openPackWorkingCopy(baseEdit.id);
    const gameplayCopy = await game.openPackWorkingCopy(gameplayEdit.id);
    const spot = workingDefinitionFiles(baseCopy, ['spots'])[0].rows[0];
    const gameplaySpot = workingDefinitionFiles(gameplayCopy, ['spots'])[0].rows[0];
    const changeSpot = (recordId: string, spotId: string, name: string) => changeWorkingDefinitions(game.workingCopies, recordId,
      game.workingCopies.get(recordId)!.revision, [{ kind: 'field', table: 'spots', path: 'content.json',
        id: spotId, field: 'name', raw: JSON.stringify(name) }]);
    const frozen = changeSpot(baseEdit.id, spot.id, '本次固定的版本');
    const gameplayRevision = changeSpot(gameplayEdit.id, gameplaySpot.id, '本次组合的依赖包');
    let release!: () => void;
    saveWorkingCopy.mockImplementationOnce(copy => new Promise(resolve => {
      release = () => { working.set(copy.recordId, structuredClone(copy)); resolve(); };
    }));
    game.beginWorkspaceAuthoring();
    const applying = game.applyWorkspaceConfiguration(configuration);
    await vi.waitFor(() => expect(release).toBeTypeOf('function'));
    const next = changeSpot(baseEdit.id, spot.id, '只留在工作文件的新版本');
    const nextGameplay = changeSpot(gameplayEdit.id, gameplaySpot.id, '依赖包的下次应用版本');
    const savedNext = game.workingCopies.flush(next);
    const savedNextGameplay = game.workingCopies.flush(nextGameplay);
    enabledIds.splice(1, 1);
    release();
    const result = await applying;
    expect(result.ok, result.message).toBe(true);
    await Promise.all([savedNext, savedNextGameplay]);
    game.endWorkspaceAuthoring();
    const applied = library.getLastApplied()!;
    expect(applied.packs.map(pack => pack.id)).toEqual([baseEdit.id, gameplayEdit.id]);
    expect(applied.packs[1].manifest.dependencies).toEqual(['base']);
    expect(applied.packs.every(pack => pack.contentDigest === storedPackContentDigest(pack))).toBe(true);
    expect(applied.workingRevisions).toEqual({ [baseEdit.id]: frozen.revision, [gameplayEdit.id]: gameplayRevision.revision });
    expect(game.registry.spots.get(spot.id)?.name).toBe('本次固定的版本');
    expect(game.registry.spots.get(gameplaySpot.id)?.name).toBe('本次组合的依赖包');
    expect(game.workingCopies.savedRevision(baseEdit.id)).toBe(next.revision);

    const publishedRevision = game.getRunningPackRevision();
    const publishedSources = game.getRunningPackSources();
    let rejectPublication!: (error: Error) => void;
    save.mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectPublication = reject; }));
    const failedPublication = game.applyWorkspaceConfiguration({ enabledIds: [base.id], order: library.configuration().order });
    await vi.waitFor(() => expect(rejectPublication).toBeTypeOf('function'));
    expect(game.isPackInteractionBlocked()).toBe(true);
    expect(game.getRunningPackRevision()).toBe(publishedRevision);
    expect(game.getRunningPackSources()).toBe(publishedSources);
    expect(game.getRunningPackId('base')).toBe(baseEdit.id);
    expect(game.getRunningPackId('gameplay-b')).toBe(gameplayEdit.id);
    rejectPublication(new Error('应用记录写入失败'));
    expect(await failedPublication).toMatchObject({ ok: false,
      phase: 'record-applied-version', message: '应用记录写入失败' });
    expect(game.isPackInteractionBlocked()).toBe(false);
    expect(game.getRunningPackRevision()).toBe(publishedRevision);
    expect(library.getLastApplied()).toBe(applied);
    expect(game.registry.spots.get(spot.id)?.name).toBe('本次固定的版本');
    expect(game.registry.spots.get(gameplaySpot.id)?.name).toBe('本次组合的依赖包');
    expect(game.getRunningPackId('gameplay-b')).toBe(gameplayEdit.id);
    expect([storedPackContentDigest(base), storedPackContentDigest(gameplay)]).toEqual(originalDigests);

    await restarted.library.restore(store);
    await restarted.game.workingCopies.restore(store);
    loadDefaultDatapack(restarted.game);
    expect(restarted.game.registry.spots.get(spot.id)?.name).toBe('本次固定的版本');
    expect(restarted.game.registry.spots.get(gameplaySpot.id)?.name).toBe('本次组合的依赖包');
    expect(restarted.game.getRunningPackId('gameplay-b')).toBe(gameplayEdit.id);
    expect(restarted.game.workingCopies.get(baseEdit.id)?.changes).toEqual(next.changes);
    expect(restarted.game.workingCopies.get(gameplayEdit.id)?.changes).toEqual(nextGameplay.changes);
  } finally {
    restarted.game.dispose();
    game.dispose();
  }
}, 20_000);

it('requires fresh confirmation for a disabled pack save failure and retains its unsaved file after returning', async () => {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const root = document.body.appendChild(document.createElement('div'));
  const controller = new UIController(game, root, undefined, configuration);
  const store = { load: async () => null, save: vi.fn(async () => {}), clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: vi.fn(async (_copy: PackWorkingCopy) => {}) };
  try {
    await library.restore(store);
    await game.workingCopies.restore(store);
    loadDefaultDatapack(game);
    const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
    const edit = library.createEditingPack(base.id, undefined, 'dev').pack;
    await game.openPackWorkingCopy(edit.id);
    controller.openWorldBrowser(true);
    game.workingCopies.edit(edit.id, 'content.json', '{');
    store.saveWorkingCopy.mockRejectedValue(new Error('存储暂不可用'));
    const button = '[data-modal-action="continue-with-unsaved-packs"]';
    controller.closeEditorWorkspace();
    await vi.waitFor(() => expect(document.querySelector(button)).not.toBeNull());
    expect(document.querySelector('[data-workbench-apply-failure]')?.textContent).toContain('保存工作文件');
    expect(document.querySelector('[data-workbench-revisions]')?.textContent).toContain('当前编辑有待保存输入 · 已保存文件 r0 · 尚未成功运行');
    expect(controller.workbench.isOpen).toBe(true);
    const originalConfirm = document.querySelector<HTMLButtonElement>(button)!;
    const latest = game.workingCopies.edit(edit.id, 'content.json', '{{');
    originalConfirm.click();
    await vi.waitFor(() => {
      expect(document.querySelector(button)).not.toBeNull();
      expect(document.querySelector(button)).not.toBe(originalConfirm);
    });
    expect(controller.workbench.isOpen).toBe(true);
    document.querySelector<HTMLButtonElement>(button)!.click();
    await vi.waitFor(() => expect(controller.workbench.isOpen).toBe(false));
    expect(game.getRunningPackId('base')).toBe(base.id);
    expect(game.workingCopies.savedRevision(edit.id)).toBe(0);
    controller.openWorldBrowser(true);
    expect(game.workingCopies.get(edit.id)).toBe(latest);
    store.saveWorkingCopy.mockResolvedValue(undefined);
    controller.closeEditorWorkspace();
    await vi.waitFor(() => expect(controller.workbench.isOpen).toBe(false));
    expect(game.workingCopies.savedRevision(edit.id)).toBe(latest.revision);
  } finally { controller.destroy(); game.dispose(); }
}, 20_000);

it('keeps the authoring session open when the workspace apply capability is unavailable', () => {
  const { game, controller } = app();
  try {
    controller.openWorldBrowser(true);
    vi.spyOn(controller, 'workbenchContentRuntime', 'get').mockReturnValue(undefined);
    controller.closeEditorWorkspace();
    expect(controller.workbench.isOpen).toBe(true);
    expect(document.body.textContent).toContain('当前运行环境缺少工作文件应用能力');
  } finally { controller.destroy(); game.dispose(); }
});

it('auto-saves real World and Story fields, applies on Workbench exit and boots the exact applied version', async () => {
  let snapshot: PackManagerSnapshot | null = null;
  let failNextSnapshot = false;
  let failWorkingSave = false;
  const working = new Map<string, PackWorkingCopy>();
  const store = {
    load: async () => snapshot && structuredClone(snapshot),
    save: async (next: PackManagerSnapshot) => {
      if (failNextSnapshot) { failNextSnapshot = false; throw new Error('本机应用记录写入失败'); }
      snapshot = structuredClone(next);
    },
    clear: async () => { snapshot = null; },
    loadWorkingCopies: async () => structuredClone([...working.values()]),
    saveWorkingCopy: async (copy: PackWorkingCopy) => {
      if (failWorkingSave) throw new Error('工作文件存储不可用');
      working.set(copy.originalId, structuredClone(copy));
    },
  };
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const root = document.body.appendChild(document.createElement('div'));
  await library.restore(store);
  await game.workingCopies.restore(store);
  const current = library.configuration();
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'dev').pack;
  const baseFileInput = storedPackContentDigest(base);
  const editingBaseline = storedPackContentDigest(edit);
  const configured = game.applyPackConfiguration({
    enabledIds: current.enabledIds.map(id => id === base.id ? edit.id : id),
    order: library.configuration().order,
  });
  expect(configured.ok).toBe(true);
  await configured.persistence;
  const ctrl = new UIController(game, root, undefined, configuration);
  const click = (selector: string, scope: ParentNode = root) => {
    const button = scope.querySelector<HTMLButtonElement>(selector);
    expect(button, selector).not.toBeNull();
    button!.click();
  };
  const spot = [...game.registry.spots.values()][0];
  const story = [...game.registry.stories.values()].find(row => row.nodes.some(node => node.type === 'talklet')
    && row.nodes.some(node => node.type === 'click' && node.interaction.kind === 'button'))!;
  const storyNode = story.nodes.find(node => node.type === 'talklet')!;
  const buttonNode = story.nodes.find(node => node.type === 'click' && node.interaction.kind === 'button')!;
  const name = '文件工作版本验收';
  let restarted: ReturnType<typeof createAppRuntimeWithLibrary> | undefined;
  try {
    ctrl.resumeInit('base:init:schale_office');
    expect(game.state.activeInit).toBe('base:init:schale_office');
    game.tick();
    const beforeTesting = game.state.totalFrames;
    expect(ctrl.openWorldResource({ kind: 'spot', id: spot.id }, true)).toBe(true);
    click('[data-working-definitions]');
    click('[data-modal-action="generated"]', document);
    await vi.waitFor(() => expect(document.querySelector('[data-working-field="name"]')).not.toBeNull());
    ctrl.modal.close();
    const field = root.querySelector<HTMLInputElement>('[data-ias-working-field="name"]')!;
    expect(field).not.toBeNull();
    field.value = name;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await vi.waitFor(() => expect(game.workingCopies.savedRevision(edit.id)).toBe(1));
    expect(game.registry.spots.get(spot.id)?.name).toBe(spot.name);
    expect(game.openEditingPack(edit.id).ok).toBe(false);
    expect(ctrl.storyEditor.openFromExplorer({ kind: 'story', id: story.id }, `pack:${edit.id}`),
      JSON.stringify({ active: ctrl.browseInstances.active?.providerKey, storyTarget: ctrl.storyEditor.state.target,
        source: ctrl.storyEditor.state.sourceSelection, warning: ctrl.storyEditor.state.sourceWarning })).toBe(true);
    click('[data-editor-action="info"]');
    ctrl.flushUIUpdates();
    const storyName = root.querySelector<HTMLInputElement>('[data-story-working-field="name"]')!;
    expect(storyName).not.toBeNull();
    expect(storyName.value).toBe(story.name);
    storyName.value = 'Story 工作版本验收';
    storyName.focus();
    storyName.dispatchEvent(new Event('input', { bubbles: true }));
    expect(game.registry.stories.get(story.id)?.name).toBe(story.name);
    const noDraftSelection = vi.spyOn(configuration, 'read').mockReturnValue(undefined);
    failWorkingSave = true;
    ctrl.closeEditorWorkspace();
    await vi.waitFor(() => expect(document.querySelector('[data-modal-action="use-previous"]')).not.toBeNull());
    expect(document.querySelector('[data-workbench-apply-failure]')?.textContent).toContain('保存工作文件');
    expect(ctrl.workbench.isOpen).toBe(true);
    expect(game.workingCopies.savedRevision(edit.id)).toBe(1);
    expect(game.registry.stories.get(story.id)?.name).toBe(story.name);
    failWorkingSave = false;
    const beforeApply = game.getRunningPackRevision();
    ctrl.closeEditorWorkspace();
    await vi.waitFor(() => expect(ctrl.workbench.isOpen).toBe(false));
    expect([...document.querySelectorAll('.toast-progress-result.toast-success')].at(-1)?.textContent)
      .toContain('已保存文件 r2 · 上次成功运行 r2 · 已保存文件与运行内容一致');
    noDraftSelection.mockRestore();
    expect(game.registry.spots.get(spot.id)?.name).toBe(name);
    expect(game.getAppliedWorkingRevision(edit.id)).toBe(2);
    expect(game.registry.stories.get(story.id)?.name).toBe(storyName.value);
    expect(game.getRunningPackRevision()).toBe(beforeApply + 1);
    expect(game.state.activeInit).toBe('base:init:schale_office');
    expect(game.state.totalFrames).toBe(beforeTesting);
    const unchanged = game.getRunningPackRevision();

    ctrl.openWorldBrowser(true);
    click('[data-editor-work-type="pack-management"]');
    click(`[data-pack-select="${edit.id}"]`);
    click('[data-pack-working-files]');
    await vi.waitFor(() => expect(document.querySelector('[data-working-text]')).not.toBeNull());
    const text = document.querySelector<HTMLTextAreaElement>('[data-working-text]')!;
    const content = JSON.parse(text.value);
    expect(content.spots.find((row: { id: string }) => row.id === spot.id).name).toBe(name);
    ctrl.modal.close();
    ctrl.closeEditorWorkspace();
    expect(game.getRunningPackRevision()).toBe(unchanged);

    const second = game.workingCopies.edit(edit.id, 'content.json', JSON.stringify({
      ...content, spots: content.spots.map((row: { id: string; name: string }) => row.id === spot.id
        ? { ...row, name: '应用落盘失败时不生效' } : row),
    }));
    await game.workingCopies.flush(second);
    failNextSnapshot = true;
    const rejected = await game.applyWorkspaceConfiguration(library.configuration());
    expect(rejected).toMatchObject({ ok: false, message: '本机应用记录写入失败' });
    expect(game.registry.spots.get(spot.id)?.name).toBe(name);
    expect(game.getAppliedWorkingRevision(edit.id)).toBe(2);

    const invalid = game.workingCopies.edit(edit.id, 'content.json', '{');
    await game.workingCopies.flush(invalid);
    ctrl.openWorldBrowser(true);
    ctrl.closeEditorWorkspace();
    await vi.waitFor(() => expect(document.querySelector('[data-modal-action="use-previous"]')).not.toBeNull());
    expect(document.querySelector('[data-workbench-apply-failure]')?.textContent).toContain('构建候选版本');
    expect(game.registry.spots.get(spot.id)?.name).toBe(name);
    click('[data-modal-action="use-previous"]', document);

    restarted = createAppRuntimeWithLibrary();
    await restarted.library.restore(store);
    await restarted.game.workingCopies.restore(store);
    loadDefaultDatapack(restarted.game);
    expect(restarted.game.getRunningPackId('base')).toBe(edit.id);
    expect(restarted.game.registry.spots.get(spot.id)?.name).toBe(name);
    expect(restarted.game.workingCopies.get(edit.id)?.changes['content.json']).toBe('{');
    expect(restarted.game.getAppliedWorkingRevision(edit.id)).toBe(2);
    expect(restarted.game.registry.stories.get(story.id)?.name).toBe(storyName.value);
    const pinned = restarted.library.getLastApplied()!;
    const corrupt = vi.spyOn(restarted.library, 'getLastApplied').mockReturnValue({ ...pinned,
      packs: pinned.packs.map(pack => pack.id === edit.id ? { ...pack, contentDigest: 'damaged' } : pack) });
    expect(() => loadDefaultDatapack(restarted!.game)).toThrow('无法恢复上次应用的数据包');
    expect(restarted.game.registry.spots.get(spot.id)?.name).toBe(name);
    corrupt.mockRestore();
    restarted.game.workingCopies.edit(edit.id, 'content.json', '{{');
    const undone = restarted.game.workingCopies.undo(edit.id)!;
    await restarted.game.workingCopies.flush(undone.copy);
    expect(undone.copy.changes['content.json']).toBe('{');

    const newTestCopy = game.workingCopies.edit(edit.id, 'content.json', second.changes['content.json']);
    await game.workingCopies.flush(newTestCopy);
    const load = vi.spyOn(GameInstance.prototype, 'load').mockImplementationOnce(() => { throw new Error('测试会话回执不可恢复'); });
    ctrl.openWorldBrowser(true);
    ctrl.closeEditorWorkspace();
    await vi.waitFor(() => expect(document.querySelector('[data-modal-action="start-new-test"]'), document.body.textContent?.slice(-2500)).not.toBeNull());
    expect(game.registry.spots.get(spot.id)?.name).toBe(name);
    expect(game.state.activeInit).toBe('base:init:schale_office');
    const priorLoads = load.mock.calls.length;
    click('[data-modal-action="start-new-test"]', document);
    await vi.waitFor(() => expect(ctrl.workbench.isOpen).toBe(false));
    expect(load).toHaveBeenCalledTimes(priorLoads);
    load.mockRestore();
    expect(game.getAppliedWorkingRevision(edit.id)).toBe(newTestCopy.revision);
    expect(game.registry.spots.get(spot.id)?.name).toBe('应用落盘失败时不生效');
    expect(game.state.activeInit).toBeFalsy();
    expect(ctrl.started).toBe(false);
    expect(root.querySelector('.selector-shell')).not.toBeNull();
    const resultWithGameplay = game.devLog.getEntries().find(entry => entry.message.includes('准备及校验'))?.message;
    expect(resultWithGameplay).toContain('2 个包');
    ctrl.resumeInit('base:init:schale_office');
    const withGameplay = library.configuration();
    expect(await game.applyWorkspaceConfiguration({ ...withGameplay,
      enabledIds: withGameplay.enabledIds.filter(id => !id.startsWith('gameplay-b@')) })).toMatchObject({ ok: true });
    expect(game.state.activeInit).toBe('base:init:schale_office');
    const resultBaseOnly = game.devLog.getEntries().find(entry => entry.message.includes('准备及校验'))?.message;
    expect(resultBaseOnly).toContain('1 个包');
    if (process.env.ACPROGRAM_WORKBENCH_TIMINGS) console.info('Workbench timing samples', { resultWithGameplay, resultBaseOnly });

    ctrl.openWorldBrowser(true);
    expect(ctrl.openStoryDirectoryResource({ sourceKey: `pack:${edit.id}`, initId: 'base:init:schale_office', logicalDirectoryKey: '' })).toBe(true);
    click('[data-directory-create="new"]');
    click('[data-modal-action="pack:0"]', document);
    const directoryId = root.querySelector<HTMLInputElement>('[data-directory-field="id"]')!;
    expect(directoryId).not.toBeNull();
    expect(root.querySelector('[data-directory-field="title"]')).toBeNull();
    directoryId.value = 'working_directory';
    directoryId.dispatchEvent(new Event('input', { bubbles: true }));
    click('[data-directory-action="save"]');
    const workingDirectoryId = 'base:story-directory:working_directory';
    const directoryTitle = root.querySelector<HTMLInputElement>('[data-directory-field="title"]')!;
    expect(directoryTitle?.value).toBe(directoryId.value);
    directoryTitle.value = '工作文件目录';
    directoryTitle.dispatchEvent(new Event('input', { bubbles: true }));
    const directoryCopy = game.workingCopies.get(edit.id)!;
    expect(workingDefinitionFiles(directoryCopy, ['storyDirectories']).flatMap(file => file.rows))
      .toContainEqual(expect.objectContaining({ id: workingDirectoryId, value: expect.objectContaining({ title: '工作文件目录' }) }));
    const directoryDescription = root.querySelector<HTMLTextAreaElement>('[data-directory-field="description"]')!;
    expect(directoryDescription).not.toBeNull();
    directoryDescription.value = '目录资料自动保存';
    directoryDescription.dispatchEvent(new Event('input', { bubbles: true }));
    const updatedDirectory = game.workingCopies.get(edit.id)!;
    await vi.waitFor(() => expect(game.workingCopies.savedRevision(edit.id)).toBe(updatedDirectory.revision));
    expect(workingDefinitionFiles(updatedDirectory, ['storyDirectories']).flatMap(file => file.rows))
      .toContainEqual(expect.objectContaining({ id: workingDirectoryId, value: expect.objectContaining({ description: directoryDescription.value }) }));
    expect(game.getPackRecord(edit.id)?.datapack.storyDirectories?.some(row => row.id === workingDirectoryId)).not.toBe(true);
    expect(game.registry.storyDirectories.has(workingDirectoryId)).toBe(false);
    await vi.waitFor(() => expect(ctrl.storyEditor.openFromExplorer({ kind: 'story', id: story.id }, `pack:${edit.id}`)).toBe(true));
    const canvasNode = `[data-editor-node="${storyNode.id}"]`;
    click(canvasNode);
    ctrl.flushUIUpdates();
    const storyCopy = game.workingCopies.get(edit.id)!;
    const storyFile = workingDefinitionFiles(storyCopy, ['stories']).find(file => file.rows.some(row => row.id === story.id))!;
    const nodeField = { kind: 'field', table: 'stories', path: storyFile.path, id: story.id, field: 'nodes' } as const;
    const pendingStory = changeWorkingDefinitions(game.workingCopies, edit.id, storyCopy.revision, [{ ...nodeField, raw: '[' }]);
    ctrl.flushUIUpdates();
    expect(root.querySelector<HTMLTextAreaElement>('[data-story-body-node]')?.readOnly,
      JSON.stringify({ target: ctrl.storyEditor.state.target, selection: ctrl.storyEditor.state.sourceSelection,
        warning: ctrl.storyEditor.state.sourceWarning, readonly: ctrl.storyEditor.state.readOnlyReason })).toBe(true);
    expect(root.querySelector('[data-story-working-node-body]')).toBeNull();
    expect(pendingStory.fieldInputs).toContainEqual(expect.objectContaining({ field: 'nodes', raw: '[' }));
    changeWorkingDefinitions(game.workingCopies, edit.id, pendingStory.revision, [
      { ...nodeField, raw: JSON.stringify(storyFile.rows.find(row => row.id === story.id)?.value.nodes) },
    ]);
    ctrl.flushUIUpdates();
    const body = root.querySelector<HTMLTextAreaElement>('[data-story-working-node-body]')!;
    expect(body?.value).toBe(storyNode.content.text);
    body.value = 'Canvas 正文工作版本验收';
    body.dispatchEvent(new Event('input', { bubbles: true }));
    ctrl.flushUIUpdates();
    expect(root.querySelector(canvasNode)?.textContent).toContain(body.value);
    expect(game.registry.stories.get(story.id)?.nodes.find(node => node.id === storyNode.id)).toEqual(storyNode);
    const file = workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories'])
      .flatMap(file => file.rows).find(row => row.id === story.id)!;
    expect(file.value.nodes).toContainEqual({ ...storyNode, content: { ...storyNode.content, text: body.value } });
    const workingStory = () => workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories'])
      .flatMap(item => item.rows).find(row => row.id === story.id)!.value;
    const position = story.nodes.findIndex(node => node.id === storyNode.id);
    const sourceNode = root.querySelector<HTMLElement>(canvasNode)!;
    const transfer = new DataTransfer();
    const drag = (target: HTMLElement, type: string) => {
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(event, 'dataTransfer', { value: transfer });
      target.dispatchEvent(event);
    };
    const anchor = position === story.nodes.length - 1
      ? root.querySelector<HTMLElement>('[data-story-insertion-before]')!
      : root.querySelector<HTMLElement>('[data-story-insertion-end]')!;
    expect(sourceNode.getAttribute('draggable')).toBe('true');
    drag(sourceNode, 'dragstart');
    drag(anchor, 'dragover');
    drag(anchor, 'drop');
    drag(sourceNode, 'dragend');
    const dragDestination = position === story.nodes.length - 1 ? 0 : story.nodes.length - 1;
    expect((workingStory().nodes as { id: string }[])[dragDestination].id).toBe(storyNode.id);
    expect(game.workingCopies.undo(edit.id)).toBeDefined();
    ctrl.flushUIUpdates();
    const destination = position === 0 ? 1 : position - 1;
    click(`[data-editor-action="${position === 0 ? 'down' : 'up'}"]`);
    ctrl.flushUIUpdates();
    expect((workingStory().nodes as { id: string }[])[destination].id).toBe(storyNode.id);
    click('[data-editor-action="delete-node"]');
    ctrl.flushUIUpdates();
    expect(root.querySelector(canvasNode)).toBeNull();
    expect(workingStory().nodes).not.toContainEqual(expect.objectContaining({ id: storyNode.id }));
    if (story.nodes.filter(node => 'stageId' in node && node.stageId === storyNode.stageId).length === 1) {
      expect(workingStory().stages).not.toHaveProperty(storyNode.stageId);
    }
    expect(game.registry.stories.get(story.id)?.nodes[position]).toEqual(storyNode);
    expect(game.workingCopies.undo(edit.id)).toBeDefined();
    expect(game.workingCopies.undo(edit.id)).toBeDefined();
    ctrl.flushUIUpdates();
    expect(root.querySelector(canvasNode)?.textContent).toContain(body.value);
    click(`[data-editor-node="${buttonNode.id}"]`);
    ctrl.flushUIUpdates();
    const buttonIndex = (workingStory().nodes as { id: string }[]).findIndex(node => node.id === buttonNode.id);
    const buttonText = root.querySelector<HTMLTextAreaElement>('[data-story-working-node-body]')!;
    const originalButtonText = buttonText.value;
    buttonText.value = '';
    buttonText.dispatchEvent(new Event('input', { bubbles: true }));
    ctrl.flushUIUpdates();
    expect(root.querySelector<HTMLTextAreaElement>('[data-story-working-node-body]')?.value).toBe('');
    expect(root.querySelector(`[data-story-issue-path="nodes[${buttonIndex}].interaction.text"]`)?.textContent).toContain('必须是非空字符串');
    expect(ordinaryClickButtonTextIssues(workingStory())).toContainEqual(expect.objectContaining({ nodeId: buttonNode.id }));
    expect(projectStoryDefinition(workingStory()).ok).toBe(false);
    expect(game.registry.stories.get(story.id)?.nodes.find(node => node.id === buttonNode.id)).toEqual(buttonNode);
    buttonText.value = originalButtonText;
    buttonText.dispatchEvent(new Event('input', { bubbles: true }));
    ctrl.flushUIUpdates();
    expect(root.querySelector(`[data-story-issue-path="nodes[${buttonIndex}].interaction.text"]`)).toBeNull();
    click('[data-story-insertion-end]');
    const workingSender = root.querySelector<HTMLSelectElement>('[data-story-working-sender]')!;
    workingSender.value = 'teacher';
    workingSender.dispatchEvent(new Event('change', { bubbles: true }));
    click('[data-editor-action="add-working-talklet"]');
    ctrl.flushUIUpdates();
    const newTalklet = (workingStory().nodes as typeof story.nodes).at(-1)!;
    expect(newTalklet).toMatchObject({ type: 'talklet', content: { kind: 'talk', speaker: '老师', text: '' } });
    const newText = root.querySelector<HTMLTextAreaElement>('[data-story-working-node-body]')!;
    expect(newText.dataset.storyBodyNode).toBe(newTalklet.id);
    newText.value = '在工作文件新建的正文';
    newText.dispatchEvent(new Event('input', { bubbles: true }));
    click('[data-editor-action="add-working-click"]');
    ctrl.flushUIUpdates();
    const newClick = (workingStory().nodes as typeof story.nodes).at(-1)!;
    expect(newClick).toMatchObject({ type: 'click', interaction: { kind: 'button', text: '继续' } });
    expect(workingStory().stages).toMatchObject({ [String('stageId' in newClick && newClick.stageId)]: { advance: 'input' } });
    click(`[data-editor-node="${newClick.id}"]`);
    ctrl.flushUIUpdates();
    const newClickIndex = (workingStory().nodes as { id: string }[]).findIndex(node => node.id === newClick.id);
    const newClickText = root.querySelector<HTMLTextAreaElement>('[data-story-working-node-body]')!;
    newClickText.value = '';
    newClickText.dispatchEvent(new Event('input', { bubbles: true }));
    expect(((workingStory().nodes as unknown[])[newClickIndex] as { interaction: { text: string } }).interaction.text).toBe('');
    expect(ordinaryClickButtonTextIssues(workingStory())).toContainEqual(expect.objectContaining({ nodeId: newClick.id }));
    newClickText.value = '修正后的新按钮';
    newClickText.dispatchEvent(new Event('input', { bubbles: true }));
    const archive = ctrl.storyEditor.directoryArchiveRequest();
    expect(archive?.target.targetPackId).toBe(edit.id);
    expect(ctrl.openStoryDirectoryResource(archive!.resource, archive!.target)).toBe(true);
    const hierarchy = root.querySelector<HTMLInputElement>('[data-directory-field="placement-hierarchy"]')!;
    expect(hierarchy).not.toBeNull();
    hierarchy.value = '工作目录/归档测试';
    hierarchy.dispatchEvent(new Event('input', { bubbles: true }));
    const archiveRevision = game.workingCopies.get(edit.id)!.revision;
    click('[data-directory-action="place-path"]');
    expect(game.workingCopies.get(edit.id)!.revision).toBe(archiveRevision);
    expect(root.textContent).toContain('新位置：工作目录/归档测试');
    click('[data-directory-action="confirm-archive"]');
    expect(workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['stories']).flatMap(file => file.rows))
      .toContainEqual(expect.objectContaining({ id: story.id, value: expect.objectContaining({ hierarchyString: '工作目录/归档测试' }) }));
    expect(game.registry.stories.get(story.id)?.hierarchyString).not.toBe('工作目录/归档测试');
    const entry = [...game.registry.storyEntries.values()].find(row => row.storyId.startsWith('base:'))!;
    expect(ctrl.storyEditor.openFromExplorer({ kind: 'entry', id: entry.id }, `pack:${edit.id}`)).toBe(true);
    ctrl.flushUIUpdates();
    const title = root.querySelector<HTMLInputElement>('[data-story-working-field="openingTitle"]')!;
    expect(title).not.toBeNull();
    title.value = '入口工作版本验收';
    title.dispatchEvent(new Event('input', { bubbles: true }));
    ctrl.flushUIUpdates();
    expect(root.querySelector('.story-editor-center')?.textContent).toContain(title.value);
    click('[data-story-working-entry-default]');
    ctrl.flushUIUpdates();
    const entryFile = workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['activeStories', 'passiveStories'])
      .flatMap(file => file.rows).find(row => row.id === entry.id)!;
    expect(entryFile.value).not.toHaveProperty('openingTitle');
    title.value = '入口工作版本验收';
    title.dispatchEvent(new Event('input', { bubbles: true }));
    expect(game.registry.storyEntries.get(entry.id)?.openingTitle).toBe(entry.openingTitle);
    ctrl.closeEditorWorkspace();
    await vi.waitFor(() => expect(ctrl.workbench.isOpen).toBe(false));
    expect(game.registry.storyDirectories.get(workingDirectoryId)?.definition.description).toBe(directoryDescription.value);
    expect(game.registry.stories.get(story.id)?.hierarchyString).toBe('工作目录/归档测试');
    expect(game.registry.stories.get(story.id)?.nodes.find(node => node.id === storyNode.id))
      .toEqual({ ...storyNode, content: { ...storyNode.content, text: body.value } });
    expect(game.registry.storyEntries.get(entry.id)?.openingTitle).toBe(title.value);

    expect(ctrl.openWorldResource({ kind: 'spot', id: spot.id }, true)).toBe(true);
    const maxLevel = root.querySelector<HTMLInputElement>('[data-ias-working-field="maxLevel"]')!;
    const originalLevel = game.registry.spots.get(spot.id)?.maxLevel;
    expect(maxLevel).not.toBeNull();
    maxLevel.value = '-';
    maxLevel.dispatchEvent(new Event('input', { bubbles: true }));
    const tagFields = () => [...root.querySelectorAll<HTMLInputElement>('[data-runtime-collection="tag-list"] [data-runtime-collection-input]')];
    click('[data-runtime-collection="tag-list"] [data-runtime-collection-add]');
    expect(game.workingCopies.get(edit.id)?.fieldInputs).toContainEqual(expect.objectContaining({ field: 'tags' }));
    const tag = tagFields().at(-1)!;
    tag.value = 'editor/';
    tag.dispatchEvent(new Event('input', { bubbles: true }));
    const partial = game.workingCopies.get(edit.id)!;
    await vi.waitFor(() => expect(working.get(base.id)?.revision).toBe(partial.revision));
    expect(working.get(base.id)?.fieldInputs).toContainEqual(expect.objectContaining({ id: spot.id, field: 'maxLevel', raw: '-' }));
    const retainedTags = working.get(base.id)?.fieldInputs?.find(input => input.field === 'tags');
    expect(JSON.parse(retainedTags?.raw ?? '[]')).toContain('editor/');
    ctrl.closeEditorWorkspace();
    await vi.waitFor(() => expect(document.querySelector('[data-modal-action="use-previous"]')).not.toBeNull());
    expect(ctrl.workbench.isOpen).toBe(true);
    expect(game.registry.spots.get(spot.id)?.maxLevel).toBe(originalLevel);
    click('[data-modal-action="use-previous"]', document);
    expect(ctrl.openWorldResource({ kind: 'spot', id: spot.id }, true)).toBe(true);
    const restoredLevel = root.querySelector<HTMLInputElement>('[data-ias-working-field="maxLevel"]')!;
    expect(restoredLevel.value).toBe('-');
    const restoredTag = tagFields().at(-1)!;
    expect(restoredTag.value).toBe('editor/');
    restoredTag.value = 'editor/workbench';
    restoredTag.dispatchEvent(new Event('input', { bubbles: true }));
    restoredLevel.value = '99';
    restoredLevel.dispatchEvent(new Event('input', { bubbles: true }));
    ctrl.closeEditorWorkspace();
    await vi.waitFor(() => expect(ctrl.workbench.isOpen).toBe(false));
    expect(game.registry.spots.get(spot.id)?.maxLevel).toBe(99);
    expect(game.registry.spots.get(spot.id)?.tags).toContainEqual(['editor', 'workbench']);

    const area = [...game.registry.areas.values()].find(item => item.defaultSpots.length > 1)!;
    const [firstDefault, ...otherDefaults] = area.defaultSpots;
    expect(ctrl.openWorldResource({ kind: 'area', id: area.id }, true)).toBe(true);
    click('[data-ias-remove-default="0"]');
    const workingArea = () => workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['areas'])
      .flatMap(item => item.rows).find(row => row.id === area.id)!.value;
    expect(workingArea().defaultSpots).toEqual(otherDefaults);
    const addDefault = root.querySelector<HTMLSelectElement>('[data-ias-add-default]')!;
    expect(addDefault).not.toBeNull();
    addDefault.value = firstDefault;
    addDefault.dispatchEvent(new Event('change', { bubbles: true }));
    expect(workingArea().defaultSpots).toEqual([...otherDefaults, firstDefault]);
    expect(game.registry.areas.get(area.id)?.defaultSpots).toEqual(area.defaultSpots);
    ctrl.closeEditorWorkspace();
    await vi.waitFor(() => expect(ctrl.workbench.isOpen).toBe(false));
    expect(game.registry.areas.get(area.id)?.defaultSpots).toEqual([...otherDefaults, firstDefault]);
    expect(storedPackContentDigest(library.getPack(base.id)!)).toBe(baseFileInput);
    expect(storedPackContentDigest(library.getPack(edit.id)!)).toBe(editingBaseline);

    const latestBoot = createAppRuntimeWithLibrary();
    try {
      await latestBoot.library.restore(store);
      await latestBoot.game.workingCopies.restore(store);
      loadDefaultDatapack(latestBoot.game);
      expect(latestBoot.game.getAppliedWorkingRevision(edit.id)).toBe(game.getAppliedWorkingRevision(edit.id));
      expect(latestBoot.game.registry.storyEntries.get(entry.id)?.openingTitle).toBe(title.value);
      expect(latestBoot.game.registry.stories.get(story.id)?.nodes.find(node => node.id === newTalklet.id))
        .toMatchObject({ content: { text: newText.value } });
      expect(latestBoot.game.registry.stories.get(story.id)?.nodes.at(-1)).toMatchObject({
        id: newClick.id, interaction: { kind: 'button', text: '修正后的新按钮' },
      });
      expect(latestBoot.game.registry.storyDirectories.get(workingDirectoryId)?.definition.description).toBe(directoryDescription.value);
      expect(latestBoot.game.registry.spots.get(spot.id)?.maxLevel).toBe(99);
      expect(latestBoot.game.registry.spots.get(spot.id)?.tags).toContainEqual(['editor', 'workbench']);
      expect(latestBoot.game.registry.areas.get(area.id)?.defaultSpots).toEqual([...otherDefaults, firstDefault]);
    } finally { latestBoot.game.dispose(); }
  } finally {
    ctrl.destroy();
    game.dispose();
    restarted?.game.dispose();
  }
}, 20_000);

it('writes split package definitions to their owning files in one revision', async () => {
  const copy: PackWorkingCopy = { originalId: 'pack', recordId: 'editing', source: 'zip', changes: {}, revision: 0, baseline: [
    { path: 'datapack.json', content: '{}' },
    { path: 'world/ias.json', content: JSON.stringify({ inits: [{ id: 'example:init:one' }], areas: [{ id: 'example:area:one' }], spots: [{ id: 'example:spot:one' }] }) },
    { path: 'story/content.json', content: JSON.stringify({ stories: [{ id: 'example:story:one' }],
      storyDirectories: [{ id: 'example:directory:one' }], activeStories: [{ id: 'example:activestory:one', activation: { kind: 'active' } }],
      passiveStories: [{ id: 'example:passivestory:one', activation: { kind: 'random', weight: 1, repeatable: false } }] }) },
  ] };
  const copies = new PackWorkingCopies();
  const persisted: PackWorkingCopy[] = [];
  let failNextSave = false;
  await copies.restore({ loadWorkingCopies: async () => [copy], saveWorkingCopy: async value => {
    if (failNextSave) { failNextSave = false; throw new Error('store unavailable'); }
    persisted.push(structuredClone(value));
  } });
  const files = workingDefinitionFiles(copy, ['inits', 'areas', 'spots', 'stories', 'storyDirectories', 'activeStories', 'passiveStories']);
  const edits = files.flatMap(file => file.rows.map(row => ({ path: file.path, table: row.table, id: row.id,
    kind: 'field' as const, field: 'name', asText: true, raw: row.table })));
  expect(edits).toHaveLength(7);
  expect(() => changeWorkingDefinitions(copies, copy.recordId, 0, [...edits, { ...edits[0], path: 'wrong.json' }])).toThrow('找不到工作文件');
  expect(() => changeWorkingDefinitions(copies, copy.recordId, 0, [edits[0], { ...edits[1], pointer: '/areas/99' }]))
    .toThrow('无法在 world/ias.json 唯一定位');
  expect(copies.get(copy.recordId)).toBe(copy);
  const updated = changeWorkingDefinitions(copies, copy.recordId, 0, edits);
  expect(updated.revision).toBe(1);
  expect(JSON.parse(updated.changes['world/ias.json']).areas[0].name).toBe('areas');
  expect(JSON.parse(updated.changes['story/content.json']).storyDirectories[0].name).toBe('storyDirectories');
  failNextSave = true;
  await expect(copies.flush(updated)).rejects.toThrow('store unavailable');
  expect(copies.get(copy.recordId)).toBe(updated);
  expect(copies.savedRevision(copy.recordId)).toBe(0);
  await copies.flush(updated);
  expect(copies.savedRevision(copy.recordId)).toBe(1);
  expect(persisted).toHaveLength(1);
  expect(persisted[0].changes).toEqual(updated.changes);
  const undone = copies.undo(copy.recordId)!.copy;
  expect(undone.changes).toEqual({});
  expect(undone.revision).toBe(2);
  const mixed = changeWorkingDefinitions(copies, copy.recordId, undone.revision, [
    { kind: 'field', path: 'world/ias.json', table: 'areas', id: 'example:area:one', field: 'name', raw: 'Area r3', asText: true },
    { kind: 'field', path: 'world/ias.json', table: 'spots', id: 'example:spot:one', field: 'maxLevel', raw: '-', asText: false },
    { kind: 'field', path: 'story/content.json', table: 'stories', id: 'example:story:one', field: 'name', raw: 'Story r3', asText: true },
  ]);
  expect(mixed.revision).toBe(3);
  expect(mixed.fieldInputs).toContainEqual(expect.objectContaining({ path: 'world/ias.json', field: 'maxLevel', raw: '-' }));
  expect(JSON.parse(mixed.changes['world/ias.json']).areas[0].name).toBe('Area r3');
  expect(JSON.parse(mixed.changes['story/content.json']).stories[0].name).toBe('Story r3');
});

it('saves the Directory sibling order across two source files as one revision and one undo', async () => {
  const { game, configuration, library } = createAppRuntimeWithLibrary();
  const snapshots: PackWorkingCopy[] = [];
  const storage = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async (copy: PackWorkingCopy) => { snapshots.push(structuredClone(copy)); } };
  await library.restore(storage);
  loadDefaultDatapack(game);
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'split-directories').pack;
  const configurationResult = game.applyPackConfiguration({ enabledIds: library.configuration().enabledIds
    .map(id => id === base.id ? edit.id : id), order: library.configuration().order });
  expect(configurationResult.ok).toBe(true);
  await configurationResult.persistence;
  const initId = 'base:init:schale_office';
  const first = { id: 'base:story-directory:split_a', initId, title: '目录 A', order: 0 };
  const second = { id: 'base:story-directory:split_b', initId, title: '目录 B', order: 100 };
  const copy: PackWorkingCopy = { originalId: base.id, recordId: edit.id, source: 'zip', changes: {}, revision: 0,
    baseline: [
      { path: 'datapack.json', content: JSON.stringify({ ...edit.manifest, definitions: ['story/directories-a.json', 'story/directories-b.json'], order: { storyDirectories: [first.id, second.id] } }) },
      { path: 'story/directories-a.json', content: JSON.stringify({ storyDirectories: [first] }) },
      { path: 'story/directories-b.json', content: JSON.stringify({ storyDirectories: [second] }) },
    ] };
  await game.workingCopies.restore({ loadWorkingCopies: async () => [copy], saveWorkingCopy: storage.saveWorkingCopy });
  const root = document.body.appendChild(document.createElement('div'));
  let ctrl = new UIController(game, root, undefined, configuration);
  const openDirectory = () => {
    ctrl.openWorldBrowser(true);
    const runtimeStory = [...game.registry.stories.values()][0];
    expect(ctrl.storyEditor.openFromExplorer({ kind: 'story', id: runtimeStory.id }, '')).toBe(true);
    expect(ctrl.openStoryDirectoryResource({ sourceKey: `pack:${edit.id}`, initId, logicalDirectoryKey: '', ownerModName: 'base' })).toBe(true);
  };
  const click = async (selector: string) => {
    await vi.waitFor(() => expect(root.querySelector(selector), selector).not.toBeNull());
    root.querySelector<HTMLButtonElement>(selector)!.click();
    ctrl.flushUIUpdates();
  };
  try {
    openDirectory();
    const sort = '[data-directory-action="sort"]';
    const moveSecondUp = '[data-editor-placement-key="base:story-directory:split_b"] [data-editor-explorer-action="up"]';
    await click(sort);
    await click(moveSecondUp);
    expect(game.workingCopies.get(edit.id)!.revision).toBe(0);
    ctrl.destroy();
    ctrl = new UIController(game, root, undefined, configuration);
    openDirectory();
    await click('[data-directory-action="cancel-order"]');
    expect(game.workingCopies.get(edit.id)!.revision).toBe(0);
    await click(sort);
    await click(moveSecondUp);
    changeWorkingDefinitions(game.workingCopies, edit.id, 0, [
      { kind: 'field', table: 'storyDirectories', path: 'story/directories-a.json', id: first.id, field: 'description', raw: '另一标签修改', asText: true },
    ]);
    ctrl.flushUIUpdates();
    await click('[data-directory-action="cancel-stale-preview"]');
    expect(game.workingCopies.get(edit.id)!.revision).toBe(1);
    game.workingCopies.undo(edit.id);
    ctrl.flushUIUpdates();
    await click(sort);
    await click(moveSecondUp);
    await click('[data-directory-action="save-order"]');
    const updated = game.workingCopies.get(edit.id)!;
    expect(updated.revision).toBe(3);
    expect(JSON.parse(updated.changes['story/directories-a.json']).storyDirectories[0].order).toBe(100);
    expect(JSON.parse(updated.changes['story/directories-b.json']).storyDirectories[0].order).toBe(0);
    expect(game.registry.storyDirectories.has(first.id)).toBe(false);
    await vi.waitFor(() => expect(snapshots.at(-1)?.revision).toBe(3));
    expect(snapshots.filter(snapshot => snapshot.revision === 3)).toHaveLength(1);
    const undone = game.workingCopies.undo(edit.id)!.copy;
    expect(undone.revision).toBe(4);
    expect(undone.changes).toEqual({});
    expect(workingDefinitionFiles(undone, ['storyDirectories']).flatMap(file => file.rows)
      .find(row => row.id === first.id)?.value.order).toBe(0);
    expect(workingDefinitionFiles(undone, ['storyDirectories']).flatMap(file => file.rows)
      .find(row => row.id === second.id)?.value.order).toBe(100);
  } finally { ctrl.destroy(); game.dispose(); }
}, 20_000);

it('keeps generic definition add, remove, and ID edits bound to their selected working file', async () => {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const store = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  await library.restore(store);
  await game.workingCopies.restore(store);
  loadDefaultDatapack(game);
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'definition-actions').pack;
  const configured = game.applyPackConfiguration({ enabledIds: library.configuration().enabledIds.map(id => id === base.id ? edit.id : id),
    order: library.configuration().order });
  expect(configured.ok).toBe(true);
  await configured.persistence;
  const copy = await game.openPackWorkingCopy(edit.id);
  const file = workingDefinitionFiles(copy, ['spots']).find(item => item.rows.length)!;
  const spot = file.rows[0];
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game, root, undefined, configuration);
  const renamedId = spot.id + ':renamed';
  const addedId = spot.id + ':added';
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
  try {
    openPackWorkingDefinitions(ctrl, game, edit.id, 'spots', spot.id);
    await vi.waitFor(() => expect(document.querySelector<HTMLOptionElement>(`[data-working-definition-list] option[data-id="${spot.id}"]`)).not.toBeNull());
    const idField = document.querySelector<HTMLInputElement>('[data-working-field="id"]')!;
    idField.value = renamedId;
    idField.dispatchEvent(new Event('input', { bubbles: true }));
    idField.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(() => expect(document.querySelector<HTMLOptionElement>(`[data-working-definition-list] option[data-id="${renamedId}"]`)).not.toBeNull());
    const current = game.workingCopies.get(edit.id)!;
    const definition = { ...spot.value, id: addedId, name: '新增工作 Spot' };
    document.querySelector<HTMLSelectElement>('[data-working-new-path]')!.value = file.path;
    document.querySelector<HTMLSelectElement>('[data-working-new-table]')!.value = 'spots';
    document.querySelector<HTMLTextAreaElement>('[data-working-new-value]')!.value = JSON.stringify(definition);
    document.querySelector<HTMLButtonElement>('[data-working-add]')!.click();
    await vi.waitFor(() => expect(document.querySelector<HTMLOptionElement>(`[data-working-definition-list] option[data-id="${addedId}"]`)).not.toBeNull());
    const added = game.workingCopies.get(edit.id)!;
    expect(added.revision).toBe(current.revision + 1);
    expect(workingDefinitionFiles(added, ['spots']).flatMap(item => item.rows).find(row => row.id === addedId)?.value.name).toBe(definition.name);
    const list = document.querySelector<HTMLSelectElement>('[data-working-definition-list]')!;
    const addedOption = [...list.options].find(option => option.dataset.id === addedId)!;
    list.value = addedOption.value;
    list.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(() => expect(document.querySelector('[data-working-remove]')).not.toBeNull());
    document.querySelector<HTMLButtonElement>('[data-working-remove]')!.click();
    await vi.waitFor(() => expect(workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['spots']).flatMap(item => item.rows)
      .some(row => row.id === addedId)).toBe(false));
    expect(confirm).toHaveBeenCalledOnce();
    expect(workingDefinitionFiles(game.workingCopies.get(edit.id)!, ['spots']).flatMap(item => item.rows)
      .some(row => row.id === renamedId)).toBe(true);
    expect(game.registry.spots.has(renamedId)).toBe(false);
  } finally { ctrl.destroy(); game.dispose(); }
}, 20_000);

it('keeps one World tab per source and resource and can duplicate its view', () => {
  const { game, controller, click } = app();
  try {
    const init = [...game.registry.inits.values()][0];
    const area = [...game.registry.areas.values()].find(item => item.initId === init.id)!;
    const sourceKey = `pack:${game.getRunningPackId('base')}`;
    expect(controller.openWorldResource({ kind: 'init', id: init.id }, true)).toBe(true);
    const initTab = controller.browseInstances.activeId;
    expect(controller.dispatchEditorResource({ origin: 'instance-link', sourceKey,
      resource: { providerKey: 'world', kind: 'area', id: area.id, resourceKey: `area:${area.id}` } })).toBe(true);
    const areaTab = controller.browseInstances.activeId;
    expect(areaTab).not.toBe(initTab);
    expect(controller.dispatchEditorResource({ origin: 'explorer-placement', sourceKey,
      resource: { providerKey: 'world', kind: 'init', id: init.id, resourceKey: `init:${init.id}` } })).toBe(true);
    expect(controller.browseInstances.activeId).toBe(initTab);
    click('[data-editor-workspace-action="duplicate"]');
    expect(controller.browseInstances.activeId).not.toBe(initTab);
    expect(controller.browseInstances.active?.reuseKey).toBe(controller.browseInstances.get(initTab!)?.reuseKey);
    expect(controller.activateEditorBrowseInstance(areaTab!)).toBe(true);
    expect(controller.activeWorldBrowseInstance()?.state.provider.target?.id).toBe(area.id);
  } finally { controller.destroy(); game.dispose(); }
});

it('keeps the current World recovery when replacing it is cancelled, cannot save, or fails to mount', () => {
  const { game, controller, root } = app();
  try {
    const packId = game.getRunningPackId('base')!;
    const spot = [...game.registry.spots.values()].find(row => row.id.startsWith('base:'))!;
    const request = (sourceKey: string): EditorResourceOpenRequest => ({ origin: 'explorer-placement', sourceKey,
      resource: { providerKey: 'runtime-draft', kind: 'spot', id: spot.id, resourceKey: `${sourceKey}:${spot.id}`, ownerModName: 'base' } });
    const first = request('runtime-draft:a');
    const second = request('runtime-draft:b');
    const ready = vi.fn(() => true);
    const openA = vi.fn(() => true);
    const openB = vi.fn(() => true);
    vi.spyOn(runtimeEditorActions, 'prepareRuntimeEditorRecovery').mockImplementation((_controller, incoming) => ({
      item: { packId, group: 'unloaded', path: [], packLabel: 'Base',
        node: { sourceKey: incoming.sourceKey, resource: incoming.resource, label: incoming.sourceKey!, searchableText: [] } },
      prepareSwitch: ready, open: incoming.sourceKey === first.sourceKey ? openA : openB,
    }));
    expect(controller.dispatchEditorResource(first)).toBe(true);
    const original = controller.browseInstances.active;
    const detail = root.querySelector('[data-world-detail]');
    expect(controller.dispatchEditorResource(first)).toBe(true);
    expect(controller.browseInstances.activeId).toBe(original?.id);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    expect(controller.dispatchEditorResource(second)).toBe(false);
    expect(openB).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    ready.mockReturnValueOnce(false);
    expect(controller.dispatchEditorResource(second)).toBe(false);
    expect(controller.activeWorldBrowseInstance()?.state.provider.recovery?.sourceKey).toBe(first.sourceKey);
    const project = controller.createEditorWorkbenchProjection.bind(controller);
    const failMount = vi.spyOn(controller, 'createEditorWorkbenchProjection').mockImplementationOnce(ctx => {
      const next = project(ctx);
      return { ...next, frame: { ...next.frame, columns: next.frame.columns.map(column => column.slot === 'center'
        ? { ...column, bind: () => { throw new Error('恢复挂载失败'); } } : column) } };
    });
    expect(controller.dispatchEditorResource(second)).toBe(false);
    expect(controller.activeWorldBrowseInstance()?.state.provider.recovery?.sourceKey).toBe(first.sourceKey);
    expect(openB).not.toHaveBeenCalled();
    failMount.mockRestore();
    expect(controller.dispatchEditorResource(second)).toBe(true);
    expect(controller.browseInstances.activeId).toBe(original?.id);
    expect(controller.activeWorldBrowseInstance()?.state.provider.recovery?.sourceKey).toBe(second.sourceKey);
    expect(openA).toHaveBeenCalledTimes(2);
    expect(openB).toHaveBeenCalledOnce();
    expect(detail).not.toBeNull();
  } finally { controller.destroy(); game.dispose(); }
});

it.each(['button', 'middle click'])('closes a dirty background Directory using %s without remounting active Story', method => {
  const { game, controller, root, click } = app();
  try {
    const init = [...game.registry.inits.values()][0];
    expect(controller.openWorldResource({ kind: 'init', id: init.id }, true)).toBe(true);
    const worldId = controller.browseInstances.activeId;
    expect(controller.openStoryDirectoryResource({ sourceKey: '', initId: init.id, logicalDirectoryKey: '' })).toBe(true);
    const directory = controller.browseInstances.active!;
    (directory.state as StoryDirectoryBrowseState).management.working.create = 'path';
    const story = [...game.registry.stories.values()][0];
    expect(controller.storyEditor.openFromExplorer({ kind: 'story', id: story.id }, '')).toBe(true);
    const storyRecord = controller.browseInstances.active;
    const storyMount = root.querySelector('.story-editor-flow');
    expect(storyMount).not.toBeNull();
    const route = controller.panelState.workspaceNavigation;
    const prepare = vi.spyOn(controller.storyEditor, 'prepareManagedBrowseActivation');
    const confirmation = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const close = `[data-editor-workspace-action="close"][data-editor-instance="${directory.id}"]`;
    const requestClose = () => {
      if (method === 'button') { click(close); return; }
      const tab = root.querySelector(`[data-editor-tab="${directory.id}"]`)!;
      const event = new MouseEvent('auxclick', { button: 1, bubbles: true, cancelable: true });
      expect(tab.dispatchEvent(event)).toBe(false);
    };
    requestClose();
    expect(controller.browseInstances.get(directory.id)).toBe(directory);
    confirmation.mockReturnValue(true);
    requestClose();
    expect(controller.browseInstances.get(directory.id)).toBeUndefined();
    expect(controller.browseInstances.activeId).toBe(storyRecord?.id);
    expect(root.querySelector('.story-editor-flow')).toBe(storyMount);
    expect(controller.panelState.workspaceNavigation).toBe(route);
    expect(controller.browseInstances.get(worldId!)).toBeDefined();
    expect(prepare).not.toHaveBeenCalled();
  } finally { controller.destroy(); game.dispose(); }
});

it('keeps the active Story instance and its mounted document when another Story fails to mount', () => {
  const { game, controller, root } = app();
  try {
    const [first, second] = [...game.registry.stories.values()];
    controller.openWorldBrowser(true);
    expect(controller.storyEditor.openFromExplorer({ kind: 'story', id: first.id }, '')).toBe(true);
    const before = controller.browseInstances.captureTransition();
    const mounted = root.querySelector('.story-editor-flow');
    expect(mounted).not.toBeNull();
    const render = controller.createEditorWorkbenchProjection.bind(controller);
    const failMount = vi.spyOn(controller, 'createEditorWorkbenchProjection').mockImplementationOnce(ctx => {
      const next = render(ctx);
      return { ...next, frame: { ...next.frame, columns: next.frame.columns.map(column => column.slot === 'center'
        ? { ...column, bindingKey: `${column.bindingKey}:failed`, bind: () => { throw new Error('Story 列挂载失败'); } } : column) } };
    });
    expect(controller.storyEditor.openFromExplorer({ kind: 'story', id: second.id }, '')).toBe(false);
    expect(controller.browseInstances.captureTransition()).toEqual(before);
    expect(controller.storyEditor.state.target?.id).toBe(first.id);
    expect(root.querySelector('.story-editor-flow')).toBe(mounted);
    failMount.mockRestore();
    expect(controller.storyEditor.openFromExplorer({ kind: 'story', id: second.id }, '')).toBe(true);
  } finally { controller.destroy(); game.dispose(); }
});

it('changes a registered Explorer without changing the active document or pack browser', () => {
  const { game, controller, root, click } = app();
  try {
    controller.openWorldBrowser(true);
    const document = controller.browseInstances.active!;
    const center = root.querySelector('[data-world-detail]');
    click('[data-editor-work-type="story"]');
    expect(controller.browseInstances.active).toBe(document);
    expect(root.querySelector('[data-world-detail]')).toBe(center);
    click('[data-editor-work-type="pack-management"]');
    const tool = controller.browseInstances.active!;
    const explorerId = 'editor-workbench/editor-explorer';
    const centerId = 'editor-workbench/pack-management-center';
    const rightId = 'editor-workbench/pack-management-right';
    const centerColumn = controller.columns.node(centerId);
    const rightColumn = controller.columns.node(rightId);
    const activeTab = '[data-editor-workspace-action="activate"][aria-pressed="true"]';
    const tab = root.querySelector<HTMLElement>(activeTab);
    expect(centerColumn).toBeDefined();
    expect(rightColumn).toBeDefined();
    expect(tab?.dataset.editorInstance).toBe(tool.id);
    const assertRail = (type: string) => {
      const rail = root.querySelector('[data-editor-workspace-rail]')!;
      expect([...rail.querySelectorAll<HTMLElement>('[aria-pressed="true"]')]
        .map(button => button.dataset.editorWorkType)).toEqual([type]);
      expect(rail.querySelector('[data-editor-work-type="pack-management"]')?.hasAttribute('aria-pressed')).toBe(false);
    };
    for (const type of ['datapacks', 'story', 'world']) {
      const left = controller.columns.node(explorerId);
      click(`[data-editor-work-type="${type}"]`);
      assertRail(type);
      expect(controller.workbench.activeExplorerType).toBe(type);
      expect(controller.columns.node(explorerId)).not.toBe(left);
      expect(controller.columns.node(explorerId)?.dataset.columnBinding).toBe(`${type}-explorer`);
      expect(controller.columns.node(centerId)).toBe(centerColumn);
      expect(controller.columns.node(rightId)).toBe(rightColumn);
      expect(controller.browseInstances.active).toBe(tool);
      expect(root.querySelector(activeTab)).toBe(tab);
    }
    controller.render();
    assertRail('world');
    expect(root.querySelector<HTMLElement>(activeTab)?.dataset.editorInstance).toBe(tool.id);
  } finally { controller.destroy(); game.dispose(); }
});

it('persists unfinished definition fields, guards revisions and does not overwrite files during legacy recovery', async () => {
  const { game, library } = createAppRuntimeWithLibrary();
  const working: PackWorkingCopy[] = [];
  const store = { loadWorkingCopies: async () => structuredClone(working),
    saveWorkingCopy: async (copy: PackWorkingCopy) => { working[0] = structuredClone(copy); } };
  try {
    game.applyEnabledPacks();
    await game.workingCopies.restore(store);
    const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
    const edit = library.createEditingPack(base.id, undefined, 'dev').pack;
    const original = await game.openPackWorkingCopy(edit.id);
    const file = workingDefinitionFiles(original, ['inits', 'areas', 'spots', 'stories', 'storyDirectories', 'activeStories', 'passiveStories'])[0];
    const spot = file.rows.find(row => row.table === 'spots')!;
    const field = { kind: 'field' as const, table: 'spots' as const, path: file.path, id: spot.id, field: 'maxLevel' };
    const incomplete = changeWorkingDefinitions(game.workingCopies, edit.id, original.revision, [{ ...field, raw: '-' }]);
    expect(incomplete.changes).toEqual({});
    await game.workingCopies.flush(incomplete);
    await game.workingCopies.restore(store);
    expect(game.workingCopies.get(edit.id)?.fieldInputs?.[0]).toMatchObject({ raw: '-', path: file.path, id: spot.id });
    expect(() => changeWorkingDefinitions(game.workingCopies, edit.id, original.revision, [{ ...field, raw: '3' }])).toThrow('已变化');
    const draft = library.configuration();
    expect(await game.applyWorkspaceConfiguration({ ...draft, enabledIds: draft.enabledIds.map(id => id === base.id ? edit.id : id) }))
      .toMatchObject({ ok: false, message: expect.stringContaining(`${spot.id}.maxLevel`) });
    expect(() => restoreWorkingDefinitions(game.workingCopies, incomplete, [{ table: 'spots', id: spot.id, original: spot.value,
      value: { ...spot.value, name: '历史草稿' } }])).toThrow('待修正');
    const revised = changeWorkingDefinitions(game.workingCopies, edit.id, incomplete.revision, [{ ...field, raw: '3' }]);
    expect(revised.fieldInputs).toEqual([]);
    expect(() => restoreWorkingDefinitions(game.workingCopies, revised, [{ table: 'spots', id: spot.id, original: spot.value,
      value: { ...spot.value, name: '历史草稿' } }])).toThrow('工作文件已修改');
    const entry = file.rows.find(row => row.table === 'activeStories')!;
    const recovery = [{ table: 'activeStories' as const, id: entry.id, original: entry.value,
      value: { ...entry.value, name: '一次性恢复' } }];
    const imported = restoreWorkingDefinitions(game.workingCopies, revised, recovery);
    expect(restoreWorkingDefinitions(game.workingCopies, imported, recovery)).toBe(imported);
    expect(workingDefinitionFiles(imported, ['activeStories'])[0].rows.find(row => row.id === entry.id)?.value.name).toBe('一次性恢复');
  } finally { game.dispose(); }
});

it('commits tab location with its Explorer and keeps the mounted workbench on a miss or stale click', () => {
  const { game, controller, root, click } = app();
  const internal = controller as unknown as {
    activeWorldTarget: (...args: unknown[]) => { resourceKey: string };
  };
  try {
    controller.openWorldBrowser(true);
    const world = controller.browseInstances.active!;
    click('[data-editor-work-type="pack-management"]');
    const pack = controller.browseInstances.active!;
    click('[data-editor-work-type="story"]');
    const shell = root.querySelector('[data-editor-workspace]');
    const center = controller.columns.node('editor-workbench/pack-management-center');
    const explorer = controller.columns.node('editor-workbench/editor-explorer');
    const logo = `[data-editor-workspace-action="locate-instance"][data-editor-instance="${world.id}"]`;
    const worldTab = root.querySelector(`[data-editor-tab="${world.id}"]`);
    const unavailable = vi.spyOn(internal, 'activeWorldTarget').mockReturnValue({ resourceKey: 'missing:test' });
    click(logo);
    expect(controller.browseInstances.active).toBe(pack);
    expect(controller.workbench.activeExplorerType).toBe('story');
    expect(controller.columns.node('editor-workbench/editor-explorer')).toBe(explorer);
    expect(controller.columns.node('editor-workbench/pack-management-center')).toBe(center);
    expect(root.querySelector('[data-editor-workspace]')).toBe(shell);
    unavailable.mockRestore();

    vi.useFakeTimers();
    root.querySelector(logo)!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    controller.setActiveEditorExplorer('datapacks');
    vi.advanceTimersByTime(510);
    expect(controller.browseInstances.active).toBe(pack);
    expect(controller.workbench.activeExplorerType).toBe('datapacks');
    vi.useRealTimers();

    click(logo);
    expect(controller.browseInstances.activeId).toBe(world.id);
    expect(controller.workbench.activeExplorerType).toBe('world');
    expect(document.activeElement?.matches('[data-editor-placement-select][aria-pressed="true"]')).toBe(true);
    expect(root.querySelector('[data-editor-workspace]')).toBe(shell);
    click(`[data-editor-workspace-action="activate"][data-editor-instance="${pack.id}"]`);
    expect(controller.workbench.activeExplorerType).toBe('world');
    expect(controller.browseInstances.activeId).toBe(pack.id);
    expect(root.querySelector('[data-editor-workspace]')).toBe(shell);
    expect(root.querySelector(`[data-editor-tab="${world.id}"]`)).toBe(worldTab);
    const placement = root.querySelector(logo)!;
    placement.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    placement.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }));
    expect(controller.browseInstances.activeId).toBe(world.id);
    expect(controller.workbench.activeExplorerType).toBe('datapacks');
    expect(document.activeElement?.matches('[data-editor-placement-select][aria-pressed="true"]')).toBe(true);
    expect(root.querySelector('[data-editor-workspace]')).toBe(shell);
  } finally {
    vi.useRealTimers();
    controller.destroy();
    game.dispose();
  }
});

it('restores the previous successor order after a reused tool fails to mount', () => {
  const { game, controller, click, root } = app();
  const management = '[data-editor-work-type="pack-management"]';
  try {
    controller.openWorldBrowser(true);
    const instances = controller.browseInstances;
    const document = instances.active!;
    click(management);
    const tool = instances.active!;
    expect(tool.kind).toBe('tool');
    click(`[data-editor-workspace-action="activate"][data-editor-instance="${document.id}"]`);
    const alternate = instances.createPrepared(() => ({
      ok: true, value: { ...document, reuseKey: 'other-parked-document', resourceKey: 'other-parked-document' },
    }), true);
    if (!alternate.ok) throw new Error(alternate.message);
    instances.activate(document.id);
    const before = instances.captureActivity();
    expect(instances.lastActiveExcept(document.id)).toBe(alternate.value.id);

    const project = controller.workbench.projectTool.bind(controller.workbench);
    const brokenMount = vi.fn(() => { throw new Error('tool mount failed'); });
    vi.spyOn(controller.workbench, 'projectTool').mockImplementation((context, instance) => {
      const toolView = project(context, instance);
      return toolView && { ...toolView, columns: toolView.columns.map(column => ({ ...column, bind: brokenMount })) };
    });
    click(management);

    expect(brokenMount).toHaveBeenCalled();
    expect(instances.captureActivity()).toEqual(before);
    expect(instances.get(tool.id)).toBe(tool);
    expect(instances.lastActiveExcept(document.id)).toBe(alternate.value.id);
    expect(root.querySelector('[data-world-detail]')).not.toBeNull();
  } finally {
    controller.destroy();
    game.dispose();
  }
});

it('keeps the scanner mount live when the second target column fails and can then retry', async () => {
  const { game, controller, click, root } = app();
  const scanner = { kind: 'spot', id: 'addition-test:spot:scanner' } as const;
  const management = '[data-editor-work-type="pack-management"]';
  try {
    const zip = await readFile('datapack-dev/addition-test-0.1.0.zip');
    const pack = await parsePackFromZipBuffer(zip);
    game.registerParsedPack(pack, 'workbench-scanner-acceptance');
    game.setPackEnabled('workbench-scanner-acceptance', true);
    game.applyEnabledPacks();
    controller.render();
    const oldShell = root.firstElementChild;
    const oldRoute = controller.panelState.workspaceNavigation;
    const createProjection = controller.createEditorWorkbenchProjection.bind(controller);
    const initialFailure = vi.spyOn(controller, 'createEditorWorkbenchProjection').mockImplementation(context => {
      const next = createProjection(context);
      return { ...next, frame: { ...next.frame, columns: next.frame.columns.map(column => column.slot === 'center'
        ? { ...column, bind: () => { throw new Error('initial mount failed'); } } : column) } };
    });
    expect(controller.openWorldResource(scanner, true)).toBe(false);
    expect(controller.workbench.isOpen).toBe(false);
    expect(controller.panelState.workspaceNavigation).toBe(oldRoute);
    expect(controller.browseInstances.snapshot().instances).toHaveLength(0);
    expect(root.firstElementChild).toBe(oldShell);
    initialFailure.mockRestore();
    expect(controller.openWorldResource(scanner, true)).toBe(true);
    const instances = controller.browseInstances;
    const original = instances.active!;
    const originalFrame = root.querySelector<HTMLElement>('[data-workspace-instance="editor-workbench"]')!;
    const search = originalFrame.querySelector<HTMLInputElement>('[data-editor-key="world-search"]')!;
    const tree = originalFrame.querySelector<HTMLElement>('[data-world-tree]')!;
    const oldClick = vi.fn();
    originalFrame.addEventListener('workbench-check', oldClick);
    search.focus();
    tree.scrollTop = 42;
    const revision = game.getRunningPackRevision();
    const oldActivity = instances.captureActivity();
    const oldTabs = instances.snapshot().instances;
    const cleanup = vi.fn();
    const abort = vi.fn();
    const nested = vi.fn(() => controller.openWorldResource(scanner));
    const project = controller.workbench.projectTool.bind(controller.workbench);
    const injection = vi.spyOn(controller.workbench, 'projectTool').mockImplementation((context, instance) => {
      const result = project(context, instance);
      if (!result) return result;
      return { ...result, columns: result.columns.map(column => ({
        ...column,
        bind: (_node, signal) => {
          if (column.slot === 'center') return cleanup;
          if (column.slot === 'right') {
            signal.addEventListener('abort', abort);
            nested();
            throw new Error('second column failed');
          }
        },
      })) };
    });

    click(management);
    expect(nested).toHaveReturnedWith(false);
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(abort).toHaveBeenCalledTimes(1);
    expect(instances.snapshot().instances).toEqual(oldTabs);
    expect(instances.captureActivity()).toEqual(oldActivity);
    expect(root.querySelector('[data-workspace-instance="editor-workbench"]')).toBe(originalFrame);
    expect(document.activeElement).toBe(search);
    expect(tree.scrollTop).toBe(42);
    originalFrame.dispatchEvent(new Event('workbench-check'));
    expect(oldClick).toHaveBeenCalledTimes(1);
    expect(game.getRunningPackRevision()).toBe(revision);

    injection.mockRestore();
    click(management);
    const tool = instances.active!;
    expect(tool.kind).toBe('tool');
    const toolFrame = root.querySelector('[data-workspace-instance="editor-workbench"]');
    const projection = controller.createEditorWorkbenchProjection.bind(controller);
    const successorFailure = vi.spyOn(controller, 'createEditorWorkbenchProjection').mockImplementation(context => {
      const next = projection(context);
      if (instances.activeId !== original.id) return next;
      return { ...next, frame: { ...next.frame, columns: next.frame.columns.map(column => column.slot === 'center'
        ? { ...column, bind: () => { throw new Error('successor failed'); } } : column) } };
    });
    const closeTool = `[data-editor-workspace-action="close"][data-editor-instance="${tool.id}"]`;
    click(closeTool);
    expect(instances.active).toBe(tool);
    expect(root.querySelector('[data-workspace-instance="editor-workbench"]')).toBe(toolFrame);
    successorFailure.mockRestore();
    click(closeTool);
    expect(instances.active).toBe(original);
    expect(instances.get(tool.id)).toBeUndefined();
    expect(root.querySelector('[data-world-detail]')?.textContent).toContain(scanner.id);
    expect(document.activeElement).toBe(root.querySelector('[data-editor-key="world-search"]'));
    expect(game.getRunningPackRevision()).toBe(revision);

    const treeScroll = root.querySelector('[data-world-tree]')!.closest<HTMLElement>('[data-scroll-key]')!;
    treeScroll.scrollTop = 48;
    controller.closeEditorWorkspace();
    expect(controller.openWorldResource(scanner, true)).toBe(true);
    expect(root.querySelector('[data-world-tree]')!.closest<HTMLElement>('[data-scroll-key]')!.scrollTop).toBe(48);
  } finally {
    controller.destroy();
    game.dispose();
  }
});

it('compensates inherited metadata without overwriting a newer content save', async () => {
  const library = createProductPackageLibrary();
  const original = library.createEmptyEditing({ modId: 'metadata-race', versionId: '1.0.0' }).pack;
  const storage = controlledStore();
  await library.restore(storage.store);
  const metadata = library.updateEditingPackMetadata(original.id, { displayName: '未保存的名称', author: '未保存的作者' });
  await storage.writing;

  const edited = library.getPack(original.id)!;
  const directory = { id: 'metadata-race:directory:one', initId: 'base:init:schale_office', title: '后继内容' };
  library.savePack({ ...edited, datapack: { ...edited.datapack, storyDirectories: [directory] }, contentDigest: undefined });
  storage.fail();

  await expect(metadata).resolves.toMatchObject({ ok: false, status: 'compensated' });
  await vi.waitFor(() => expect(storage.snapshots).toHaveLength(1));
  expect(library.getPack(original.id)).toMatchObject({ manifest: original.manifest, datapack: { name: original.datapack.name, storyDirectories: [directory] } });
  expect(storage.snapshots[0].packs.find(pack => pack.id === original.id)).toEqual(library.getPack(original.id));
});

it.each([false, true])('reports the outcome of a superseded metadata write (success = %s)', async succeeds => {
  const library = createProductPackageLibrary();
  const original = library.createEmptyEditing({ modId: 'metadata-replacement', versionId: '1.0.0' }).pack;
  const storage = controlledStore();
  await library.restore(storage.store);
  const metadata = library.updateEditingPackMetadata(original.id, { displayName: '旧请求', author: '旧作者' });
  await storage.writing;

  library.removePack(original.id);
  library.createEmptyEditing({ modId: 'metadata-replacement', versionId: '1.0.0' });
  const replacement = library.getPack(original.id);
  if (succeeds) storage.complete();
  else storage.fail();

  await expect(metadata).resolves.toMatchObject({ ok: succeeds, status: succeeds ? 'saved-record-changed' : 'not-compensated' });
  await vi.waitFor(() => expect(storage.snapshots).toHaveLength(succeeds ? 3 : 2));
  expect(library.getPack(original.id)).toBe(replacement);
  expect(storage.snapshots[storage.snapshots.length - 1].packs.find(pack => pack.id === original.id)).toEqual(replacement);
});

it('keeps the accepted configuration failure available across a newer draft and both pack screens', async () => {
  const { game, configuration, library, controller, root, click } = app();
  vi.spyOn(SaveSystem, 'save').mockReturnValue(true);
  const id = library.createEmptyEditing({ modId: 'applied-plan', versionId: '1.0.0' }).pack.id;
  const otherId = library.createEmptyEditing({ modId: 'next-draft', versionId: '1.0.0' }).pack.id;
  const storage = controlledStore();
  await library.restore(storage.store);
  const entries = () => game.getPackCatalog().entries;
  try {
    expect(configuration.move(configuration.read()!.revision, entries(), id, true, 2)).toBe('moved');
    controller.navigateToService('datapack');
    controller.render();
    click('[data-pack-apply]');
    click('[data-modal-action="apply-datapack"]');
    await storage.writing;
    await vi.waitFor(() => expect(configuration.read()?.busy).toBe(false));
    const accepted = game.getPackConfigurationPersistence();
    expect(accepted.status).toBe('pending');
    expect(game.getPackConfiguration().enabledIds).toContain(id);

    controller.navigateToService('settings');
    controller.render();
    expect(configuration.move(configuration.read()!.revision, entries(), otherId, true, 2)).toBe('moved');
    configuration.report({ ok: true, message: '较新的草案反馈' });
    storage.fail();
    await vi.waitFor(() => expect(game.getPackConfigurationPersistence()).toMatchObject({
      acceptedRevision: accepted.acceptedRevision, persistedRevision: accepted.persistedRevision, status: 'failed', error: 'store unavailable',
    }));
    expect(configuration.read()).toMatchObject({
      draftEnabledIds: expect.arrayContaining([id, otherId]),
      lastResult: { message: '较新的草案反馈' }, lastApplyResult: { ok: true },
    });
    controller.navigateToService('datapack');
    controller.render();
    expect(root.textContent).toContain('当前正式配置保存失败：store unavailable');
    controller.openWorldBrowser(true);
    click('[data-editor-work-type="pack-management"]');
    expect(root.querySelector('.editor-pack-footer')?.textContent).toContain('当前正式配置保存失败：store unavailable');
  } finally {
    controller.destroy();
    game.dispose();
  }
});

it('synchronizes on library changes and keeps record and baseline conflicts through unrelated edits', () => {
  const { game, configuration, library } = createAppRuntimeWithLibrary();
  const id = library.createEmptyEditing({ modId: 'conflicted', versionId: '1.0.0' }).pack.id;
  const otherId = library.createEmptyEditing({ modId: 'reordered', versionId: '1.0.0' }).pack.id;
  const entries = () => game.getPackCatalog().entries;
  try {
    expect(configuration.move(configuration.read()!.revision, entries(), id, true, 2)).toBe('moved');
    const original = library.getPack(id)!;
    library.savePack({ ...original, manifest: { ...original.manifest, author: '另一作者' }, contentDigest: undefined });
    expect(configuration.read()?.conflicts).toEqual([{ kind: 'record-replaced', recordId: id }]);
    library.removePack(id);
    expect(configuration.move(configuration.read()!.revision, entries(), otherId, true, 2)).toBe('moved');
    library.setEnabled(otherId, true);
    expect(configuration.read()?.conflicts).toEqual([
      { kind: 'record-removed', recordId: id }, { kind: 'baseline-changed' },
    ]);
    const draft = configuration.read()!;
    expect(configuration.begin(draft.revision, 'basis')).toBeUndefined();
    configuration.acknowledgeConflicts(draft.revision);
    expect(configuration.read()).toMatchObject({ conflicts: [], draftOrder: draft.draftOrder, draftEnabledIds: draft.draftEnabledIds });
  } finally {
    game.dispose();
  }
});

it('opens, replaces and restores the workbench blank through the Story and datapack entry points', () => {
  const first = app();
  const management = '[data-editor-work-type="pack-management"]';
  const storyRail = '[data-editor-work-type="story"]';
  const storyHome = '[data-editor-workspace-action="story-home"]';
  const pin = '[data-editor-pack-record]';
  const tab = (id: string) => `[data-editor-workspace-action="activate"][data-editor-instance="${id}"]`;
  const runtimeDocument = [...first.game.registry.stories.values()][0]!;
  const packId = first.game.getPackCatalog().entries.find(entry => entry.modName === 'base')!.id;
  const selection = `[data-pack-select="${packId}"]`;
  let second: ReturnType<typeof app> | undefined;
  let reopened: ReturnType<typeof app> | undefined;
  try {
    first.controller.openWorldBrowser(true);
    first.click(management);
    const blank = first.controller.browseInstances.active!;
    expect(blank.target).toEqual({ view: 'blank', kind: 'pack-management' });
    first.click(selection);
    first.click(management);
    expect(first.controller.browseInstances.active).toBe(blank);
    first.click(storyRail);
    expect(first.controller.browseInstances.active).toBe(blank);
    first.click(storyHome);
    expect(first.controller.browseInstances.active).toMatchObject({ id: blank.id, target: { view: 'blank', kind: 'story' } });
    expect(first.controller.storyEditor.state.target).toBeNull();
    const story = { kind: 'story' as const, id: runtimeDocument.id };
    expect(first.controller.storyEditor.openFromExplorer(story, '')).toBe(true);
    expect(first.controller.browseInstances.active).toMatchObject({ id: blank.id, providerKey: 'story' });
    expect(first.controller.browseInstances.active?.target).toBeUndefined();

    first.click(management);
    const home = first.controller.browseInstances.active!;
    expect(home.id).not.toBe(blank.id);
    expect(first.controller.storyEditor.openFromExplorer(story, '')).toBe(true);
    expect(first.controller.browseInstances.activeId).toBe(blank.id);
    expect(first.controller.browseInstances.get(home.id)).toBe(home);
    first.click(management);
    first.click(selection);
    const project = first.controller.workbench.projectTool.bind(first.controller.workbench);
    const mountFailure = vi.spyOn(first.controller.workbench, 'projectTool').mockImplementation((ctx, instance) => {
      const view = project(ctx, instance);
      return instance?.target?.view === 'record' && view
        ? { ...view, columns: view.columns.map(column => ({ ...column, bind: () => { throw new Error('detail mount refused'); } })) }
        : view;
    });
    first.click(pin);
    expect(first.controller.browseInstances.active).toBe(home);
    expect(first.root.querySelector(pin)).not.toBeNull();
    mountFailure.mockRestore();
    first.click(pin);
    expect(first.controller.browseInstances.active).toMatchObject({ id: home.id, target: { view: 'record', kind: 'pack-management' } });
    expect(first.root.querySelector('[data-pack-work-state]')).not.toBeNull();

    first.click(management);
    const spare = first.controller.browseInstances.active!;
    first.click(selection);
    first.click(pin);
    expect(first.controller.browseInstances.activeId).toBe(home.id);
    expect(first.controller.browseInstances.get(spare.id)).toBe(spare);
    const spotId = [...first.game.registry.spots.keys()][0]!;
    expect(first.controller.openWorldResource({ kind: 'spot', id: spotId })).toBe(true);
    expect(first.controller.browseInstances.activeId).not.toBe(home.id);
    expect(first.controller.browseInstances.get(home.id)?.target?.view).toBe('record');
    expect(first.controller.browseInstances.get(spare.id)).toBe(spare);
    first.click(tab(spare.id));
    first.click('[data-datapack-mode="development"]');
    first.controller.destroy();
    first.root.remove();

    second = app();
    second.controller.openStoryEditor(true);
    const snapshot = second.controller.browseInstances.snapshot();
    expect(snapshot.instances.map(record => record.id)).toEqual([home.id, spare.id]);
    expect(snapshot.activeBrowseInstanceId).toBe(spare.id);
    expect(second.controller.activePackManagementSelection()).toMatchObject({ mode: 'classic', selectedPackId: null });
    second.click(tab(home.id));
    expect(second.root.querySelector('[data-pack-work-state]')).not.toBeNull();
    const catalog = second.game.getPackCatalog();
    const missing = vi.spyOn(second.game, 'getPackCatalog').mockReturnValue({
      ...catalog, entries: catalog.entries.filter(entry => entry.id !== packId),
    });
    second.controller.render();
    expect(second.root.textContent).toContain('该数据包记录已从包库移除或暂不可用');
    expect(second.controller.browseInstances.activeId).toBe(home.id);
    missing.mockRestore();
    second.click(tab(spare.id));
    second.click(storyRail);
    second.click(storyHome);
    expect(second.controller.browseInstances.active).toMatchObject({ id: spare.id, target: { view: 'blank', kind: 'story' } });
    second.controller.browseInstances.openTarget({
      providerKey: 'search', reuseKey: 'conditions', state: { tool: {} },
      target: { view: 'query', kind: 'search' }, presentation: { title: '查询' },
    }, () => ({ ok: true, value: undefined }));
    second.controller.workbench.saveDescriptions();
    const descriptors = JSON.parse(localStorage.getItem('arona-clicker.workbench-descriptions')!);
    expect(descriptors.tabs.map((tab: { id: string }) => tab.id)).toEqual([home.id]);
    expect(descriptors.activeId).toBe(home.id);
    second.click(`[data-editor-workspace-action="close"][data-editor-instance="${home.id}"]`);
    second.controller.destroy();
    second.root.remove();
    reopened = app();
    reopened.controller.openStoryEditor(true);
    expect(reopened.controller.workbench.isOpen).toBe(true);
    expect(reopened.controller.browseInstances.snapshot().instances).toEqual([]);
  } finally {
    reopened?.controller.destroy();
    reopened?.game.dispose();
    first.controller.destroy();
    first.game.dispose();
    second?.controller.destroy();
    second?.game.dispose();
  }
});
