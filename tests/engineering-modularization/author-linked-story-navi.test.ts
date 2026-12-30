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
    editorLayout.setNeo(true);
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
    const field = () => root.querySelector<HTMLElement>('[data-nv-key="storyId"]')!;
    const value = () => JSON.parse(field().dataset.navi!).values[0];
    const trigger = () => field().querySelector<HTMLButtonElement>('[data-nv-pick]')!;
    const open = () => {
      expect(trigger().disabled, field().outerHTML.slice(0, 240)).toBe(false);
      trigger().click();
      const modal = document.querySelector<HTMLElement>('.nv-picker')!;
      expect(modal).not.toBeNull();
      return modal;
    };
    const search = (modal: HTMLElement, value: string) => {
      const input = modal.querySelector<HTMLInputElement>('input[type=search]')!;
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const pick = (modal: HTMLElement, id: string) => [...modal.querySelectorAll<HTMLButtonElement>('[data-row][data-nv-value]')]
      .find(element => element.dataset.nvValue===id)!;
    const confirm = (modal: HTMLElement) => modal.querySelector<HTMLButtonElement>('[data-modal-action="apply"]')!;
    const cancel = (modal: HTMLElement) => modal.querySelector<HTMLButtonElement>('[data-nv-cancel]')!.click();
    const summary = (modal: HTMLElement) => modal.querySelector('[data-nv-review]')?.textContent;

    const quickInput = () => field().querySelector<HTMLInputElement>('[data-nv-input]')!;
    const card = () => field().querySelector<HTMLButtonElement>('[data-nv-open]')!;
    const popup = () => document.querySelector<HTMLElement>('.nv-quick');
    const type = (value: string) => {
      const input = quickInput();
      input.focus(); input.value = value;
      input.dispatchEvent(new InputEvent('input', { bubbles: true }));
      return input;
    };
    const key = (input: HTMLInputElement, name: string) => input.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
    // The document identity is published before the async Entry projection is mounted.
    // Wait for the actual Navi input, not merely the selected document.
    await vi.waitFor(() => {
      ctrl.flushUIUpdates();
      expect(field()?.querySelector('[data-nv-input]')).toBeTruthy();
    }, { timeout: 10000 });
    const committed = quickInput().value;
    expect(committed).not.toBe('');
    expect(field().querySelectorAll('[data-nv-pick]')).toHaveLength(1);
    const ime = quickInput();
    ime.focus();
    ime.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
    ime.value = '同名';
    ime.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }));
    expect(popup()).toBeNull();
    ime.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
    // A browser emits the final committed input after compositionend.
    ime.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: false }));
    await vi.waitFor(()=>expect(popup()?.querySelectorAll('[role=option]')).toHaveLength(2));
    key(ime, 'Escape');
    expect(ime.value).toBe(committed);
    expect(popup()).toBeNull();
    expect(document.activeElement).toBe(ime);

    type('同名 first');
    expect(value()).toBe(original.storyId);
    expect(card().dataset.nvOpen).toContain(original.storyId);
    expect(field().querySelectorAll('[data-nv-open]')).toHaveLength(1);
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
    expect(fromQuick.querySelector('.editor-directory-tree')).not.toBeNull();
    expect(fromQuick.querySelector('[data-nv-review]')).not.toBeNull();
    expect(pick(fromQuick, ids[1])).toBeDefined();
    cancel(fromQuick);
    expect(field().contains(document.activeElement)).toBe(true);
    expect(quickInput().value).toBe(committed);
    expect(game.workingCopies.get(record)).toBe(seeded);

    const first = open();
    search(first, '同名剧情');
    expect([...first.querySelectorAll('[data-row][data-nv-value]')]).toHaveLength(2);
    pick(first, ids[0]).click();
    expect(summary(first)).toContain('甲的梗概（不是首句）');
    pick(first, ids[1]).click();
    expect(summary(first)).toContain('乙的独立梗概');
    expect(summary(first)).not.toContain('甲的梗概');
    expect(game.workingCopies.get(record)).toBe(seeded);
    expect(value()).toBe(original.storyId);
    cancel(first);
    expect(field().contains(document.activeElement)).toBe(true);
    expect(side()).toEqual(leftBefore);

    const stale = open();
    search(stale, ids[1]); pick(stale, ids[1]).click();
    const changed = game.workingCopies.writeFrom(seeded, [{ path, text: JSON.stringify({ stories: documents.map(row =>
      row.id === ids[1] ? { ...row, publicDescription: '来源后来修改' } : row) }) }]);
    confirm(stale).click();
    expect(stale.querySelector('[role=status]')?.textContent).toMatch(/已变化|未保存/);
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
    expect(document.querySelector('.nv-picker')).toBeNull();
    await game.workingCopies.flush(final);
    await vi.waitFor(() => {
      ctrl.flushUIUpdates();
      expect(value()).toBe(ids[1]);
    });
    const fast = type(ids[0]);
    const chosen = popup()!.querySelector<HTMLButtonElement>('[role=option]')!;
    expect(chosen.textContent).toContain(ids[0]);
    expect(popup()?.querySelectorAll('[role=option]')).toHaveLength(1);
    // Shared quick picker confirms only a unique exact name or ID by Enter.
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
      expect(value()).toBe(ids[0]);
      expect(card().disabled).toBe(false);
      expect(card().dataset.nvOpen).toContain(ids[0]);
      expect(card().innerHTML).toContain('#143838');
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
      expect(card().disabled).toBe(true);
      expect(card().classList.contains('nv-missing')).toBe(true);
      expect(card().textContent).toMatch(/不唯一|未解析|冲突/);
      expect(card().textContent).not.toContain('不应被代用');
    });
    const repaired = game.workingCopies.writeFrom(conflict, [{ path: conflictPath, text: '{"stories":[]}' }]);
    await readWorkingProject(repaired);
    await vi.waitFor(() => {
      ctrl.flushUIUpdates();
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
    editorLayout.setMode(old.mode); editorLayout.setView(old.view); editorLayout.setNeo(old.neo); localStorage.clear();
    await store.close(); vi.unstubAllGlobals();
  }
}, 30_000);
