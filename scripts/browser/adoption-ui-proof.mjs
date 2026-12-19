import assert from 'node:assert/strict';

const action = name => '[data-modal-action=' + JSON.stringify(name) + ']';
const primary = action('apply-datapack');
const alternate = action('apply-datapack-saved');
const options = '[data-pack-application-options] > summary';
const reviewRows = '[data-pack-application-states] > li';
const dialog = '.app-modal.is-open [role="dialog"]';
const packHome = '.pack-management-column--center';
const packRow = id => '[data-pack-select=' + JSON.stringify(id) + ']';

export async function runAdoptionUiProof({ send, evaluate, wait, clickVisible, read, ready, watched }) {
  const inspect = (selector, property = 'innerText') =>
    evaluate('document.querySelector(' + JSON.stringify(selector) + ')?.' + property);
  const office = 'base:init:schale_office';
  const enterOffice = async () => {
    await clickVisible('[data-init-select="' + office + '"]');
    await clickVisible('[data-init-purchase="' + office + '"]');
    await wait(() => evaluate('__ui.game.state.unlockedInits.includes(' + JSON.stringify(office) + ')'), 'office not unlocked');
    await clickVisible('[data-init="' + office + '"]:not([data-init-confirm])');
    await clickVisible('[data-init="' + office + '"][data-init-confirm]');
    await wait(() => evaluate('__ui.game.state.activeInit === ' + JSON.stringify(office)), 'office not active');
  };
  const enterPackHome = async () => {
    if (!await inspect('[data-editor-workspace]', 'isConnected')) {
      await clickVisible('#world-editor-launch');
      await wait(() => inspect('[data-editor-workspace]', 'isConnected'), 'workbench not mounted');
      if (!await inspect('[data-editor-workspace-action="back"]', 'isConnected')) {
        await clickVisible('[data-editor-workspace-action="mode"]');
      }
    }
    await clickVisible('[data-editor-workspace-rail] [data-editor-work-type="pack-management"]');
    await wait(() => inspect(packHome, 'isConnected'), 'pack management not mounted');
  };
  const overview = () => evaluate(`[...document.querySelectorAll(${JSON.stringify(reviewRows)})].map(n=>n.innerText.trim())`);
  const enabled = () => evaluate(`[...document.querySelectorAll('${packHome} [data-pack-list="enabled"] [data-pack-select]')].map(n=>({
    id:n.dataset.packSelect,name:n.querySelector('strong').innerText
  }))`);
  const review = async () => {
    await clickVisible(packHome + ' [data-pack-apply]');
    await wait(async () => (await overview()).length, 'application review did not load rows');
  };
  const close = () => clickVisible(dialog + ' header .modal-close');
  const apply = async () => {
    const previous = await read();
    await clickVisible(primary);
    return wait(async () => {
      const now = await read();
      if (await inspect('[data-workbench-apply-failure]')) throw Error(await inspect('[data-workbench-apply-detail]','textContent'));
      return now.save === previous.save + 1 && now.adoptionId !== previous.adoptionId && now;
    }, 'applied selection did not durably replace the adoption');
  };
  const onlyOnePrimary = () => evaluate(`document.querySelectorAll('${dialog} footer .primary-button:not([hidden])').length`);
  const hidden = selector => evaluate(`(() => {
    const node=document.querySelector(${JSON.stringify(selector)});
    return !node || node.hidden || !node.getClientRects().length;
  })()`);
  await enterOffice();
  // Avoid automatic ticks masking an adoption write. All actual application choices below use product controls.
  await evaluate('(async () => { __ui.commands.stop(); await __ui.host.progress.persistProgress(); })()');
  const before = await read();
  await enterPackHome();
  const initial = await enabled();
  assert.equal(initial.length, 4);
  assert.deepEqual(await evaluate("__ui.host.packs.getRunningPackSources().map(row=>row.modName)"),
    ['base','gameplay-b','addition-test','area-achievement-demo']);
  if (!await inspect(packHome + ' [data-pack-apply]', 'disabled')) {
    await review();
    assert.equal((await overview()).length, 4);
    assert.equal(await inspect(primary, 'disabled'), true, 'no ordinary changes should be offered for submission');
    assert.equal(await hidden(alternate), true);
    await close();
  }
  assert.equal((await read()).adoptionId, before.adoptionId);
  assert.equal((await read()).save, before.save);

  // Create the package through visible controls. Use the normal accepted-file API to seed values, not to adopt.
  await clickVisible(packHome + ' [data-pack-create-empty]');
  await clickVisible('[data-pack-new-mod]');
  await send('Input.insertText',{ text:'adoption-proof' });
  await clickVisible(action('create-empty-pack'));
  const recordId = await wait(() => evaluate(`__ui.host.packs.getPackCatalog().entries.find(
    row => row.modName === 'adoption-proof' && row.editingMode === 'editing')?.id`), 'new author pack missing from catalog');
  const fixture = await evaluate(`(async () => {
    const id=${JSON.stringify(recordId)}, path='items/proof.json';
    const copy=await __ui.host.author.openAuthoringWorkingView(id);
    const text=JSON.stringify({ items:[{id:'adoption-proof:item:test',name:'被保留的内容',description:'',maxStack:5,rarity:'common',type:'material'}]});
    const work=__ui.host.author.workingCopies.writeFrom(copy,[{path,text,create:true}]);
    await __ui.host.author.workingCopies.flush(work);
    return {id,path,text};
  })()`);
  const fixtureSelector = packRow(fixture.id);
  await wait(() => inspect(fixtureSelector, 'isConnected'), 'new author pack missing from workspace');
  await clickVisible(fixtureSelector);
  await clickVisible('[data-pack-enabled-toggle=' + JSON.stringify(fixture.id) + ']');
  await wait(async () => (await enabled()).some(row=>row.id===fixture.id), 'enable control did not change the draft');
  // Dispatch HTML5 drag events to the real bound workspace; all confirms are native pointer clicks.
  const moved = initial.at(-1).id;
  const alignBefore = initial.at(-2).id;
  const drag = (id, anchor) => evaluate(`(() => {
    const from=document.querySelector(${JSON.stringify(packRow(id))})?.closest('[data-pack-id]');
    const to=document.querySelector(${JSON.stringify(packRow(anchor))});
    const dataTransfer=new DataTransfer();
    from.dispatchEvent(new DragEvent('dragstart',{bubbles:true,cancelable:true,dataTransfer}));
    to.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer}));
    to.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer}));
  })()`);
  await drag(moved, alignBefore);
  await wait(async () => (await enabled()).findIndex(row=>row.id===moved) < (await enabled()).findIndex(row=>row.id===alignBefore), 'drag did not reorder lanes');
  const next = await enabled();
  await review();
  const rows=await overview();
  assert.equal(rows.length,5);
  next.forEach(({name},i)=>assert.ok(rows[i].includes(name),JSON.stringify(rows)));
  assert.equal(await onlyOnePrimary(),1);
  assert.ok(!/当前编辑未打开|进度 r\d|基线 r\d/.test(await inspect(dialog)));
  assert.equal((await read()).adoptionId,before.adoptionId);
  await clickVisible(options);
  await clickVisible(action('preflight-datapack'));
  await wait(async () => /检查通过/.test(await inspect('[data-pack-preflight-status]')), 'requested preflight did not pass');
  assert.equal((await read()).adoptionId,before.adoptionId);
  assert.equal((await read()).save,before.save);
  const adopted=await apply();
  assert.equal(adopted.active,office);
  assert.deepEqual(adopted.selection,before.selection);
  assert.equal(await evaluate("__ui.game.registry.items.get('adoption-proof:item:test')?.name"),'被保留的内容');

  const workStatus = '[data-pack-work-state=' + JSON.stringify(fixture.id) + ']';
  await clickVisible(fixtureSelector);
  await wait(async () => await inspect(workStatus + ' [data-pack-work-details]', 'hidden') === false, 'inspector did not load acknowledged file details');
  assert.doesNotMatch(await inspect(workStatus),/工作副本 r\d|进度 r\d|固定来源/);
  const technical = workStatus + ' [data-pack-work-details]';
  assert.equal(await inspect(technical,'open'),false);
  await clickVisible(technical+' > summary');
  assert.match(await inspect(technical),/工作副本 r\d|进度 r\d|固定来源/);
  await clickVisible(technical+' > summary');

  const toggleFixture = () => clickVisible('[data-pack-enabled-toggle=' + JSON.stringify(fixture.id) + ']');
  await toggleFixture();
  await review();
  assert.equal((await overview()).length,4);
  assert.match(await inspect('[data-pack-application-summary]'),/停用.*adoption-proof/);
  await close();
  await toggleFixture();
  await review();
  assert.match(await inspect('[data-pack-application-summary]'),/没有要应用的改动/);
  assert.equal(await inspect(primary, 'disabled'),true);
  await close();
  assert.equal((await read()).adoptionId,adopted.adoptionId);

  const overwrite = (text, flush, suspendFixtureAutosave = false) => evaluate(`(async()=>{
    const {id,path}=${JSON.stringify(fixture)},copies=__ui.host.author.workingCopies;
    const originalTimer=globalThis.setTimeout;
    const paused=[];
    if (${suspendFixtureAutosave}) globalThis.setTimeout=function(fn,ms,...args) {
      const timer=originalTimer.call(this,fn,ms,...args);
      if (ms === 150 && String(fn).includes('this.start()')) paused.push(timer);
      return timer;
    };
    let work;
    try { work=copies.writeFrom(copies.get(id),[{path,text:${JSON.stringify(text)}}]); }
    finally { globalThis.setTimeout=originalTimer; }
    if (${suspendFixtureAutosave}) {
      if (paused.length !== 1) throw Error('expected exactly one author queue debounce, found '+paused.length);
      clearTimeout(paused[0]);
    }
    ${flush?'await copies.flush(work);':''}
    return copies.isDirty(id);
  })()`);
  const savedText=fixture.text.replace('被保留的内容','只应用已保存的内容');
  const dirty=fixture.text.replace('被保留的内容','工作稿尚未进入游戏');
  await overwrite(savedText,true);
  const fileHead = () => evaluate(`__ui.host.author.workingCopies.savedStamp(${JSON.stringify(fixture.id)})?.head`);
  const savedFileHead = await fileHead();
  // The real queue normally saves within a short debounce. Pause only this fixture's scheduled timer
  // to model stable accepted-but-unsaved input; keep the runtime freeze, confirmation and CAS unchanged.
  assert.equal(await overwrite(dirty,false,true),true);
  await review();
  await wait(async()=>!await hidden(alternate),'accepted unsaved files should offer explicit saved-only alternative');
  assert.match(await inspect(primary),/保存/);
  await clickVisible(alternate);
  const savedOnly = await wait(async () => {
    assert.equal(await inspect('[data-workbench-apply-failure]'),undefined,await inspect('[data-workbench-apply-detail]','textContent'));
    const row = await read();
    return row.adoptionId !== adopted.adoptionId && row;
  }, 'saved-only did not apply');
  assert.equal(savedOnly.save,adopted.save+1);
  assert.equal(await fileHead(),savedFileHead,'saved-only must not save the rejected alternative');
  assert.equal(await evaluate("__ui.game.registry.items.get('adoption-proof:item:test')?.name"),'只应用已保存的内容');

  assert.equal(await evaluate(`__ui.host.author.workingCopies.isDirty(${JSON.stringify(fixture.id)})`),true,
    'the already-accepted r3 draft remains available after applying the saved r2 files');
  await review();
  assert.match(await inspect(primary),/保存/);
  assert.equal(await hidden(alternate),true,'no separately applicable saved change remains');
  const savedAndApplied = await apply();
  assert.equal(await fileHead(),savedFileHead+1);
  assert.equal(await evaluate("__ui.game.registry.items.get('adoption-proof:item:test')?.name"),'工作稿尚未进入游戏');

  await overwrite('{',true);
  await review();
  await clickVisible(primary);
  const invalid = await wait(() => inspect('[data-workbench-apply-failure]'),'invalid author content did not show a failure');
  assert.match(invalid,/内容检查|JSON 解析失败/);
  assert.equal((await read()).adoptionId,savedAndApplied.adoptionId);
  assert.equal((await read()).save,savedAndApplied.save);
  await close();
  await overwrite(dirty,true);
  await review();
  assert.equal(await hidden(action('apply-datapack-new')),true);
  await clickVisible(options);
  await clickVisible(action('review-datapack-new'));
  await wait(() => inspect(action('apply-datapack-new'), 'isConnected'), 'separate new game confirmation did not open');
  assert.match(await inspect(dialog),/替换当前存档/);
  assert.equal((await read()).adoptionId,savedAndApplied.adoptionId);
  await close();
  assert.equal((await read()).adoptionId,savedAndApplied.adoptionId);
  assert.equal((await read()).save,savedAndApplied.save);
  await review();
  await clickVisible(options);
  await clickVisible(action('review-datapack-new'));
  await clickVisible(action('apply-datapack-new'));
  const restarted = await wait(async()=>{const row=await read();return row.adoptionId!==savedAndApplied.adoptionId && row.active==='' && row;}, 'explicit new game did not commit');
  assert.equal(restarted.save, savedAndApplied.save+1);
  assert.deepEqual(restarted.selection,{kind:'lobby'});
  const time=await evaluate('performance.timeOrigin');
  await send('Page.reload',{ignoreCache:true});
  await ready(time);
  const cold=await read();
  assert.equal(cold.adoptionId,restarted.adoptionId);
  assert.deepEqual(cold.selection,restarted.selection);
  assert.equal(watched.filter(row=>row.exceptionDetails).length,0);
  console.log('ADOPTION UI PROOF ' + JSON.stringify({ ordinary:initial,review:rows, kept:adopted.selection,
    dirtyAlternative:true,savedOnly:savedOnly.save,savedAndApplied:savedAndApplied.save,invalidKeptSave:savedAndApplied.save,canceledNewKeptSave:savedAndApplied.save,newSave:restarted.save,cold:cold.selection }));
}
