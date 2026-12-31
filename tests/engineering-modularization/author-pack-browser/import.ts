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

export async function exerciseImport(Store: typeof IndexedDbPackSnapshotStore, Library: typeof PackageLibrary,
  Runtime: typeof AronaClickerRuntime, Zip: typeof JSZip, prepare: typeof preparePackImport,
  Importer: typeof ImportExportService, change: typeof changeWorkingDefinitions, definitions: typeof workingDefinitionFiles,
  textOf: typeof workingFileText, openFiles: typeof openPackWorkingFiles, Modal: typeof ModalManager,
  readArchive: typeof prepareLibraryImport,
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
    const store = Store.openGameLibrary('p02-import');
    const library = new Library({ bundled: [], enabledBundleIds: [], retiredBundleIds: [] });
    const runtime = new Runtime({ packageLibrary: library });
    await library.restore(store);
    runtime.restoreAppliedWorkspace();
    return { store, library, runtime };
  }
  const { store, library, runtime } = await open();
  const spotId = 'p02-sample:spot:one';
  const fragment = JSON.stringify({ spots: [{ id:spotId,name:'Before',areaId:'p02-sample:area:one',description:'',purchaseOptions:[],tags:[] }] }) + '\n';
  const media = new Uint8Array([0, 241, 13, 255]);
  const zip = new Zip();
  zip.file('datapack.json', JSON.stringify({ formatVersion: 2, definitions: ['identity.json','world/spot.json','world/context.json'], order: { spots: [spotId], inits: ["p02-sample:init:one"], areas: ["p02-sample:area:one"] }, modName: 'p02-sample', name: 'Sample', version: '1' }));
  zip.file('identity.json', '{"name":"Sample","version":"1"}');
  zip.file('world/spot.json', fragment);
  zip.file('world/context.json', JSON.stringify({inits:[{id:'p02-sample:init:one',name:'World',description:'',defaultAreas:['p02-sample:area:one']}],areas:[{id:'p02-sample:area:one',initId:'p02-sample:init:one',name:'Area',description:'',defaultSpots:[spotId]}]}));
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
  const forkPreview = await library.previewAuthorFilePack(forkId);
  check(forkPreview.root?.head === 0 && forkPreview.source.originalRecordId === sourceId, 'fork r0 missing its source');
  check(await forkPreview.files.find(file => file.path === 'world/spot.json')?.bytes.text() === fragment, 'unchanged shard was rewritten');
  check(JSON.parse(await forkPreview.files.find(file => file.path === 'datapack.json')!.bytes.text()).version === '1-dev'
    && JSON.parse(await forkPreview.files.find(file => file.path === 'identity.json')!.bytes.text()).version === '1',
    'fork did not isolate identity changes to the current manifest');
  const review = await runtime.createAuthorEditingPack(sourceId, '1-review');
  check(review.ok && review.packRecordId && review.packRecordId !== forkId
    && (await store.readAuthorPack(review.packRecordId))?.head === 0, 'same ModId editing variants share a root');
  await rejects(runtime.openAuthoringWorkingView(review.packRecordId), /未正式采用/);
  // A valid copied pack can obtain an editor lease; after switching to review
  // and removing it, its old copy must no longer be able to publish.
  const validDuplicate = await runtime.createAuthorEditingPack(sourceId, '1-copy-valid');
  check(validDuplicate.ok && validDuplicate.packRecordId, validDuplicate.message);
  const validId = validDuplicate.packRecordId;
  const activateCopy = await runtime.applyWorkspaceConfiguration({ enabledIds: [validId], order: library.configuration().order }, true);
  check(activateCopy.ok, activateCopy.message);
  const validView = await runtime.openAuthoringWorkingView(validId);
  await runtime.workingCopies.flush(runtime.workingCopies.edit(validId, 'world/spot.json', fragment+'\n'));

  const adoptedReview = await runtime.applyWorkspaceConfiguration({ enabledIds: [review.packRecordId], order: library.configuration().order }, true);
  check(adoptedReview.ok, adoptedReview.message);
  await runtime.removePackFromDirectory(validId);
  await rejects(runtime.workingCopies.flush(validView), /会话已关闭/);
  check(!await store.readAuthorPack(validId), 'removed copied pack retained author root');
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
  runtime.dispose(); await store.close();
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
  const controls = { modal, refresh() {}, toast(message: string) { throw new Error(message); },  blocked:()=>false, prepareNavigation:()=>()=>true, editorOpen:()=>false, markdownProvider:()=>undefined, openResource:()=>false, openDeclaration:()=>false };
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
  await rejects(restarted.runtime.openAuthoringWorkingView(duplicatedId), /未正式采用/);
  check(!(await restarted.runtime.applyWorkspaceConfiguration({ enabledIds: [duplicatedId], order: restarted.library.configuration().order }, true)).ok, 'broken copy should not be adopted');
  await restarted.runtime.removePackFromDirectory(duplicatedId);
  check(!await restarted.store.readAuthorPack(duplicatedId) && (await restarted.store.readAuthorPack(batch.recordId))?.head === 7,
    'copy/delete changed its source');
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
      await peer.library.saveAuthorFilePack(preview, { expected: preview.root!,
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
  return `${sourceId} r0 | 1-dev ${forkId} r0 | 1-review ${review.packRecordId} r0→r7 | empty ${empty.packRecordId} applied r0 then r1 | ${companionId} disabled after publication`;
}

