// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { readFile } from 'node:fs/promises';
import { createAppRuntimeWithLibrary, loadDefaultDatapack } from '../../src/app/runtime-bootstrap';
import { createProductPackageLibrary } from '../../src/arona-clicker/content/package-library';
import type { PackManagerSnapshot } from '../../src/data-services/datapack/pack-manager';
import { parsePackFromZipBuffer } from '../../src/data-services/datapack/pack-parser';
import type { PackWorkingCopy } from '../../src/data-services/datapack/working-copy';
import { SaveSystem } from '../../src/data-services/persistence/storage';
import { UIController } from '../../src/ui/controller/controller';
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

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
  localStorage.clear();
});

it('auto-saves a real editing pack, applies on Workbench exit and boots the exact applied version', async () => {
  let snapshot: PackManagerSnapshot | null = null;
  let failNextSnapshot = false;
  const working = new Map<string, PackWorkingCopy>();
  const store = {
    load: async () => snapshot && structuredClone(snapshot),
    save: async (next: PackManagerSnapshot) => {
      if (failNextSnapshot) { failNextSnapshot = false; throw new Error('本机应用记录写入失败'); }
      snapshot = structuredClone(next);
    },
    clear: async () => { snapshot = null; },
    loadWorkingCopies: async () => structuredClone([...working.values()]),
    saveWorkingCopy: async (copy: PackWorkingCopy) => { working.set(copy.originalId, structuredClone(copy)); },
  };
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const root = document.body.appendChild(document.createElement('div'));
  await library.restore(store);
  await game.workingCopies.restore(store);
  const current = library.configuration();
  const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
  const edit = library.createEditingPack(base.id, undefined, 'dev').pack;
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
  const name = '文件工作版本验收';
  let restarted: ReturnType<typeof createAppRuntimeWithLibrary> | undefined;
  try {
    ctrl.resumeInit('base:init:schale_office');
    expect(game.state.activeInit).toBe('base:init:schale_office');
    game.tick();
    const beforeTesting = game.state.totalFrames;
    ctrl.openWorldBrowser(true);
    click('[data-editor-work-type="pack-management"]');
    click(`[data-pack-select="${edit.id}"]`);
    click('[data-pack-working-files]');
    click('[data-modal-action="generated"]', document);
    await vi.waitFor(() => expect(document.querySelector('[data-working-text]')).not.toBeNull());
    const text = document.querySelector<HTMLTextAreaElement>('[data-working-text]')!;
    const content = JSON.parse(text.value);
    content.spots.find((row: { id: string }) => row.id === spot.id).name = name;
    text.value = JSON.stringify(content);
    text.dispatchEvent(new Event('input'));
    await vi.waitFor(() => expect(game.workingCopies.savedRevision(edit.id)).toBe(1));
    expect(game.registry.spots.get(spot.id)?.name).toBe(spot.name);
    expect(game.openEditingPack(edit.id).ok).toBe(false);
    ctrl.modal.close();
    ctrl.closeEditorWorkspace();
    await vi.waitFor(() => expect(ctrl.workbench.isOpen).toBe(false));
    expect(game.registry.spots.get(spot.id)?.name).toBe(name);
    expect(game.getAppliedWorkingRevision(edit.id)).toBe(1);
    expect(game.state.activeInit).toBe('base:init:schale_office');
    expect(game.state.totalFrames).toBe(beforeTesting);
    const unchanged = game.getRunningPackRevision();
    ctrl.openWorldBrowser(true);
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
    expect(game.getAppliedWorkingRevision(edit.id)).toBe(1);

    const invalid = game.workingCopies.edit(edit.id, 'content.json', '{');
    await game.workingCopies.flush(invalid);
    ctrl.openWorldBrowser(true);
    ctrl.closeEditorWorkspace();
    await vi.waitFor(() => expect(document.querySelector('[data-modal-action="use-previous"]')).not.toBeNull());
    expect(game.registry.spots.get(spot.id)?.name).toBe(name);
    click('[data-modal-action="use-previous"]', document);

    restarted = createAppRuntimeWithLibrary();
    await restarted.library.restore(store);
    await restarted.game.workingCopies.restore(store);
    loadDefaultDatapack(restarted.game);
    expect(restarted.game.getRunningPackId('base')).toBe(edit.id);
    expect(restarted.game.registry.spots.get(spot.id)?.name).toBe(name);
    expect(restarted.game.workingCopies.get(edit.id)?.changes['content.json']).toBe('{');
    expect(restarted.game.getAppliedWorkingRevision(edit.id)).toBe(1);
    restarted.game.workingCopies.edit(edit.id, 'content.json', '{{');
    const undone = restarted.game.workingCopies.undo(edit.id)!;
    await restarted.game.workingCopies.flush(undone.copy);
    expect(undone.copy.changes['content.json']).toBe('{');
  } finally {
    ctrl.destroy();
    game.dispose();
    restarted?.game.dispose();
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
          if (column.slot === 'left') return cleanup;
          if (column.slot === 'center') {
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
