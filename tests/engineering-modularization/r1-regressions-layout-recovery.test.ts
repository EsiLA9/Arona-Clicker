// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { readFile } from 'node:fs/promises';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { parsePackFromZipBuffer } from '../../src/data-services/datapack/pack-parser';
import { type PackWorkingCopy } from '../../src/data-services/datapack/working-copy';
import { changeWorkingDefinitions, restoreWorkingDefinitions, workingDefinitionFiles } from '../../src/data-services/datapack/working-definitions';
import { setEditorWorkspaceView, type EditorWorkspaceView } from '../../src/ui/workspace/editor-workspace';
import { app, openSingleFileFixture } from './r1-regressions-fixture';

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
    const initial = library.configuration();
    const adopted = game.applyPackConfiguration({...initial,enabledIds:initial.enabledIds.map(id=>id===base.id?edit.id:id)});
    expect(adopted.ok,adopted.message).toBe(true);
    await adopted.persistence;
    const original = await openSingleFileFixture(game, edit.id, base);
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
  const internal = controller.editor as unknown as {
    activeWorldTarget: (...args: unknown[]) => { resourceKey: string };
  };
  try {
    controller.editor.openWorldBrowser(true);
    const world = controller.editor.browseInstances.active!;
    click('[data-editor-work-type="pack-management"]');
    const pack = controller.editor.browseInstances.active!;
    click('[data-editor-work-type="story"]');
    const shell = root.querySelector('[data-editor-workspace]');
    const center = controller.columns.node('editor-workbench/pack-management-center');
    const explorer = controller.columns.node('editor-workbench/editor-explorer');
    const logo = `[data-editor-workspace-action="activate"][data-editor-location="type"][data-editor-instance="${world.id}"]`;
    const byPath = `[data-editor-workspace-action="locate-instance"][data-editor-location="path"][data-editor-instance="${world.id}"]`;
    const historical = () => root.querySelector<HTMLButtonElement>('[data-editor-workspace-action="return-location"]')!;
    expect(root.querySelector(byPath)?.getAttribute('title')).toContain('数据包路径');
    expect(root.querySelector('[data-editor-locate-menu]')).toBeNull();
    const worldTab = root.querySelector(`[data-editor-tab="${world.id}"]`);
    const unavailable = vi.spyOn(internal, 'activeWorldTarget').mockReturnValue({ resourceKey: 'missing:test' });
    click(byPath);
    expect(controller.editor.browseInstances.active).toBe(pack);
    expect(controller.editor.workbench.activeExplorerType).toBe('story');
    expect(controller.columns.node('editor-workbench/editor-explorer')).toBe(explorer);
    expect(controller.columns.node('editor-workbench/pack-management-center')).toBe(center);
    expect(root.querySelector('[data-editor-workspace]')).toBe(shell);
    unavailable.mockRestore();

    expect(controller.editor.browseInstances.active).toBe(pack);
    expect(historical().disabled).toBe(true);
    controller.editor.setActiveEditorExplorer('datapacks');
    expect(controller.editor.workbench.activeExplorerType).toBe('datapacks');

    click(logo);
    expect(controller.editor.browseInstances.activeId).toBe(world.id);
    expect(controller.editor.workbench.activeExplorerType).toBe('world');
    expect(document.activeElement?.matches('[data-editor-placement-select][aria-pressed="true"]')).toBe(true);
    expect(root.querySelector('[data-editor-workspace]')).toBe(shell);
    expect(historical().disabled).toBe(false);
    historical().click();
    expect(controller.editor.browseInstances.activeId).toBe(pack.id);
    expect(controller.editor.workbench.activeExplorerType).toBe('datapacks');
    expect(historical().disabled).toBe(true);
    click(logo);
    click(`[data-editor-workspace-action="activate"][data-editor-instance="${pack.id}"]`);
    expect(controller.editor.workbench.activeExplorerType).toBe('world');
    expect(controller.editor.browseInstances.activeId).toBe(pack.id);
    expect(root.querySelector('[data-editor-workspace]')).toBe(shell);
    expect(root.querySelector(`[data-editor-tab="${world.id}"]`)).toBe(worldTab);
    click(byPath);
    expect(controller.editor.browseInstances.activeId).toBe(world.id);
    expect(controller.editor.workbench.activeExplorerType).toBe('datapacks');
    expect(document.activeElement?.matches('[data-editor-placement-select][aria-pressed="true"]')).toBe(true);
    expect(root.querySelector('[data-editor-workspace]')).toBe(shell);
  } finally {
    vi.useRealTimers();
    controller.destroy();
    game.dispose();
  }
});

it('locates a child behind a folded World branch without turning that path into an expansion preference', async () => {
  const { game, controller, root, click } = app();
  const selector = '[data-editor-explorer-pane]';
  const explorer = controller.editor.workbench.explorer;
  const locate = '[data-current="true"] [data-editor-location="type"]';
  const back = '[data-editor-workspace-action="return-location"]';
  const world = 'world';
  try {
    game.registerParsedPack(await parsePackFromZipBuffer(await readFile('datapack-dev/addition-test-0.1.0.zip')),
      'workbench-locate-acceptance');
    game.setPackEnabled('workbench-locate-acceptance', true);
    game.applyEnabledPacks();
    controller.render();
    expect(controller.editor.openWorldResource({ kind: 'spot', id: 'addition-test:spot:scanner' }, true)).toBe(true);
    const pane = root.querySelector<HTMLElement>(selector)!;
    const child = pane.querySelector<HTMLElement>('[data-active-resource="true"]')!;
    const parent = child.parentElement!.closest('li')!;
    const key = (parent as HTMLElement).dataset.editorPlacementKey!;
    const expand = () => [...root.querySelectorAll<HTMLButtonElement>(selector + ' [data-editor-expand]')]
      .find(element => element.dataset.editorPlacementKey === key)!;
    if (expand().getAttribute('aria-expanded') !== 'true') expand().click();
    expand().click();
    expect(expand().getAttribute('aria-expanded')).toBe('false');
    expect(explorer.snapshot(world).expandedOverrides[key]).toBe(false);
    expect(pane.querySelector('[data-editor-explorer-query]')).toBeNull();
    explorer.setQuery(world, 'default', 'scanner');
    explorer.setExpanded(world, key, false, 'search');
    expect(explorer.snapshot(world).searchExpandedOverrides[key]).toBe(false);
    const prior = explorer.snapshot(world);
    const port = root.querySelector<HTMLElement>(selector + ' [data-scroll-key]')!;
    port.scrollTop = 42;

    const change = (value: EditorWorkspaceView) =>
      setEditorWorkspaceView(root.querySelector<HTMLElement>('[data-editor-workspace]')!, ['left','right'], value);
    change('focus');
    change('three');
    expect(root.querySelector(selector)).toBe(pane);
    expect(explorer.query(world, 'default')).toBe('scanner');
    expect(port.scrollTop).toBe(42);
    expect(expand().getAttribute('aria-expanded')).toBe('false');

    click(locate);
    expect(expand().getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement?.closest('[data-editor-reveal-target]')).not.toBeNull();
    expect(explorer.snapshot(world).expandedOverrides).toEqual(prior.expandedOverrides);
    expect(explorer.snapshot(world).searchExpandedOverrides).toEqual(prior.searchExpandedOverrides);
    click(back);
    expect(expand().getAttribute('aria-expanded')).toBe('false');
    expect(explorer.query(world, 'default')).toBe('scanner');
    expect(explorer.snapshot(world).reveal).toBeUndefined();
    expect(root.querySelector<HTMLElement>(selector + ' [data-scroll-key]')!.scrollTop).toBe(42);

    // Explicitly closing a temporarily exposed ancestor affects only the live search layer.
    click(locate);
    expand().click();
    expect(expand().getAttribute('aria-expanded')).toBe('false');
    expect(explorer.snapshot(world).reveal).toBeUndefined();
    expect(explorer.snapshot(world).expandedOverrides).toEqual(prior.expandedOverrides);
    expect(root.querySelector('[data-editor-workspace-action="toggle-focus"]')).toBeNull();
  } finally {
    controller.destroy();
    game.dispose();
  }
});

it('restores the previous successor order after a reused tool fails to mount', () => {
  const { game, controller, click, root } = app();
  const management = '[data-editor-work-type="pack-management"]';
  try {
    controller.editor.openWorldBrowser(true);
    const instances = controller.editor.browseInstances;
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

    const project = controller.editor.workbench.projectTool.bind(controller.editor.workbench);
    const brokenMount = vi.fn(() => { throw new Error('tool mount failed'); });
    vi.spyOn(controller.editor.workbench, 'projectTool').mockImplementation((context, instance) => {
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
    const createProjection = controller.editor.createEditorWorkbenchProjection.bind(controller.editor);
    const initialFailure = vi.spyOn(controller.editor, 'createEditorWorkbenchProjection').mockImplementation(context => {
      const next = createProjection(context);
      return { ...next, frame: { ...next.frame, columns: next.frame.columns.map(column => column.slot === 'center'
        ? { ...column, bind: () => { throw new Error('initial mount failed'); } } : column) } };
    });
    expect(controller.editor.openWorldResource(scanner, true)).toBe(false);
    expect(controller.editor.workbench.isOpen).toBe(false);
    expect(controller.panelState.workspaceNavigation).toBe(oldRoute);
    expect(controller.editor.browseInstances.snapshot().instances).toHaveLength(0);
    expect(root.firstElementChild).toBe(oldShell);
    initialFailure.mockRestore();
    expect(controller.editor.openWorldResource(scanner, true)).toBe(true);
    const instances = controller.editor.browseInstances;
    const original = instances.active!;
    const originalFrame = root.querySelector<HTMLElement>('[data-workspace-instance="editor-workbench"]')!;
    const search = originalFrame.querySelector<HTMLButtonElement>('[data-active-resource] > .editor-directory-heading > [data-editor-placement-select]')!;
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
    const nested = vi.fn(() => controller.editor.openWorldResource(scanner));
    const project = controller.editor.workbench.projectTool.bind(controller.editor.workbench);
    const injection = vi.spyOn(controller.editor.workbench, 'projectTool').mockImplementation((context, instance) => {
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
    const projection = controller.editor.createEditorWorkbenchProjection.bind(controller.editor);
    const successorFailure = vi.spyOn(controller.editor, 'createEditorWorkbenchProjection').mockImplementation(context => {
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
    expect(document.activeElement).toBe(root.querySelector('[data-active-resource] > .editor-directory-heading > [data-editor-placement-select]'));
    expect(game.getRunningPackRevision()).toBe(revision);

    const treeScroll = root.querySelector('[data-world-tree]')!.closest<HTMLElement>('[data-scroll-key]')!;
    treeScroll.scrollTop = 48;
    controller.closeEditorWorkspace();
    expect(controller.editor.openWorldResource(scanner, true)).toBe(true);
    expect(root.querySelector('[data-world-tree]')!.closest<HTMLElement>('[data-scroll-key]')!.scrollTop).toBe(48);
  } finally {
    controller.destroy();
    game.dispose();
  }
});
