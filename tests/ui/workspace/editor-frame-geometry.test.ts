// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { bindEditorWorkspace, editorLayout, editorWorkspaceFoldedEdges } from '../../../src/ui/workspace/editor-workspace';
import { captureWorkspaceColumnScroll, restoreWorkspaceColumnScroll } from '../../../src/ui/interaction/workspace-scroll';
import { createAppRuntimeWithLibrary } from '../../../src/app/runtime-bootstrap';
import { UIController } from '../../../src/ui/controller/controller';

afterEach(() => { document.body.replaceChildren(); vi.unstubAllGlobals(); });

function frame(width: number) {
  const shell = document.createElement('div');
  shell.innerHTML = '<div class="editor-workspace__stage"><button data-editor-workspace-edge="left"></button></div>';
  shell.dataset.editorWorkspace = '';
  shell.dataset.editorWorkspaceMode = 'advanced';
  shell.dataset.editorWorkspaceView = 'three';
  shell.dataset.editorWorkspaceTemporary = 'false';
  const stage = shell.firstElementChild!;
  Object.defineProperty(stage, 'clientWidth', { value: width, configurable: true });
  document.body.append(shell);
  return { shell, stage, grip: stage.firstElementChild! };
}

it('folds and measures each mounted frame independently while keeping one desired width', () => {
  const original = editorLayout.state.widths.left;
  const a = frame(580), b = frame(1440);
  const first = new AbortController(), second = new AbortController();
  try {
    bindEditorWorkspace(a.shell, first.signal, { edges: ['left', 'right'] });
    bindEditorWorkspace(b.shell, second.signal, { edges: ['left', 'right'] });
    a.grip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(editorWorkspaceFoldedEdges(a.shell).has('left')).toBe(true);
    expect(a.shell.style.getPropertyValue('--editor-track-left')).toBe('8px');
    expect(editorWorkspaceFoldedEdges(b.shell).has('left')).toBe(false);
    editorLayout.setWidth('left', 440, false);
    expect(b.shell.style.getPropertyValue('--editor-track-left')).toBe('440px');
    expect(a.shell.style.getPropertyValue('--editor-track-left')).toBe('8px');
    // Rebinding event handlers for a new tab leaves the same frame and its fold alive.
    first.abort();
    const rebound = new AbortController();
    bindEditorWorkspace(a.shell, rebound.signal, { edges: ['left', 'right'] });
    try { expect(editorWorkspaceFoldedEdges(a.shell).has('left')).toBe(true); }
    finally { rebound.abort(); }
    editorLayout.setWidth('left', 520, false);
    expect(a.shell.style.getPropertyValue('--editor-left-width')).toBe('440px');
    expect(b.shell.style.getPropertyValue('--editor-track-left')).toBe('520px');
    expect(editorLayout.state.widths.left).toBe(520);
  } finally {
    first.abort();
    second.abort();
    editorLayout.setWidth('left', original, false);
  }
});

it('restores a unique visible directory row after inserted content, with pixel fallback if now absent', () => {
  const column = document.createElement('section');
  column.dataset.columnInstance = 'workbench/center';
  column.innerHTML = '<div class="workspace-column__body"><div data-scroll-owner="content-region" data-scroll-key="tree"><ul><li data-editor-key="item"><div class="editor-directory-heading"></div></li></ul></div></div>';
  document.body.append(column);
  const tree = column.querySelector<HTMLElement>('[data-scroll-key=tree]')!;
  const heading = tree.querySelector<HTMLElement>('.editor-directory-heading')!;
  Object.defineProperty(tree, 'clientHeight', { value: 200 });
  tree.getBoundingClientRect = () => new DOMRect(0, 30, 400, 200);
  let rowTop = 120;
  heading.getBoundingClientRect = () => new DOMRect(0, 30 + rowTop - tree.scrollTop, 400, 20);
  tree.scrollTop = 115;
  tree.scrollLeft = 13;
  const positions = captureWorkspaceColumnScroll(column);
  rowTop += 70;
  restoreWorkspaceColumnScroll(column, positions);
  expect(tree.scrollTop).toBe(185);
  expect(tree.scrollLeft).toBe(13);
  heading.remove();
  restoreWorkspaceColumnScroll(column, positions);
  expect(tree.scrollTop).toBe(115);
});

it('disconnects its observer and ignores a queued measurement after the frame exits', () => {
  let measure = () => {};
  const observed = vi.fn();
  const disconnected = vi.fn();
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: () => void) { measure = callback; }
    observe = observed;
    unobserve = vi.fn();
    disconnect = disconnected;
  });
  const { shell, stage } = frame(1440);
  const lifetime = new AbortController();
  bindEditorWorkspace(shell, lifetime.signal, { edges: ['left','right'] });
  expect(observed).toHaveBeenCalledWith(stage);
  const preferred = shell.style.getPropertyValue('--editor-track-left');
  lifetime.abort();
  expect(disconnected).toHaveBeenCalledOnce();
  Object.defineProperty(stage, 'clientWidth', { value: 580 });
  measure();
  expect(shell.style.getPropertyValue('--editor-track-left')).toBe(preferred);
});

it('coalesces splitter previews without scanning scroll anchors; restores once and commits the final sample', () => {
  const original = editorLayout.state.widths.left;
  const layoutKey = 'acprogram.editor-layout.v1';
  const saved = localStorage.getItem(layoutKey);
  const { shell, stage, grip } = frame(1440);
  const column = document.createElement('section');
  column.dataset.columnInstance = 'editor-workbench/explorer';
  column.innerHTML = '<div class="workspace-column__body"><div data-scroll-owner="content-region" data-scroll-key="tree"><ul><li data-editor-key="item"><div class="editor-directory-heading"></div></li></ul></div></div>';
  stage.append(column);
  const tree = column.querySelector<HTMLElement>('[data-scroll-key=tree]')!;
  const heading = tree.querySelector<HTMLElement>('.editor-directory-heading')!;
  Object.defineProperty(tree, 'clientHeight', { value: 200 });
  tree.getBoundingClientRect = () => new DOMRect(0, 30, 400, 200);
  let rowTop = 120;
  const readAnchor = vi.fn(() => new DOMRect(0, 30 + rowTop - tree.scrollTop, 400, 20));
  heading.getBoundingClientRect = readAnchor;
  tree.scrollTop = 115;
  (grip as HTMLElement).setPointerCapture = vi.fn();
  (grip as HTMLElement).hasPointerCapture = () => false;
  const callbacks = new Map<number, FrameRequestCallback>();
  let frameId = 0;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callbacks.set(++frameId, callback); return frameId;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => callbacks.delete(id));
  const pointer = (type: string, clientX: number) => grip.dispatchEvent(new PointerEvent(type, {
    pointerId: 1, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX, bubbles: true, cancelable: true,
  }));
  const life = new AbortController();
  try {
    editorLayout.setWidth('left', 300, false);
    bindEditorWorkspace(shell, life.signal, { edges: ['left','right'] });
    readAnchor.mockClear();
    pointer('pointerdown', 100);
    expect(readAnchor).toHaveBeenCalledTimes(1);
    for (const x of [110,120,130,160]) pointer('pointermove', x);
    expect(callbacks.size).toBe(1);
    expect(shell.style.getPropertyValue('--editor-track-left')).toBe('300px');
    expect(editorLayout.state.widths.left).toBe(300);
    const [id, callback] = [...callbacks][0];
    callbacks.delete(id); callback(16);
    expect(shell.style.getPropertyValue('--editor-track-left')).toBe('360px');
    expect(readAnchor).toHaveBeenCalledTimes(1);
    expect(editorLayout.state.widths.left).toBe(300);
    // Release at a coordinate the queued animation frame has not painted.
    pointer('pointermove', 180);
    expect(callbacks.size).toBe(1);
    rowTop += 40;
    pointer('pointerup', 200);
    expect(callbacks.size).toBe(0);
    expect(editorLayout.state.widths.left).toBe(400);
    expect(shell.style.getPropertyValue('--editor-track-left')).toBe('400px');
    expect(tree.scrollTop).toBe(155);
    expect(readAnchor).toHaveBeenCalledTimes(2);
    expect(tree.isConnected).toBe(true);
    // Escape cancels both an unpainted sample and its preference change.
    pointer('pointerdown', 200);
    pointer('pointermove', 230);
    expect(callbacks.size).toBe(1);
    grip.dispatchEvent(new KeyboardEvent('keydown', { key:'Escape', bubbles:true, cancelable:true }));
    expect(callbacks.size).toBe(0);
    expect(editorLayout.state.widths.left).toBe(400);
    expect(shell.style.getPropertyValue('--editor-track-left')).toBe('400px');
  } finally {
    life.abort();
    editorLayout.setWidth('left', original, false);
    if (saved === null) localStorage.removeItem(layoutKey);
    else localStorage.setItem(layoutKey, saved);
  }
});

it('keeps file-backed Story tabs independent while sharing accepted workbench changes', async () => {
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
    const edit = library.createEditingPack(base.id, undefined, 'geometry-inline').pack;
    const configured = game.applyPackConfiguration({
      enabledIds: initial.enabledIds.map(id => id === base.id ? edit.id : id),
      order: library.configuration().order,
    });
    expect(configured.ok).toBe(true);
    await configured.persistence;
    await game.openPackWorkingCopy(edit.id);
    const story = [...game.registry.stories.values()].find(row => row.nodes.some(node => node.type === 'talklet'))!;
    controller = new UIController(game, root, undefined, configuration);
    controller.enterInit('base:init:schale_office');
    controller.editor.openStoryEditor(true);
    const ctrl = controller;
    await vi.waitFor(() => expect(ctrl.editor.storyEditor.openFromExplorer({ kind: 'story', id: story.id }, `pack:${edit.id}`)).toBe(true));
    const info = root.querySelector<HTMLButtonElement>('[data-editor-action="info"]');
    expect(info).not.toBeNull();
    info!.click();
    ctrl.flushUIUpdates();
    const field = await vi.waitFor(() => {
      const element = root.querySelector<HTMLInputElement>('[data-story-working-field="name"]');
      expect(element).not.toBeNull();
      return element!;
    });
    const center = root.querySelector('.story-editor-center');
    field.focus();
    const name = field.value;
    ctrl.editor.storyEditor.requestRefresh();
    ctrl.flushUIUpdates();
    expect(root.querySelector('.story-editor-center')).toBe(center);
    expect(root.querySelector('[data-story-working-field="name"]')).toBe(field);
    expect(document.activeElement).toBe(field);
    expect(field.value).toBe(name);

    const sender = () => root.querySelector<HTMLSelectElement>('[data-story-working-sender]')!;
    const selectSender = (id: string) => {
      sender().value = id;
      sender().dispatchEvent(new Event('change', { bubbles: true }));
    };
    const [firstSender, secondSender] = [...sender().options].map(option => option.value);
    expect(firstSender).toBeTruthy();
    expect(secondSender).toBeTruthy();
    expect(firstSender).not.toBe(secondSender);
    const first = ctrl.editor.browseInstances.active!;
    const firstSelection = ctrl.editor.storyEditor.state.selectedNodeId;
    selectSender(firstSender);
    root.querySelector<HTMLButtonElement>('[data-editor-workspace-action="duplicate"]')!.click();
    const second = ctrl.editor.browseInstances.active!;
    expect(second.id).not.toBe(first.id);
    expect(second.resourceKey).toBe(first.resourceKey);
    selectSender(secondSender);
    if (!root.querySelector('[data-story-working-field="name"]')) {
      root.querySelector<HTMLButtonElement>('[data-editor-action="info"]')!.click();
      ctrl.flushUIUpdates();
    }
    const sharedName = root.querySelector<HTMLInputElement>('[data-story-working-field="name"]')!;
    sharedName.focus();
    const revision = game.workingCopies.get(edit.id)!.revision;
    sharedName.value = name + ' · 共享修订';
    sharedName.dispatchEvent(new Event('input', { bubbles: true }));
    await vi.waitFor(() => expect(game.workingCopies.get(edit.id)!.revision).toBeGreaterThan(revision));
    ctrl.flushUIUpdates();
    expect(document.activeElement?.getAttribute('data-story-working-field')).toBe('name');
    expect(ctrl.editor.activateEditorBrowseInstance(first.id)).toBe(true);
    await vi.waitFor(() => expect(root.querySelector<HTMLInputElement>('[data-story-working-field="name"]')?.value).toBe(name + ' · 共享修订'));
    expect(sender().value).toBe(firstSender);
    expect(ctrl.editor.storyEditor.state.selectedNodeId).toBe(firstSelection);
    expect(ctrl.editor.activateEditorBrowseInstance(second.id)).toBe(true);
    expect(sender().value).toBe(secondSender);
  } finally {
    controller?.destroy();
    game.dispose();
    editorLayout.setMode(old.mode);
    editorLayout.setView(old.view);
    localStorage.clear();
  }
}, 20_000);
