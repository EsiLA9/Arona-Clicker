// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../../src/app/runtime-bootstrap';
import { UIController } from '../../../src/ui/controller/controller';
import { editorLayout } from '../../../src/ui/workspace/editor-workspace';

it('uses two real entity tabs for one declaration, preserves foreground input on background close and reads accepted edits', async () => {
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const storage = { load: async () => null, save: async () => {}, clear: async () => {},
    loadWorkingCopies: async () => [], saveWorkingCopy: async () => {} };
  const root = document.body.appendChild(document.createElement('main'));
  const old = editorLayout.state;
  let controller: UIController | undefined;
  try {
    await library.restore(storage);
    await game.workingCopies.restore(storage);
    const initial = library.configuration();
    const base = library.listPacks().find(pack => pack.manifest.modName === 'base')!;
    const edit = library.createEditingPack(base.id, undefined, 'entity-views').pack;
    const configured = game.applyPackConfiguration({
      enabledIds: initial.enabledIds.map(id => id === base.id ? edit.id : id),
      order: library.configuration().order,
    });
    expect(configured.ok).toBe(true);
    await configured.persistence;
    await game.openPackWorkingCopy(edit.id);
    controller = new UIController(game, root, undefined, configuration);
    controller.resumeInit('base:init:schale_office');
    controller.openStoryEditor(true);
    const ctrl = controller;
    const item = base.datapack.items!.find(row => typeof row.name === 'string')!;
    const name = () => root.querySelector<HTMLInputElement | HTMLTextAreaElement>('[data-entity-field="name"]')!;
    const click = (selector: string) => {
      const button = root.querySelector<HTMLButtonElement>(selector);
      expect(button, selector).not.toBeNull();
      button!.click();
    };
    const type = (value: string) => {
      const field = name();
      field.focus();
      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      return field;
    };

    await vi.waitFor(() => expect(ctrl.openAuthorDeclaration(edit.id, 'items', item.id)).toBe(true));
    await vi.waitFor(() => expect(name()?.value).toBe(item.name));
    const first = ctrl.browseInstances.active!;
    click('[data-editor-workspace-action="duplicate"]');
    const second = ctrl.browseInstances.active!;
    expect(second.id).not.toBe(first.id);
    expect(second.resourceKey).toBe(first.resourceKey);
    const input = type('只属于第二个标签');
    click('[data-editor-workspace-action="close"][data-editor-instance="' + first.id + '"]');
    expect(document.activeElement).toBe(input);
    expect(name().value).toBe('只属于第二个标签');
    click('[data-editor-workspace-action="duplicate"]');
    const third = ctrl.browseInstances.active!;
    expect(third.id).not.toBe(second.id);
    expect(name().value).toBe(item.name);
    type('第三个标签提交');
    const revision = game.workingCopies.get(edit.id)!.revision;
    click('[data-entity-save]');
    await vi.waitFor(() => expect(game.workingCopies.get(edit.id)!.revision).toBeGreaterThan(revision));
    click('[data-editor-workspace-action="activate"][data-editor-instance="' + second.id + '"]');
    await vi.waitFor(() => expect(root.querySelector('[data-entity-conflict]')?.textContent).toContain('name'));
    expect(name().value).toBe('只属于第二个标签');
    click('[data-entity-discard]');
    await vi.waitFor(() => expect(name()?.value).toBe('第三个标签提交'));
    expect(root.querySelector('[data-entity-conflict]')).toBeNull();
  } finally {
    controller?.destroy();
    game.dispose();
    root.remove();
    editorLayout.setMode(old.mode);
    editorLayout.setView(old.view);
    localStorage.clear();
  }
}, 20_000);
