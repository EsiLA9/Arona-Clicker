/** Native /game editor-version proof. Only the fixture relocation uses a scripted author-file write. */
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import JSZip from 'jszip';

const mod = 'version-proof';
const init = 'base:init:schale_office';
const id = {
  passive: mod + ':passivestory:passive_' + 'n'.repeat(55),
  a: mod + ':activestory:a', b: mod + ':story:b', padding: mod + ':story:padding',
  c: mod + ':character:c', d: mod + ':item:d',
};
const file = {
  entry: 'entries/before.json', story: 'story/before.json', shared: 'data/current.json',
  character: 'roles/c.json', item: 'items/d.json',
};
const node = text => ({ id: 'evidence-line', type: 'talklet', content: { kind: 'narration', text } });
const story = (key, title, text) => ({
  id: key, name: title, startContext: { type: 'area', areaId: 'base:area:schale_main' }, nodes: [node(text)],
});
const padding = () => ({ ...story(id.padding, 'Padding for full baseline parsing', 'Not selected'), publicDescription: '字'.repeat(90_000) });
const a = revision => ({
  id: id.a, storyId: id.b, openingTitle: 'Proof Entry A' + revision, availableInits: [init], activation: { kind: 'active' },
  triggerCondition: { type: 'AND', conditions: revision === 1 ? [
    { target: 'resource', key: 'base:resource:credit', comparator: '>=', value: 999999999 },
  ] : [] },
});
const parity = process.argv.includes('--proof-entry-parity');
const analysis = process.argv.includes('--proof-author-analysis');
const ribbonOnly = process.argv.includes('--proof-ribbon');
const analysisIds = { c: mod + ':story:analysis_from_current', d: mod + ':story:analysis_from_prior',
  x: mod + ':activestory:analysis_x', y: mod + ':activestory:analysis_y' };
const analysisFile = 'story/analysis-unopened.json';
const analysisStory = (key, name, flag) => {
  const doc = story(key, name, name);
  doc.nodes.push({ id: 'set-flag', type: 'operation', action: {kind:'localFlag',op:'set',name:flag,value:true} });
  return doc;
};
const analysisEntry = (key, called) => ({
  ...a(1), id:key, openingTitle:key,
  ...(called ? {followUps: [{id:'call-a', waitFor:{kind:'next-enter-area',areaId:'base:area:schale_main'},
    outcome:{kind:'start-story-entry',storyEntryId:id.a}}]} : {}),
});
const analysisParts = (caller = analysisIds.x, flag = 'analysis-flag-prior') => ({
  stories: [analysisStory(analysisIds.c,'Analysis C current','analysis-flag-current'),
    analysisStory(analysisIds.d,'Analysis D prior',flag)],
  activeStories: [analysisEntry(analysisIds.x,caller===analysisIds.x),analysisEntry(analysisIds.y,caller===analysisIds.y)],
});
const passiveParts = parity ? { passiveStories: [{ id: id.passive, storyId: id.b, availableInits: [init],
  publicDescription: '可复制的被动 Entry 说明', triggerCondition: {type:'AND', conditions:[]}, activation: { kind:'random', repeatable:true, weight:2 } }] } : {};
const b = revision => {
  const doc = story(id.b, 'Proof Story B' + revision, 'ENGINE-PROOF-B' + revision);
  if (analysis) doc.nodes.push({ id: 'route-proof', type:'transfer', transfer:{mode:'goto',storyId:revision===2?analysisIds.d:analysisIds.c} });
  return doc;
};
const c = revision => ({
  id: id.c, name: 'Proof Role C' + revision, displayName: 'Proof Role C' + revision,
  school: '夏莱', rarity: 'common', description: 'ROLE-PROOF-C' + revision,
});
const ribbonRoles = revision => ribbonOnly ? Array.from({ length:21 }, (_, index) => ({
  ...c(revision), id: mod + ':character:ribbon_' + String(index).padStart(2, '0'),
  name: 'Ribbon ' + String(index).padStart(2, '0') + ' R' + revision,
  displayName: 'Ribbon ' + String(index).padStart(2, '0') + ' R' + revision,
})) : [];
const d = revision => ({ id: id.d, name: 'Proof Item D' + revision, description: 'ITEM-PROOF-D' + revision,
  type: 'material', rarity: 'common', maxStack: 9 });
const coreParts = revision => revision === 1 ? {
  [file.entry]: { activeStories: [a(1)], ...passiveParts }, [file.story]: { stories: [padding(), b(1)] },
  [file.character]: { characters: [c(1), ...ribbonRoles(1)] }, [file.item]: { items: [d(1)] },
} : revision === 2 ? {
  [file.entry]: { activeStories: [a(2)], ...passiveParts }, [file.story]: { stories: [padding(), b(2)] },
  [file.character]: { characters: [c(2), ...ribbonRoles(2)] }, [file.item]: { items: [d(2)] },
} : {
  [file.story]: { stories: [padding()] }, [file.shared]: { items: [d(revision)], stories: [b(revision)], activeStories: [a(revision)], ...passiveParts },
  [file.character]: { characters: [c(revision), ...ribbonRoles(revision)] },
};
const parts = revision => ({ ...coreParts(revision), ...(analysis ? {[analysisFile]:analysisParts()} : {}) });
const relevant = { a: 'activeStories', b: 'stories', c: 'characters', d: 'items' };
const action = name => '[data-modal-action=' + JSON.stringify(name) + ']';
const version = mode => '.editor-workspace__ribbon [data-author-version=' + JSON.stringify(mode) + ']';
const title = '.workspace-column--center .workspace-column__header';
const right = '.workspace-column--right';
const explorer = '[data-column-instance="editor-workbench/editor-explorer"]';
const query = explorer + ' input[data-editor-explorer-query]';
const resultRows = explorer + ' [data-editor-placement-select]';

export async function runContentVersionsProof(harness) {
  const { send, evaluate, wait, clickVisible, ready, read, profile, receiveFileChooser, watched, baselineOnly } = harness;
  const inspect = (selector, field = 'textContent') => evaluate(
    'document.querySelector(' + JSON.stringify(selector) + ')?.' + field);
  const type = async (selector, text) => {
    await clickVisible(selector);
    for (const event of ['rawKeyDown', 'keyUp']) await send('Input.dispatchKeyEvent', {
      type: event, modifiers: 2, key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65,
    });
    await send('Input.insertText', { text });
  };
  const press = async (key, virtual) => {
    for (const type of ['rawKeyDown', 'keyUp']) {
      await send('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: virtual });
    }
  };
  const select = async (selector, expected) => {
    const found = await wait(() => evaluate(`Array.from(document.querySelector(${JSON.stringify(selector)})?.options ?? [])
      .map(option => option.value).indexOf(${JSON.stringify(expected)}) + 1`), 'missing option ' + expected + ' in ' + selector);
    await clickVisible(selector);
    await press('Home', 36);
    for (let i = 1; i < found; i++) await press('ArrowDown', 40);
    await press('Enter', 13);
    await wait(async () => await inspect(selector, 'value') === expected, 'selection did not apply: ' + expected);
  };
  const tabId = () => evaluate('__ui.editor.browseInstances.activeId');
  const visibleText = (selector, text, failure) => wait(async () => (await inspect(selector))?.includes(text), failure ?? 'missing ' + text);
  const entryTitle = '[data-editor-key="working-entry-title"]';
  // A reload may restore the workbench itself, including the last pack tab.
  // In that case use its actual Story rail instead of looking for a game HUD button.
  const openStoryWorkbench = async () => {
    if (await inspect('[data-editor-workspace-rail]', 'isConnected')) await clickVisible(rail('story'));
    else await clickVisible('#story-editor-launch');
  };
  const rail = type => '[data-editor-workspace-rail] [data-editor-work-type=' + JSON.stringify(type) + ']';
  const treeOpen = async (label, expectedTitle = label, needle = label) => {
    await type(query, needle);
    const hit = await wait(() => evaluate(`[...document.querySelectorAll(${JSON.stringify(resultRows)})]
      .find(row => row.textContent.includes(${JSON.stringify(label)}))?.dataset.editorPlacementKey`), 'search missed ' + label);
    await clickVisible(resultRows + '[data-editor-placement-key=' + JSON.stringify(hit) + ']');
    await visibleText(title, expectedTitle, 'document did not open through the left search row ' + label);
  };
  const replay = '[data-preview-stream]';
  const preview = '.editor-workspace__ribbon [data-authoring-action="preview"]';
  const closePreview = '.editor-workspace__ribbon [data-authoring-action="close-preview"]';
  const back = '[data-editor-workspace-action="back"]';

  // Provision the actual previous project via the product file chooser. CDP only hands a real ZIP to the selected input.
  const previous = parts(1);
  const zip = new JSZip();
  zip.file('datapack.json', JSON.stringify({ formatVersion: 2, modName: mod, name: 'Editor Versions Proof', version: '1',
    dependencies: ['base'], definitions: Object.keys(previous), order: {
      activeStories: [id.a, ...(analysis ? [analysisIds.x,analysisIds.y] : [])], ...(parity ? { passiveStories:[id.passive] } : {}), characters: [id.c, ...ribbonRoles(1).map(role => role.id)], items: [id.d],
    } }));
  for (const [path, value] of Object.entries(previous)) zip.file(path, JSON.stringify(value));
  const upload = resolve(profile, 'editor-content-versions-proof.zip');
  await writeFile(upload, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
  assert.ok(Buffer.byteLength(JSON.stringify(previous[file.story])) > 256 * 1024);

  // The unrelated graph target can be offscreen; focus it for this Ribbon scenario.
  if (ribbonOnly) {
    const officeNode = "[data-init-select=\"base:init:schale_office\"]";
    await wait(() => evaluate('!!document.querySelector(' + JSON.stringify(officeNode) + ')'), 'fixture office not in the graph');
    await evaluate('document.querySelector(' + JSON.stringify(officeNode) + ').focus()');
    for (const type of ['rawKeyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key:'Enter', code:'Enter', windowsVirtualKeyCode:13 });
  } else await clickVisible('[data-init-select="' + init + '"]');
  await clickVisible('[data-init-purchase="' + init + '"]');
  await clickVisible('[data-init="' + init + '"]:not([data-init-confirm])');
  await clickVisible('[data-init="' + init + '"][data-init-confirm]');
  await wait(() => evaluate('__ui.game.state.activeInit === ' + JSON.stringify(init)), 'first native office entry failed');
  // Stop the clock in setup so elapsed autosaves cannot mask the adoption comparisons.
  await evaluate('(async () => { __ui.commands.stop(); await __ui.host.progress.persistProgress(); })()');
  const openInlineAuthor = async () => {
    await clickVisible('[data-next-hud-menu-toggle]');
    await clickVisible('[data-next-hud-menu] [data-service="settings"]');
    await clickVisible('#advanced-editor-launch');
    await wait(async()=>await inspect('[data-editor-workspace-rail]','isConnected')||await inspect('[data-editor-workspace-action="mode"]','isConnected'),'advanced editor did not mount');
  };
  if (process.argv.includes('--proof-inline-affectors')) await openInlineAuthor();
  else await clickVisible('#world-editor-launch');
  if (!await inspect(back, 'isConnected')) await clickVisible('[data-editor-workspace-action="mode"]');
  await clickVisible(rail('pack-management'));
  await send('Page.setInterceptFileChooserDialog', { enabled: true });
  const chooser = receiveFileChooser();
  await clickVisible('[data-pack-import]');
  const backendNodeId = await chooser;
  await send('DOM.setFileInputFiles', { backendNodeId, files: [upload] });
  await send('Page.setInterceptFileChooserDialog', { enabled: false });
  await clickVisible(action('confirm-import'));
  await clickVisible('[data-pack-select="' + mod + '@1"]');
  await clickVisible('[data-pack-create-editing="' + mod + '@1"]');
  await type('[data-pack-editing-version]', '2-work');
  await clickVisible(action('create-versioned-editing-pack'));
  const recordId = await wait(() => evaluate(`__ui.host.packs.getPackCatalog().entries.find(row =>
      row.modName === ${JSON.stringify(mod)} && row.version === '2-work' && row.editingMode === 'editing')?.id`),
    'cloning the preceding project did not produce an editable project');
  const quotedRecord = JSON.stringify(recordId);
  await clickVisible('[data-pack-select=' + quotedRecord + ']');
  await clickVisible('[data-pack-enabled-toggle=' + quotedRecord + ']');
  await clickVisible('[data-pack-apply]');
  await clickVisible(action('apply-datapack'));
  await wait(() => evaluate(`__ui.host.packs.getRunningPackId(${JSON.stringify(mod)}) === ${quotedRecord}`), 'fixture adoption did not load');
  if (await inspect(back, 'isConnected')) {
    await clickVisible(back);
    if (await inspect(action('return-current-workspace'), 'isConnected')) await clickVisible(action('return-current-workspace'));
    await wait(async () => !await inspect(back, 'isConnected'), 'did not leave the pack workbench');
  }

  const registry = () => evaluate(`(() => {
    const r = __ui.game.registry, ids = ${JSON.stringify(id)};
    return { a: r.activeStories.get(ids.a)?.openingTitle, b: r.stories.get(ids.b)?.nodes[0].content.text,
      c: r.characters.get(ids.c)?.displayName, d: r.items.get(ids.d)?.name };
  })()`);
  const savedHead = () => evaluate('__ui.host.author.workingCopies.savedStamp(' + quotedRecord + ')?.head');
  if (process.argv.includes('--proof-inline-affectors')) {
    if(!await inspect(back,'isConnected')) await openInlineAuthor();
    if (!await inspect(back,'isConnected')) await clickVisible('[data-editor-workspace-action="mode"]');
    await clickVisible(rail('economy'));
    const itemRow=await wait(()=>evaluate(`[...document.querySelectorAll('[data-entity-open]')].find(row=>row.textContent.includes(${JSON.stringify(d(1).name)}))?.dataset.entityOpen`),'proof item absent from the actual Rail');
    await clickVisible('[data-entity-open='+JSON.stringify(itemRow)+']');
    const field='[data-inline-affectors="affectors"]';
    await clickVisible(field+' [data-neo-gap]');
    assert.equal(await inspect(field+' details','open'),false,'normal bundle raw editor should start collapsed');
    await type(field+' [data-inline-affector-label]','Inline proof');
    await clickVisible(field+' [data-inline-entry-op="effects"]');
    await wait(()=>inspect('[data-working-list-rows]','isConnected'),'effect editor not open');
    await clickVisible('.app-modal.is-open .modal-close');
    await clickVisible(field+' [data-neo-row-action="copy"]');
    const before=await savedHead();
    await clickVisible('[data-entity-save]');
    const values=await wait(async()=>{
      const head=await savedHead();
      if(!head||head===before)return;
      return evaluate(`(()=>{const copy=__ui.host.author.workingCopies.get(${quotedRecord});const raw=copy.changes[${JSON.stringify(file.item)}]?.text??copy.changes[${JSON.stringify(file.item)}];return raw&&JSON.parse(raw).items[0].affectors})()`);
    },'author save receipt did not persist inline field',10000);
    assert.deepEqual(values,[{label:'Inline proof',entries:[{effects:[]}]},{label:'Inline proof',entries:[{effects:[]}]}]);
    console.log('INLINE AFFECTOR AUTHOR PROOF',JSON.stringify({record:recordId,values,head:await savedHead()}));
    return;
  }
  const edit = async (revision, previousRevision) => {
    // Fixture preparation only: go through production acceptance and save for repeatable file relocations.
    // Neither the version reader, success store, candidate overlay, nor player progress is mutated by a test double.
    const old = parts(previousRevision), next = parts(revision);
    const changes = [
      ...Object.keys(old).filter(path => !Object.hasOwn(next, path)).map(path => ({ path, text: null })),
      ...Object.entries(next).map(([path, rows]) => ({ path, text: JSON.stringify(rows), ...(old[path] ? {} : { create: true }) })),
    ];
    await evaluate(`(async () => {
      const copies = __ui.host.author.workingCopies;
      const current = await __ui.host.author.openAuthoringWorkingView(${quotedRecord});
      await copies.flush(copies.writeFrom(current, ${JSON.stringify(changes)}));
    })()`);
  };
  if (harness.conflictOnly) {
    await edit(3, 1);
    const { runContentVersionsConflict } = await import('./content-versions-conflict.mjs');
    await runContentVersionsConflict(harness, {
      recordId, shared: file.shared, role: file.character, initialHead: await savedHead(),
    });
    return;
  }
  if (process.argv.includes('--proof-rejected')) {
    await edit(3, 1);
    const formal = await read();
    const rc = JSON.stringify(recordId);
    const itemKey = JSON.stringify(id.d);
    const readStamp = () => evaluate(`(async () => {
      const db = await new Promise((yes,no) => {
        const r = indexedDB.open('arona-clicker-engine'); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error);
      });
      try { return await new Promise((yes,no) => {
        const tx = db.transaction(['author-pack','author-receipts']);
        const author = tx.objectStore('author-pack').get(${rc});
        author.onerror = () => no(author.error);
        author.onsuccess = () => {
          const row = tx.objectStore('author-receipts').get([['last-runnable'], ${rc}, author.result.recordEpoch,
            ${JSON.stringify(mod)}, 'items', ${itemKey}]);
          row.onerror = () => no(row.error);
          row.onsuccess = () => yes(row.result?.value?.name ?? null);
        };
      }); } finally { db.close(); }
    })()`);
    const originalStamp = await readStamp();
    assert.equal(originalStamp, d(1).name, 'the setup did not produce a real prior success record');
    const syntax = parts(3)[file.shared];
    const malformed = { ...syntax, items: [d(3), { ...d(3), name:'Duplicate current item' }] };
    await evaluate(`(async () => {
      const copies = __ui.host.author.workingCopies;
      const copy = copies.get(${rc});
      await copies.flush(copies.writeFrom(copy, [{ path:${JSON.stringify(file.shared)},
        text:${JSON.stringify(JSON.stringify(malformed))} }]));
    })()`);
    const priorHead = await savedHead();
    await openStoryWorkbench();
    await clickVisible(back);
    await clickVisible(action('review-and-return-workspace'));
    await clickVisible('[data-pack-application-options] > summary');
    await clickVisible(action('preflight-datapack'));
    await wait(async () => {
      const text = await inspect('[data-pack-preflight-status]');
      return text?.includes(id.d) && /重复|不唯一|duplicate/i.test(text);
    }, 'duplicate declaration not visibly rejected');
    assert.equal(await readStamp(), originalStamp);
    assert.equal(await savedHead(), priorHead);
    assert.deepEqual(await read(), formal);
    await clickVisible(action('apply-datapack'));
    await visibleText('[data-workbench-apply-failure]', '内容检查', 'confirmed adoption did not explain why it was rejected');
    await clickVisible('[data-workbench-revisions] > summary');
    await visibleText('[data-workbench-apply-detail]', id.d, 'optional details did not contain the duplicate identity');
    assert.equal(await readStamp(), originalStamp);
    assert.equal(await savedHead(), priorHead);
    assert.deepEqual(await read(), formal);
    assert.equal((await registry()).d, d(1).name);
    assert.equal(watched.filter(event => event.exceptionDetails).length, 0);
    console.log('Task 0645 rejected duplicate: ' + JSON.stringify({
      id:id.d, saved:priorHead, lastRunnable:originalStamp, unchangedAdoption:formal.adoptionId, uncaught:0,
    }));
    return;
  }
  const first = await read();
  assert.deepEqual(await registry(), { a: a(1).openingTitle, b: b(1).nodes[0].content.text,
    c: c(1).displayName, d: d(1).name });
  await edit(2, 1);
  await openStoryWorkbench();
  if (process.argv.includes('--proof-readiness')) {
    // Probe only the source read boundary; document opening, version clicks, persistence,
    // and edit/read-only transitions are the actual product running against native IDB.
    await evaluate(`(async () => {
      const { AuthorContentSources } = await import('/src/data-services/authoring/author-content-sources.ts');
      const watched = { [${JSON.stringify(id.b)}]:'lastRunnable', [${JSON.stringify(id.padding)}]:'baseline' };
      const read = AuthorContentSources.prototype.read;
      const holds = {};
      window.versionReadinessProbe = { holds, restore: () => { AuthorContentSources.prototype.read = read; } };
      for (const key of Object.keys(watched)) {
        const slot = holds[key] = { reads: 0 };
        slot.gate = new Promise(yes => { slot.release = yes; });
      }
      AuthorContentSources.prototype.read = function(key, mode, ...args) {
        if (watched[key.id] !== mode) return read.call(this, key, mode, ...args);
        const slot = holds[key.id];
        slot.reads++;
        return slot.gate.then(() => read.call(this, key, mode, ...args));
      };
    })()`);
    const editor = '[data-story-working-node-body]';
    const history = '[data-editor-workspace][data-author-file-history]';
    const pendingCount = key => evaluate(`versionReadinessProbe.holds[${JSON.stringify(key)}].reads`);
    const readiness = [];
    try {
      if (!await evaluate(`[...document.querySelector(${JSON.stringify(explorer + ' [data-editor-explorer-control="category"]')})?.options ?? []]
        .some(option => option.value === 'stories')`)) await clickVisible(rail('story'));
      await select(explorer + ' [data-editor-explorer-control="category"]', 'stories');
      const source = explorer + ' select[data-editor-source]';
      if (!await inspect(source, 'getBoundingClientRect().width')) await clickVisible(explorer + ' [data-editor-explorer-control="filters"]');
      if (await inspect(source, 'isConnected')) await select(source, 'pack:' + recordId);
      for (const [key, name, firstMode, pendingMode, draft, historical] of [
        [id.b, b(2).name, 'baseline', 'trial', 'ENGINE-PROOF-B2', 'ENGINE-PROOF-B1'],
        [id.padding, padding().name, 'trial', 'baseline', 'Not selected', 'Not selected'],
      ]) {
        await treeOpen(name, name, key);
        await wait(async () => await pendingCount(key) === 1, 'held source was not requested once');
        await wait(async () => (await inspect(version(firstMode), 'disabled')) === false,
          firstMode + ' remained blocked by an unrelated source');
        assert.equal(await inspect(version(pendingMode), 'disabled'), true);
        await visibleText('[data-editor-node]', draft);
        await clickVisible(version(firstMode));
        await wait(() => inspect(history, 'isConnected'), 'version did not enter read-only');
        await visibleText('[data-editor-node]', historical);
        await clickVisible('[data-editor-node]');
        await wait(async () => (await inspect('[data-story-body-node]', 'readOnly')) === true, 'historical body is not read-only');
        await clickVisible(version('current'));
        await wait(async () => !await inspect(history, 'isConnected'), 'did not return to editing');
        await clickVisible('[data-editor-node]');
        await wait(async () => (await inspect(editor, 'readOnly')) === false, 'return before release did not restore editing');
        await visibleText('[data-editor-node]', draft);
        assert.equal(await pendingCount(key), 1, 'a switch started duplicate pending work');
        await evaluate(`versionReadinessProbe.holds[${JSON.stringify(key)}].release()`);
        await wait(async () => (await inspect(version(pendingMode), 'disabled')) === false, 'released source did not become available');
        readiness.push({ firstMode, pendingMode, heldReads: await pendingCount(key) });
      }
    } finally { await evaluate('versionReadinessProbe.restore()'); }
    assert.equal(watched.filter(event => event.exceptionDetails).length, 0);
    console.log('0656 NATIVE STORY VERSION READINESS: ' + JSON.stringify({ readiness, uncaught: 0 }));
    return;
  }
  // Opening the workbench now retains the last explorer (often packs). Select the
  // Story rail just as a player would before querying its category selector.
  if (!await evaluate(`[...document.querySelector(${JSON.stringify(explorer + ' [data-editor-explorer-control="category"]')})?.options ?? []].some(option=>option.value==='entries')`))
    await clickVisible(rail('story'));
  await select(explorer + ' [data-editor-explorer-control="category"]', 'entries');
  const sourceSelector = explorer + ' select[data-editor-source]';
  if (!await inspect(sourceSelector, 'getBoundingClientRect().width')) {
    await clickVisible(explorer + ' [data-editor-explorer-control="filters"]');
  }
  if (await inspect(sourceSelector, 'isConnected')) await select(sourceSelector, 'pack:' + recordId);
  await treeOpen(a(2).openingTitle, a(2).openingTitle, id.a);
  const entryTab = await tabId();
  await clickVisible(preview);
  await clickVisible("[data-preview-confirm]");
  await visibleText(replay, 'ENGINE-PROOF-B2', 'actual R2 preview did not play the B2 engine node');
  await clickVisible(closePreview);
  assert.equal((await read()).adoptionId, first.adoptionId, 'preview adopted the candidate');
  assert.equal((await registry()).b, 'ENGINE-PROOF-B1');
  if (process.argv.includes('--proof-preview-source')) {
    assert.equal(watched.filter(event => event.exceptionDetails).length, 0);
    console.log('Author preview played working B2, closed without replacing adopted B1 or its receipt; no uncaught exception.');
    return;
  }

  await edit(3, 2);
  // Open through the actual left directory after the entry/story/item relocated, not by physical address or JS tab dispatch.
  await treeOpen(a(3).openingTitle, a(3).openingTitle, id.a);
  if (parity) {
    const metrics = () => evaluate(`(() => {
      const positions = ['.story-editor-entry-id code', '.story-editor-entry-id span', '[data-linked-story-query]',
        '.story-editor-card-overview', '[data-linked-story-attachment] .story-identity-card', '[data-editor-key="working-entry-title"]',
        '[data-editor-key="working-entry-description"]'];
      const body = document.querySelector('[data-editor-entry-page]').getBoundingClientRect();
      return positions.map(selector => {
        const element = document.querySelector(selector);
        if (!element) return [selector, null];
        const r = element.getBoundingClientRect(), css = getComputedStyle(element);
        return [selector, element.tagName,
          ['fontFamily','fontSize','lineHeight','padding','margin','borderRadius','display','alignItems','boxSizing']
            .map(key => css[key]), [r.x - body.x, r.y - body.y, r.width, r.height].map(value => Math.round(value * 2) / 2)];
      });
    })()`);
    const save = await savedHead();
    const runs = {};
    for (const [kind, tag] of [['active', id.a], ['passive', id.passive]]) {
      if (kind === 'passive') {
        await type(query, tag);
        const hit = await wait(() => evaluate(`[...document.querySelectorAll(${JSON.stringify(resultRows)})]
          .find(row => row.textContent.includes('Proof Story B3') || row.title?.includes(${JSON.stringify(tag)}))?.dataset.editorPlacementKey`),
          'passive Entry absent from the directory');
        await clickVisible(resultRows + '[data-editor-placement-key=' + JSON.stringify(hit) + ']');
        await visibleText('.story-editor-entry-id code', tag);
      }
      runs[kind] = {};
      for (const choice of ['current', 'baseline', 'trial']) {
        await clickVisible(version(choice));
        await wait(async () => await inspect(version(choice), "getAttribute('aria-pressed')") === 'true'
          && await inspect(entryTitle, 'readOnly') === (choice !== 'current'), 'wrong Entry choice in parity fixture: ' + choice);
        const attachment = '[data-linked-story-attachment] .story-identity-card';
        await wait(() => inspect(attachment, 'isConnected'), 'normal live Story card missing: ' + kind + '/' + choice);
        const capture = await send('Page.captureScreenshot', { format:'png', captureBeyondViewport:false });
        await writeFile(resolve(profile, `entry-parity-${kind}-${choice}.png`), Buffer.from(capture.data, 'base64'));
        runs[kind][choice] = await metrics();
        assert.ok(runs[kind][choice].every(row => row[1]), 'parity requires actual controls/cards');
        if (choice !== 'current') {
          const text = await inspect(entryTitle, 'value');
          await clickVisible(entryTitle);
          await send('Input.insertText', {text:'READONLY MUST NOT WRITE'});
          assert.equal(await inspect(entryTitle, 'value'), text);
          assert.equal(await inspect('[data-linked-story-attachment] button','disabled'), false);
        }
      }
      // Source cannot change form geometry when comparable fields and localized labels have equal lengths.
      assert.deepEqual(runs[kind].baseline, runs[kind].current);
      assert.deepEqual(runs[kind].trial, runs[kind].current);
    }
    assert.equal(await savedHead(), save, 'Entry browsing changed the durable author revision');
    assert.equal((await read()).adoptionId, first.adoptionId, 'Entry browsing changed adopted content');
    assert.equal(watched.filter(event => event.exceptionDetails).length, 0);
    console.log('0649 ENTRY PARITY: ' + JSON.stringify({runs, profile, adopted:first.adoptionId, savedHead:save}));
    return;
  }
  const cssEntry = () => evaluate(`JSON.stringify(['.story-editor-entry-id code', '[data-linked-story-query]']
    .map(selector => { const element = document.querySelector(selector); if (!element) return undefined;
      const css = getComputedStyle(element); return [css.fontFamily, css.fontSize, css.lineHeight, css.padding, css.borderRadius]; }))`);
  const currentCss = await cssEntry();
  const beforeHistoricalHead = await savedHead();
  const baselineDisabled = await inspect(version('baseline'), 'disabled');
  if (baselineOnly) {
    console.log('Task 0645 baseline: ' + JSON.stringify({ loadedWorld: init, entryTab, afterMoveTab: await tabId(),
      beforeHistoricalHead, baselineDisabled, firstActualPreview: 'ENGINE-PROOF-B2', running: await registry() }));
  }
  assert.equal(baselineDisabled, false, 'the moved Entry still could not select its original declaration');
  await clickVisible(version('baseline'));
  await visibleText(title, a(1).openingTitle);
  assert.equal(await inspect(entryTitle, 'value'), a(1).openingTitle);
  assert.equal(await inspect(entryTitle, 'readOnly'), true);
  await clickVisible(entryTitle);
  await send('Input.insertText',{text:'SHOULD-NOT-WRITE'});
  assert.equal(await inspect(entryTitle, 'value'), a(1).openingTitle, 'historical form accepted user input');
  assert.equal(await cssEntry(), currentCss, 'current and historical Entry fields use different styles');
  assert.equal(await savedHead(), beforeHistoricalHead);
  assert.equal((await read()).adoptionId, first.adoptionId);
  if (baselineOnly) throw new Error('Baseline red assertion did not fail; verify checked-out revision before calling it red.');
  const currentEntryTab = await tabId();
  assert.equal(currentEntryTab, entryTab, 'moving a declaration created a different logical Entry tab');
  const inspectWorking = () => evaluate(`(() => {
    const copies = __ui.host.author.workingCopies;
    const view = copies.get(${quotedRecord});
    const file = view.baseline.find(file => file.path === ${JSON.stringify(file.shared)});
    const raw = JSON.parse(view.changes[file.path] ?? file.content);
    return { entry: raw.activeStories[0].openingTitle, story: raw.stories[0].nodes[0].content.text,
      item: raw.items[0].name, path: file.path, accepted: view.revision };
  })()`);
  const receipts = () => evaluate(`(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('arona-clicker-engine');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
    try {
      const result = await new Promise((resolve, reject) => {
        const tx = db.transaction(['author-pack', 'author-receipts'], 'readonly');
        const record = tx.objectStore('author-pack').get(${quotedRecord});
        tx.onabort = () => reject(tx.error);
        record.onsuccess = () => {
          const epoch = record.result.recordEpoch;
          const declarations = ${JSON.stringify(Object.entries(relevant).map(([label, table]) => [label, table, id[label]]))};
          Promise.all(declarations.map(([label, table, key]) => new Promise((yes, no)=>{
            const get = tx.objectStore('author-receipts').get([['last-runnable'], ${quotedRecord}, epoch,
              ${JSON.stringify(mod)}, table, key]);
            get.onerror = () => no(get.error);
            get.onsuccess = () => {
              const r = get.result;
              yes([label, r ? { value: r.value, path: r.path, at: r.preparedAt } : null]);
            };
          }))).then(entries => resolve(Object.fromEntries(entries)), reject);
        };
      });
      return result;
    } finally { db.close(); }
  })()`);
  const marked = await wait(async () => {
    const rows = await receipts();
    return rows.c?.value?.displayName === c(2).displayName && rows;
  }, 'native R2 preparation did not capture role C2');
  const draft3 = await inspectWorking();
  const historicCss = await cssEntry();
  const goTab = tab => clickVisible('[data-editor-workspace-action="activate"][data-editor-instance=' + JSON.stringify(tab) + ']');
  const closeTab = tab => clickVisible('[data-editor-workspace-action="close"][data-editor-instance=' + JSON.stringify(tab) + ']');
  const linked = '[data-linked-story-attachment] button';
  const followStory = async () => {
    assert.match(await inspect('[data-linked-story-attachment]'), new RegExp(id.b));
    await clickVisible(linked);
  };

  const pressed = async mode => {
    await wait(async () => await inspect(version(mode), "getAttribute('aria-pressed')") === 'true', 'wrong remembered mode: ' + mode);
    assert.deepEqual(await evaluate("[...document.querySelectorAll('.editor-workspace__ribbon [data-author-version][aria-pressed=true]')].map(el=>el.dataset.authorVersion)"), [mode]);
  };
  const lookForA = async expected => {
    if (!await evaluate(`[...document.querySelector(${JSON.stringify(explorer + ' [data-editor-explorer-control="category"]')})?.options ?? []]
      .some(option => option.value === 'entries')`)) await clickVisible(rail('story'));
    await select(explorer + ' [data-editor-explorer-control="category"]', 'entries');
    if (!await inspect(sourceSelector, 'getBoundingClientRect().width')) {
      await clickVisible(explorer + ' [data-editor-explorer-control="filters"]');
    }
    if (await inspect(sourceSelector, 'isConnected')) await select(sourceSelector, 'pack:' + recordId);
    await treeOpen(a(3).openingTitle, expected, id.a);
    assert.equal(await inspect(entryTitle, 'value'), expected);
  };
  const returnWithoutApplying = async () => {
    await clickVisible(back);
    await wait(async () => await inspect(action('return-current-workspace'), 'isConnected')
      || !await inspect(back, 'isConnected'), 'plain return had neither a confirmation nor a game surface');
    if (await inspect(action('return-current-workspace'), 'isConnected')) await clickVisible(action('return-current-workspace'));
    await wait(async () => !await inspect(back, 'isConnected'), 'plain return did not leave the workbench');
  };

  const graph = '.story-editor-relations';
  const flagTable = '.story-editor-flag-catalog';
  const awaitAnalysis = async (yes, no, caller, absentCaller, flag) => wait(async () => {
    const received = await evaluate(`(() => {
      const graph = document.querySelector(${JSON.stringify(graph)});
      return graph && {
        titles:[...graph.querySelectorAll('[data-editor-story-target]')].map(node=>node.dataset.editorStoryTarget),
        callers:[...graph.querySelectorAll('[data-editor-entry-target]')].map(node=>node.dataset.editorEntryTarget),
        flags:document.querySelector(${JSON.stringify(flagTable)})?.textContent ?? '',
      };
    })()`);
    return received?.titles.includes(yes) && !received.titles.includes(no) && received.callers.includes(caller)
      && !received.callers.includes(absentCaller) && received.flags.includes(flag) && received;
  }, 'effective Entry A analysis mismatch: ' + [yes, caller, flag].join(' / '));
  const beforeAnalysis = analysis ? await awaitAnalysis(analysisIds.c,analysisIds.d,analysisIds.x,analysisIds.y,'analysis-flag-current') : undefined;

  await followStory();
  await visibleText(title, b(3).name);
  const storyTab = await tabId();
  assert.notEqual(storyTab, currentEntryTab);
  await clickVisible(version('baseline'));
  await visibleText(title, b(1).name, 'large-file tail Story B1 not displayed');
  await clickVisible(version('trial'));
  await visibleText(title, b(2).name);
  await goTab(currentEntryTab);
  await visibleText(title, a(1).openingTitle, 'returning lost Entry A1');
  if (analysis) {
    const switched = await awaitAnalysis(analysisIds.d,analysisIds.c,analysisIds.x,analysisIds.y,'analysis-flag-prior');
    const saved = await savedHead();
    const active = await tabId();
    // Unopened documents are fixture-written with the actual author acceptance operation.
    // Deliberately do not use flush, explicit adoption, or UI projection refresh.
    const replace = (caller, flag) => evaluate(`(() => {
      const copies=__ui.host.author.workingCopies;
      copies.writeFrom(copies.get(${quotedRecord}), [{path:${JSON.stringify(analysisFile)},text:${JSON.stringify(JSON.stringify(analysisParts(caller,flag)))}}]);
    })()`);
    await replace(analysisIds.y,'analysis-flag-after');
    const changed = await awaitAnalysis(analysisIds.d,analysisIds.c,analysisIds.y,analysisIds.x,'analysis-flag-after');
    assert.equal(await tabId(),active);
    assert.equal(await savedHead(),saved);
    await pressed('baseline');
    assert.equal((await read()).adoptionId,first.adoptionId);
    assert.equal(watched.filter(row=>row.exceptionDetails).length,0);
    console.log('0648 EFFECTIVE AUTHOR ANALYSIS', JSON.stringify({ beforeAnalysis, switched, changed, active,saved, fixture:'unopened X/Y/D work-copy acceptance, no save or adopt' }));
    return;
  }
  await visibleText(linked, b(2).name, 'the Entry attachment ignored the target’s effective source');
  await visibleText('[data-editor-key="outgoing"] .story-editor-target-card', b(2).name,
    'the native right relation card did not use the same effective Story');


  await followStory();
  await visibleText(title, b(2).name, 'following the same ID reset its chosen Story B2');
  assert.equal(await tabId(), storyTab);
  if (!process.argv.includes('--proof-story-only') && !process.argv.includes('--proof-entry-parity')) {
    // A (baseline), B (last runnable) and D (current) share the same physical file.
    // The links and project are reopened, not held by the previous author session.
    await returnWithoutApplying();
    assert.equal((await read()).adoptionId, first.adoptionId);
    await openStoryWorkbench();
    await lookForA(a(1).openingTitle);
    await pressed('baseline');
    await followStory();
    await visibleText(title, b(2).name, 'B lost its remembered source after leaving the editor');
    await pressed('trial');
    assert.deepEqual(await inspectWorking(), draft3);
  }
  await clickVisible(version('current'));
  await visibleText(title, b(3).name);
  if (process.argv.includes('--proof-story-only')) {
    await goTab(currentEntryTab);
    await visibleText(title, a(1).openingTitle);
    await clickVisible(preview);
    await visibleText('[data-preview-check]', a(1).openingTitle, 'preview used A3 rather than A1');
    await clickVisible('[data-preview-confirm]');
    await visibleText('.story-preview-footer [role="status"]', '入口资格未通过');
    const organized = await wait(async () => {
      const rows = await receipts();
      return rows.b?.value?.nodes[0].content.text === 'ENGINE-PROOF-B3' && rows;
    }, 'selected history Entry trial did not organize current Story B3');
    assert.deepEqual(organized.a, marked.a);
    assert.equal((await read()).adoptionId, first.adoptionId);
    assert.equal(watched.filter(event=>event.exceptionDetails).length,0);
    console.log('0645 STORY PATH: moved A1 -> existing B2 tab -> current B3 -> isolated trial used A1/B3 and kept adopted instance');
    return;
  }
  await clickVisible(rail('characters'));
  await select(explorer + ' [data-editor-explorer-control="category"]', 'characters');
  await treeOpen(c(3).name, c(3).name, id.c);
  await clickVisible(version('trial'));
  await visibleText(title, c(2).name);
  const roleTab = await tabId();
  await closeTab(roleTab);
  for (const role of ribbonRoles(3)) {
    await treeOpen(role.name, role.name, role.id);
    await clickVisible(version('trial'));
    await pressed('trial');
    await closeTab(await tabId());
  }
  await lookForA(a(1).openingTitle);
  assert.equal(await cssEntry(), historicCss, 'source switches changed the native Entry field layout');
  assert.equal((await inspectWorking()).accepted, draft3.accepted);
  const choices = '.editor-workspace__ribbon [data-author-version-choices]';
  const openChoices = async () => {
    if (!await inspect(choices + ':popover-open', 'isConnected')) {
      await clickVisible('[popovertarget^="editor-ribbon-choices-"]');
      await wait(() => inspect(choices + ':popover-open', 'isConnected'), 'selected versions did not open');
    }
  };
  const compact = '[data-editor-ribbon-toggle]';
  const density = () => inspect('[data-editor-workspace-header]', 'dataset.editorWorkspaceRibbon');
  await send('Emulation.setDeviceMetricsOverride', { width:390, height:760, deviceScaleFactor:1, mobile:false });
  if (await density() !== 'compact') await clickVisible(compact);
  assert.equal(await density(), 'compact');
  const height = () => inspect('[data-editor-ribbon-scroll]', 'getBoundingClientRect().height');
  const barHeight = await height();
  assert.ok(barHeight <= 36);
  await openChoices();
  await visibleText(choices + ':popover-open', c(2).name, 'closing C hid a selected source that will affect preparation');
  assert.equal(await height(), barHeight, 'popover inflated the compact toolbar');
  if (ribbonOnly) {
    assert.equal(await inspect(choices + ':popover-open', 'querySelectorAll("[data-author-version-clear]").length'), 23);
    assert.ok(await inspect(choices + ':popover-open', 'scrollHeight > document.querySelector(' + JSON.stringify(choices) + ').clientHeight'));
  }
  await press('Escape', 27);
  await send('Emulation.clearDeviceMetricsOverride');
  if (ribbonOnly) {
    await clickVisible(preview);
    await visibleText('[data-preview-check]', a(1).openingTitle, 'scoped Ribbon preview did not use the selected version');
    await clickVisible(closePreview);
    await visibleText(title, a(1).openingTitle);
    assert.equal(await density(), 'compact');
    await send('Emulation.setDeviceMetricsOverride', { width:390, height:760, deviceScaleFactor:1, mobile:false });
    await openChoices();
    const clear = choices + ' [data-author-version-clear]:last-child';
    await clickVisible(clear);
    await wait(() => inspect('button[popovertarget^="editor-ribbon-choices-"]', 'textContent.includes("22")'),
      'clearing one choice did not update the Ribbon count');
    await press('Escape', 27);
    const page = await evaluate('performance.timeOrigin');
    await send('Page.reload',{ignoreCache:true});
    await ready(page);
    assert.equal(await evaluate("JSON.parse(localStorage.getItem('acprogram.editor-layout.v1')).ribbon"), 'compact');
    if (!await inspect('[data-editor-ribbon-toggle]', 'isConnected')) {
      await clickVisible('#world-editor-launch');
      await wait(() => inspect('[data-editor-workspace]', 'isConnected'), 'the editor did not reopen after reload');
      if (!await inspect('[data-editor-ribbon-toggle]', 'isConnected')) await clickVisible('[data-editor-workspace-action="mode"]');
    }
    await wait(async () => await density() === 'compact', 'compact density was lost after reload');
    assert.equal(watched.filter(event => event.exceptionDetails).length, 0);
    console.log('RIBBON: narrow one-row toolbar, native popover with 23 choices, scoped preview, choice clearing, and persisted density verified');
    return;
  }
  assert.ok(await inspect(choices + ' [data-author-version-clear=' + JSON.stringify(JSON.stringify([mod,'characters',id.c])) + ']', 'isConnected'));

  await clickVisible(preview);
  const eligibility = '[data-preview-check]';
  await visibleText(eligibility, a(1).openingTitle, 'preview used current Entry A3 instead of selected A1');
  await visibleText(eligibility, '真实未满足', 'the exact A1 gate did not reject');
  assert.equal((await inspect(replay) ?? '').includes('ENGINE-PROOF'), false, 'playback leaked before user confirmation');
  await clickVisible('[data-preview-confirm]');
  await visibleText('.story-preview-footer [role="status"]', '入口资格未通过', 'rejected gate produced no explanation');
  const organized = await wait(async () => {
    const rows = await receipts();
    return rows.b?.value?.nodes[0].content.text === 'ENGINE-PROOF-B3' && rows.d?.value?.name === d(3).name && rows;
  }, 'successful preparation did not publish current declarations B3/D3');
  assert.deepEqual(organized.a, marked.a, 'historical A1 prompted a current success record');
  assert.deepEqual(organized.c, marked.c, 'historical C2 was overwritten by current C3 or reread');
  assert.equal(organized.b.path, file.shared);
  assert.equal(organized.d.path, file.shared);
  await clickVisible(closePreview);
  assert.equal((await read()).adoptionId, first.adoptionId);
  assert.deepEqual(await inspectWorking(), draft3);

  // Return without adoption. The native controls have saved A and C's preferences,
  // not A/B/C/D's values. Reentry must restore even the unopened C selection.
  const keptHead = await savedHead();
  await returnWithoutApplying();
  assert.equal((await read()).adoptionId, first.adoptionId);
  await openStoryWorkbench();
  await lookForA(a(1).openingTitle);
  await pressed('baseline');
  await visibleText(choices, c(2).name, 'C choice disappeared on plain return without opening its tab');
  assert.equal(await savedHead(), keptHead);
  assert.deepEqual(await inspectWorking(), draft3);

  // The same frozen mix must be the explicitly adopted / cold-restored data, not the current work file.
  await clickVisible(back);
  await clickVisible(action('review-and-return-workspace'));
  await clickVisible('[data-pack-application-options] > summary');
  await clickVisible(action('preflight-datapack'));
  await visibleText('[data-pack-preflight-status]', '检查通过', 'review of the frozen mixture did not pass');
  assert.equal((await read()).adoptionId, first.adoptionId, 'dry run changed the adopted game');
  await clickVisible(action('apply-datapack'));
  await wait(async () => !await inspect(back, 'isConnected'), 'explicit apply did not return from the editor');
  const applied = await read();
  assert.notEqual(applied.adoptionId, first.adoptionId);
  const mixedValues = { a: a(1).openingTitle, b: 'ENGINE-PROOF-B3', c: c(2).displayName, d: d(3).name };
  assert.deepEqual(await registry(), mixedValues);
  assert.deepEqual(await inspectWorking(), draft3);

  await openStoryWorkbench();
  await lookForA(a(1).openingTitle);
  await pressed('baseline');
  await visibleText(choices, c(2).name, 'C choice disappeared after explicit adoption');
  if (process.argv.includes('--proof-cold-mode-restoration')) {
    const firstRealm = await evaluate('performance.timeOrigin');
    await send('Page.reload', { ignoreCache: true });
    await ready(firstRealm);
    assert.equal((await read()).adoptionId, applied.adoptionId);
    assert.deepEqual(await registry(), mixedValues);
    await openStoryWorkbench();
    await lookForA(a(1).openingTitle);
    await pressed('baseline');
    await visibleText(choices, c(2).name, 'a cold author reentry did not restore C with no tab');
    assert.equal(watched.filter(event => event.exceptionDetails).length, 0);
    console.log('0647 cold memory before restore: ' + JSON.stringify({ a: a(1).openingTitle, c: c(2).name,
      active: await read(), working: await inspectWorking(), uncaught: 0 }));
    return;
  }
  await clickVisible(version('use'));
  const warning = '.editor-workspace__ribbon [data-author-version-warning]';
  await visibleText(warning, '其他声明不变');
  await clickVisible(version('cancel'));
  await pressed('baseline');
  assert.deepEqual(await inspectWorking(), draft3);
  await clickVisible(version('use'));
  await visibleText(warning, '其他声明不变');
  const beforeRestore = await receipts();
  await clickVisible(version('use'));
  await wait(async () => await inspect(version('current'), "getAttribute('aria-pressed')") === 'true',
    'confirmed declaration did not return to current editing').catch(async error => {
      console.error('RESTORE TRACE', JSON.stringify({ work: await inspectWorking(), flags: await evaluate(
        "[...document.querySelectorAll('.editor-workspace__ribbon [data-author-version]')].map(b => [b.dataset.authorVersion,b.disabled,b.title,b.innerText,b.getAttribute('aria-pressed')])"),
        active: await tabId(), notice: await inspect('[data-author-version-status]') }));
      throw error;
    });
  const afterRestore = await inspectWorking();
  assert.deepEqual({ ...afterRestore, accepted: draft3.accepted }, { ...draft3, entry: a(1).openingTitle });
  assert.deepEqual(await receipts(), beforeRestore, 'confirmation alone advanced last runnable');
  assert.equal((await read()).adoptionId, applied.adoptionId);

  await clickVisible(rail('pack-management'));
  await clickVisible('[data-pack-select=' + quotedRecord + ']');
  await clickVisible('[data-pack-working-files=' + quotedRecord + ']');
  const history = async (direction, openingTitle) => {
    const before = await savedHead();
    await clickVisible(action(direction));
    await wait(async () => (await inspectWorking()).entry === openingTitle
      && await savedHead() > before
      && await evaluate('!__ui.host.author.workingCopies.hasUnsavedWork'),
      'author ' + direction + ' did not durably restore ' + openingTitle);
  };
  // IDB publishes the displayed work first. Wait for the durable history receipt before
  // issuing the next native action, instead of accidentally clicking while it is busy.
  await history('undo', draft3.entry);
  assert.equal((await inspectWorking()).story, draft3.story);
  assert.equal((await inspectWorking()).item, draft3.item);
  await history('redo', afterRestore.entry);
  await history('undo', draft3.entry);
  await clickVisible(action('save'));
  await wait(async () => !!await savedHead() && await evaluate('!__ui.host.author.workingCopies.hasUnsavedWork'), 'undo not durable');
  await clickVisible('.app-modal.is-open .modal-close');

  const page = await evaluate('performance.timeOrigin');
  await send('Page.reload', { ignoreCache: true });
  await ready(page);
  const cold = await read();
  assert.equal(cold.adoptionId, applied.adoptionId);
  assert.deepEqual(await registry(), mixedValues, 'cold startup reread the mutable working records');
  await openStoryWorkbench();
  await lookForA(a(3).openingTitle);
  await pressed('current');
  await visibleText(choices, c(2).name, 'reloading after clearing A also lost unopened C');
  assert.deepEqual(await registry(), mixedValues, 'restore of editor preferences altered cold live content');
  console.log('0647 mode memory: ' + JSON.stringify({ sameFilePlainReturn: 'A1/B2/D3', plainReturn: 'A1/C2', afterAdopt: 'A1/C2',
    coldReopenAfterRestoreAndUndo: 'A3/C2', selectionWritesDraft: false, adoptionId: cold.adoptionId }));
  assert.equal(watched.filter(event => event.exceptionDetails).length, 0);
  console.log('Task 0645 mix: ' + JSON.stringify({ first, shown: { a: a(1).openingTitle, b: b(3).name, c: c(2).name },
    marked: { a: organized.a?.value.openingTitle, b: organized.b.value.name, c: organized.c.value.name, d: organized.d.value.name },
    work: draft3, restore: afterRestore, applied, cold, coldValues: mixedValues, uncaught: 0 }));
}
