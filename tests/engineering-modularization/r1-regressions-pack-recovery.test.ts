// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { createProductPackageLibrary } from '../../src/arona-clicker/content/package-library';
import { UIController } from '../../src/ui/controller/controller';
import type { AsyncPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { controlledStore, app } from './r1-regressions-fixture';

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

async function writableWorkspace(storage: AsyncPackSnapshotStore, modules: string[]) {
  const product = createAppRuntimeWithLibrary();
  const ids = modules.map(modId => product.library.createEmptyEditing({ modId, versionId: '1' }).pack.id);
  product.game.applyEnabledPacks();
  const store = { ...storage, loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  await product.library.restore(store);
  await product.game.workingCopies.restore(store);
  const root = document.body.appendChild(document.createElement('div'));
  const controller = new UIController(product.game, root, undefined, product.configuration);
  const click = async (selector: string) => {
    const button = () => document.querySelector<HTMLButtonElement>(selector);
    await vi.waitFor(() => expect(button()?.disabled, selector).toBe(false));
    button()!.click();
  };
  return { ...product, ids, root, controller, click };
}

it('rejects the uncommitted configuration while retaining the newer draft and keeping an explicit failure visible across both pack screens', async () => {
  const storage = controlledStore();
  const { game, configuration, ids: [id, otherId], controller, root, click } =
    await writableWorkspace(storage.store, ['applied-plan', 'next-draft']);
  const entries = () => game.getPackCatalog().entries;
  const old = game.getPackConfiguration();
  try {
    expect(configuration.move(configuration.read()!.revision, entries(), id, true, 2)).toBe('moved');
    controller.navigateToService('datapack');
    controller.render();
    await click('[data-pack-apply]');
    await click('[data-modal-action="apply-datapack"]');
    await storage.writing;
    expect(configuration.read()?.busy).toBe(true);
    expect(game.getPackConfiguration()).toEqual(old);

    expect(configuration.move(configuration.read()!.revision, entries(), otherId, true, 2)).toBe('moved');
    configuration.report({ ok: true, message: '较新的草案反馈' });
    storage.fail();
    await vi.waitFor(() => expect(configuration.read()?.busy).toBe(false));
    expect(game.getPackConfiguration()).toEqual(old);
    expect(configuration.read()).toMatchObject({
      draftEnabledIds: expect.arrayContaining([id, otherId]),
      lastResult: { message: '较新的草案反馈' },
    });
    expect(configuration.read()?.lastApplyResult).toBeUndefined();
    storage.save.mockRejectedValueOnce(new Error('第二次正式采用存储不可用'));
    controller.render();
    await click('[data-pack-apply]');
    await click('[data-modal-action="apply-datapack"]');
    await vi.waitFor(() => expect(document.querySelector('[data-workbench-apply-detail]')?.textContent)
      .toContain('第二次正式采用存储不可用'));
    controller.modal.close();
    controller.render();
    expect(root.textContent).toContain('第二次正式采用存储不可用');
    controller.editor.openWorldBrowser(true);
    await click('[data-editor-work-type="pack-management"]');
    expect(root.querySelector('.editor-pack-footer [role="status"]')?.textContent).not.toContain('第二次正式采用存储不可用');
    expect(root.querySelector('.editor-pack-footer details')?.textContent).toContain('第二次正式采用存储不可用');
    expect(game.getPackConfiguration()).toEqual(old);
  } finally {
    controller.destroy();
    game.dispose();
  }
});

it('uses the explicit new-test confirmation instead of resuming the current world', async () => {
  const { game, controller, configuration, ids: [id], click } = await writableWorkspace({
    load: async () => null, save: async () => {}, clear: async () => {},
  }, ['fresh-test']);
  try {
    controller.enterInit('base:init:schale_office');
    expect(game.state.activeInit).toBe('base:init:schale_office');
    expect(configuration.move(configuration.read()!.revision, game.getPackCatalog().entries, id, true, 2)).toBe('moved');
    controller.navigateToService('datapack');
    controller.render();
    await click('[data-pack-apply]');
    expect(document.querySelector('[data-modal-action="apply-datapack-new"]')).toBeNull();
    await click('[data-modal-action="review-datapack-new"]');
    expect(game.state.activeInit).toBe('base:init:schale_office');
    expect(game.getRunningPackId('fresh-test')).toBeUndefined();
    await click('[data-modal-action="back-to-pack-review"]');
    expect(game.state.activeInit).toBe('base:init:schale_office');
    expect(document.querySelector('[data-modal-action="apply-datapack-new"]')).toBeNull();
    await click('[data-modal-action="review-datapack-new"]');
    await click('[data-modal-action="apply-datapack-new"]');
    await vi.waitFor(() => expect(game.getRunningPackId('fresh-test')).toBe(id));
    expect(game.state.activeInit).toBe('');
    expect(controller.panelState.service).toBe('game');
    expect(controller.started).toBe(false);
  } finally { controller.destroy(); game.dispose(); }
});

it('keeps a later selected combination from inheriting an older apply completion', () => {
  const { game, configuration, library } = createAppRuntimeWithLibrary();
  try {
    const first = library.createEmptyEditing({ modId:'first-select', versionId:'1' }).pack.id;
    const other = library.createEmptyEditing({ modId:'second-select', versionId:'1' }).pack.id;
    const entries = game.getPackCatalog().entries;
    expect(configuration.move(configuration.read()!.revision, entries, first, true, 2)).toBe('moved');
    const ticket = configuration.begin(configuration.read()!.revision, 'basis')!;
    expect(configuration.move(configuration.read()!.revision, entries, other, true, 2)).toBe('moved');
    configuration.report({ ok: true, message: '新草案' });
    configuration.finish(ticket, { ok: false, validation: { ok:false, errors:['旧失败'], warnings:[] }, message:'旧失败' },
      entries, game.getPackConfiguration());
    expect(configuration.read()).toMatchObject({ busy:false, lastResult:{message:'新草案'}, validation:null });
    expect(configuration.read()!.lastApplyResult).toBeUndefined();
    const latest = configuration.begin(configuration.read()!.revision, 'basis')!;
    configuration.finish(latest, { ok: false, committed:true, validation:{ ok:true, errors:[], warnings:['已写入'] },
      message:'已写入，重新打开' }, entries, game.getPackConfiguration());
    expect(configuration.read()!.lastApplyResult).toMatchObject({ ok:true, warning:true, message:'已写入，重新打开' });
  } finally { game.dispose(); }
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
    first.controller.editor.openWorldBrowser(true);
    first.click(management);
    const blank = first.controller.editor.browseInstances.active!;
    expect(blank.target).toEqual({ view: 'blank', kind: 'pack-management' });
    first.click(selection);
    first.click(management);
    expect(first.controller.editor.browseInstances.active).toBe(blank);
    first.click(storyRail);
    expect(first.controller.editor.browseInstances.active).toBe(blank);
    first.click(storyHome);
    expect(first.controller.editor.browseInstances.active).toMatchObject({ id: blank.id, target: { view: 'blank', kind: 'story' } });
    expect(first.controller.editor.storyEditor.state.target).toBeNull();
    const story = { kind: 'story' as const, id: runtimeDocument.id };
    expect(first.controller.editor.storyEditor.openFromExplorer(story, '')).toBe(true);
    expect(first.controller.editor.browseInstances.active).toMatchObject({ id: blank.id, providerKey: 'story' });
    expect(first.controller.editor.browseInstances.active?.target).toBeUndefined();

    first.click(management);
    const home = first.controller.editor.browseInstances.active!;
    expect(home.id).not.toBe(blank.id);
    expect(first.controller.editor.storyEditor.openFromExplorer(story, '')).toBe(true);
    expect(first.controller.editor.browseInstances.activeId).toBe(blank.id);
    expect(first.controller.editor.browseInstances.get(home.id)).toBe(home);
    first.click(management);
    first.click(selection);
    const project = first.controller.editor.workbench.projectTool.bind(first.controller.editor.workbench);
    const mountFailure = vi.spyOn(first.controller.editor.workbench, 'projectTool').mockImplementation((ctx, instance) => {
      const view = project(ctx, instance);
      return instance?.target?.view === 'record' && view
        ? { ...view, columns: view.columns.map(column => ({ ...column, bind: () => { throw new Error('detail mount refused'); } })) }
        : view;
    });
    first.click(pin);
    expect(first.controller.editor.browseInstances.active).toBe(home);
    expect(first.root.querySelector(pin)).not.toBeNull();
    mountFailure.mockRestore();
    first.click(pin);
    expect(first.controller.editor.browseInstances.active).toMatchObject({ id: home.id, target: { view: 'record', kind: 'pack-management' } });
    expect(first.root.querySelector('[data-pack-work-state]')).not.toBeNull();

    first.click(management);
    const spare = first.controller.editor.browseInstances.active!;
    first.click(selection);
    first.click(pin);
    expect(first.controller.editor.browseInstances.activeId).toBe(home.id);
    expect(first.controller.editor.browseInstances.get(spare.id)).toBe(spare);
    const spotId = [...first.game.registry.spots.keys()][0]!;
    expect(first.controller.editor.openWorldResource({ kind: 'spot', id: spotId })).toBe(true);
    expect(first.controller.editor.browseInstances.activeId).not.toBe(home.id);
    expect(first.controller.editor.browseInstances.get(home.id)?.target?.view).toBe('record');
    expect(first.controller.editor.browseInstances.get(spare.id)).toBe(spare);
    const savedIds = first.controller.editor.browseInstances.snapshot().instances.map(row => row.id);
    first.click(tab(spare.id));
    first.click('[data-datapack-mode="development"]');
    first.controller.destroy();
    first.root.remove();

    second = app();
    second.controller.editor.openStoryEditor(true);
    const snapshot = second.controller.editor.browseInstances.snapshot();
    expect(snapshot.instances.map(record => record.id)).toEqual(savedIds);
    expect(snapshot.activeBrowseInstanceId).toBe(spare.id);
    expect(second.controller.editor.activePackManagementSelection()).toMatchObject({ mode: 'development', selectedPackId: null });
    second.click(tab(home.id));
    expect(second.root.querySelector('[data-pack-work-state]')).not.toBeNull();
    const catalog = second.game.getPackCatalog();
    const missing = vi.spyOn(second.game, 'getPackCatalog').mockReturnValue({
      ...catalog, entries: catalog.entries.filter(entry => entry.id !== packId),
    });
    second.controller.render();
    expect(second.root.textContent).toContain('该数据包记录已从包库移除或暂不可用');
    expect(second.controller.editor.browseInstances.activeId).toBe(home.id);
    missing.mockRestore();
    for (const id of savedIds.filter(id => id !== home.id && id !== spare.id)) {
      second.click(`[data-editor-workspace-action="close"][data-editor-instance="${id}"]`);
    }
    second.click(tab(spare.id));
    second.click(storyRail);
    second.click(storyHome);
    expect(second.controller.editor.browseInstances.active).toMatchObject({ id: spare.id, target: { view: 'blank', kind: 'story' } });
    second.controller.editor.browseInstances.openTarget({
      providerKey: 'search', reuseKey: 'conditions', state: { tool: {} },
      target: { view: 'query', kind: 'search' }, presentation: { title: '查询' },
    }, () => ({ ok: true, value: undefined }));
    second.controller.editor.workbench.saveDescriptions();
    const descriptors = JSON.parse(localStorage.getItem('arona-clicker.workbench-descriptions')!);
    expect(descriptors.tabs.map((tab: { id: string }) => tab.id)).toEqual([home.id]);
    expect(descriptors.activeId).toBe(home.id);
    second.click(`[data-editor-workspace-action="close"][data-editor-instance="${home.id}"]`);
    second.controller.destroy();
    second.root.remove();
    reopened = app();
    reopened.controller.editor.openStoryEditor(true);
    expect(reopened.controller.editor.workbench.isOpen).toBe(true);
    expect(reopened.controller.editor.browseInstances.snapshot().instances).toEqual([]);
  } finally {
    reopened?.controller.destroy();
    reopened?.game.dispose();
    first.controller.destroy();
    first.game.dispose();
    second?.controller.destroy();
    second?.game.dispose();
  }
});

it('keeps the active Story and ordered World tabs on exit and after restarting the application', () => {
  const first = app();
  let next: ReturnType<typeof app> | undefined;
  try {
    const ctrl = first.controller;
    ctrl.editor.openWorldBrowser(true);
    const area = [...first.game.registry.areas.keys()][0]!;
    expect(ctrl.editor.openWorldResource({kind:'area', id:area})).toBe(true);
    const areaTab = ctrl.editor.browseInstances.activeId!;
    expect(ctrl.editor.workbench.duplicateActive()).toBe(true);
    expect(ctrl.editor.browseInstances.activeId).not.toBe(areaTab);
    const story = {kind:'story' as const, id:'base:story:abydos_daily_committee'};
    expect(ctrl.editor.storyEditor.openFromExplorer(story, '')).toBe(true);
    const ids = ctrl.editor.browseInstances.snapshot().instances.map(row => row.id);
    const selected = ctrl.editor.browseInstances.activeId;
    ctrl.closeEditorWorkspace();
    expect(ctrl.editor.workbench.isOpen).toBe(false);
    ctrl.editor.openWorldBrowser(true);
    expect(ctrl.editor.browseInstances.activeId).toBe(selected);
    expect(ctrl.editor.storyEditor.state.target).toMatchObject(story);
    ctrl.destroy();
    first.root.remove();
    const key = 'arona-clicker.workbench-descriptions';
    const stored = JSON.parse(localStorage.getItem(key)!);
    stored.tabs.unshift({id:'browse:missing',target:{view:'record',kind:'story',id:JSON.stringify(['pack:missing','story',story.id,''])}});
    localStorage.setItem(key, JSON.stringify(stored));
    next = app();
    next.controller.editor.restoreStartupSurface();
    expect(next.controller.editor.workbench.isOpen).toBe(true);
    expect(next.controller.editor.browseInstances.snapshot().instances.map(row => row.id)).toEqual(['browse:missing', ...ids]);
    expect(next.controller.editor.browseInstances.snapshot().instances[0].providerKey).toBe('workbench-unavailable');
    expect(next.controller.editor.browseInstances.activeId).toBe(selected);
    expect(next.controller.editor.storyEditor.state.target).toMatchObject(story);
    expect(next.root.querySelector('[data-editor-start-context]')?.textContent).toContain('阿比多斯旧校舍');
    expect(next.controller.editor.activateEditorBrowseInstance(areaTab)).toBe(true);
    expect(next.controller.editor.activeWorldBrowseInstance()?.state.provider.target?.id).toBe(area);
    next.controller.closeEditorWorkspace();
    expect(next.controller.editor.workbench.isOpen).toBe(false);
    next.controller.destroy();
    next.root.remove();
    next.game.dispose();
    next = app();
    next.controller.editor.restoreStartupSurface();
    expect(next.controller.editor.workbench.isOpen).toBe(false);
    next.controller.editor.openStoryEditor(true);
    expect(next.controller.editor.browseInstances.activeId).toBe(areaTab);
  } finally {
    for (const item of [first,next]) { item?.controller.destroy(); item?.root.remove(); item?.game.dispose(); }
  }
});
