import type { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';
import type { PackManagerSnapshot, StoredPack } from '../../../src/data-services/datapack/pack-manager';
import type { PackageLibrary } from '../../../src/data-services/datapack/package-library';

export async function exerciseStorage(Store: typeof IndexedDbPackSnapshotStore, Library: typeof PackageLibrary) {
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
  const first = Store.openGameLibrary('author-packs');
  const second = Store.openGameLibrary('author-packs');
  check(await first.load() === null, 'fresh product library is not empty');
  check((await first.loadWorkingCopies()).length===0, 'product library exposed legacy work copies');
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
  const reopened = Store.openGameLibrary('author-packs');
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

  const directories = [Store.openGameLibrary('library-cas'), Store.openGameLibrary('library-cas')];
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

