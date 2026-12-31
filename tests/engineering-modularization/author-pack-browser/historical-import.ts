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

export async function exerciseHistoricalImport(Store: typeof IndexedDbPackSnapshotStore, Library: typeof PackageLibrary, Runtime: typeof AronaClickerRuntime) {
  function check(value: unknown, message: string): asserts value { if (!value) throw new Error(message); }
  async function rejects(work: Promise<unknown>, pattern: RegExp) {
    try { await work; } catch (error) { check(pattern.test(String(error)), String(error)); return; }
    throw new Error('Expected rejection: '+pattern);
  }
  async function open() {
    const store = new Store('historical-p02-import');
    const library = new Library({ bundled: [], enabledBundleIds: [], retiredBundleIds: [] });
    const runtime = new Runtime({packageLibrary:library});
    await library.restore(store);
    runtime.restoreAppliedWorkspace();
    return {store,library,runtime};
  }
  const {store,library,runtime}=await open();
  localStorage.setItem('acprogram_story_editor_drafts', 'p02-story-sentinel');
  localStorage.setItem('acprogram_runtime_editor_draft', 'p02-runtime-sentinel');
  await store.saveWorkingCopy({ originalId: 'unrelated-old', recordId: 'legacy-work', source: 'generated',
    baseline: [], changes: {}, revision: 0 }, null);
  const valid = await runtime.createEmptyAuthorEditingPack({modId:'historical-seed',versionId:'1'});
  check(valid.ok&&valid.packRecordId,valid.message);
  const enabledId=valid.packRecordId;
  const fork = await runtime.createEmptyAuthorEditingPack({modId:'historical-fork',versionId:'1'});
  check(fork.ok&&fork.packRecordId,fork.message);
  const forkId=fork.packRecordId;
  const existing = runtime.createEmptyEditingPack({ modId: 'p02-legacy', versionId: '1' });
  check(existing.ok && existing.packRecordId, existing.message);
  const legacyId = existing.packRecordId;
  await rejects(runtime.exportAuthorArchive(legacyId, 'runtime'), /尚未建立作者文件记录.*保存实际修改/);
  await rejects(runtime.exportAuthorArchive(legacyId, 'editing'), /尚未建立作者文件记录.*保存实际修改/);
  await library.persist();
  const before = (await store.load())!.directoryRevision;
  const preview = await library.previewAuthorFilePack(legacyId);
  check(!preview.root && preview.source.kind === 'generated-from-record' && !await store.readAuthorPack(legacyId)
    && (await store.load())?.directoryRevision === before, 'opening and closing preview initialized storage');
  const sibling = await open();
  const stale = await sibling.library.previewAuthorFilePack(legacyId);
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
    await rejects(library.saveAuthorFilePack(preview, commit), /QuotaExceededError/);
  } finally { IDBObjectStore.prototype.add = add; }
  check(!await store.readAuthorPack(legacyId) && !await store.readAuthorRevision(legacyId, 0)
    && (await store.load())?.directoryRevision === before, 'failed first save left a partial baseline');
  check((await library.saveAuthorFilePack(preview, commit)).head === 1, 'first save did not publish r0 and r1');
  await rejects(sibling.library.saveAuthorFilePack(stale, commit), /目录已|作者文件已/);
  const accepted = await runtime.applyWorkspaceConfiguration({enabledIds:[enabledId],order:library.configuration().order},true);
  check(accepted.ok,accepted.message);
  // Re-apply a saved r1 to prove the separate upgrade preserves the accepted revision.
  const view=await runtime.previewAuthorFilePack(enabledId);
  await runtime.saveAuthorFilePack(view,{expected:view.root!,files:[{path:'config/extras.json',expectedFileRevision:null,file:{path:'config/extras.json',kind:'json',bytes:new Blob(['{\"extras\":{}}'])}}]});
  const next=await runtime.applyWorkspaceConfiguration({enabledIds:[enabledId],order:library.configuration().order},true);
  check(next.ok,next.message);
  runtime.dispose();await store.close();
  await sibling.store.close();
  sibling.runtime.dispose();
  const restarted = await open();
  check((await restarted.store.loadWorkingCopies()).some(copy => copy.recordId === 'legacy-work')
    && localStorage.getItem('acprogram_story_editor_drafts') === 'p02-story-sentinel'
    && localStorage.getItem('acprogram_runtime_editor_draft') === 'p02-runtime-sentinel', 'P02 modified old working files or draft envelopes');
  const loaded = await restarted.library.previewAuthorFilePack(legacyId);
  check(loaded.root?.head === 1 && loaded.source.kind === 'generated-from-record'
    && await loaded.files.find(file => file.path === target.path)?.bytes.text() === '{first edit', 'generated pack did not reopen at r1');
  check((await restarted.store.readAuthorRevision(legacyId, 0))?.files.map(file => file.path).join() === 'datapack.json',
    'generated baseline r0 missing after restart');
  restarted.runtime.dispose();await restarted.store.close();
  const modern = new Store('historical-p02-import', undefined, undefined, undefined, true);
  const modernLibrary = new Library({ bundled: [], enabledBundleIds: [], retiredBundleIds: [] });
  const modernRuntime = new Runtime({ packageLibrary: modernLibrary });
  modernRuntime.retireLegacyAuthoring();
  await modernLibrary.restore(modern);
  await modernRuntime.workingCopies.restore(modern);
  localStorage.setItem('unrelated-player-data', 'keep');
  check(localStorage.getItem('acprogram_story_editor_drafts') === 'p02-story-sentinel'
    && localStorage.getItem('acprogram_runtime_editor_draft') === 'p02-runtime-sentinel'
    && localStorage.getItem('unrelated-player-data') === 'keep', 'old draft originals and unrelated player data must be untouched');
  const physical = await new Promise<unknown>((resolve, reject) => {
    const request = indexedDB.open('historical-p02-import');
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
  await rejects(modernRuntime.openPackWorkingCopy(forkId), /未正式采用|不可编辑|作者文件/);
  check(!modernRuntime.openEditingPack(legacyId).ok, 'runtime object editor still accepts a file-owned record');
  let acceptedLegacyPatch = false;
  try {
    modernLibrary.savePack({ ...modernLibrary.getPack(legacyId)!, contentDigest: 'legacy-patch' });
    acceptedLegacyPatch = true;
  } catch { /* The directory port must reject direct authoring writes. */ }
  check(!acceptedLegacyPatch, 'legacy object save bypassed author files');
  await rejects(modern.saveWorkingCopy({ originalId: 'old', recordId: forkId, source: 'generated',
    baseline: [], changes: {}, revision: 0 }, null), /已退出/);
  await rejects(new Store('historical-p02-import').load(), /VersionError|version/i);
  check((await modern.readAuthorPack(forkId))?.head === 0, 'v3 changed already-owned files');
  await modern.close();
  modernRuntime.dispose();
  return 'Generated record r0/r1 and synthetic historical v6→v7 migration';
}
