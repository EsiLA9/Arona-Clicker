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
    const neoArea = (area:typeof world) => {
      expect(neo().getAttribute('aria-pressed')).toBe('true');
      const center=root.querySelector('[data-workspace-column="center"]')!;
      const right=root.querySelector('[data-workspace-column="right"]')!;
      expect(center.querySelector('[data-world-detail]')).not.toBeNull();
      expect(center.querySelector<HTMLTextAreaElement>('[data-ias-working-field="description"]')?.value).toBe(area.description??'');
      expect(right.querySelector('[data-neo-world-info]')?.textContent).toContain(area.id);
      expect(right.querySelector('[data-neo-author-relations]')).not.toBeNull();
      expect(center.querySelector('[data-ias-working-field]:not([readonly]):not([disabled])')).toBeNull();
    };
    neo().click();
    neoArea(world);
    expect(new EditorLayoutService().state.neo).toBe(true);
    const other = [...game.registry.areas.values()][1]!;
    expect(ui.editor.openWorldResource({ kind: 'area', id: other.id }, true)).toBe(true);
    expect(ui.editor.browseInstances.activeId).not.toBe(active);
    neoArea(other);
    expect(ui.editor.openWorldResource({ kind: 'area', id: world.id }, true)).toBe(true);
    neoArea(world);
    ui.closeEditorWorkspace();
    expect(ui.editor.workbench.isOpen).toBe(false);


    ui.navigateToService('settings');
    ui.render();
    expect(root.querySelector('[data-next-settings-page]')).not.toBeNull();
    launch();
    neoArea(world);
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

it('keeps the legitimate Story home and directory management usable in NEO',()=>{
  const {game,configuration}=createAppRuntimeWithLibrary();loadDefaultDatapack(game);
  const root=document.body.appendChild(document.createElement('main'));
  const ui=new UIController(game,root,undefined,configuration),old=editorLayout.state.neo;
  try{
    editorLayout.setNeo(true);ui.editor.openStoryEditor(true);ui.flushUIUpdates();
    const home=root.querySelector<HTMLButtonElement>('[data-editor-workspace-action="story-home"]');
    expect(home).not.toBeNull();home!.click();ui.flushUIUpdates();
    expect(ui.editor.browseInstances.active?.providerKey).toBe('story');
    expect(ui.editor.browseInstances.active?.target?.view).toBe('blank');
    expect(root.querySelector('[data-workspace-column="center"]')?.textContent).toContain('从左栏选择或新建 Story');
    expect(root.textContent).not.toContain('尚未提供 NEO 编辑页');
    expect(ui.editor.openStoryDirectoryResource({sourceKey:'',initId:'base:init:schale_office',logicalDirectoryKey:'@legacy/main'})).toBe(true);
    ui.flushUIUpdates();
    expect(ui.editor.browseInstances.active?.providerKey).toBe('story-directory');
    expect(root.querySelector('[data-editor-key="directory-content"]')).not.toBeNull();
    expect(root.querySelector('[data-editor-key="directory-details"]')).not.toBeNull();
    expect(root.textContent).not.toContain('尚未提供 NEO 编辑页');
  }finally{ui.destroy();game.dispose();root.remove();editorLayout.setNeo(old);}
});