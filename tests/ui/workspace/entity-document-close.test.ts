// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { Blob as NodeBlob } from 'node:buffer';
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../../src/app/runtime-bootstrap';
import { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';
import { UIController } from '../../../src/ui/controller/controller';
import { editorLayout } from '../../../src/ui/workspace/editor-workspace';
import { workingEntityFiles } from '../../../src/data-services/datapack/working-definitions';
import '../../../src/ui/runtime/service-definitions';

function gate() {
  let release!: () => void;
  const waiting = new Promise<void>(resolve => { release = resolve; });
  return { release, waiting };
}

it('makes cancel, discard and save-close local to the exact view while IDB is delayed or rejects', async () => {
  vi.stubGlobal('Blob', NodeBlob);
  const name = 'entity-close-test';
  const store = new IndexedDbPackSnapshotStore(name);
  const peer = new IndexedDbPackSnapshotStore(name);
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const root = document.body.appendChild(document.createElement('main'));
  const beforeLayout = editorLayout.state;
  const r2 = gate(), r3 = gate(), reattach = gate(), remount = gate(), remountCommitted = gate();
  let ui: UIController | undefined;
  try {
    await game.restorePackManager(store);
    await game.workingCopies.restore(store);
    game.applyEnabledPacks();
    const base = game.getRunningPackId?.('base')!;
    const item = game.getPackRecord?.(base)?.datapack.items?.find(item => item.name && typeof item.description === 'string')!;
    expect(item).toBeTruthy();
    const fork = await game.createAuthorEditingPack(base, 'entity-close-draft');
    expect(fork.ok, fork.message).toBe(true);
    const record = fork.packRecordId!;
    const outcome = await game.applyWorkspaceConfiguration({
      enabledIds: library.configuration().enabledIds.map(id => id === base ? record : id),
      order: library.configuration().order,
    }, true);
    expect(outcome.ok, outcome.message).toBe(true);
    await game.openAuthoringWorkingView(record);
    const ctrl = ui = new UIController(game, root, undefined, configuration);
    ctrl.enterInit('base:init:schale_office');
    ctrl.editor.openStoryEditor(true);

    const click = (selector: string, from: ParentNode = root) => {
      const button = from.querySelector<HTMLButtonElement>(selector);
      expect(button, selector).toBeTruthy();
      button!.click();
    };
    const field = (key: string) => root.querySelector<HTMLTextAreaElement>(`[data-neo-entity-field="${key}"]`)!;
    const type = (key: string, value: string) => {
      const control = field(key);
      control.focus();
      control.value = value;
      control.dispatchEvent(new Event('input', { bubbles:true }));
    };
    const closeView = (id: string) => click(`[data-editor-workspace-action="close"][data-editor-instance="${id}"]`);
    const choose = (action: string) => click(`[data-modal-action="${action}"]`, document);
    const status = (part: string, from: ParentNode = root) => from.querySelector(part)?.textContent ?? '';
    const row = async () => {
      const { files } = (await peer.pinAuthorFiles([record])).get(record)!;
      const copy = game.workingCopies.get(record)!;
      const path = workingEntityFiles(copy, ['items'], item.id).find(file => file.rows.some(row => row.id === item.id))!.path;
      return JSON.parse(await files.find(file => file.path === path)!.bytes.text()).items.find((row: { id: string }) => row.id === item.id);
    };

    await vi.waitFor(() => expect(ctrl.editor.openAuthorDeclaration(record, 'items', item.id)).toBe(true));
    await vi.waitFor(() => expect(field('name')?.value).toBe(item.name));
    const first = ctrl.editor.browseInstances.active!;
    type('description', '另一个标签的未提交输入');
    click('[data-editor-workspace-action="duplicate"]');
    const second = ctrl.editor.browseInstances.active!;
    const beforeInvalid = game.workingCopies.get(record)!;
    type('maxStack', '-2');
    closeView(second.id);
    choose('save-view');
    await vi.waitFor(() => expect(status('[data-author-close-status]', document)).toContain('正整数'));
    expect(ctrl.editor.browseInstances.activeId).toBe(second.id);
    expect(game.workingCopies.get(record)).toBe(beforeInvalid);
    expect(field('maxStack').value).toBe('-2');
    choose('cancel-close');
    type('maxStack', String(item.maxStack));
    type('name', '将要取消的视图输入');
    closeView(second.id);
    choose('cancel-close');
    expect(ctrl.editor.browseInstances.activeId).toBe(second.id);
    expect(field('name').value).toBe('将要取消的视图输入');
    closeView(second.id);
    choose('discard-view');
    expect(ctrl.editor.browseInstances.get(second.id)).toBeUndefined();
    expect(ctrl.editor.browseInstances.activeId).toBe(first.id);
    expect(field('description').value).toBe('另一个标签的未提交输入');
    expect((await row()).name).toBe(item.name);

    click('[data-editor-workspace-action="duplicate"]');
    const third = ctrl.editor.browseInstances.active!;
    const realCommit = store.commitAuthorAction.bind(store);
    const calls = vi.spyOn(store, 'commitAuthorAction')
      .mockImplementationOnce(async () => { await r2.waiting; throw new DOMException('quota', 'QuotaExceededError'); })
      .mockImplementationOnce(async (id, batch) => { await r3.waiting; return realCommit(id, batch); })
      .mockImplementation(realCommit);
    type('name', '第一次接受');
    closeView(third.id);
    choose('save-view');
    choose('save-view');
    await vi.waitFor(() => expect(calls).toHaveBeenCalledTimes(1));
    expect(ctrl.editor.browseInstances.activeId).toBe(third.id);
    expect((await row()).name).toBe(item.name);
    choose('cancel-close');
    type('name', '更晚的本地修改');
    r2.release();
    await vi.waitFor(() => expect(game.workingCopies.authorSaveState(record)).toBe('failed'));
    expect(field('name').value).toBe('更晚的本地修改');
    expect(status('[data-neo-entity-status]')).not.toContain('已保存');
    closeView(third.id);
    choose('save-view');
    await vi.waitFor(() => expect(calls).toHaveBeenCalledTimes(2));
    expect(ctrl.editor.browseInstances.get(third.id)).toBeTruthy();
    expect((await row()).name).toBe(item.name);
    r3.release();
    await vi.waitFor(() => expect(ctrl.editor.browseInstances.get(third.id)).toBeUndefined());
    expect(ctrl.editor.browseInstances.activeId).toBe(first.id);
    expect(field('description').value).toBe('另一个标签的未提交输入');
    expect((await row()).name).toBe('更晚的本地修改');
    expect((await row()).description).toBe(item.description);
    click('[data-editor-workspace-action="duplicate"]');
    await vi.waitFor(() => expect(field('name')?.value).toBe('更晚的本地修改'));
    expect(status('[data-neo-entity-status]')).not.toContain('已保存');
    // Current outbox preserves the first accepted transaction and its retry, then
    // independently persists the newer revision. Remount must not replay either.
    expect(calls).toHaveBeenCalledTimes(3);
    const attempts=calls.mock.calls.map(([id,commit])=>({id,files:commit.files.map(f=>f.path),head:commit.expected.head,...commit.batch.actions[0]}));
    expect(attempts.map(a=>[a.requested.revision,a.attempt,a.head])).toEqual([[1,1,0],[1,2,0],[2,1,1]]);
    expect(attempts[0].actionId).toBe(attempts[1].actionId);
    expect(attempts[2].actionId).not.toBe(attempts[1].actionId);
    expect(attempts.every(a=>a.id===record&&a.files.length===1&&a.files[0].includes(encodeURIComponent(item.id)))).toBe(true);
    const fourth = ctrl.editor.browseInstances.active!;
    calls.mockImplementationOnce(async (id, batch) => { await reattach.waiting; return realCommit(id, batch); });
    type('name', '取消等待后仍是同一次提交');
    closeView(fourth.id);
    choose('save-view');
    await vi.waitFor(() => expect(calls).toHaveBeenCalledTimes(4));
    choose('cancel-close');
    click(`[data-editor-workspace-action="activate"][data-editor-instance="${first.id}"]`);
    expect(ctrl.editor.browseInstances.activeId).toBe(first.id);
    expect(field('description').value).toBe('另一个标签的未提交输入');
    click(`[data-editor-workspace-action="activate"][data-editor-instance="${fourth.id}"]`);
    closeView(fourth.id);
    choose('save-view');
    await vi.waitFor(() => expect(status('[data-author-close-status]', document)).toContain('正在保存'));
    expect(calls).toHaveBeenCalledTimes(4);
    expect((await row()).name).toBe('更晚的本地修改');
    reattach.release();
    await vi.waitFor(() => expect(ctrl.editor.browseInstances.get(fourth.id)).toBeUndefined());
    expect((await row()).name).toBe('取消等待后仍是同一次提交');
    expect(calls).toHaveBeenCalledTimes(4);

    // No second save is required just to display the outcome of the existing work.
    click('[data-editor-workspace-action="duplicate"]');
    const fifth = ctrl.editor.browseInstances.active!;
    calls.mockImplementationOnce(async (id, batch) => { await remount.waiting;try{return await realCommit(id,batch);}finally{remountCommitted.release();} });
    type('name', '换回原标签后显示正式回执');
    click('[data-neo-entity-save]');
    await vi.waitFor(() => expect(calls).toHaveBeenCalledTimes(5));
    await vi.waitFor(() => expect(status('[data-neo-entity-status]')).toContain('正在保存'));
    click(`[data-editor-workspace-action="activate"][data-editor-instance="${first.id}"]`);
    expect(ctrl.editor.browseInstances.activeId).toBe(first.id);
    click(`[data-editor-workspace-action="activate"][data-editor-instance="${fifth.id}"]`);
    expect(ctrl.editor.browseInstances.activeId).toBe(fifth.id);
    await vi.waitFor(() => expect(status('[data-neo-entity-status]')).toContain('正在保存'));
    expect((await row()).name).toBe('取消等待后仍是同一次提交');
    remount.release();
    await remountCommitted.waiting;
    expect((await row()).name).toBe('换回原标签后显示正式回执');
    await vi.waitFor(() => expect(status('[data-neo-entity-status]')).toMatch(/^已保存 r[0-9]+$/));
    expect(calls).toHaveBeenCalledTimes(5);
  } finally {
    r2.release(); r3.release(); reattach.release(); remount.release();
    ui?.destroy(); game.dispose();
    await store.close(); await peer.close();
    root.remove();

    editorLayout.setView(beforeLayout.view);
    localStorage.clear();
    vi.unstubAllGlobals();
  }
}, 35_000);
