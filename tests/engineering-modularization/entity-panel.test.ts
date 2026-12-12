// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { UIController } from '../../src/ui/controller/controller';
import { createEditorWorkspaceColumn } from '../../src/ui/workspace/editor-workspace-frame';
import '../../src/ui/runtime/service-definitions';

it('opens a read-only item through the rail and preserves the active tab on explorer changes', () => {
  const {game,configuration} = createAppRuntimeWithLibrary();
  game.applyEnabledPacks();
  const root = document.body.appendChild(document.createElement('div'));
  const ctrl = new UIController(game,root,undefined,configuration);
  try {
    ctrl.openWorldBrowser(true);
    const before = ctrl.browseInstances.active;
    expect(ctrl.setActiveEditorExplorer('economy')).toBe(true);
    expect(ctrl.browseInstances.active).toBe(before);
    expect(root.querySelector('[data-editor-work-type="entity-document"]')).toBeNull();
    const item = root.querySelector<HTMLButtonElement>('[data-entity-open]');
    expect(item).toBeTruthy();
    item!.click();
    expect(ctrl.browseInstances.active?.providerKey).toBe('entity-document');
    expect(root.querySelector<HTMLTextAreaElement>('[data-entity-field="name"]')?.readOnly).toBe(true);
    expect(ctrl.setActiveEditorExplorer('world')).toBe(true);
    expect(ctrl.browseInstances.active?.providerKey).toBe('entity-document');
    expect(ctrl.locateActiveEditorResource('type')).toBe(true);
    expect(ctrl.workbench.activeExplorerType).toBe('economy');
    for (const type of ['characters','rules','operations','presentation','datapacks','story','world']) {
      expect(ctrl.setActiveEditorExplorer(type)).toBe(true);
      expect(ctrl.browseInstances.active?.providerKey).toBe('entity-document');
    }
  } finally {ctrl.destroy();game.dispose();root.remove();}
});
