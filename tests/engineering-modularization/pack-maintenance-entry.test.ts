// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { Blob as NodeBlob } from 'node:buffer';
import { IDBFactory } from 'fake-indexeddb';
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { UIController } from '../../src/ui/controller/controller';
import { editorLayout } from '../../src/ui/workspace/editor-workspace';

it('opens the selected editing pack report from pack details and after switching packs', async () => {
  vi.stubGlobal('Blob', NodeBlob);
  const store = new IndexedDbPackSnapshotStore('maintenance-entry', undefined, undefined, new IDBFactory());
  const { game, configuration, library } = createAppRuntimeWithLibrary();
  const root = document.body.appendChild(document.createElement('main'));
  let ctrl: UIController | undefined;
  const priorNeo=editorLayout.state.neo;
  try {
    await game.restorePackManager(store);
    await game.workingCopies.restore(store);
    game.applyEnabledPacks();
    const base = game.getRunningPackId('base')!;
    const first = (await game.createAuthorEditingPack(base, 'review-first')).packRecordId!;
    const inactive = (await game.createAuthorEditingPack(base, 'review-second')).packRecordId!;
    const second = (await game.createEmptyAuthorEditingPack({modId:'review-peer',versionId:'1'})).packRecordId!;
    const plan = library.configuration();
    const adopted = await game.applyWorkspaceConfiguration({
      enabledIds:[...plan.enabledIds.map(id=>id===base?first:id),second], order:plan.order,
    },true);
    expect(adopted.ok,adopted.message).toBe(true);
    editorLayout.setMode('advanced');
    editorLayout.setNeo(true);
    const query = vi.spyOn(game, 'openWorkingContentQuery');
    ctrl = new UIController(game, root, undefined, configuration);
    ctrl.editor.openWorldBrowser(true);
    const report = async (id: string) => {
      ctrl!.flushUIUpdates();
      expect(ctrl!.editor.browseInstances.active?.target).toMatchObject({ view: 'record', id });
      await vi.waitFor(() => {
        ctrl!.flushUIUpdates();
        expect(root.querySelector<HTMLSelectElement>('[data-author-maintenance-pack]')?.value).toBe(id);
        expect(root.querySelector('[data-author-maintenance-review][data-diagnostic-ready]')).not.toBeNull();
        expect(query.mock.calls.at(-1)?.[0]).toEqual([id]);
      });
    };
    const click = (selector: string) => {
      ctrl!.flushUIUpdates();
      const button = root.querySelector<HTMLButtonElement>(selector);
      expect(button?.disabled, selector).toBe(false);
      button!.click();
    };
    for (const [index, id] of [first, second, first].entries()) {
      click('[data-editor-workspace-rail] [data-editor-work-type="pack-management"]');
      if (index === 0) {
        click('[data-pack-select="' + inactive + '"]');
        ctrl.flushUIUpdates();
        expect(root.querySelector('[data-pack-diagnostic-review],[data-pack-working-files]')).toBeNull();
        expect(query).not.toHaveBeenCalled();
      }
      click('[data-pack-select="' + id + '"]');
      click('[data-pack-diagnostic-review="' + id + '"]');
      await report(id);
      if (index === 0) {
        const select = root.querySelector<HTMLSelectElement>('[data-author-maintenance-pack]')!;
        select.value = second;
        select.dispatchEvent(new Event('change', { bubbles: true }));
        await report(second);
      }
    }
  } finally { editorLayout.setNeo(priorNeo);vi.restoreAllMocks(); ctrl?.destroy(); game.dispose(); root.remove(); await store.close(); vi.unstubAllGlobals(); }
}, 20000);
