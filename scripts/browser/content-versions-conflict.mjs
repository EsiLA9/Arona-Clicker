/** Real two-document proof. Each tab independently opens /game and the ordinary author file UI. */
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';

const action = name => '[data-modal-action=' + JSON.stringify(name) + ']';
const editingText = '[data-working-text]';
const selection = '[data-working-file]';
const reload = '[data-author-reload]';
const review = '[data-author-conflict-results]';
const beforeChoose = choice => '[data-author-conflict-choice=' + JSON.stringify(choice) + ']';

function controls(send, evaluate, wait, click) {
  const inspect = (selector, property = 'textContent') => evaluate('document.querySelector(' + JSON.stringify(selector) + ')?.' + property);
  const pointerClick = click ?? (async selector => {
    const point = await wait(() => evaluate(`(() => {
      const element = document.querySelector(${JSON.stringify(selector)});
      if (!element || element.matches(':disabled,[aria-disabled="true"]')) return;
      element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const rect = element.getBoundingClientRect(), x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
      if (rect.width && rect.height && element.contains(document.elementFromPoint(x,y))) return {x,y};
    })()`), 'peer could not hit ' + selector);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...point });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...point });
  });
  const clickVisible = async selector => {
    await send('Page.bringToFront');
    await pointerClick(selector);
  };
  const press = async (key, virtual, modifiers = 0, code = key) => {
    for (const type of ['rawKeyDown', 'keyUp']) await send('Input.dispatchKeyEvent', {
      type, key, code, windowsVirtualKeyCode: virtual, modifiers,
    });
  };
  const openFiles = async recordId => {
    const quoted = JSON.stringify(recordId);
    await clickVisible('#world-editor-launch');
    const mode = '[data-editor-workspace-action="mode"]';
    const label = await wait(() => inspect(mode), 'editor shell mode did not mount');
    if (label.includes('高级模式')) await clickVisible(mode);
    await clickVisible('[data-editor-workspace-rail] [data-editor-work-type="pack-management"]');
    await clickVisible('[data-pack-select=' + quoted + ']');
    const trigger = '[data-pack-working-files=' + quoted + ']';
    await clickVisible(trigger);
    try { await wait(() => inspect(selection, 'isConnected'), 'author file modal did not open', 2500); }
    catch { await clickVisible(trigger); await wait(() => inspect(selection, 'isConnected'), 'author file modal did not open'); }
  };
  const file = async path => {
    if (await inspect(selection, 'value') === path) return;
    const index = await wait(() => evaluate(`Array.from(document.querySelector(${JSON.stringify(selection)})?.options ?? [])
      .findIndex(option => option.value === ${JSON.stringify(path)}) + 1`), 'author file not listed: ' + path);
    await clickVisible(selection);
    await press('Home', 36);
    for (let i = 1; i < index; i++) await press('ArrowDown', 40);
    await press('Enter', 13);
    await wait(async () => await inspect(selection, 'value') === path, 'the chosen file did not open: ' + path);
  };
  const changeJson = async (path, update) => {
    await file(path);
    const old = await inspect(editingText, 'value');
    const next = JSON.stringify(update(JSON.parse(old)));
    await clickVisible(editingText);
    await press('a', 65, 2, 'KeyA');
    await send('Input.insertText', { text: next });
    assert.equal(await inspect(editingText, 'value'), next, 'real input was not received');
  };
  const see = (selector, text) => wait(async () => (await inspect(selector))?.includes(text), selector + ' missing ' + text);
  return { inspect, click: clickVisible, openFiles, file, changeJson, see,
    save: () => clickVisible(action('save')),
    tab: () => evaluate('location.href') };
}

async function connectPeer(url, debugging, sendMain, wait, watched) {
  const { targetId } = await sendMain('Target.createTarget', { url, newWindow: false });
  let socket;
  try {
    const endpoint = 'http://127.0.0.1:' + debugging;
    const tab = await wait(async () => (await (await fetch(endpoint + '/json/list')).json()).find(tab => tab.id === targetId),
      'the isolated second browser tab did not open');
    socket = new WebSocket(tab.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', reject, { once: true });
    });
    let sequence = 0;
    const waiting = new Map();
    socket.addEventListener('message', ({ data }) => {
      const message = JSON.parse(data);
      if (message.method === 'Runtime.exceptionThrown') watched.push(message.params);
      const task = waiting.get(message.id);
      if (!task) return;
      waiting.delete(message.id);
      clearTimeout(task.timer);
      if (message.error) task.reject(new Error(JSON.stringify(message.error)));
      else task.resolve(message.result);
    });
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = ++sequence;
      const timer = setTimeout(() => {
        if (waiting.delete(id)) reject(new Error('peer timed out on ' + method));
      }, 6000);
      waiting.set(id, { resolve, reject, timer });
      socket.send(JSON.stringify({ id, method, params }));
    });
    const evaluate = async expression => {
      const value = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (value.exceptionDetails) throw new Error(value.exceptionDetails.exception?.description ?? JSON.stringify(value.exceptionDetails));
      return value.result.value;
    };
    await send('Runtime.enable');
    await wait(() => evaluate("Boolean(__ui?.host.adoption?.mode === 'formal' && !document.querySelector('#startup-shell'))"),
      'second /game did not restore the formal game');
    return { ...controls(send, evaluate, wait), close: async () => {
      await sendMain('Target.closeTarget', { targetId }).catch(() => {});
      socket.close();
    },
    dump: () => evaluate('document.body.innerText.slice(-4500)') };
  } catch (error) {
    await sendMain('Target.closeTarget', { targetId }).catch(() => {});
    socket?.close();
    throw error;
  }
}

export async function runContentVersionsConflict(harness, { recordId, shared, role, initialHead }) {
  const { origin, debugging, send, evaluate, clickVisible, wait, read, watched } = harness;
  const first = controls(send, evaluate, wait, clickVisible);
  const saved = () => evaluate(`(async () => {
    const db = await new Promise((yes,no) => { const r = indexedDB.open('arona-clicker-engine');
      r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
    const get = (name, key) => new Promise((yes,no) => { const r = db.transaction(name,'readonly').objectStore(name).get(key);
      r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
    try {
      const owner = await get('author-pack', ${JSON.stringify(recordId)});
      const manifest = await get('author-revision', [owner.recordId,owner.head]);
      const getJson = async path => {
        const stamp = manifest.files.find(file => file.path === path);
        const record = await get('author-file', [owner.recordId,path,stamp.fileRevision]);
        return JSON.parse(await record.bytes.text());
      };
      const [work, role] = await Promise.all([getJson(${JSON.stringify(shared)}),getJson(${JSON.stringify(role)})]);
      return { head: owner.head, entry: work.activeStories[0].openingTitle,
        item: work.items[0].name, role: role.characters[0].displayName };
    } finally { db.close(); }
  })()`);
  const mark = (document, { item, entry }) => {
    document.items[0].name = item;
    if (entry !== undefined) document.activeStories[0].openingTitle = entry;
    return document;
  };
  const markRole = (document, value) => {
    document.characters[0].displayName = value;
    return document;
  };
  const progress = await read();
  const cases = [];
  const peer = await connectPeer(origin + '/game', debugging, send, wait, watched);
  try {
    assert.ok(['/game', '/src/ui/index.html'].includes(new URL(await peer.tab()).pathname));
    await first.openFiles(recordId);
    await peer.openFiles(recordId);
    assert.equal((await saved()).head, initialHead);

    for (const decision of ['saved', 'local']) {
      const old = await saved();
      const firstItem = 'Native winner ' + decision;
      const peerItem = 'Native peer ' + decision;
      const winnerEntry = 'Native winner Entry ' + decision;
      const winnerRole = 'Native disjoint role ' + decision;
      // Both dialogs capture the same base before the first writer makes its native edits.
      // The application may autosave each accepted input, so count actual winner revisions, not typing clicks.
      await peer.file(shared);
      assert.match(await peer.inspect(editingText, 'value'), new RegExp(old.item));
      await first.changeJson(shared, row => mark(row, { item: firstItem, entry: winnerEntry }));
      await first.changeJson(role, row => markRole(row, winnerRole));
      await first.save();
      const winner = await wait(async () => {
        const now = await saved();
        return now.head > old.head && now.entry === winnerEntry && now.item === firstItem && now.role === winnerRole && now;
      }, 'first writer did not save the actual shared and separate file values');
      // Typing into the already-open peer modal deliberately uses its earlier author snapshot.
      await peer.changeJson(shared, row => mark(row, { item: peerItem }));
      await peer.save();
      await peer.see('[data-working-status]', '保存失败');
      assert.deepEqual(await saved(), winner);
      const details = 'details:has(' + reload + ')';
      if (!await peer.inspect(details, 'open')) await peer.click(details + ' > summary');
      await peer.click(reload);
      await peer.see(review, shared);
      await peer.see(review, '整份替换');
      await peer.click('[data-author-conflict-cancel]');
      await peer.see(review, '你的输入仍保留');
      assert.match(await peer.inspect(editingText, 'value'), new RegExp(peerItem));
      assert.equal((await saved()).head, winner.head);
      await peer.click(reload);
      await peer.click(beforeChoose(decision));
      const result = await wait(async () => {
        const actual = await saved();
        const expected = decision === 'saved'
          ? winner
          : { head: winner.head + 1, entry: old.entry, item: peerItem, role: winnerRole };
        return JSON.stringify(actual) === JSON.stringify(expected) && actual;
      }, 'resolved files were not the chosen copy: ' + decision);
      await peer.see(review, decision === 'saved' ? '未写入文件' : '提交列明的本地改动');
      assert.deepEqual(await saved(), result);
      cases.push({ decision, before: old, winner, after: result });
    }
    const after = await read();
    assert.equal(after.adoptionId, progress.adoptionId);
    assert.equal(after.save, progress.save, 'author-only conflict resolution wrote the formal progress head');
    assert.equal(watched.filter(row => row.exceptionDetails).length, 0);
    console.log('Task 0645 two native /game tabs: ' + JSON.stringify({ cases, unchangedProgress: after.save,
      unchangedAdoption: after.adoptionId, uncaught: 0 }));
  } catch (error) {
    console.error('CONTENT PROOF PEER PAGE:', await peer.dump().catch(String));
    throw error;
  } finally { await peer.close(); }
}
