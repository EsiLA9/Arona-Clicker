// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import type { UIContext } from '../../../src/ui/runtime/context';
import { createEditorExplorerColumn, type EditorExplorerDescription, type EditorExplorerProvider } from '../../../src/ui/workspace/editor-explorer-column';
import { EditorExplorerService } from '../../../src/ui/workspace/editor-explorer-service';
import 'fake-indexeddb/auto';
import { Blob as NodeBlob } from 'node:buffer';
import { createAppRuntimeWithLibrary } from '../../../src/app/runtime-bootstrap';
import { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';
import { UIController } from '../../../src/ui/controller/controller';
import '../../../src/ui/runtime/service-definitions';

const ctx = { escapeHtml: (name: string) => name } as UIContext;
const description = (label: string): EditorExplorerDescription => ({
  title: label,
  panes: [{ key: 'root', title: label, listKey: 'root', scrollKey: 'root',
    tree: { positions: [], options: {}, emptyMessage: label, noMatchMessage: '没有命中' } }],
});
const unmount: (() => void)[] = [];
afterEach(() => { unmount.splice(0).forEach(close => close()); document.body.replaceChildren(); });

function mount(type: 'story' | 'world', provider: EditorExplorerProvider, pending = true) {
  const section = document.body.appendChild(document.createElement('section'));
  const column = createEditorExplorerColumn(ctx, type, new EditorExplorerService(), provider, pending ? '工作类型' : undefined);
  section.innerHTML = `<div><header class="workspace-column__header">${column.header ?? ""}</header><div class="workspace-column__body">${column.content}</div></div>`;
  const root = section.firstElementChild as HTMLElement;
  const abort = new AbortController();
  const stop = column.bind(root, abort.signal);
  let open = true;
  const close = () => { if (open) { open = false; abort.abort(); stop(); section.remove(); } };
  unmount.push(close);
  return { root, close };
}

it('enters immediately, renders distinct failure, then retries into a valid empty directory', async () => {
  const load = vi.fn<NonNullable<EditorExplorerProvider['load']>>()
    .mockRejectedValueOnce(new Error('controlled read fault')).mockResolvedValueOnce(description('目录为空'));
  const { root } = mount('story', { describe: () => description('错误路径'), load });
  expect(root.textContent).toContain('正在读取目录');
  await vi.waitFor(() => expect(root.querySelector('[role=alert]')?.textContent).toContain('controlled read fault'));
  root.querySelector<HTMLButtonElement>('[role=alert] button')!.click();
  expect(root.textContent).toContain('正在读取目录');
  await vi.waitFor(() => expect(root.textContent).toContain('目录为空'));
  expect(root.querySelector('[role=alert]')).toBeNull();
  expect(load).toHaveBeenCalledTimes(2);
  expect(load.mock.calls.map(([, retry]) => retry)).toEqual([false, true]);
});

it('ignores the first slow Story response after World and a second Story mount', async () => {
  let complete!: (result: EditorExplorerDescription) => void;
  let abandoned!: AbortSignal;
  const load: NonNullable<EditorExplorerProvider['load']> = signal => new Promise(resolve => { abandoned = signal; complete = resolve; });
  const first = mount('story', { describe: () => description('未使用'), load });
  await vi.waitFor(() => expect(complete).toBeTypeOf('function'));
  first.close();
  expect(abandoned.aborted).toBe(true);
  const world = mount('world', { describe: () => description('世界空目录') });
  await vi.waitFor(() => expect(world.root.textContent).toContain('世界空目录'));
  world.close();
  const latest = mount('story', { describe: () => description('当前目录') });
  await vi.waitFor(() => expect(latest.root.textContent).toContain('当前目录'));
  complete(description('旧结果'));
  await Promise.resolve();
  expect(latest.root.textContent).not.toContain('旧结果');
  expect(first.root.textContent).not.toContain('旧结果');
});

it('keeps existing directory rows mounted while a failed source is retried', async () => {
  const ready: EditorExplorerDescription = {
    title: '已知内容',
    panes: [{ key: 'root', title: '已知内容', scrollKey: 'root', listKey: 'root',
      tree: { positions: [{ placementKey: 'known', label: '仍可阅读', searchableText: ['仍可阅读'] }],
        options: {}, emptyMessage: '空目录', noMatchMessage: '没有命中' } }],
  };
  let finish!: (result: EditorExplorerDescription) => void;
  const { root } = mount('story', {
    describe: () => ({ ...ready, loadNotice: { status: 'failed', message: '另一来源读取失败' } }),
    load: () => new Promise(resolve => { finish = resolve; }),
  }, false);
  const row = root.querySelector('[data-editor-placement-key="known"]');
  expect(row).not.toBeNull();
  root.querySelector<HTMLButtonElement>('[data-editor-explorer-retry]')!.click();
  expect(root.textContent).toContain('正在读取目录');
  expect(root.querySelector('[data-editor-placement-key="known"]')).toBe(row);
  finish(ready);
  await vi.waitFor(() => expect(root.querySelector('[data-editor-explorer-load-notice]')).toBeNull());
  expect(root.querySelector('[data-editor-placement-key="known"]')).toBe(row);
});

it('retries a real editable pack through one rail click and preserves the active World tab', async () => {
  // fake-indexeddb delegates structured cloning to Node; the DOM shim's Blob does not survive that clone.
  vi.stubGlobal('Blob', NodeBlob);
  const store = new IndexedDbPackSnapshotStore('explorer-source-test');
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const root = document.body.appendChild(document.createElement('main'));
  let controller: UIController | undefined;
  try {
    await game.restorePackManager(store);
    await game.workingCopies.restore(store);
    game.applyEnabledPacks();
    const base = game.getRunningPackId('base')!;
    const fork = await game.createAuthorEditingPack(base, 'author-directory-fault');
    expect(fork.ok, fork.message).toBe(true);
    const id = fork.packRecordId!;
    const selected = await game.applyWorkspaceConfiguration({
      enabledIds: library.configuration().enabledIds.map(record => record === base ? id : record),
      order: library.configuration().order,
    }, true);
    expect(selected.ok, selected.message).toBe(true);
    expect(game.workingCopies.owns(id)).toBe(false);

    let fail!: () => void;
    let attempts = 0;
    const preview = game.previewAuthorFilePack.bind(game);
    vi.spyOn(game, 'previewAuthorFilePack').mockImplementation(async record => {
      if (record !== id || ++attempts !== 1) return preview(record);
      return new Promise((_resolve, reject) => { fail = () => reject(new Error('controlled storage fault')); });
    });
    controller = new UIController(game, root, undefined, configuration);
    controller.editor.openWorldBrowser(true);
    const world = controller.editor.browseInstances.active;
    const rail = (type: string) => root.querySelector<HTMLButtonElement>(`[data-editor-work-type="${type}"]`)!;
    rail('characters').click();
    expect(controller.editor.workbench.activeExplorerType).toBe('characters');
    expect(controller.editor.browseInstances.active).toBe(world);
    expect(root.querySelector('[data-editor-explorer-pane="pending"]')).toBeTruthy();
    await vi.waitFor(() => expect(fail).toBeTypeOf('function'));
    fail();
    await vi.waitFor(() => {
      expect(root.querySelector('[role="alert"]')?.textContent).toContain('controlled storage fault');
      expect(root.querySelector('[data-editor-explorer-retry]')).toBeTruthy();
    });
    rail('rules').click();
    rail('characters').click();
    await vi.waitFor(() => expect(root.querySelector('[data-editor-explorer-retry]')).toBeTruthy());
    expect(attempts).toBe(1);
    root.querySelector<HTMLButtonElement>('[data-editor-explorer-retry]')!.click();
    await vi.waitFor(() => {
      const arona = [...root.querySelectorAll<HTMLElement>('[data-entity-open]')]
        .find(row => row.dataset.entityOpen === JSON.stringify([id, 'characters', 'arona']));
      expect(arona?.closest('li')?.querySelector('ul [data-entity-open]')).toBeTruthy();
    });
    expect(attempts).toBe(2);
    expect(root.querySelector('[data-editor-explorer-retry]')).toBeNull();
    expect(controller.editor.browseInstances.active?.id).toBe(world?.id);
    expect(root.querySelectorAll('.editor-directory-scroll-body')).toHaveLength(1);
  } finally {
    controller?.destroy();
    game.dispose();
    await store.close();
    root.remove();
    localStorage.clear();
    vi.unstubAllGlobals();
  }
}, 20_000);
