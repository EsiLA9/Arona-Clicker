// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { Blob as NodeBlob } from 'node:buffer';
import { IDBFactory } from 'fake-indexeddb';
import { expect, it, vi } from 'vitest';
import { AuthorContentSources } from '../../src/data-services/authoring/author-content-sources';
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
  // Story/Entry use specialized providers; directory declarations now use the ordinary NEO document.
  expect(DATAPACK_LIST_FIELDS.filter(field => !documentFields[field]).sort()).toEqual(
    ['activeStories','passiveStories','stories']);
  expect(DATAPACK_LIST_FIELDS.filter(field => !entityRoute(field))).toEqual([]);
  expect(Object.keys(configPaths).every(field => entityRoute(field)?.section === 'datapacks')).toBe(true);
});

type ReadSource = AuthorContentSources['read'];
function gate() {
  let release!: () => void;
  let fail!: (error: Error) => void;
  const ready = new Promise<void>((resolve, reject) => { release = resolve; fail = reject; });
  void ready.catch(() => {});
  return { ready, release, fail };
}

it.each(['settings','manual-directory','path-directory','story-scene','restart',
  'story-baseline-first', 'story-trial-first', 'story-readiness-retry', 'path-readiness'])('opens a three-source review through %s', async kind => {
  localStorage.removeItem('arona-clicker.workbench-descriptions');
  vi.stubGlobal('Blob', NodeBlob);
  const factory = new IDBFactory();
  const store = new IndexedDbPackSnapshotStore('review-'+kind, undefined, undefined, factory);
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const root = document.body.appendChild(document.createElement('main'));
  let ctrl: UIController | undefined;
  let sourceRead: { mockRestore(): void } | undefined;
  const held = gate();
  const retry = gate();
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
    if (kind.startsWith('story-')) {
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
    editorLayout.setView('three');
    const controller = ctrl = new UIController(game, root, undefined, configuration);
    controller.editor.openWorldBrowser(true);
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
    const button = (action: string) => root.querySelector<HTMLButtonElement>('[data-author-version="' + action + '"]')!;
    const flushUntil = <T>(read: () => T) => vi.waitFor(() => { controller.flushUIUpdates(); return read(); });
    const realRead = AuthorContentSources.prototype.read;
    const holdSource = (mode: Parameters<ReadSource>[1], type: Parameters<ReadSource>[0]['type'], failure = false) => {
      const calls = vi.fn();
      sourceRead = vi.spyOn(AuthorContentSources.prototype, 'read').mockImplementation(async function(
        this: AuthorContentSources, ...args: Parameters<ReadSource>) {
        if (args[0].type === type && args[1] === mode) {
          calls(args[0]);
          await (failure && calls.mock.calls.length > 1 ? retry.ready : held.ready);
        }
        return realRead.apply(this, args);
      });
      return calls;
    };
    if (kind === 'story-baseline-first' || kind === 'story-trial-first') {
      const first = kind === 'story-baseline-first' ? 'baseline' : 'trial';
      const other = first === 'baseline' ? 'trial' : 'baseline';
      const observed = holdSource(other === 'trial' ? 'lastRunnable' : 'baseline', 'stories');
      expect(controller.editor.openAuthorDeclaration(record, 'stories', storyId)).toBe(true);
      await flushUntil(() => expect(observed).toHaveBeenCalledOnce());
      await flushUntil(() => expect(button(first)?.disabled, button(first)?.title).toBe(false));
      expect(button(other).disabled).toBe(true);
      expect(button('current').getAttribute('aria-pressed')).toBe('true');
      const areaName = (id: string) => {
        const area = controller.editor.authoringProjectIndex()!.resolveReference(record, ['areas'], id);
        if (area.kind !== 'unique') throw new Error('Expected an indexed area');
        return '起始于' + area.row.declaration.name;
      };
      expect((await has('[data-editor-start-context]')).textContent).toBe(areaName('base:area:abydos_pool'));
      button(first).click();
      await flushUntil(() => expect(button(first).getAttribute('aria-pressed')).toBe('true'));
      expect(root.querySelector('[data-editor-workspace]')?.hasAttribute('data-author-file-history')).toBe(true);
      // Bypass the region's DOM event guard and call the actual property/identity owners.
      // The selected author version must itself deny writes, not merely disabled inputs.
      const fieldOwner=controller.editor.storyEditor as unknown as {authoringFields: import('../../src/ui/story-editor/authoring-fields').StoryAuthoringFields;identityActions: import('../../src/ui/story-editor/identity-actions').StoryIdentityActions};
      const copyBefore=game.workingCopies.get(record);
      const bankBefore=JSON.stringify(controller.editor.storyEditor.state.drafts);
      const direct=document.createElement('button');direct.setAttribute('data-authoring-copy','');
      const input=document.createElement('input');input.setAttribute('data-authoring-copy-id','');input.value='base:story:must_not_write';
      expect(fieldOwner.authoringFields.authoringInput(input,'change')).toBe(false);
      fieldOwner.authoringFields.authoringClick(direct);
      fieldOwner.identityActions.changeStoryId(direct);
      expect(game.workingCopies.get(record)).toBe(copyBefore);
      expect(JSON.stringify(controller.editor.storyEditor.state.drafts)).toBe(bankBefore);
      expect(controller.modal.isOpen()).toBe(false);
      expect((await has('[data-editor-start-context]')).textContent).toBe(areaName('base:area:abydos_campus'));
      await click('[data-editor-node]');
      expect((await has('[data-story-body-node]') as HTMLTextAreaElement).readOnly).toBe(true);
      button('current').click();
      await flushUntil(() => expect(button('current').getAttribute('aria-pressed')).toBe('true'));
      expect(root.querySelector('[data-editor-workspace]')?.hasAttribute('data-author-file-history')).toBe(false);
      await click('[data-editor-node]');
      expect((await has('[data-story-working-node-body]') as HTMLTextAreaElement).readOnly).toBe(false);
      expect(observed).toHaveBeenCalledOnce();
      held.release();
      await flushUntil(() => expect(button(other)?.disabled, button(other)?.title).toBe(false));
      return;
    }
    if (kind === 'story-readiness-retry') {
      const calls = holdSource('baseline', 'stories', true);
      expect(controller.editor.openAuthorDeclaration(record, 'stories', storyId)).toBe(true);
      await flushUntil(() => expect(calls).toHaveBeenCalledOnce());
      await flushUntil(() => expect(button('trial')?.disabled, button('trial')?.title).toBe(false));
      await click('[data-editor-node]');
      const input = await has('[data-story-working-node-body]') as HTMLTextAreaElement;
      controller.flushUIUpdates();
      input.focus();
      input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
      input.value = '未提交的测试文字';
      input.setSelectionRange(1, 3);
      const viewport = input.closest('.workspace-column__body')!;
      expect(viewport).not.toBeNull();
      viewport.scrollTop = 51;
      const project = vi.spyOn(controller.editor, 'createEditorWorkbenchProjection');
      const refresh = vi.spyOn(controller.editor.storyEditor, 'refresh');
      const assertPreserved = () => {
        expect(root.querySelector('[data-story-working-node-body]')).toBe(input);
        expect(document.activeElement).toBe(input);
        expect(input.value).toBe('未提交的测试文字');
        expect(input.selectionStart).toBe(1);
        expect(input.selectionEnd).toBe(3);
        expect(viewport.scrollTop).toBe(51);
        expect(project).not.toHaveBeenCalled();
        expect(refresh).not.toHaveBeenCalled();
      };
      try {
        held.fail(new Error('controlled read failure'));
        await flushUntil(() => expect(button('baseline')?.title).toMatch(/controlled read failure/));
        expect(button('baseline').disabled).toBe(false);
        assertPreserved();
        button('baseline').click();
        await flushUntil(() => expect(calls).toHaveBeenCalledTimes(2));
        retry.release();
        await flushUntil(() => {
          expect(button('baseline').disabled).toBe(false);
          expect(button('baseline').title).not.toMatch(/controlled read failure/);
        });
        expect(button('current').getAttribute('aria-pressed')).toBe('true');
        assertPreserved();
      } finally { project.mockRestore(); refresh.mockRestore(); }
      return;
    }
    if (kind === 'restart') {
      expect(controller.editor.openAuthorDeclaration(record, 'stories', storyId)).toBe(true);
      await has(ribbon);
      const selected = controller.editor.browseInstances.activeId;
      const ids = controller.editor.browseInstances.snapshot().instances.map(row => row.id);
      controller.destroy();
      const next = createAppRuntimeWithLibrary();
      try {
        await next.game.restorePackManager(store);
        await next.game.workingCopies.restore(store);
        next.game.applyEnabledPacks();
        expect(next.game.getRunningPackId('base')).toBe(record);
        const restored = ctrl = new UIController(next.game, root, undefined, next.configuration);
        restored.editor.restoreStartupSurface();
        await vi.waitFor(() => {
          restored.flushUIUpdates();
          expect(restored.editor.browseInstances.activeId).toBe(selected);
          expect(restored.editor.browseInstances.snapshot().instances.map(row => row.id)).toEqual(ids);
          expect(restored.editor.storyEditor.state.sourceSelection).toBe('pack:'+record);
          expect(restored.editor.storyEditor.state.target?.id).toBe(storyId);
          expect(root.querySelector(ribbon)).not.toBeNull();
        }, { timeout: 4000 });
      } finally { ctrl.destroy(); next.game.dispose(); }
      return;
    }
    if (kind === 'story-scene') {
      expect(controller.editor.openAuthorDeclaration(record, 'stories', storyId)).toBe(true);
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
        const area = controller.editor.authoringProjectIndex()!.resolveReference(record, ['areas'], areaId);
        if (area.kind !== 'unique') throw new Error('Expected an indexed area');
        const { name, record: source } = area.row.declaration;
        expect(card.textContent).toBe('起始于' + name);
        expect(card.parentElement!.querySelector('[data-author-semantic-reference]')).toBeNull();
        const before = game.workingCopies.get(record);
        apply.mockClear();
        card.querySelector('h2')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
        expect(apply).toHaveBeenCalledTimes(1);
        expect(apply).toHaveBeenCalledWith({ kind: 'scene', label: name, theme: (source.value as {theme?: unknown}).theme ?? {} });
        const jump = vi.spyOn(controller.editor, 'openAuthorDeclaration').mockReturnValue(true);
        card.dispatchEvent(new MouseEvent('auxclick', { bubbles: true, button: 1 }));
        expect(jump).toHaveBeenCalledWith(record, 'areas', areaId);
        jump.mockRestore();
        expect(apply).toHaveBeenCalledOnce();
        expect(game.workingCopies.get(record)).toBe(before);
      }
      return;
    }
    if (kind === 'settings') {
      expect(controller.editor.setActiveEditorExplorer('datapacks')).toBe(true);
      await click('[data-config-name="gearConfig"][data-config-pack="'+record+'"]');
      await has('[data-setting-gear-add="expItems"]');
      expect(root.querySelectorAll('[data-setting-gear-row]')).toHaveLength(0);
    } else {
      expect(controller.editor.openStoryDirectoryResource({
        sourceKey: 'pack:'+record, initId: 'base:init:schale_office', logicalDirectoryKey: ''
      })).toBe(true);
      expect(root.querySelector(ribbon)).toBeNull(); // Aggregate has no precise file.
      const pathTrial = kind === 'path-readiness' ? holdSource('lastRunnable', 'storyDirectories') : undefined;
      await click('[data-directory-create="'+(kind === 'manual-directory' ? 'new' : 'new-path')+'"]');
      await click('[data-modal-action="pack:0"]');
      await type('id', 'review_directory');
      if (kind === 'path-directory' || kind === 'path-readiness') await type('new-hierarchy','My QA Path');
      await click('[data-directory-action="save"]');
      await has(ribbon);
      if (pathTrial) {
        await flushUntil(() => expect(pathTrial).toHaveBeenCalledOnce());
        await flushUntil(() => {
          expect(button('baseline').disabled).toBe(true);
          expect(button('baseline').title).toContain('此版本中没有这条声明');
          expect(button('baseline').hasAttribute('data-author-version-unavailable')).toBe(true);
        });
        expect(button('trial').disabled).toBe(true);
        expect(button('trial').title).not.toContain('此版本中没有这条声明');
        await flushUntil(() => {
          const status = root.querySelector('[data-author-version-status]')?.textContent ?? '';
          expect(button('current').getAttribute('aria-pressed'), status).toBe('true');
          expect(root.querySelector<HTMLInputElement>('[data-directory-field="title"]')?.readOnly).toBe(false);
        });
        held.release();
        return;
      }
      const directory = vi.spyOn(controller.editor.storyEditor.directoryTools, 'buildDirectoryManagement');
      try {
        controller.editor.createEditorWorkbenchProjection(createUIContext(controller.game));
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
        const fields=[...root.querySelectorAll<HTMLInputElement>('[data-setting-gear-exp]')];
        expect(fields.map(field=>Number(field.value))).toEqual(initialSettings?.expItems?.map(item=>item.exp)??[]);
        expect(fields.every(field=>field.disabled)).toBe(true);
        const choices=[...root.querySelectorAll<HTMLSelectElement>('[data-setting-gear-item]')];
        expect(choices.map(field=>field.value)).toEqual(initialSettings?.expItems?.map(item=>item.itemId)??[]);
        expect(choices.every(field=>field.disabled)).toBe(true);
      });
      expect(root.querySelector<HTMLButtonElement>('[data-author-version="use"]')?.disabled).toBe(false);
      // The file is still read-only after changing the editor's independent color source.
      expect(controller.activeEditorTheme()!.applyEditorTheme({kind:'scene',label:'深色审阅',theme:{roleColors:{
        primary:{kind:'literal',hex:'#78e4d1'},bg:{kind:'literal',hex:'#141923'},panel:{kind:'literal',hex:'#222c39'},
        panelLight:{kind:'literal',hex:'#303d4a'},text:{kind:'literal',hex:'#f4f7fb'},muted:{kind:'literal',hex:'#9baab8'}
      }}})).toBe(true);
      const sameField=root.querySelector<HTMLInputElement>('[data-setting-gear-exp]')!;
      const expectedValue=sameField.value;
      controller.refreshTheme();
      expect(root.querySelector('[data-setting-gear-exp]')).toBe(sameField);
      expect(sameField.disabled).toBe(true);expect(sameField.value).toBe(expectedValue);
      expect(document.documentElement.dataset.editorNextColors).toBe('dark');
      if(process.env.AC_EDITOR_COLOR_SNAPSHOTS){
        const {mkdir,writeFile}=await import('node:fs/promises'),{join}=await import('node:path');
        const dir=process.env.AC_EDITOR_COLOR_SNAPSHOTS;await mkdir(dir,{recursive:true});
        await writeFile(join(dir,'04-world-readonly.json'),JSON.stringify({markup:root.outerHTML,portals:[],vars:controller.themeSession.receipt(document.documentElement)?.plan?.vars}));
      }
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
  } finally {
    ctrl?.destroy();
    held.release(); retry.release();
    sourceRead?.mockRestore();
    game.dispose(); root.remove(); await store.close(); vi.unstubAllGlobals();
  }
},20000);
