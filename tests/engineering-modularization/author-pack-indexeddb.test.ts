import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { once } from 'node:events';
import { createServer } from 'node:http';
import path from 'node:path';
import { build } from 'esbuild';
import { expect, it } from 'vitest';

const chrome = process.env.ARONA_TEST_CHROME;
const scenarios = [
  ['workbench reload', 'workbench'],
  ['bundled Base references', 'base'],
  ['scoped package settings', 'scope'],
  ['World device preset', 'preset'],
  ['scoped rename', 'authority-rename'],
  ['durable local copy deletion', 'authority-delete'],
  ['organization and cross-instance bookmarks', 'organization'],
  ['Markdown files', 'markdown'],
  ['package release', 'release'],
  ['real IndexedDB storage', 'storage'],
  ['synthetic historical database', 'history'],
  ['synthetic historical import upgrade','historical-import'],
  ['ZIP import dialog', 'import'],
  ['large working project', 'capacity'],
] as const;
it.skipIf(!chrome).each(scenarios)('%s', async (name, scenario) => {
  const bundle = await build({
    entryPoints: [path.resolve('tests/engineering-modularization/author-pack-browser/'+scenario+'-entry.ts')],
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
    if(browser && browser.exitCode===null && browser.signalCode===null) {
      const exited=once(browser,'exit').catch(()=>undefined);
      browser.kill();
      await exited;
      browser.stdout?.destroy();
      browser.stderr?.destroy();
    }
    server.closeAllConnections();
    await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
    // profile is an isolated directory created exclusively by mkdtemp above.
    await rm(profile, {recursive:true,force:true,maxRetries:6,retryDelay:100});

  }
}, chrome === 'manual' ? 190_000 : 40_000);
