// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { Blob as NodeBlob } from 'node:buffer';
import { IDBFactory } from 'fake-indexeddb';
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { readWorkingProject } from '../../src/data-services/datapack/working-copy';
import { readSetting, writeSetting } from '../../src/data-services/datapack/entity-setting-working';
import { editorLayout } from '../../src/ui/workspace/editor-workspace';
import { UIController } from '../../src/ui/controller/controller';
import { createUIContext } from '../../src/ui/runtime/context';

it.each(['settings','manual-directory','path-directory'])('opens a three-source review through %s', async kind => {
  vi.stubGlobal('Blob', NodeBlob);
  const factory = new IDBFactory();
  const store = new IndexedDbPackSnapshotStore('review-'+kind, undefined, undefined, factory);
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const root = document.body.appendChild(document.createElement('main'));
  let ctrl: UIController | undefined;
  try {
    await game.restorePackManager(store);
    await game.workingCopies.restore(store);
    game.applyEnabledPacks();
    const base = game.getRunningPackId('base')!;
    const fork = await game.createAuthorEditingPack(base, 'review-'+kind);
    expect(fork.ok, fork.message).toBe(true);
    const record = fork.packRecordId!;
    const selected = await game.applyWorkspaceConfiguration({
      enabledIds: library.configuration().enabledIds.map(id => id === base ? record : id),
      order: library.configuration().order,
    }, true);
    expect(selected.ok, selected.message).toBe(true);
    const initial = await game.openAuthoringWorkingView(record);
    await readWorkingProject(initial);
    if (kind === 'settings') {
      const { path, value } = readSetting(initial, 'gearConfig');
      const declared = writeSetting(game.workingCopies, record, 'gearConfig', path, value, '{"expItems":[]}');
      await game.workingCopies.flush(declared);
    }
    editorLayout.setMode('advanced');
    const controller = ctrl = new UIController(game, root, undefined, configuration);
    controller.openWorldBrowser(true);
    const has = (selector: string) => vi.waitFor(() => {
      controller.flushUIUpdates();
      const el = document.querySelector<HTMLElement>(selector);
      expect(el, selector).not.toBeNull();
      return el!;
    });
    const click = async (selector: string) => (await has(selector)).click();
    const type = async (name: string, value: string) => {
      const el = (await has('[data-directory-field="'+name+'"]')) as HTMLInputElement;
      el.value = value;
      el.dispatchEvent(new Event('input',{bubbles:true}));
    };
    const ribbon = '.editor-workspace__ribbon [data-editor-workspace-action="review-author-file-versions"]';
    if (kind === 'settings') {
      expect(controller.setActiveEditorExplorer('datapacks')).toBe(true);
      await click('[data-config-name="gearConfig"][data-config-pack="'+record+'"]');
      await has('[data-setting-value]');
      expect(root.querySelector<HTMLTextAreaElement>('[data-setting-value]')?.value).toContain('expItems');
    } else {
      expect(controller.openStoryDirectoryResource({
        sourceKey: 'pack:'+record, initId: 'base:init:schale_office', logicalDirectoryKey: ''
      })).toBe(true);
      expect(root.querySelector(ribbon)).toBeNull(); // Aggregate has no precise file.
      await click('[data-directory-create="'+(kind === 'manual-directory' ? 'new' : 'new-path')+'"]');
      await click('[data-modal-action="pack:0"]');
      await type('id', 'review_directory');
      if (kind === 'path-directory') await type('new-hierarchy','My QA Path');
      await click('[data-directory-action="save"]');
      await has(ribbon);
      const directory = vi.spyOn(controller.storyEditor as unknown as { buildDirectoryManagement: (state: unknown) => unknown }, 'buildDirectoryManagement');
      try {
        controller.createEditorWorkbenchProjection(createUIContext(controller.game));
        expect(directory).toHaveBeenCalledTimes(1);
      } finally { directory.mockRestore(); }
    }
    await click(ribbon);
    await vi.waitFor(() => expect(document.querySelector('[data-author-version-status]')?.textContent).toContain('文件预览'));
    expect(document.querySelector('[data-author-version-path]')?.textContent)
      .toBe(kind === 'settings' ? 'config/gear.json' : 'story/directories/review_directory.json');
    await vi.waitFor(() => expect(document.querySelector('[data-author-version-availability]')?.textContent).toContain('原版不可用'));
    const labels = [...document.querySelectorAll('[data-author-version]')].map(button => button.textContent);
    expect(labels).toEqual(['当前编辑版','原版','上次成功运行的版本']);
    await click('[data-author-version-close]');
    if (kind === 'path-directory') {
      await click('[data-directory-action="candidate:"]');
      expect(root.querySelector(ribbon)).toBeNull(); // Explicit default metadata is not an author declaration.
    }
  } finally { ctrl?.destroy(); game.dispose(); root.remove(); await store.close(); vi.unstubAllGlobals(); }
},20000);
