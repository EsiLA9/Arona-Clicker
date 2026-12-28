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
    const neo = () => root.querySelector<HTMLButtonElement>('[data-editor-workspace-action="neo"]')!;
    const blank = () => {
      expect(neo().getAttribute('aria-pressed')).toBe('true');
      for (const slot of ['center', 'right']) {
        const pane = root.querySelector('[data-workspace-column="' + slot + '"]')!;
        expect(pane.querySelector('.workspace-column__header')).toBeNull();
        expect(pane.querySelector('.workspace-column__body')!.innerHTML).toBe('');
      }
    };
    neo().click();
    blank();
    expect(new EditorLayoutService().state.neo).toBe(true);
    const other = [...game.registry.areas.values()][1]!;
    expect(ui.editor.openWorldResource({ kind: 'area', id: other.id }, true)).toBe(true);
    expect(ui.editor.browseInstances.activeId).not.toBe(active);
    blank();
    expect(ui.editor.openWorldResource({ kind: 'area', id: world.id }, true)).toBe(true);
    blank();
    ui.closeEditorWorkspace();
    expect(ui.editor.workbench.isOpen).toBe(false);


    ui.navigateToService('settings');
    ui.render();
    expect(root.querySelector('[data-next-settings-page]')).not.toBeNull();
    launch();
    blank();
    neo().click();
    expect(new EditorLayoutService().state.neo).toBe(false);
    expect(root.querySelector('[data-workspace-column="center"] .workspace-column__body')!.innerHTML).not.toBe('');
    expect(ui.editor.browseInstances.activeId).toBe(active);
    expect(ui.editor.activeWorldBrowseInstance()).toBeDefined();
  } finally {
    ui.destroy(); game.dispose(); root.remove(); mute.mockRestore();
    editorLayout.setNeo(false);
    editorLayout.setMode(previousMode);
    localStorage.clear();
    for (const [key, value] of previousStorage) localStorage.setItem(key, value);
  }
});


it('keeps only valid view choices by page and control, independently of layout preferences', () => {
  const key='acprogram.editor-view-preferences.v1';
  const previous=localStorage.getItem(key);
  try {
    localStorage.setItem(key,'{"pic.center.background":"invalid","story.right.inspector":"relations"}');
    const layout=new EditorLayoutService();
    expect(layout.viewChoice('pic.center.background')).toBe('checker');
    expect(layout.viewChoice('story.right.inspector')).toBe('relations');
    expect(layout.viewChoice('entry.center.page')).toBe('basic');
    layout.setViewChoice('pic.center.background','dark');
    layout.setViewChoice('entry.center.page','organize');
    const restored=new EditorLayoutService();
    expect(restored.viewChoice('pic.center.background')).toBe('dark');
    expect(restored.viewChoice('story.right.inspector')).toBe('relations');
    expect(restored.viewChoice('entry.center.page')).toBe('organize');
    expect(restored.viewChoice('story.right.designer')).toBe('basic');
  } finally { if(previous===null)localStorage.removeItem(key);else localStorage.setItem(key,previous); }
});
