// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { Blob as NodeBlob } from 'node:buffer';
import { IDBFactory } from 'fake-indexeddb';
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { readWorkingProject } from '../../src/data-services/datapack/working-copy';
import { editorLayout } from '../../src/ui/workspace/editor-workspace';
import { UIController } from '../../src/ui/controller/controller';

it('uses Entry’s single Story chooser and quick search without changing its left directory or writing on browse, cancel or stale confirmation', async () => {
  vi.stubGlobal('Blob', NodeBlob);
  const store = new IndexedDbPackSnapshotStore('linked-story-navi', undefined, undefined, new IDBFactory());
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const root = document.body.appendChild(document.createElement('main'));
  const old = editorLayout.state;
  let controller: UIController | undefined;
  try {
    await game.restorePackManager(store);
    await game.workingCopies.restore(store);
    game.applyEnabledPacks();
    const base = game.getRunningPackId('base')!;
    const fork = await game.createAuthorEditingPack(base, 'linked-story-navi');
    expect(fork.ok, fork.message).toBe(true);
    const record = fork.packRecordId!;
    const applied = await game.applyWorkspaceConfiguration({
      enabledIds: library.configuration().enabledIds.map(id => id === base ? record : id),
      order: library.configuration().order,
    }, true);
    expect(applied.ok, applied.message).toBe(true);
    const initial = await game.openAuthoringWorkingView(record);
    const source = await readWorkingProject(initial);
    const entry = source.definitions.find(row => row.table === 'activeStories')!;
    const original = entry.value as { id: string; storyId: string };
    const acceptedEntry = async (copy: typeof initial) => {
      const rows = (await readWorkingProject(copy)).definitions.filter(row => row.table === 'activeStories'
        && row.key === original.id && row.source.path === entry.source.path && row.source.documentPointer === entry.source.documentPointer);
      expect(rows).toHaveLength(1);
      return rows[0].value as typeof original;
    };
    const example = source.definitions.find(row => row.table === 'stories')!.value as object;
    const ids = ['base:story:navi_first', 'base:story:navi_second'];
    const documents = [
      { ...example, id: ids[0], name: '同名剧情', publicDescription: '甲的梗概（不是首句）', cardGradient: { start:'#143838', end:'#2a7878' } },
      { ...example, id: ids[1], name: '同名剧情', publicDescription: '乙的独立梗概' },
    ];
    const path = 'story/navi-proof.json';
    const seeded = game.workingCopies.writeFrom(initial, [{ path, text: JSON.stringify({ stories: documents }), create: true }]);
    await game.workingCopies.flush(seeded);
    game.retireLegacyAuthoring();
    const ctrl = controller = new UIController(game, root, undefined, configuration);
    ctrl.editor.openStoryEditor(true);
    await vi.waitFor(() => expect(ctrl.editor.openAuthorDeclaration(record, 'stories', original.storyId)).toBe(true), { timeout: 3000 });
    const explorer = ctrl.editor.workbench.explorer;
    const originalLeft = ctrl.columns.node('editor-workbench/editor-explorer')!;
    const leftRow = await vi.waitFor(() => {
      const row = originalLeft.querySelector<HTMLButtonElement>('[data-editor-placement-select]');
      expect(row).not.toBeNull();
      return row!;
    }, { timeout: 3000 });
    expect(originalLeft.querySelector('[data-editor-explorer-query]')).toBeNull();
    explorer.setQuery('story', 'stories', '应该保持的左栏搜索');
    ctrl.flushUIUpdates();
    await vi.waitFor(() => expect(ctrl.editor.authoringProjectIndex()?.resolve({ recordId: record, table: 'stories', key: ids[1] }).kind).toBe('unique'), { timeout: 3000 });
    const session = ctrl.editor.storyEditor.documentSession;
    await vi.waitFor(() => {
      if (session.readWorkingTarget()?.id !== original.id) expect(ctrl.editor.openAuthorDeclaration(record, 'activeStories', original.id)).toBe(true);
      ctrl.flushUIUpdates();
      expect(session.readWorkingTarget()).toMatchObject({ kind:'entry', id:original.id });
    }, { timeout: 3000 });
    const left = ctrl.columns.node('editor-workbench/editor-explorer')!;
    const layout = root.querySelector<HTMLElement>('[data-editor-workspace]')!.dataset.editorWorkspaceView;
    const side = () => { const state = explorer.snapshot('story'); return [state.queries, state.expandedOverrides, state.searchExpandedOverrides, state.selectedPlacementKey]; };
    const leftBefore = side();
    const active = ctrl.editor.browseInstances.activeId;
    const field = () => root.querySelector<HTMLSelectElement>('[data-working-entry-field="storyId"]')!;
    const trigger = () => field().closest('[data-reference-control]')!.querySelector<HTMLButtonElement>('[data-reference-navi]')!;
    const open = () => {
      expect(trigger().disabled, field().outerHTML.slice(0, 240)).toBe(false);
      trigger().click();
      const modal = document.querySelector<HTMLDialogElement>('dialog[data-linked-story-navi][open]')!;
      expect(modal).not.toBeNull();
      return modal;
    };
    const search = (modal: HTMLDialogElement, value: string) => {
      const input = modal.querySelector<HTMLInputElement>('input[type=search]')!;
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const pick = (modal: HTMLDialogElement, id: string) => [...modal.querySelectorAll<HTMLButtonElement>('[data-editor-explorer-action="open"]')]
      .find(element => element.title.includes(id))!;
    const confirm = (modal: HTMLDialogElement) => modal.querySelector<HTMLButtonElement>('[data-navi-confirm]')!;
    const cancel = (modal: HTMLDialogElement) => modal.querySelector<HTMLButtonElement>('[data-navi-cancel]')!.click();
    const summary = (modal: HTMLDialogElement) => modal.querySelector('[data-navi-summary]')?.textContent;

    const quickInput = () => field().closest('[data-reference-control]')!.querySelector<HTMLInputElement>('[data-linked-story-query]')!;
    const attachment = () => field().closest('.linked-story-property')!.querySelector<HTMLElement>('[data-linked-story-attachment]')!;
    const card = () => attachment().querySelector<HTMLButtonElement>('.story-identity-card')!;
    const popup = () => document.querySelector<HTMLElement>('[data-author-navi-dropdown]');
    const type = (value: string) => {
      const input = quickInput();
      input.focus(); input.value = value;
      input.dispatchEvent(new InputEvent('input', { bubbles: true }));
      return input;
    };
    const key = (input: HTMLInputElement, name: string) => input.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
    const committed = quickInput().value;
    expect(committed).not.toBe('');
    expect(field().closest('[data-reference-control]')?.querySelectorAll('[data-reference-navi]')).toHaveLength(1);
    const ime = quickInput();
    ime.focus(); ime.value = '同名';
    ime.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }));
    expect(popup()).toBeNull();
    ime.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
    expect(popup()?.querySelectorAll('[role=option]')).toHaveLength(2);
    key(ime, 'Escape');
    expect(ime.value).toBe(committed);
    expect(popup()).toBeNull();
    expect(document.activeElement).toBe(ime);

    type('同名 first');
    expect(card().dataset.editorStoryTarget).toBe(original.storyId);
    expect(card().closest('[data-reference-control]')).toBeNull();
    expect(field().closest('[data-reference-control]')?.querySelector('[data-editor-story-target]')).toBeNull();
    const replacedOption = popup()?.querySelector<HTMLButtonElement>('[role=option]')!;
    type('同名 second');
    expect(popup()?.querySelector('[role=option]')?.textContent).toContain(ids[1]);
    replacedOption.click();
    expect(game.workingCopies.get(record)).toBe(seeded);

    const unknown = type('不存在的剧情 ???');
    expect(popup()?.querySelectorAll('[role=option]')).toHaveLength(0);
    key(unknown, 'Enter');
    expect(game.workingCopies.get(record)).toBe(seeded);
    leftRow.focus();
    expect(popup()).toBeNull();
    expect(quickInput().value).toBe(committed);

    type('同名 second');
    expect(popup()?.querySelectorAll('[role=option]')).toHaveLength(1);
    const fromQuick = open();
    expect(fromQuick.querySelector<HTMLInputElement>('input[type=search]')?.value).toBe('同名 second');
    expect(popup()).toBeNull();
    expect(fromQuick.querySelector('.linked-story-navi__browse .editor-directory-tree')).not.toBeNull();
    expect(fromQuick.querySelector('.linked-story-navi__detail [data-navi-summary]')).not.toBeNull();
    expect(pick(fromQuick, ids[1])).toBeDefined();
    cancel(fromQuick);
    expect(document.activeElement).toBe(trigger());
    expect(quickInput().value).toBe(committed);
    expect(game.workingCopies.get(record)).toBe(seeded);

    const first = open();
    search(first, '同名剧情');
    expect([...first.querySelectorAll('[data-editor-explorer-action="open"]')]).toHaveLength(2);
    pick(first, ids[0]).click();
    expect(summary(first)).toContain('甲的梗概（不是首句）');
    pick(first, ids[1]).click();
    expect(summary(first)).toContain('乙的独立梗概');
    expect(summary(first)).not.toContain('甲的梗概');
    expect(game.workingCopies.get(record)).toBe(seeded);
    expect(field().value).toBe(original.storyId);
    cancel(first);
    expect(document.activeElement).toBe(trigger());
    expect(side()).toEqual(leftBefore);

    const stale = open();
    search(stale, ids[1]); pick(stale, ids[1]).click();
    const changed = game.workingCopies.writeFrom(seeded, [{ path, text: JSON.stringify({ stories: documents.map(row =>
      row.id === ids[1] ? { ...row, publicDescription: '来源后来修改' } : row) }) }]);
    confirm(stale).click();
    expect(stale.querySelector('[data-navi-status]')?.textContent).toMatch(/已变化/);
    expect(game.workingCopies.get(record)).toBe(changed);
    cancel(stale);
    await readWorkingProject(changed);
    await vi.waitFor(() => {
      ctrl.flushUIUpdates();
      const result = ctrl.editor.authoringProjectIndex()?.resolve({ recordId: record, table: 'stories', key: ids[1] });
      expect(result?.kind === 'unique' && result.row.declaration.record.value).toMatchObject({ publicDescription: '来源后来修改' });
    });

    const modal = open();
    expect(modal.querySelector<HTMLInputElement>('input[type=search]')?.value).toBe('');
    search(modal, ids[1]); pick(modal, ids[1]).click();
    expect(summary(modal)).toContain('来源后来修改');
    expect(confirm(modal).disabled).toBe(false);
    confirm(modal).click();
    const final = game.workingCopies.get(record)!;
    expect(final.revision).toBe(changed.revision + 1);
    expect((await acceptedEntry(final)).storyId).toBe(ids[1]);
    expect(ctrl.editor.browseInstances.activeId).toBe(active);
    expect(ctrl.columns.node('editor-workbench/editor-explorer')).toBe(left);
    expect(root.querySelector<HTMLElement>('[data-editor-workspace]')!.dataset.editorWorkspaceView).toBe(layout);
    expect(side()).toEqual(leftBefore);
    expect(document.querySelector('[data-linked-story-navi]')).toBeNull();
    await game.workingCopies.flush(final);
    await vi.waitFor(() => {
      ctrl.flushUIUpdates();
      expect(field().value).toBe(ids[1]);
    });
    const fast = type('同名 first');
    const chosen = popup()!.querySelector<HTMLButtonElement>('[role=option]')!;
    expect(chosen.textContent).toContain(ids[0]);
    expect(popup()?.querySelectorAll('[role=option]')).toHaveLength(1);
    key(fast, 'ArrowDown');
    expect(fast.getAttribute('aria-activedescendant')).toBe(chosen.id);
    key(fast, 'Enter');
    // A previously rendered result cannot commit a second time.
    chosen.click();
    const fastResult = game.workingCopies.get(record)!;
    expect(fastResult.revision).toBe(final.revision + 1);
    expect((await acceptedEntry(fastResult)).storyId).toBe(ids[0]);
    expect(popup()).toBeNull();
    expect(side()).toEqual(leftBefore);
    await game.workingCopies.flush(fastResult);
    await vi.waitFor(() => {
      ctrl.flushUIUpdates();
      expect(attachment().dataset.linkedStoryState).toBe('ready');
      expect(card().dataset.editorStoryTarget).toBe(ids[0]);
      expect(card().getAttribute('style')).toContain('#143838');
    });
    const staleCard = card();
    const conflictPath = 'story/navi-conflict.json';
    const conflict = game.workingCopies.writeFrom(fastResult, [{
      path: conflictPath, text: JSON.stringify({ stories: [{ ...documents[0], name:'不应被代用的同 ID 剧情' }] }), create: true,
    }]);
    staleCard.click();
    expect(session.readWorkingTarget()).toMatchObject({ kind:'entry', id:original.id });
    await readWorkingProject(conflict);
    await vi.waitFor(() => {
      ctrl.flushUIUpdates();
      expect(attachment().dataset.linkedStoryState).toBe('ambiguous');
      expect(card().disabled).toBe(true);
      expect(card().textContent).toContain('剧情 ID 冲突');
      expect(card().textContent).not.toContain('不应被代用');
    });
    const repaired = game.workingCopies.writeFrom(conflict, [{ path: conflictPath, text: '{"stories":[]}' }]);
    await readWorkingProject(repaired);
    await vi.waitFor(() => {
      ctrl.flushUIUpdates();
      expect(attachment().dataset.linkedStoryState).toBe('ready');
      expect(card().disabled).toBe(false);
    });
    card().click();
    await vi.waitFor(() => {
      ctrl.flushUIUpdates();
      expect(session.readWorkingTarget()).toMatchObject({ kind:'story', id:ids[0] });
    });
    expect(game.workingCopies.get(record)).toBe(repaired);
    await game.workingCopies.flush(repaired);
  } finally {
    controller?.destroy(); game.dispose(); root.remove();
    editorLayout.setMode(old.mode); editorLayout.setView(old.view); localStorage.clear();
    await store.close(); vi.unstubAllGlobals();
  }
}, 30_000);
