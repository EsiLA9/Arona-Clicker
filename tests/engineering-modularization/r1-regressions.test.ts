// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { createProductPackageLibrary } from '../../src/arona-clicker/content/package-library';
import type { PackManagerSnapshot } from '../../src/data-services/datapack/pack-manager';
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
