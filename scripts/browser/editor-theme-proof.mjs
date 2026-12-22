/** Verify what the player actually sees, rather than just the saved JSON. */
import assert from 'node:assert/strict';

export async function enterOffice({send,evaluate,wait,clickVisible}) {
  const visible = selector => evaluate("!!document.querySelector("+JSON.stringify(selector)+")");
  const officeNode = "[data-init-select=\"base:init:schale_office\"]";
  await wait(() => evaluate('!!document.querySelector(' + JSON.stringify(officeNode) + ')'), 'fixture office not in the graph');
  await evaluate('document.querySelector(' + JSON.stringify(officeNode) + ').focus()');
  for (const type of ['rawKeyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key:'Enter', code:'Enter', windowsVirtualKeyCode:13 });
  await clickVisible('[data-init-purchase="base:init:schale_office"]');
  await clickVisible('[data-init="base:init:schale_office"]:not([data-init-confirm])');
  await clickVisible('[data-init="base:init:schale_office"][data-init-confirm]');
  await wait(() => visible('#world-editor-launch'), 'office not open');
}

export async function runEditorThemeProof({send, evaluate, wait, clickVisible, ready, watched}) {
  const visible = selector => evaluate('!!document.querySelector(' + JSON.stringify(selector) + ')');
  const css = () => evaluate("document.documentElement.style.getPropertyValue('--ac-primary')");
  const editor = '[data-editor-workspace]';
  const back = '[data-editor-workspace-action="back"]';
  const openEditor = async () => {
    await clickVisible('#world-editor-launch');
    await wait(() => visible(editor), 'editor did not open');
    if (!await visible(back)) await clickVisible('[data-editor-workspace-action="mode"]');
  };
  const returnGame = async () => {
    await clickVisible(back);
    await wait(async () => !await visible(editor), 'editor did not close');
  };
  const gameTheme = () => evaluate('JSON.stringify(__ui.game.state.activeTheme ?? null)');
  const group = () => evaluate("document.querySelector('.theme-swatch.group.active')?.dataset.activateGroup");
  await enterOffice({send,evaluate,wait,clickVisible});
  const player = await gameTheme();
  const playerColor = await css();
  if (process.argv.includes('--next-theme')) {
    const {writeFile} = await import('node:fs/promises');
    await clickVisible('#theme-palette-btn');
    await clickVisible('[data-theme-lab]');
    const matrix=await evaluate(`Array.from(document.querySelector('[data-scene]').options).slice(1).map(o=>{
      const select=o.parentElement;
      select.value=o.value;
      select.dispatchEvent(new Event('change'));
      return [o.textContent,document.querySelector('[data-scene-preview] span').textContent];
    })`);
    console.log(matrix);
    assert.ok(matrix.some(([name,value])=>name==='夏莱资料室' && value.includes('#3b82f6')));
    assert.ok(matrix.some(([name,value])=>name==='主题实验室' && value.includes('#2563eb')));
    await evaluate("document.querySelector('[data-scene]').selectedIndex=0;document.querySelector('[data-scene]').dispatchEvent(new Event('change'))");
    const shot = async name => {
      const result = await send('Page.captureScreenshot',{format:'png'});
      await writeFile('.test-artifacts/theme-'+name+'.png', Buffer.from(result.data,'base64'));
    };
    const rect = (selector='.theme-lab') => evaluate('document.querySelector('+JSON.stringify(selector)+').getBoundingClientRect().toJSON()');
    const drag = async (x,y,selector='.theme-lab [data-grip]',cancel=false) => {
      const r = await rect(selector);
      const start = {x:r.x+r.width/2,y:r.y+r.height/2};
      await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,...start});
      if (cancel) await evaluate("document.querySelector('.theme-lab [data-grip]').dispatchEvent(new PointerEvent('pointercancel',{pointerId:1}))");
      await send('Input.dispatchMouseEvent',{type:'mouseMoved',button:'left',buttons:1,x,y});
      await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',buttons:0,clickCount:1,x,y});
    };
    for (const [width,height] of [[1440,900],[1280,720]]) {
      await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
      await wait(async () => (await rect()).right<=width,'window outside viewport');
      assert.equal((await rect()).width,344);
      for (const [x,y] of [[0,0],[width,0],[0,height],[width,height]]) {
        await drag(x,y);
        const r = await rect();
        assert.ok(Math.abs((x?r.right:r.left)-x)<=1 && Math.abs((y?r.bottom:r.top)-y)<=1,JSON.stringify(r));
      }
      await shot(width+'-corner');
      await clickVisible('.theme-lab [data-fold]');
      await shot(width+'-compact');
      await clickVisible('.theme-lab [data-fold]');
      await drag(110,180);
      const before = await rect();
      await drag(600,300,undefined,true);
      assert.deepEqual(await rect(),before);
      await shot(width+'-open');
      await clickVisible('.theme-lab [data-recipe-open]');
      const slider = '.theme-lab input[type=range]';
      const bar = await rect(slider);
      await drag(bar.x+bar.width*.2,bar.y+12,slider);
      assert.ok(await evaluate("document.querySelector('.theme-lab input[type=range]').value !== document.querySelector('.theme-lab input[type=range]').defaultValue"));
      assert.equal((await rect()).x,before.x);
      await shot(width+'-recipe');
      await clickVisible('.theme-lab [data-back]');
      const saved = await rect();
      await clickVisible('#theme-palette-btn');
      await clickVisible('[data-theme-lab]');
      assert.equal(await evaluate("document.querySelectorAll('.theme-lab').length"),1);
      await clickVisible('.theme-lab [data-close]');
      await clickVisible('#theme-palette-btn');
      await clickVisible('[data-theme-lab]');
      assert.deepEqual(await rect(),saved);
    }
    const segment = next => '.theme-lab [data-pipeline="'+(next?'next':'legacy')+'"]';
    await evaluate("window.originalRequest=__ui.requestThemePipeline; __ui.requestThemePipeline=()=>{throw Error('injected')}");
    await clickVisible(segment(true));
    assert.ok(await visible(segment(false)+'[aria-pressed=true]'));
    assert.ok(await evaluate("document.querySelector('.theme-lab [data-error]').textContent.includes('injected')"));
    await shot('failure');
    await evaluate("__ui.requestThemePipeline=window.originalRequest; delete window.originalRequest");
    for (const tab of ['character','spot']) {
      const selector = '[data-column-action="tools:'+tab+'"]';
      await clickVisible(selector);
      await wait(() => visible(selector+'[aria-pressed=true]'), 'outside tab did not switch');
      assert.ok(await visible('.theme-lab'));
    }
    const evidence=[];
    for(let i=0;i<6;i++){
      const start=performance.now();
      const next=i%2===0;
      await clickVisible(segment(next));
      assert.ok(await visible(segment(next)+'[aria-pressed=true]'));
      await wait(()=>evaluate("document.documentElement.hasAttribute('data-theme-next')==="+next),'pipeline did not switch');
      assert.equal(await gameTheme(),player);
      const result=await evaluate(`({source:__ui.themeSource,layers:document.querySelectorAll('.console-background-layer').length,
        canvas:document.querySelectorAll('body > .console-background').length,
        panel:getComputedStyle(document.documentElement).getPropertyValue('--theme-node-panel')})`);
      assert.equal(result.canvas,1);
      evidence.push({next,ms:performance.now()-start,...result});
      if(i<2) await shot(next?'next':'legacy');
    }
    assert.equal(await css(),playerColor);
    console.log(JSON.stringify(evidence));
    await clickVisible(segment(true));
    await clickVisible('.theme-lab [data-close]');
    await send('Emulation.clearDeviceMetricsOverride');
    await evaluate("document.querySelector('[data-theme-float-close]')?.click()");
    const changes=await evaluate(`(() => {
      const observer=new MutationObserver(()=>{});
      observer.observe(document.documentElement,{attributes:true,attributeFilter:['style']});
      const t=performance.now();
      for(let i=0;i<5;i++) __ui.refreshTheme();
      const writes=observer.takeRecords().length;
      observer.disconnect();
      return {writes,ms:performance.now()-t};
    })()`);
    console.log('Five refreshes',changes);
  }
  await openEditor();
  if (process.argv.includes('--next-theme')) {
    await clickVisible('[data-editor-workspace-action="theme"]');
    await clickVisible('[data-theme-lab]');
    assert.ok(await visible('.theme-lab [data-pipeline="next"][aria-pressed=true]'));
    await clickVisible('.theme-lab [data-close]');
  }
  const header = '[data-editor-workspace-header]';
  const ribbon = '[data-editor-ribbon-scroll]';
  const toggle = '[data-editor-ribbon-toggle]';
  const grip = '[data-editor-workspace-ribbon-grip]';
  const density = () => evaluate('document.querySelector(' + JSON.stringify(header) + ').dataset.editorWorkspaceRibbon');
  const height = () => evaluate('document.querySelector(' + JSON.stringify(ribbon) + ').getBoundingClientRect().height');
  assert.equal(await density(), 'expanded');
  assert.ok(await height() >= 100);
  await clickVisible(toggle);
  assert.equal(await density(), 'compact');
  assert.ok(await height() <= 36);
  await evaluate('document.querySelector(' + JSON.stringify(grip) + ').focus()');
  for (const type of ['rawKeyDown', 'keyUp']) {
    await send('Input.dispatchKeyEvent', {type, key:'ArrowDown', code:'ArrowDown', windowsVirtualKeyCode:40});
  }
  assert.equal(await density(), 'expanded');
  const start = await evaluate(`(() => {
    const grip = document.querySelector(${JSON.stringify(grip)});
    const rect = grip.getBoundingClientRect(), x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
    return document.elementFromPoint(x, y) === grip ? { x, y } : null;
  })()`);
  assert.ok(start, 'grip was not hit-testable');
  await send('Input.dispatchMouseEvent', { type:'mousePressed', button:'left', buttons:1, clickCount:1, ...start });
  await send('Input.dispatchMouseEvent', { type:'mouseMoved', button:'left', buttons:1, x:start.x, y:start.y - 24 });
  await send('Input.dispatchMouseEvent', { type:'mouseReleased', button:'left', buttons:0, clickCount:1, x:start.x, y:start.y - 24 });
  assert.equal(await density(), 'compact');
  await send('Emulation.setDeviceMetricsOverride', {width:260, height:760, deviceScaleFactor:1, mobile:false});
  await wait(() => evaluate('innerWidth === 260'), 'test viewport did not resize');
  assert.ok(await height() <= 36, 'narrow World Ribbon expanded unexpectedly');
  await clickVisible('[data-editor-workspace-action="theme"]');
  await send('Emulation.clearDeviceMetricsOverride');
  const id = await evaluate("Array.from(document.querySelectorAll('.theme-swatch.group')).find(el => el.style.getPropertyValue('--swatch').toLowerCase() !== document.documentElement.style.getPropertyValue('--ac-primary').toLowerCase())?.dataset.activateGroup");
  assert.ok(id, 'no alternate editor theme');
  await clickVisible('[data-activate-group=' + JSON.stringify(id) + ']');
  const color = await css();
  assert.equal(await group(), id);
  assert.notEqual(color, playerColor);
  await clickVisible('[data-theme-float-close]');
  await returnGame();
  assert.equal(await gameTheme(), player);
  assert.equal(await css(), playerColor);
  await openEditor();
  assert.equal(await group(), id);
  assert.equal(await css(), color);
  const resumes = await evaluate("localStorage.getItem('acprogram.resume-advanced-editor') === '1'");
  const realm = await evaluate('performance.timeOrigin');
  await send('Page.reload', {ignoreCache:true});
  await ready(realm);
  if (resumes) await wait(() => visible(editor), 'did not resume the advanced editor on reload');
  else await openEditor();
  assert.equal(await group(), id);
  assert.equal(await css(), color);
  assert.equal(await density(), 'compact', 'Ribbon density was lost after reload');
  assert.equal(await gameTheme(), player);
  assert.equal(watched.filter(x => x.exceptionDetails).length, 0);
  console.log(JSON.stringify({editorTheme:id, color, playerColor, reentry:true, reload:true, gameUnchanged:true, ribbon: { nativeToggle:true, drag:true, keyboard:true, narrowThemeHit:true, persisted:true }}));
}
