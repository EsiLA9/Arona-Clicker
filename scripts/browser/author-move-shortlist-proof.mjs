import assert from 'node:assert/strict';

/** Native pointer/input proof on the already-open Author Maintenance page. */
export async function verifyAuthorMoveShortlist({ evaluate, clickVisible, typeLookup }, root, term) {
  const search = root + ' [data-diagnostic-move-query]';
  const path = root + ' [data-diagnostic-move-path]';
  const row = root + ' [data-diagnostic-move-row="0"]';
  await typeLookup(search, 'not-a-native-author-move-match');
  assert.equal(await evaluate(`Boolean(document.querySelector(${JSON.stringify(row)}))`), false);
  await typeLookup(search, term);
  const remembered = await evaluate(`(() => {
    const hit = document.querySelector(${JSON.stringify(row)});
    if (!hit) return false;
    window.__0659MoveProofRow = hit;
    return hit.getAttribute('aria-pressed') === 'false';
  })()`);
  assert.equal(remembered, true, 'search did not find a fresh movable declaration');
  try {
    await typeLookup(search, ' '+term.toUpperCase()+' ');
    assert.equal(await evaluate(`document.querySelector(${JSON.stringify(row)}) === window.__0659MoveProofRow`), true,
      'equivalent normalized search rebuilt its result row');
    await clickVisible(row);
    assert.equal(await evaluate(`(() => {
      const hit = document.querySelector(${JSON.stringify(row)});
      return hit === window.__0659MoveProofRow && hit.getAttribute('aria-pressed') === 'true'
        && document.activeElement === document.querySelector(${JSON.stringify(path)});
    })()`), true, 'clicking a move result rebuilt the row or did not hand focus to the destination');
  } finally {
    await evaluate('delete window.__0659MoveProofRow');
  }
}

/** Isolate 0659 from adoption, startup and reference-picker coverage. */
export async function runAuthorMoveShortlistProof({ evaluate, clickVisible, send, wait, watched }) {
  const office = 'base:init:schale_office';
  const source = 'story/maintenance-proof.json', destination = 'story/maintenance-target.json';
  const item = 'native-proof:activestory:native_move_entry';
  await clickVisible('[data-init-select="' + office + '"]');
  await clickVisible('[data-init-purchase="' + office + '"]');
  await wait(() => evaluate('__ui.game.state.unlockedInits.includes(' + JSON.stringify(office) + ')'), 'Schale Office did not unlock');
  await clickVisible('[data-init="' + office + '"]:not([data-init-confirm])');
  await clickVisible('[data-init="' + office + '"][data-init-confirm]');
  await wait(() => evaluate('__ui.game.state.activeInit === ' + JSON.stringify(office)), 'Schale Office did not open');
  const id = await evaluate(`(async () => {
    const { host } = __ui;
    const result = await host.packs.createEmptyAuthorEditingPack({ modId:'native-proof', versionId:'1' });
    if (!result.ok) throw Error(result.message);
    const id = result.packRecordId;
    const copy = await host.author.openAuthoringWorkingView(id);
    const entry = { id:${JSON.stringify(item)}, storyId:'native-proof:story:missing_fixture',
      availableInits:[], triggerCondition:{type:'AND',conditions:[]}, activation:{kind:'active'} };
    const next = host.author.workingCopies.writeFrom(copy, [{ path:${JSON.stringify(source)}, create:true,
      text:JSON.stringify({activeStories:[entry]}) }]);
    await host.author.workingCopies.flush(next);
    return id;
  })()`);
  await clickVisible('#world-editor-launch');
  const exists = selector => evaluate('!!document.querySelector(' + JSON.stringify(selector) + ')');
  await wait(() => exists('[data-editor-workspace]'), 'World did not open');
  if (!await exists('[data-editor-workspace-action="back"]')) await clickVisible('[data-editor-workspace-action="mode"]');
  await clickVisible('[data-editor-workspace-rail] [data-editor-work-type="author-maintenance"]');
  const packSelect = '[data-author-maintenance-pack]';
  await wait(() => exists(packSelect), 'The author maintenance rail did not open');
  await evaluate(`document.querySelector(${JSON.stringify(packSelect)}).focus()`);
  for (const [key, code] of [['End',35], ['Enter',13]]) {
    for (const type of ['rawKeyDown','keyUp']) {
      await send('Input.dispatchKeyEvent', {type,key,code:key,windowsVirtualKeyCode:code});
    }
  }
  assert.equal(await evaluate(`document.querySelector(${JSON.stringify(packSelect)}).value`), id, 'The wrong work package was selected');
  const root = '[data-author-maintenance-review]';
  await wait(() => exists(root + '[data-diagnostic-ready]'), 'The workbench did not mount a diagnostic report', 12000);
  await clickVisible(root + ' [data-diagnostic-mode="move"]');
  const typeLookup = async (selector, text) => {
    await clickVisible(selector);
    await send('Input.dispatchKeyEvent',{ type:'rawKeyDown',modifiers:2,key:'a',code:'KeyA',windowsVirtualKeyCode:65 });
    await send('Input.dispatchKeyEvent',{ type:'keyUp',modifiers:2,key:'a',code:'KeyA',windowsVirtualKeyCode:65 });
    await send('Input.insertText',{ text });
  };
  await verifyAuthorMoveShortlist({ evaluate, clickVisible, typeLookup }, root, 'native_move_entry');
  const saved = () => evaluate(`__ui.host.author.workingCopies.savedStamp(${JSON.stringify(id)}).head`);
  const before = await saved();
  await typeLookup(root + ' [data-diagnostic-move-path]', destination);
  await clickVisible(root + ' [data-diagnostic-action="preview-move"]');
  const plan = await evaluate(`document.querySelector('[data-diagnostic-plan]')?.innerText`);
  assert.match(plan, /maintenance-proof\.json.*maintenance-target\.json/s);
  assert.equal(await saved(), before, 'Preview wrote to author storage');
  await clickVisible(root + ' [data-diagnostic-action="accept-plan"]');
  await wait(async () => await saved() === before + 1, 'Move did not save one revision');
  const file = await evaluate(`(async () => JSON.parse(await __ui.host.author.workingCopies
    .authorSnapshot(${JSON.stringify(id)}).files.find(r => r.path === ${JSON.stringify(destination)}).bytes.text()))()`);
  assert.equal(file.activeStories[0]?.id, item, 'Move wrote the wrong declaration');
  assert.equal(watched.filter(row => row.exceptionDetails).length, 0);
  console.log('0659 NATIVE AUTHOR MOVE ' + JSON.stringify({ actualWorkbench: true, keptRow: true, destinationFocused: true, savedOneRevision: true, uncaught: 0 }));
}
