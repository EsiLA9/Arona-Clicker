import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { build } from 'esbuild';
import { expect, it } from 'vitest';

const chrome = process.env.ARONA_TEST_CHROME;
it.skipIf(!chrome)('commits adopted content and checkpoint through native IndexedDB, closes, and reopens', async () => {
  const script = await build({
    stdin: { contents: `
      import { createAppRuntimeWithLibrary, DEFAULT_INIT_ID } from './src/app/runtime-bootstrap';
      import { IndexedDbPackSnapshotStore } from './src/data-services/datapack/pack-storage';
      import { adoptionStores } from './src/data-services/datapack/adoption-store';
      const check = (condition, message) => { if (!condition) throw Error(message); };
      const frames = checkpoint => checkpoint.worlds.find(row => row.worldProgressId === checkpoint.selection.worldProgressId)?.totalFrames ?? 0;
      const post = body => fetch('/result', { method: 'POST', body });
      async function open() {
        const product = createAppRuntimeWithLibrary();
        const store = IndexedDbPackSnapshotStore.openGameLibrary('browser-adoption-test');
        await product.library.restore(store);
        product.game.attachAdoptionStorage(store, async path => {
          if (sessionStorage.getItem('adoption-reopen')) throw Error('Cold restore requested a different live asset');
          const response = await fetch(path);
          if (!response.ok) throw Error('missing fixture picture ' + path);
          return 'data:image/' + (path.endsWith('.png') ? 'png' : 'svg+xml') + ';base64,' + await response.text();
        });
        const start = await product.game.bootAdoptedSession();
        return { ...product, store, start, authority: store.openAdoption() };
      }
      try {
        const marker = sessionStorage.getItem('adoption-reopen');
        if (marker) {
          const expected = JSON.parse(marker);
          const cold = await open();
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
          check(a.game.inits.resumeInit(DEFAULT_INIT_ID), 'cannot enter fixture world');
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
            const aborted = await a.game.applyWorkspaceConfiguration(a.library.configuration(), false, undefined, 'saved');
            check(induced && !aborted.ok && aborted.phase === 'record-applied-version', 'write abort was not classified');
            check(a.game.registry === oldRegistry && !a.game.isPackInteractionBlocked(), 'active game was replaced or left locked on abort');
          } finally { IDBObjectStore.prototype.put = rawPut; }
          const afterAbort = await peer.authority.read();
          check(JSON.stringify(old.head) === JSON.stringify(afterAbort.head) &&
            JSON.stringify(old.progress) === JSON.stringify(afterAbort.progress), 'peer read a partial aborted write');
          const plan = a.library.configuration();
          const next = { ...plan, enabledIds: plan.enabledIds.filter(id => !id.startsWith('gameplay-b@')) };
          a.game.activateGame = () => { throw Error('simulated stop after completed disk transaction'); };
          const result = await a.game.applyWorkspaceConfiguration(next, false, undefined, 'saved');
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
    `, resolveDir: process.cwd() },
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
    server.close();
  }
}, 50_000);
