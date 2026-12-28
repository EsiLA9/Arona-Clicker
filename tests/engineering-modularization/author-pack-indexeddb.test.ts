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
import type { createRuntimeUiHost } from '../../src/arona-clicker/runtime/runtime-ui-host';
import type { createRuntimeUiReadModel } from '../../src/arona-clicker/runtime/runtime-ui-read-model';
import type { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import type { ImportExportService } from '../../src/ui/utilities/import-export';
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
  const recordEpoch = (await first.readAuthorPack('A'))!.recordEpoch;
  const write = (text: string) => ({
    expected: { head: 0, auxiliaryVersion: 0, recordEpoch }, files: [{ path: file(text).path, expectedFileRevision: 0, file: file(text) }],
  });
  check(await fileCount('A') === 3 && await fileCount('B') === 3, 'unexpected baseline Blob count');
  check((await first.commitAuthorFiles('A', write('{broken'))).head === 1, 'file head did not advance');
  check(await fileCount('A') === 4 && await fileCount('B') === 3, 'editing one file did not add exactly one Blob to A');
  await rejected(second.commitAuthorFiles('A', write('{}')), /另一窗口/);
  check((await second.load())?.directoryRevision === 3, 'file write touched directory');
  const field = { path: 'world/spot.json', table: 'spots', declarationId: 's', fieldPath: '/cost',
    rawInput: '-', baseRevision: 1, baseFileRevision: 1, updatedAt: 1 };
  const recovery = await first.commitAuthorFiles('A', { expected: { head: 1, auxiliaryVersion: 0, recordEpoch }, files: [],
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
  await reopened.save(remaining, 4, { kind: 'delete', recordId: 'A', expected: { head: 2, auxiliaryVersion: 1, recordEpoch } });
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
  const conflict = await directories[0].save(initial, published.directoryRevision).catch(error => error);
  check(Store.isDirectoryConflict(conflict), 'startup must recognize the wrapped directory conflict');
  directories[0].allowConcurrentDirectoryWrites();
  const forced = await directories[0].save(initial, published.directoryRevision);
  check(forced === published.directoryRevision + 2 && (await directories[1].load())?.directoryRevision === forced,
    'explicit concurrent writes must advance the live revision');
  await rejected(directories[1].save(initial, forced - 1), /包库目录已/);
  for (const directory of [...directories, second, reopened]) await directory.close();
}

async function exerciseImport(Store: typeof IndexedDbPackSnapshotStore, Library: typeof PackageLibrary,
  Runtime: typeof AronaClickerRuntime, Zip: typeof JSZip, prepare: typeof preparePackImport,
  Importer: typeof ImportExportService, change: typeof changeWorkingDefinitions, definitions: typeof workingDefinitionFiles,
  textOf: typeof workingFileText, openFiles: typeof openPackWorkingFiles, Modal: typeof ModalManager,
  readArchive: typeof prepareLibraryImport, discardDrafts: typeof discardLegacyAuthoringDrafts,
  uiHost: typeof createRuntimeUiHost, uiReadModel: typeof createRuntimeUiReadModel, gameCommands: typeof createGameCommands) {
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
  const fragment = JSON.stringify({ spots: [{ id:spotId,name:'Before',areaId:'p02-sample:area:one',description:'',purchaseOptions:[],tags:[] }] }) + '\n';
  const media = new Uint8Array([0, 241, 13, 255]);
  const zip = new Zip();
  zip.file('datapack.json', JSON.stringify({ formatVersion: 2, definitions: ['identity.json','world/spot.json'], order: { spots: [spotId] }, modName: 'p02-sample', name: 'Sample', version: '1' }));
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
      game: uiReadModel(runtime),
      files: uiHost(runtime).files,
      record: gameCommands(runtime).recordUiDiagnostic,
      modal: { open: options => {
        if (!options.onAction) throw new Error('Import dialog did not expose the expected actions.');
        document.body.append(dialog);
        finish({ close, action: options.onAction });
        return dialog;
      }, close },
      toast: {
        show: (message, level) => { if (level === 'error') modalError = message; },
        showProgress: () => ({ update() {}, finish(message: string, level: string) {
          if (level === 'error') { modalError = message; finish({ close, action() {} }); }
        } }),
      },
      render() {},
    });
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
  check(JSON.parse(await forkPreview.files.find(file => file.path === 'datapack.json')!.bytes.text()).version === '1-dev'
    && JSON.parse(await forkPreview.files.find(file => file.path === 'identity.json')!.bytes.text()).version === '1',
    'fork did not isolate identity changes to the current manifest');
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
  await rejects(runtime.exportAuthorArchive(legacyId, 'runtime'), /尚未建立作者文件记录.*保存实际修改/);
  await rejects(runtime.exportAuthorArchive(legacyId, 'editing'), /尚未建立作者文件记录.*保存实际修改/);
  await library.persist();
  const before = (await store.load())!.directoryRevision;
  const preview = await runtime.previewAuthorFilePack(legacyId);
  check(!preview.root && preview.source.kind === 'generated-from-record' && !await store.readAuthorPack(legacyId)
    && (await store.load())?.directoryRevision === before, 'opening and closing preview initialized storage');
  const sibling = await open();
  const stale = await sibling.runtime.previewAuthorFilePack(legacyId);
  check(preview.files.map(file => file.path).join() === 'datapack.json', 'empty preview invented a definition file');
  const target = { path:'items/new.json',kind:'json' as const };
  const commit = { expected: { head: 0, auxiliaryVersion: 0 }, files: [{
    path: target.path, expectedFileRevision: null, file: { ...target, bytes: new Blob(['{first edit']) },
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
  const controls = { modal, refresh() {}, toast(message: string) { throw new Error(message); }, preserveRuntimeDraft(){}, blocked:()=>false, prepareNavigation:()=>()=>true, editorOpen:()=>false, markdownProvider:()=>undefined, openResource:()=>false, openDeclaration:()=>false };
  openFiles(controls, restarted.runtime, review.packRecordId);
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
  check((await restarted.store.readAuthorRevision(legacyId, 0))?.files.map(file => file.path).join() === 'datapack.json',
    'generated baseline r0 missing after restart');
  const asset = await restarted.store.readAuthorFile(forkId, 'media/sample.ogg', 0);
  check(asset && String(new Uint8Array(await asset.bytes.arrayBuffer())) === String(media), 'fork binary changed on restart');
  const archive = await restarted.store.readAuthorArchive(sourceId);
  check(archive && String(new Uint8Array(await archive.arrayBuffer())) === String(new Uint8Array(await blob.arrayBuffer())), 'original ZIP bytes changed');
  await rejects(restarted.runtime.removePackFromDirectory(sourceId), /原件|保护/);
  check(await restarted.store.readAuthorArchive(sourceId) && (await restarted.store.readAuthorPack(forkId))?.head === 0,
    'protected imported source or editor fork was removed');
  const disabled = restarted.runtime.workingCopies.get(review.packRecordId)!;
  const flush = restarted.runtime.workingCopies.flush.bind(restarted.runtime.workingCopies);
  restarted.runtime.workingCopies.flush = copy => copy.recordId === disabled.recordId
    ? Promise.reject(new Error('disabled file must not be flushed')) : flush(copy);
  const enabledId = empty.packRecordId;
  const companion = new Zip();
  companion.file('datapack.json', JSON.stringify({ formatVersion: 2, definitions: ['identity.json'], modName: 'p11-companion', name: 'Companion', version: '1', dependencies: ['empty-p02'] }));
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
    const peer = await open();
    try {
      await peer.runtime.saveAuthorFilePack(preview, { expected: preview.root!,
        files: [{ path, expectedFileRevision: null, file: { path, kind: 'json', bytes } }] });
    } finally {
      peer.runtime.dispose();
      await peer.store.close();
    }
    return snapshots;
  };
  const applied = await restarted.runtime.applyWorkspaceConfiguration(configuration, true);
  const [concurrent] = await restarted.runtime.readPackWorkStates([enabledId]);
  check(applied.appliedRevisions?.[enabledId] === 0 && concurrent.savedRevision === 1
    && concurrent.lastSuccessfulRevision === 0 && concurrent.running?.modName === 'empty-p02',
  'a post-pin commit hid the saved/running divergence');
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
  const originalSave = appliedRestart.store.save.bind(appliedRestart.store);
  const beforeDisable = appliedRestart.runtime.getRunningPackRevision();
  let finishWrite!: () => void;
  let beginWrite!: () => void;
  const writeStarted = new Promise<void>(resolve => { beginWrite = resolve; });
  appliedRestart.store.save = async (...args) => {
    await new Promise<void>(resolve => { finishWrite = resolve; beginWrite(); });
    return originalSave(...args);
  };
  const disabling = appliedRestart.runtime.applyWorkspaceConfiguration({ enabledIds: [enabledId], order }, true);
  try {
    await Promise.race([writeStarted, disabling.then(result => { throw new Error(result.message); })]);
    check(appliedRestart.runtime.isPackInteractionBlocked()
      && appliedRestart.runtime.getRunningPackRevision() === beforeDisable
      && appliedRestart.runtime.getRunningPackId('p11-companion') === companionId
      && appliedRestart.runtime.getRunningPackSources().some(source => source.packRecordId === companionId),
    'candidate scope was visible before the directory write finished');
  } finally {
    appliedRestart.store.save = originalSave;
    finishWrite?.();
  }
  const disabledResult = await disabling;
  check(disabledResult.ok && !appliedRestart.runtime.isPackInteractionBlocked()
    && appliedRestart.runtime.getRunningPackRevision() > beforeDisable
    && appliedRestart.runtime.getRunningPackId('p11-companion') === undefined, disabledResult.message);
  const stoppedRestart = await open();
  check(stoppedRestart.runtime.restoreAppliedWorkspace() && stoppedRestart.runtime.getRunningPackId('p11-companion') === undefined
    && stoppedRestart.runtime.getRunningPackId('empty-p02') === enabledId, 'persisted deactivation did not reopen');
  const [stoppedState] = await stoppedRestart.runtime.readPackWorkStates([unrelated.packRecordId]);
  check(!stoppedState.running && stoppedState.savedRevision === 1 && stoppedState.lastSuccessfulRevision === 0,
    'a stopped author pack lost its last successful revision');
  await stoppedRestart.store.close();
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
  check(physical === undefined && modernRuntime.restoreAppliedWorkspace() && modernRuntime.getAppliedWorkingRevision(enabledId) === 1,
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
  return `${sourceId} r0 | 1-dev ${forkId} r0 | 1-review ${review.packRecordId} r0→r7 | empty ${empty.packRecordId} applied r0 then r1 | ${companionId} disabled after publication | ${legacyId} r0→r1 | directory ${before}→${before + 1}`;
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
  const controls = { modal, refresh() {}, toast(message: string) { throw new Error(message); }, preserveRuntimeDraft(){}, blocked:()=>false, prepareNavigation:()=>()=>true, editorOpen:()=>false, markdownProvider:()=>undefined, openResource:()=>false, openDeclaration:()=>false };
  await runtime.openAuthoringWorkingView(seed.packRecordId);
  openFiles(controls, runtime, seed.packRecordId);
  await new Promise(resolve => setTimeout(resolve, 0));
  const initIdField = document.querySelector<HTMLInputElement>('[data-author-init-id]')!;
  initIdField.closest('details')!.open = true;
  const initName = document.querySelector<HTMLInputElement>('[data-author-init-name]')!;
  const initDescription = document.querySelector<HTMLTextAreaElement>('[data-author-init-description]')!;
  const addInit = document.querySelector<HTMLButtonElement>('[data-modal-action="create-init"]')!;
  initIdField.value = 'start';
  initName.value = '南站';
  addInit.click();
  check(document.activeElement === initDescription && initDescription.matches('[aria-invalid="true"]')
    && initName.value === '南站' && /description/.test(document.querySelector('[data-author-init-error]')?.textContent ?? '')
    && (await store.readAuthorPack(seed.packRecordId))?.head === 0, 'missing Init description changed state or lost focus');
  initDescription.value = '从这里出发';
  addInit.click();
  await runtime.workingCopies.flush(runtime.workingCopies.get(seed.packRecordId)!);
  const verifiedInit = await store.readAuthorFile(seed.packRecordId,'world/inits/file-dialog%3Ainit%3Astart.json',1);
  check((await store.readAuthorRevision(seed.packRecordId, 1))?.changedPaths.slice().sort().join() === 'datapack.json,world/inits/file-dialog%3Ainit%3Astart.json'
    && document.querySelector<HTMLSelectElement>('[data-working-file]')?.value === 'world/inits/file-dialog%3Ainit%3Astart.json'
    && verifiedInit && JSON.parse(await verifiedInit.bytes.text()).inits[0]?.description === '从这里出发',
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
    === 'datapack.json,story/directories/new-files%3Astorydirectory%3Aharbor.json,story/entries/active/new-files%3Aactivestory%3Aarrival.json,story/pools/new-files%3Apassivepool%3Adaily.json,story/stories/new-files%3Astory%3Aarrival.json',
  'story domain batch did not make independent files');
  const converted = change(runtime.workingCopies, story.recordId, story.revision, [
    { kind: 'remove', path: 'story/entries/active/new-files%3Aactivestory%3Aarrival.json', table: 'activeStories', id: entryId },
    { kind: 'add', path: '', table: 'passiveStories', id: entryId, value: { ...entry, activation: { kind: 'random', weight: 1, repeatable: false } } },
  ]);
  await runtime.workingCopies.flush(converted);
  check((await store.readAuthorRevision(story.recordId, 2))?.changedPaths.slice().sort().join() === 'datapack.json,story/entries/active/new-files%3Aactivestory%3Aarrival.json,story/entries/passive/new-files%3Aactivestory%3Aarrival.json',
    'entry activation change did not move the declaration to the new table');
  const renamedStoryId = 'new-files:story:arrival-updated';
  const renamed = change(runtime.workingCopies, story.recordId, converted.revision, [
    { kind: 'remove', path: 'story/stories/new-files%3Astory%3Aarrival.json', table: 'stories', id: storyId },
    { kind: 'add', path: '', table: 'stories', id: renamedStoryId, value: { id: renamedStoryId, name: 'Arrival', nodes: [] } },
  ]);
  await runtime.workingCopies.flush(renamed);
  const untouched = (await store.readAuthorRevision(story.recordId, 3))?.files.find(file => file.path === 'story/entries/passive/new-files%3Aactivestory%3Aarrival.json');
  check(untouched?.fileRevision === 2, 'changing the story identity rewrote the referencing Entry');
  const id = 'new-files:spot:beacon';
  const path = 'world/spots/new-files%3Aspot%3Abeacon.json';
  const beacon = { id, name: 'Beacon', description:'灯塔设备', areaId:'new-files:area:harbor', purchaseOptions:[], tags:[] };
  const first = createFile(runtime.workingCopies, renamed, 'spots', beacon);
  await runtime.workingCopies.flush(first);
  const copied = await runtime.createAuthorEditingPack(example.packRecordId, '2');
  check(copied.ok && copied.packRecordId, copied.message);
  const baseline = await runtime.openAuthoringWorkingView(copied.packRecordId);
  const second = createFile(runtime.workingCopies, baseline, 'spots', { id: 'new-files:spot:dock', name: 'Dock', description:'码头设备', areaId:'new-files:area:harbor', purchaseOptions:[], tags:[] });
  await runtime.workingCopies.flush(second);
  const changed = runtime.workingCopies.write(second.recordId, second.revision, [{ path, text: JSON.stringify({spots:[{...beacon,name:'Moved'}]}) }]);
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
      JSON.stringify({ spots: [{ ...beacon, name, description:description ?? beacon.description }] }));
    const remote = edit(runtime, 'Beacon', 'Published description');
    const local = edit(peer, 'Local name');
    await runtime.workingCopies.flush(remote);
    const stale = await Promise.allSettled([peer.workingCopies.flush(local)]);
    check(stale[0].status === 'rejected', 'same-record revision check let a stale writer through');
    const rawConflict = await peer.workingCopies.reconcileAuthorView(second.recordId);
    check(rawConflict.conflicts[0]?.path === path, 'whole-file writing did not require explicit review');
    const kept = await peer.workingCopies.reconcileAuthorView(second.recordId, { ...rawConflict, keepLocal: true });
    const decided = await store.readAuthorFile(second.recordId, path, 7);
    check(!kept.conflicts.length && decided && !(await decided.bytes.text()).includes('Published description')
      && (await decided.bytes.text()).includes('Local name'), 'explicit choice merged other fields instead of keeping the whole local file');
    await runtime.workingCopies.reconcileAuthorView(second.recordId);
    const savedName = edit(runtime, 'Published name', 'Published description');
    const unsavedName = edit(peer, 'Keep this input', 'Published description');
    await runtime.workingCopies.flush(savedName);
    const failed = await Promise.allSettled([peer.workingCopies.flush(unsavedName)]);
    check(failed[0].status === 'rejected', 'same-field write was not rejected');
    const compared = await peer.workingCopies.reconcileAuthorView(second.recordId);
    check(compared.conflicts[0]?.path === path && compared.conflicts[0].local?.includes('Keep this input')
      && compared.conflicts[0].saved?.includes('Published name'), 'read-only review did not expose both whole-file values');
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
    check(reopenedEntity.baseline.some(file => file.path === path) && reopenedEntity.baseline.some(file => file.path === 'world/spots/new-files%3Aspot%3Adock.json'),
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

async function exerciseRelease(Store: typeof IndexedDbPackSnapshotStore, Library: typeof PackageLibrary,
  Runtime: typeof AronaClickerRuntime, readArchive: typeof prepareLibraryImport) {
  function check(value: unknown, message: string): asserts value {
    if (!value) throw new Error(message);
  }
  const open = async (key: string) => {
    const store = new Store(key);
    const library = new Library({ bundled: [], enabledBundleIds: [], retiredBundleIds: [] });
    const runtime = new Runtime({ packageLibrary: library });
    await runtime.restorePackManager(store);
    await runtime.workingCopies.restore(store);
    return { store, library, runtime };
  };
  const owner = await open('release-work');
  const install = async (modName: string, files: Record<string, unknown>, dependencies: string[] = [], version = '1-edit') => {
    const manifest = { formatVersion: 2 as const, definitions: Object.keys(files).filter(path => path.endsWith('.json') && !path.startsWith('.author/')),
      order: Object.fromEntries(Object.values(files).flatMap(doc => (doc as { items?: { id: string }[] }).items?.map(item => ['items', [item.id]]) ?? [])), modName, name: modName, version, dependencies };
    const input = Object.entries({ 'datapack.json': manifest, ...files }).map(([path, value]) => ({
      path, kind: (path.endsWith('.json') ? 'json' : path.endsWith('.svg') ? 'asset' : 'other') as 'json' | 'asset' | 'other',
      bytes: new Blob([path.endsWith('.json') ? JSON.stringify(value) : String(value)]),
    }));
    return owner.runtime.registerEditableArchive({ manifest, baselineManifest: manifest, files: input, baseline: input,
      recovery: [], sourceRecordId: modName, sourceRevision: 0 }, version);
  };
  const mark = async (recordId: string, files: Record<string, string>) => {
    const view = await owner.runtime.previewAuthorFilePack(recordId);
    const path = '.author/release.json';
    const previous = view.files.find(file => file.path === path);
    return owner.runtime.saveAuthorFilePack(view, { expected: view.root!, files: [{
      path, expectedFileRevision: previous?.fileRevision ?? null,
      file: { path, kind: 'json', bytes: new Blob([JSON.stringify({ files })]) },
    }] });
  };
  const failure = async (id: string, pattern: RegExp) => {
    try { await owner.runtime.exportAuthorArchive(id, 'runtime'); }
    catch (error) { check(pattern.test(String(error)), String(error)); return; }
    throw new Error('Release should have failed: ' + pattern);
  };
  try {
    const itemPath = 'items/token.json';
    const item = { items: [{ id: 'release-dep:item:token', name: 'Token', description: '', rarity: 'common', type: 'key', maxStack: 1 }] };
    const picPath = 'pics/icon.json';
    const image = 'assets/icon.svg';
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>';
    const notes = 'notes/design.md';
    const sharedNotes = 'assets/review.md';
    const fixed = '.author/groups/sample.json';
    const dropPath = 'dropTables/reward.json';
    const target = await install('release-target', {
      [dropPath]: { dropTables: [{ id: 'release-target:droptable:reward', maxRolls: 1,
        entries: [{ itemId: 'release-dep:item:token', weight: 1, min: 1, max: 1 }] }] },
      [picPath]: { pics: [{ id: 'release-target:item(pic):icon', src: 'zip:' + image }] },
      [image]: svg, [notes]: '# Design', [sharedNotes]: '# Review', [fixed]: { id: 'sample' },
    }, ['release-dep']);
    await failure(target, /缺少依赖.*release-dep/);
    const dep = await install('release-dep', { [itemPath]: item });
    await install('release-dep', { [itemPath]: item }, [], 'alternate');
    await failure(target, /依赖 release-dep 有多个版本/);
    const plan = { enabledIds: [dep, target], order: owner.runtime.getPackConfiguration().order };
    const first = await owner.runtime.applyWorkspaceConfiguration(plan, true);
    check(first.ok && owner.runtime.registry.dropTables.has('release-target:droptable:reward'), first.message);
    const firstRuntime = await owner.runtime.exportAuthorArchive(target, 'runtime');
    const firstZip = await readArchive(new Blob([new Uint8Array(firstRuntime.bytes)]));
    check(firstZip.kind === 'runtime' && firstZip.prepared.files.map(file => file.path).sort().join()
      === [dropPath, picPath, image, 'datapack.json'].sort().join(), 'default projection did not keep entities and asset bytes');
    check(await firstZip.prepared.files.find(file => file.path === image)?.bytes.text() === svg, 'asset bytes changed');
    const stopped = await owner.runtime.applyWorkspaceConfiguration({ ...plan, enabledIds: [dep] }, true);
    check(stopped.ok && !owner.runtime.getRunningPackId('release-target'), stopped.message);
    await install('unrelated-broken', { 'invalid.json': { bad: true } });

    await mark(target, { [image]: 'exclude' });
    await failure(target, /pics\/icon.json#\/pics\/0\/src.*assets\/icon.svg/);
    await mark(target, { [notes]: 'allow' });
    await failure(target, /notes\/design.md.*assets\//);
    await mark(dep, { [itemPath]: 'exclude' });
    const targetRoot = await mark(target, { [sharedNotes]: 'allow', [notes]: 'exclude', [fixed]: 'allow' });
    await failure(target, /dropTables\/reward.json#.*release-dep:item:token.*release-dep@.*items\/token.json 已排除/);
    await mark(dep, { [itemPath]: 'allow' });

    const pin = owner.library.pinAuthorFiles.bind(owner.library);
    const peer = await open('release-work');
    try {
      owner.library.pinAuthorFiles = async ids => {
        const snapshots = await pin(ids);
        const view = snapshots.get(target)!;
        const marked = view.files.find(file => file.path === '.author/release.json')!;
        await peer.runtime.saveAuthorFilePack(view, { expected: view.root!, files: [{
          path: marked.path, expectedFileRevision: marked.fileRevision,
          file: { path: marked.path, kind: 'json', bytes: new Blob([JSON.stringify({ files: { [sharedNotes]: 'exclude' } })]) },
        }] });
        return snapshots;
      };
      const [state] = await owner.runtime.readPackWorkStates([target]);
      const release = await owner.runtime.exportAuthorArchive(target, 'runtime', { savedRevision: targetRoot.head, savedStamp: state.savedStamp! });
      check(release.savedRevision === targetRoot.head && release.report && release.report.inputs.some(input => input.recordId === dep && input.savedRevision === 2),
        'release report ignored the fixed dependency revision');
      const report = release.report.inputs.find(input => input.recordId === target)!;
      check(report.decisions.some(row => row.path === fixed && row.action === 'exclude' && row.reason === 'fixed')
        && report.decisions.some(row => row.path === sharedNotes && row.action === 'include' && row.reason === 'marked')
        && report.decisions.some(row => row.path === notes && row.action === 'exclude' && row.reason === 'marked'),
      'author decisions are missing from the report');
      owner.library.pinAuthorFiles = pin;
      const prepared = await readArchive(new Blob([new Uint8Array(release.bytes)]));
      check(prepared.kind === 'runtime' && prepared.prepared.files.some(file => file.path === sharedNotes)
        && !prepared.prepared.files.some(file => file.path.startsWith('.author/') || file.path === itemPath),
      'after-pin save replaced the release projection or bundled a dependency');
      const dependency = await owner.runtime.exportAuthorArchive(dep, 'runtime');
      const dependencyZip = await readArchive(new Blob([new Uint8Array(dependency.bytes)]));
      check(dependencyZip.kind === 'runtime', 'dependency must be importable');
      const fresh = await open('release-clean-import');
      try {
        const importedDep = await fresh.runtime.registerZipSource(dependencyZip.prepared);
        const importedTarget = await fresh.runtime.registerZipSource(prepared.prepared);
        const active = await fresh.runtime.applyWorkspaceConfiguration({
          enabledIds: [importedDep, importedTarget], order: fresh.runtime.getPackConfiguration().order,
        }, true);
        check(active.ok && fresh.runtime.registry.items.has('release-dep:item:token')
          && fresh.runtime.registry.dropTables.has('release-target:droptable:reward'), active.message);
      } finally { fresh.runtime.dispose(); await fresh.store.close(); }

      const editable = await owner.runtime.exportAuthorArchive(target, 'editing');
      const archive = await readArchive(new Blob([new Uint8Array(editable.bytes)]));
      check(archive.kind === 'editable' && [notes, sharedNotes, fixed, '.author/release.json']
        .every(path => archive.prepared.files.some(file => file.path === path)), 'editing archive lost author files');
      const legacy = await install('release-legacy', {
        'identity.json': { name: 'release-legacy', version: '1-edit' },
        'inventory.json': { items: [{ ...item.items[0], id: 'release-legacy:item:token' }] },
        [image]: svg, [sharedNotes]: '# Release note',
      }, [], '1-edit');
      await mark(legacy, { [sharedNotes]: 'allow' });
      const exportedLegacy = await owner.runtime.exportAuthorArchive(legacy, 'runtime');
      const parsedLegacy = await readArchive(new Blob([new Uint8Array(exportedLegacy.bytes)]));
      check(parsedLegacy.kind === 'runtime' && parsedLegacy.prepared.parsed.datapack.items[0]?.id === 'release-legacy:item:token'
        && parsedLegacy.prepared.files.map(file => file.path).sort().join() === [image, sharedNotes, 'inventory.json', 'identity.json', 'datapack.json'].sort().join()
        && parsedLegacy.prepared.parsed.manifest.definitions?.includes('inventory.json'),
      'release lost the declared file layout');
      const converted = await owner.runtime.convertAuthorPackToNormal(legacy);
      check(converted.ok && converted.report?.inputs[0]?.recordId === legacy
        && owner.runtime.getPackCatalog().entries.some(row => row.id === converted.packRecordId && row.editingMode === 'normal'),
      'ordinary-copy did not use the same release report and ZIP');
      const releasedId = converted.packRecordId!;
      check((await owner.store.readAuthorPack(releasedId))?.source.kind === 'released-archive'
        && owner.runtime.getPackCatalog().entries.find(row => row.id === releasedId)?.localCopy === 'release', 'release provenance was lost');
      const review = await owner.runtime.reviewPackRemoval(releasedId);
      check(review.allowed, 'released copy was protected unexpectedly');
      await owner.runtime.removePackFromDirectory(releasedId, { expectedToken: review.token });
      check(!await owner.store.readAuthorPack(releasedId) && await owner.store.readAuthorPack(legacy),
        'removing released copy changed its source');
      check(!(await owner.store.load())?.packs.some(row => row.id === releasedId), 'released copy reappeared in durable directory');
      const malformedId = await install('bad-annotation', { '.author/release.json': { files: { 'datapack.json': 'maybe' } } });
      await failure(malformedId, /\.author\/release.json.*datapack.json.*allow/);
    } finally {
      owner.library.pinAuthorFiles = pin;
      peer.runtime.dispose();
      await peer.store.close();
    }
  } finally { owner.runtime.dispose(); await owner.store.close(); }
}

async function exerciseMarkdown(Store: typeof IndexedDbPackSnapshotStore, Library: typeof PackageLibrary,
  Runtime: typeof AronaClickerRuntime, openFiles: typeof openPackWorkingFiles, Modal: typeof ModalManager,
  readArchive: typeof prepareLibraryImport, Controller: typeof import('../../src/ui/controller/controller').UIController) {
  function check(value: unknown, message: string): asserts value {
    if (!value) throw new Error(message);
  }
  const open = async () => {
    const store = new Store('markdown-workfiles');
    const library = new Library({ bundled: [], enabledBundleIds: [], retiredBundleIds: [] });
    const runtime = new Runtime({ packageLibrary: library });
    await runtime.restorePackManager(store);
    await runtime.workingCopies.restore(store);
    return { runtime, store };
  };
  const modal = new Modal();
  const controls = { modal, refresh() {}, toast(message: string) { throw new Error(message); }, preserveRuntimeDraft(){}, blocked:()=>false, prepareNavigation:()=>()=>true, editorOpen:()=>false, markdownProvider:()=>undefined, openResource:()=>false, openDeclaration:()=>false } as unknown as Parameters<typeof openFiles>[0];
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
      controller.editor.openWorldBrowser(true);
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
    const restored = await second.runtime.previewAuthorFilePack(imported);
    check(await restored.files.find(file => file.path === path)?.bytes.text() === local
      && new Uint8Array(await restored.files.find(file => file.path === invalid)!.bytes.arrayBuffer()).join() === badBytes.join(),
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

async function exerciseOrganization(Store: typeof IndexedDbPackSnapshotStore, Library: typeof PackageLibrary,
  Runtime: typeof AronaClickerRuntime, openFiles: typeof openPackWorkingFiles, Modal: typeof ModalManager,
  createStory: typeof createWorkingDefinitionFile, readArchive: typeof prepareLibraryImport,
  Controller: typeof import('../../src/ui/controller/controller').UIController, readOrganization: typeof import('../../src/data-services/datapack/author-organization').readAuthorOrganization) {
  function check(value: unknown, message: string): asserts value { if (!value) throw new Error(message); }
  const open = async (name = 'organization-workfiles') => {
    const store = new Store(name);
    const library = new Library({ bundled: [], enabledBundleIds: [], retiredBundleIds: [] });
    const runtime = new Runtime({ packageLibrary: library });
    await runtime.restorePackManager(store);
    await runtime.workingCopies.restore(store);
    return { runtime, store };
  };
  const owner = await open();
  const windows = [owner];
  const modal = new Modal();
  const controls = { modal, refresh() {}, toast(message: string) { throw new Error(message); }, preserveRuntimeDraft(){}, blocked:()=>false, prepareNavigation:()=>()=>true, editorOpen:()=>false, markdownProvider:()=>undefined, openResource:()=>false, openDeclaration:()=>false } as unknown as Parameters<typeof openFiles>[0];
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
  const wait = async (predicate: () => boolean, message: string) => {
    for (let i = 0; i < 80; i++) {
      if (predicate()) return;
      await new Promise(resolve => setTimeout(resolve, 15));
    }
    throw new Error(message + ' / ' + get('[data-author-group-status]')?.textContent + ' / ' + get('[data-author-organization-status]')?.textContent);
  };
  const choose = (path: string) => {
    const select = get<HTMLSelectElement>('[data-working-file]');
    select.value = path;
    select.dispatchEvent(new Event('change'));
  };
  const feedback = () => get('[data-author-organization-status]')?.textContent ?? '';
  const groupFeedback = () => get('[data-author-group-status]')?.textContent ?? '';
  const input = (selector: string, value: string) => { get<HTMLInputElement>(selector).value = value; };
  const select = (selector: string, value: string) => {
    const control = get<HTMLSelectElement>(selector);
    control.value = value;
    control.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const groupPath = () => get<HTMLSelectElement>('[data-group-select]').value;
  const groupWrite = async (command: string, message = '已提交') => {
    action(command);
    await wait(() => groupFeedback().includes(message) && !get('[data-author-group-fields]').inert,
      command + ' did not finish: ' + groupFeedback());
  };
  const addMember = async (match: string, expected?: string) => {
    const picker = get<HTMLSelectElement>('[data-group-candidate]');
    const option = [...picker.options].find(item => item.textContent?.includes(match));
    check(option, 'Missing saved candidate ' + match);
    picker.value = option.value;
    await groupWrite('group-add', expected);
  };
  const createGroup = async (name: string, stage: string) => {
    select('[data-group-select]', '');
    input('[data-group-name]', name);
    input('[data-group-stage]', stage);
    await groupWrite('group-save');
    check(groupPath().startsWith('.author/groups/'), 'New group was not selected');
    return groupPath();
  };
  const openMember = (index: number, path: string) => {
    const button = get('[data-org-action="group-open"][data-org-value="' + index + '"]');
    check(button, 'Group has no openable member ' + index);
    button.click();
    check(get<HTMLSelectElement>('[data-working-file]').value === path, 'Group opened the wrong file: ' + path);
  };
  const action = (value: string) => get('[data-org-action="' + value + '"]').click();
  const key = (element: HTMLElement, value: string) => {
    element.dispatchEvent(new KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true }));
  };
  const json = async (view: Awaited<ReturnType<AronaClickerRuntime['previewAuthorFilePack']>>, path: string) =>
    JSON.parse(await view.files.find(file => file.path === path)!.bytes.text());
  try {
    const unaffected = 'notes/keep.md';
    const companion = await owner.runtime.createEmptyAuthorEditingPack({ modId: 'materials-companion', versionId: '1' });
    check(companion.ok && companion.packRecordId, companion.message);
    const companionId = companion.packRecordId;
    const companionCopy = await owner.runtime.openAuthoringWorkingView(companionId);
    await owner.runtime.workingCopies.flush(owner.runtime.workingCopies.write(companionId, companionCopy.revision, [
      { path: unaffected, create: true, text: '另一包的同路径资料' },
    ]));
    const manifest = { formatVersion: 2 as const, definitions: ['pics/port.json'], modName: 'story-materials', name: '航线',
      version: '1', dependencies: ['materials-companion'] };
    const asset = 'assets/port.svg';
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>';
    const picId = 'story-materials:item(pic):port';
    const seed = [
      { path: 'datapack.json', kind: 'json' as const, bytes: new Blob([JSON.stringify(manifest)]) },
      { path: 'pics/port.json', kind: 'json' as const, bytes: new Blob([JSON.stringify({ pics: [{ id: picId, src: 'zip:' + asset }] })]) },
      { path: asset, kind: 'asset' as const, bytes: new Blob([svg]) },
    ];
    const id = await owner.runtime.registerEditableArchive({
      manifest, baselineManifest: manifest, files: seed, baseline: seed, recovery: [], sourceRecordId: 'story-materials', sourceRevision: 0,
    }, '1');
    const storyId = 'story-materials:story:arrival';
    const alternativeId = 'story-materials:story:alternative';
    const entryId = 'story-materials:activestory:arrival';
    const itemId = 'story-materials:item:supply';
    const storyPath = 'story/stories/story-materials%3Astory%3Aarrival.json';
    const from = 'notes/航线.md';
    const to = 'assets/notes/航线.md';
    const body = '# 航线\r\n从港口出发。\r\n';
    const assoc = '.author/associations.json';
    const releaseRule = '.author/release.json';
    const annotations = '.author/annotations.json';
    const initial = await owner.runtime.openAuthoringWorkingView(id);
    const initId = 'story-materials:init:route';
    const areaId = 'story-materials:area:port';
    const init = createStory(owner.runtime.workingCopies, initial, 'inits', { id: initId, name: '航线', description: '资料分组测试航线', defaultAreas: [areaId] });
    const area = createStory(owner.runtime.workingCopies, init, 'areas', { id: areaId, initId, name: '港口', description: '资料分组测试港口', defaultSpots: [] });
    const story = createStory(owner.runtime.workingCopies, area, 'stories', {
      id: storyId, name: '抵达', initId, startContext: { type: 'area', areaId }, nodes: [],
    });
    const alternative = createStory(owner.runtime.workingCopies, story, 'stories', {
      id: alternativeId, name: '备选航线', initId, startContext: { type: 'area', areaId }, nodes: [],
    });
    const entry = createStory(owner.runtime.workingCopies, alternative, 'activeStories', {
      id: entryId, storyId, openingTitle: '抵达入口', triggerCondition: { type: 'AND', conditions: [] },
      availableInits: [initId], activation: { kind: 'active' },
    });
    const item = createStory(owner.runtime.workingCopies, entry, 'items', {
      id: itemId, name: '补给', description: '资料分组测试补给', type: 'consumable', rarity: 'common', maxStack: 10, useEffects: [],
    });
    const docs = owner.runtime.workingCopies.write(id, item.revision, [
      { path: from, text: body, create: true }, { path: unaffected, text: '保留', create: true },
    ]);
    await owner.runtime.workingCopies.flush(docs);
    openFiles(controls, owner.runtime, id);
    await wait(() => Boolean(get('[data-working-file]')), 'No file editor');
    choose(from);
    await wait(() => Boolean(get('[data-org-action="associate"]')), 'Saved Markdown did not offer Story association');
    const sourcePicker = get<HTMLSelectElement>('[data-org-story]');
    sourcePicker.value = [...sourcePicker.options].find(option => option.textContent?.includes(storyId))!.value;
    action('associate');
    await wait(() => feedback().includes('已提交') && Boolean(get('[data-org-action="open"]')), 'Association did not save');
    check(get('[data-org-action="open"]').dataset.orgValue === storyPath, 'Markdown could not locate the physical Story');
    action('open');
    await wait(() => get('[data-org-action="open"]')?.dataset.orgValue === from, 'Story could not locate the same Markdown');
    action('open');
    await wait(() => Boolean(get('[data-org-mark]')), 'Markdown did not offer release rule');
    get<HTMLSelectElement>('[data-org-mark]').value = 'exclude';
    action('mark');
    await wait(() => feedback().includes('已提交') && get<HTMLSelectElement>('[data-org-mark]')?.value === 'exclude', 'Release mark did not save');
    const marked = await owner.runtime.previewAuthorFilePack(id);
    const row = (await json(marked, assoc)).entries[0];
    check(row.source.id === storyId && row.source.path === storyPath && row.target.path === from
      && (await json(marked, releaseRule)).files[from] === 'exclude', 'Structured local association or mark was not persisted');
    const excluded = await owner.runtime.exportAuthorArchive(id, 'runtime');
    check(excluded.report?.inputs.find(input => input.recordId === id)?.decisions
      .some(rule => rule.path === from && rule.reason === 'marked' && rule.action === 'exclude'),
      '0495 did not consume the current saved mark');

    await wait(() => Boolean(get('[data-group-select]')), 'No group controls in working files');
    get<HTMLDetailsElement>('[data-author-groups]').open = true;
    const group = await createGroup('抵达准备', ' 起稿 ');
    await addMember(storyId);
    await addMember(from);
    const afterAdd = owner.runtime.workingCopies.authorHead(id);
    await addMember(storyId, '没有需要保存');
    check(owner.runtime.workingCopies.authorHead(id) === afterAdd, 'Duplicate member wrote a revision');
    const reviewGroup = await createGroup('抵达审阅', '校对');
    await addMember(storyId);
    await addMember(unaffected);
    for (const [stage, path, note] of [['起稿', group, from], ['校对', reviewGroup, unaffected]]) {
      select('[data-group-stage-filter]', JSON.stringify(stage));
      check([...get<HTMLSelectElement>('[data-group-select]').options].map(row => row.value).join() === ',' + path,
        'Stage filtering leaked groups from another stage');
      select('[data-group-select]', path);
      openMember(0, storyPath);
      openMember(1, note);
    }
    select('[data-group-stage-filter]', '');
    select('[data-group-select]', group);
    const beforeRename = await owner.runtime.previewAuthorFilePack(id);
    input('[data-group-name]', '抵达大纲');
    input('[data-group-stage]', '');
    await groupWrite('group-save');
    const renamed = await owner.runtime.previewAuthorFilePack(id);
    const changed = await owner.store.readAuthorRevision(id, renamed.root!.head);
    const renamedGroup = await json(renamed, group);
    check(changed?.changedPaths.join() === group && renamedGroup.name === '抵达大纲'
      && renamedGroup.stage === undefined && renamedGroup.id === (await json(beforeRename, group)).id
      && await renamed.files.find(file => file.path === storyPath)?.bytes.text() === await beforeRename.files.find(file => file.path === storyPath)?.bytes.text(),
      'Renaming or clearing a stage modified assets or changed the stable group ID');
    select('[data-group-stage-filter]', 'null');
    check([...get<HTMLSelectElement>('[data-group-select]').options].map(row => row.value).join() === ',' + group,
      'Cleared stage did not appear under the unset filter');
    select('[data-group-stage-filter]', '');
    select('[data-group-select]', group);
    choose(from);
    await wait(() => Boolean(get('[data-org-move]')), 'The saved Markdown was not ready');
    const peer = await open();
    windows.push(peer);
    const preview = await peer.runtime.previewAuthorFilePack(id);
    const file = (path: string, value: unknown) => ({ path,
      expectedFileRevision: preview.files.find(file => file.path === path)?.fileRevision ?? null,
      file: { path, kind: 'json' as const, bytes: new Blob([JSON.stringify(value)]) } });
    const peerGroup = await json(preview, group);
    const peerRoot = await peer.runtime.saveAuthorFilePack(preview, { expected: preview.root!, files: [
      file(assoc, { entries: [{ ...row, label: '另一窗口保留的资料' }] }),
      file(annotations, { entries: [{ id: 'comment', source: { path: from }, text: '注释' }] }),
      file(group, { ...peerGroup, name: '另一窗口的意群', reviewer: '保留' }),
    ] });
    input('[data-group-name]', '旧窗口不应覆盖');
    await groupWrite('group-save', '另一窗口');
    check((await json(await peer.runtime.previewAuthorFilePack(id), group)).name === '另一窗口的意群',
      'A stale group form overwrote the committed group');
    get<HTMLInputElement>('[data-org-move]').value = to;
    action('move');
    await wait(() => feedback().includes('待保存编辑'), 'Earlier unresolved group conflict did not block a dependent move');
    const still = await peer.runtime.previewAuthorFilePack(id);
    check(still.root?.head === peerRoot.head && still.files.some(file => file.path === from)
      && !still.files.some(file => file.path === to) && (await json(still, assoc)).entries[0].target.path === from
      && (await json(still, releaseRule)).files[from] === 'exclude', 'Failed move published a partial revision');
    get('[data-author-reload]').click();
    const preferSaved = '[data-author-conflict-choice="saved"]';
    await wait(() => !get<HTMLButtonElement>(preferSaved)?.hidden, 'Reload did not expose the unresolved local group draft');
    get<HTMLButtonElement>(preferSaved).click();
    await wait(() => owner.runtime.workingCopies.authorHead(id) === peerRoot.head
      && !owner.runtime.workingCopies.isDirty(id) && Boolean(get('[data-org-move]')),
      'Explicitly accepting the saved group did not unblock the move');
    get<HTMLInputElement>('[data-org-move]').value = to;
    action('move');
    await wait(() => get<HTMLSelectElement>('[data-working-file]')?.value === to && feedback().includes('已提交'),
      'Move did not select the new file');
    const moved = await owner.runtime.previewAuthorFilePack(id);
    const revision = await owner.store.readAuthorRevision(id, moved.root!.head);
    const expectedChanges = [from, to, assoc, releaseRule, annotations, group].sort().join();
    check(moved.root?.head === peerRoot.head + 1 && revision?.changedPaths.slice().sort().join() === expectedChanges,
      'The path, links and rules were not written in one author revision');
    const movedLink = (await json(moved, assoc)).entries[0];
    check(movedLink.id === row.id && movedLink.target.path === to && movedLink.label === '另一窗口保留的资料'
      && (await json(moved, group)).members[1].path === to && (await json(moved, group)).reviewer === '保留'
      && moved.files.find(file => file.path === reviewGroup)?.fileRevision === renamed.files.find(file => file.path === reviewGroup)?.fileRevision
      && (await json(moved, annotations)).entries[0].source.path === to
      && (await json(moved, releaseRule)).files[to] === 'exclude' && !(from in (await json(moved, releaseRule)).files)
      && await moved.files.find(file => file.path === to)?.bytes.text() === body
      && await moved.files.find(file => file.path === unaffected)?.bytes.text() === '保留'
      && moved.files.find(file => file.path === storyPath)?.fileRevision === marked.files.find(file => file.path === storyPath)?.fileRevision,
      'The move changed unrelated content, stale paths or original bytes');

    const release = await owner.runtime.exportAuthorArchive(id, 'runtime');
    check(release.report?.inputs.find(input => input.recordId === id)?.decisions
      .some(rule => rule.path === to && rule.reason === 'marked' && rule.action === 'exclude'),
      'Release used the old annotated path');
    const editable = await owner.runtime.exportAuthorArchive(id, 'editing');
    const archive = await readArchive(new Blob([new Uint8Array(editable.bytes)]));
    check(archive.kind === 'editable', 'Organization did not export as an editing archive');
    const importedId = await owner.runtime.registerEditableArchive(archive.prepared, '2');
    const imported = await owner.runtime.previewAuthorFilePack(importedId);
    check(importedId !== id && (await json(imported, assoc)).entries[0].target.path === to
      && imported.files.some(file => file.path === to) && (await json(imported, releaseRule)).files[to] === 'exclude',
      'Editing ZIP did not preserve relative links and release marks');
    modal.close();
    openFiles(controls, owner.runtime, importedId);
    await wait(() => Boolean(get('[data-working-file]')), 'Did not reopen the imported package');
    await wait(() => Boolean(get('[data-group-select]')), 'Reimport is missing group controls');
    select('[data-group-stage-filter]', 'null');
    select('[data-group-select]', group);
    openMember(0, storyPath);
    openMember(1, to);
    select('[data-group-stage-filter]', JSON.stringify('校对'));
    select('[data-group-select]', reviewGroup);
    openMember(0, storyPath);
    openMember(1, unaffected);
    choose(storyPath);
    await wait(() => get('[data-org-action="open"]')?.dataset.orgValue === to, 'Reimported Story did not resolve the local Markdown');
    action('open');
    await wait(() => Boolean(get('[data-org-mark]')), 'Did not open the reimported Markdown');
    get<HTMLSelectElement>('[data-org-mark]').value = 'allow';
    action('mark');
    await wait(() => feedback().includes('已提交') && get<HTMLSelectElement>('[data-org-mark]')?.value === 'allow', 'Allow did not save');
    const allowed = await owner.runtime.exportAuthorArchive(importedId, 'runtime');
    const ordinary = await readArchive(new Blob([new Uint8Array(allowed.bytes)]));
    check(ordinary.kind === 'runtime' && await ordinary.prepared.files.find(file => file.path === to)?.bytes.text() === body
      && !ordinary.prepared.files.some(file => file.path.startsWith('.author/')), 'Release did not use the reimported marked path');

    modal.close();
    const applied = await owner.runtime.applyWorkspaceConfiguration({
      enabledIds: [importedId, companionId], order: owner.runtime.getPackConfiguration().order,
    }, true);
    check(applied.ok, applied.message);
    const root = document.body.appendChild(document.createElement('main'));
    const controller = new Controller(owner.runtime, root);
    try {
      const savedDescriptionKey = 'arona-clicker.workbench-descriptions';
      const browserBody = body.replace(/\r\n/g, '\n');
      const textSelector = '[data-author-markdown]';
      const launchSelector = '[data-workbench-open-markdown]';
      const updateMarkdown = (value: string) => {
        const target = get<HTMLTextAreaElement>(textSelector);
        target.value = value;
        target.dispatchEvent(new Event('input', { bubbles: true }));
      };
      controller.editor.openWorldBrowser(true);
      openFiles(controller.editor.createAuthorFileActions(), owner.runtime, importedId);
      await wait(() => Boolean(get(launchSelector)), 'Markdown launch was missing from real work files');
      choose(to);
      get<HTMLButtonElement>(launchSelector).click();
      await wait(() => get<HTMLTextAreaElement>(textSelector)?.value === browserBody, 'Markdown source did not open in a real tab');
      const mdTabs = () => controller.editor.browseInstances.snapshot().instances.filter(tab => tab.providerKey === 'author-markdown');
      const first = controller.editor.browseInstances.active!;
      const oldOpen = controller.editor.workbench.tool('author-markdown')!.open!;
      const id = first.resourceKey!;
      const request = { origin: 'instance-link', sourceKey: 'pack:' + importedId, declarationPath: to,
        resource: { providerKey: 'author-markdown', kind: 'markdown', resourceKey: id, id } } as const;
      updateMarkdown(browserBody + '\nTab A');
      check((get<HTMLButtonElement>('[data-editor-workspace-action="duplicate"]').click(), mdTabs().length === 2), 'Cannot duplicate authored Markdown');
      const second = controller.editor.browseInstances.active!;
      check(get<HTMLTextAreaElement>(textSelector).value === browserBody, 'Duplicate reused another view buffer');
      updateMarkdown(browserBody + '\nTab B');
      check(controller.editor.activateEditorBrowseInstance(first.id) && get<HTMLTextAreaElement>(textSelector).value.endsWith('Tab A'),
        'Switching Markdown tabs exchanged unsubmitted input');
      const writes = owner.runtime.workingCopies;
      const originalSaveAction = writes.saveAction.bind(writes);
      let release!: () => void;
      const waitForStorage = new Promise<void>(resolve => { release = resolve; });
      let submissions = 0;
      writes.saveAction = async ticket => { submissions++; await waitForStorage; return originalSaveAction(ticket); };
      try {
        get<HTMLButtonElement>('[data-markdown-save]').click();
        await wait(() => submissions === 1, 'Markdown save never reached its author action');
        check(controller.editor.activateEditorBrowseInstance(second.id) && controller.editor.activateEditorBrowseInstance(first.id),
          'Markdown could not switch away and back during the accepted write');
        get<HTMLButtonElement>('[data-markdown-save]').click();
        check(submissions === 1, 'Returning to Markdown resubmitted the exact accepted write');
        release();
        await wait(() => Boolean(get('[data-markdown-status]')?.textContent?.includes('已保存')), 'Missing Markdown durable save receipt');
      } finally { release(); writes.saveAction = originalSaveAction; }
      const savedMarkdown = await owner.runtime.previewAuthorFilePack(importedId);
      check((await savedMarkdown.files.find(file => file.path === to)?.bytes.text())?.endsWith('Tab A'), 'Markdown did not persist its exact source');
      check(controller.editor.activateEditorBrowseInstance(second.id), 'Cannot return to duplicate Markdown');
      await wait(() => get<HTMLTextAreaElement>(textSelector)?.readOnly, 'Stale Markdown draft was not fenced');
      check(get<HTMLTextAreaElement>(textSelector).value.endsWith('Tab B'), 'Conflict destroyed the original local draft');
      const closeTab = (tab: typeof first) => get<HTMLButtonElement>(
        '[data-editor-workspace-action="close"][data-editor-instance="' + tab.id + '"]').click();
      closeTab(second);
      get<HTMLButtonElement>('[data-modal-action="cancel-close"]').click();
      check(mdTabs().length === 2 && get<HTMLTextAreaElement>(textSelector).value.endsWith('Tab B')
        && !controller.editor.authorMarkdownRegistration.release(), 'Cancel close lost draft or allowed live withdrawal');
      closeTab(second);
      get<HTMLButtonElement>('[data-modal-action="save-view"]').click();
      await wait(() => Boolean(get('[data-author-close-status]')?.textContent?.includes('不能覆盖')), 'Conflicting save-and-close was not visibly rejected');
      get<HTMLButtonElement>('[data-modal-action="discard-view"]').click();
      const descriptionsWithMarkdown = localStorage.getItem(savedDescriptionKey)!;
      check(descriptionsWithMarkdown.includes('author-markdown'), 'Markdown was not saved as a workbench descriptor');
      const restoredRoot = document.body.appendChild(document.createElement('main'));
      const restored = new Controller(owner.runtime, restoredRoot);
      try {
        restored.editor.openWorldBrowser(true);
        await wait(() => restoredRoot.querySelector<HTMLTextAreaElement>(textSelector)?.value?.endsWith('Tab A') === true,
          'Restored Markdown did not open the exact persisted resource');
      } finally { restored.destroy(); restoredRoot.remove(); }
      check(controller.editor.activateEditorBrowseInstance(first.id), 'Cannot return to first Markdown view');
      updateMarkdown(browserBody);
      get<HTMLButtonElement>('[data-markdown-save]').click();
      await wait(() => Boolean(get('[data-markdown-status]')?.textContent?.includes('已保存')), 'Could not restore test fixture content');
      closeTab(first);
      check(!mdTabs().length, 'Closing Markdown did not dispose its instances');
      openFiles(controller.editor.createAuthorFileActions(), owner.runtime, importedId);
      await wait(() => Boolean(get(launchSelector)), 'Could not capture old Markdown launcher');
      choose(to);
      const oldLauncher = get<HTMLButtonElement>(launchSelector);
      check(controller.editor.authorMarkdownRegistration.release(), 'Could not withdraw the closed Markdown Provider');
      oldLauncher.click();
      check(!mdTabs().length && controller.modal.isOpen(), 'Retired launcher reopened the Markdown tool');
      controller.modal.close();
      localStorage.setItem(savedDescriptionKey, descriptionsWithMarkdown);
      const absentRoot = document.body.appendChild(document.createElement('main'));
      const absent = new Controller(owner.runtime, absentRoot);
      try {
        check(absent.editor.authorMarkdownRegistration.release(), 'Cannot configure absent Provider in real host');
        absent.editor.openWorldBrowser(true);
        check(!absent.editor.browseInstances.snapshot().instances.some(tab => tab.providerKey === 'author-markdown')
          && !absent.editor.workbench.openResource(request), 'Withdrawn Provider restored a ghost tab');
        openFiles(absent.editor.createAuthorFileActions(), owner.runtime, importedId);
        await wait(() => Boolean(get('[data-working-file]')), 'Intentional raw recovery stopped after withdrawal');
        choose(to);
        check(!get(launchSelector) && get<HTMLTextAreaElement>('[data-working-text]').value === browserBody,
          'Raw recovery became unavailable or kept a retired shortcut');
        absent.modal.close();
      } finally { absent.destroy(); absentRoot.remove(); }
      const replacement = controller.editor.installAuthorMarkdown();
      check(!oldOpen(request) && !mdTabs().length && replacement.release(), 'Retired scoped callback gained rights after reinstall');
      controller.editor.storyEditor.preferAdvancedWorkspace();
      await wait(() => controller.editor.storyEditor.openFromExplorer({ kind: 'story', id: storyId }, 'pack:' + importedId),
        'Story editor could not open the reimported Story');
      await wait(() => Boolean(root.querySelector('[data-editor-action="open-story-materials"]')), 'Story lacked its material entry');
      root.querySelector<HTMLButtonElement>('[data-editor-action="open-story-materials"]')!.click();
      await wait(() => get('[data-org-action="open"]')?.dataset.orgValue === to, 'Story entry did not resolve the saved Markdown');
      const storyTab = controller.editor.browseInstances.active!.id;
      const bookmark = (label: string) => [...document.querySelectorAll<HTMLButtonElement>('[data-author-bookmarks] button')]
        .find(button => button.textContent === label);
      await wait(() => Boolean(bookmark('收藏 抵达')), 'Story did not offer a bookmark');
      bookmark('收藏 抵达')!.click();
      await wait(() => Boolean(bookmark('抵达')), 'Bookmark was not saved');
      bookmark('抵达')!.click();
      await wait(() => !controller.modal.isOpen() && controller.editor.browseInstances.active?.id === storyTab,
        'Bookmark did not reuse the open Story tab');
      openFiles(controller.editor.createAuthorFileActions(), owner.runtime, importedId);
      await wait(() => Boolean(get('[data-group-select]')), 'The opened project did not show its saved groups');
      select('[data-group-stage-filter]', JSON.stringify('校对'));
      action('group-search');
      const groupSearch = get<HTMLDialogElement>('[data-author-navi-dialog][open]');
      check(groupSearch?.querySelector('select')?.value === JSON.stringify('校对'), 'Group search lost its stage preset');
      const stagePicker = groupSearch.querySelector('select')!;
      stagePicker.value = 'null';
      stagePicker.dispatchEvent(new Event('change', { bubbles: true }));
      const groupQuery = groupSearch.querySelector('input')!;
      groupQuery.focus();
      key(groupQuery, 'ArrowDown');
      const groupResult = document.activeElement as HTMLButtonElement;
      check(groupResult.classList.contains('story-editor-list-item') && groupSearch.contains(groupResult),
        'Keyboard focus did not move to the filtered group result');
      groupResult.click();
      await wait(() => groupPath() === group && !groupSearch.open, 'Group search did not choose from the new stage');
      action('group-open');
      await wait(() => !controller.modal.isOpen() && controller.editor.browseInstances.active?.id === storyTab,
        'Group member did not reuse the same Story tab');
      check(controller.editor.openAuthorDeclaration(importedId, 'activeStories', entryId), 'Entry could not open from its record');
      const navi = '[data-reference-control]:has([data-working-entry-field="storyId"]) [data-reference-navi]';
      await wait(() => Boolean(root.querySelector(navi) && get('[data-linked-story-query]')), 'Entry lacked its Story picker');
      const naviButton = root.querySelector<HTMLButtonElement>(navi)!;
      const input = get<HTMLInputElement>('[data-linked-story-query]')!;
      const originalReference = root.querySelector<HTMLSelectElement>('[data-working-entry-field="storyId"]')!.value;
      const originalLabel = input.value;
      const typeStory = (value: string) => {
        const field = get<HTMLInputElement>('[data-linked-story-query]')!;
        field.focus(); field.value = value; field.dispatchEvent(new InputEvent('input', { bubbles: true }));
        return field;
      };
      const cancelQuery = typeStory('无法匹配的内容');
      check(get('[data-author-navi-dropdown]'), 'Typing did not open the quick dropdown');
      key(cancelQuery, 'Escape');
      check(!get('[data-author-navi-dropdown]') && document.activeElement === input && input.value === originalLabel
        && root.querySelector<HTMLSelectElement>('[data-working-entry-field="storyId"]')!.value === originalReference,
      'Cancelling the dropdown lost focus or changed the current reference');
      const lookup = typeStory('备选 航线');
      key(lookup, 'ArrowDown');
      const chosen = get<HTMLElement>('[data-author-navi-dropdown] [aria-selected="true"]');
      check(chosen && chosen.textContent?.includes(alternativeId) && lookup.getAttribute('aria-activedescendant') === chosen.id,
        'The combobox did not highlight its first available result');
      key(lookup, 'ArrowUp');
      check(!lookup.hasAttribute('aria-activedescendant') && document.activeElement === lookup,
        'ArrowUp from the first result did not return to the search input');
      naviButton.click();
      const full = get<HTMLDialogElement>('[data-linked-story-navi][open]');
      check(full?.querySelector('input')?.value === '备选 航线', 'Comprehensive search did not retain the query');
      const result = [...full.querySelectorAll<HTMLButtonElement>('[data-editor-explorer-action="open"]')].find(button => button.title.includes(alternativeId));
      check(result && !result.disabled, 'Same-record Story could not be selected');
      const previousRevision = owner.runtime.workingCopies.get(importedId)!.revision;
      result.click();
      check(owner.runtime.workingCopies.get(importedId)!.revision === previousRevision, 'Browsing a Story unexpectedly saved the Entry');
      full.querySelector<HTMLButtonElement>('[data-navi-confirm]')!.click();
      await wait(() => root.querySelector<HTMLSelectElement>('[data-working-entry-field="storyId"]')?.value === alternativeId,
        'Story picker did not write through the Entry field');
      const entryPath = 'story/entries/active/story-materials%3Aactivestory%3Aarrival.json';
      await wait(() => (owner.runtime.workingCopies.savedRevision(importedId) ?? 0) > previousRevision,
        'Story picker did not save the working revision');
      const editedEntry = await json(await owner.runtime.previewAuthorFilePack(importedId), entryPath);
      check(editedEntry.activeStories[0].storyId === alternativeId, 'The saved entry retained its old Story');
      controller.modal.close();
      openFiles(controller.editor.createAuthorFileActions(), owner.runtime, companionId);
      await wait(() => Boolean(get('[data-working-file]')), 'Companion working files did not open');
      choose(unaffected);
      await wait(() => Boolean(bookmark('收藏 ' + unaffected)), 'Companion note did not offer a bookmark');
      bookmark('收藏 ' + unaffected)!.click();
      controller.modal.close();
      openFiles(controller.editor.createAuthorFileActions(), owner.runtime, importedId);
      await wait(() => Boolean(bookmark(unaffected)), 'The other loaded record was not reachable from bookmarks');
      bookmark(unaffected)!.click();
      await wait(() => get<HTMLTextAreaElement>('[data-working-text]')?.value === '另一包的同路径资料',
        'Bookmark resolved the same path in the wrong pack');
      const movedNote = 'notes/moved-keep.md';
      const storageKey = 'acprogram.author-bookmarks.v1';
      const savedBookmarks = localStorage.getItem(storageKey);
      const setItem = Storage.prototype.setItem;
      try {
        Storage.prototype.setItem = function (key, value) {
          if (key === storageKey) throw new DOMException('Bookmark write blocked', 'QuotaExceededError');
          setItem.call(this, key, value);
        };
        await wait(() => Boolean(get('[data-org-move]')), 'Could not move the bookmarked companion note');
        get<HTMLInputElement>('[data-org-move]').value = movedNote;
        action('move');
        await wait(() => feedback().includes('收藏更新失败'), 'The move did not report the local bookmark failure');
        await wait(() => Boolean(get('[data-author-bookmarks]')?.textContent?.includes(unaffected + '（已失效）')),
          'The original bookmark was hidden after the local write failed');
        check(!bookmark(unaffected) && bookmark('抵达'), 'A failed write left a stale bookmark openable or hid another bookmark');
        const moved = await owner.runtime.previewAuthorFilePack(companionId);
        check(!moved.files.some(file => file.path === unaffected)
          && await moved.files.find(file => file.path === movedNote)?.bytes.text() === '另一包的同路径资料',
          'The bookmark failure discarded the committed Markdown move');
        check(localStorage.getItem(storageKey) === savedBookmarks, 'The failed write changed the saved bookmarks');
      } finally { Storage.prototype.setItem = setItem; }
      const movedAgain = 'notes/recreated.md';
      await wait(() => Boolean(bookmark('收藏 ' + movedNote)), 'The moved file could not be bookmarked');
      bookmark('收藏 ' + movedNote)!.click();
      await wait(() => Boolean(bookmark(movedNote)), 'The new bookmark was not saved');
      get<HTMLInputElement>('[data-org-move]').value = movedAgain;
      action('move');
      await wait(() => Boolean(bookmark(movedAgain)), 'The bookmark did not follow a confirmed move');
      controller.modal.close();
      const copies = owner.runtime.workingCopies;
      const saveCompanion = async (change: Parameters<typeof copies.write>[2][number]) =>
        copies.flush(copies.write(companionId, copies.get(companionId)!.revision, [change]));
      await saveCompanion({ path: movedAgain, text: '原资料续写' });
      openFiles(controller.editor.createAuthorFileActions(), owner.runtime, importedId);
      await wait(() => Boolean(bookmark(movedAgain)), 'Editing a note invalidated its bookmark');
      bookmark(movedAgain)!.click();
      await wait(() => get<HTMLTextAreaElement>('[data-working-text]')?.value === '原资料续写',
        'The bookmark did not open the edited note');
      controller.modal.close();
      await saveCompanion({ path: movedAgain, text: null });
      await saveCompanion({ path: movedAgain, create: true, text: '原资料续写' });
      openFiles(controller.editor.createAuthorFileActions(), owner.runtime, importedId);
      await wait(() => Boolean(get('[data-author-bookmarks]')?.textContent?.includes(movedAgain + '（已失效）')),
        'The old bookmark was not marked missing after deletion and same-path recreation');
      check(!bookmark(movedAgain), 'The old bookmark would open the replacement with identical text');
      controller.modal.close();
      openFiles(controller.editor.createAuthorFileActions(), owner.runtime, companionId);
      await wait(() => Boolean(get('[data-working-file]')), 'Could not reopen the companion file view');
      choose(movedAgain);
      await wait(() => Boolean(bookmark('收藏 ' + movedAgain)), 'The replacement could not be bookmarked separately');
      bookmark('收藏 ' + movedAgain)!.click();
      await wait(() => Boolean(bookmark(movedAgain)), 'The replacement bookmark did not become usable');
      controller.modal.close();
      const itemPath = 'items/story-materials%3Aitem%3Asupply.json';
      await wait(() => controller.editor.openAuthorDeclaration(importedId, 'items', itemId, itemPath),
        'Saved item could not open from the source-qualified workbench target');
      const itemTab = controller.editor.browseInstances.active!.id;
      check(controller.editor.setActiveEditorExplorer('world') && controller.editor.locateActiveEditorResource('type')
        && controller.editor.workbench.activeExplorerType === 'economy' && controller.editor.browseInstances.active?.id === itemTab,
      'Locating an editable item changed its instance or failed to reveal the economy row');
      const stack = root.querySelector<HTMLInputElement>('[data-entity-field="maxStack"]')!;
      const saveItem = root.querySelector<HTMLButtonElement>('[data-entity-save]')!;
      const beforeInvalidStack = owner.runtime.workingCopies.get(importedId)!;
      stack.value = '-2';
      stack.dispatchEvent(new Event('input', { bubbles: true }));
      saveItem.click();
      check(root.querySelector('[data-entity-status]')?.textContent?.includes('正整数'),
        'Invalid stacks were not rejected at the real editor');
      check(owner.runtime.workingCopies.get(importedId) === beforeInvalidStack && stack.value === '-2',
        'Local validation mutated the working revision or discarded the invalid input');
      stack.value = '12';
      stack.dispatchEvent(new Event('input', { bubbles: true }));
      saveItem.click();
      await wait(() => Boolean(root.querySelector('[data-entity-status]')?.textContent?.includes('已保存')),
        'The item did not report a saved revision');
      const savedItem = await json(await owner.runtime.previewAuthorFilePack(importedId), itemPath);
      check(savedItem.items[0].maxStack === 12, 'The item editor did not persist the corrected stack');
      const createItem = root.querySelector<HTMLButtonElement>('[data-item-create]')!;
      const targetPack = root.querySelector<HTMLSelectElement>('[data-item-pack]')!;
      const itemKey = root.querySelector<HTMLInputElement>('[data-item-key]')!;
      const itemName = root.querySelector<HTMLInputElement>('[data-item-name]')!;
      createItem.closest('details')!.open = true;
      targetPack.value = importedId;
      check(targetPack.value === importedId, 'The item form did not offer the writable source');
      itemKey.value = 'supply';
      itemName.value = '重复新增草稿';
      root.querySelector<HTMLTextAreaElement>('[data-item-description]')!.value = '核对定义 ID';
      const savedItemRevision = owner.runtime.workingCopies.get(importedId)!.revision;
      createItem.click();
      check(root.querySelector('[data-item-create-error]')?.textContent?.includes('定义 ID 已存在')
        && document.activeElement === itemKey,
        'Creating a duplicate item did not report the duplicate ID');
      check(owner.runtime.workingCopies.get(importedId)!.revision === savedItemRevision
        && controller.editor.browseInstances.active?.id === itemTab && itemName.value === '重复新增草稿',
        'A duplicate item consumed the draft, replaced the tab, or changed the working revision');
      check(owner.runtime.registry.storyEntries.get(entryId)?.storyId === storyId,
        'Saving the author reference prematurely changed the running Entry');
      const released = await owner.runtime.exportAuthorArchive(importedId, 'runtime');
      const releasedStory = await readArchive(new Blob([new Uint8Array(released.bytes)]));
      check(releasedStory.kind === 'runtime' && !releasedStory.prepared.files.some(file => file.path.startsWith('.author/'))
        && await releasedStory.prepared.files.find(file => file.path === to)?.bytes.text() === body,
        'The final release lost the allowed notes or exposed author files');
      check(releasedStory.prepared.parsed.manifest.dependencies?.includes('materials-companion')
        && await releasedStory.prepared.files.find(file => file.path === asset)?.bytes.text() === svg,
        'The release lost the dependency or changed the referenced asset');
      const companionRelease = await owner.runtime.exportAuthorArchive(companionId, 'runtime');
      const releasedCompanion = await readArchive(new Blob([new Uint8Array(companionRelease.bytes)]));
      check(releasedCompanion.kind === 'runtime', 'The declared dependency did not export as an ordinary package');
      const installed = await open('organization-release-clean');
      windows.push(installed);
      const dependencyId = await installed.runtime.registerZipSource(releasedCompanion.prepared);
      const releaseId = await installed.runtime.registerZipSource(releasedStory.prepared);
      check(!installed.runtime.getRunningPackId('story-materials'), 'Importing a release exposed it before enabling');
      const releaseRun = await installed.runtime.applyWorkspaceConfiguration({
        enabledIds: [dependencyId, releaseId], order: installed.runtime.getPackConfiguration().order,
      }, true);
      check(releaseRun.ok && installed.runtime.getRunningPackId('story-materials') === releaseId
        && installed.runtime.getRunningPackId('materials-companion') === dependencyId
        && installed.runtime.registry.storyEntries.get(entryId)?.storyId === alternativeId
        && installed.runtime.registry.items.get(itemId)?.maxStack === 12,
        'The ordinary release did not run with the new Story reference and item: ' + releaseRun.message);
      check(controller.editor.setActiveEditorExplorer('datapacks'), 'Could not open package settings explorer');
      const setting = () => root.querySelector<HTMLButtonElement>('[data-config-name="extras"][data-config-pack="' + importedId + '"]');
      check(setting(), 'The imported editing record lacked its package settings');
      setting()!.click();
      const settingTab = controller.editor.browseInstances.active!.id;
      const settingValue = () => root.querySelector<HTMLTextAreaElement>('[data-setting-value]')!;
      const initialSetting = settingValue().value;
      settingValue().value = '{"unsaved":true}';
      settingValue().dispatchEvent(new Event('input', { bubbles: true }));
      const closeSetting = () => root.querySelector<HTMLButtonElement>(
        '[data-editor-workspace-action="close"][data-editor-instance="' + settingTab + '"]')!.click();
      const confirmClose = window.confirm;
      try {
        window.confirm = () => false;
        closeSetting();
        check(controller.editor.browseInstances.active?.id === settingTab && settingValue().value === '{"unsaved":true}',
          'Cancelling did not preserve the package settings draft');
        window.confirm = () => true;
        closeSetting();
        check(!controller.editor.browseInstances.get(settingTab), 'Discarding did not close the settings tab');
        setting()!.click();
        check(settingValue().value === initialSetting, 'Discarded settings leaked into the next tab');
      } finally { window.confirm = confirmClose; }
      check(controller.editor.openAuthorDeclaration(importedId, 'activeStories', entryId), 'Could not reopen Entry before scope change');
      await wait(() => Boolean(root.querySelector(navi)), 'Entry did not restore its Story picker');
      typeStory(storyId);
      const stale = [...document.querySelectorAll<HTMLButtonElement>('[data-author-navi-dropdown] [role=option]')]
        .find(button => button.textContent?.includes(storyId));
      check(stale, 'No original Story choice to test after unload');
      const unloaded = await owner.runtime.applyWorkspaceConfiguration({
        enabledIds: [companionId], order: owner.runtime.getPackConfiguration().order,
      }, true);
      check(unloaded.ok, 'The Entry source could not be disabled: ' + unloaded.message);
      stale.click();
      check((await json(await owner.runtime.previewAuthorFilePack(importedId), entryPath)).activeStories[0].storyId === alternativeId,
        'An old Story result wrote into a disabled Entry');
      openFiles(controller.editor.createAuthorFileActions(), owner.runtime, companionId);
      await wait(() => Boolean(get('[data-author-bookmarks]')?.textContent?.includes('抵达（未装载）')),
        'A disabled bookmark was not retained with its source state');
      check(!bookmark('抵达'), 'A disabled bookmark remained actionable');
      controller.modal.close();
      const enabledAgain = await owner.runtime.applyWorkspaceConfiguration({
        enabledIds: [importedId, companionId], order: owner.runtime.getPackConfiguration().order,
      }, true);
      check(enabledAgain.ok, enabledAgain.message);
      const editingExport = await owner.runtime.exportAuthorArchive(companionId, 'editing');
      const runtimeExport = await owner.runtime.exportAuthorArchive(companionId, 'runtime');
      const editingZip = await readArchive(new Blob([new Uint8Array(editingExport.bytes)]));
      const runtimeZip = await readArchive(new Blob([new Uint8Array(runtimeExport.bytes)]));
      check(editingZip.kind === 'editable' && runtimeZip.kind === 'runtime', 'Bookmark test produced the wrong archive types');
      const importedCompanion = await owner.runtime.registerEditableArchive(editingZip.prepared, '2');
      const storedRows = JSON.parse(localStorage.getItem(storageKey) ?? '[]') as { record: string }[];
      check(importedCompanion !== companionId && storedRows.some(row => row.record === companionId)
        && storedRows.every(row => row.record !== importedCompanion), 'An imported record inherited the original local bookmarks');
      check([...editingZip.prepared.files, ...runtimeZip.prepared.files].every(file => !file.path.includes('bookmark')),
        'An archive exposed the local bookmarks');
      const restarted = await open();
      windows.push(restarted);
      check(restarted.runtime.restoreAppliedWorkspace(), 'The restarted runtime did not restore the enabled sources');
      const restartRoot = document.body.appendChild(document.createElement('main'));
      const reopened = new Controller(restarted.runtime, restartRoot);
      try {
        openFiles(reopened.editor.createAuthorFileActions(), restarted.runtime, companionId);
        await wait(() => Boolean(bookmark(movedAgain) && bookmark('抵达')), 'Bookmarks did not return in a fresh runtime after re-enable');
        bookmark(movedAgain)!.click();
        await wait(() => get<HTMLTextAreaElement>('[data-working-text]')?.value === '原资料续写',
          'The fresh runtime did not open the saved replacement bookmark');
      } finally { reopened.destroy(); restartRoot.remove(); }
    } finally { controller.destroy(); root.remove(); }

    const beforeDamage = await owner.runtime.previewAuthorFilePack(importedId);
    const annotationsFile = beforeDamage.files.find(file => file.path === annotations)!;
    const noteFile = beforeDamage.files.find(file => file.path === to)!;
    const damageRoot = await owner.runtime.saveAuthorFilePack(beforeDamage, { expected: beforeDamage.root!, files: [
      { path: annotations, expectedFileRevision: annotationsFile.fileRevision,
        file: { path: annotations, kind: 'json', bytes: new Blob(['{"formatVersion":99,"entries":[]}']) } },
      { path: to, expectedFileRevision: noteFile.fileRevision, file: null },
    ] });
    const damaged = await readOrganization(await owner.runtime.previewAuthorFilePack(importedId));
    check(damaged.stories.some(story => story.address.id === storyId)
      && damaged.diagnostics.some(issue => issue.includes(annotations) && issue.includes('格式'))
      && damaged.diagnostics.some(issue => issue.includes(assoc) && issue.includes(to))
      && damaged.groups.find(item => item.path === group)?.members[1].resolved === undefined,
    'Broken author files and dangling links hid healthy declarations or lacked addresses');
    openFiles(controls, owner.runtime, importedId);
    await wait(() => Boolean(get('[data-group-select]')), 'No groups after reopening the damaged project');
    get('[data-author-reload]').click();
    await wait(() => owner.runtime.workingCopies.authorHead(importedId) === damageRoot.head
      && Boolean(get('[data-group-select]')), 'Did not read the latest saved group members');
    select('[data-group-select]', group);
    check(!get('[data-org-action="group-open"][data-org-value="1"]')
      && get('[data-author-group-fields]').textContent?.includes(to), 'Missing member did not show its saved address');
    get('[data-org-action="group-remove"][data-org-value="1"]').click();
    await wait(() => groupFeedback().includes('已提交') && !get('[data-author-group-fields]').inert, 'Could not remove the broken member');
    check((await json(await owner.runtime.previewAuthorFilePack(importedId), group)).members.length === 1,
      'Removing a member did not update the group');
    const confirm = window.confirm;
    window.confirm = () => true;
    try {
      select('[data-group-select]', reviewGroup);
      await groupWrite('group-delete');
    } finally { window.confirm = confirm; }
    const withoutGroup = await owner.runtime.previewAuthorFilePack(importedId);
    check(!withoutGroup.files.some(file => file.path === reviewGroup) && withoutGroup.files.some(file => file.path === unaffected)
      && withoutGroup.files.some(file => file.path === storyPath), 'Deleting a group deleted a member file');
  } finally {
    modal.close();
    modal.dispose();
    for (const { runtime, store } of windows) { runtime.dispose(); await store.close(); }
  }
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
      import { createRuntimeUiHost } from './src/arona-clicker/runtime/runtime-ui-host';
      import { createRuntimeUiReadModel } from './src/arona-clicker/runtime/runtime-ui-read-model';
      import { createGameCommands } from './src/arona-clicker/runtime/runtime-commands';
      import { changeWorkingDefinitions, createWorkingDefinitionFile, removeWorkingDefinitionFile, workingDefinitionFiles } from './src/data-services/datapack/working-definitions';
      import { readWorkingProject, workingFileText } from './src/data-services/datapack/working-copy';
      import { createAuthoringProjectIndex } from './src/data-services/authoring/authoring-project-index';
      import { readAuthorOrganization } from './src/data-services/datapack/author-organization';
      import { openPackWorkingFiles } from './src/ui/workspace/pack-working-files';
      import { ModalManager } from './src/ui/interaction/modal';
      import { UIController } from './src/ui/controller/controller';
      import { applyContentChange, planContentChange } from './src/data-services/authoring/content-change-plan';
      import { prepareLibraryImport } from './src/data-services/datapack/pack-editable-archive';
      import { discardLegacyAuthoringDrafts } from './src/ui/utilities/legacy-authoring';
      import JSZip from 'jszip';
      let phase = 'workbench reload';
      let posted = false;
      const report = body => {
        if (posted) return Promise.resolve();
        posted = true;
        return fetch('/result', { method: 'POST', body });
      };
      const fail = error => report(phase + ': ' + String(error?.stack ?? error));
      window.addEventListener('unhandledrejection', event => { void fail(event.reason); });
      window.addEventListener('error', event => { if (event.error) void fail(event.error); });
      try {
        if (${process.env.ARONA_TEST_PACK_AUTHORITY === '1'}) {
          phase = 'NEO scope and real browser storage';
          const scopeStore = new IndexedDbPackSnapshotStore('authority-scope');
          const scopeLibrary = new PackageLibrary({bundled:[],enabledBundleIds:[],retiredBundleIds:[]});
          const scope = new AronaClickerRuntime({packageLibrary:scopeLibrary});
          try {
            await scope.restorePackManager(scopeStore);
            const storyId='scene:story:arrival', entryId='scene:activestory:arrival', nextId='scene:story:changed';
            const story={id:storyId,name:'Arrival',startContext:{type:'area',areaId:'scene:area:arrival'},nodes:[]};
            const entry={id:entryId,storyId,availableInits:[],triggerCondition:{type:'AND',conditions:[]},activation:{kind:'active'}};
            const target=await scope.createEmptyAuthorEditingPack({modId:'scene',versionId:'1'});
            const copy=await scope.openAuthoringWorkingView(target.packRecordId);
            await scope.workingCopies.flush(scope.workingCopies.writeFrom(copy,[
              {path:'story.json',create:true,text:JSON.stringify({stories:[story]})},
              {path:'entry.json',create:true,text:JSON.stringify({activeStories:[entry]})},
            ]));
            scope.registerParsedPack({manifest:{modName:'scene',name:'Scene',version:'stock',dependencies:[]},
              datapack:{modName:'scene',name:'Scene',version:'stock',inits:[],areas:[],spots:[],enhancements:[],activeStories:[entry],passiveStories:[],stories:[story],items:[],funcletDefs:[],characters:[]},
              images:[],jsonFileCount:1,ignoredCount:0},'scene@stock');
            scopeLibrary.setEnabled('scene@stock',true);
            for(const [versionId,path] of [['dev2','enhancements/enhancements.json'],['123','content.json']]){
              const bad=await scope.createEmptyAuthorEditingPack({modId:'scene',versionId});
              const draft=await scope.openAuthoringWorkingView(bad.packRecordId);
              await scope.workingCopies.flush(scope.workingCopies.writeFrom(draft,[{path,create:true,text:'{invalid'}]));
            }
            const opened=await scope.openWorkingContentQuery([],undefined,target.packRecordId);
            if(opened.kind!=='ready')throw new Error(opened.reason);
            const declaration=opened.query.declaration(target.packRecordId,{table:'stories',key:storyId});
            if(declaration.status!=='ok'||declaration.value.status!=='unique')throw new Error('Missing target');
            const plan=planContentChange(scope.workingCopies,opened.query,{kind:'rename-story',occurrence:declaration.value.rows[0].at,newKey:nextId});
            if(plan.status!=='ready')throw new Error(JSON.stringify(plan));
            await scope.workingCopies.flush(applyContentChange(scope.workingCopies,plan));
            const saved=await scope.previewAuthorFilePack(target.packRecordId);
            if(!(await saved.files.find(file=>file.path==='entry.json').bytes.text()).includes(nextId)
              ||scope.getPackConfiguration().enabledIds.join()!=='scene@stock')throw new Error('Scoped rename was not stored in the target');
          } finally {scope.dispose();await scopeStore.close();}
          phase = 'real browser local copy deletion';
          const authorityStore=new IndexedDbPackSnapshotStore('authority-browser');
          const runtime=new AronaClickerRuntime();
          try {
            await runtime.restorePackManager(authorityStore);
            const base=runtime.getPackCatalog().entries.find(entry=>entry.modName==='base');
            const fork=await runtime.createAuthorEditingPack(base.id,'authority-edit');
            const importedDraft=await runtime.createAuthorEditingPack(base.id,'authority-import');
            if(!fork.ok||!importedDraft.ok)throw new Error('Cannot create isolated editing copies');
            const converted=await runtime.convertAuthorPackToNormal(fork.packRecordId);
            if(!converted.ok||!converted.packRecordId)throw new Error(converted.message);
            const archive=await runtime.exportAuthorArchive(importedDraft.packRecordId,'runtime');
            const importedId=await runtime.registerZipSource(await preparePackImport(new Blob([new Uint8Array(archive.bytes)])));
            if((await runtime.reviewPackRemoval(importedId)).allowed||(await runtime.reviewPackRemoval(base.id)).allowed)throw new Error('Original source incorrectly removable');
            for(const id of [converted.packRecordId,fork.packRecordId]){
              const review=await runtime.reviewPackRemoval(id);
              if(!review.allowed)throw new Error(review.reason);
              if(!await authorityStore.readAuthorPack(id))throw new Error('Review performed deletion');
              await runtime.removePackFromDirectory(id,{expectedToken:review.token});
              if(await authorityStore.readAuthorPack(id))throw new Error('Deleted record remains in durable store');
            }
            const reopenedStore=new IndexedDbPackSnapshotStore('authority-browser');
            const reopenedRuntime=new AronaClickerRuntime();
            try{
              await reopenedRuntime.restorePackManager(reopenedStore);
              const entries=reopenedRuntime.getPackCatalog().entries;
              if(entries.some(row=>row.id===converted.packRecordId||row.id===fork.packRecordId)
                ||!entries.some(row=>row.id===base.id)||!entries.some(row=>row.id===importedId)||!entries.some(row=>row.id===importedDraft.packRecordId))throw new Error('Reload changed protected records');
            }finally{reopenedRuntime.dispose();await reopenedStore.close();}
          }finally{runtime.dispose();await authorityStore.close();}
          await report(['passed','Scoped rename and durable local copy deletion in Chromium IndexedDB'].join(String.fromCharCode(10)));
        } else {
        const marker = 'workbench-reload-acceptance';
        const savedTabs = sessionStorage.getItem(marker);
        const browseRuntime = new AronaClickerRuntime();
        const browseRoot = document.body.appendChild(document.createElement('main'));
        browseRuntime.applyEnabledPacks();
        const browserController = new UIController(browseRuntime, browseRoot);
        const clickWorkbench = selector => {
          const button = browseRoot.querySelector(selector);
          if (!button) throw new Error('Workbench control missing: ' + selector);
          button.click();
        };
        try {
          if (savedTabs) browserController.restoreStartupSurface();
          else browserController.openStoryEditor(true);
          if (!savedTabs) {
            const base = browseRuntime.getPackCatalog().entries.find(pack => pack.modName === 'base');
            clickWorkbench('[data-editor-work-type="pack-management"]');
            clickWorkbench('[data-pack-select="' + base.id + '"]');
            clickWorkbench('[data-editor-pack-record]');
            const record = browserController.browseInstances.active;
            if (record?.target?.view !== 'record') throw new Error('Pack record failed to occupy the blank tab');
            if (!browserController.storyEditor.openFromExplorer({kind:'story', id:'base:story:abydos_daily_committee'}, '')) {
              throw new Error('Could not open Story before reload');
            }
            const story = browserController.browseInstances.activeId;
            clickWorkbench('[data-editor-work-type="pack-management"]');
            const home = browserController.browseInstances.active;
            clickWorkbench('[data-pack-select="' + base.id + '"]');
            sessionStorage.setItem(marker, JSON.stringify([record.id, story, home.id]));
          } else {
            sessionStorage.removeItem(marker);
            const { instances, activeBrowseInstanceId } = browserController.browseInstances.snapshot();
            const [record, story, home] = JSON.parse(savedTabs);
            if (instances.map(instance => instance.id).join() !== [record, story, home].join() || activeBrowseInstanceId !== home
              || browserController.activePackManagementSelection()?.selectedPackId !== null) {
              throw new Error('Reload changed durable tab order, active blank or retained a preview');
            }
            if (!browserController.activateEditorBrowseInstance(story)
              || browserController.storyEditor.state.target?.id !== 'base:story:abydos_daily_committee'
              || !browseRoot.querySelector('[data-editor-start-context]')) throw new Error('Reload lost Story content');
            clickWorkbench('[data-editor-workspace-action="activate"][data-editor-instance="' + record + '"]');
            if (!browseRoot.querySelector('[data-pack-work-state]')) throw new Error('Restored record did not read the pack library');
          }
        } finally {
          browserController.destroy();
          browseRuntime.dispose();
          browseRoot.remove();
          if (savedTabs) localStorage.removeItem('arona-clicker.workbench-descriptions');
        }
        if (!savedTabs) await new Promise(() => location.reload());
        phase = 'bundled Base references';
        const baseStore = new IndexedDbPackSnapshotStore('bundled-base-references');
        try {
          const runtime = new AronaClickerRuntime();
          await runtime.restorePackManager(baseStore);
          const base = runtime.getPackCatalog().entries.find(entry => entry.modName === 'base');
          if (!base) throw new Error('Bundled base pack is missing');
          const fork = await runtime.createAuthorEditingPack(base.packRecordId ?? base.id, '1.0.3-author-test');
          if (!fork.ok || !fork.packRecordId) throw new Error(fork.message);
          const copy = await runtime.openAuthoringWorkingView(fork.packRecordId);
          const project = await readWorkingProject(copy);
          const index = createAuthoringProjectIndex([{ recordId: fork.packRecordId, revision: copy.revision, label: 'base', project }]);
          const issues = index?.referenceDiagnostics();
          if (!issues || project.status !== 'complete' || issues.length) {
            throw new Error(JSON.stringify([project.diagnostics, issues?.map(issue => issue.reference)]));
          }
          const exported = await runtime.exportAuthorArchive(fork.packRecordId, 'runtime');
          if (!exported.bytes.length) throw new Error('The initial author revision must be exportable without edits');
          runtime.dispose();
        } finally {
          await baseStore.close();
        }
        phase = 'scoped package settings';
        const scopeStore = new IndexedDbPackSnapshotStore('pack-scope-ui');
        const scopeRuntime = new AronaClickerRuntime();
        const root = document.body.appendChild(document.createElement('main'));
        let controller;
        try {
          await scopeRuntime.restorePackManager(scopeStore);
          await scopeRuntime.workingCopies.restore(scopeStore);
          scopeRuntime.applyEnabledPacks();
          const catalog = scopeRuntime.getPackCatalog().entries;
          const base = catalog.find(entry => entry.modName === 'base');
          const optional = catalog.find(entry => entry.modName === 'gameplay-b');
          if (!base || !optional) throw new Error('Missing built-in test packs');
          const spot = scopeRuntime.getPackRecord(optional.id)?.datapack.spots[0];
          if (!spot) throw new Error('Optional pack must provide a Spot');
          const fork = await scopeRuntime.createAuthorEditingPack(optional.id, 'scope-test');
          const id = fork.packRecordId;
          if (!fork.ok || !id) throw new Error(fork.message);
          controller = new UIController(scopeRuntime, root);
          const target = { kind: 'spot', id: spot.id };
          const request = { origin: 'instance-link', sourceKey: 'pack:' + id,
            resource: { providerKey: 'world', kind: 'spot', id: spot.id, resourceKey: 'spot:' + spot.id } };
          const fromFork = () => controller.openWorldResource(target, true, 'pack:' + id);
          if (fromFork()) throw new Error('A registered but inactive author pack was visible in World');
          const plan = { enabledIds: [base.id, id], order: scopeRuntime.getPackConfiguration().order };
          const first = await scopeRuntime.applyWorkspaceConfiguration(plan, true);
          if (!first.ok) throw new Error(first.message);
          const loadedRevision = scopeRuntime.getRunningPackRevision();
          const preview = scopeRuntime.previewAuthorFilePack.bind(scopeRuntime);
          let returnPreview;
          scopeRuntime.previewAuthorFilePack = async recordId => {
            const snapshot = await preview(recordId);
            await new Promise(resolve => { returnPreview = resolve; });
            return snapshot;
          };
          const lateRead = scopeRuntime.openAuthoringWorkingView(id, () =>
            loadedRevision === scopeRuntime.getRunningPackRevision() && scopeRuntime.getRunningPackId('gameplay-b') === id)
            .then(() => false, () => true);
          while (!returnPreview) await new Promise(resolve => setTimeout(resolve, 5));
          const stopped = await scopeRuntime.applyWorkspaceConfiguration({ ...plan, enabledIds: [base.id] }, true);
          const restarted = await scopeRuntime.applyWorkspaceConfiguration(plan, true);
          scopeRuntime.previewAuthorFilePack = preview;
          returnPreview();
          if (!stopped.ok || !restarted.ok || !await lateRead || scopeRuntime.workingCopies.owns(id)) {
            throw new Error('A read from an earlier activation of the same record attached to the workbench');
          }
          if (!fromFork()) throw new Error('Enabling the author pack did not expose its Spot');
          for (let i = 0; i < 30 && !root.querySelector('[data-ias-working-fields] input'); i++) {
            await new Promise(resolve => setTimeout(resolve, 20));
          }
          const oldInput = root.querySelector('[data-ias-working-fields] input');
          if (!oldInput) throw new Error('An enabled source did not expose editable fields');
          const oldCopy = scopeRuntime.workingCopies.get(id);
          const disabled = await scopeRuntime.applyWorkspaceConfiguration({ ...plan, enabledIds: [base.id] }, true);
          controller.render();
          oldInput.value = 'stale input';
          oldInput.dispatchEvent(new Event('input', { bubbles: true }));
          if (!disabled.ok || fromFork() || controller.dispatchEditorResource(request)
            || scopeRuntime.workingCopies.get(id) !== oldCopy || !root.textContent.includes('数据包当前不可用')) {
            throw new Error('An inactive source still exposed editing or a stale navigation action');
          }
          const manage = root.querySelector('[data-editor-work-type="pack-management"]');
          manage?.click();
          const pick = [...root.querySelectorAll('[data-pack-select]')].find(button => button.dataset.packSelect === id);
          pick?.click();
          const inspector = root.querySelector('[data-pack-work-state="' + id + '"] [data-pack-work-details] p');
          for (let i = 0; i < 30 && !inspector?.textContent; i++) await new Promise(resolve => setTimeout(resolve, 20));
          if (!inspector?.textContent.includes('历史最近成功运行 r0') || !inspector.textContent.includes('当前未装载')) {
            throw new Error('The inspector omitted the stopped pack’s persisted run');
          }
          const record = scopeRuntime.getPackCatalog().entries.find(entry => entry.id === id);
          const digests = [record?.contentDigest, record?.sourceDigest];
          const integrity = root.querySelector('[data-pack-integrity]');
          if (digests.some(value => !value) || !integrity || integrity.open
            || digests.some(value => root.innerText.includes(value))) {
            throw new Error('Data pack digests must be absent from the ordinary editor view');
          }
          integrity.querySelector('summary').click();
          const fullDigests = [...integrity.querySelectorAll('code')].map(code => code.textContent);
          if (!integrity.open || digests.some((value, index) => fullDigests[index] !== value)) {
            throw new Error('Explicit verification omitted the record or fork-source digest');
          }
          integrity.querySelector('summary').click();
          root.querySelector('[data-pack-working-files]')?.click();
          for (let i = 0; i < 30 && !document.querySelector('[data-working-text]'); i++) {
            await new Promise(resolve => setTimeout(resolve, 20));
          }
          if (!document.querySelector('[data-working-text]') || scopeRuntime.getRunningPackId('gameplay-b')) {
            throw new Error('Management must open the inactive pack without loading its services');
          }
          controller.modal.close();
          const readState = async () => (await scopeRuntime.readPackWorkStates([id]))[0];
          const copy = scopeRuntime.workingCopies.get(id);
          const row = (await readWorkingProject(copy)).definitions.find(row => row.table === 'spots' && row.value.id === spot.id);
          const path = row.source.path;
          const idText = row.value.id;
          const files = name => {
            const document = JSON.parse(workingFileText(copy, copy.baseline.find(file => file.path === path)));
            document.spots.find(spot => spot.id === idText).name = name;
            return [{ path, text: JSON.stringify(document) }];
          };
          const edited = scopeRuntime.workingCopies.write(id, copy.revision, files('0494 first run'));
          const editing = await readState();
          if (!editing.hasUnsavedInput || editing.savedRevision !== 0 || editing.lastSuccessfulRevision !== 0 || editing.running) {
            throw new Error('The active edit, stored baseline and past run were not distinguished');
          }
          const forRelease = await scopeRuntime.savePackWorkForRelease(id, scopeRuntime.workingCopies.workingStamp(edited));
          if (forRelease.savedRevision !== 1 || (await readState()).hasUnsavedInput) throw new Error('Hard save did not update the work state');
          const run = await scopeRuntime.applyWorkspaceConfiguration(plan, true);
          const loadedName = scopeRuntime.registry.spots.get(idText)?.name;
          if (!run.ok || loadedName !== '0494 first run') throw new Error('Saved content did not run: ' + run.message + ' / ' + loadedName);
          const newer = scopeRuntime.workingCopies.write(id, edited.revision, files('0494 saved but untested'));
          await scopeRuntime.workingCopies.flush(newer);
          const pending = scopeRuntime.workingCopies.write(id, newer.revision, [], [{
            path, table: 'spots', id: idText, field: 'name', baseRevision: newer.revision,
            original: JSON.stringify('0494 saved but untested'), raw: 'not a JSON string',
          }]);
          await scopeRuntime.workingCopies.flush(pending);
          const saved = await readState();
          if (saved.savedRevision !== 2 || saved.lastSuccessfulRevision !== 1 || saved.hasUnsavedInput
            || saved.pendingInputCount !== 1 || saved.savedPendingInputCount !== 1) {
            throw new Error('Persisting recovery moved the saved file or running revision');
          }
          const failed = await scopeRuntime.applyWorkspaceConfiguration(plan, true);
          if (failed.ok || !failed.message.includes(path) || !failed.message.includes(idText + '.name')
            || scopeRuntime.registry.spots.get(idText)?.name !== '0494 first run') throw new Error('Invalid recovery replaced a successful run');
          const stoppedForRelease = await scopeRuntime.applyWorkspaceConfiguration({ ...plan, enabledIds: [base.id] }, true);
          if (!stoppedForRelease.ok || (await readState()).lastSuccessfulRevision !== 1) throw new Error('Deactivation lost the past author revision');
          const peerStore = new IndexedDbPackSnapshotStore('pack-scope-ui');
          const peer = new AronaClickerRuntime();
          try {
            await peer.restorePackManager(peerStore);
            const reopened = await peer.openAuthoringWorkingView(id);
            if (reopened.fieldInputs?.[0]?.raw !== 'not a JSON string') throw new Error('Reopen lost stored recovery');
          } finally {
            peer.dispose();
            await peerStore.close();
          }

          const flush = scopeRuntime.workingCopies.flush.bind(scopeRuntime.workingCopies);
          const commit = scopeStore.commitAuthorAction.bind(scopeStore);
          let releaseAutosave;
          const autosaveGate = new Promise(resolve => { releaseAutosave = resolve; });
          scopeStore.commitAuthorAction = async (recordId, change) => {
            if (recordId === id) await autosaveGate;
            return commit(recordId, change);
          };
          const unsaved = scopeRuntime.workingCopies.write(id, pending.revision, files('0494 unsaved'), []);
          controller.render();
          const find = async selector => {
            for (let i = 0; i < 60; i++) {
              const node = document.querySelector(selector);
              if (node) return node;
              await new Promise(resolve => setTimeout(resolve, 15));
            }
            throw new Error('Missing UI control: ' + selector);
          };
          let exported;
          const exportArchive = scopeRuntime.exportAuthorArchive.bind(scopeRuntime);
          scopeRuntime.exportAuthorArchive = async (...args) => exported = await exportArchive(...args);
          try {
            (await find('[data-pack-export-runtime]')).click();
            const chooseSaved = await find('[data-modal-action="release-saved"]');
            if (!document.querySelector('[data-modal-action="release-save"]')) throw new Error('Unsaved input lacked the save option');
            chooseSaved.parentElement.querySelector('.modal-close').click();
            if (exported || !(await readState()).hasUnsavedInput) throw new Error('Cancellation consumed pending edits');
            (await find('[data-pack-export-runtime]')).click();
            (await find('[data-modal-action="release-saved"]')).click();
            for (let i = 0; i < 60 && !exported; i++) await new Promise(resolve => setTimeout(resolve, 15));
            if (exported?.savedRevision !== 2 || (await readState()).lastSuccessfulRevision !== 1
              || !(await readState()).hasUnsavedInput) throw new Error('Release changed the active editor or running revision');
            if ((await scopeStore.readAuthorRecovery(id))[0]?.rawInput !== 'not a JSON string') throw new Error('Release discarded stored recovery');
            const report = await find('[data-pack-release-report]');
            if (!report.textContent.includes('gameplay-b@scope-test') || !report.textContent.includes('r2')) {
              throw new Error('The release modal omitted the fixed target identity');
            }
            const fixedInputs = exported.report.inputs.filter(row => row.contentDigest);
            if (!fixedInputs.length || !report.textContent.includes('固定来源')
              || fixedInputs.some(row => report.textContent.includes(row.contentDigest))) {
              throw new Error('The release report must retain fixed inputs without printing any digest');
            }
            const zip = await JSZip.loadAsync(exported.bytes);
            const bytes = await zip.file(path)?.async('string');
            if (!bytes?.includes('0494 saved but untested') || bytes.includes('0494 unsaved')) throw new Error('ZIP used the wrong author input');
          } finally {
            scopeRuntime.exportAuthorArchive = exportArchive;
            scopeStore.commitAuthorAction = commit;
            releaseAutosave();
          }
          await flush(unsaved);
          const staleRelease = await exportArchive(id, 'runtime', { savedRevision: 2, savedStamp: saved.savedStamp }).then(() => false,
            error => /修订已变化/.test(String(error)));
          if (!staleRelease) throw new Error('A stale release confirmation silently selected a newer revision');
          if (!exported.bytes.length || scopeRuntime.getRunningPackId('gameplay-b')) {
            throw new Error('An inactive pack export changed the running scope');
          }
          const imported = await scopeRuntime.registerZipSource(await preparePackImport(new Blob([exported.bytes])));
          controller.modal.close();
          controller.closeEditorWorkspace();
          controller.navigateToService('datapack');
          const draft = controller.packConfiguration.read();
          if (!draft || controller.packConfiguration.move(draft.revision, scopeRuntime.getPackCatalog().entries,
            imported, true, 1) !== 'moved') throw new Error('Could not stage Settings enablement');
          if (scopeRuntime.getRunningPackId('gameplay-b')) throw new Error('A Settings draft changed the running scope');
          controller.render();
          root.querySelector('[data-pack-apply]')?.click();
          await find('[data-modal-action="apply-datapack"]');
          const summary = await find('[data-pack-application-states] li');
          const planned = root.ownerDocument.querySelector('[data-pack-application-summary]');
          if (!summary.parentElement.textContent.includes('将启用') || !planned?.textContent.includes('接着当前进度')) {
            throw new Error('Apply review omitted the added package or progress outcome');
          }
          document.querySelector('[data-modal-action="apply-datapack"]')?.click();
          for (let i = 0; i < 60 && scopeRuntime.getRunningPackId('gameplay-b') !== imported; i++) {
            await new Promise(resolve => setTimeout(resolve, 20));
          }
          if (scopeRuntime.getRunningPackId('gameplay-b') !== imported || scopeRuntime.isPackInteractionBlocked()) {
            throw new Error('Settings Apply did not publish the regular pack');
          }
        } finally {
          controller?.destroy();
          root.remove();
          scopeRuntime.dispose();
          await scopeStore.close();
        }
        phase = 'World device preset';
        const presetStore = new IndexedDbPackSnapshotStore('device-preset-browser');
        const presetRuntime = new AronaClickerRuntime();
        const presetRoot = document.body.appendChild(document.createElement('main'));
        let presetController;
        try {
          await presetRuntime.restorePackManager(presetStore);
          await presetRuntime.workingCopies.restore(presetStore);
          presetRuntime.applyEnabledPacks();
          const base = presetRuntime.getPackCatalog().entries.find(entry => entry.modName === 'base');
          const fork = await presetRuntime.createAuthorEditingPack(base.id,'device-preset-test');
          if (!fork.ok || !fork.packRecordId) throw new Error(fork.message);
          const rid = fork.packRecordId;
          const result = await presetRuntime.applyWorkspaceConfiguration({
            enabledIds:[rid],order:presetRuntime.getPackConfiguration().order,
          },true);
          if (!result.ok) throw new Error(result.message);
          presetController = new UIController(presetRuntime,presetRoot);
          if (!presetController.openWorldResource({kind:'spot',id:'base:spot:credit_printer'},true,'pack:'+rid)) throw new Error('could not open preset World source');
          const wait = async (selector,condition=(element)=>Boolean(element)) => {
            for (let i=0;i<100;i++) {
              presetController.flushUIUpdates();
              const node = document.querySelector(selector);
              if (condition(node)) return node;
              await new Promise(resolve=>setTimeout(resolve,15));
            }
            throw new Error('missing preset control: '+selector+' / '+presetRoot.textContent.slice(-600)+' / '+(document.querySelector('[data-working-init-error]')?.textContent ?? ''));
          };
          const change = async (selector,value) => {
            const field = await wait(selector,node=>node && (node.tagName!=='SELECT'
              || [...node.options].some(option=>option.value===value)&&!node.disabled));
            field.value = value;
            if (field.value!==value) throw new Error('could not select '+value+' in '+selector);
            field.dispatchEvent(new Event(field.tagName==='SELECT'?'change':'input',{bubbles:true}));
          };
          const fill = async () => {
            (await wait('[data-working-init-action="create"]')).click();
            await change('[data-device-preset-mode]','device');
            await change('[data-working-init-id]','browser_press');
            await change('[data-working-init-name]','验收制票机');
            await change('[data-working-init-description]','普通流程生成');
            await change('[data-device-yield]','base:resource:credit');
          };
          const before = (await presetStore.readAuthorPack(rid)).head;
          await fill();
          (await wait('[data-modal-action="preview-device-preset"]')).click();
          await wait('[data-device-preview-result]',node=>node?.textContent.includes('world/spots/base%3Aspot%3Abrowser_press.json'));
          await change('[data-device-yield-amount]','2');
          if (!(await wait('[data-modal-action="commit-working-init"]')).disabled) throw new Error('changed input retained stale preview');
          presetController.modal.close();
          if ((await presetStore.readAuthorPack(rid)).head!==before) throw new Error('cancelled preset wrote disk');
          await fill();
          (await wait('[data-modal-action="preview-device-preset"]')).click();
          (await wait('[data-modal-action="commit-working-init"]',node=>node && !node.disabled)).click();
          for (let i=0;i<100 && (await presetStore.readAuthorPack(rid)).head===before;i++) await new Promise(resolve=>setTimeout(resolve,15));
          const file = await presetStore.readAuthorFile(rid,'world/spots/base%3Aspot%3Abrowser_press.json',before+1);
          const spot = file && JSON.parse(await file.bytes.text()).spots[0];
          if (!spot || spot.description!=='普通流程生成' || spot.functionalities[0]?.amountPerLevel!==1
            || spot.purchaseOptions[0]?.costs?.length!==0) throw new Error('confirmed ordinary spot bytes not committed');
        } finally {
          presetController?.destroy();
          presetRoot.remove();
          presetRuntime.dispose();
          await presetStore.close();
        }
        phase = 'organization and cross-instance bookmarks';
        await (${exerciseOrganization.toString()})(IndexedDbPackSnapshotStore, PackageLibrary, AronaClickerRuntime, openPackWorkingFiles, ModalManager, createWorkingDefinitionFile, prepareLibraryImport, UIController, readAuthorOrganization);
        phase = 'Markdown files';
        await (${exerciseMarkdown.toString()})(IndexedDbPackSnapshotStore, PackageLibrary, AronaClickerRuntime, openPackWorkingFiles, ModalManager, prepareLibraryImport, UIController);
        phase = 'package release';
        await (${exerciseRelease.toString()})(IndexedDbPackSnapshotStore, PackageLibrary, AronaClickerRuntime, prepareLibraryImport);
        phase = 'real IndexedDB storage';
        await (${exerciseStorage.toString()})(IndexedDbPackSnapshotStore, PackageLibrary);
        phase = 'ZIP import dialog';
        const evidence = await (${exerciseImport.toString()})(IndexedDbPackSnapshotStore, PackageLibrary, AronaClickerRuntime, JSZip, preparePackImport, ImportExportService, changeWorkingDefinitions, workingDefinitionFiles, workingFileText, openPackWorkingFiles, ModalManager, prepareLibraryImport, discardLegacyAuthoringDrafts, createRuntimeUiHost, createRuntimeUiReadModel, createGameCommands);
        phase = 'large working project';
        const capacity = await (${exerciseCapacity.toString()})(IndexedDbPackSnapshotStore, PackageLibrary, AronaClickerRuntime, readWorkingProject, createWorkingDefinitionFile, removeWorkingDefinitionFile, changeWorkingDefinitions, openPackWorkingFiles, ModalManager);
        await report(['passed', evidence, capacity].join(String.fromCharCode(10)));
        }
      } catch (error) { await fail(error); }
    `, resolveDir: process.cwd() },
    bundle: true, format: 'esm', write: false, loader: { '.svg': 'text', '.css': 'empty' }, define: { 'import.meta.env.DEV': 'false' },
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
  const manual = chrome === 'manual';
  if (manual) console.info('Open the isolated IndexedDB test at http://127.0.0.1:' + address.port + '/');
  const browser = manual ? undefined : spawn(chrome!, ['--headless', '--disable-gpu', '--enable-logging=stderr', '--no-first-run', '--no-default-browser-check',
    `--user-data-dir=${profile}`, `http://127.0.0.1:${address.port}/`], { windowsHide: true, stdio: 'pipe' });
  browser?.stdout?.resume();
  browser?.stderr?.resume();
  browser?.once('error', error => finish(String(error)));
  browser?.once('exit', code => finish(`Chromium exited with ${code}`));
  const timeout = setTimeout(() => finish('Chromium did not report the IndexedDB result'), manual ? 180_000 : 30_000);
  try {
    const report = await result;
    expect(report).toMatch(/^passed\n/);
    console.info(report);
  }
  finally {
    clearTimeout(timeout);
    browser?.kill();
    server.closeAllConnections();
    server.close();
  }
}, chrome === 'manual' ? 190_000 : 40_000);
