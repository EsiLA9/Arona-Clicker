/** Verify what the player actually sees, rather than just the saved JSON. */
import assert from 'node:assert/strict';

// CSS custom-property values may preserve either Legacy HEX or Next numeric rgba.
// Normalize only in the verification script; production color solving never reads CSS.
function canonicalColor(value) {
  const text=String(value??'').trim().toLowerCase();
  if(/^#[0-9a-f]{6}$/.test(text))return text;
  const match=/^rgba?\(\s*([\d.]+)[, ]+\s*([\d.]+)[, ]+\s*([\d.]+)(?:[, /]+\s*([\d.]+))?\s*\)$/.exec(text);
  if(!match || (match[4]!==undefined&&Number(match[4])!==1))return text;
  return '#'+match.slice(1,4).map(n=>Math.round(Number(n)).toString(16).padStart(2,'0')).join('');
}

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

/** Exercise actual Next recipe controls, and retain published plans, DOM values and diagnostics.
 * Keep the window open for the caller's screenshots/scene receipt checks. */
export async function verifyRecipePreview({evaluate,clickVisible,wait},live=true) {
  const liveControl='.theme-lab [data-live-preview]';
  const vars=['--ac-primary','--theme-node-bg','--theme-node-panel','--theme-node-line','--ui-button-bg-hover','--ui-button-line-hover','--next-surface-body-ink','--next-surface-edge-ink'];
  const read=()=>evaluate(`(()=>{
    const session=__ui.themeSession, receipt=session.receipt(document.documentElement), plan=receipt?.plan, style=document.documentElement.style,
      computed=getComputedStyle(document.documentElement);
    return {game:JSON.stringify({activeTheme:__ui.game.state.activeTheme,userTheme:__ui.game.state.userTheme,customThemes:__ui.game.state.customThemes}),
      recipe:session.recipe,palette:session.palette,epoch:receipt?.epoch,plan:plan?Object.fromEntries(${JSON.stringify(vars)}.map(k=>[k,plan.vars[k]??''])):null,
      inline:Object.fromEntries(${JSON.stringify(vars)}.map(k=>[k,style.getPropertyValue(k)])),
      computed:Object.fromEntries(${JSON.stringify(vars)}.map(k=>[k,computed.getPropertyValue(k).trim()])),
      diagnostics:receipt?.diagnostics, visible:document.querySelector('.theme-lab [data-diagnostics]')?.textContent,
      sample:document.querySelector('.theme-lab [data-samples]')?.textContent};
  })()`);
  const set=async(selector,value)=>evaluate(`(()=>{
    const el=document.querySelector(${JSON.stringify(selector)});
    if(!el || el.disabled) throw Error('control unavailable: '+${JSON.stringify(selector)});
    el.value=${JSON.stringify(String(value))};el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
  })()`);
  const settle=()=>evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
  const start=await read();
  const previous=await evaluate("document.querySelector('.theme-lab [data-live-preview]').disabled");
  assert.equal(previous,!live);
  assert.equal(await evaluate("document.querySelector('.theme-lab [data-live-preview]').checked"),false);
  const colors={blue:'#3b82f6',yellow:'#e2ad3f',pink:'#d65b91',gray:'#686f7a'};
  const palettes=[];
  if(live)await clickVisible(liveControl);
  for(const [name,primary] of Object.entries(colors)){
    await set('.theme-lab [data-palette]',name);
    if(live){
      await wait(async()=>{
        const value=await read();
        return value.palette?.[0]?.color.hex===primary && canonicalColor(value.computed['--ac-primary'])===primary;
      },'recipe palette not applied to real game: '+name,5000);
      const result=await read();
      assert.deepEqual(result.plan,result.computed,name+' receipt / computed style mismatch');
      assert.equal(result.game,start.game);
      palettes.push({name,primary,epoch:result.epoch,computed:result.computed,inline:result.inline,diagnostics:result.diagnostics});
    } else {
      await settle();
      const result=await read();
      assert.deepEqual(result.computed,start.computed);
      palettes.push({name,sample:result.sample?.slice(0,350)});
    }
  }
  // Test chroma on a saturated palette, not the previous achromatic comparison.
  await set('.theme-lab [data-palette]','pink');
  if(live)await wait(async()=>canonicalColor((await read()).computed['--ac-primary'])===colors.pink,'saturated palette was not applied',5000);
  await settle();
  const changes=[];
  for(const [key,value] of Object.entries({canvas:.72,panel:.83,chroma:.12,step:.24,textMin:7,controlMin:5,minStateDistance:.28})){
    const before=await read();await set('.theme-lab [data-recipe-param="'+key+'"]',value);
    if(live)await wait(async()=>{
      const r=await read();return r.recipe?.[key]===value && r.epoch!==before.epoch;
    },'recipe parameter not committed: '+key,5000);
    await settle();
    const after=await read();
    assert.equal(after.game,start.game);
    if(live){
      assert.deepEqual(after.plan,after.computed,key+' receipt / computed style mismatch');
      const changed=vars.filter(k=>before.computed[k]!==after.computed[k]);
      const diagnosticsChanged=JSON.stringify(before.diagnostics)!==JSON.stringify(after.diagnostics);
      if(key==='textMin'||key==='controlMin'){
        const sample=after.diagnostics?.find(s=>s.id==='global:root')??after.diagnostics?.[0];
        assert.ok(sample,key+' no actual surface diagnostics');
        const part=key==='textMin'?'body':'edge';
        assert.equal(sample.ink[part]?.target,value,key+' diagnostic target mismatch');
      }
      assert.ok(changed.length||diagnosticsChanged,key+' produced neither a changed role nor a changed surface diagnostic');
      changes.push({key,value,epoch:after.epoch,changed,diagnosticsChanged,inline:after.inline,computed:after.computed,visible:after.visible});
    } else {
      assert.deepEqual(after.computed,start.computed,key+' changed Legacy despite disabled preview');
      changes.push({key,value,sample:after.sample?.slice(0,350)});
    }
  }
  // Actual clipboard rejection is tested in the regression suite; on a real browser
  // either copied or a selectable fallback must be reported. No clipboard permission is requested.
  await clickVisible('.theme-lab [data-copy]');
  await wait(()=>evaluate("!!document.querySelector('.theme-lab output').textContent"),'recipe export returned no status',5000);
  const copy=await evaluate("document.querySelector('.theme-lab output').textContent");
  const final=await read();
  assert.equal(final.game,start.game);
  if(live)assert.notDeepEqual(final.computed,start.computed,'draft never changed the real game');
  const report={start:{game:start.game,computed:start.computed,inline:start.inline,epoch:start.epoch},palettes,changes,copy,final:{computed:final.computed,inline:final.inline,epoch:final.epoch,visible:final.visible}};
  return {report,restore:async()=>{
    await clickVisible('.theme-lab [data-close]');
    if(live)await wait(async()=>JSON.stringify((await read()).computed)===JSON.stringify(start.computed),'recipe close did not restore initial DOM',5000);
    const restored=await read();assert.deepEqual(restored.computed,start.computed);assert.equal(restored.game,start.game);
    report.restored={computed:restored.computed,inline:restored.inline,epoch:restored.epoch,gameUnchanged:true};
  }};
}

export async function runEditorThemeProof({send, evaluate, wait, clickVisible, ready, watched}) {
  const visible = selector => evaluate('!!document.querySelector(' + JSON.stringify(selector) + ')');
  const css = async () => canonicalColor(await evaluate("getComputedStyle(document.documentElement).getPropertyValue('--ac-primary').trim()"));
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
    await wait(()=>evaluate("__ui.nextTheme && document.documentElement.hasAttribute('data-theme-next')"),'Next candidate not committed',5000);
    // Move the tool left of the game area before capturing the actual active Next controls.
    await drag(35,120);
    await clickVisible('.theme-lab [data-recipe-open]');
    const recipe = await verifyRecipePreview({evaluate,clickVisible,wait},true);
    await shot('recipe-real-next');
    await recipe.restore();
    await shot('recipe-restored');
    await writeFile('.test-artifacts/theme-recipe-real.json',JSON.stringify(recipe.report,null,2));
    const {measureNextThemePerformance}=await import('./theme-next-performance.mjs');
    await measureNextThemePerformance({evaluate,send,wait,clickVisible,ready,watched});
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
  const editorInitialColor=await css();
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
  const id = await evaluate(`(()=>{
    const normalize=${canonicalColor.toString()};
    return Array.from(document.querySelectorAll('.theme-swatch.group')).find(el=>normalize(el.style.getPropertyValue('--swatch'))!==normalize(getComputedStyle(document.documentElement).getPropertyValue('--ac-primary').trim()))?.dataset.activateGroup;
  })()`);
  assert.ok(id, 'no alternate editor theme');
  await clickVisible('[data-activate-group=' + JSON.stringify(id) + ']');
  await wait(async()=>await group()===id && await css()!==playerColor,'independent editor group color did not apply',5000);
  const color = await css();
  assert.equal(await group(), id);
  assert.notEqual(color, playerColor);
  if(process.argv.includes('--next-theme')){
    const {writeFile}=await import('node:fs/promises');
    const evidence={},modal='[data-editor-workspace-theme]';
    const camera=async name=>{
      const image=await send('Page.captureScreenshot',{format:'png'});
      await writeFile('.test-artifacts/theme-editor-'+name+'.png',Buffer.from(image.data,'base64'));
    };
    const state=()=>evaluate(`(()=>{
      const editor=__ui.activeEditorTheme(),receipt=__ui.themeSession.receipt(document.documentElement),plan=receipt?.plan;
      return {selection:editor.selection,groupId:editor.groupId,raw:editor.rawTheme(),saved:editor.rawTheme(false),custom:editor.custom,
        color:getComputedStyle(document.documentElement).getPropertyValue('--ac-primary').trim(),receipt:plan?{epoch:receipt.epoch,primary:plan.vars['--ac-primary'],source:__ui.themeSource}:null};
    })()`);
    const openTheme=async()=>{
      if(!await visible('[data-theme-float].open'))await clickVisible('[data-editor-workspace-action="theme"]');
      await clickVisible('[data-open-user-theme]');
      await wait(()=>visible(modal),'editor theme draft did not open',5000);
    };
    const setPrimary=async(hex)=>{
      await evaluate(`(()=>{
        const input=document.querySelector('${modal} [data-user-theme-token="primary"]');
        input.value=${JSON.stringify(hex)};for(const type of ['input','change'])input.dispatchEvent(new Event(type,{bubbles:true}));
      })()`);
      await wait(async()=>await css()===hex,'editor primary preview missing '+hex,5000);
      const actual=await state();assert.equal(canonicalColor(actual.receipt?.primary),hex);
      assert.equal(await gameTheme(),player);
      return actual;
    };
    evidence.prior=await state();
    await openTheme();
    evidence.preview=await setPrimary('#a32267');
    assert.deepEqual(evidence.preview.saved,evidence.prior.saved,'preview wrote committed editor theme');
    await camera('preview');
    await clickVisible(modal+' .modal-close');
    await wait(async()=>await css()===color,'cancel did not restore prior group',5000);
    evidence.cancelled=await state();
    assert.deepEqual(evidence.cancelled.raw,evidence.prior.raw);
    await openTheme();
    evidence.beforeSave=await setPrimary('#4f8d75');
    await clickVisible(modal+' [data-user-theme-save]');
    await wait(async()=>!await visible(modal),'save did not close editor theme draft',5000);
    evidence.saved=await state();
    assert.equal(canonicalColor(evidence.saved.color),'#4f8d75');assert.equal(evidence.saved.selection,'custom');
    assert.deepEqual(evidence.saved.raw,evidence.saved.saved);
    await camera('saved');
    await openTheme();
    evidence.secondPreview=await setPrimary('#9456a4');
    await clickVisible(modal+' .modal-close');
    await wait(async()=>await css()==='#4f8d75','cancel did not restore saved custom',5000);
    evidence.savedRollback=await state();
    assert.deepEqual(evidence.savedRollback.raw,evidence.saved.raw);
    if(!await visible('[data-theme-float].open'))await clickVisible('[data-editor-workspace-action="theme"]');
    await clickVisible('[data-activate-group=""]');
    await wait(async()=>await css()===editorInitialColor,'default did not restore open-time theme',5000);
    evidence.default=await state();
    assert.equal(evidence.default.selection,'initial');
    assert.deepEqual(evidence.default.custom,evidence.saved.custom,'default incorrectly deleted saved custom');
    await camera('default');
    // Restore the previously selected independent group for the reentry/reload check below.
    await clickVisible('[data-activate-group='+JSON.stringify(id)+']');
    await wait(async()=>await css()===color,'editor group not restored',5000);
    assert.equal(await gameTheme(),player);
    await writeFile('.test-artifacts/theme-editor-rollback.json',JSON.stringify(evidence,null,2));
  }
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
