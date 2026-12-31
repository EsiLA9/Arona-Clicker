import type { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';
import type { PackManagerSnapshot, StoredPack } from '../../../src/data-services/datapack/pack-manager';
import type { PackageLibrary } from '../../../src/data-services/datapack/package-library';
import type { preparePackImport } from '../../../src/data-services/datapack/pack-authoring-source';
import type { AronaClickerRuntime } from '../../../src/arona-clicker/runtime/runtime';
import type { createRuntimeUiHost } from '../../../src/arona-clicker/runtime/runtime-ui-host';
import type { createRuntimeUiReadModel } from '../../../src/arona-clicker/runtime/runtime-ui-read-model';
import type { createGameCommands } from '../../../src/arona-clicker/runtime/runtime-commands';
import type { ImportExportService } from '../../../src/ui/utilities/import-export';
import type { changeWorkingDefinitions, createWorkingDefinitionFile, removeWorkingDefinitionFile, workingDefinitionFiles } from '../../../src/data-services/datapack/working-definitions';
import type { readWorkingProject, workingFileText } from '../../../src/data-services/datapack/working-copy';
import type { openPackWorkingFiles } from '../../../src/ui/workspace/pack-working-files';
import type { ModalManager } from '../../../src/ui/interaction/modal';
import type { prepareLibraryImport } from '../../../src/data-services/datapack/pack-editable-archive';
import type JSZip from 'jszip';

export async function exerciseMarkdown(Store: typeof IndexedDbPackSnapshotStore, Library: typeof PackageLibrary,
  Runtime: typeof AronaClickerRuntime, openFiles: typeof openPackWorkingFiles, Modal: typeof ModalManager,
  readArchive: typeof prepareLibraryImport, Controller: typeof import('../../../src/ui/controller/controller').UIController) {
  function check(value: unknown, message: string): asserts value {
    if (!value) throw new Error(message);
  }
  const open = async () => {
    const store = Store.openGameLibrary('markdown-workfiles');
    const library = new Library({ bundled: [], enabledBundleIds: [], retiredBundleIds: [] });
    const runtime = new Runtime({ packageLibrary: library });
    runtime.attachAdoptionStorage(store);
    await runtime.restorePackManager(store);
    await runtime.workingCopies.restore(store);
    if (await store.openAdoption().readHead()) await runtime.bootAdoptedSession();
    return { runtime, store };
  };
  const modal = new Modal();
  const controls = { modal, refresh() {}, toast(message: string) { throw new Error(message); },  blocked:()=>false, prepareNavigation:()=>()=>true, editorOpen:()=>false, markdownProvider:()=>undefined, openResource:()=>false, openDeclaration:()=>false } as unknown as Parameters<typeof openFiles>[0];
  const select = () => document.querySelector<HTMLSelectElement>('[data-working-file]')!;
  const text = () => document.querySelector<HTMLTextAreaElement>('[data-working-text]')!;
  const button = (action: string) => document.querySelector<HTMLButtonElement>(`[data-modal-action="${action}"]`)!;
  const status = () => document.querySelector<HTMLElement>('[data-working-status]')?.textContent ?? '';
  const wait = async (condition: () => boolean, message: string) => {
    for (let i = 0; i < 60; i++) {
      if (condition()) return;
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    throw new Error(message);
  };
  const create = (path: string) => {
    document.querySelector<HTMLInputElement>('[data-working-markdown-path]')!.value = path;
    button('create-markdown').click();
  };
  const choose = (path: string) => {
    select().value = path;
    select().dispatchEvent(new Event('change'));
  };
  const input = (value: string) => {
    text().value = value;
    text().dispatchEvent(new Event('input'));
    button('save').click();
  };
  const first = await open();
  const windows = [first];
  const confirm = window.confirm;
  try {
    const created = await first.runtime.createEmptyAuthorEditingPack({ modId: 'notes-test', versionId: '1' });
    check(created.ok && created.packRecordId, created.message);
    const id = created.packRecordId;
    { const adopted = await first.runtime.applyWorkspaceConfiguration({ enabledIds: [id], order: first.runtime.getPackConfiguration().order }, true); check(adopted.ok, adopted.message); }
    const path = 'notes/创作记录.md';
    const empty = 'notes/empty.md';
    const invalid = 'notes/invalid.md';
    const original = '{"a":"抵达","b":"原文"}\n';
    const local = '{"a":"抵达","b":"我的编辑"}\n';
    const remote = '{"a":"其他窗口","b":"原文"}\n';
    const flush = (runtime: AronaClickerRuntime) => runtime.workingCopies.flush(runtime.workingCopies.get(id)!);
    openFiles(controls, first.runtime, id);
    await wait(() => Boolean(select()), 'Work file dialog did not open');
    create('../escape.md');
    check(status().includes('路径'), 'Path traversal did not show an error');
    create('创作记录.md');
    check(select().value === path && !text().readOnly && text().value === '', 'New Markdown was not selected as an empty text file');
    input(original);
    await flush(first.runtime);
    create('empty.md');
    await flush(first.runtime);
    create('NOTES/EMPTY.MD');
    check(status().includes('文件路径已存在'), 'Case-insensitive collision was accepted');
    create('notes/empty.md/leaf.md');
    check(status().includes('目录冲突'), 'File/directory collision was accepted');
    const snapshot = await first.runtime.previewAuthorFilePack(id);
    check(snapshot.files.find(file => file.path === path)?.kind === 'other'
      && await snapshot.files.find(file => file.path === path)?.bytes.text() === original
      && snapshot.files.find(file => file.path === empty)?.bytes.size === 0, 'Text and empty file did not commit correctly');
    const badBytes = new Uint8Array([255, 254]);
    await first.runtime.saveAuthorFilePack(snapshot, { expected: snapshot.root!, files: [{
      path: invalid, expectedFileRevision: null, file: { path: invalid, kind: 'other', bytes: new Blob([badBytes]) },
    }] });
    modal.close();

    const second = await open();
    windows.push(second);
    openFiles(controls, second.runtime, id);
    await wait(() => Boolean(select()), 'Reopen did not load Markdown files');
    choose(path);
    check(text().value === original && !text().readOnly, 'Reopen did not load the saved text');
    choose(invalid);
    check(text().readOnly && document.querySelector('[data-working-text-error]')?.textContent?.includes(invalid),
      'Malformed UTF-8 was not shown as read-only');
    modal.close();
    const root = document.body.appendChild(document.createElement('main'));
    const controller = new Controller(second.runtime, root);
    try {
      controller.editor.openStoryEditor(true);
      openFiles(controller.editor.createAuthorFileActions(), second.runtime, id);
      await wait(() => Boolean(select()), 'Workbench raw source did not open');
      choose(invalid);
      document.querySelector<HTMLButtonElement>('[data-workbench-open-markdown]')!.click();
      await wait(() => root.querySelector<HTMLTextAreaElement>('[data-author-markdown]')?.readOnly === true,
        'Workbench malformed UTF-8 did not fail closed');
      check(root.querySelector('[data-markdown-status]')?.textContent?.includes(invalid)
        && root.querySelector<HTMLButtonElement>('[data-markdown-save]')?.disabled
        && second.runtime.workingCopies.get(id)!.baseline.find(file => file.path === invalid)?.blob?.size === 2,
        'Workbench UTF-8 diagnostic lost bytes or still offered a save');
    } finally { controller.destroy(); root.remove(); localStorage.removeItem('arona-clicker.workbench-descriptions'); }
    openFiles(controls, second.runtime, id);
    await wait(() => Boolean(select()), 'Raw source did not reopen after UTF-8 proof');
    choose(path);
    await first.runtime.workingCopies.reconcileAuthorView(id);
    await first.runtime.workingCopies.flush(first.runtime.workingCopies.edit(id, path, remote));
    const winner = await first.runtime.previewAuthorFilePack(id);
    check(await winner.files.find(file => file.path === path)?.bytes.text() === remote, 'Concurrent winner was not saved');
    input(local);
    try {
      await wait(() => status().startsWith('保存冲突：')
        && second.runtime.workingCopies.authorSaveState(id) === 'conflict', 'Concurrent save did not report a conflict');
    } catch(error) {
      throw new Error(String(error) + '; status=' + status() + '; state=' + second.runtime.workingCopies.authorSaveState(id)
        + '; local=' + String(text().value));
    }
    const conflicted = await first.runtime.previewAuthorFilePack(id);
    check(String(text().value) === local && second.runtime.workingCopies.get(id)?.changes[path] === local,
      'Concurrent save discarded local text');
    check(conflicted.root!.head === winner.root!.head
      && await conflicted.files.find(file => file.path === path)?.bytes.text() === remote,
      'A conflicted save altered the winning persisted revision or overwritten remote text');
    document.querySelector<HTMLButtonElement>('[data-author-reload]')!.click();
    await wait(() => {
      const conflict = document.querySelector('[data-author-conflict-results]')?.textContent ?? '';
      return conflict.includes(path) && conflict.includes('我的编辑') && conflict.includes('其他窗口');
    }, 'Conflict review did not show both whole-file versions');
    const preDecision = (await first.runtime.previewAuthorFilePack(id)).root!.head;
    document.querySelector<HTMLButtonElement>('[data-author-conflict-cancel]')!.click();
    check((await first.runtime.previewAuthorFilePack(id)).root!.head === preDecision && String(text().value) === local,
      'Cancelling review changed persisted or local text');
    document.querySelector<HTMLButtonElement>('[data-author-reload]')!.click();
    await wait(() => !document.querySelector<HTMLButtonElement>('[data-author-conflict-choice="local"]')!.hidden,
      'Cancelled review did not allow another review without a write');
    document.querySelector<HTMLButtonElement>('[data-author-conflict-choice="local"]')!.click();
    await wait(() => document.querySelector('[data-author-conflict-results]')?.textContent?.includes('已读取最新版本') ?? false,
      'Explicit conflict choice did not save');
    const saved = await second.runtime.previewAuthorFilePack(id);
    check(saved.root!.head > preDecision && await saved.files.find(file => file.path === path)?.bytes.text() === local,
      'Explicit local choice did not save the entire Markdown to a new revision');

    const exported = await second.runtime.exportAuthorArchive(id, 'editing');
    const archive = await readArchive(new Blob([new Uint8Array(exported.bytes)]));
    check(archive.kind === 'editable' && archive.prepared.files.find(file => file.path === empty)?.bytes.size === 0,
      'Editing archive omitted the empty Markdown');
    const imported = await second.runtime.registerEditableArchive(archive.prepared, '2');
    const importedRoot = await second.store.readAuthorPack(imported);
    check(importedRoot, 'Imported record absent from durable store');
    check(await (await second.store.readAuthorFile(imported, path, importedRoot.head))?.bytes.text() === local
      && new Uint8Array(await (await second.store.readAuthorFile(imported, invalid, importedRoot.head))!.bytes.arrayBuffer()).join() === badBytes.join(),
    'Editing archive round trip changed text, paths or invalid raw bytes');

    choose(path);
    window.confirm = () => false;
    button('delete-markdown').click();
    check(select().value === path, 'Cancelling Markdown deletion changed the current file');
    window.confirm = () => true;
    button('delete-markdown').click();
    await flush(second.runtime);
    check(!(await second.runtime.previewAuthorFilePack(id)).files.some(file => file.path === path), 'Deletion did not reach IndexedDB');
    button('undo').click();
    await flush(second.runtime);
    check(await (await second.runtime.previewAuthorFilePack(id)).files.find(file => file.path === path)?.bytes.text() === local,
      'Undo lost deleted Markdown text');
    modal.close();

    const applied = await second.runtime.applyWorkspaceConfiguration({
      enabledIds: [id], order: second.runtime.getPackConfiguration().order,
    }, true);
    check(applied.ok, applied.message);
    const release = await second.runtime.exportAuthorArchive(id, 'runtime');
    const ordinary = await readArchive(new Blob([new Uint8Array(release.bytes)]));
    check(ordinary.kind === 'runtime' && !ordinary.prepared.files.some(file => file.path.endsWith('.md')),
      'Default runtime ZIP unexpectedly contained author Markdown');
  } finally {
    window.confirm = confirm;
    modal.close();
    modal.dispose();
    for (const { store, runtime } of windows) {
      runtime.dispose();
      await store.close();
    }
  }
}

