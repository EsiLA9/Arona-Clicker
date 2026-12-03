import { spawn } from 'node:child_process';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { build } from 'esbuild';
import { expect, it } from 'vitest';
import type { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import type { PackManagerSnapshot, StoredPack } from '../../src/data-services/datapack/pack-manager';
import type { PackageLibrary } from '../../src/data-services/datapack/package-library';
import type { preparePackImport } from '../../src/data-services/datapack/pack-authoring-source';
import type { AronaClickerRuntime } from '../../src/arona-clicker/runtime/runtime';
import type { ImportExportHost, ImportExportService } from '../../src/ui/utilities/import-export';
import type { changeWorkingDefinitions, createWorkingDefinitionFile, removeWorkingDefinitionFile, workingDefinitionFiles } from '../../src/data-services/datapack/working-definitions';
import type { readWorkingProject, workingFileText } from '../../src/data-services/datapack/working-copy';
import type { openPackWorkingFiles } from '../../src/ui/workspace/pack-working-files';
import type { ModalManager } from '../../src/ui/interaction/modal';
import type { prepareLibraryImport } from '../../src/data-services/datapack/pack-editable-archive';
import type { discardLegacyAuthoringDrafts } from '../../src/ui/utilities/legacy-authoring';
import type JSZip from 'jszip';

async function exerciseStorage(Store: typeof IndexedDbPackSnapshotStore, Library: typeof PackageLibrary) {
  function check(value: unknown, message: string): asserts value {
    if (!value) throw new Error(message);
  }
  async function rejected(work: Promise<unknown>, message: RegExp) {
    try { await work; }
    catch (error) {
      check(message.test(String(error)), `Unexpected error: ${error}`);
      return;
    }
    throw new Error(`Expected rejection: ${message}`);
  }
  function legacyConnection(name: string) {
    return new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => request.result.createObjectStore('pack-snapshots');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  async function fileCount(recordId: string) {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('author-packs');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      return await new Promise<number>((resolve, reject) => {
        const request = db.transaction('author-file').objectStore('author-file')
          .count(IDBKeyRange.bound([recordId], [recordId, []], false, true));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    } finally { db.close(); }
  }
  const pack = (id: string, version: string): StoredPack => ({
    id, packRecordId: id, sourceKind: 'editing', importedAt: 0,
    manifest: { modName: 'example', name: id, version, dependencies: [] },
    datapack: { modName: 'example', name: id, version, inits: [], areas: [], spots: [], enhancements: [],
      activeStories: [], passiveStories: [], stories: [], items: [], funcletDefs: [], characters: [] },
    images: [],
  });
  const a = pack('A', '1');
  const b = pack('B', '2');
  const initial: PackManagerSnapshot = { packs: [a, b], enabledIds: ['B'], order: ['A', 'B'] };
  const old = await legacyConnection('author-packs');
  await new Promise<void>((resolve, reject) => {
    const txn = old.transaction('pack-snapshots', 'readwrite');
    txn.objectStore('pack-snapshots').put(JSON.stringify(initial), 'current');
    txn.objectStore('pack-snapshots').put({ recordId: 'legacy' }, 'work:legacy');
    txn.oncomplete = () => resolve();
    txn.onabort = () => reject(txn.error);
  });
  await rejected(new Store('author-packs').load(), /其他窗口/);
  old.close();
  const first = new Store('author-packs');
  const second = new Store('author-packs');
  check((await first.load())?.directoryRevision === 0, 'v1 directory must start at r0');
  check((await first.loadWorkingCopies())[0]?.recordId === 'legacy', 'upgrade must preserve old author data');
  const asset = new Blob([new Uint8Array([0, 255, 10])]);
  const archive = new Blob(['original archive bytes']);
  const file = (text: string) => ({ path: 'world/spot.json', bytes: new Blob([text]), kind: 'json' as const });
  const manifest = (record: StoredPack) => ({ path: 'datapack.json', bytes: new Blob([JSON.stringify(record.manifest)]), kind: 'json' as const });
  const create = (record: StoredPack) => ({
    kind: 'create' as const, recordId: record.id, mode: 'editing' as const, source: { kind: 'imported-archive' as const },
    files: [manifest(record), file(record.id), { path: 'assets/picture.png', bytes: asset, kind: 'asset' as const }], archive,
  });
  check(await first.save(initial, 0, create(a)) === 1, 'A root and directory were not created together');
  await rejected(second.save(initial, 0, create(b)), /包库目录已/);
  check(!await second.readAuthorPack('B'), 'stale directory write leaked a root');
  check(await second.save(initial, 1, create(b)) === 2, 'B root was not created');
  const results = await Promise.allSettled([first.save(initial, 2), second.save(initial, 2)]);
  check(results.filter(result => result.status === 'fulfilled').length === 1, 'directory CAS allowed two owners');
  const write = (text: string) => ({
    expected: { head: 0, auxiliaryVersion: 0 }, files: [{ path: file(text).path, expectedFileRevision: 0, file: file(text) }],
  });
  check(await fileCount('A') === 3 && await fileCount('B') === 3, 'unexpected baseline Blob count');
  check((await first.commitAuthorFiles('A', write('{broken'))).head === 1, 'file head did not advance');
  check(await fileCount('A') === 4 && await fileCount('B') === 3, 'editing one file did not add exactly one Blob to A');
  await rejected(second.commitAuthorFiles('A', write('{}')), /另一窗口/);
  check((await second.load())?.directoryRevision === 3, 'file write touched directory');
  const field = { path: 'world/spot.json', table: 'spots', declarationId: 's', fieldPath: '/cost',
    rawInput: '-', baseRevision: 1, baseFileRevision: 1, updatedAt: 1 };
  const recovery = await first.commitAuthorFiles('A', { expected: { head: 1, auxiliaryVersion: 0 }, files: [],
    recovery: [{ kind: 'set', input: field }] });
  check(recovery.head === 1 && recovery.auxiliaryVersion === 1, 'input changed the wrong counter');
  const originalPut = IDBObjectStore.prototype.put;
  let abortStore = 'author-pack';
  IDBObjectStore.prototype.put = function (this: IDBObjectStore, value: unknown, key?: IDBValidKey) {
    if (this.name === 'author-pack' && abortStore === 'author-pack') throw new DOMException('Injected quota failure', 'QuotaExceededError');
    const request = originalPut.call(this, value, key);
    if (this.name === abortStore) this.transaction.abort();
    return request;
  };
  try {
    await rejected(first.commitAuthorFiles('A', {
      expected: recovery, files: [{ path: field.path, expectedFileRevision: 1, file: file('{}') }],
      recovery: [{ kind: 'clear', address: field }],
    }), /QuotaExceededError/);
    abortStore = 'pack-snapshots';
    await rejected(first.save({ ...initial, packs: [{ ...a, manifest: { ...a.manifest, author: 'new' } }, b] }, 3, {
      kind: 'update-manifest', recordId: 'A',
      commit: { expected: recovery, files: [{ path: 'datapack.json', expectedFileRevision: 0,
        file: manifest({ ...a, manifest: { ...a.manifest, author: 'new' } }) }] },
    }), /事务中止|AbortError/);
  } finally { IDBObjectStore.prototype.put = originalPut; }
  await first.close();
  const reopened = new Store('author-packs');
  check((await reopened.load())?.directoryRevision === 3, 'aborted metadata write modified directory');
  const head = await reopened.readAuthorPack('A');
  check(head?.head === 1 && head.auxiliaryVersion === 1, 'abort changed author pointers');
  check((await reopened.readAuthorRecovery('A'))[0]?.rawInput === '-', 'abort lost the input');
  check(await (await reopened.readAuthorFile('A', field.path, 0))?.bytes.text() === 'A', 'r0 did not survive');
  check(await (await reopened.readAuthorFile('A', field.path, 1))?.bytes.text() === '{broken', 'bad JSON was not preserved');
  check(!await reopened.readAuthorFile('A', field.path, 2), 'aborted bytes escaped the transaction');
  check(!await reopened.readAuthorRevision('A', 2), 'aborted revision escaped the transaction');
  check((await reopened.readAuthorRevision('A', 1))?.files.find(row => row.path.startsWith('assets/'))?.fileRevision === 0,
    'unrelated asset version changed');
  const restoredAsset = await reopened.readAuthorFile('A', 'assets/picture.png', 0);
  check(restoredAsset && String(new Uint8Array(await restoredAsset.bytes.arrayBuffer())) === '0,255,10', 'asset bytes changed');
  check(await (await reopened.readAuthorArchive('A'))?.text() === 'original archive bytes', 'source archive missing');
  check((await reopened.readAuthorPack('B'))?.head === 0, 'editing A changed B');
  const renamed = { ...a, manifest: { ...a.manifest, name: 'Renamed' } };
  const updated = { ...initial, packs: [renamed, b] };
  await rejected(reopened.save(updated, 3), /一起更新/);
  check(await reopened.save(updated, 3, {
    kind: 'update-manifest', recordId: 'A',
    commit: { expected: head, files: [{ path: 'datapack.json', expectedFileRevision: 0, file: manifest(renamed) }] },
  }) === 4, 'author metadata and directory did not publish together');
  check((await reopened.readAuthorPack('A'))?.head === 2 && (await reopened.load())?.packs[0].manifest.name === 'Renamed',
    'metadata publication disagrees with author head');
  const remaining = { packs: [b], enabledIds: ['B'], order: ['B'] };
  await rejected(reopened.save(remaining, 4), /一起更新/);
  await reopened.save(remaining, 4, { kind: 'delete', recordId: 'A', expected: { head: 2, auxiliaryVersion: 1 } });
  check(!await reopened.readAuthorPack('A') && !await reopened.readAuthorRevision('A', 0)
    && !await reopened.readAuthorFile('A', field.path, 1) && !await reopened.readAuthorArchive('A')
    && !(await reopened.readAuthorRecovery('A')).length && (await reopened.readAuthorPack('B'))?.head === 0,
  'delete did not clean just its owner');

  const directories = [new Store('library-cas'), new Store('library-cas')];
  const libraries = directories.map(() => new Library({ bundled: [], enabledBundleIds: [], retiredBundleIds: [] }));
  await Promise.all(libraries.map((library, i) => library.restore(directories[i])));
  libraries[0].importPack(a);
  await libraries[0].persist();
  const candidate = { enabledIds: [], order: [] };
  await rejected(libraries[1].publishConfiguration(candidate, [], { packs: [], workingRevisions: {} }), /包库目录已/);
  const published = await directories[1].load();
  check(published?.packs[0].id === 'A', 'stale PackageLibrary overwrote the directory');
  check(await directories[1].clear(published.directoryRevision) === published.directoryRevision + 1, 'clear did not advance the directory revision');
  await rejected(directories[0].save(initial, published.directoryRevision), /包库目录已/);
  for (const directory of [...directories, second, reopened]) await directory.close();
}

async function exerciseImport(Store: typeof IndexedDbPackSnapshotStore, Library: typeof PackageLibrary,
  Runtime: typeof AronaClickerRuntime, Zip: typeof JSZip, prepare: typeof preparePackImport,
  Importer: typeof ImportExportService, change: typeof changeWorkingDefinitions, definitions: typeof workingDefinitionFiles,
  textOf: typeof workingFileText, openFiles: typeof openPackWorkingFiles, Modal: typeof ModalManager,
  readArchive: typeof prepareLibraryImport, discardDrafts: typeof discardLegacyAuthoringDrafts) {
  function check(value: unknown, message: string): asserts value {
    if (!value) throw new Error(message);
  }
  async function rejects(work: Promise<unknown>, pattern: RegExp) {
    try { await work; }
    catch (error) { check(pattern.test(String(error)), String(error)); return; }
    throw new Error(`Expected rejection: ${pattern}`);
  }
  async function open() {
    const store = new Store('p02-import');
    const library = new Library({ bundled: [], enabledBundleIds: [], retiredBundleIds: [] });
    const runtime = new Runtime({ packageLibrary: library });
    await library.restore(store);
    return { store, library, runtime };
  }
  const { store, library, runtime } = await open();
  localStorage.setItem('acprogram_story_editor_drafts', 'p02-story-sentinel');
  localStorage.setItem('acprogram_runtime_editor_draft', 'p02-runtime-sentinel');
  await store.saveWorkingCopy({ originalId: 'unrelated-old', recordId: 'legacy-work', source: 'generated',
    baseline: [], changes: {}, revision: 0 }, null);
  const spotId = 'p02-sample:spot:one';
  const fragment = JSON.stringify({ spots: [{ id: spotId, name: 'Before', areaId: 'p02-sample:area:one' }] }) + '\n';
  const media = new Uint8Array([0, 241, 13, 255]);
  const zip = new Zip();
  zip.file('datapack.json', JSON.stringify({ modName: 'p02-sample', name: 'Sample', version: '1' }));
  zip.file('identity.json', '{"name":"Sample","version":"1"}');
  zip.file('world/spot.json', fragment);
  zip.file('media/sample.ogg', media);
  zip.file('same-a.txt', 'A');
  zip.file('same-b.txt', 'B');
  const blob = await zip.generateAsync({ type: 'blob' });
  const prepared = await prepare(blob);
  async function runImportDialog(confirm: boolean): Promise<string | undefined> {
    let imported: string | undefined;
    let modalError: unknown;
    let finish!: (result: { close: () => void; action: (name: string) => void }) => void;
    const opened = new Promise<{ close: () => void; action: (name: string) => void }>(resolve => { finish = resolve; });
    const dialog = document.createElement('div');
    const close = () => dialog.remove();
    const importer = new Importer({
      game: runtime,
      modal: { open: (options: { onAction: (name: string) => void }) => {
        document.body.append(dialog);
        finish({ close, action: options.onAction });
        return dialog;
      }, close },
      toast: {
        show: (message: string, level: string) => { if (level === 'error') modalError = message; },
        showProgress: () => ({ update() {}, finish(message: string, level: string) {
          if (level === 'error') { modalError = message; finish({ close, action() {} }); }
        } }),
      },
      render() {},
    } as unknown as ImportExportHost);
    const click = HTMLInputElement.prototype.click;
    HTMLInputElement.prototype.click = function (this: HTMLInputElement) {
      const input = new DataTransfer();
      input.items.add(new File([blob], 'sample.zip'));
      this.files = input.files;
      this.dispatchEvent(new Event('change'));
    };
    try { importer.importDatapack({ onImported: id => { imported = id; } }); }
    finally { HTMLInputElement.prototype.click = click; }
    const { close: cancel, action } = await opened;
    if (modalError) throw new Error(String(modalError));
    if (confirm) await action('confirm-import');
    else cancel();
    if (modalError) throw new Error(String(modalError));
    return imported;
  }
  check(!await runImportDialog(false) && await store.load() === null, 'cancelling the ZIP modal wrote a record');
  const duplicate = new Uint8Array(await blob.arrayBuffer());
  const oldName = new TextEncoder().encode('same-b.txt');
  for (let offset = 0; offset < duplicate.length - oldName.length; offset++) {
    if (oldName.every((byte, i) => duplicate[offset + i] === byte)) duplicate[offset + 5] = 'a'.charCodeAt(0);
  }
  await rejects(prepare(new Blob([duplicate])), /重复或冲突/);
  const unsafe = new Zip();
  unsafe.file('../world.json', '{}', { createFolders: false });
  await rejects(prepare(await unsafe.generateAsync({ type: 'blob' })), /路径/);
  const put = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (this: IDBObjectStore, value: unknown, key?: IDBValidKey) {
    if (this.name === 'pack-snapshots' && key === 'current') throw new DOMException('Injected directory quota failure', 'QuotaExceededError');
    return put.call(this, value, key);
  };
  try {
    await rejects(runtime.registerZipSource(prepared), /QuotaExceededError/);
  } finally { IDBObjectStore.prototype.put = put; }
  check(!await store.load() && !await store.readAuthorPack('p02-sample@1') && !library.getPack('p02-sample@1'), 'failed import left a half pack');
  const importerPeer = await open();
  const sourceId = await runImportDialog(true);
  check(sourceId === 'p02-sample@1' && (await store.load())?.directoryRevision === 1, 'fixed ZIP did not publish directory r1');
  await rejects(importerPeer.runtime.registerZipSource(prepared), /目录已在另一窗口更新/);
  await importerPeer.store.close();
  check(await runtime.registerZipSource(prepared) === sourceId && (await store.load())?.directoryRevision === 1, 'exact repeat changed directory');
  zip.file('media/sample.ogg', new Uint8Array([255]));
  await rejects(runtime.registerZipSource(await prepare(await zip.generateAsync({ type: 'blob' }))), /来源字节不同/);
  const fork = await runtime.createAuthorEditingPack(sourceId, '1-dev');
  check(fork.ok && fork.packRecordId && fork.packRecordId.startsWith('editing:'), fork.message);
  const forkId = fork.packRecordId;
  const forkPreview = await runtime.previewAuthorFilePack(forkId);
  check(forkPreview.root?.head === 0 && forkPreview.source.originalRecordId === sourceId, 'fork r0 missing its source');
  check(await forkPreview.files.find(file => file.path === 'world/spot.json')?.bytes.text() === fragment, 'unchanged shard was rewritten');
  check(JSON.parse(await forkPreview.files.find(file => file.path === 'identity.json')!.bytes.text()).version === '1-dev', 'fork identity not aligned');
  const review = await runtime.createAuthorEditingPack(sourceId, '1-review');
  check(review.ok && review.packRecordId && review.packRecordId !== forkId
    && (await store.readAuthorPack(review.packRecordId))?.head === 0, 'same ModId editing variants share a root');
  const worldCopy = await runtime.openAuthoringWorkingView(review.packRecordId);
  const spotFile = definitions(worldCopy, ['spots']).find(file => file.rows.some(row => row.id === spotId))!;
  const modified = change(runtime.workingCopies, worldCopy.recordId, worldCopy.revision,
    [{ kind: 'field', table: 'spots', path: spotFile.path, id: spotId, field: 'name', raw: 'After', asText: true }]);
  check(textOf(modified, modified.baseline.find(file => file.path === spotFile.path)!).includes('After'), 'JSON view did not see Spot command');
  await new Promise<void>((resolve, reject) => {
    const stop = runtime.workingCopies.subscribePersistence(worldCopy.recordId, (saved, error) => {
      if (saved !== modified) return;
      stop();
      if (error) reject(error);
      else resolve();
    });
  });
  check((await store.readAuthorPack(worldCopy.recordId))?.head === 1 && (await store.readAuthorPack(forkId))?.head === 0,
    'Spot autosave did not isolate its root');
  const incomplete = change(runtime.workingCopies, modified.recordId, modified.revision,
    [{ kind: 'field', table: 'spots', path: spotFile.path, id: spotId, field: 'maxLevel', raw: '-' }]);
  await runtime.workingCopies.flush(incomplete);
  check((await store.readAuthorPack(worldCopy.recordId))?.head === 1
    && (await store.readAuthorPack(worldCopy.recordId))?.auxiliaryVersion === 1
    && (await store.readAuthorRecovery(worldCopy.recordId))[0]?.rawInput === '-',
  'invalid field input did not persist separately');
  const editable = await runtime.exportAuthorArchive(worldCopy.recordId, 'editing');
  const decoded = await readArchive(new Blob([new Uint8Array(editable.bytes)]));
  check(decoded.kind === 'editable', 'editable archive was routed as a runtime ZIP');
  const transit = await runtime.registerEditableArchive(decoded.prepared, '1-roundtrip');
  check(transit !== worldCopy.recordId && (await store.readAuthorRecovery(transit))[0]?.rawInput === '-',
    'editable import failed to rebind pending data to a new record');
  const empty = await runtime.createEmptyAuthorEditingPack({ modId: 'empty-p02', versionId: '1' });
  check(empty.ok && empty.packRecordId && (await store.readAuthorPack(empty.packRecordId))?.head === 0, 'empty editor has no r0');
  const existing = runtime.createEmptyEditingPack({ modId: 'p02-legacy', versionId: '1' });
  check(existing.ok && existing.packRecordId, existing.message);
  const legacyId = existing.packRecordId;
  await library.persist();
  const before = (await store.load())!.directoryRevision;
  const preview = await runtime.previewAuthorFilePack(legacyId);
  check(!preview.root && preview.source.kind === 'generated-from-record' && !await store.readAuthorPack(legacyId)
    && (await store.load())?.directoryRevision === before, 'opening and closing preview initialized storage');
  const sibling = await open();
  const stale = await sibling.runtime.previewAuthorFilePack(legacyId);
  const target = preview.files.find(file => file.path === 'content.json')!;
  const commit = { expected: { head: 0, auxiliaryVersion: 0 }, files: [{
    path: target.path, expectedFileRevision: target.fileRevision, file: { ...target, bytes: new Blob(['{first edit']) },
  }] };
  const add = IDBObjectStore.prototype.add;
  IDBObjectStore.prototype.add = function (this: IDBObjectStore, value: unknown, key?: IDBValidKey) {
    if (this.name === 'author-file' && Array.isArray(key) && key[2] === 1) throw new DOMException('Injected write failure', 'QuotaExceededError');
    return add.call(this, value, key);
  };
  try {
    await rejects(runtime.saveAuthorFilePack(preview, commit), /QuotaExceededError/);
  } finally { IDBObjectStore.prototype.add = add; }
  check(!await store.readAuthorPack(legacyId) && !await store.readAuthorRevision(legacyId, 0)
    && (await store.load())?.directoryRevision === before, 'failed first save left a partial baseline');
  check((await runtime.saveAuthorFilePack(preview, commit)).head === 1, 'first save did not publish r0 and r1');
  await rejects(sibling.runtime.saveAuthorFilePack(stale, commit), /目录已|作者文件已/);
  await store.close();
  await sibling.store.close();
  const restarted = await open();
  const reopenedSpot = await restarted.runtime.openAuthoringWorkingView(review.packRecordId);
  check(definitions(reopenedSpot, ['spots']).some(file => file.rows.some(row => row.id === spotId && row.value.name === 'After')),
    'fresh world session did not read the saved Spot');
  check(reopenedSpot.fieldInputs?.[0]?.raw === '-', 'fresh world session lost pending input');
  const corrected = change(restarted.runtime.workingCopies, reopenedSpot.recordId, reopenedSpot.revision,
    [{ kind: 'field', table: 'spots', path: spotFile.path, id: spotId, field: 'maxLevel', raw: '2' }]);
  await restarted.runtime.workingCopies.flush(corrected);
  check(!(await restarted.store.readAuthorRecovery(reopenedSpot.recordId)).length
    && (await restarted.store.readAuthorPack(reopenedSpot.recordId))?.head === 2, 'correction did not clear recovery atomically');
  const modal = new Modal();
  const controls = { modal, render() {}, toast: { show(message: string) { throw new Error(message); } } };
  openFiles(controls as unknown as Parameters<typeof openFiles>[0], restarted.runtime, review.packRecordId);
  await new Promise(resolve => setTimeout(resolve, 0));
  const select = document.querySelector<HTMLSelectElement>('[data-working-file]')!;
  select.value = spotFile.path;
  select.dispatchEvent(new Event('change'));
  const textarea = document.querySelector<HTMLTextAreaElement>('[data-working-text]')!;
  check(textarea.value.includes('After'), 'the real JSON modal read a different document');
  textarea.value = '{bad spot JSON';
  textarea.dispatchEvent(new Event('input'));
  modal.close();
  await restarted.runtime.workingCopies.flush(restarted.runtime.workingCopies.get(review.packRecordId)!);
  check(await (await restarted.store.readAuthorFile(review.packRecordId, spotFile.path, 3))?.bytes.text() === '{bad spot JSON',
    'closing the JSON modal did not preserve malformed text');
  modal.dispose();
  const batch = restarted.runtime.workingCopies.get(review.packRecordId)!;
  const identity = batch.baseline.find(file => file.path === 'identity.json')!;
  const committed = restarted.runtime.workingCopies.write(batch.recordId, batch.revision, [
    { path: spotFile.path, text: fragment },
    { path: identity.path, text: textOf(batch, identity) + '\n' },
  ]);
  await restarted.runtime.workingCopies.flush(committed);
  const r4 = await restarted.store.readAuthorRevision(batch.recordId, 4);
  check(r4?.changedPaths.length === 2, 'batch did not commit both files in one head');
  await restarted.runtime.workingCopies.flush(restarted.runtime.workingCopies.undo(batch.recordId)!.copy);
  await restarted.runtime.workingCopies.flush(restarted.runtime.workingCopies.redo(batch.recordId)!.copy);
  check((await restarted.store.readAuthorRevision(batch.recordId, 5))?.changedPaths.length === 2
    && (await restarted.store.readAuthorRevision(batch.recordId, 6))?.changedPaths.length === 2, 'undo/redo split the file batch');
  await restarted.runtime.restoreAuthorEditorFile(batch.recordId, spotFile.path, 3);
  check((await restarted.store.readAuthorRevision(batch.recordId, 7))?.changedPaths.join() === spotFile.path,
    'historical file restore wrote other paths');
  const damagedArchive = await restarted.runtime.exportAuthorArchive(batch.recordId, 'editing');
  const damaged = await readArchive(new Blob([new Uint8Array(damagedArchive.bytes)]));
  check(damaged.kind === 'editable', 'damaged editing package lost its archive identity');
  const damagedId = await restarted.runtime.registerEditableArchive(damaged.prepared, '1-damaged');
  check(await (await restarted.store.readAuthorFile(damagedId, spotFile.path, 1))?.bytes.text() === '{bad spot JSON'
    && await (await restarted.store.readAuthorFile(damagedId, spotFile.path, 0))?.bytes.text() === fragment,
  'damaged archive did not retain its current content and baseline');
  await rejects(restarted.runtime.exportAuthorArchive(damagedId, 'runtime'), /world\/spot.json/);
  const duplicated = await restarted.runtime.createAuthorEditingPack(batch.recordId, '1-copy');
  check(duplicated.ok && duplicated.packRecordId && duplicated.packRecordId !== batch.recordId, duplicated.message);
  const duplicatedId = duplicated.packRecordId;
  check((await restarted.store.readAuthorPack(duplicatedId))?.source.sourceRevision === 7
    && await (await restarted.store.readAuthorFile(duplicatedId, spotFile.path, 0))?.bytes.text() === '{bad spot JSON',
  'copy did not use the fixed author file revision');
  const duplicateView = await restarted.runtime.openAuthoringWorkingView(duplicatedId);
  await restarted.runtime.workingCopies.flush(restarted.runtime.workingCopies.edit(duplicatedId, spotFile.path, fragment));
  await restarted.runtime.removePackFromDirectory(duplicatedId);
  await rejects(restarted.runtime.workingCopies.flush(duplicateView), /会话已关闭/);
  check(!await restarted.store.readAuthorPack(duplicatedId) && (await restarted.store.readAuthorPack(batch.recordId))?.head === 7,
    'copy/delete changed its source');
  check((await restarted.store.loadWorkingCopies()).some(copy => copy.recordId === 'legacy-work')
    && localStorage.getItem('acprogram_story_editor_drafts') === 'p02-story-sentinel'
    && localStorage.getItem('acprogram_runtime_editor_draft') === 'p02-runtime-sentinel', 'P02 modified old working files or draft envelopes');
  const loaded = await restarted.runtime.previewAuthorFilePack(legacyId);
  check(loaded.root?.head === 1 && loaded.source.kind === 'generated-from-record'
    && await loaded.files.find(file => file.path === target.path)?.bytes.text() === '{first edit', 'generated pack did not reopen at r1');
  check((await restarted.store.readAuthorRevision(legacyId, 0))?.files.some(file => file.path === target.path && file.fileRevision === 0),
    'generated baseline r0 missing after restart');
  const asset = await restarted.store.readAuthorFile(forkId, 'media/sample.ogg', 0);
  check(asset && String(new Uint8Array(await asset.bytes.arrayBuffer())) === String(media), 'fork binary changed on restart');
  const archive = await restarted.store.readAuthorArchive(sourceId);
  check(archive && String(new Uint8Array(await archive.arrayBuffer())) === String(new Uint8Array(await blob.arrayBuffer())), 'original ZIP bytes changed');
  await restarted.runtime.removePackFromDirectory(sourceId);
  check(!await restarted.store.readAuthorArchive(sourceId) && (await restarted.store.readAuthorPack(forkId))?.head === 0,
    'removing the imported source damaged the editor fork');
  const disabled = restarted.runtime.workingCopies.get(review.packRecordId)!;
  const flush = restarted.runtime.workingCopies.flush.bind(restarted.runtime.workingCopies);
  restarted.runtime.workingCopies.flush = copy => copy.recordId === disabled.recordId
    ? Promise.reject(new Error('disabled file must not be flushed')) : flush(copy);
  const enabledId = empty.packRecordId;
  const companion = new Zip();
  companion.file('datapack.json', JSON.stringify({ modName: 'p11-companion', name: 'Companion', version: '1', dependencies: ['empty-p02'] }));
  companion.file('identity.json', JSON.stringify({ name: 'Companion', version: '1' }));
  const companionId = await restarted.runtime.registerZipSource(await prepare(await companion.generateAsync({ type: 'blob' })));
  const unrelated = await restarted.runtime.createEmptyAuthorEditingPack({ modId: 'unrelated', versionId: '1' });
  check(unrelated.ok && unrelated.packRecordId, unrelated.message);
  const order = restarted.library.configuration().order;
  check(!(await restarted.runtime.applyWorkspaceConfiguration({ enabledIds: [forkId, review.packRecordId], order }, true)).ok,
    'two versions of the same ModId were enabled together');
  check(!(await restarted.runtime.applyWorkspaceConfiguration({ enabledIds: [companionId], order }, true)).ok,
    'a package with an omitted dependency was enabled');
  const configuration = { enabledIds: [enabledId, companionId, unrelated.packRecordId], order };
  const pin = restarted.library.pinAuthorFiles.bind(restarted.library);
  restarted.library.pinAuthorFiles = async ids => {
    const snapshots = await pin(ids);
    const preview = snapshots.get(enabledId)!;
    check(preview.files.map(file => file.path).join() === 'datapack.json', 'new package must begin with only its manifest');
    const path = 'config/extras.json';
    const bytes = new Blob(['{"extras":{}}']);
    await restarted.runtime.saveAuthorFilePack(preview, { expected: preview.root!,
      files: [{ path, expectedFileRevision: null, file: { path, kind: 'json', bytes } }] });
    return snapshots;
  };
  const applied = await restarted.runtime.applyWorkspaceConfiguration(configuration, true);
  check(applied.ok && restarted.runtime.getAppliedWorkingRevision(enabledId) === 0
    && (await restarted.store.readAuthorPack(enabledId))?.head === 1, applied.message);
  restarted.library.pinAuthorFiles = pin;
  const beforeFailure = restarted.runtime.getRunningPackRevision();
  IDBObjectStore.prototype.put = function (this: IDBObjectStore, value: unknown, key?: IDBValidKey) {
    if (this.name === 'pack-snapshots' && key === 'current') throw new DOMException('Injected applied-record write failure', 'QuotaExceededError');
    return put.call(this, value, key);
  };
  try {
    const failed = await restarted.runtime.applyWorkspaceConfiguration(configuration, true);
    check(!failed.ok && failed.phase === 'record-applied-version', `Expected publication failure, got ${failed.message}`);
  } finally { IDBObjectStore.prototype.put = put; }
  check(restarted.runtime.getRunningPackRevision() === beforeFailure
    && restarted.runtime.getAppliedWorkingRevision(enabledId) === 0
    && (await restarted.store.readAuthorPack(enabledId))?.head === 1, 'publication failure did not restore the running revision or retain author edits');
  const appliedRestart = await open();
  check(appliedRestart.runtime.restoreAppliedWorkspace() && appliedRestart.runtime.getAppliedWorkingRevision(enabledId) === 0,
    'the independently reopened game lost the fixed revision');
  check(appliedRestart.runtime.getRunningPackId('p11-companion') === companionId, 'the applied dependency combination did not reopen');
  check((await appliedRestart.store.readAuthorRecovery(transit))[0]?.rawInput === '-',
    'independent reopen lost imported recovery');
  const unrelatedPreview = await appliedRestart.runtime.previewAuthorFilePack(unrelated.packRecordId);
  const invalidPath = 'config/extras.json';
  await appliedRestart.runtime.saveAuthorFilePack(unrelatedPreview, { expected: unrelatedPreview.root!, files: [
    { path: invalidPath, expectedFileRevision: null, file: { path: invalidPath, kind: 'json', bytes: new Blob(['{unreadable']) } },
  ] });
  check(!(await appliedRestart.runtime.applyWorkspaceConfiguration(configuration, true)).ok, 'invalid enabled content was applied');
  const runtimeZip = await appliedRestart.runtime.exportAuthorArchive(enabledId, 'runtime');
  const published = await readArchive(new Blob([new Uint8Array(runtimeZip.bytes)]));
  check(published.kind === 'runtime' && published.prepared.files.map(file => file.path).sort().join() === 'config/extras.json,datapack.json',
    'runtime ZIP failed to preserve the default file layout');
  await appliedRestart.store.close();
  await restarted.store.close();
  const modern = new Store('p02-import', undefined, undefined, undefined, true);
  const modernLibrary = new Library({ bundled: [], enabledBundleIds: [], retiredBundleIds: [] });
  const modernRuntime = new Runtime({ packageLibrary: modernLibrary });
  modernRuntime.retireLegacyAuthoring();
  await modernLibrary.restore(modern);
  await modernRuntime.workingCopies.restore(modern);
  localStorage.setItem('unrelated-player-data', 'keep');
  discardDrafts(localStorage, error => { throw error; });
  check(localStorage.getItem('acprogram_story_editor_drafts') === null
    && localStorage.getItem('acprogram_runtime_editor_draft') === null
    && localStorage.getItem('unrelated-player-data') === 'keep', 'draft cleanup exceeded its namespace');
  const physical = await new Promise<unknown>((resolve, reject) => {
    const request = indexedDB.open('p02-import');
    request.onsuccess = () => {
      const db = request.result;
      const key = db.transaction('pack-snapshots').objectStore('pack-snapshots').get('work:unrelated-old');
      key.onsuccess = () => { db.close(); resolve(key.result); };
      key.onerror = () => { db.close(); reject(key.error); };
    };
    request.onerror = () => reject(request.error);
  });
  check(physical === undefined && modernRuntime.restoreAppliedWorkspace() && modernRuntime.getAppliedWorkingRevision(enabledId) === 0,
    'v3 did not clear just the old work namespace');
  await rejects(modernRuntime.openPackWorkingCopy(forkId), /包库打开作者文件/);
  check(!modernRuntime.openEditingPack(legacyId).ok, 'runtime object editor still accepts a file-owned record');
  let acceptedLegacyPatch = false;
  try {
    modernLibrary.savePack({ ...modernLibrary.getPack(legacyId)!, contentDigest: 'legacy-patch' });
    acceptedLegacyPatch = true;
  } catch { /* The directory port must reject direct authoring writes. */ }
  check(!acceptedLegacyPatch, 'legacy object save bypassed author files');
  await rejects(modern.saveWorkingCopy({ originalId: 'old', recordId: forkId, source: 'generated',
    baseline: [], changes: {}, revision: 0 }, null), /已退出/);
  await rejects(new Store('p02-import').load(), /VersionError|version/i);
  check((await modern.readAuthorPack(forkId))?.head === 0, 'v3 changed already-owned files');
  await modern.close();
  return `${sourceId} r0 | 1-dev ${forkId} r0 | 1-review ${review.packRecordId} r0→r7 | empty ${empty.packRecordId} applied r0, saved r1 | ${companionId} | ${legacyId} r0→r1 | directory ${before}→${before + 1}`;
}

async function exerciseCapacity(Store: typeof IndexedDbPackSnapshotStore, Library: typeof PackageLibrary,
  Runtime: typeof AronaClickerRuntime, readProject: typeof readWorkingProject,
  createFile: typeof createWorkingDefinitionFile, removeFile: typeof removeWorkingDefinitionFile,
  change: typeof changeWorkingDefinitions, openFiles: typeof openPackWorkingFiles, Modal: typeof ModalManager) {
  function check(value: unknown, message: string): asserts value {
    if (!value) throw new Error(message);
  }
  const store = new Store('p11-capacity');
  async function runtimeFor(connection: IndexedDbPackSnapshotStore) {
    const library = new Library({ bundled: [], enabledBundleIds: [], retiredBundleIds: [] });
    await library.restore(connection);
    return new Runtime({ packageLibrary: library });
  }
  const runtime = await runtimeFor(store);
  const seed = await runtime.createEmptyAuthorEditingPack({ modId: 'file-dialog', versionId: '1' });
  check(seed.ok && seed.packRecordId, seed.message);
  const modal = new Modal();
  const controls = { modal, render() {}, toast: { show(message: string) { throw new Error(message); } } };
  await runtime.openAuthoringWorkingView(seed.packRecordId);
  openFiles(controls as unknown as Parameters<typeof openFiles>[0], runtime, seed.packRecordId);
  await new Promise(resolve => setTimeout(resolve, 0));
  document.querySelector<HTMLInputElement>('[data-author-init-id]')!.value = 'start';
  document.querySelector<HTMLInputElement>('[data-author-init-name]')!.value = 'Start';
  document.querySelector<HTMLButtonElement>('[data-modal-action="create-init"]')!.click();
  await runtime.workingCopies.flush(runtime.workingCopies.get(seed.packRecordId)!);
  check((await store.readAuthorRevision(seed.packRecordId, 1))?.changedPaths.join() === 'world/inits/start.json'
    && document.querySelector<HTMLSelectElement>('[data-working-file]')?.value === 'world/inits/start.json',
  'new Init was not saved and selected by the normal file dialog');
  modal.close();
  modal.dispose();
  const example = await runtime.createEmptyAuthorEditingPack({ modId: 'new-files', versionId: '1' });
  check(example.ok && example.packRecordId, example.message);
  const empty = await runtime.openAuthoringWorkingView(example.packRecordId);
  const storyId = 'new-files:story:arrival';
  const entryId = 'new-files:activestory:arrival';
  const entry = { id: entryId, storyId, availableInits: [], activation: { kind: 'active' } };
  const story = change(runtime.workingCopies, empty.recordId, empty.revision, [
    { kind: 'add', path: '', table: 'stories', id: storyId, value: { id: storyId, name: 'Arrival', nodes: [] } },
    { kind: 'add', path: '', table: 'activeStories', id: entryId, value: entry },
    { kind: 'add', path: '', table: 'storyDirectories', id: 'new-files:storydirectory:harbor', value: { id: 'new-files:storydirectory:harbor', name: 'Harbor' } },
    { kind: 'add', path: '', table: 'passivePools', id: 'new-files:passivepool:daily', value: { id: 'new-files:passivepool:daily', name: 'Daily', children: [] } },
  ]);
  await runtime.workingCopies.flush(story);
  check([...(await store.readAuthorRevision(story.recordId, 1))?.changedPaths ?? []].sort().join()
    === 'story/directories/harbor.json,story/entries/arrival.json,story/pools/daily.json,story/stories/arrival.json',
  'story domain batch did not make independent files');
  const converted = change(runtime.workingCopies, story.recordId, story.revision, [
    { kind: 'remove', path: 'story/entries/arrival.json', table: 'activeStories', id: entryId },
    { kind: 'add', path: '', table: 'passiveStories', id: entryId, value: { ...entry, activation: { kind: 'random', weight: 1, repeatable: false } } },
  ]);
  await runtime.workingCopies.flush(converted);
  check((await store.readAuthorRevision(story.recordId, 2))?.changedPaths.join() === 'story/entries/arrival.json',
    'entry activation change did not preserve its file identity');
  const renamedStoryId = 'new-files:story:arrival-updated';
  const renamed = change(runtime.workingCopies, story.recordId, converted.revision, [
    { kind: 'remove', path: 'story/stories/arrival.json', table: 'stories', id: storyId },
    { kind: 'add', path: '', table: 'stories', id: renamedStoryId, value: { id: renamedStoryId, name: 'Arrival', nodes: [] } },
  ]);
  await runtime.workingCopies.flush(renamed);
  const untouched = (await store.readAuthorRevision(story.recordId, 3))?.files.find(file => file.path === 'story/entries/arrival.json');
  check(untouched?.fileRevision === 2, 'changing the story identity rewrote the referencing Entry');
  const id = 'new-files:spot:beacon';
  const path = 'world/spots/beacon.json';
  const first = createFile(runtime.workingCopies, renamed, 'spots', { id, name: 'Beacon' });
  await runtime.workingCopies.flush(first);
  const copied = await runtime.createAuthorEditingPack(example.packRecordId, '2');
  check(copied.ok && copied.packRecordId, copied.message);
  const baseline = await runtime.openAuthoringWorkingView(copied.packRecordId);
  const second = createFile(runtime.workingCopies, baseline, 'spots', { id: 'new-files:spot:dock', name: 'Dock' });
  await runtime.workingCopies.flush(second);
  const changed = runtime.workingCopies.write(second.recordId, second.revision, [{ path, text: '{"spots":[{"id":"new-files:spot:beacon","name":"Moved"}]}' }]);
  await runtime.workingCopies.flush(changed);
  await runtime.workingCopies.restoreBaselineFile(changed, path);
  const restored = await store.readAuthorFile(second.recordId, path, 3);
  check(restored && (await restored.bytes.text()).includes('Beacon')
    && (await store.readAuthorRevision(second.recordId, 3))?.changedPaths.join() === path, 'restore changed more than the entity file');
  const deleted = removeFile(runtime.workingCopies, runtime.workingCopies.get(second.recordId)!, path);
  await runtime.workingCopies.flush(deleted);
  check((await store.readAuthorRevision(second.recordId, 4))?.files.every(file => file.path !== path), 'entity deletion did not remove its file');
  const undo = runtime.workingCopies.undo(second.recordId)!;
  await runtime.workingCopies.flush(undo.copy);
  check((await store.readAuthorRevision(second.recordId, 5))?.files.some(file => file.path === path && file.fileRevision === 5), 'undo did not restore the file');
  const peerStore = new Store('p11-capacity');
  try {
    const peer = await runtimeFor(peerStore);
    await peer.openAuthoringWorkingView(second.recordId);
    const edit = (owner: AronaClickerRuntime, name: string, description?: string) => owner.workingCopies.edit(second.recordId, path,
      JSON.stringify({ spots: [{ id, name, ...(description === undefined ? {} : { description }) }] }));
    const remote = edit(runtime, 'Beacon', 'Published description');
    const local = edit(peer, 'Local name');
    await runtime.workingCopies.flush(remote);
    const stale = await Promise.allSettled([peer.workingCopies.flush(local)]);
    check(stale[0].status === 'rejected', 'same-record revision check let a stale writer through');
    const merged = await peer.workingCopies.reconcileAuthorView(second.recordId);
    const mergedFile = await store.readAuthorFile(second.recordId, path, 7);
    check(!merged.conflicts.length && mergedFile && (await mergedFile.bytes.text()).includes('Published description')
      && (await mergedFile.bytes.text()).includes('Local name'), 'independent fields did not rebase');
    await runtime.workingCopies.reconcileAuthorView(second.recordId);
    const savedName = edit(runtime, 'Published name', 'Published description');
    const unsavedName = edit(peer, 'Keep this input', 'Published description');
    await runtime.workingCopies.flush(savedName);
    const failed = await Promise.allSettled([peer.workingCopies.flush(unsavedName)]);
    check(failed[0].status === 'rejected', 'same-field write was not rejected');
    const compared = await peer.workingCopies.reconcileAuthorView(second.recordId);
    check(compared.conflicts[0]?.path === path && compared.conflicts[0].local?.includes('Keep this input')
      && compared.conflicts[0].saved?.includes('Published name'), 'rebase did not expose both values');
    await peer.workingCopies.reconcileAuthorView(second.recordId, { ...compared, keepLocal: true });
    const reconciled = await store.readAuthorFile(second.recordId, path, 9);
    check(reconciled && (await reconciled.bytes.text()).includes('Keep this input'), 'explicit conflict choice did not save');
  } finally { await peerStore.close(); }
  const created = await runtime.createEmptyAuthorEditingPack({ modId: 'capacity', versionId: '1' });
  check(created.ok && created.packRecordId, created.message);
  const recordId = created.packRecordId;
  const initial = await runtime.previewAuthorFilePack(recordId);
  const make = (table: string, type: string, count: number) => Array.from({ length: count }, (_, i) => ({
    path: `${table === 'stories' ? 'story' : 'world'}/${table}/${i}.json`, kind: 'json' as const,
    bytes: new Blob([JSON.stringify({ [table]: [{ id: `capacity:${type}:${i}`, name: `${type} ${i}` }] })]),
  }));
  const assetPath = 'assets/size.ogg';
  await runtime.saveAuthorFilePack(initial, { expected: initial.root!, files: [
    ...make('stories', 'story', 3000), ...make('areas', 'area', 100),
    { path: assetPath, kind: 'asset' as const, bytes: new Blob([new Uint8Array(4 * 1024 * 1024)]) },
  ].map(file => ({ path: file.path, expectedFileRevision: null, file })) });
  await store.close();
  const reopened = new Store('p11-capacity');
  try {
    const reader = await runtimeFor(reopened);
    const reopenedEntity = await reader.openAuthoringWorkingView(second.recordId);
    check(reopenedEntity.baseline.some(file => file.path === path) && reopenedEntity.baseline.some(file => file.path === 'world/spots/dock.json'),
      'reopen did not retain both independent entity files');
    const start = performance.now();
    const view = await reader.openAuthoringWorkingView(recordId);
    const project = await readProject(view);
    const cold = performance.now() - start;
    check(project.definitions.length >= 3100, `only indexed ${project.definitions.length} declarations`);
    check(!project.files.find(file => file.path === assetPath)?.bytes, 'author index read the contents of an unrelated asset');
    const hotStart = performance.now();
    check(await readProject(await reader.openAuthoringWorkingView(recordId)) === project, 'same revision rebuilt its project index');
    const hot = performance.now() - hotStart;
    const target = make('stories', 'story', 1)[0];
    const saveStart = performance.now();
    const edited = reader.workingCopies.write(recordId, view.revision, [{ path: target.path, text: await target.bytes.text() + '\n' }]);
    await reader.workingCopies.flush(edited);
    const save = performance.now() - saveStart;
    const updated = await readProject(edited);
    const unrelatedValue = (source: typeof project) => source.definitions.find(row => row.source.path === 'story/stories/1.json')!.value;
    check(unrelatedValue(project) === unrelatedValue(updated), 'unchanged entity file was decoded again on another file save');
    const revision = await reopened.readAuthorRevision(recordId, 2);
    check(revision?.changedPaths.join() === target.path && revision.files.find(file => file.path === assetPath)?.fileRevision === 1,
      'single-file save duplicated an asset or changed unrelated files');
    return `capacity ${recordId} r1→r2, 3000 Story + 100 Area + 4 MiB asset: cold ${Math.round(cold)} ms, cached ${hot.toFixed(1)} ms, single-file save ${Math.round(save)} ms`;
  } finally { await reopened.close(); }
}

const chrome = process.env.ARONA_TEST_CHROME;
it.skipIf(!chrome)('commits and reopens imported and generated author file revisions in Chromium IndexedDB', async () => {
  const bundle = await build({
    stdin: { contents: `
      import { IndexedDbPackSnapshotStore } from './src/data-services/datapack/pack-storage';
      import { PackageLibrary } from './src/data-services/datapack/package-library';
      import { preparePackImport } from './src/data-services/datapack/pack-authoring-source';
      import { AronaClickerRuntime } from './src/arona-clicker/runtime/runtime';
      import { ImportExportService } from './src/ui/utilities/import-export';
      import { changeWorkingDefinitions, createWorkingDefinitionFile, removeWorkingDefinitionFile, workingDefinitionFiles } from './src/data-services/datapack/working-definitions';
      import { readWorkingProject, workingFileText } from './src/data-services/datapack/working-copy';
      import { openPackWorkingFiles } from './src/ui/workspace/pack-working-files';
      import { ModalManager } from './src/ui/interaction/modal';
      import { prepareLibraryImport } from './src/data-services/datapack/pack-editable-archive';
      import { discardLegacyAuthoringDrafts } from './src/ui/utilities/legacy-authoring';
      import JSZip from 'jszip';
      try {
        await (${exerciseStorage.toString()})(IndexedDbPackSnapshotStore, PackageLibrary);
        const evidence = await (${exerciseImport.toString()})(IndexedDbPackSnapshotStore, PackageLibrary, AronaClickerRuntime, JSZip, preparePackImport, ImportExportService, changeWorkingDefinitions, workingDefinitionFiles, workingFileText, openPackWorkingFiles, ModalManager, prepareLibraryImport, discardLegacyAuthoringDrafts);
        const capacity = await (${exerciseCapacity.toString()})(IndexedDbPackSnapshotStore, PackageLibrary, AronaClickerRuntime, readWorkingProject, createWorkingDefinitionFile, removeWorkingDefinitionFile, changeWorkingDefinitions, openPackWorkingFiles, ModalManager);
        await fetch('/result', { method: 'POST', body: ['passed', evidence, capacity].join(String.fromCharCode(10)) });
      } catch (error) { await fetch('/result', { method: 'POST', body: String(error.stack || error) }); }
    `, resolveDir: process.cwd() },
    bundle: true, format: 'esm', write: false,
  });
  let finish!: (result: string) => void;
  const result = new Promise<string>(resolve => { finish = resolve; });
  const server = createServer(async (request, response) => {
    if (request.url === '/result') {
      let report = '';
      for await (const chunk of request) report += String(chunk);
      response.end();
      finish(report);
    } else if (request.url === '/test.js') {
      response.setHeader('Content-Type', 'text/javascript');
      response.end(bundle.outputFiles[0].text);
    } else {
      response.setHeader('Content-Type', 'text/html');
      response.end('<script type="module" src="/test.js"></script>');
    }
  });
  await mkdir('.test-artifacts', { recursive: true });
  const profile = await mkdtemp(path.resolve('.test-artifacts/author-indexeddb-'));
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not start');
  const browser = spawn(chrome!, ['--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    `--user-data-dir=${profile}`, `http://127.0.0.1:${address.port}/`], { windowsHide: true, stdio: 'ignore' });
  browser.once('error', error => finish(String(error)));
  browser.once('exit', code => finish(`Chromium exited with ${code}`));
  const timeout = setTimeout(() => finish('Chromium did not report the IndexedDB result'), 30_000);
  try {
    const report = await result;
    expect(report).toMatch(/^passed\n/);
    console.info(report);
  }
  finally {
    clearTimeout(timeout);
    browser.kill();
    server.closeAllConnections();
    server.close();
  }
}, 40_000);
