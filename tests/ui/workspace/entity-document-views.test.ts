// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../../src/app/runtime-bootstrap';
import { UIController } from '../../../src/ui/controller/controller';
import { editorLayout } from '../../../src/ui/workspace/editor-workspace';
import { changeWorkingDefinitions } from '../../../src/data-services/datapack/working-definitions';
import { workingFileText } from '../../../src/data-services/datapack/working-copy';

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
    controller.enterInit('base:init:schale_office');
    controller.editor.openStoryEditor(true);
    const ctrl = controller;
    const item = base.datapack.items!.find(row => typeof row.name === 'string')!;
    const name = () => root.querySelector<HTMLInputElement | HTMLTextAreaElement>('[data-neo-entity-field="name"]')!;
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

    await vi.waitFor(() => expect(ctrl.editor.openAuthorDeclaration(edit.id, 'items', item.id)).toBe(true));
    await vi.waitFor(() => expect(name()?.value).toBe(item.name));
    const first = ctrl.editor.browseInstances.active!;
    click('[data-editor-workspace-action="duplicate"]');
    const second = ctrl.editor.browseInstances.active!;
    expect(second.id).not.toBe(first.id);
    expect(second.resourceKey).toBe(first.resourceKey);
    const input = type('只属于第二个标签');
    click('[data-editor-workspace-action="close"][data-editor-instance="' + first.id + '"]');
    expect(document.activeElement).toBe(input);
    expect(name().value).toBe('只属于第二个标签');
    click('[data-editor-workspace-action="duplicate"]');
    const third = ctrl.editor.browseInstances.active!;
    expect(third.id).not.toBe(second.id);
    expect(name().value).toBe(item.name);
    type('第三个标签提交');
    const revision = game.workingCopies.get(edit.id)!.revision;
    click('[data-neo-entity-save]');
    await vi.waitFor(() => expect(game.workingCopies.get(edit.id)!.revision).toBeGreaterThan(revision));
    await vi.waitFor(() => expect(root.querySelector('[data-neo-entity-status]')?.textContent).toContain('已保存'));
    click('[data-editor-workspace-action="activate"][data-editor-instance="' + second.id + '"]');
    const conflictRevision=game.workingCopies.get(edit.id)!;
    click('[data-neo-entity-save]');
    await vi.waitFor(() => expect(root.querySelector('[data-neo-entity-status]')?.textContent).toContain('原输入仍保留'));
    expect(game.workingCopies.get(edit.id)).toBe(conflictRevision);
    expect(name().value).toBe('只属于第二个标签');
    click('[data-neo-discard-input]');
    await vi.waitFor(() => expect(name()?.value).toBe('第三个标签提交'));
    expect(root.querySelector('[data-neo-entity-status]')?.textContent).not.toContain('原输入仍保留');

    // These two publications happen without giving the render queue a chance to see
    // a missing row, while the unfinished view is in the background.
    type('旧声明的未提交输入');
    expect(ctrl.editor.activateEditorBrowseInstance(third.id)).toBe(true);
    const identity = { recordId: edit.id, table: 'items', key: item.id } as const;
    const resolved = ctrl.editor.authoringProjectIndex()!.resolve(identity);
    if (resolved.kind !== 'unique') throw new Error('test declaration must be unique');
    const path = resolved.row.declaration.record.source.path;
    const original = game.workingCopies.get(edit.id)!;
    const file = original.baseline.find(row => row.path === path)!;
    const previous = JSON.parse(workingFileText(original, file));
    const missing = { ...previous, items: previous.items.filter((row: { id: string }) => row.id !== item.id) };
    const replacement = { ...previous, items: previous.items.map((row: { id: string }) =>
      row.id === item.id ? { ...row, description: '相同路径下重新创建的声明' } : row) };
    const removed = game.workingCopies.writeFrom(original, [{ path, text: JSON.stringify(missing) }]);
    const recreated = game.workingCopies.writeFrom(removed, [{ path, text: JSON.stringify(replacement) }]);
    await game.workingCopies.flush(recreated);
    expect(ctrl.editor.activateEditorBrowseInstance(second.id)).toBe(true);
    await vi.waitFor(() => {
      expect(name()?.value).toBe('旧声明的未提交输入');
    });
    expect(root.querySelector('[data-entity-retain]')).toBeNull();
    click('[data-neo-entity-save]');
    await vi.waitFor(() => expect(root.querySelector('[data-neo-entity-status]')?.textContent).toContain('原输入仍保留'));
    expect(name().value).toBe('旧声明的未提交输入');
    expect(game.workingCopies.get(edit.id)!.revision).toBe(recreated.revision);
    click('[data-neo-discard-input]');
    await vi.waitFor(() => expect(name()?.value).toBe('第三个标签提交'));

    // Unlike the previous two raw writes, this single synchronous publication leaves
    // the path, ID and edited field unchanged. Only the structural operation tells them apart.
    type('单次替换前旧输入');
    expect(ctrl.editor.activateEditorBrowseInstance(third.id)).toBe(true);
    const live = game.workingCopies.get(edit.id)!;
    const declaration = JSON.parse(workingFileText(live, file)).items.find((row: { id: string }) => row.id === item.id);
    const substituted = changeWorkingDefinitions(game.workingCopies, edit.id, live.revision, [{
      kind: 'replace', path, table: 'items', id: item.id,
      value: { ...declaration, description: '单次替换产生的另一声明' },
    }]);
    await game.workingCopies.flush(substituted);
    expect(ctrl.editor.activateEditorBrowseInstance(second.id)).toBe(true);
    await vi.waitFor(() => expect(name()?.value).toBe('单次替换前旧输入'));
    expect(root.querySelector('[data-entity-retain]')).toBeNull();
    click('[data-neo-entity-save]');
    await vi.waitFor(() => expect(root.querySelector('[data-neo-entity-status]')?.textContent).toContain('原输入仍保留'));
    expect(name().value).toBe('单次替换前旧输入');
    expect(game.workingCopies.get(edit.id)).toBe(substituted);
  } finally {
    controller?.destroy();
    game.dispose();
    root.remove();

    editorLayout.setView(old.view);
    localStorage.clear();
  }
}, 20_000);
