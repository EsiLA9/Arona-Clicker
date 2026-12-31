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

const gate = () => {
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  return { wait, release };
};

it('uses real NEO Story and Entry edits, close gates and retry to await native receipts without losing newer accepted input', async () => {
  vi.stubGlobal('Blob', NodeBlob);
  const factory = new IDBFactory();
  const store = new IndexedDbPackSnapshotStore('story-view-save', undefined, undefined, factory);
  const peer = new IndexedDbPackSnapshotStore('story-view-save', undefined, undefined, factory);
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const root = document.body.appendChild(document.createElement('main'));
  const old = editorLayout.state;
  let ctrl: UIController | undefined;
  const block = gate();
  try {
    await game.restorePackManager(store);
    await game.workingCopies.restore(store);
    game.applyEnabledPacks();
    const base = game.getRunningPackId('base')!;
    const fork = await game.createAuthorEditingPack(base, 'story-view-save');
    expect(fork.ok, fork.message).toBe(true);
    const record = fork.packRecordId!;
    const selected = await game.applyWorkspaceConfiguration({
      enabledIds: library.configuration().enabledIds.map(id => id === base ? record : id),
      order: library.configuration().order,
    }, true);
    expect(selected.ok, selected.message).toBe(true);
    const initial = await game.openAuthoringWorkingView(record);
    const project = await readWorkingProject(initial);
    expect(project.status).toBe('complete');
    const story = project.definitions.find(row => row.table === 'stories')!;
    const entry = project.definitions.find(row => row.table === 'activeStories')!;
    const sid = (story.value as { id: string }).id;
    const eid = (entry.value as { id: string }).id;
    game.retireLegacyAuthoring();

    const controller = ctrl = new UIController(game, root, undefined, configuration);

    controller.editor.openStoryEditor(true);
    await vi.waitFor(() => expect(controller.editor.openAuthorDeclaration(record, 'stories', sid)).toBe(true));
    const info = await vi.waitFor(() => {
      controller.flushUIUpdates();
      const button = root.querySelector<HTMLButtonElement>('[data-editor-action="info"]');
      expect(button).not.toBeNull();
      return button!;
    });
    info.click();
    controller.flushUIUpdates();
    const field = (name: string) => root.querySelector<HTMLInputElement>('[data-story-working-field="' + name + '"]')!;
    const status = () => [...root.querySelectorAll('[data-story-author-save-status],.editor-workspace__feedback')].map(node=>node.textContent??'').join(' ');
    const set = (name: string, value: string) => {
      const input = field(name);
      expect(input).not.toBeNull();
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      controller.flushUIUpdates();
    };
    const retry = () => {
      const button = root.querySelector<HTMLButtonElement>('.neo-document-actions [data-editor-action="save"]');
      expect(button?.disabled).toBe(false);
      button!.click();
      controller.flushUIUpdates();
    };

    await vi.waitFor(() => expect(field('name')).not.toBeNull());
    const originalStoryName = field('name').value;
    const prior = game.getAppliedWorkingRevision(record);
    const actual = store.commitAuthorAction.bind(store);
    const commit = vi.spyOn(store, 'commitAuthorAction').mockImplementationOnce(async () => {
      await block.wait;
      throw new DOMException('older-Story-save-fault', 'QuotaExceededError');
    }).mockImplementation(actual);
    set('name', '较早 Story 内容');
    const r2 = game.workingCopies.get(record)!;
    const firstTicket = game.workingCopies.actionTicket(r2)!;
    // A native field edit queues storage automatically, with no separate Ribbon save command.
    expect(root.querySelector('.editor-workspace__ribbon [data-editor-action="save"]')).toBeNull();
    await vi.waitFor(()=>expect(commit).toHaveBeenCalledTimes(1));
    expect(game.workingCopies.authorSaveState(record)).toBe('pending');
    const sidView = controller.editor.browseInstances.activeId;
    const closeStory = () => root.querySelector<HTMLButtonElement>(`[data-editor-workspace-action="close"][data-editor-instance="${sidView}"]` )!.click();
    const choose = (action: string) => document.querySelector<HTMLButtonElement>(`[data-modal-action="${action}"]`)!.click();
    for (let attempt = 0; attempt < 2; attempt++) {
      closeStory();
      choose('save-view');
      await vi.waitFor(() => expect(document.querySelector('[data-author-close-status]')?.textContent).toContain('正在保存'));
      choose('cancel-close');
      expect(controller.editor.browseInstances.activeId).toBe(sidView);
    }
    expect(commit).toHaveBeenCalledTimes(1);
    set('name', '后输入 Story 内容');
    expect(field('name').value).toBe('后输入 Story 内容');
    expect(game.workingCopies.authorSaveState(record)).toBe('pending');
    const r3 = game.workingCopies.get(record)!;
    expect(r3.revision).toBeGreaterThan(r2.revision);
    const ribbon = root.querySelector<HTMLButtonElement>('.editor-workspace__ribbon [data-author-version="baseline"]');
    expect(ribbon).not.toBeNull();
    expect(root.querySelector('[data-editor-action="restore-working-file"], [data-editor-action="restore-source"]')).toBeNull();
    const chooseVersion = async (mode: string) => {
      const button = await vi.waitFor(() => {
        controller.flushUIUpdates();
        const node = root.querySelector<HTMLButtonElement>('.editor-workspace__ribbon [data-author-version="'+mode+'"]');
        expect(node?.hasAttribute('data-author-version-unavailable'), node?.title).toBe(false);
        expect(node?.disabled, node?.title).toBe(false);
        return node!;
      }, { timeout: 5000 }); // The first open must really read the frozen Base source, even under parallel suites.
      button.click();
    };
    await chooseVersion('baseline');
    await vi.waitFor(() => {
      controller.flushUIUpdates();
      expect(document.querySelector('[data-author-version-status]')?.textContent).toMatch(/上一大版本.*只读/);
    }, { timeout: 4000 });
    expect(document.querySelector('.workspace-column--center .workspace-column__header')?.textContent).toContain(originalStoryName);
    expect(document.querySelector('[data-author-version-content]')).toBeNull();
    const nameField = () => root.querySelector<HTMLInputElement>('.workspace-column--right [data-story-working-field="name"]');
    expect(nameField()?.value).toBe(originalStoryName);
    expect(nameField()?.readOnly).toBe(true);
    await chooseVersion('trial'); // Workspace adoption prepared the fixture's current declarations.
    await vi.waitFor(() => {
      controller.flushUIUpdates();
      expect(document.querySelector('[data-author-version-status]')?.textContent).toMatch(/上次可运行.*只读/);
    });
    expect(nameField()?.value).toBe(originalStoryName);
    expect(nameField()?.readOnly).toBe(true);
    document.querySelector<HTMLButtonElement>('[data-author-version="current"]')!.click();
    expect(document.querySelector<HTMLButtonElement>('[data-author-version="use"]')?.disabled).toBe(true);
    await vi.waitFor(() => {
      controller.flushUIUpdates();
      expect(root.querySelector('[data-author-version="current"]')?.getAttribute('aria-pressed')).toBe('true');
      expect(field('name').value).toBe('后输入 Story 内容');
    });
    expect(commit).toHaveBeenCalledTimes(1);
    expect(game.workingCopies.get(record)).toBe(r3);
    await vi.waitFor(() => expect(controller.editor.openAuthorDeclaration(record, 'activeStories', eid)).toBe(true));
    await vi.waitFor(() => expect(field('openingTitle')).not.toBeNull());
    const originalEntryTitle = field('openingTitle').value;
    expect(originalEntryTitle).not.toBe('Entry 最新开幕标题');
    set('openingTitle', 'Entry 最新开幕标题');
    const finalCopy = game.workingCopies.get(record)!;
    const finalTicket = game.workingCopies.actionTicket(finalCopy)!;
    await chooseVersion('baseline');
    await vi.waitFor(() => {
      controller.flushUIUpdates();
      expect(root.querySelector('[data-author-version-status]')?.textContent).toMatch(/上一大版本.*只读/);
      const title = root.querySelector<HTMLInputElement>('.workspace-column--center [data-story-working-field="openingTitle"]');
      expect(title?.value).toBe(originalEntryTitle);
      expect(title?.readOnly).toBe(true);
    }, { timeout: 4000 });
    root.querySelector<HTMLButtonElement>('.editor-workspace__ribbon [data-author-version="current"]')!.click();
    expect(root.querySelector<HTMLButtonElement>('[data-author-version="use"]')?.disabled).toBe(true);
    await vi.waitFor(() => {
      controller.flushUIUpdates();
      expect(root.querySelector('[data-author-version="current"]')?.getAttribute('aria-pressed')).toBe('true');
      expect(field('openingTitle').value).toBe('Entry 最新开幕标题');
    });
    expect(game.workingCopies.get(record)).toBe(finalCopy);
    expect(commit).toHaveBeenCalledTimes(1);
    block.release();
    expect(await firstTicket.result).toMatchObject({ status: 'failed' });
    expect(await finalTicket.result).toMatchObject({ status: 'saved' });
    await vi.waitFor(() => {
      controller.flushUIUpdates();
      expect(game.workingCopies.authorSaveState(record)).toBe('saved');
    });
    expect(status()).not.toContain('older-Story-save-fault');
    expect(field('openingTitle').value).toBe('Entry 最新开幕标题');
    const durable = (await peer.pinAuthorFiles([record])).get(record)!;
    const storyBytes = await durable.files.find(file => file.path === story.source.path)!.bytes.text();
    const entryBytes = await durable.files.find(file => file.path === entry.source.path)!.bytes.text();
    expect(storyBytes).toContain('后输入 Story 内容');
    expect(entryBytes).toContain('Entry 最新开幕标题');
    commit.mockRejectedValueOnce(new DOMException('Entry retry quota', 'QuotaExceededError'));
    set('openingTitle', '保留至第二次保存');
    const retryCopy = game.workingCopies.get(record)!;
    const failedTicket = game.workingCopies.actionTicket(retryCopy)!;
    expect(await failedTicket.result).toMatchObject({ status:'failed', retryable:true });
    await vi.waitFor(() => {
      controller.flushUIUpdates();
      expect(status()).toContain('保存失败');
    });
    expect(field('openingTitle').value).toBe('保留至第二次保存');
    retry();
    const retryTicket = game.workingCopies.actionTicket(retryCopy)!;
    expect(retryTicket.actionId).toBe(failedTicket.actionId);
    expect(retryTicket.attempt).toBe(failedTicket.attempt + 1);
    expect(await retryTicket.result).toMatchObject({status:'saved'});
    expect(await failedTicket.result).toMatchObject({status:'failed'});
    expect(game.workingCopies.get(record)).toBe(retryCopy);
    expect(game.getAppliedWorkingRevision(record)).toBe(prior);
  } finally {
    block.release();
    ctrl?.destroy();
    game.dispose();
    root.remove();

    editorLayout.setView(old.view);
    localStorage.clear();
    await peer.close();
    await store.close();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  }
}, 30_000);

it('keeps a late Story node failure with its author operation while another Entry is open', async () => {
  vi.stubGlobal('Blob', NodeBlob);
  const store = new IndexedDbPackSnapshotStore('story-node-late-result', undefined, undefined, new IDBFactory());
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  const root = document.body.appendChild(document.createElement('main'));
  const block = gate(), old = editorLayout.state;
  let ctrl: UIController | undefined;
  try {
    await game.restorePackManager(store); await game.workingCopies.restore(store); game.applyEnabledPacks();
    const base = game.getRunningPackId('base')!;
    const fork = await game.createAuthorEditingPack(base,'node-receipts');
    expect(fork.ok,fork.message).toBe(true);
    const record = fork.packRecordId!;
    const adopted = await game.applyWorkspaceConfiguration({
      enabledIds: library.configuration().enabledIds.map(id=>id===base ? record : id), order: library.configuration().order,
    },true);
    expect(adopted.ok,adopted.message).toBe(true);
    const copy = await game.openAuthoringWorkingView(record);
    const project = await readWorkingProject(copy);
    const storyId = 'base:story:schale_welcome';
    const eid = (project.definitions.find(row=>row.table==='activeStories')!.value as {id:string}).id;
    const applied = game.getAppliedWorkingRevision(record);
    game.retireLegacyAuthoring();
    const ui = ctrl = new UIController(game,root,undefined,configuration);
    const wait = (assert:()=>void)=>vi.waitFor(()=>{ui.flushUIUpdates();assert();},{timeout:5000});
    ui.editor.openStoryEditor(true);
    await wait(()=>expect(ui.editor.openAuthorDeclaration(record,'stories',storyId)).toBe(true));
    const node = ()=>root.querySelector<HTMLElement>('[data-neo-node="p4-work"]');
    await wait(()=>expect(node()).not.toBeNull()); node()!.click();
    const field = ()=>root.querySelector<HTMLInputElement>('[data-neo-field="base"]');
    await wait(()=>expect(field()?.value).toBe('4'));
    const toast = vi.spyOn(ui.editorToast,'show');
    const real = store.commitAuthorAction.bind(store);
    const write = vi.spyOn(store,'commitAuthorAction').mockImplementationOnce(async()=>{
      await block.wait; throw new DOMException('node-A-quota','QuotaExceededError');
    }).mockImplementation(real);
    field()!.value='7'; field()!.dispatchEvent(new Event('input',{bubbles:true}));
    await wait(()=>expect(write).toHaveBeenCalledTimes(1));
    const original = game.workingCopies.get(record)!;
    const ticket = game.workingCopies.actionTicket(original)!;
    expect(original.revision).toBeGreaterThan(copy.revision);
    await wait(()=>expect(ui.editor.openAuthorDeclaration(record,'activeStories',eid)).toBe(true));
    const entry = ()=>root.querySelector<HTMLInputElement>('[data-story-working-field="openingTitle"]');
    await wait(()=>expect(entry()).not.toBeNull());
    const before = entry()!.value, owner = ui.editor.browseInstances.activeId;
    entry()!.focus();
    block.release(); expect(await ticket.result).toMatchObject({status:'failed'});
    await wait(()=>expect(game.workingCopies.authorSaveState(record)).toBe('failed'));
    expect(ui.editor.browseInstances.activeId).toBe(owner);
    expect(entry()!.value).toBe(before);
    expect(document.activeElement).toBe(entry());
    expect(game.workingCopies.get(record)).toBe(original);
    // A shared pack-save status is valid. An anonymous error toast on B is not:
    // authors have no way to tell whether it was their Story or the visible Entry.
    await vi.waitFor(()=>expect(toast.mock.calls.filter(([,level])=>level==='error')).toHaveLength(1));
    const errors=toast.mock.calls.filter(([,level])=>level==='error');
    expect(errors[0][0]).toContain(storyId);
    expect(errors[0][0]).toContain(record);
    await wait(()=>expect(ui.editor.openAuthorDeclaration(record,'stories',storyId)).toBe(true));
    await wait(()=>expect(node()).not.toBeNull()); node()!.click();
    await wait(()=>expect(field()?.value).toBe('7'));
    const retry=()=>root.querySelector<HTMLButtonElement>('.neo-document-actions [data-editor-action="save"]');
    await wait(()=>expect(retry()?.disabled).toBe(false)); retry()!.click();
    await wait(()=>expect(game.workingCopies.authorSaveState(record)).toBe('saved'));
    expect(write).toHaveBeenCalledTimes(2);
    expect(game.getAppliedWorkingRevision(record)).toBe(applied);
  } finally {
    block.release(); ctrl?.destroy(); game.dispose(); root.remove(); editorLayout.setView(old.view);
    localStorage.clear(); await store.close(); vi.restoreAllMocks(); vi.unstubAllGlobals();
  }
},30000);
