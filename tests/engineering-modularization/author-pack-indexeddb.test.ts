import { spawn } from 'node:child_process';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { build } from 'esbuild';
import { expect, it } from 'vitest';
import type { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import type { PackManagerSnapshot, StoredPack } from '../../src/data-services/datapack/pack-manager';
import type { PackageLibrary } from '../../src/data-services/datapack/package-library';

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
  check((await first.commitAuthorFiles('A', write('{broken'))).head === 1, 'file head did not advance');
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

const chrome = process.env.ARONA_TEST_CHROME;
it.skipIf(!chrome)('commits and reopens author file and directory revisions in Chromium IndexedDB', async () => {
  const bundle = await build({
    stdin: { contents: `
      import { IndexedDbPackSnapshotStore } from './src/data-services/datapack/pack-storage';
      import { PackageLibrary } from './src/data-services/datapack/package-library';
      try {
        await (${exerciseStorage.toString()})(IndexedDbPackSnapshotStore, PackageLibrary);
        await fetch('/result', { method: 'POST', body: 'passed' });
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
  const timeout = setTimeout(() => finish('Chromium did not report the IndexedDB result'), 20_000);
  try { expect(await result).toBe('passed'); }
  finally {
    clearTimeout(timeout);
    browser.kill();
    server.closeAllConnections();
    server.close();
  }
}, 30_000);
