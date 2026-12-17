/** Verify 0614 in two native browser tabs on a synthetic parked Base run.
 * Set ARONA_TEST_CHROME to Chrome/Chromium, then run from the repository root.
 * Both tabs use the same isolated localhost origin and a new browser profile.
 */
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { strict as assert } from 'node:assert';
import { setTimeout as sleep } from 'node:timers/promises';

const browser = process.env.ARONA_TEST_CHROME;
const port = Number(process.env.ARONA_TEST_PORT ?? 33741);
const origin = `http://127.0.0.1:${port}`;
const fixture = '/scripts/fixtures/offline-competition.html';
if (!browser) throw new Error('Set ARONA_TEST_CHROME to a native Chromium executable.');
assert(Number.isInteger(port) && port >= 1024 && port <= 65535, 'Invalid ARONA_TEST_PORT');
const profile = await mkdtemp(join(tmpdir(), 'arona-0614-native-'));
const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port',
  String(port), '--strictPort'], { stdio: ['ignore', 'pipe', 'inherit'] });
const chrome = spawn(browser, ['--headless', '--disable-gpu', '--no-first-run',
  '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1', '--user-data-dir=' + profile,
  ...(process.env.ARONA_TEST_NO_SANDBOX === '1' ? ['--no-sandbox'] : []), 'about:blank'], { stdio: 'ignore' });
const sessions = [], failures = [], exceptions = [];
let viteLog = '';
vite.stdout.on('data', value => { viteLog = (viteLog + value).slice(-4000); });
const exits = [vite, chrome].map(process => new Promise(resolve => {
  process.once('error', error => { failures.push(error); resolve(); });
  process.once('exit', code => { failures.push(new Error('QA process exited: ' + code)); resolve(); });
}));
async function wait(fn, description) {
  const deadline = performance.now() + 30_000;
  let lastError;
  while (performance.now() < deadline) {
    if (failures.length) throw failures[0];
    try { const value = await fn(); if (value) return value; } catch (error) { lastError = error; }
    await sleep(40);
  }
  throw new Error(description, { cause: lastError });
}
async function openTab(debug, now) {
  const tab = await (await fetch(debug + '/json/new?about:blank', { method: 'PUT' })).json();
  assert.equal(tab.type, 'page');
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  sessions.push(ws);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  const pending = new Map();
  let serial = 0;
  ws.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Runtime.exceptionThrown') exceptions.push({ tab: tab.id, details: message.params });
    pending.get(message.id)?.(message);
  });
  const command = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++serial;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error('CDP timeout: ' + method)); }, 30_000);
    pending.set(id, message => {
      pending.delete(id);
      clearTimeout(timer);
      if (message.error) reject(new Error(JSON.stringify(message.error)));
      else resolve(message.result);
    });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evalPage = async expression => {
    const result = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  };
  const info = previous => wait(() => evalPage(`window.probe && probe.info.realm !== ${JSON.stringify(previous ?? '')} && probe.info`),
    'Fixture boot did not complete in tab ' + tab.id + ': ' + JSON.stringify(exceptions));
  await command('Page.enable');
  await command('Runtime.enable');
  await command('Page.navigate', { url: origin + fixture + '?now=' + now });
  return { id: tab.id, command, evalPage, info: await info(),
    reload: async () => { const older = await info(); await command('Page.reload', { ignoreCache: true }); return info(older.realm); } };
}
try {
  const debugPort = (await wait(() => readFile(join(profile, 'DevToolsActivePort'), 'utf8'), 'No native Chromium debugger')).split('\n')[0];
  const debug = 'http://127.0.0.1:' + debugPort;
  await wait(async () => viteLog.includes(origin) && (await fetch(origin + fixture)).ok, 'Vite did not serve the fixture');
  const seed = await openTab(debug, 1000);
  assert.equal(seed.info.boot, 'new');
  const before = await seed.evalPage('probe.seed()');
  assert.deepEqual(before.selection, { kind: 'lobby' });
  assert.equal(before.offline.since, 1000);
  assert.equal(before.offline.through, 1000);
  assert.equal(before.offline.open, true);
  assert.equal(before.offline.lastReceipt, null);
  assert.equal(before.balance, 0);
  await (await fetch(debug + '/json/close/' + seed.id)).text();
  const tabs = await Promise.all([openTab(debug, 8000), openTab(debug, 9500)]);
  assert.notEqual(tabs[0].id, tabs[1].id);
  assert.notEqual(tabs[0].info.realm, tabs[1].info.realm);
  for (const tab of tabs) {
    assert.deepEqual([tab.info.boot, tab.info.origin, tab.info.native], ['restored', origin, true]);
    assert.deepEqual(await tab.evalPage('probe.saved()'), before);
    assert.deepEqual((await tab.evalPage('probe.live()')).parked, before.offline);
  }

  await Promise.all(tabs.map(tab => tab.evalPage('probe.compete()')));
  const proposals = await Promise.all(tabs.map(tab => wait(() => tab.evalPage('probe.proposal()'), 'A tab never reached native CAS')));
  const resourceId = 'base:resource:credit';
  for (const [i, proposal] of proposals.entries()) {
    const ticks = i === 0 ? 7 : 8, remainderMs = i === 0 ? 0 : 500;
    assert.equal(proposal.expected.adoptionId, before.adoptionId);
    assert.equal(proposal.expected.saveRevision, before.saveRevision);
    assert.equal(proposal.receipt.operationId, proposal.operationId);
    assert.deepEqual([proposal.receipt.from, proposal.receipt.through, proposal.receipt.ticks, proposal.receipt.remainderMs],
      [before.offline.through, tabs[i].info.now, ticks, remainderMs]);
    assert(proposal.receipt.rows.some(row => row.resourceId === resourceId && row.actual === ticks * 12));
    assert.equal(proposal.result, 'waiting');
    assert.equal((await tabs[i].evalPage('probe.live()')).init, '');
  }
  assert.notEqual(proposals[0].operationId, proposals[1].operationId);
  const outcomes = await Promise.all(tabs.map(tab => tab.evalPage('probe.finish()')));
  assert.deepEqual([...outcomes].sort(), [false, true]);
  const win = outcomes.indexOf(true);
  const winner = tabs[win], loser = tabs[1 - win], expected = proposals[win];
  const results = await Promise.all(tabs.map(tab => tab.evalPage('probe.proposal().result')));
  assert.equal(results[win], 'committed');
  assert.equal(results[1 - win], 'AdoptionConflict');
  const settled = await winner.evalPage('probe.saved()');
  const credit = expected.receipt.ticks * 12;
  assert.equal(settled.adoptionId, before.adoptionId);
  assert.equal(settled.saveRevision, before.saveRevision + 1);
  assert.equal(settled.run, before.run);
  assert.equal(settled.clock.mode, 'paused');
  assert.equal(settled.balance, credit);
  assert.equal(settled.frames, 0);
  assert.equal(settled.offline.open, false);
  assert.equal(settled.offline.eligibleMs, 0);
  assert.equal(settled.offline.through, expected.receipt.through);
  assert.equal(settled.operationId, expected.operationId);
  assert.deepEqual(settled.offline.lastReceipt, expected.receipt);
  const winnerLive = await winner.evalPage('probe.live()');
  assert.deepEqual([winnerLive.credit, winnerLive.produced, winnerLive.frames, winnerLive.run], [credit, credit, 0, before.run]);
  const discarded = await loser.evalPage('probe.live()');
  assert.equal(discarded.init, '');
  assert.equal(discarded.credit, 0);
  assert.deepEqual(discarded.parked, before.offline);
  const staleRetry = await loser.evalPage('probe.tryOldWrite()');
  assert.equal(staleRetry.kind, 'refused');
  assert.deepEqual(await loser.evalPage('probe.saved()'), settled);
  const reopened = await loser.reload();
  assert.equal(reopened.boot, 'restored');
  const recovered = await loser.evalPage('probe.live()');
  assert.deepEqual([recovered.credit, recovered.produced, recovered.frames, recovered.run], [credit, credit, 0, before.run]);
  assert.deepEqual(recovered.offline.lastReceipt, expected.receipt);
  assert.deepEqual(await loser.evalPage('probe.saved()'), settled);
  assert.deepEqual(await winner.evalPage('probe.saved()'), settled);
  assert.deepEqual(exceptions, []);
  const result = { browser: await winner.command('Browser.getVersion'),
    old: { revision: before.saveRevision, since: before.offline.since, through: before.offline.through, balance: before.balance },
    attempts: tabs.map((tab, i) => ({ targetId: tab.id, realm: tab.info.realm, now: tab.info.now, status: results[i],
      ticks: proposals[i].receipt.ticks, amount: proposals[i].receipt.ticks * 12, operationId: proposals[i].operationId })),
    durable: { revision: settled.saveRevision, through: settled.offline.through, amount: settled.balance, produced: recovered.produced,
      frames: settled.frames, receipt: settled.offline.lastReceipt },
    staleRetry, reload: { realm: reopened.realm, native: reopened.native, sameHead: true, sameReceipt: true }, exceptions };
  await mkdir('.test-artifacts', { recursive: true });
  await writeFile('.test-artifacts/offline-competition-native.json', JSON.stringify(result, null, 2) + '\n');
  console.log('NATIVE OFFLINE CAS PASSED', JSON.stringify(result));
} finally {
  for (const session of sessions) session.close();
  for (const process of [chrome, vite]) process.kill();
  await Promise.race([Promise.all(exits), sleep(5000, undefined, { ref: false })]);
  await rm(profile, { recursive: true, force: true, maxRetries: 2 });
}
