import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { build } from 'esbuild';
import { expect, it } from 'vitest';

const chrome = process.env.ARONA_TEST_CHROME;
const fixture = `
      import { createAppRuntimeWithLibrary, DEFAULT_INIT_ID } from './src/app/runtime-bootstrap';
      import { IndexedDbPackSnapshotStore } from './src/data-services/datapack/pack-storage';
      import { AdoptionStore, adoptionStores, durableHead } from './src/data-services/datapack/adoption-store';
      import { createGameCommands } from './src/arona-clicker/runtime/runtime-commands';
      const check = (condition, message) => { if (!condition) throw Error(message); };
      const frames = checkpoint => checkpoint.worlds.find(row => row.worldProgressId === checkpoint.selection.worldProgressId)?.totalFrames ?? 0;
      const post = body => fetch('/result', { method: 'POST', body });
      async function open(dbName = 'browser-adoption-test', reopened = false) {
        const product = createAppRuntimeWithLibrary();
        const store = IndexedDbPackSnapshotStore.openGameLibrary(dbName);
        await product.library.restore(store);
        product.game.attachAdoptionStorage(store, async path => {
          if (reopened) throw Error('Cold restore requested a different live asset');
          const response = await fetch(path);
          if (!response.ok) throw Error('missing fixture picture ' + path);
          return 'data:image/' + (path.endsWith('.png') ? 'png' : 'svg+xml') + ';base64,' + await response.text();
        });
        const start = await product.game.bootAdoptedSession();
        return { ...product, store, start, authority: store.openAdoption() };
      }
`;

async function runNativeAdoption(contents: string) {
  const script = await build({
    stdin: { contents: fixture + contents, resolveDir: process.cwd() },
    bundle: true, format: 'esm', write: false, loader: { '.svg': 'text', '.css': 'empty', '.png': 'dataurl' },
  });
  let finish!: (value: string) => void;
  const result = new Promise<string>(resolve => { finish = resolve; });
  const server = createServer(async (request, response) => {
    if (request.url === '/result' && request.method === 'POST') {
      let body = '';
      for await (const chunk of request) body += chunk;
      response.end();
      finish(body);
      return;
    }
    const picture = ['/src/data/Hoshino.png', '/src/data/ba_triangles.svg', '/src/data/background-triangles.svg']
      .find(path => path === request.url);
    if (picture) {
      response.end((await readFile('.' + picture)).toString('base64'));
      return;
    }
    if (request.url === '/test.js') {
      response.setHeader('Content-Type', 'text/javascript');
      response.end(script.outputFiles[0].text);
      return;
    }
    response.setHeader('Content-Type', 'text/html');
    response.end('<script type="module" src="/test.js"></script>');
  });
  await mkdir('.test-artifacts', { recursive: true });
  const profile = await mkdtemp(path.resolve('.test-artifacts/adoption-indexeddb-'));
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Local test fixture did not bind');
  const browser = spawn(chrome!, ['--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    `--user-data-dir=${profile}`, `http://127.0.0.1:${address.port}/`], { windowsHide: true, stdio: 'pipe' });
  const closed = new Promise<void>(resolve => browser.once('close', () => resolve()));
  browser.stdout.resume();
  browser.stderr.resume();
  browser.once('error', error => finish(String(error)));
  browser.once('exit', code => finish('Chromium exited with ' + code));
  const timeout = setTimeout(() => finish('Chromium did not report the adoption result'), 40_000);
  try {
    const report = await result;
    expect(report).toMatch(/^passed:/);
    console.info(report);
  } finally {
    clearTimeout(timeout);
    browser.kill();
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
    await closed;
    await rm(profile, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 });
  }
}

it.skipIf(!chrome)('commits adopted content and checkpoint through native IndexedDB, closes, and reopens', async () => {
  await runNativeAdoption(`
      try {
        const marker = sessionStorage.getItem('adoption-reopen');
        if (marker) {
          const expected = JSON.parse(marker);
          const cold = await open(undefined, true);
          const current = await cold.authority.read();
          check(current.head.adoptionId === expected.id, 'wrong durable adopted ID after reload');
          check(current.progress.saveRevision === expected.revision, 'wrong checkpoint ID after reload');
          check(cold.start === 'restored' && cold.game.state.totalFrames === expected.frames, 'wrong frame after reload');
          check(current.head.identity.assetDigest === expected.assetDigest, 'image content evidence was replaced on reopen');
          check(cold.game.pics.urlOf('base:avatar(pic):hoshino')?.startsWith('data:image/png;base64,'),
            'reopened image points to live files rather than the adopted bytes');
          check(!cold.game.getRunningPackId('gameplay-b'), 'boot regenerated recent configured sources instead of actual adoption');
          check((await cold.authority.receipt(current.head.operationId))?.after.adoptionId === expected.id, 'missing commit proof');
          await post('passed:' + JSON.stringify(expected));
        } else {
          const a = await open();
          const peer = await open();
          check(a.start === 'new' && peer.start === 'restored', 'two independent IDB connections did not open one authority');
          check(createGameCommands(a.game).enterInit(DEFAULT_INIT_ID), 'cannot enter fixture world');
          a.game.tick();
          const old = await a.authority.read();
          const oldRegistry = a.game.registry;
          const rawPut = IDBObjectStore.prototype.put;
          let induced = false;
          IDBObjectStore.prototype.put = function(...args) {
            const request = rawPut.apply(this, args);
            if (this.name === adoptionStores.head) request.addEventListener('success', () => {
              induced = true;
              this.transaction.abort();
            });
            return request;
          };
          try {
            const aborted = await a.game.applyWorkspaceConfiguration(a.library.configuration(), false, { source: 'saved' });
            check(induced && !aborted.ok && aborted.phase === 'record-applied-version', 'write abort was not classified');
            check(a.game.registry === oldRegistry && !a.game.isPackInteractionBlocked(), 'active game was replaced or left locked on abort');
          } finally { IDBObjectStore.prototype.put = rawPut; }
          const afterAbort = await peer.authority.read();
          check(JSON.stringify(old.head) === JSON.stringify(afterAbort.head) &&
            JSON.stringify(old.progress) === JSON.stringify(afterAbort.progress), 'peer read a partial aborted write');
          const plan = a.library.configuration();
          const next = { ...plan, enabledIds: plan.enabledIds.filter(id => !id.startsWith('gameplay-b@')) };
          a.game.activateGame = () => { throw Error('simulated stop after completed disk transaction'); };
          const result = await a.game.applyWorkspaceConfiguration(next, false, { source: 'saved' });
          check(result.committed && !result.ok && a.game.registry === oldRegistry && a.game.isPackInteractionBlocked(),
            'committed interruption was neither reported nor isolated');
          const saved = await peer.authority.read();
          check(saved.head.adoptionId !== old.head.adoptionId && frames(saved.progress.checkpoint) === 1,
            'peer did not read the new content and last active progression together');
          const stale = await peer.game.persistProgress().then(() => false, () => true);
          check(stale, 'old window saved over new head before re-reading it');
          sessionStorage.setItem('adoption-reopen', JSON.stringify({ id: saved.head.adoptionId,
            revision: saved.progress.saveRevision, frames: 1, assetDigest: saved.head.identity.assetDigest }));
          a.game.dispose(); peer.game.dispose();
          await a.store.close(); await peer.store.close();
          location.reload();
        }
      } catch (error) { await post(String(error.stack || error)); }
  `);
}, 60_000);


// H07 models a lost response and an unavailable receipt read, not an OS/browser crash.
// The native transaction remains responsible for all writes/rollbacks in both cases.
it.skipIf(!chrome).each([
  { written: false, unreadable: true },
  { written: true, unreadable: true },
  { written: false, unreadable: false },
  { written: true, unreadable: false },
])('H07 native IndexedDB proves the real adoption when write committed=$written, first receipt read unavailable=$unreadable',
  async scenario => {
    await runNativeAdoption(`
      const { written, unreadable } = ${JSON.stringify(scenario)};
      const dbName = 'browser-adoption-h07';
      const markerKey = 'adoption-h07-reopen';
      const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
      const stopped = async command => {
        try {
          const value = await command();
          return value?.ok === false || value?.status === 'rejected';
        } catch { return true; }
      };
      async function confirm(store, expected) {
        const port = store.openAdoption();
        const readback = await port.read();
        const directory = await store.load();
        const settled = await port.settle(expected.operationId, expected.digest);
        check(readback && directory, 'independent lookup did not find the authority');
        check(same(await port.readHead(), expected.head) && same(settled.head, expected.head)
          && same(durableHead(readback), expected.head), 'independent heads disagree');
        check(directory.directoryRevision === expected.directoryRevision
          && readback.head.directoryRevisionAtCommit === expected.directoryRevision,
          'directory revision disagrees with formal adoption');
        check(readback.head.identity.materialDigest === expected.materialDigest
          && readback.head.identity.assetDigest === expected.assetDigest, 'wrong material after reopen');
        check(readback.progress.checkpoint.selection.worldProgressId === expected.world
          && frames(readback.progress.checkpoint) === expected.frames, 'wrong world or progress after reopen');
        check(directory.enabledIds.some(id => id.startsWith('gameplay-b@')) !== written,
          'directory selection does not correspond to native write outcome');
        check(readback.material.inputs.some(({record}) => record.id.startsWith('gameplay-b@')) !== written,
          'adopted material does not correspond to native write outcome');
        const receipt = await port.receipt(expected.operationId);
        check(same(receipt, settled.receipt), 'independent receipt methods disagree');
        if (written) {
          check(receipt?.operationId === expected.operationId && receipt?.requestDigest === expected.digest
            && same(receipt?.after, expected.head) && receipt?.directoryRevision === expected.directoryRevision
            && receipt?.materialDigest === expected.materialDigest
            && readback.head.operationId === expected.operationId && readback.progress.operationId === expected.operationId,
            'completed transaction did not expose the exact receipt and saved head');
        } else {
          check(!receipt, 'an aborted real write left a receipt');
          check(readback.head.operationId === expected.priorOperation
            && readback.progress.operationId === expected.priorProgressOperation,
            'aborted native write changed adopted or progress operation identity');
          check(Boolean(await port.receipt(expected.priorOperation)), 'old authority lost its original receipt');
        }
        return { receipt, readback };
      }
      try {
        const existing = sessionStorage.getItem(markerKey);
        if (existing) {
          const expected = JSON.parse(existing);
          const cold = await open(dbName, true);
          const confirmed = await confirm(cold.store, expected);
          check(cold.start === 'restored' && cold.game.state.totalFrames === expected.frames
            && cold.game.getAppliedContent()?.adoptionId === expected.head.adoptionId
            && Boolean(cold.game.getRunningPackId('gameplay-b')) !== written,
            'cold product did not restore the proven version');
          // First legitimate write belongs to the authority that won, not a delayed retry of the lost adoption.
          check(createGameCommands(cold.game).tick().status === 'committed', 'cold authority could not advance');
          await cold.game.persistProgress();
          const observer = IndexedDbPackSnapshotStore.openGameLibrary(dbName);
          try {
            const port = observer.openAdoption();
            const next = await port.read();
            check(next.head.adoptionId === expected.head.adoptionId
              && next.progress.saveRevision === expected.head.saveRevision + 1
              && frames(next.progress.checkpoint) === expected.frames + 1
              && same(await port.receipt(expected.operationId), confirmed.receipt),
              'the first legal save after reopening did not advance only the winning slot');
          } finally { await observer.close(); }
          cold.game.dispose(); await cold.store.close();
          sessionStorage.removeItem(markerKey);
          await post('passed:' + JSON.stringify({ written, unreadable, ...expected }));
        } else {
          const a = await open(dbName);
          const commands = createGameCommands(a.game);
          check(a.start === 'new' && commands.enterInit(DEFAULT_INIT_ID), 'cannot enter adopted fixture world');
          check(commands.tick().status === 'committed', 'fixture could not advance to first frame');
          await a.game.persistProgress();
          const old = await a.authority.read();
          const oldDirectory = await a.store.load();
          check(old && oldDirectory && frames(old.progress.checkpoint) === 1
            && Boolean(a.game.getRunningPackId('gameplay-b')), 'fixture did not persist frame 1 with Gameplay B');
          check(commands.tick().status === 'committed' && a.game.state.totalFrames === 2, 'fixture could not stage frame 2');
          const plan = a.library.configuration();
          const next = { ...plan, enabledIds: plan.enabledIds.filter(id => !id.startsWith('gameplay-b@')) };

          const adopt = AdoptionStore.prototype.adopt, settle = AdoptionStore.prototype.settle;
          const put = IDBObjectStore.prototype.put, get = IDBObjectStore.prototype.get;
          let attempt, receiptQuery, writeResult, writeMode, writeEnded, headPutSucceeded = false;
          let receiptReadMode, receiptReadEnded, receiptReadFailure;
          // A runner's onabort may settle its Promise before our listener runs.
          // Await the real native terminal events instead of relying on callback order.
          const ended = tx => new Promise(resolve => {
            tx.addEventListener('abort', () => resolve('abort'), { once: true });
            tx.addEventListener('complete', () => resolve('complete'), { once: true });
          });
          let writes = 0, settlementReads = 0;
          AdoptionStore.prototype.adopt = async function(request) {
            writes++;
            attempt = request;
            IDBObjectStore.prototype.put = function(...args) {
              const pending = put.apply(this, args);
              if (this.name === adoptionStores.head && args[0]?.operationId === request.operationId) {
                const tx = this.transaction;
                writeMode = tx.mode;
                writeEnded = ended(tx);
                pending.addEventListener('success', () => {
                  headPutSucceeded = true;
                  if (!written) tx.abort();
                }, { once: true });
              }
              return pending;
            };
            try {
              await adopt.call(this, request);
              writeResult = 'fulfilled';
            } catch { writeResult = 'rejected'; }
            finally { IDBObjectStore.prototype.put = put; }
            throw Error('TEST: write response lost after native transaction resolved');
          };
          AdoptionStore.prototype.settle = async function(operationId, digest) {
            settlementReads++;
            receiptQuery = { operationId, digest };
            if (!unreadable) return settle.call(this, operationId, digest);
            IDBObjectStore.prototype.get = function(key) {
              const pending = get.call(this, key);
              if (this.name === adoptionStores.receipt && key === operationId) {
                const tx = this.transaction;
                receiptReadMode = tx.mode;
                receiptReadEnded = ended(tx);
                pending.addEventListener('success', () => tx.abort(), { once: true });
              }
              return pending;
            };
            try { return await settle.call(this, operationId, digest); }
            catch (error) { receiptReadFailure = String(error); throw error; }
            finally { IDBObjectStore.prototype.get = get; }
          };
          let result;
          try {
            result = await a.game.applyWorkspaceConfiguration(next, false, { source: 'saved' });
            check(!result.ok && result.phase === 'record-applied-version', 'result loss not classified at adoption');
            check(a.game.getAppliedContent()?.adoptionId === old.head.adoptionId
              && a.game.state.totalFrames === 2 && !a.game.running, 'old runtime replaced or changed before proof');
            if (unreadable) {
              check(result.pendingOperationId === attempt?.operationId && result.committed === undefined
                && result.recoverable === false, 'unreadable result is not an explicit unknown outcome');
              check(a.game.isPackInteractionBlocked() && await stopped(() => commands.tick())
                && await stopped(() => a.game.persistProgress()), 'unknown authority permitted tick/save');
              check(a.game.state.totalFrames === 2, 'unknown authority mutated runtime progress');
              check(await stopped(() => a.game.applyWorkspaceConfiguration(next, false, { source: 'saved' })),
                'unknown attempt was submitted as a new adoption');
            } else if (written) {
              check(result.committed && result.recoverable === false && !result.pendingOperationId
                && a.game.isPackInteractionBlocked() && await stopped(() => a.game.persistProgress()),
                'readable commit proof did not block the old owner until recovery');
            } else {
              check(!result.committed && !result.pendingOperationId && !a.game.isPackInteractionBlocked()
                && commands.tick().status === 'committed', 'readable abort proof did not release the old owner');
            }
          } finally {
            AdoptionStore.prototype.adopt = adopt; AdoptionStore.prototype.settle = settle;
            IDBObjectStore.prototype.put = put; IDBObjectStore.prototype.get = get;
          }
          check(writes === 1 && settlementReads === 1 && receiptQuery.operationId === attempt.operationId
            && receiptQuery.digest === attempt.requestDigest && Boolean(attempt.requestDigest),
            'did not keep the same operation identity and digest without a replay');
          const writeEvent = await writeEnded;
          const receiptReadEvent = await receiptReadEnded;
          check(headPutSucceeded && writeMode === 'readwrite' && writeEvent === (written ? 'complete' : 'abort')
            && writeResult === (written ? 'fulfilled' : 'rejected'), 'did not observe the intended native write boundary');
          check(unreadable ? receiptReadMode === 'readonly' && receiptReadEvent === 'abort' : !receiptReadEvent,
            'expected real first receipt read abort; got ' + JSON.stringify({ receiptReadMode, receiptReadEvent, receiptReadFailure }));
          check(same(attempt.expected, durableHead(old)) && frames(attempt.checkpoint) === 2,
            'adoption was not based on the original head and staged progress');
          const expected = {
            head: written ? { adoptionId: attempt.head.adoptionId, saveRevision: old.progress.saveRevision + 1 } : durableHead(old),
            operationId: attempt.operationId, digest: attempt.requestDigest,
            priorOperation: old.head.operationId, priorProgressOperation: old.progress.operationId,
            directoryRevision: oldDirectory.directoryRevision + Number(written),
            materialDigest: (written ? attempt.head : old.head).identity.materialDigest,
            assetDigest: (written ? attempt.head : old.head).identity.assetDigest,
            world: old.progress.checkpoint.selection.worldProgressId,
            frames: written ? 2 : 1, writeMode, writeEvent, receiptReadAborted: receiptReadEvent === 'abort',
          };
          const observer = IndexedDbPackSnapshotStore.openGameLibrary(dbName); // separate underlying IDB connection
          try {
            const { readback } = await confirm(observer, expected);
            if (!written) check(same(readback, old) && same(await observer.load(), oldDirectory),
              'some stored data changed despite the abort');
          } finally { await observer.close(); }
          sessionStorage.setItem(markerKey, JSON.stringify(expected));
          a.game.dispose(); await a.store.close();
          location.reload();
        }
      } catch (error) { await post(String(error.stack || error)); }
    `);
  }, 60_000);
