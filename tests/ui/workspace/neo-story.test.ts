// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { createStoryEditorState, newStory, type StoryDraftNode } from '../../../src/ui/story-editor/model';
import { storyRenameBlock } from '../../../src/ui/story-editor/identity-actions';
import { createNeoStoryColumns } from '../../../src/ui/story-editor/view';
import { createAppRuntimeWithLibrary } from '../../../src/app/runtime-bootstrap';
import { UIController } from '../../../src/ui/controller/controller';
import { editorLayout } from '../../../src/ui/workspace/editor-workspace';
import '../../../src/ui/runtime/service-definitions';
import type { UIContext } from '../../../src/ui/runtime/context';

it('keeps empty, unprojectable and unknown Story rows distinct without touching the draft', () => {
  const state = createStoryEditorState();
  const draft = newStory(state);
  const ctx = { next: true, hoverTextColorModeForHost: () => 'auto', escapeHtml: (s: string) => s.replace(/</g, '&lt;'), game:{registry:{stories:new Map(),storyEntries:new Map()}} } as unknown as UIContext;
  const [flow, details] = createNeoStoryColumns(ctx, state);
  expect(flow.content).toContain('暂无节点');
  expect(details.content).toContain(draft.document.id);
  const working = { name: '工作稿', located: true, bodyLocked: false, startContextLocked: false, deleteLocked: false };
  expect(createNeoStoryColumns(ctx, state, working)[0].content).toContain('无法投影');
  const nodes = [{ id: 'first', type: 'talklet' }, { id: 'future', type: '<other>' },
    { id: 'last', type: 'click' }] as unknown as StoryDraftNode[];
  const columns = createNeoStoryColumns(ctx, state, { ...working, document: { ...draft.document, nodes } });
  const root = document.createElement('div');
  root.innerHTML = columns.map(column => column.content).join('');
  expect(root.querySelectorAll('[data-overlay-scrollbar]')).toHaveLength(2);
  expect([...root.querySelectorAll('[data-neo-node]')].map(row => row.getAttribute('data-neo-node')))
    .toEqual(['first', 'future', 'last']);
  expect(root.textContent).toContain('未知节点 · <other>（只读）');
  expect(root.querySelector('[data-editor-node], .story-editor-composer')).toBeNull();
  expect(draft.document.nodes).toEqual([]);
  expect(root.querySelectorAll('[data-neo-mode="locked"] .line')).toHaveLength(3);
  expect(root.querySelector('[data-neo-mode="locked"] input')?.hasAttribute('readonly')).toBe(true);
  expect(root.querySelector('[data-neo-mode="fixed"] .neo-pin')).not.toBeNull();
  expect(root.querySelector('[data-neo-mode="fixed"]')?.getAttribute('data-neo-hint')).toContain('创建后固定');
  expect(root.textContent).not.toContain('创建后固定');
  expect(root.querySelectorAll('[data-neo-mode="reference"]')).toHaveLength(2);
  expect(root.querySelector('[data-neo-mode="edit"], [data-editor-action="rename-id"]')).toBeNull();
});

it('keeps NEO fields in the inspector and updates the selected preview without expanding it', async () => {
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
    const story = game.registry.stories.get('base:story:schale_welcome')!;
    controller = new UIController(game, root, undefined, configuration);
    controller.enterInit('base:init:schale_office');
    controller.editor.openStoryEditor(true);
    const ctrl = controller;
    await vi.waitFor(() => expect(ctrl.editor.storyEditor.openFromExplorer({ kind: 'story', id: story.id }, `pack:${edit.id}`)).toBe(true));
    ctrl.flushUIUpdates();
    const row = root.querySelector<HTMLElement>('[data-node-type="talklet"]')!;
    row.click();
    ctrl.flushUIUpdates();
    expect(root.querySelector('.story-editor-center [data-neo-field]')).toBeNull();
    expect(row.classList.contains('is-selected')).toBe(true);
    const body = () => root.querySelector<HTMLTextAreaElement>('.story-editor-right [data-neo-field="body"]')!;
    const right = body();
    expect(right.disabled).toBe(false);
    right.focus();
    const revision = () => game.workingCopies.get(edit.id)!.revision;
    const before = revision();
    const emit = (field: HTMLElement, type: string) => field.dispatchEvent(new Event(type, { bubbles: true }));
    emit(right, 'compositionstart');
    right.value = 'pin';
    emit(right, 'input');
    ctrl.editor.storyEditor.requestRefresh();
    ctrl.flushUIUpdates();
    expect(right.value).toBe('pin');
    expect(revision()).toBe(before);
    right.value = '拼音测试';
    right.setSelectionRange(1, 3);
    emit(right, 'compositionend');
    expect(revision()).toBeGreaterThan(before);
    expect(body().value).toBe('拼音测试');
    ctrl.flushUIUpdates();
    expect(body()).toBe(right);
    expect(document.activeElement).toBe(right);
    expect([right.selectionStart, right.selectionEnd]).toEqual([1,3]);
    right.value = '来自右栏';
    emit(right, 'input');
    expect(row.textContent).toContain(right.value);
    const sender = () => root.querySelector<HTMLElement>('.story-editor-right [data-nv-key="sender"]')!;
    sender().querySelector<HTMLButtonElement>('[data-nv-pick]')!.click();
    const teacher = [...document.querySelectorAll<HTMLElement>('[data-row]')].find(n=>n.textContent?.includes('老师'));
    expect(teacher).toBeDefined();
    teacher!.click();
    document.querySelector<HTMLButtonElement>('.nv-picker [data-modal-action=apply]')!.click();
    ctrl.flushUIUpdates();
    expect(sender().textContent).toContain('老师');
    expect(row.textContent).not.toContain('SYSTEM');
    expect(body().value).toBe('来自右栏');
    const instance = ctrl.editor.browseInstances.activeId!;
    ctrl.editor.openWorldBrowser(true);
    expect(ctrl.editor.activateEditorBrowseInstance(instance)).toBe(true);ctrl.flushUIUpdates();
    expect(root.querySelector("[data-neo-node].is-selected")?.getAttribute("data-neo-node")).toBe(row.dataset.neoNode);
    expect(body().value).toBe('来自右栏');
    root.querySelector<HTMLElement>('[data-neo-node="p7-op1"]')!.click();
    ctrl.flushUIUpdates();
    const amount = root.querySelector<HTMLInputElement>('.story-editor-right [inputmode="decimal"]')!;
    const original = amount.value;
    const saved = revision();
    amount.focus();
    amount.value = '12e';
    emit(amount, 'input');
    ctrl.editor.storyEditor.requestRefresh();
    ctrl.flushUIUpdates();
    expect(amount.getAttribute('aria-invalid')).toBe('true');
    expect(amount.value).toBe('12e');
    expect(revision()).toBe(saved);
    amount.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(amount.value).toBe(original);
    amount.value = '25';
    emit(amount, 'input');
    expect(root.querySelector('.neo-story-node.is-selected')?.textContent).toContain('25');
    const back = root.querySelector<HTMLButtonElement>('.story-editor-right .workspace-heading [data-column-back]')!;
    expect(back.querySelector('svg')).not.toBeNull();
    back.click();
    ctrl.flushUIUpdates();
    expect(root.querySelector('[data-neo-field], .neo-story-node.is-selected, .story-editor-right [data-column-back]')).toBeNull();
    expect(root.querySelector('.story-editor-right')?.textContent).toContain('剧情身份');
    expect(root.querySelector('[data-neo-save], [data-story-author-save-status]')).toBeNull();
    const inspector = root.querySelector('.story-editor-right')!;
    expect(inspector.querySelectorAll('[data-neo-mode="edit"] .line')).toHaveLength(3);
    expect(inspector.querySelector('[data-editor-action="rename-id"]')).not.toBeNull();
    expect(inspector.querySelector('[data-neo-mode="fixed"] .neo-value')?.textContent).toBe('base');
    const name = inspector.querySelector<HTMLInputElement>('[data-story-working-field="name"]')!;
    name.value = '剧情属性测试';
    emit(name, 'input');
    ctrl.flushUIUpdates();
    ctrl.editor.openWorldBrowser(true);
    expect(ctrl.editor.activateEditorBrowseInstance(instance)).toBe(true);ctrl.flushUIUpdates();
    expect(root.querySelector<HTMLInputElement>('[data-story-working-field="name"]')!.value).toBe('剧情属性测试');
  } finally {
    controller?.destroy();
    game.dispose();

    root.remove();
    localStorage.clear();
  }
}, 20_000);

it('explains incomplete rename checks once and keeps distinct locations and unrelated blockers', () => {
  const message = '这个来源只分析了部分文件。';
  const gaps = ['A', 'A', 'B'].map(sourceLabel => ({ code: 'source-incomplete' as const, message, sourceLabel, path: 'story.json' }));
  const text = storyRenameBlock([message, message, '目标不可写'], gaps);
  expect(text.match(/引用检查不完整/g)).toHaveLength(1);
  expect(text.match(/A · story.json/g)).toHaveLength(1);
  expect(text).toContain('B · story.json');
  expect(text).toContain('跳转失败');
  expect(text).toContain('目标不可写');
  expect(text.split(message)).toHaveLength(2);
});
