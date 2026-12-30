// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { Blob as NodeBlob } from 'node:buffer';
import { IDBFactory } from 'fake-indexeddb';
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../../src/app/runtime-bootstrap';
import { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';
import { UIController } from '../../../src/ui/controller/controller';
import { editorLayout } from '../../../src/ui/workspace/editor-workspace';
import '../../../src/ui/runtime/service-definitions';

const { mounted } = vi.hoisted(() => ({ mounted: [] as { id: string; current: () => boolean; dispose: () => void }[] }));
vi.mock('../../../src/ui/workspace/author-diagnostic-review', async importOriginal => ({
  ...(await importOriginal<typeof import('../../../src/ui/workspace/author-diagnostic-review')>()),
  mountAuthorDiagnosticReview: (_ctrl: unknown, _runtime: unknown, id: string, _selection: unknown,
    root: HTMLElement, current: () => boolean) => {
    root.textContent = '已挂载诊断';
    const dispose = vi.fn();
    mounted.push({ id, current, dispose });
    return dispose;
  },
}));

it('mounts a pack-scoped review in the shared workbench and drops an obsolete owner without changing layout defaults', async () => {
  vi.stubGlobal('Blob', NodeBlob);
  const store = new IndexedDbPackSnapshotStore('author-maintenance', undefined, undefined, new IDBFactory());
  const {game,library,configuration} = createAppRuntimeWithLibrary();
  const root = document.body.appendChild(document.createElement('main'));
  const layout = { ...editorLayout.state };
  let ctrl: UIController | undefined;
  try {
    await game.restorePackManager(store);
    await game.workingCopies.restore(store);
    const first = (await game.createEmptyAuthorEditingPack({ modId: 'one', versionId: '1' })).packRecordId!;
    const second = (await game.createEmptyAuthorEditingPack({ modId: 'two', versionId: '1' })).packRecordId!;
    expect(first && second).toBeTruthy();
    game.applyEnabledPacks();
    const plan=library.configuration();
    const adopted=await game.applyWorkspaceConfiguration({
      enabledIds:[...plan.enabledIds,first,second],order:plan.order,
    },true);
    expect(adopted.ok,adopted.message).toBe(true);
    ctrl = new UIController(game, root, undefined, configuration);
    ctrl.editor.openStoryEditor(true);
    const select = () => root.querySelector<HTMLSelectElement>('[data-author-maintenance-pack]')!;
    const click = (selector: string) => {
      const button = root.querySelector<HTMLButtonElement>(selector);
      expect(button, selector).not.toBeNull();
      button!.click();
    };
    const choose = (id: string) => { select().value = id; select().dispatchEvent(new Event('change', { bubbles: true })); };
    const previous = ctrl.editor.browseInstances.active!.id;
    const previousView = editorLayout.state.view;
    const explorer = ctrl.editor.workbench.activeExplorerType;
    click('[data-editor-workspace-rail] [data-editor-work-type="author-maintenance"]');
    expect(ctrl.editor.browseInstances.active?.providerKey).toBe('author-maintenance');
    expect(select().options).toHaveLength(3);
    expect(root.querySelector<HTMLElement>('[data-editor-workspace]')?.dataset.editorWorkspaceView).toBe('browse');
    expect(editorLayout.state.view).toBe(previousView);
    expect(ctrl.editor.workbench.activeExplorerType).toBe(explorer);
    expect(root.querySelectorAll('[data-column-instance="editor-workbench/editor-explorer"]')).toHaveLength(1);
    choose(first);
    await vi.waitFor(() => expect(mounted.at(-1)?.id).toBe(first));
    const firstMount = mounted.at(-1)!;
    expect(firstMount.current()).toBe(true);
    choose(second);
    await vi.waitFor(() => expect(mounted.at(-1)?.id).toBe(second));
    const secondMount = mounted.at(-1)!;
    expect(firstMount.dispose).toHaveBeenCalledOnce();
    expect(firstMount.current()).toBe(false);
    const home = ctrl.editor.browseInstances.active!.id;
    expect(ctrl.editor.activateEditorBrowseInstance(previous)).toBe(true);
    expect(secondMount.dispose).toHaveBeenCalledOnce();
    expect(secondMount.current()).toBe(false);
    expect(ctrl.editor.activateEditorBrowseInstance(home)).toBe(true);
    await vi.waitFor(() => expect(mounted.at(-1)).not.toBe(secondMount));
    expect(select().value).toBe(second);

    click('[data-editor-workspace-rail] [data-editor-work-type="pack-management"]');
    click('[data-pack-select="' + first + '"]');
    click('[data-pack-diagnostic-review="' + first + '"]');
    expect(ctrl.editor.browseInstances.active?.target).toMatchObject({ kind: 'author-maintenance', view: 'record', id: first });
    await vi.waitFor(() => expect(mounted.at(-1)?.id).toBe(first));
    expect(select().value).toBe(first);
    expect(ctrl.modal.isOpen()).toBe(false);
    expect(editorLayout.state.view).toBe(previousView);
  } finally {
    ctrl?.destroy(); game.dispose(); root.remove(); await store.close(); vi.unstubAllGlobals();
    editorLayout.setMode(layout.mode); editorLayout.setView(layout.view);
  }
});
