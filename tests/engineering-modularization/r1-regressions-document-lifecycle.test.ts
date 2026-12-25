// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import * as runtimeEditorActions from '../../src/ui/runtime-editor/actions';
import type { EditorResourceOpenRequest } from '../../src/ui/workspace/editor-resource-request';
import type { StoryDirectoryBrowseState } from '../../src/ui/story-editor/directory-instance';
import { app } from './r1-regressions-fixture';

it('keeps one World tab per source and resource and can duplicate its view', () => {
  const { game, controller, click } = app();
  try {
    const init = [...game.registry.inits.values()][0];
    const area = [...game.registry.areas.values()].find(item => item.initId === init.id)!;
    const sourceKey = `pack:${game.getRunningPackId('base')}`;
    expect(controller.editor.openWorldResource({ kind: 'init', id: init.id }, true)).toBe(true);
    const initTab = controller.editor.browseInstances.activeId;
    expect(controller.editor.dispatchEditorResource({ origin: 'instance-link', sourceKey,
      resource: { providerKey: 'world', kind: 'area', id: area.id, resourceKey: `area:${area.id}` } })).toBe(true);
    const areaTab = controller.editor.browseInstances.activeId;
    expect(areaTab).not.toBe(initTab);
    expect(controller.editor.dispatchEditorResource({ origin: 'explorer-placement', sourceKey,
      resource: { providerKey: 'world', kind: 'init', id: init.id, resourceKey: `init:${init.id}` } })).toBe(true);
    expect(controller.editor.browseInstances.activeId).toBe(initTab);
    click('[data-editor-workspace-action="duplicate"]');
    expect(controller.editor.browseInstances.activeId).not.toBe(initTab);
    expect(controller.editor.browseInstances.active?.reuseKey).toBe(controller.editor.browseInstances.get(initTab!)?.reuseKey);
    expect(controller.editor.activateEditorBrowseInstance(areaTab!)).toBe(true);
    expect(controller.editor.activeWorldBrowseInstance()?.state.provider.target?.id).toBe(area.id);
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
    expect(controller.editor.dispatchEditorResource(first)).toBe(true);
    const original = controller.editor.browseInstances.active;
    const detail = root.querySelector('[data-world-detail]');
    expect(controller.editor.dispatchEditorResource(first)).toBe(true);
    expect(controller.editor.browseInstances.activeId).toBe(original?.id);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    expect(controller.editor.dispatchEditorResource(second)).toBe(false);
    expect(openB).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    ready.mockReturnValueOnce(false);
    expect(controller.editor.dispatchEditorResource(second)).toBe(false);
    expect(controller.editor.activeWorldBrowseInstance()?.state.provider.recovery?.sourceKey).toBe(first.sourceKey);
    const project = controller.editor.createEditorWorkbenchProjection.bind(controller.editor);
    const failMount = vi.spyOn(controller.editor, 'createEditorWorkbenchProjection').mockImplementationOnce(ctx => {
      const next = project(ctx);
      return { ...next, frame: { ...next.frame, columns: next.frame.columns.map(column => column.slot === 'center'
        ? { ...column, bind: () => { throw new Error('恢复挂载失败'); } } : column) } };
    });
    expect(controller.editor.dispatchEditorResource(second)).toBe(false);
    expect(controller.editor.activeWorldBrowseInstance()?.state.provider.recovery?.sourceKey).toBe(first.sourceKey);
    expect(openB).not.toHaveBeenCalled();
    failMount.mockRestore();
    expect(controller.editor.dispatchEditorResource(second)).toBe(true);
    expect(controller.editor.browseInstances.activeId).toBe(original?.id);
    expect(controller.editor.activeWorldBrowseInstance()?.state.provider.recovery?.sourceKey).toBe(second.sourceKey);
    expect(openA).toHaveBeenCalledTimes(2);
    expect(openB).toHaveBeenCalledOnce();
    expect(detail).not.toBeNull();
  } finally { controller.destroy(); game.dispose(); }
});

it.each(['button', 'middle click'])('closes a dirty background Directory using %s without remounting active Story', method => {
  const { game, controller, root, click } = app();
  try {
    const init = [...game.registry.inits.values()][0];
    expect(controller.editor.openWorldResource({ kind: 'init', id: init.id }, true)).toBe(true);
    const worldId = controller.editor.browseInstances.activeId;
    expect(controller.editor.openStoryDirectoryResource({ sourceKey: '', initId: init.id, logicalDirectoryKey: '' })).toBe(true);
    const directory = controller.editor.browseInstances.active!;
    (directory.state as StoryDirectoryBrowseState).management.working.create = 'path';
    const story = [...game.registry.stories.values()][0];
    expect(controller.editor.storyEditor.openFromExplorer({ kind: 'story', id: story.id }, '')).toBe(true);
    const storyRecord = controller.editor.browseInstances.active;
    const storyMount = root.querySelector('.story-editor-flow');
    expect(storyMount).not.toBeNull();
    const route = controller.panelState.workspaceNavigation;
    const prepare = vi.spyOn(controller.editor.storyEditor, 'prepareManagedBrowseActivation');
    const confirmation = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const close = `[data-editor-workspace-action="close"][data-editor-instance="${directory.id}"]`;
    const requestClose = () => {
      if (method === 'button') { click(close); return; }
      const tab = root.querySelector(`[data-editor-tab="${directory.id}"]`)!;
      const event = new MouseEvent('auxclick', { button: 1, bubbles: true, cancelable: true });
      expect(tab.dispatchEvent(event)).toBe(false);
    };
    requestClose();
    expect(controller.editor.browseInstances.get(directory.id)).toBe(directory);
    confirmation.mockReturnValue(true);
    requestClose();
    expect(controller.editor.browseInstances.get(directory.id)).toBeUndefined();
    expect(controller.editor.browseInstances.activeId).toBe(storyRecord?.id);
    expect(root.querySelector('.story-editor-flow')).toBe(storyMount);
    expect(controller.panelState.workspaceNavigation).toBe(route);
    expect(controller.editor.browseInstances.get(worldId!)).toBeDefined();
    expect(prepare).not.toHaveBeenCalled();
  } finally { controller.destroy(); game.dispose(); }
});

it('keeps the active Story instance and its mounted document when another Story fails to mount', () => {
  const { game, controller, root } = app();
  try {
    const [first, second] = [...game.registry.stories.values()];
    controller.editor.openWorldBrowser(true);
    expect(controller.editor.storyEditor.openFromExplorer({ kind: 'story', id: first.id }, '')).toBe(true);
    const before = controller.editor.browseInstances.captureTransition();
    const mounted = root.querySelector('.story-editor-flow');
    expect(mounted).not.toBeNull();
    const render = controller.editor.createEditorWorkbenchProjection.bind(controller.editor);
    const failMount = vi.spyOn(controller.editor, 'createEditorWorkbenchProjection').mockImplementationOnce(ctx => {
      const next = render(ctx);
      return { ...next, frame: { ...next.frame, columns: next.frame.columns.map(column => column.slot === 'center'
        ? { ...column, bindingKey: `${column.bindingKey}:failed`, bind: () => { throw new Error('Story 列挂载失败'); } } : column) } };
    });
    expect(controller.editor.storyEditor.openFromExplorer({ kind: 'story', id: second.id }, '')).toBe(false);
    expect(controller.editor.browseInstances.captureTransition()).toEqual(before);
    expect(controller.editor.storyEditor.state.target?.id).toBe(first.id);
    expect(root.querySelector('.story-editor-flow')).toBe(mounted);
    failMount.mockRestore();
    expect(controller.editor.storyEditor.openFromExplorer({ kind: 'story', id: second.id }, '')).toBe(true);
  } finally { controller.destroy(); game.dispose(); }
});

it('changes a registered Explorer without changing the active document or pack browser', () => {
  const { game, controller, root, click } = app();
  try {
    controller.editor.openWorldBrowser(true);
    const document = controller.editor.browseInstances.active!;
    const center = root.querySelector('[data-world-detail]');
    click('[data-editor-work-type="story"]');
    expect(controller.editor.browseInstances.active).toBe(document);
    expect(root.querySelector('[data-world-detail]')).toBe(center);
    click('[data-editor-work-type="pack-management"]');
    const tool = controller.editor.browseInstances.active!;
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
      expect(controller.editor.workbench.activeExplorerType).toBe(type);
      expect(controller.columns.node(explorerId)).not.toBe(left);
      expect(controller.columns.node(explorerId)?.dataset.columnBinding).toBe(`${type}-explorer`);
      expect(controller.columns.node(centerId)).toBe(centerColumn);
      expect(controller.columns.node(rightId)).toBe(rightColumn);
      expect(controller.editor.browseInstances.active).toBe(tool);
      expect(root.querySelector(activeTab)).toBe(tab);
    }
    controller.render();
    assertRail('world');
    expect(root.querySelector<HTMLElement>(activeTab)?.dataset.editorInstance).toBe(tool.id);
  } finally { controller.destroy(); game.dispose(); }
});
