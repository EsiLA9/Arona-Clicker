// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { Blob as NodeBlob } from 'node:buffer';
import { IDBFactory } from 'fake-indexeddb';
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { readWorkingProject } from '../../src/data-services/datapack/working-copy';
import { changeWorkingDefinitions, workingDefinitionFiles } from '../../src/data-services/datapack/working-definitions';
import { readSetting, writeSetting } from '../../src/data-services/datapack/entity-setting-working';
import { DATAPACK_LIST_FIELDS } from '../../src/data-services/datapack/fragment-parser';
import { configPaths } from '../../src/data-services/datapack/entity-file-layout';
import { documentFields } from '../../src/ui/workspace/entity-document';
import { entityRoute } from '../../src/ui/workspace/entity-routes';
import { editorLayout } from '../../src/ui/workspace/editor-workspace';
import { UIController } from '../../src/ui/controller/controller';
import { createUIContext } from '../../src/ui/runtime/context';

it('keeps each declaration type on an existing entity, Story, IAS or settings surface', () => {
  // These seven declarations are handled by the specialized Story/Entry/Directory and IAS providers.
  expect(DATAPACK_LIST_FIELDS.filter(field => !documentFields[field]).sort()).toEqual(
    ['activeStories','areas','inits','passiveStories','spots','stories','storyDirectories']);
  expect(DATAPACK_LIST_FIELDS.filter(field => !entityRoute(field))).toEqual([]);
  expect(Object.keys(configPaths).every(field => entityRoute(field)?.section === 'datapacks')).toBe(true);
});

it.each(['settings','manual-directory','path-directory','story-scene','restart'])('opens a three-source review through %s', async kind => {
  localStorage.removeItem('arona-clicker.workbench-descriptions');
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
    const initialSettings = structuredClone(game.registry.gearConfig);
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
    const storyId = 'base:story:abydos_daily_committee';
    if (kind === 'story-scene') {
      const file = workingDefinitionFiles(initial, ['stories']).find(file => file.rows.some(row => row.id === storyId))!;
      const edited = changeWorkingDefinitions(game.workingCopies, record, initial.revision, [{
        kind: 'field', field: 'startContext', path: file.path, table: 'stories', id: storyId,
        raw: JSON.stringify({ type: 'area', areaId: 'base:area:abydos_pool' }),
      }]);
      await readWorkingProject(edited);
    }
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
    const ribbon = '.editor-workspace__ribbon [data-author-version="baseline"]';
    if (kind === 'restart') {
      expect(controller.openAuthorDeclaration(record, 'stories', storyId)).toBe(true);
      await has(ribbon);
      const selected = controller.browseInstances.activeId;
      const ids = controller.browseInstances.snapshot().instances.map(row => row.id);
      controller.destroy();
      const next = createAppRuntimeWithLibrary();
      try {
        await next.game.restorePackManager(store);
        await next.game.workingCopies.restore(store);
        next.game.applyEnabledPacks();
        expect(next.game.getRunningPackId('base')).toBe(record);
        const restored = ctrl = new UIController(next.game, root, undefined, next.configuration);
        restored.restoreStartupSurface();
        await vi.waitFor(() => {
          restored.flushUIUpdates();
          expect(restored.browseInstances.activeId).toBe(selected);
          expect(restored.browseInstances.snapshot().instances.map(row => row.id)).toEqual(ids);
          expect(restored.storyEditor.state.sourceSelection).toBe('pack:'+record);
          expect(restored.storyEditor.state.target?.id).toBe(storyId);
          expect(root.querySelector(ribbon)).not.toBeNull();
        }, { timeout: 4000 });
      } finally { ctrl.destroy(); next.game.dispose(); }
      return;
    }
    if (kind === 'story-scene') {
      expect(controller.openAuthorDeclaration(record, 'stories', storyId)).toBe(true);
      await has(ribbon);
      const apply = vi.spyOn(controller.activeEditorTheme()!, 'applyEditorTheme');
      for (const mode of ['baseline','trial','current']) {
        const selector = '[data-author-version="' + mode + '"]';
        const button = await vi.waitFor(() => {
          controller.flushUIUpdates();
          const el = root.querySelector<HTMLButtonElement>(selector);
          expect(el?.disabled, el?.title).toBe(false);
          return el!;
        }, { timeout: 4000 });
        button.click();
        await has(selector + '[aria-pressed="true"]');
        const card = await has('[data-editor-start-context]');
        const areaId = mode === 'current' ? 'base:area:abydos_pool' : 'base:area:abydos_campus';
        const area = controller.authoringProjectIndex()!.resolveReference(record, ['areas'], areaId);
        if (area.kind !== 'unique') throw new Error('Expected an indexed area');
        const { name, record: source } = area.row.declaration;
        expect(card.textContent).toBe('起始于' + name);
        expect(card.parentElement!.querySelector('[data-author-semantic-reference]')).toBeNull();
        const before = game.workingCopies.get(record);
        apply.mockClear();
        card.querySelector('h2')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
        expect(apply).toHaveBeenCalledTimes(1);
        expect(apply).toHaveBeenCalledWith({ kind: 'scene', label: name, theme: (source.value as {theme?: unknown}).theme ?? {} });
        const jump = vi.spyOn(controller, 'openAuthorDeclaration').mockReturnValue(true);
        card.dispatchEvent(new MouseEvent('auxclick', { bubbles: true, button: 1 }));
        expect(jump).toHaveBeenCalledWith(record, 'areas', areaId);
        jump.mockRestore();
        expect(apply).toHaveBeenCalledOnce();
        expect(game.workingCopies.get(record)).toBe(before);
      }
      return;
    }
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
    await has(ribbon);
    for (const version of ['baseline', 'trial', 'current', 'use', 'cancel']) {
      expect(root.querySelectorAll('[data-author-version="' + version + '"]')).toHaveLength(1);
    }
    if (kind === 'settings') {
      const original = await vi.waitFor(() => {
        controller.flushUIUpdates();
        const baseline = root.querySelector<HTMLButtonElement>(ribbon);
        expect(baseline?.disabled, baseline?.title).toBe(false);
        return baseline!;
      }, { timeout: 4000 });
      original.click();
      await vi.waitFor(() => {
        controller.flushUIUpdates();
        const field = root.querySelector<HTMLTextAreaElement>('[data-setting-value]');
        expect(field?.readOnly).toBe(true);
        expect(JSON.parse(field!.value)).toEqual(initialSettings);
      });
      expect(root.querySelector<HTMLButtonElement>('[data-author-version="use"]')?.disabled).toBe(false);
    } else {
      // A freshly created directory has no predecessor row; a neighboring row must not qualify it.
      await vi.waitFor(() => {
        controller.flushUIUpdates();
        const baseline = root.querySelector<HTMLButtonElement>(ribbon);
        expect(baseline?.disabled).toBe(true);
        expect(baseline?.hasAttribute('data-author-version-unavailable')).toBe(true);
        expect(baseline?.title).toMatch(/此版本中没有这条声明/);
      }, { timeout: 4000 });
      expect(root.querySelector<HTMLButtonElement>('[data-author-version="use"]')?.disabled).toBe(true);
    }
    expect(root.querySelector('dialog.author-version-dialog[open]')).toBeNull();
    await click('[data-author-version="current"]');
    if (kind === 'path-directory') {
      await click('[data-directory-action="candidate:"]');
      expect(root.querySelector(ribbon)).toBeNull(); // Explicit default metadata is not an author declaration.
    }
  } finally { ctrl?.destroy(); game.dispose(); root.remove(); await store.close(); vi.unstubAllGlobals(); }
},20000);
