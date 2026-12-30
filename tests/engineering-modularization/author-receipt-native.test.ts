import { spawn } from 'node:child_process';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { expect, it } from 'vitest';

const chrome = process.env.ARONA_TEST_CHROME;
it.skipIf(!chrome)('native IndexedDB proves exact actor receipts across isolated same-origin contexts and aborts', async () => {
  const contents = `
    import { AronaClickerRuntime } from './src/arona-clicker/runtime/runtime';
    import { IndexedDbPackSnapshotStore } from './src/data-services/datapack/pack-storage';
    import { changeWorkingDefinitions } from './src/data-services/datapack/working-definitions';
    import { serializeArchiveJson } from './src/data-services/archive/archive-writer';

    if (location.pathname === '/peer') {
      window.peer = {
        async launch(name) {
          const store = new IndexedDbPackSnapshotStore(name);
          await store.load();
          return {
            async read(id, path, action) {
              const pinned = (await store.pinAuthorFiles([id])).get(id);
              const file = pinned.files.find(row => row.path === path);
              const {head, auxiliaryVersion, recordEpoch} = pinned.root;
              return { head, auxiliaryVersion, recordEpoch, text: file && await file.bytes.text(),
                receipt: action && await store.readAuthorAction(action) };
            },
            close: () => store.close(),
          };
        },
      };
    } else {
      const check = (assertion, detail) => { if (!assertion) throw new Error(detail); };
      async function exercise() {
        const database = 'native-author-receipt-' + crypto.randomUUID();
        const store = new IndexedDbPackSnapshotStore(database);
        const runtime = new AronaClickerRuntime();
        let peer;
        const iframe = document.createElement('iframe');
        try {
          await runtime.restorePackManager(store);
          const created = await runtime.createEmptyAuthorEditingPack({ modId: 'native-author', versionId: '1' });
          check(created.ok, created.message);
          const recordId = created.packRecordId;
          const configuration = runtime.getPackConfiguration();
          let refused = false;
          try { await runtime.openAuthoringWorkingView(recordId); }
          catch (error) { refused = String(error).includes('尚未正式采用'); }
          check(refused && !runtime.workingCopies.get(recordId)
            && !runtime.getPackConfiguration().enabledIds.includes(recordId),
            'unadopted author record acquired a working view');
          const adopted = await runtime.applyWorkspaceConfiguration({
            enabledIds: [...configuration.enabledIds, recordId], order: configuration.order,
          }, true);
          check(adopted.ok && runtime.getRunningPackId('native-author') === recordId, adopted.message || 'author adoption failed');
          const base = await runtime.openAuthoringWorkingView(recordId);
          const copies = runtime.workingCopies;
          const path = 'notes/item.json';
          const id = 'native-author:item:sample';
          const initial = copies.writeFrom(base, [{ path, create: true,
            text: serializeArchiveJson({ items: [{ id, name: 'before', description: 'empty' }] }) }]);
          await copies.flush(initial);
          await new Promise(resolve => {
            iframe.addEventListener('load', resolve, { once: true });
            iframe.src = '/peer';
            document.body.append(iframe);
          });
          check(iframe.contentWindow !== window && iframe.contentWindow.peer, 'peer realm not ready');
          peer = await iframe.contentWindow.peer.launch(database);
          const field = (from, field, raw) => changeWorkingDefinitions(copies, recordId, from.revision,
            [{ kind: 'field', path, table: 'items', id, pointer: '/items/0', field, raw, asText: true }],
            undefined, from);
          const a = field(initial, 'name', 'A');
          const ticketA = copies.actionTicket(a);
          const b = field(a, 'description', 'B');
          const ticketB = copies.actionTicket(b);
          const result = await copies.saveAction(ticketB);
          const first = await ticketA.result;
          check(result.status === 'saved' && first.status === 'saved' && result.receipt.batchId === first.receipt.batchId,
            'two independent edits did not share one save proof');
          const { result: _, ...action } = ticketA;
          const persisted = await peer.read(recordId, path, action);
          check(persisted.head === 2 && persisted.receipt.batchId === result.receipt.batchId
            && persisted.receipt.actions.length === 2 && JSON.parse(persisted.text).items[0].description === 'B',
            'peer did not observe exact receipt and revision');
          const c = field(b, 'description', 'should abort');
          const ticketC = copies.actionTicket(c);
          const add = IDBObjectStore.prototype.add;
          IDBObjectStore.prototype.add = function(value, key) {
            const request = add.call(this, value, key);
            if (this.name === 'author-receipts' && key?.[2] === 'action') this.transaction.abort();
            return request;
          };
          try {
            check((await copies.saveAction(ticketC)).status === 'failed', 'late transaction abort reported success');
          } finally { IDBObjectStore.prototype.add = add; }
          const { result: _drop, ...failedAction } = ticketC;
          await peer.close();
          peer = await iframe.contentWindow.peer.launch(database);
          const reopened = await peer.read(recordId, path, failedAction);
          check(reopened.head === 2 && reopened.recordEpoch === persisted.recordEpoch && !reopened.receipt
            && reopened.text === persisted.text, 'aborted author write survived reopen');
          const retry = copies.retryAction(ticketC);
          const retried = await retry.result;
          check(retried.status === 'saved' && retry.attempt === 2 && (await ticketC.result).status === 'failed',
            'retry incorrectly changed the older attempt');
          return { first: first.receipt.actions.length, firstHead: persisted.head,
            abortedHead: reopened.head, retryHead: retried.receipt.saved.head };
        } finally {
          await peer?.close();
          iframe.remove();
          runtime.dispose();
          await store.close();
        }
      }
      try {
        const result = await exercise();
        await fetch('/result', { method: 'POST', body: 'passed ' + JSON.stringify(result) });
      } catch (error) {
        await fetch('/result', { method: 'POST', body: String(error.stack || error) });
      }
    }
  `;
  const bundle = await build({ stdin: { contents, resolveDir: process.cwd() },
    bundle: true, format: 'esm', write: false, loader: { '.svg': 'text', '.css': 'empty' } });
  let finish!: (result: string) => void;
  const complete = new Promise<string>(resolve => { finish = resolve; });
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
      response.end('<!doctype html><body><script type="module" src="/test.js"></script>');
    }
  });
  await mkdir('.test-artifacts', { recursive: true });
  const profile = await mkdtemp(resolve('.test-artifacts/author-receipt-native-'));
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not start');
  const url = 'http://127.0.0.1:' + address.port + '/';
  const manual = chrome === 'manual';
  if (manual) console.info('Open the isolated author receipt fixture at ' + url);
  const browser = manual ? undefined : spawn(chrome!, ['--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--user-data-dir=' + profile, url], { windowsHide: true, stdio: 'pipe' });
  browser?.stdout?.resume();
  let stderr = '';
  browser?.stderr?.on('data', chunk => { stderr = (stderr + String(chunk)).slice(-3000); });
  browser?.once('error', error => finish(String(error)));
  browser?.once('exit', code => finish(`Chromium exited with ${code}: ${stderr}`));
  const timer = setTimeout(() => finish('No browser result before deadline: ' + stderr), manual ? 180_000 : 25_000);
  try {
    const result = await complete;
    expect(result).toMatch(/^passed /);
    console.info(result);
  } finally {
    clearTimeout(timer);
    browser?.kill();
    server.closeAllConnections();
    server.close();
  }
}, chrome === 'manual' ? 190_000 : 30_000);
