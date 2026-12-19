/** 0646: native active-run confirmation with a real, unmodified ticking game. */
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import JSZip from 'jszip';

const init = 'base:init:schale_office';
const theme = 'base:init:theme_showcase';
const mod = 'retire-intent-proof';
const entryId = mod + ':activestory:marker';
const storyId = mod + ':story:marker';
const original = '0646 原版标记';
const modified = '0646 改稿标记';
const quote = JSON.stringify;
const action = name => '[data-modal-action=' + quote(name) + ']';
const overview = '[data-topbar-action="world-lines"]';
const selection = target => '[data-init=' + quote(target) + '][data-init-confirm]';
const back = '[data-editor-workspace-action="back"]';
const ribbon = '.editor-workspace__ribbon';
const version = name => ribbon + ' [data-author-version=' + quote(name) + ']';

export async function runRetireIntentProof(harness) {
  const { send, evaluate, wait, clickVisible: click, ready, read, profile, receiveFileChooser, edited, parked, expectStale, watched } = harness;
  const inspect = (selector, prop = 'textContent') => evaluate('document.querySelector(' + quote(selector) + ')?.' + prop);
  const live = () => evaluate(`(() => {
    const { state, running, registry } = __ui.game;
    return { run: state.worldProgressId, init: state.activeInit, progress: state.progressId,
      running, totalFrames: state.totalFrames, balances: { ...state.resources },
      title: registry.activeStories.get(${quote(entryId)})?.openingTitle ?? null };
  })()`);
  const checkpoint = () => evaluate(`(async () => {
    const db = await new Promise((ok, no) => { const req = indexedDB.open('arona-clicker-engine');
      req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });
    try {
      const row = await new Promise((ok, no) => {
        const req = db.transaction('progress','readonly').objectStore('progress').get('current');
        req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error);
      });
      return { progress: row.checkpoint.progressId, save: row.saveRevision, adoption: row.adoptionId,
        selection: row.checkpoint.selection, worlds: row.checkpoint.worlds.map(world => world.worldProgressId) };
    } finally { db.close(); }
  })()`);
  const see = (selector, text) => wait(async () => (await inspect(selector))?.includes(text), selector + ' did not show ' + text);
  const press = async (key, virtual, modifiers = 0, code = key) => {
    for (const type of ['rawKeyDown', 'keyUp'])
      await send('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: virtual, modifiers });
  };
  const type = async (selector, text) => {
    await click(selector);
    await press('a', 65, 2, 'KeyA');
    await send('Input.insertText', { text });
  };
  const select = async (selector, value) => {
    const index = await wait(() => evaluate(`Array.from(document.querySelector(${quote(selector)})?.options ?? [])
      .findIndex(option => option.value === ${quote(value)}) + 1`), 'no option ' + value);
    await click(selector); await press('Home', 36);
    for (let i = 1; i < index; i++) await press('ArrowDown', 40);
    await press('Enter', 13);
    await wait(async () => await inspect(selector, 'value') === value, 'failed to select ' + value);
  };
  const enter = async (target = init) => {
    if (!await inspect(selection(target), 'getBoundingClientRect().width')) await click('[data-init=' + quote(target) + ']:not([data-init-confirm])');
    await click(selection(target));
    return wait(async () => {
      const state = await live(); return state.init === target && state.run && state;
    }, 'native entry did not establish its worldProgressId for ' + target);
  };
  const unlock = async target => {
    await click('[data-init-select=' + quote(target) + ']');
    await click('[data-init-purchase=' + quote(target) + ']');
    await wait(() => evaluate('__ui.game.state.unlockedInits.includes(' + quote(target) + ')'), target + ' was not unlocked');
  };
  const persistFromPlayerUi = async run => {
    await click('[data-service="settings"]');
    await click('[data-service="saves"]');
    await click('#save-game');
    const save = await wait(async () => {
      const current = await checkpoint();
      return current.worlds.includes(run) && current;
    }, 'the actual save page did not durably record the active world');
    await click('[data-service="game"]');
    return save;
  };
  let parkedRound;
  if (parked) {
    assert.equal(edited, false, 'Choose an independent editor or parked-round scenario.');
    await unlock(theme);
    const visited = await enter(theme);
    await persistFromPlayerUi(visited.run);
    await click(overview);
    await click('[data-park-current-init]');
    await wait(async () => (await live()).init === '', 'theme showcase did not park');
    parkedRound = await wait(() => evaluate('__ui.game.state.initSnapshots[' + quote(theme) + ']?.worldProgressId'), 'parked run missing');
    assert.equal(parkedRound, visited.run);
    await click('[data-selector-init-overview-back]');
  }
  await unlock(init);
  const started = await enter();
  const retiringRun = parkedRound ?? started.run;
  const originalHead = await persistFromPlayerUi(started.run);
  // Neither scenario pauses/ticks/sets the clock through the test harness. Observe real progress before opening the editor.
  await wait(async () => {
    const x = await live(); return x.running && x.totalFrames > started.totalFrames;
  }, 'live Office did not tick naturally');
  const editor = [];
  if (edited) {
    const work = '.workspace-column--center .workspace-column__header';
    const field = '[data-editor-key="working-entry-title"]';
    const consoleTab = type => '[data-editor-workspace-rail] [data-editor-work-type=' + quote(type) + ']';
    const zip = new JSZip();
    zip.file('datapack.json', JSON.stringify({ formatVersion: 2, modName: mod, name: '0646 Intent Proof', version: '1',
      dependencies: ['base'], definitions: ['story/marker.json'], order: { activeStories: [entryId] } }));
    zip.file('story/marker.json', JSON.stringify({
      stories: [{ id: storyId, name: '0646 marker story', startContext: { type: 'area', areaId: 'base:area:schale_main' },
        stages: { main: { advance: 'auto' } }, nodes: [{ id: 'line', type: 'talklet', stageId: 'main',
          content: { kind: 'narration', text: 'Retirement isolation marker' } }] }],
      activeStories: [{ id: entryId, storyId, availableInits: [init], openingTitle: original,
        activation: { kind: 'active' }, triggerCondition: { type: 'AND', conditions: [] } }],
    }));
    const archive = resolve(profile, '0646-retirement-author-source.zip');
    await writeFile(archive, await zip.generateAsync({ type: 'nodebuffer' }));
    await click('#world-editor-launch');
    if (!await inspect(back, 'getBoundingClientRect().width')) await click('[data-editor-workspace-action="mode"]');
    await click(consoleTab('pack-management'));
    await send('Page.setInterceptFileChooserDialog', { enabled: true });
    const chooser = receiveFileChooser();
    await click('[data-pack-import]');
    await send('DOM.setFileInputFiles', { backendNodeId: await chooser, files: [archive] });
    await send('Page.setInterceptFileChooserDialog', { enabled: false });
    await click(action('confirm-import'));
    await click('[data-pack-select=' + quote(mod + '@1') + ']');
    await click('[data-pack-create-editing=' + quote(mod + '@1') + ']');
    await type('[data-pack-editing-version]', '2-work');
    await click(action('create-versioned-editing-pack'));
    const record = await wait(() => evaluate(`__ui.host.packs.getPackCatalog().entries.find(row =>
      row.modName === ${quote(mod)} && row.version === '2-work' && row.editingMode === 'editing')?.id`), 'editable package not created');
    await click('[data-pack-select=' + quote(record) + ']');
    await click('[data-pack-enabled-toggle=' + quote(record) + ']');
    await click('[data-pack-apply]');
    await click(action('apply-datapack'));
    const remember = async title => {
      const observed = await wait(async () => {
        const state = await live(); return state.title === title && state;
      }, 'actual running Registry did not contain ' + title);
      assert.equal(observed.run, started.run, 'adopting authorship restarted the live world');
      assert.equal(observed.progress, started.progress, 'adopting authorship changed the player archive');
      const persisted = await checkpoint();
      assert.ok(persisted.worlds.includes(started.run));
      editor.push({ title, run: observed.run, adoption: persisted.adoption, save: persisted.save, frames: observed.totalFrames });
    };
    await remember(original);
    const leave = async () => {
      if (!await inspect(back, 'getBoundingClientRect().width')) return;
      await click(back);
      if (await inspect(action('return-current-workspace'), 'isConnected')) await click(action('return-current-workspace'));
      await wait(async () => !await inspect(back, 'getBoundingClientRect().width'), 'did not return to actual game');
    };
    await leave();
    const openEntry = async expected => {
      await click('#story-editor-launch');
      const left = '[data-column-instance="editor-workbench/editor-explorer"]';
      const sources = left + ' select[data-editor-source]';
      await select(left + ' [data-editor-explorer-control="category"]', 'entries');
      if (!await inspect(sources, 'getBoundingClientRect().width')) await click(left + ' [data-editor-explorer-control="filters"]');
      await select(sources, 'pack:' + record);
      await type(left + ' input[data-editor-explorer-query]', entryId);
      const rows = left + ' [data-editor-placement-select]';
      const row = await wait(() => evaluate(`[...document.querySelectorAll(${quote(rows)})].find(row =>
        row.textContent.includes(${quote(expected)}))?.dataset.editorPlacementKey`), 'native Story tree did not find ' + expected);
      await click(rows + '[data-editor-placement-key=' + quote(row) + ']');
      await see(work, expected);
    };
    const authorHead = () => evaluate('__ui.host.author.workingCopies.savedStamp(' + quote(record) + ')?.head');
    const save = async before => {
      await click('.story-editor-document-controls [data-editor-action="save"]');
      await wait(async () => await authorHead() > before
        && await evaluate('!__ui.host.author.workingCopies.hasUnsavedWork'), 'the actual author revision did not persist');
    };
    const adopt = async title => {
      await click(back);
      await click(action('review-and-return-workspace'));
      await click('[data-pack-application-options] > summary');
      await click(action('preflight-datapack'));
      await see('[data-pack-preflight-status]', '检查通过');
      await click(action('apply-datapack'));
      await wait(async () => !await inspect(back, 'getBoundingClientRect().width'), 'explicit adoption did not return to game');
      await remember(title);
    };
    await openEntry(original);
    const r0 = await authorHead();
    await type(field, modified);
    await see(work, modified);
    await save(r0);
    assert.equal((await live()).title, original, 'working-file edit silently replaced the game');
    await adopt(modified);
    assert.notEqual(editor[1].adoption, editor[0].adoption, 'editing did not produce an adopted game');

    await openEntry(modified);
    const r1 = await authorHead();
    await click(version('baseline'));
    await see(work, original);
    assert.equal(await inspect(field, 'readOnly'), true);
    await click(version('use'));
    await see(ribbon + ' [data-author-version-warning]', '其他声明不变');
    await click(version('use'));
    await wait(async () => await inspect(version('current'), "getAttribute('aria-pressed')") === 'true'
      && await inspect(field, 'value') === original, 'confirmed single declaration was not restored');
    await save(r1);
    assert.equal((await live()).title, modified, 'restoring work adopted it without consent');
    await adopt(original);
    assert.notEqual(editor[2].adoption, editor[1].adoption, 'restored declaration was not explicitly adopted');
  }

  const running = await wait(async () => {
    const now = await live(); return now.running && now.init === init && now;
  }, 'retirement scenario had no running game');
  assert.equal(running.run, started.run);
  if (edited || parked) {
    await click(overview);
    if (parked) {
      await click('[data-selector-init-overview-back]');
      await click('[data-init-select=' + quote(theme) + ']');
      await click('[data-init=' + quote(theme) + ']:not([data-init-confirm])');
    }
    await click('[data-retire-init=' + quote(parked ? theme : init) + ']');
  } else {
    await click('[data-retire-init-run]');
  }
  const confirm = action('retire-run');
  const trace = () => evaluate(`JSON.stringify({
    route: __ui.getCurrentSurfaceToken().key, selector: Boolean(document.querySelector('.selector-shell')),
    modal: Boolean(document.querySelector('[data-modal-action="retire-run"]')),
    overview: __ui.selectorPage.previewedInitId,
    active: __ui.game.state.activeInit, running: __ui.game.running,
    toasts: Array.from(document.querySelectorAll('.toast-message')).map(row => row.textContent),
  })`).then(JSON.parse);
  await see(confirm, '重开');
  const at = performance.now();
  const before = await live();
  const routeOpened = await trace();
  assert.ok(before.running, 'opening the retirement confirmation paused the timer');
  await sleep(3150);
  const after = await wait(async () => {
    const now = await live(); return now.totalFrames >= before.totalFrames + 2 && now;
  }, 'less than two genuine committed ticks passed during confirmation', 12000);
  assert.ok(after.running);
  assert.equal(after.run, started.run);
  const waitedMs = Math.round(performance.now() - at);
  const beforeConfirm = await checkpoint();
  assert.ok(waitedMs >= 3000);
  assert.ok(beforeConfirm.worlds.includes(retiringRun), 'the round under confirmation was never durably present');
  const routeRead = await trace();
  await click(confirm); // Exactly one native activation after reading the consequences.
  await sleep(120);
  const routeClicked = await trace();
  if (expectStale) {
    await see('body', '预览已过期');
    assert.equal((await live()).run, started.run);
    assert.equal(watched.filter(row => row.exceptionDetails).length, 0);
    console.log('Task 0646 native red: ' + JSON.stringify({ edited, editor, waitedMs, before, after, beforeConfirm,
      schema: (await read()).version, uncaught: watched.filter(row => row.exceptionDetails).length }));
    return;
  }
  const retired = await wait(async () => {
    const saved = await checkpoint();
    const state = await live();
    return !saved.worlds.includes(retiringRun) && state.init === (parked ? init : '') && saved;
  }, 'after one click, the old round was not durably retired', 6500).catch(async error => {
    console.error('RETIRE TRACE: ' + JSON.stringify({ editor, before, after, routeOpened, routeRead, routeClicked,
      routeLatest: await trace(), beforeConfirm, durableNow: await checkpoint() }));
    throw error;
  });
  if (parked) {
    const retained = await live();
    assert.equal(retained.run, started.run, 'retiring a parked round changed the active one');
    assert.ok(retained.running, 'the active round stopped');
    assert.ok(retained.totalFrames >= after.totalFrames, 'active ticks were lost');
    assert.ok(retained.balances['base:resource:credit'] >= after.balances['base:resource:credit'], 'active production was lost');
  }
  assert.equal(retired.progress, originalHead.progress);
  assert.equal(retired.adoption, beforeConfirm.adoption);

  const originalPage = await evaluate('performance.timeOrigin');
  await send('Page.reload', { ignoreCache: true });
  await ready(originalPage);
  const cold = await checkpoint();
  assert.equal(cold.adoption, beforeConfirm.adoption);
  assert.ok(!cold.worlds.includes(retiringRun));
  if (parked) {
    const active = await live();
    assert.equal(active.init, init);
    assert.equal(active.run, started.run);
    assert.ok(active.totalFrames >= after.totalFrames);
    assert.ok(active.balances['base:resource:credit'] >= after.balances['base:resource:credit']);
    assert.equal(watched.filter(row => row.exceptionDetails).length, 0);
    console.log('Task 0646 parked isolation: ' + JSON.stringify({ retiringRun, waitedMs, before, after, beforeConfirm,
      routeOpened, routeRead, routeClicked, retired, cold, active, clicks: 1, uncaught: 0 }));
    return;
  }
  assert.equal((await live()).init, '');
  const restarted = await enter();
  assert.notEqual(restarted.run, started.run);
  const newRound = await persistFromPlayerUi(restarted.run);
  assert.ok(newRound.worlds.includes(restarted.run));
  assert.ok(!newRound.worlds.includes(started.run));
  assert.equal(restarted.title, edited ? original : null, 'cold/new game changed the adopted marker');
  assert.equal(watched.filter(row => row.exceptionDetails).length, 0);
  console.log('Task 0646 native outcome: ' + JSON.stringify({ edited, editor, waitedMs, before, after, beforeConfirm, routeOpened, routeRead, routeClicked, retired, cold, restarted, newRound, clicks: 1, uncaught: 0 }));
}
