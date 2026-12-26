// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary, loadDefaultDatapack } from '../../../src/app/runtime-bootstrap';
import { UIController } from '../../../src/ui/controller/controller';
import { EditorLayoutService, editorLayout } from '../../../src/ui/workspace/editor-workspace';
import '../../../src/ui/runtime/service-definitions';

it('restores the advanced workbench from the Next settings page', () => {
  const previousMode = editorLayout.state.mode;
  const previousStorage = new Map(Object.entries(localStorage));
  localStorage.clear();
  localStorage.setItem('acprogram.editor-layout.v1', JSON.stringify({ mode: 'classic', ribbon: 'compact', widths: { left: 410 } }));
  const restored = new EditorLayoutService();
  expect(restored.state).toMatchObject({ mode: 'advanced', ribbon: 'compact', widths: { left: 410 } });

  const { game, configuration } = createAppRuntimeWithLibrary();
  loadDefaultDatapack(game);
  const root = document.body.appendChild(document.createElement('main'));
  const ui = new UIController(game, root, undefined, configuration);
  const mute = vi.spyOn(console, 'debug').mockImplementation(() => {});
  try {
    ui.mount();
    ui.navigateToService('settings');
    ui.render();
    expect(root.querySelector('[data-next-settings-page]')).not.toBeNull();
    const oldEntries = '#story-editor-launch, #world-editor-launch, #runtime-editor-launch';
    const launch = () => {
      expect(root.querySelector(oldEntries)).toBeNull();
      expect(root.querySelectorAll('#advanced-editor-launch')).toHaveLength(1);
      root.querySelector<HTMLButtonElement>('#advanced-editor-launch')!.click();
      expect(ui.editor.workbench.isOpen).toBe(true);
      const shell = root.querySelector<HTMLElement>('[data-editor-workspace]')!;
      expect(shell.dataset.editorWorkspaceMode).toBe('advanced');
      expect(shell.querySelector('[data-editor-workspace-action="mode"]')).toBeNull();
      expect(shell.querySelector('[data-editor-work-type="story"]')).not.toBeNull();
      expect(shell.querySelector('[data-editor-work-type="world"]')).not.toBeNull();
    };
    // A session explicitly in classic layout also recovers into the advanced workbench.
    editorLayout.setMode('classic');
    launch();
    const world = [...game.registry.areas.values()][0]!;
    expect(ui.editor.openWorldResource({ kind: 'area', id: world.id }, true)).toBe(true);
    const active = ui.editor.browseInstances.activeId;
    ui.closeEditorWorkspace();
    expect(ui.editor.workbench.isOpen).toBe(false);


    ui.navigateToService('settings');
    ui.render();
    expect(root.querySelector('[data-next-settings-page]')).not.toBeNull();
    launch();
    expect(ui.editor.browseInstances.activeId).toBe(active);
    expect(ui.editor.activeWorldBrowseInstance()).toBeDefined();
  } finally {
    ui.destroy(); game.dispose(); root.remove(); mute.mockRestore();
    editorLayout.setMode(previousMode);
    localStorage.clear();
    for (const [key, value] of previousStorage) localStorage.setItem(key, value);
  }
});
